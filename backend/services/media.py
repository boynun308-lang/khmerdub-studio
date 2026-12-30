from __future__ import annotations

import json
import subprocess
from pathlib import Path
from typing import Optional

from config import KHMER_FONTS
from models import Cue, DubbingConfig, SubtitleStyle, VideoEditorConfig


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


def _find_khmer_font_file() -> Optional[str]:
    candidates = [
        "/usr/share/fonts/truetype/khmeros/KhmerOSbattambang.ttf",
        "/usr/share/fonts/truetype/khmeros/KhmerOS.ttf",
        "/usr/share/fonts/truetype/noto/NotoSansKhmer-Regular.ttf",
        "C:/Windows/Fonts/KhmerUI.ttf",
        "C:/Windows/Fonts/arial.ttf",
    ]
    for p in candidates:
        if Path(p).exists():
            return p.replace("\\", "/").replace(":", "\\:")
    return None


def _escape_drawtext(text: str) -> str:
    return (
        text.replace("\\", "\\\\")
        .replace(":", "\\:")
        .replace("'", "\\'")
        .replace("%", "\\%")
        .replace("\n", " ")
        .strip()
    )


def _has_video_edits(ve: Optional[VideoEditorConfig], project_dir: Path) -> bool:
    if not ve:
        return False
    if (
        ve.preset != "original"
        or ve.brightness != 0
        or ve.contrast != 100
        or ve.saturation != 100
        or ve.sharpen > 0.01
        or ve.denoise > 0
        or ve.scale > 1.005
        or ve.flip_h
        or (ve.crop_enabled and (ve.crop_top or ve.crop_bottom or ve.crop_left or ve.crop_right))
        or ve.blur_enabled
        or (ve.logo_enabled and ve.logo_filename and (project_dir / ve.logo_filename).exists())
        or (ve.ads_enabled and bool(ve.ads_text.strip()))
    ):
        return True
    return False


def render_final_video(
    original_video: Path,
    project_dir: Path,
    dub_audio_path: Optional[Path],
    ass_path: Optional[Path],
    dubbing: DubbingConfig,
    subtitle_style: SubtitleStyle,
    has_original_audio: bool,
    output_path: Path,
    video_editor: Optional[VideoEditorConfig] = None,
) -> Path:
    """Render final MP4 with optional Video Editor filters, ASS Khmer hardsubs, and Khmer dubbing audio mix."""
    ve = video_editor or VideoEditorConfig()
    use_hardsub = bool(subtitle_style.burn_in and ass_path and ass_path.exists())
    use_dub = bool(dubbing.enabled and dub_audio_path and dub_audio_path.exists())
    use_logo = bool(ve.logo_enabled and ve.logo_filename and (project_dir / ve.logo_filename).exists())
    use_edits = _has_video_edits(ve, project_dir)
    need_reencode_video = use_hardsub or use_edits

    # Run inside project_dir with relative filenames so FFmpeg path escaping never fails
    cmd = ["ffmpeg", "-y", "-i", original_video.name]
    next_idx = 1
    dub_idx: Optional[int] = None
    logo_idx: Optional[int] = None

    if use_dub and dub_audio_path:
        cmd.extend(["-i", dub_audio_path.name])
        dub_idx = next_idx
        next_idx += 1

    if use_logo and ve.logo_filename:
        cmd.extend(["-i", ve.logo_filename])
        logo_idx = next_idx
        next_idx += 1

    filter_parts: list[str] = []
    v_cur = "0:v:0"
    v_step = 0

    def _next_v() -> str:
        nonlocal v_step
        v_step += 1
        return f"[v{v_step}]"

    # 1. Color, Denoise, Sharpen, Flip, Crop, Scale
    simple_vf: list[str] = []
    if ve.brightness != 0 or ve.contrast != 100 or ve.saturation != 100:
        b_val = max(-0.5, min(0.5, ve.brightness / 100.0))
        c_val = max(0.5, min(1.5, ve.contrast / 100.0))
        s_val = max(0.0, min(2.0, ve.saturation / 100.0))
        simple_vf.append(f"eq=brightness={b_val:.2f}:contrast={c_val:.2f}:saturation={s_val:.2f}")

    if ve.preset == "warm":
        simple_vf.append("colorbalance=rs=0.06:gs=0.02:bs=-0.06")
    elif ve.preset == "cool":
        simple_vf.append("colorbalance=rs=-0.05:gs=0.01:bs=0.07")
    elif ve.preset == "cinema":
        simple_vf.append("colorbalance=rs=0.03:bs=-0.03:rm=-0.02:bm=0.03")

    if ve.denoise > 0:
        d = ve.denoise * 0.9
        simple_vf.append(f"hqdn3d={d:.1f}:{d*0.75:.1f}:{d*1.2:.1f}:{d*0.9:.1f}")

    if ve.sharpen > 0.01:
        simple_vf.append(f"unsharp=5:5:{ve.sharpen:.2f}:5:5:0.0")

    if ve.flip_h:
        simple_vf.append("hflip")

    if ve.crop_enabled and (ve.crop_top or ve.crop_bottom or ve.crop_left or ve.crop_right):
        l_frac = ve.crop_left / 100.0
        r_frac = ve.crop_right / 100.0
        t_frac = ve.crop_top / 100.0
        b_frac = ve.crop_bottom / 100.0
        w_frac = max(0.2, 1.0 - l_frac - r_frac)
        h_frac = max(0.2, 1.0 - t_frac - b_frac)
        simple_vf.append(
            f"crop=iw*{w_frac:.3f}:ih*{h_frac:.3f}:iw*{l_frac:.3f}:ih*{t_frac:.3f},"
            "scale=trunc(iw/2)*2:trunc(ih/2)*2"
        )

    if ve.scale > 1.005:
        sc = max(1.0, min(1.5, ve.scale))
        simple_vf.append(
            f"scale=trunc(iw*{sc:.3f}/2)*2:trunc(ih*{sc:.3f}/2)*2,"
            f"crop=trunc(iw/{sc:.3f}/2)*2:trunc(ih/{sc:.3f}/2)*2"
        )

    if simple_vf:
        v_out = _next_v()
        filter_parts.append(f"[{v_cur}]{','.join(simple_vf)}{v_out}")
        v_cur = v_out.strip("[]")

    # 2. Blur / Mask box (cover original Chinese subtitles)
    if ve.blur_enabled:
        bx = ve.blur_x / 100.0
        by = ve.blur_y / 100.0
        bw = max(0.05, min(1.0 - bx, ve.blur_w / 100.0))
        bh = max(0.04, min(1.0 - by, ve.blur_h / 100.0))
        if ve.blur_mode == "solid":
            color_hex = ve.blur_color.strip().lstrip("#") or "000000"
            v_out = _next_v()
            filter_parts.append(
                f"[{v_cur}]drawbox=x=iw*{bx:.3f}:y=ih*{by:.3f}:w=iw*{bw:.3f}:h=ih*{bh:.3f}:color=0x{color_hex}@1.0:t=fill{v_out}"
            )
            v_cur = v_out.strip("[]")
        else:
            v_base = _next_v()
            v_crop = _next_v()
            v_out = _next_v()
            filter_parts.append(f"[{v_cur}]split=2{v_base}[vblursrc]")
            filter_parts.append(
                f"[vblursrc]crop=iw*{bw:.3f}:ih*{bh:.3f}:iw*{bx:.3f}:ih*{by:.3f},boxblur={ve.blur_strength}:1{v_crop}"
            )
            filter_parts.append(
                f"{v_base}{v_crop}overlay=W*{bx:.3f}:H*{by:.3f}{v_out}"
            )
            v_cur = v_out.strip("[]")

    # 3. Logo / Watermark overlay
    if use_logo and logo_idx is not None:
        v_out = _next_v()
        pos_map = {
            "top-left": "20:20",
            "top-right": "W-w-20:20",
            "bottom-left": "20:H-h-20",
            "bottom-right": "W-w-20:H-h-20",
        }
        xy = pos_map.get(ve.logo_position, "W-w-20:20")
        logo_frac = max(0.05, min(0.4, ve.logo_size / 100.0))
        filter_parts.append(
            f"[{logo_idx}:v][{v_cur}]scale2ref=w=iw*{logo_frac:.3f}:h=-1[lgscaled][vref]"
        )
        filter_parts.append(
            f"[lgscaled]format=rgba,colorchannelmixer=aa={ve.logo_opacity:.2f}[lgalpha]"
        )
        filter_parts.append(f"[vref][lgalpha]overlay={xy}{v_out}")
        v_cur = v_out.strip("[]")

    # 4. Ads Scrolling Ticker (អក្សររត់)
    if ve.ads_enabled and ve.ads_text.strip():
        txt = _escape_drawtext(ve.ads_text)
        font_file = _find_khmer_font_file()
        bar_h = int(ve.ads_font_size * 1.7)
        y_box = "0" if ve.ads_position == "top" else f"ih-{bar_h}"
        y_txt = str(int(ve.ads_font_size * 0.35)) if ve.ads_position == "top" else f"h-{int(bar_h - ve.ads_font_size * 0.35)}"
        bg_hex = ve.ads_bg_color.strip().lstrip("#") or "000000"
        fg_hex = ve.ads_color.strip().lstrip("#") or "FDE047"
        ads_chain = []
        if ve.ads_bg_opacity > 0.01:
            ads_chain.append(
                f"drawbox=x=0:y={y_box}:w=iw:h={bar_h}:color=0x{bg_hex}@{ve.ads_bg_opacity:.2f}:t=fill"
            )
        font_part = f"fontfile='{font_file}':" if font_file else ""
        ads_chain.append(
            f"drawtext={font_part}text='{txt}':fontcolor=0x{fg_hex}:fontsize={ve.ads_font_size}:"
            f"x=w-mod(t*{ve.ads_speed}\\,w+tw):y={y_txt}"
        )
        v_out = _next_v()
        filter_parts.append(f"[{v_cur}]{','.join(ads_chain)}{v_out}")
        v_cur = v_out.strip("[]")

    # 5. Khmer ASS Hardsub
    if use_hardsub and ass_path:
        v_out = _next_v()
        filter_parts.append(f"[{v_cur}]ass={ass_path.name}{v_out}")
        v_cur = v_out.strip("[]")

    video_map = f"[{v_cur}]" if v_step > 0 else "0:v:0"
    audio_map: Optional[str] = None

    if use_dub and dub_idx is not None:
        orig_vol = max(0.0, min(1.0, dubbing.original_volume))
        dub_vol = max(0.1, min(2.0, dubbing.dub_volume))
        if has_original_audio and orig_vol > 0.01:
            filter_parts.append(f"[0:a:0]volume={orig_vol:.2f}[aorig]")
            filter_parts.append(f"[{dub_idx}:a:0]volume={dub_vol:.2f}[adub]")
            filter_parts.append(
                "[aorig][adub]amix=inputs=2:duration=first:dropout_transition=2:normalize=0[aout]"
            )
            audio_map = "[aout]"
        else:
            filter_parts.append(f"[{dub_idx}:a:0]volume={dub_vol:.2f}[aout]")
            audio_map = "[aout]"
    elif has_original_audio:
        audio_map = "0:a:0"

    if filter_parts:
        cmd.extend(["-filter_complex", ";".join(filter_parts)])

    cmd.extend(["-map", video_map])
    if audio_map:
        cmd.extend(["-map", audio_map])

    if need_reencode_video:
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
