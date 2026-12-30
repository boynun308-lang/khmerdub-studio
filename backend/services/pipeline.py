from __future__ import annotations

import asyncio
import shutil
import threading
import time
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

from config import PROJECTS_DIR
from models import Cue, PipelineConfig, ProjectOutputs, ProjectState, RecapSummary, RenderRequest
from services.gender import detect_cues_gender
from services.media import (
    create_recap_proxy_video,
    export_subtitles,
    extract_audio_mp3,
    extract_audio_wav,
    generate_thumbnail,
    probe_video,
    render_final_video,
)
from services.recap import (
    generate_recap_free,
    generate_recap_gemini_from_transcript,
    generate_recap_gemini_video,
)
from services.transcriber import (
    transcribe_and_translate_gemini_audio,
    transcribe_whisper_chinese,
)
from services.translator import translate_cues_free, translate_cues_gemini
from services.tts import build_dubbed_audio_track, resolve_voice_profile

_LOCK = threading.Lock()
_ACTIVE_JOBS: dict[str, asyncio.Task] = {}


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def project_dir(project_id: str) -> Path:
    return PROJECTS_DIR / project_id


def _state_file(project_id: str) -> Path:
    return project_dir(project_id) / "project.json"


def save_project(state: ProjectState) -> ProjectState:
    state.updated_at = _now_iso()
    state.config = state.config.sanitized()
    pdir = project_dir(state.id)
    pdir.mkdir(parents=True, exist_ok=True)
    tmp = _state_file(state.id).with_suffix(".tmp")
    with _LOCK:
        tmp.write_text(state.model_dump_json(indent=2), encoding="utf-8")
        tmp.replace(_state_file(state.id))
    return state


def load_project(project_id: str) -> Optional[ProjectState]:
    sf = _state_file(project_id)
    if not sf.exists():
        return None
    with _LOCK:
        raw = sf.read_text(encoding="utf-8")
    return ProjectState.model_validate_json(raw)


def list_projects() -> list[ProjectState]:
    items: list[ProjectState] = []
    if not PROJECTS_DIR.exists():
        return items
    for d in PROJECTS_DIR.iterdir():
        if d.is_dir() and (d / "project.json").exists():
            try:
                p = load_project(d.name)
                if p:
                    items.append(p)
            except Exception:
                continue
    items.sort(key=lambda x: x.updated_at, reverse=True)
    return items


def delete_project(project_id: str) -> bool:
    pdir = project_dir(project_id)
    if not pdir.exists():
        return False
    task = _ACTIVE_JOBS.pop(project_id, None)
    if task and not task.done():
        task.cancel()
    shutil.rmtree(pdir, ignore_errors=True)
    return True


def _media_url(project_id: str, filename: str, cache_bust: bool = True) -> str:
    base = f"/media/{project_id}/{filename}"
    return f"{base}?t={int(time.time() * 1000)}" if cache_bust else base


def create_project_from_upload(filename: str, temp_path: Path) -> ProjectState:
    pid = uuid.uuid4().hex[:12]
    pdir = project_dir(pid)
    pdir.mkdir(parents=True, exist_ok=True)

    ext = Path(filename).suffix.lower() or ".mp4"
    if ext not in {".mp4", ".mov", ".mkv", ".webm", ".avi", ".m4v"}:
        ext = ".mp4"

    orig_name = f"original{ext}"
    orig_path = pdir / orig_name
    shutil.move(str(temp_path), str(orig_path))

    meta = probe_video(orig_path)
    thumb_path = pdir / "thumb.jpg"
    try:
        generate_thumbnail(orig_path, thumb_path, meta["duration"])
        thumb_url = _media_url(pid, "thumb.jpg", cache_bust=False)
    except Exception:
        thumb_url = None

    title = Path(filename).stem
    now = _now_iso()
    state = ProjectState(
        id=pid,
        title=title,
        filename=orig_name,
        created_at=now,
        updated_at=now,
        duration=meta["duration"],
        width=meta["width"],
        height=meta["height"],
        fps=meta["fps"],
        size_bytes=meta["size_bytes"],
        status="uploaded",
        stage="idle",
        progress=0,
        status_message="វីដេអូត្រូវបានបង្ហោះរួចរាល់ — រួចរាល់សម្រាប់បកប្រែ ឬសម្រាយរឿង",
        logs=[
            f"[{datetime.now().strftime('%H:%M:%S')}] Uploaded {filename} ({meta['width']}x{meta['height']}, {meta['duration']:.1f}s)"
        ],
        outputs=ProjectOutputs(
            original_video_url=_media_url(pid, orig_name, cache_bust=False),
            thumbnail_url=thumb_url,
        ),
    )
    return save_project(state)


def _update_progress(
    project_id: str,
    stage: str,
    progress: int,
    message: str,
    log_line: Optional[str] = None,
    status: str = "processing",
) -> None:
    state = load_project(project_id)
    if not state:
        return
    state.status = status
    state.stage = stage
    state.progress = max(0, min(100, int(progress)))
    state.status_message = message
    state.error = None
    if log_line:
        stamp = datetime.now().strftime("%H:%M:%S")
        state.logs = (state.logs + [f"[{stamp}] {log_line}"])[-80:]
    save_project(state)


def _save_recap_script_file(pdir: Path, summary: RecapSummary) -> Path:
    script_path = pdir / "recap_script.txt"
    tags = " ".join(summary.hashtags or [])
    body = (
        f"=== ចំណងជើង / Title ===\n{summary.title_km}\n\n"
        f"=== Caption ===\n{summary.social_caption}\n{tags}\n\n"
        f"=== អត្ថបទសម្រាយរឿងពេញ / Full Script ===\n{summary.full_script}\n"
    )
    script_path.write_text(body, encoding="utf-8-sig")
    return script_path


async def _execute_full_pipeline(project_id: str, config: PipelineConfig) -> None:
    state = load_project(project_id)
    if not state:
        return

    pdir = project_dir(project_id)
    orig_video = pdir / state.filename
    api_key = (config.gemini_api_key or "").strip() or None
    state.config = config.sanitized()
    state.error = None
    save_project(state)

    try:
        meta = await asyncio.to_thread(probe_video, orig_video)
        has_orig_audio = bool(meta.get("has_audio", True))

        # ==================== STORY RECAP WORKFLOW (សម្រាយរឿង) ====================
        if config.workflow_mode == "recap":
            narrator_profile = resolve_voice_profile(config.recap.narrator_voice)
            narrator_gender = narrator_profile.get("gender", "male")

            # Use dedicated narrator voice consistently for Story Recap
            recap_dubbing = config.dubbing.model_copy(
                update={
                    "auto_gender": False,
                    "voice": narrator_profile["id"],
                    "tts_engine": narrator_profile.get("engine", config.dubbing.tts_engine),
                }
            )

            use_gemini_visual = (
                config.engine_mode == "gemini"
                and bool(api_key)
                and bool(config.recap.watch_visuals)
            )

            if use_gemini_visual:
                _update_progress(
                    project_id,
                    "extract",
                    8,
                    "កំពុងបង្រួមវីដេអូសម្រាប់ឱ្យ AI មើលសាច់រឿងផ្ទាល់...",
                    "Recap Stage 1/5: Creating 480p visual proxy for Gemini Story Recap",
                )
                proxy_mp4 = pdir / "recap_proxy.mp4"
                await asyncio.to_thread(create_recap_proxy_video, orig_video, proxy_mp4, has_orig_audio)

                _update_progress(
                    project_id,
                    "transcribe",
                    20,
                    f"Gemini ({config.gemini_model}) កំពុងមើលវីដេអូ និងនិពន្ធស្គ្រីបសម្រាយរឿង...",
                    f"Recap Stage 2-3/5: Gemini Visual+Audio Recap ({config.recap.style}, {config.recap.pacing})",
                )

                def _rv_cb(frac: float, msg: str):
                    pct = int(20 + frac * 46)
                    st = "transcribe" if frac < 0.45 else "translate"
                    _update_progress(project_id, st, pct, msg)

                cues, summary = await asyncio.to_thread(
                    generate_recap_gemini_video,
                    proxy_mp4,
                    api_key or "",
                    config.gemini_model,
                    config.recap,
                    state.duration,
                    narrator_gender,
                    config.custom_glossary,
                    _rv_cb,
                )
            else:
                if not has_orig_audio:
                    raise RuntimeError(
                        "វីដេអូនេះមិនមានសំឡេងទេ — សូមប្រើ Gemini AI Pro + បើក «AI មើលរូបភាពផ្ទាល់» ដើម្បីសម្រាយរឿងវីដេអូគ្មានសំឡេង!"
                    )

                _update_progress(
                    project_id,
                    "extract",
                    8,
                    "កំពុងដកយកសំឡេងពីវីដេអូដើម្បីវិភាគសាច់រឿង...",
                    "Recap Stage 1/5: Extracting source audio",
                )
                audio_wav = pdir / "source_16k.wav"
                await asyncio.to_thread(extract_audio_wav, orig_video, audio_wav, 16000)

                _update_progress(
                    project_id,
                    "transcribe",
                    18,
                    f"កំពុងស្តាប់សាច់រឿងចិន (Whisper {config.whisper_model})...",
                    f"Recap Stage 2/5: Transcribing dialogue with Whisper ({config.whisper_model})",
                )

                def _rw_cb(frac: float, msg: str):
                    _update_progress(project_id, "transcribe", int(18 + frac * 26), msg)

                raw_cues = await asyncio.to_thread(
                    transcribe_whisper_chinese,
                    audio_wav,
                    config.whisper_model,
                    state.duration,
                    _rw_cb,
                )
                if not raw_cues:
                    raise RuntimeError(
                        "មិនអាចរកឃើញសំឡេងនិយាយចិនទេ — សូមប្រើ Gemini AI Pro ដើម្បីឱ្យ AI មើលរូបភាពសម្រាយរឿងផ្ទាល់!"
                    )
                raw_cues = await asyncio.to_thread(detect_cues_gender, audio_wav, raw_cues)

                if config.engine_mode == "gemini" and api_key:
                    _update_progress(
                        project_id,
                        "translate",
                        48,
                        f"Gemini ({config.gemini_model}) កំពុងនិពន្ធស្គ្រីបសម្រាយរឿងខ្មែរ...",
                        f"Recap Stage 3/5: Writing Khmer recap script with Gemini ({config.recap.style})",
                    )

                    def _rt_cb(frac: float, msg: str):
                        _update_progress(project_id, "translate", int(48 + frac * 20), msg)

                    cues, summary = await asyncio.to_thread(
                        generate_recap_gemini_from_transcript,
                        raw_cues,
                        api_key,
                        config.gemini_model,
                        config.recap,
                        state.duration,
                        narrator_gender,
                        config.custom_glossary,
                        _rt_cb,
                    )
                else:
                    _update_progress(
                        project_id,
                        "translate",
                        48,
                        "កំពុងរៀបចំស្គ្រីបសម្រាយរឿងខ្មែរ (Free Studio Mode)...",
                        f"Recap Stage 3/5: Generating Free Mode Khmer recap ({config.recap.style})",
                    )

                    def _rf_cb(frac: float, msg: str):
                        _update_progress(project_id, "translate", int(48 + frac * 20), msg)

                    cues, summary = await asyncio.to_thread(
                        generate_recap_free,
                        raw_cues,
                        config.recap,
                        state.duration,
                        state.title,
                        narrator_gender,
                        _rf_cb,
                    )

            _save_recap_script_file(pdir, summary)
            st_recap = load_project(project_id)
            if st_recap:
                st_recap.cues = cues
                st_recap.recap_summary = summary
                st_recap.config.dubbing = recap_dubbing
                save_project(st_recap)

            _update_progress(
                project_id,
                "translate",
                68,
                f"និពន្ធស្គ្រីបសម្រាយរឿងរួចរាល់ ({len(cues)} វគ្គ)",
                f"Recap script ready: {len(cues)} narration beats | Title: {summary.title_km}",
            )

            await _run_dub_and_render_steps(
                project_id=project_id,
                cues=cues,
                dubbing=recap_dubbing,
                subtitle_style=config.subtitle_style,
                has_orig_audio=has_orig_audio,
                gemini_api_key=api_key,
                start_pct=69,
            )
            return

        # ==================== STANDARD DUB & TRANSLATE WORKFLOW ====================
        _update_progress(
            project_id,
            "extract",
            6,
            "កំពុងដកយកសំឡេងពីវីដេអូ... / Extracting audio track...",
            "Stage 1/5: Extracting audio with FFmpeg",
        )
        if not has_orig_audio:
            raise RuntimeError("វីដេអូនេះមិនមានសំឡេងទេ (Video has no audio track).")

        use_gemini_direct = (
            config.engine_mode == "gemini"
            and config.transcribe_mode == "gemini_audio"
            and bool(api_key)
        )

        audio_wav = pdir / "source_16k.wav"
        audio_mp3 = pdir / "source_gemini.mp3"

        if use_gemini_direct:
            await asyncio.to_thread(extract_audio_mp3, orig_video, audio_mp3)
        else:
            await asyncio.to_thread(extract_audio_wav, orig_video, audio_wav, 16000)

        _update_progress(
            project_id,
            "extract",
            15,
            "ដកយកសំឡេងរួចរាល់ / Audio extracted",
            "Audio extracted successfully",
        )

        # 2 & 3. Transcribe + Auto Gender Detection + Translate
        if use_gemini_direct:
            _update_progress(
                project_id,
                "transcribe",
                22,
                f"Gemini ({config.gemini_model}) កំពុងស្តាប់ បែងចែកភេទប្រុស/ស្រី និងបកប្រែចិន→ខ្មែរ...",
                f"Stage 2-3/5: Gemini Direct Audio Listen + Gender Detection ({config.gemini_model})",
            )

            def _gem_cb(frac: float, msg: str):
                pct = int(20 + frac * 45)
                stage_name = "transcribe" if frac < 0.5 else "translate"
                _update_progress(project_id, stage_name, pct, msg)

            cues = await asyncio.to_thread(
                transcribe_and_translate_gemini_audio,
                audio_mp3,
                api_key or "",
                config.gemini_model,
                config.translation_style,
                config.custom_glossary,
                _gem_cb,
            )
            m_cnt = sum(1 for c in cues if c.gender == "male")
            f_cnt = sum(1 for c in cues if c.gender == "female")
            _update_progress(
                project_id,
                "translate",
                68,
                f"Gemini បកប្រែរួចរាល់ ({len(cues)} ឃ្លា • ♂ {m_cnt} / ♀ {f_cnt})",
                f"Gemini produced {len(cues)} cues (Male: {m_cnt}, Female: {f_cnt})",
            )
        else:
            _update_progress(
                project_id,
                "transcribe",
                18,
                f"កំពុងបម្លែងសំឡេងចិនជាអក្សរ (Whisper {config.whisper_model})...",
                f"Stage 2/5: Running Faster-Whisper ({config.whisper_model}, zh)",
            )

            def _whisper_cb(frac: float, msg: str):
                _update_progress(project_id, "transcribe", int(18 + frac * 24), msg)

            cues = await asyncio.to_thread(
                transcribe_whisper_chinese,
                audio_wav,
                config.whisper_model,
                state.duration,
                _whisper_cb,
            )

            if not cues:
                raise RuntimeError(
                    "មិនអាចរកឃើញសំឡេងនិយាយភាសាចិនក្នុងវីដេអូនេះបានទេ (No Chinese speech detected)."
                )

            _update_progress(
                project_id,
                "transcribe",
                44,
                "កំពុងវិភាគសំឡេងប្រុស / ស្រី ស្វ័យប្រវត្តិ (Auto Voice Gender)...",
                "Detecting male/female voice pitch (F0) per cue",
            )
            cues = await asyncio.to_thread(detect_cues_gender, audio_wav, cues)
            m_cnt = sum(1 for c in cues if c.gender == "male")
            f_cnt = sum(1 for c in cues if c.gender == "female")
            _update_progress(
                project_id,
                "transcribe",
                46,
                f"បែងចែកសំឡេងរួចរាល់៖ ប្រុស {m_cnt} ឃ្លា • ស្រី {f_cnt} ឃ្លា",
                f"Acoustic gender detection complete: Male={m_cnt}, Female={f_cnt}",
            )

            st_mid = load_project(project_id)
            if st_mid:
                st_mid.cues = cues
                save_project(st_mid)

            if config.engine_mode == "gemini" and api_key:
                _update_progress(
                    project_id,
                    "translate",
                    48,
                    f"Gemini AI ({config.gemini_model}) កំពុងបកប្រែចិន → ខ្មែរ...",
                    f"Stage 3/5: Translating {len(cues)} cues with Gemini ({config.gemini_model})",
                )

                def _tr_cb(frac: float, msg: str):
                    _update_progress(project_id, "translate", int(48 + frac * 20), msg)

                cues = await asyncio.to_thread(
                    translate_cues_gemini,
                    cues,
                    api_key,
                    config.gemini_model,
                    config.translation_style,
                    config.custom_glossary,
                    _tr_cb,
                )
            else:
                _update_progress(
                    project_id,
                    "translate",
                    48,
                    "កំពុងបកប្រែភាសាចិន → ខ្មែរ (Free Studio Mode)...",
                    f"Stage 3/5: Translating {len(cues)} cues with Free Translator",
                )

                def _free_cb(frac: float, msg: str):
                    _update_progress(project_id, "translate", int(48 + frac * 20), msg)

                cues = await asyncio.to_thread(translate_cues_free, cues, _free_cb)

            _update_progress(
                project_id,
                "translate",
                68,
                f"បកប្រែជាភាសាខ្មែររួចរាល់ ({len(cues)} ឃ្លា)",
                f"Translated {len(cues)} cues into Khmer",
            )

        st_tr = load_project(project_id)
        if st_tr:
            st_tr.cues = cues
            save_project(st_tr)

        await _run_dub_and_render_steps(
            project_id=project_id,
            cues=cues,
            dubbing=config.dubbing,
            subtitle_style=config.subtitle_style,
            has_orig_audio=has_orig_audio,
            gemini_api_key=api_key,
            start_pct=69,
        )

    except asyncio.CancelledError:
        _update_progress(project_id, "cancelled", 0, "បានបោះបង់ដំណើរការ", "Job cancelled", status="uploaded")
    except Exception as exc:
        st_err = load_project(project_id)
        if st_err:
            st_err.status = "error"
            st_err.stage = "error"
            st_err.error = str(exc)
            st_err.status_message = f"មានបញ្ហា៖ {exc}"
            st_err.logs = (st_err.logs + [f"[{datetime.now().strftime('%H:%M:%S')}] ERROR: {exc}"])[-80:]
            save_project(st_err)


async def _run_dub_and_render_steps(
    project_id: str,
    cues: list[Cue],
    dubbing,
    subtitle_style,
    has_orig_audio: bool,
    gemini_api_key: Optional[str] = None,
    start_pct: int = 10,
) -> None:
    state = load_project(project_id)
    if not state:
        return
    pdir = project_dir(project_id)
    orig_video = pdir / state.filename

    dub_span = int((100 - start_pct) * 0.55)
    render_start = start_pct + dub_span

    dub_wav: Optional[Path] = None
    dub_mp3: Optional[Path] = None
    if dubbing.enabled and cues:
        mode_desc = (
            f"Auto ♂ {dubbing.male_voice} / ♀ {dubbing.female_voice}"
            if dubbing.auto_gender
            else dubbing.voice
        )
        _update_progress(
            project_id,
            "dubbing",
            start_pct,
            f"កំពុងបង្កើតសំឡេងបញ្ចូលខ្មែរ ({mode_desc})...",
            f"Stage 4/5: Synthesizing Khmer dubbing ({mode_desc}, engine={dubbing.tts_engine})",
        )

        def _tts_cb(frac: float, msg: str):
            _update_progress(project_id, "dubbing", int(start_pct + frac * dub_span), msg)

        dub_wav, dub_mp3 = await build_dubbed_audio_track(
            cues=cues,
            total_duration=state.duration,
            dubbing=dubbing,
            project_dir=pdir,
            gemini_api_key=gemini_api_key,
            on_progress=_tts_cb,
        )
    else:
        _update_progress(
            project_id,
            "dubbing",
            render_start,
            "រំលងការបញ្ចូលសំឡេង (ប្រើ Subtitle តែប៉ុណ្ណោះ)",
            "Stage 4/5: Voice dubbing disabled — skipping TTS",
        )

    _update_progress(
        project_id,
        "render",
        render_start + 2,
        "កំពុងបង្កើតឯកសារ Subtitle (SRT / VTT / ASS)...",
        "Stage 5/5: Generating subtitles and rendering final MP4",
    )

    sub_files = await asyncio.to_thread(
        export_subtitles,
        cues,
        pdir,
        subtitle_style,
        state.width,
        state.height,
    )

    _update_progress(
        project_id,
        "render",
        min(95, render_start + 8),
        "កំពុង Render វីដេអូសម្រេច (FFmpeg Khmer Hardsub + Audio Mix)...",
    )

    final_mp4 = pdir / "final_khmer.mp4"
    await asyncio.to_thread(
        render_final_video,
        orig_video,
        pdir,
        dub_wav,
        sub_files["ass"],
        dubbing,
        subtitle_style,
        has_orig_audio,
        final_mp4,
        state.config.video_editor,
    )

    final_state = load_project(project_id)
    if final_state:
        final_state.cues = cues
        final_state.config.dubbing = dubbing
        final_state.config.subtitle_style = subtitle_style
        final_state.outputs.final_video_url = _media_url(project_id, final_mp4.name)
        final_state.outputs.srt_km_url = _media_url(project_id, sub_files["srt_km"].name)
        final_state.outputs.srt_bi_url = _media_url(project_id, sub_files["srt_bi"].name)
        final_state.outputs.vtt_km_url = _media_url(project_id, sub_files["vtt_km"].name)
        if dub_mp3 and dub_mp3.exists():
            final_state.outputs.dub_audio_url = _media_url(project_id, dub_mp3.name)
        else:
            final_state.outputs.dub_audio_url = None
        final_state.status = "ready"
        final_state.stage = "done"
        final_state.progress = 100
        final_state.status_message = "បញ្ចប់ដោយជោគជ័យ! វីដេអូភាសាខ្មែររួចរាល់សម្រាប់ទស្សនា និងទាញយក។"
        final_state.logs = (
            final_state.logs
            + [f"[{datetime.now().strftime('%H:%M:%S')}] Completed! Final MP4, Khmer Audio, and Subtitles ready."]
        )[-80:]
        save_project(final_state)


async def _execute_rerender(project_id: str, req: RenderRequest) -> None:
    state = load_project(project_id)
    if not state:
        return
    pdir = project_dir(project_id)
    orig_video = pdir / state.filename
    api_key = (req.gemini_api_key or "").strip() or None

    cues = req.cues if req.cues is not None else state.cues
    state.cues = cues
    if state.recap_summary is not None:
        state.recap_summary.full_script = "\n\n".join(c.km for c in cues if (c.km or "").strip())
        _save_recap_script_file(pdir, state.recap_summary)
    state.config.dubbing = req.dubbing
    state.config.subtitle_style = req.subtitle_style
    if req.video_editor is not None:
        state.config.video_editor = req.video_editor
    state.status = "processing"
    state.stage = "dubbing"
    state.progress = 8
    state.error = None
    state.status_message = "កំពុង Render វីដេអូឡើងវិញតាមការកែប្រែថ្មី..."
    save_project(state)

    try:
        meta = await asyncio.to_thread(probe_video, orig_video)
        await _run_dub_and_render_steps(
            project_id=project_id,
            cues=cues,
            dubbing=req.dubbing,
            subtitle_style=req.subtitle_style,
            has_orig_audio=bool(meta.get("has_audio", True)),
            gemini_api_key=api_key,
            start_pct=12,
        )
    except Exception as exc:
        st_err = load_project(project_id)
        if st_err:
            st_err.status = "error"
            st_err.stage = "error"
            st_err.error = str(exc)
            st_err.status_message = f"មានបញ្ហាក្នុងការ Render៖ {exc}"
            st_err.logs = (st_err.logs + [f"[{datetime.now().strftime('%H:%M:%S')}] RENDER ERROR: {exc}"])[-80:]
            save_project(st_err)


def start_full_job(project_id: str, config: PipelineConfig) -> None:
    existing = _ACTIVE_JOBS.get(project_id)
    if existing and not existing.done():
        raise RuntimeError("Project is already processing.")
    task = asyncio.create_task(_execute_full_pipeline(project_id, config))
    _ACTIVE_JOBS[project_id] = task


def start_rerender_job(project_id: str, req: RenderRequest) -> None:
    existing = _ACTIVE_JOBS.get(project_id)
    if existing and not existing.done():
        raise RuntimeError("Project is already processing.")
    task = asyncio.create_task(_execute_rerender(project_id, req))
    _ACTIVE_JOBS[project_id] = task
