from __future__ import annotations

import uuid
from pathlib import Path
from typing import Callable, Literal, Optional

from pydantic import BaseModel, Field

from config import TRANSLATION_STYLES
from models import Cue

_WHISPER_CACHE: dict[str, object] = {}


def _get_whisper_model(model_size: str):
    if model_size in _WHISPER_CACHE:
        return _WHISPER_CACHE[model_size]

    from faster_whisper import WhisperModel

    try:
        model = WhisperModel(model_size, device="cuda", compute_type="float16")
    except Exception:
        model = WhisperModel(model_size, device="cpu", compute_type="int8")

    _WHISPER_CACHE[model_size] = model
    return model


def transcribe_whisper_chinese(
    audio_wav: Path,
    model_size: str = "small",
    duration: float = 0.0,
    on_progress: Optional[Callable[[float, str], None]] = None,
) -> list[Cue]:
    if on_progress:
        on_progress(0.05, f"កំពុងផ្ទុក Whisper ({model_size}) / Loading Whisper ({model_size})...")

    model = _get_whisper_model(model_size)

    if on_progress:
        on_progress(0.15, "កំពុងស្តាប់សំឡេងភាសាចិន... / Transcribing Chinese speech...")

    segments, _info = model.transcribe(
        str(audio_wav),
        language="zh",
        vad_filter=True,
        vad_parameters={"min_silence_duration_ms": 400, "speech_pad_ms": 180},
        beam_size=5,
        condition_on_previous_text=True,
    )

    cues: list[Cue] = []
    for seg in segments:
        text = (seg.text or "").strip()
        if not text:
            continue
        start = round(max(0.0, float(seg.start)), 3)
        end = round(max(start + 0.15, float(seg.end)), 3)
        cues.append(
            Cue(
                id=uuid.uuid4().hex[:10],
                start=start,
                end=end,
                zh=text,
                km="",
                gender="male",
            )
        )
        if on_progress and duration > 0:
            frac = min(0.98, 0.15 + 0.82 * (end / duration))
            on_progress(frac, f"បានរកឃើញ {len(cues)} ឃ្លា ({end:.1f}s / {duration:.1f}s)")

    if on_progress:
        on_progress(1.0, f"បញ្ចប់ការបម្លែងសំឡេងចិន៖ {len(cues)} ឃ្លា")

    return cues


class _GeminiCueItem(BaseModel):
    start: float = Field(description="Start time in seconds (e.g. 1.25)")
    end: float = Field(description="End time in seconds (e.g. 4.80)")
    zh: str = Field(description="Exact spoken Chinese text in this segment")
    km: str = Field(description="Natural, fluent Khmer Unicode translation of the segment")
    gender: Literal["male", "female"] = Field(
        description="Voice gender of the speaker actually speaking this segment ('male' or 'female')"
    )
    emotion: str = Field(
        default="natural",
        description="Short vocal emotion style for dubbing (e.g. natural, warm, cheerful, emotional, dramatic, calm, urgent)",
    )


class _GeminiAudioTranscript(BaseModel):
    cues: list[_GeminiCueItem]


def transcribe_and_translate_gemini_audio(
    audio_mp3: Path,
    api_key: str,
    model_name: str = "gemini-helium",
    translation_style: str = "natural",
    custom_glossary: str = "",
    on_progress: Optional[Callable[[float, str], None]] = None,
) -> list[Cue]:
    from google import genai

    if not api_key or not api_key.strip():
        raise ValueError("Gemini API Key is required for Gemini Direct Audio mode.")

    style_meta = next((s for s in TRANSLATION_STYLES if s["id"] == translation_style), TRANSLATION_STYLES[0])
    glossary_block = (
        f"\nGlossary / Name Mappings (MUST follow strictly):\n{custom_glossary.strip()}\n"
        if custom_glossary.strip()
        else ""
    )

    client = genai.Client(api_key=api_key.strip())
    uploaded = None
    try:
        if on_progress:
            on_progress(0.15, "កំពុងបញ្ជូនសំឡេងទៅ Gemini AI... / Uploading audio to Gemini...")

        uploaded = client.files.upload(file=str(audio_mp3))

        if on_progress:
            on_progress(0.45, f"Gemini ({model_name}) កំពុងស្តាប់ បែងចែកភេទប្រុស/ស្រី និងបកប្រែចិន→ខ្មែរ...")

        system_instruction = (
            "You are an expert Chinese-to-Khmer subtitle & voice-dubbing director. "
            "Listen carefully to the Chinese audio, transcribe every spoken Chinese sentence with accurate "
            "start/end timestamps in seconds (keep each subtitle cue concise: 2 to 6 seconds each), "
            "accurately identify whether the speaker's voice is 'male' or 'female' (and tag their vocal emotion), "
            f"and provide a fluent Khmer Unicode translation. {style_meta['prompt']} "
            "Keep Khmer phrasing natural and concise enough to be comfortably spoken within the timestamp window. "
            "Return ONLY valid JSON matching the schema."
            f"{glossary_block}"
        )

        interaction = client.interactions.create(
            model=model_name,
            system_instruction=system_instruction,
            input=[
                {
                    "type": "text",
                    "text": "Transcribe all Chinese speech from this audio with precise start/end seconds, identify each speaker's gender (male/female) and vocal emotion, and translate each cue into natural Khmer Unicode.",
                },
                {
                    "type": "audio",
                    "uri": uploaded.uri,
                    "mime_type": uploaded.mime_type or "audio/mp3",
                },
            ],
            response_format={
                "type": "text",
                "mime_type": "application/json",
                "schema": _GeminiAudioTranscript.model_json_schema(),
            },
        )

        raw = (interaction.output_text or "").strip()
        parsed = _GeminiAudioTranscript.model_validate_json(raw)

        cues: list[Cue] = []
        for item in parsed.cues:
            zh = item.zh.strip()
            km = item.km.strip()
            if not zh and not km:
                continue
            start = round(max(0.0, float(item.start)), 3)
            end = round(max(start + 0.25, float(item.end)), 3)
            cues.append(
                Cue(
                    id=uuid.uuid4().hex[:10],
                    start=start,
                    end=end,
                    zh=zh,
                    km=km,
                    gender=item.gender,
                    emotion=(item.emotion or "natural").strip(),
                )
            )
        cues.sort(key=lambda c: c.start)

        if on_progress:
            on_progress(1.0, f"Gemini បានបកប្រែ និងបែងចែកសំឡេងប្រុស/ស្រីរួចរាល់៖ {len(cues)} ឃ្លា")
        return cues
    finally:
        if uploaded is not None and getattr(uploaded, "name", None):
            try:
                client.files.delete(name=uploaded.name)
            except Exception:
                pass
