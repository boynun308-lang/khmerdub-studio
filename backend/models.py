from __future__ import annotations

from typing import Literal, Optional
from pydantic import BaseModel, Field


class SubtitleStyle(BaseModel):
    burn_in: bool = True
    bilingual: bool = False
    font_id: str = "battambang"
    font_size: int = Field(default=28, ge=14, le=72)
    text_color: str = "#FFFFFF"
    secondary_color: str = "#CBD5E1"
    outline_color: str = "#090D16"
    outline_width: float = Field(default=2.2, ge=0.0, le=6.0)
    bg_box: bool = True
    bg_opacity: float = Field(default=0.62, ge=0.0, le=1.0)
    position: Literal["bottom", "top", "middle"] = "bottom"
    margin_v: int = Field(default=34, ge=8, le=180)
    bold: bool = False


class DubbingConfig(BaseModel):
    enabled: bool = True
    tts_engine: Literal["edge", "gemini"] = "edge"
    gemini_tts_model: str = "gemini-3.8-flash-tts"
    auto_gender: bool = True
    male_voice: str = "piseth_cinema"
    female_voice: str = "sreymom_sweet"
    voice: str = "piseth_natural"  # used when auto_gender=False
    studio_polish: bool = True
    rate: int = Field(default=0, ge=-35, le=45)
    pitch: int = Field(default=0, ge=-15, le=15)
    auto_sync: bool = True
    max_speedup: float = Field(default=1.35, ge=1.0, le=1.8)
    original_volume: float = Field(default=0.12, ge=0.0, le=1.0)
    dub_volume: float = Field(default=1.15, ge=0.2, le=2.0)


class RecapConfig(BaseModel):
    style: Literal["classic", "tiktok", "cdrama", "suspense", "comedy"] = "classic"
    pacing: Literal["concise", "balanced", "detailed"] = "balanced"
    watch_visuals: bool = True
    narrator_voice: str = "piseth_narrator"
    include_hook: bool = True
    include_outro: bool = True
    custom_hook: str = ""
    custom_outro: str = "កុំភ្លេចចុច Like និង Follow ដើម្បីតាមដានវគ្គបន្តណា!"
    story_context: str = ""


class RecapSummary(BaseModel):
    title_km: str = ""
    hook_km: str = ""
    social_caption: str = ""
    hashtags: list[str] = Field(default_factory=list)
    full_script: str = ""


class PipelineConfig(BaseModel):
    workflow_mode: Literal["dub", "recap"] = "dub"
    engine_mode: Literal["free", "gemini"] = "free"
    transcribe_mode: Literal["whisper", "gemini_audio"] = "whisper"
    whisper_model: str = "small"
    gemini_api_key: Optional[str] = None
    gemini_model: str = "gemini-helium"
    translation_style: Literal["natural", "drama", "viral", "formal"] = "natural"
    custom_glossary: str = ""
    dubbing: DubbingConfig = Field(default_factory=DubbingConfig)
    recap: RecapConfig = Field(default_factory=RecapConfig)
    subtitle_style: SubtitleStyle = Field(default_factory=SubtitleStyle)

    def sanitized(self) -> "PipelineConfig":
        data = self.model_dump()
        data["gemini_api_key"] = None
        return PipelineConfig(**data)


class Cue(BaseModel):
    id: str
    start: float = Field(ge=0.0)
    end: float = Field(ge=0.0)
    zh: str = ""
    km: str = ""
    gender: Literal["male", "female"] = "male"
    voice_override: Optional[str] = None
    emotion: Optional[str] = None
    speaker: Optional[str] = None


class ProjectOutputs(BaseModel):
    original_video_url: Optional[str] = None
    thumbnail_url: Optional[str] = None
    final_video_url: Optional[str] = None
    dub_audio_url: Optional[str] = None
    srt_km_url: Optional[str] = None
    srt_bi_url: Optional[str] = None
    vtt_km_url: Optional[str] = None


class ProjectState(BaseModel):
    id: str
    title: str
    filename: str
    created_at: str
    updated_at: str
    duration: float = 0.0
    width: int = 1280
    height: int = 720
    fps: float = 30.0
    size_bytes: int = 0
    status: Literal["uploaded", "processing", "ready", "error"] = "uploaded"
    stage: str = "idle"
    progress: int = 0
    status_message: str = ""
    error: Optional[str] = None
    logs: list[str] = Field(default_factory=list)
    cues: list[Cue] = Field(default_factory=list)
    recap_summary: Optional[RecapSummary] = None
    config: PipelineConfig = Field(default_factory=PipelineConfig)
    outputs: ProjectOutputs = Field(default_factory=ProjectOutputs)


class UpdateCuesRequest(BaseModel):
    cues: list[Cue]


class RetranslateCueRequest(BaseModel):
    zh: str
    context_before: str = ""
    context_after: str = ""
    engine_mode: Literal["free", "gemini"] = "free"
    gemini_api_key: Optional[str] = None
    gemini_model: str = "gemini-helium"
    translation_style: Literal["natural", "drama", "viral", "formal"] = "natural"
    custom_glossary: str = ""


class PreviewTTSRequest(BaseModel):
    text: str
    voice: str = "piseth_natural"
    rate: int = 0
    pitch: int = 0
    studio_polish: bool = True
    emotion: Optional[str] = None
    gemini_api_key: Optional[str] = None
    gemini_tts_model: str = "gemini-3.8-flash-tts"


class RenderRequest(BaseModel):
    dubbing: DubbingConfig = Field(default_factory=DubbingConfig)
    subtitle_style: SubtitleStyle = Field(default_factory=SubtitleStyle)
    cues: Optional[list[Cue]] = None
    gemini_api_key: Optional[str] = None
