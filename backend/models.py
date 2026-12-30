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


class VideoEditorConfig(BaseModel):
    # 1. Color & Crop
    preset: Literal["original", "vivid", "cinema", "warm", "cool"] = "original"
    brightness: int = Field(default=0, ge=-50, le=50)
    contrast: int = Field(default=100, ge=50, le=150)
    saturation: int = Field(default=100, ge=0, le=200)
    sharpen: float = Field(default=0.0, ge=0.0, le=2.0)
    denoise: int = Field(default=0, ge=0, le=10)
    scale: float = Field(default=1.0, ge=1.0, le=1.5)
    flip_h: bool = False
    crop_enabled: bool = False
    crop_top: int = Field(default=0, ge=0, le=25)
    crop_bottom: int = Field(default=0, ge=0, le=25)
    crop_left: int = Field(default=0, ge=0, le=25)
    crop_right: int = Field(default=0, ge=0, le=25)

    # 2. Blur / Mask
    blur_enabled: bool = False
    blur_mode: Literal["blur", "solid"] = "blur"
    blur_color: str = "#000000"
    blur_strength: int = Field(default=12, ge=2, le=30)
    blur_x: int = Field(default=5, ge=0, le=95)
    blur_y: int = Field(default=80, ge=0, le=95)
    blur_w: int = Field(default=90, ge=5, le=100)
    blur_h: int = Field(default=14, ge=4, le=50)

    # 3. Logo / Watermark
    logo_enabled: bool = False
    logo_filename: Optional[str] = None
    logo_position: Literal["top-left", "top-right", "bottom-left", "bottom-right"] = "top-right"
    logo_size: int = Field(default=14, ge=5, le=40)
    logo_opacity: float = Field(default=0.85, ge=0.1, le=1.0)

    # 4. Ads / Scrolling Ticker
    ads_enabled: bool = False
    ads_text: str = ""
    ads_position: Literal["top", "bottom"] = "top"
    ads_speed: int = Field(default=90, ge=30, le=250)
    ads_font_size: int = Field(default=26, ge=14, le=64)
    ads_color: str = "#FDE047"
    ads_bg_color: str = "#000000"
    ads_bg_opacity: float = Field(default=0.55, ge=0.0, le=1.0)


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
    video_editor: VideoEditorConfig = Field(default_factory=VideoEditorConfig)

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
    video_editor: Optional[VideoEditorConfig] = None
    cues: Optional[list[Cue]] = None
    gemini_api_key: Optional[str] = None
