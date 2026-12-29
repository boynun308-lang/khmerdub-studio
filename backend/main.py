from __future__ import annotations

import shutil
import tempfile
from pathlib import Path

from fastapi import FastAPI, File, HTTPException, Response, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from config import (
    GEMINI_MODELS,
    GEMINI_TTS_MODELS,
    KHMER_FONTS,
    KHMER_VOICES,
    PROJECTS_DIR,
    RECAP_STYLES,
    TRANSLATION_STYLES,
    WHISPER_MODELS,
)
from models import (
    PipelineConfig,
    PreviewTTSRequest,
    RenderRequest,
    RetranslateCueRequest,
    UpdateCuesRequest,
)
from services.media import export_subtitles
from services.pipeline import (
    create_project_from_upload,
    delete_project,
    list_projects,
    load_project,
    project_dir,
    save_project,
    start_full_job,
    start_rerender_job,
)
from services.translator import retranslate_single_cue
from services.tts import synthesize_preview_bytes

app = FastAPI(title="KhmerDub Studio API", version="1.2.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health():
    return {
        "status": "ok",
        "ffmpeg": shutil.which("ffmpeg") is not None,
        "ffprobe": shutil.which("ffprobe") is not None,
    }


@app.get("/api/options")
def get_options():
    return {
        "voices": KHMER_VOICES,
        "fonts": list(KHMER_FONTS.values()),
        "gemini_models": GEMINI_MODELS,
        "gemini_tts_models": GEMINI_TTS_MODELS,
        "whisper_models": WHISPER_MODELS,
        "translation_styles": TRANSLATION_STYLES,
        "recap_styles": RECAP_STYLES,
    }


@app.get("/api/projects")
def api_list_projects():
    return {"projects": [p.model_dump() for p in list_projects()]}


@app.get("/api/projects/{project_id}")
def api_get_project(project_id: str):
    proj = load_project(project_id)
    if not proj:
        raise HTTPException(status_code=404, detail="Project not found")
    return proj.model_dump()


@app.delete("/api/projects/{project_id}")
def api_delete_project(project_id: str):
    if not delete_project(project_id):
        raise HTTPException(status_code=404, detail="Project not found")
    return {"deleted": True, "id": project_id}


@app.post("/api/projects/upload")
async def api_upload_video(file: UploadFile = File(...)):
    if not file.filename:
        raise HTTPException(status_code=400, detail="Missing filename")

    suffix = Path(file.filename).suffix.lower() or ".mp4"
    with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
        tmp_path = Path(tmp.name)
        while True:
            chunk = await file.read(1024 * 1024)
            if not chunk:
                break
            tmp.write(chunk)

    try:
        proj = create_project_from_upload(file.filename, tmp_path)
        return proj.model_dump()
    except Exception as exc:
        tmp_path.unlink(missing_ok=True)
        raise HTTPException(status_code=400, detail=f"Failed to process video: {exc}")


@app.post("/api/projects/{project_id}/process")
async def api_process_project(project_id: str, config: PipelineConfig):
    proj = load_project(project_id)
    if not proj:
        raise HTTPException(status_code=404, detail="Project not found")
    try:
        start_full_job(project_id, config)
    except RuntimeError as exc:
        raise HTTPException(status_code=409, detail=str(exc))
    return {"started": True, "id": project_id}


@app.put("/api/projects/{project_id}/cues")
def api_update_cues(project_id: str, payload: UpdateCuesRequest):
    proj = load_project(project_id)
    if not proj:
        raise HTTPException(status_code=404, detail="Project not found")
    proj.cues = payload.cues
    pdir = project_dir(project_id)
    export_subtitles(proj.cues, pdir, proj.config.subtitle_style, proj.width, proj.height)
    proj.outputs.srt_km_url = f"/media/{project_id}/subtitles_km.srt"
    proj.outputs.srt_bi_url = f"/media/{project_id}/subtitles_bilingual.srt"
    proj.outputs.vtt_km_url = f"/media/{project_id}/subtitles_km.vtt"
    save_project(proj)
    return proj.model_dump()


@app.post("/api/projects/{project_id}/render")
async def api_rerender_project(project_id: str, req: RenderRequest):
    proj = load_project(project_id)
    if not proj:
        raise HTTPException(status_code=404, detail="Project not found")
    try:
        start_rerender_job(project_id, req)
    except RuntimeError as exc:
        raise HTTPException(status_code=409, detail=str(exc))
    return {"started": True, "id": project_id}


@app.post("/api/retranslate-cue")
def api_retranslate_cue(req: RetranslateCueRequest):
    try:
        km = retranslate_single_cue(
            zh=req.zh,
            context_before=req.context_before,
            context_after=req.context_after,
            engine_mode=req.engine_mode,
            gemini_api_key=req.gemini_api_key,
            gemini_model=req.gemini_model,
            translation_style=req.translation_style,
            custom_glossary=req.custom_glossary,
        )
        return {"km": km}
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))


@app.post("/api/tts/preview")
async def api_tts_preview(req: PreviewTTSRequest):
    try:
        audio_bytes, media_type = await synthesize_preview_bytes(
            text=req.text,
            voice=req.voice,
            rate=req.rate,
            pitch=req.pitch,
            studio_polish=req.studio_polish,
            emotion=req.emotion,
            gemini_api_key=req.gemini_api_key,
            gemini_tts_model=req.gemini_tts_model,
        )
        return Response(content=audio_bytes, media_type=media_type)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))


@app.get("/api/projects/{project_id}/download/{asset}")
def api_download_asset(project_id: str, asset: str):
    proj = load_project(project_id)
    if not proj:
        raise HTTPException(status_code=404, detail="Project not found")

    pdir = project_dir(project_id)
    mapping = {
        "video": (pdir / "final_khmer.mp4", f"{proj.title}_khmer.mp4", "video/mp4"),
        "dub": (pdir / "dub_track.mp3", f"{proj.title}_khmer_dub.mp3", "audio/mpeg"),
        "srt_km": (pdir / "subtitles_km.srt", f"{proj.title}_km.srt", "application/x-subrip"),
        "srt_bi": (pdir / "subtitles_bilingual.srt", f"{proj.title}_zh_km.srt", "application/x-subrip"),
        "vtt_km": (pdir / "subtitles_km.vtt", f"{proj.title}_km.vtt", "text/vtt"),
        "script": (pdir / "recap_script.txt", f"{proj.title}_recap_script.txt", "text/plain; charset=utf-8"),
    }
    if asset not in mapping:
        raise HTTPException(status_code=404, detail="Unknown asset type")

    file_path, download_name, media_type = mapping[asset]
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="Asset has not been generated yet")

    return FileResponse(
        path=str(file_path),
        filename=download_name,
        media_type=media_type,
    )


# Serve project media files (supports byte-range video seeking automatically)
app.mount("/media", StaticFiles(directory=str(PROJECTS_DIR)), name="media")

# If frontend is built into frontend/dist, serve it automatically from FastAPI too!
_FRONTEND_DIST = Path(__file__).resolve().parent.parent / "frontend" / "dist"
if _FRONTEND_DIST.exists():
    app.mount("/", StaticFiles(directory=str(_FRONTEND_DIST), html=True), name="frontend")
