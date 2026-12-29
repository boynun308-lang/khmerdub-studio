from __future__ import annotations

import asyncio
import base64
import subprocess
import tempfile
from pathlib import Path
from typing import Callable, Optional

import edge_tts
from pydub import AudioSegment

from config import LEGACY_VOICE_ALIASES, VOICE_BY_ID
from models import Cue, DubbingConfig


def resolve_voice_profile(voice_id: str, fallback_gender: str = "male") -> dict:
    vid = LEGACY_VOICE_ALIASES.get(voice_id, voice_id)
    if vid in VOICE_BY_ID:
        return VOICE_BY_ID[vid]
    return VOICE_BY_ID["sreymom_natural" if fallback_gender == "female" else "piseth_natural"]


def pick_voice_for_cue(cue: Cue, dubbing: DubbingConfig) -> dict:
    if cue.voice_override:
        return resolve_voice_profile(cue.voice_override, cue.gender)
    if dubbing.auto_gender:
        chosen_id = dubbing.female_voice if cue.gender == "female" else dubbing.male_voice
        return resolve_voice_profile(chosen_id, cue.gender)
    return resolve_voice_profile(dubbing.voice, cue.gender)


def _format_rate(rate: int) -> str:
    clamped = max(-50, min(60, int(rate)))
    return f"+{clamped}%" if clamped >= 0 else f"{clamped}%"


def _format_pitch(pitch: int) -> str:
    clamped = max(-20, min(20, int(pitch)))
    return f"+{clamped}Hz" if clamped >= 0 else f"{clamped}Hz"


def _apply_ffmpeg_audio_filter(
    src: Path,
    dst: Path,
    af_chain: str,
    out_format: str = "wav",
) -> Path:
    cmd = ["ffmpeg", "-y", "-i", str(src)]
    if af_chain.strip():
        cmd.extend(["-af", af_chain])
    if out_format == "mp3":
        cmd.extend(["-c:a", "libmp3lame", "-b:a", "192k", "-ar", "44100", "-ac", "2", str(dst)])
    else:
        cmd.extend(["-c:a", "pcm_s16le", "-ar", "44100", "-ac", "2", str(dst)])
    res = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    if res.returncode != 0:
        raise RuntimeError(f"FFmpeg audio filter failed: {res.stderr.decode('utf-8', 'ignore')[-200:]}")
    return dst


def _synth_gemini_tts_sync(
    text: str,
    voice_name: str,
    style_desc: str,
    api_key: str,
    model_name: str = "gemini-3.8-flash-tts",
) -> bytes:
    from google import genai

    client = genai.Client(api_key=api_key.strip(), http_options={"api_version": "v1beta"})
    interaction = client.interactions.create(
        model=model_name,
        input=[
            {
                "type": "user_input",
                "content": [
                    {
                        "type": "text",
                        "text": text.strip(),
                        "annotations": [
                            {
                                "type": "speech_metadata",
                                "style": style_desc,
                            }
                        ],
                    }
                ],
            }
        ],
        response_format={"type": "audio"},
        generation_config={
            "speech_config": [{"voice": voice_name}],
        },
    )
    if not interaction.output_audio or not interaction.output_audio.data:
        raise RuntimeError("Gemini TTS returned empty audio.")
    return base64.b64decode(interaction.output_audio.data)


async def _synth_edge_to_file(
    text: str,
    profile: dict,
    rate: int,
    pitch: int,
    out_raw_mp3: Path,
) -> Path:
    total_rate = int(rate) + int(profile.get("rate_offset", 0))
    total_pitch = int(pitch) + int(profile.get("pitch_offset", 0))
    comm = edge_tts.Communicate(
        text.strip(),
        voice=profile["base_voice"],
        rate=_format_rate(total_rate),
        pitch=_format_pitch(total_pitch),
    )
    await comm.save(str(out_raw_mp3))
    return out_raw_mp3


async def synthesize_preview_bytes(
    text: str,
    voice: str = "piseth_natural",
    rate: int = 0,
    pitch: int = 0,
    studio_polish: bool = True,
    emotion: Optional[str] = None,
    gemini_api_key: Optional[str] = None,
    gemini_tts_model: str = "gemini-3.8-flash-tts",
) -> tuple[bytes, str]:
    """Synthesize a single Khmer preview clip with full persona mastering."""
    cleaned = (text or "").strip()
    if not cleaned:
        raise ValueError("Text for TTS preview cannot be empty.")

    profile = resolve_voice_profile(voice)

    with tempfile.TemporaryDirectory() as td:
        tdir = Path(td)

        if profile["engine"] == "gemini":
            if not gemini_api_key or not gemini_api_key.strip():
                raise ValueError(
                    "សូមបញ្ចូល Gemini API Key នៅក្នុង Tab «AI បកប្រែ» ដើម្បីប្រើសំឡេង Gemini 3.8 AI ឬជ្រើសរើស Free Studio Voices។"
                )
            style_parts = [profile.get("style_hint", "natural warm native Khmer speaker")]
            if emotion and emotion.lower() not in {"natural", "neutral"}:
                style_parts.append(f"with {emotion} tone")
            if rate >= 15:
                style_parts.append("slightly brisk pace")
            elif rate <= -15:
                style_parts.append("calm slower pace")
            wav_bytes = await asyncio.to_thread(
                _synth_gemini_tts_sync,
                cleaned,
                profile["base_voice"],
                ", ".join(style_parts),
                gemini_api_key,
                gemini_tts_model or "gemini-3.8-flash-tts",
            )
            raw_wav = tdir / "gem.wav"
            raw_wav.write_bytes(wav_bytes)
            out_mp3 = tdir / "preview.mp3"
            af = "highpass=f=75,acompressor=threshold=-18dB:ratio=2.2:attack=10:release=120" if studio_polish else ""
            await asyncio.to_thread(_apply_ffmpeg_audio_filter, raw_wav, out_mp3, af, "mp3")
            return out_mp3.read_bytes(), "audio/mpeg"

        # Edge-TTS Studio Persona
        raw_mp3 = tdir / "raw.mp3"
        await _synth_edge_to_file(cleaned, profile, rate, pitch, raw_mp3)

        af = profile.get("af_filter", "") if studio_polish else ""
        if af:
            polished = tdir / "polished.mp3"
            await asyncio.to_thread(_apply_ffmpeg_audio_filter, raw_mp3, polished, af, "mp3")
            return polished.read_bytes(), "audio/mpeg"

        return raw_mp3.read_bytes(), "audio/mpeg"


async def _synth_one_cue(
    semaphore: asyncio.Semaphore,
    idx: int,
    cue: Cue,
    dubbing: DubbingConfig,
    tts_dir: Path,
    gemini_api_key: Optional[str] = None,
) -> tuple[int, Optional[Path]]:
    cleaned = (cue.km or "").strip()
    if not cleaned:
        return idx, None

    profile = pick_voice_for_cue(cue, dubbing)
    # If user picked a Gemini voice without a key, fall back seamlessly to matching-gender Free Studio voice
    if profile["engine"] == "gemini" and not (gemini_api_key and gemini_api_key.strip()):
        profile = resolve_voice_profile(
            "sreymom_sweet" if cue.gender == "female" else "piseth_cinema",
            cue.gender,
        )

    out_wav = tts_dir / f"cue_{idx:04d}.wav"

    async with semaphore:
        for attempt in range(3):
            try:
                if profile["engine"] == "gemini" and gemini_api_key:
                    style_parts = [profile.get("style_hint", "natural warm native Khmer speaker")]
                    if cue.emotion and cue.emotion.lower() not in {"natural", "neutral"}:
                        style_parts.append(f"with {cue.emotion} expression")
                    wav_bytes = await asyncio.to_thread(
                        _synth_gemini_tts_sync,
                        cleaned,
                        profile["base_voice"],
                        ", ".join(style_parts),
                        gemini_api_key,
                        dubbing.gemini_tts_model or "gemini-3.8-flash-tts",
                    )
                    raw_gem = tts_dir / f"cue_{idx:04d}_gem.wav"
                    raw_gem.write_bytes(wav_bytes)
                    af = (
                        "highpass=f=75,acompressor=threshold=-18dB:ratio=2.2:attack=10:release=120"
                        if dubbing.studio_polish
                        else ""
                    )
                    await asyncio.to_thread(_apply_ffmpeg_audio_filter, raw_gem, out_wav, af, "wav")
                    if out_wav.exists() and out_wav.stat().st_size > 200:
                        return idx, out_wav
                else:
                    raw_mp3 = tts_dir / f"cue_{idx:04d}_raw.mp3"
                    await _synth_edge_to_file(cleaned, profile, dubbing.rate, dubbing.pitch, raw_mp3)
                    if raw_mp3.exists() and raw_mp3.stat().st_size > 100:
                        af = profile.get("af_filter", "") if dubbing.studio_polish else ""
                        await asyncio.to_thread(_apply_ffmpeg_audio_filter, raw_mp3, out_wav, af, "wav")
                        return idx, out_wav
            except Exception:
                if attempt == 2:
                    # Final graceful fallback to Edge-TTS if Gemini TTS failed on a specific cue
                    if profile["engine"] == "gemini":
                        fb = resolve_voice_profile(
                            "sreymom_sweet" if cue.gender == "female" else "piseth_cinema",
                            cue.gender,
                        )
                        try:
                            raw_mp3 = tts_dir / f"cue_{idx:04d}_fb.mp3"
                            await _synth_edge_to_file(cleaned, fb, dubbing.rate, dubbing.pitch, raw_mp3)
                            af = fb.get("af_filter", "") if dubbing.studio_polish else ""
                            await asyncio.to_thread(_apply_ffmpeg_audio_filter, raw_mp3, out_wav, af, "wav")
                            return idx, out_wav
                        except Exception:
                            return idx, None
                    return idx, None
                await asyncio.sleep(0.6 * (attempt + 1))

    return idx, None


async def build_dubbed_audio_track(
    cues: list[Cue],
    total_duration: float,
    dubbing: DubbingConfig,
    project_dir: Path,
    gemini_api_key: Optional[str] = None,
    on_progress: Optional[Callable[[float, str], None]] = None,
) -> tuple[Path, Path]:
    """Generate gender-matched Khmer neural voiceover clips and assemble a synced studio track."""
    tts_dir = project_dir / "tts_clips"
    tts_dir.mkdir(parents=True, exist_ok=True)

    valid_cues = [(i, c) for i, c in enumerate(cues) if (c.km or "").strip()]
    total = max(1, len(valid_cues))

    male_cnt = sum(1 for _, c in valid_cues if c.gender == "male")
    female_cnt = sum(1 for _, c in valid_cues if c.gender == "female")

    if on_progress:
        if dubbing.auto_gender:
            on_progress(
                0.05,
                f"កំពុងបង្កើតសំឡេងខ្មែរ Auto ប្រុស/ស្រី (♂ {male_cnt} • ♀ {female_cnt})...",
            )
        else:
            on_progress(0.05, f"កំពុងបង្កើតសំឡេងខ្មែរ ({len(valid_cues)} ឃ្លា)...")

    concurrency = 3 if dubbing.tts_engine == "gemini" else 5
    semaphore = asyncio.Semaphore(concurrency)
    tasks = [
        _synth_one_cue(semaphore, i, c, dubbing, tts_dir, gemini_api_key)
        for i, c in valid_cues
    ]

    clip_map: dict[int, Path] = {}
    completed = 0
    for coro in asyncio.as_completed(tasks):
        idx, path = await coro
        completed += 1
        if path is not None:
            clip_map[idx] = path
        if on_progress:
            on_progress(
                0.05 + 0.70 * (completed / total),
                f"បង្កើតសំឡេងខ្មែរ {completed}/{total} ឃ្លា...",
            )

    if on_progress:
        on_progress(0.78, "កំពុងរៀបចំ Sync សំឡេងខ្មែរឱ្យត្រូវពេលវេលាវីដេអូ...")

    last_cue_end = max((c.end for c in cues), default=0.0)
    track_ms = max(1000, int(round(max(total_duration, last_cue_end + 0.5) * 1000)))
    timeline = AudioSegment.silent(duration=track_ms, frame_rate=44100).set_channels(2)

    cursor_end_ms = 0
    sorted_indices = sorted(clip_map.keys(), key=lambda i: cues[i].start)

    for pos, idx in enumerate(sorted_indices):
        cue = cues[idx]
        wav_path = clip_map[idx]
        try:
            seg = AudioSegment.from_file(str(wav_path)).set_frame_rate(44100).set_channels(2)
        except Exception:
            continue

        start_ms = max(0, int(round(cue.start * 1000)))
        if start_ms < cursor_end_ms:
            start_ms = cursor_end_ms + 30

        if pos + 1 < len(sorted_indices):
            next_start_ms = int(round(cues[sorted_indices[pos + 1]].start * 1000))
            slot_ms = max(450, next_start_ms - start_ms - 60)
        else:
            slot_ms = max(600, track_ms - start_ms)

        cue_len_ms = len(seg)
        if dubbing.auto_sync and cue_len_ms > slot_ms and slot_ms >= 350:
            ratio = cue_len_ms / float(slot_ms)
            speed = min(float(dubbing.max_speedup), max(1.02, ratio))
            if speed > 1.03:
                fast_wav = tts_dir / f"cue_{idx:04d}_fast.wav"
                try:
                    await asyncio.to_thread(
                        _apply_ffmpeg_audio_filter,
                        wav_path,
                        fast_wav,
                        f"atempo={speed:.4f}",
                        "wav",
                    )
                    seg = AudioSegment.from_file(str(fast_wav)).set_frame_rate(44100).set_channels(2)
                except Exception:
                    pass

        if len(seg) > 60:
            seg = seg.fade_in(16).fade_out(22)

        if start_ms + len(seg) > len(timeline):
            extra = (start_ms + len(seg)) - len(timeline) + 250
            timeline = timeline + AudioSegment.silent(duration=extra, frame_rate=44100).set_channels(2)

        timeline = timeline.overlay(seg, position=start_ms)
        cursor_end_ms = start_ms + len(seg)

    target_ms = max(1000, int(round(total_duration * 1000))) if total_duration > 0 else len(timeline)
    if len(timeline) > target_ms + 500:
        timeline = timeline[: target_ms + 500]

    dub_wav = project_dir / "dub_track.wav"
    dub_mp3 = project_dir / "dub_track.mp3"

    timeline.export(str(dub_wav), format="wav")
    timeline.export(str(dub_mp3), format="mp3", bitrate="192k")

    if on_progress:
        on_progress(1.0, "បញ្ចប់ការបង្កើតសំឡេងបញ្ចូលខ្មែរ!")

    return dub_wav, dub_mp3
