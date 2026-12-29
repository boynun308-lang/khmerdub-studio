from __future__ import annotations

import json
import subprocess
from pathlib import Path
from typing import Optional

from config import KHMER_FONTS
from models import Cue, DubbingConfig, SubtitleStyle


def _run_ffmpeg(cmd: list[str], cwd: Optional[Path] = None) -> subprocess.CompletedProcess:
    result = subprocess.run(
        cmd,
        cwd=str(cwd) if cwd else None,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        encoding="utf-8",
        errors="replace",
    )
    if result.returncode != 0:
        tail = "\n".join(result.stderr.splitlines()[-18:])
        raise RuntimeError(f"FFmpeg command failed ({result.returncode}):\n{tail}")
    return result


def probe_video(video_path: Path) -> dict:
    cmd = [
        "ffprobe",
        "-v",
        "error",
        "-print_format",
        "json",
        "-show_format",
        "-show_streams",
        str(video_path),
    ]
    res = subprocess.run(
        cmd,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        encoding="utf-8",
        errors="replace",
    )
    if res.returncode != 0:
        raise RuntimeError(f"ffprobe failed: {res.stderr}")
    data = json.loads(res.stdout)
    fmt = data.get("format", {})
    streams = data.get("streams", [])
    v_stream = next((s for s in streams if s.get("codec_type") == "video"), {})
    a_stream = next((s for s in streams if s.get("codec_type") == "audio"), None)

    duration = float(fmt.get("duration") or v_stream.get("duration") or 0.0)
    width = int(v_stream.get("width") or 1280)
    height = int(v_stream.get("height") or 720)

    fps = 30.0
    rate_str = v_stream.get("r_frame_rate") or v_stream.get("avg_frame_rate") or "30/1"
    try:
        num, den = rate_str.split("/")
        if float(den) > 0:
            fps = round(float(num) / float(den), 2)
    except Exception:
        fps = 30.0

    return {
        "duration": duration,
        "width": width,
        "height": height,
        "fps": fps,
        "has_audio": a_stream is not None,
        "size_bytes": int(fmt.get("size") or video_path.stat().st_size),
    }


def generate_thumbnail(video_path: Path, out_path: Path, duration: float = 0.0) -> Path:
    seek = min(max(duration * 0.15, 0.5), 5.0) if duration > 1.0 else 0.0
    cmd = [
        "ffmpeg",
        "-y",
        "-ss",
        f"{seek:.2f}",
        "-i",
        str(video_path),
        "-vframes",
        "1",
        "-vf",
        "scale=640:-2",
        "-q:v",
        "3",
        str(out_path),
    ]
    try:
        _run_ffmpeg(cmd)
    except Exception:
        # Fallback to frame 0 if seek fails
        cmd[3] = "0"
        _run_ffmpeg(cmd)
    return out_path


def extract_audio_wav(video_path: Path, out_wav: Path, sample_rate: int = 16000) -> Path:
    cmd = [
        "ffmpeg",
        "-y",
        "-i",
        str(video_path),
        "-vn",
        "-ac",
        "1",
        "-ar",
        str(sample_rate),
        "-c:a",
        "pcm_s16le",
        str(out_wav),
    ]
    _run_ffmpeg(cmd)
    return out_wav


def extract_audio_mp3(video_path: Path, out_mp3: Path) -> Path:
    cmd = [
        "ffmpeg",
        "-y",
        "-i",
        str(video_path),
        "-vn",
        "-ac",
        "1",
        "-ar",
        "24000",
        "-b:a",
        "64k",
        str(out_mp3),
    ]
    _run_ffmpeg(cmd)
    return out_mp3


def create_recap_proxy_video(video_path: Path, out_mp4: Path, has_audio: bool = True) -> Path:
    """Create a compact 480p proxy video so Gemini can watch scenes + hear audio quickly."""
    cmd = [
        "ffmpeg",
        "-y",
        "-i",
        str(video_path),
        "-vf",
        "scale='min(854,iw)':-2,fps=2",
        "-c:v",
        "libx264",
        "-preset",
        "ultrafast",
        "-crf",
        "32",
        "-pix_fmt",
        "yuv420p",
    ]
    if has_audio:
        cmd.extend(["-c:a", "aac", "-ac", "1", "-ar", "16000", "-b:a", "48k"])
    else:
        cmd.append("-an")
    cmd.extend(["-movflags", "+faststart", str(out_mp4)])
    _run_ffmpeg(cmd)
    return out_mp4


def _fmt_srt_time(seconds: float) -> str:
    ms_total = max(0, int(round(seconds * 1000)))
    h = ms_total // 3_600_000
    m = (ms_total % 3_600_000) // 60_000
    s = (ms_total % 60_000) // 1000
    ms = ms_total % 1000
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def _fmt_vtt_time(seconds: float) -> str:
    return _fmt_srt_time(seconds).replace(",", ".")


def _fmt_ass_time(seconds: float) -> str:
    cs_total = max(0, int(round(seconds * 100)))
    h = cs_total // 360_000
    m = (cs_total % 360_000) // 6000
    s = (cs_total % 6000) // 100
    cs = cs_total % 100
    return f"{h}:{m:02d}:{s:02d}.{cs:02d}"


def _hex_to_ass_color(hex_color: str, alpha_0_to_1: float = 1.0) -> str:
    """Convert #RRGGBB + opacity (1=opaque, 0=transparent) into ASS &HAABBGGRR."""
    h = hex_color.strip().lstrip("#")
    if len(h) == 3:
        h = "".join(c * 2 for c in h)
    if len(h) != 6:
        h = "FFFFFF"
    r = int(h[0:2], 16)
    g = int(h[2:4], 16)
    b = int(h[4:6], 16)
    # In ASS, alpha 00 = opaque, FF = transparent
    a = int(round((1.0 - max(0.0, min(1.0, alpha_0_to_1))) * 255))
    return f"&H{a:02X}{b:02X}{g:02X}{r:02X}"


def _escape_ass_text(text: str) -> str:
    return (
        text.replace("\\", r"\\")
        .replace("{", r"\{")
        .replace("}", r"\}")
        .replace("\r\n", "\n")
        .replace("\n", r"\N")
        .strip()
    )


def export_subtitles(
    cues: list[Cue],
    project_dir: Path,
    style: SubtitleStyle,
    video_width: int,
    video_height: int,
) -> dict[str, Path]:
    srt_km = project_dir / "subtitles_km.srt"
    srt_bi = project_dir / "subtitles_bilingual.srt"
    vtt_km = project_dir / "subtitles_km.vtt"
    ass_path = project_dir / "subtitles.ass"

    km_lines: list[str] = []
    bi_lines: list[str] = []
    vtt_lines: list[str] = ["WEBVTT", ""]

    for idx, cue in enumerate(cues, start=1):
        start_s = _fmt_srt_time(cue.start)
        end_s = _fmt_srt_time(max(cue.end, cue.start + 0.1))
        km_txt = (cue.km or "").strip()
        zh_txt = (cue.zh or "").strip()

        km_lines.append(f"{idx}\n{start_s} --> {end_s}\n{km_txt}\n")
        bi_body = f"{km_txt}\n{zh_txt}" if (km_txt and zh_txt) else (km_txt or zh_txt)
        bi_lines.append(f"{idx}\n{start_s} --> {end_s}\n{bi_body}\n")
        vtt_lines.append(f"{_fmt_vtt_time(cue.start)} --> {_fmt_vtt_time(max(cue.end, cue.start + 0.1))}\n{km_txt}\n")

    srt_km.write_text("\n".join(km_lines), encoding="utf-8-sig")
    srt_bi.write_text("\n".join(bi_lines), encoding="utf-8-sig")
    vtt_km.write_text("\n".join(vtt_lines), encoding="utf-8")

    # Build ASS subtitle file scaled cleanly to video resolution
    font_meta = KHMER_FONTS.get(style.font_id, KHMER_FONTS["battambang"])
    font_name = font_meta["ffmpeg_name"]

    # Scale font size proportionally to video height (reference 720p)
    scale = max(0.55, video_height / 720.0)
    scaled_font = max(16, int(round(style.font_size * scale)))
    scaled_zh_font = max(13, int(round(scaled_font * 0.72)))
    scaled_margin_v = int(round(style.margin_v * scale))
    scaled_margin_lr = max(28, int(round(video_width * 0.05)))

    alignment = {"bottom": 2, "middle": 5, "top": 8}.get(style.position, 2)
    primary_c = _hex_to_ass_color(style.text_color, 1.0)
    secondary_c = _hex_to_ass_color(style.secondary_color, 0.95)
    outline_c = _hex_to_ass_color(style.outline_color, 1.0)
    box_c = _hex_to_ass_color("#060A14", style.bg_opacity if style.bg_box else 0.0)

    border_style = 3 if (style.bg_box and style.bg_opacity > 0.02) else 1
    outline_px = round(max(1.5, style.outline_width * scale), 1) if border_style == 1 else round(max(6.0, 8.0 * scale), 1)
    shadow_px = 0 if border_style == 3 else round(1.5 * scale, 1)
    bold_flag = -1 if style.bold else 0

    ass_header = f"""[Script Info]
Title: KhmerDub Studio Subtitles
ScriptType: v4.00+
PlayResX: {video_width}
PlayResY: {video_height}
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: KhmerMain,{font_name},{scaled_font},{primary_c},{primary_c},{box_c if border_style == 3 else outline_c},{box_c},{bold_flag},0,0,0,100,100,0,0,{border_style},{outline_px},{shadow_px},{alignment},{scaled_margin_lr},{scaled_margin_lr},{scaled_margin_v},1
Style: ChineseSub,Microsoft YaHei,{scaled_zh_font},{secondary_c},{secondary_c},{outline_c},{box_c},0,0,0,0,100,100,0,0,1,{round(1.4 * scale, 1)},0,{alignment},{scaled_margin_lr},{scaled_margin_lr},{scaled_margin_v},1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    events: list[str] = []
    for cue in cues:
        start_a = _fmt_ass_time(cue.start)
        end_a = _fmt_ass_time(max(cue.end, cue.start + 0.12))
        km_escaped = _escape_ass_text(cue.km)
        zh_escaped = _escape_ass_text(cue.zh)
        if not km_escaped and not zh_escaped:
            continue
        if style.bilingual and zh_escaped and km_escaped:
            zh_override = f"{{\\rChineseSub}}{zh_escaped}{{\\rKhmerMain}}"
            combined = f"{km_escaped}\\N{zh_override}"
            events.append(f"Dialogue: 0,{start_a},{end_a},KhmerMain,,0,0,0,,{combined}")
        else:
            body = km_escaped or zh_escaped
            events.append(f"Dialogue: 0,{start_a},{end_a},KhmerMain,,0,0,0,,{body}")

    ass_path.write_text(ass_header + "\n".join(events) + "\n", encoding="utf-8-sig")

    return {
        "srt_km": srt_km,
        "srt_bi": srt_bi,
        "vtt_km": vtt_km,
        "ass": ass_path,
    }


def render_final_video(
    original_video: Path,
    project_dir: Path,
    dub_audio_path: Optional[Path],
    ass_path: Optional[Path],
    dubbing: DubbingConfig,
    subtitle_style: SubtitleStyle,
    has_original_audio: bool,
    output_path: Path,
) -> Path:
    """Render final MP4 with optional ASS Khmer hardsubs and optional Khmer dubbing audio mix."""
    use_hardsub = bool(subtitle_style.burn_in and ass_path and ass_path.exists())
    use_dub = bool(dubbing.enabled and dub_audio_path and dub_audio_path.exists())

    # Run inside project_dir with relative ASS filename so FFmpeg Windows path escaping never fails
    cmd = ["ffmpeg", "-y", "-i", original_video.name]
    if use_dub and dub_audio_path:
        cmd.extend(["-i", dub_audio_path.name])

    filter_parts: list[str] = []
    video_map = "0:v:0"
    audio_map: Optional[str] = None

    if use_hardsub and ass_path:
        filter_parts.append(f"[0:v:0]ass={ass_path.name}[vout]")
        video_map = "[vout]"

    if use_dub:
        orig_vol = max(0.0, min(1.0, dubbing.original_volume))
        dub_vol = max(0.1, min(2.0, dubbing.dub_volume))
        if has_original_audio and orig_vol > 0.01:
            filter_parts.append(f"[0:a:0]volume={orig_vol:.2f}[aorig]")
            filter_parts.append(f"[1:a:0]volume={dub_vol:.2f}[adub]")
            filter_parts.append(
                "[aorig][adub]amix=inputs=2:duration=first:dropout_transition=2:normalize=0[aout]"
            )
            audio_map = "[aout]"
        else:
            filter_parts.append(f"[1:a:0]volume={dub_vol:.2f}[aout]")
            audio_map = "[aout]"
    elif has_original_audio:
        audio_map = "0:a:0"

    if filter_parts:
        cmd.extend(["-filter_complex", ";".join(filter_parts)])

    cmd.extend(["-map", video_map])
    if audio_map:
        cmd.extend(["-map", audio_map])

    if use_hardsub:
        cmd.extend(
            [
                "-c:v",
                "libx264",
                "-preset",
                "veryfast",
                "-crf",
                "20",
                "-pix_fmt",
                "yuv420p",
            ]
        )
    else:
        cmd.extend(["-c:v", "copy"])

    if audio_map:
        if use_dub:
            cmd.extend(["-c:a", "aac", "-b:a", "192k", "-ar", "44100"])
        else:
            cmd.extend(["-c:a", "copy"])

    cmd.extend(["-movflags", "+faststart", output_path.name])
    _run_ffmpeg(cmd, cwd=project_dir)
    return output_path
