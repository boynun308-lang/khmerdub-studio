import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
  Sparkles,
  Film,
} from "lucide-react";

function fmtTimecode(sec = 0) {
  const s = Math.max(0, sec);
  const mins = Math.floor(s / 60);
  const secs = Math.floor(s % 60);
  const tenths = Math.floor((s % 1) * 10);
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}.${tenths}`;
}

export default function VideoPlayer({
  t,
  project,
  cues,
  subtitleStyle,
  videoEditor,
  fonts,
  currentTime,
  onTimeUpdate,
  seekTarget,
  previewMode,
  setPreviewMode,
}) {
  const videoRef = useRef(null);
  const containerRef = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [duration, setDuration] = useState(project?.duration || 0);

  const hasFinal = Boolean(project?.outputs?.final_video_url);
  const videoSrc =
    previewMode === "final" && hasFinal
      ? project.outputs.final_video_url
      : project?.outputs?.original_video_url;

  useEffect(() => {
    setDuration(project?.duration || 0);
  }, [project?.duration]);

  // Handle external seek requests (e.g., clicking a subtitle cue)
  useEffect(() => {
    if (seekTarget && videoRef.current) {
      videoRef.current.currentTime = seekTarget.time;
      if (seekTarget.autoplay) {
        videoRef.current.play().catch(() => {});
      }
    }
  }, [seekTarget]);

  // Keep playhead roughly synced when switching between Original and Final
  const handleSwitchMode = (mode) => {
    const tNow = videoRef.current?.currentTime || 0;
    const wasPlaying = playing;
    setPreviewMode(mode);
    setTimeout(() => {
      if (videoRef.current) {
        videoRef.current.currentTime = tNow;
        if (wasPlaying) videoRef.current.play().catch(() => {});
      }
    }, 80);
  };

  const activeCue = useMemo(() => {
    return cues.find((c) => currentTime >= c.start && currentTime <= c.end) || null;
  }, [cues, currentTime]);

  const fontMeta = useMemo(() => {
    return (
      fonts?.find((f) => f.id === subtitleStyle.font_id) || {
        css: "'Battambang', 'Kantumruy Pro', sans-serif",
      }
    );
  }, [fonts, subtitleStyle.font_id]);

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      v.play().catch(() => {});
    } else {
      v.pause();
    }
  };

  const skip = (delta) => {
    const v = videoRef.current;
    if (!v) return;
    v.currentTime = Math.max(0, Math.min(duration || v.duration || 0, v.currentTime + delta));
  };

  const toggleFullscreen = () => {
    if (!containerRef.current) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else {
      containerRef.current.requestFullscreen?.().catch(() => {});
    }
  };

  const positionClass =
    subtitleStyle.position === "top"
      ? "items-start"
      : subtitleStyle.position === "middle"
      ? "items-center"
      : "items-end";

  // Show live interactive CSS subtitle preview on Original stream (or if hardsub isn't burned in)
  const showLiveOverlay =
    Boolean(activeCue) && (previewMode === "original" || !subtitleStyle.burn_in);

  // Live Video Editor CSS Preview (only on Original stream so Final isn't double-filtered)
  const applyLiveEdits = previewMode === "original" && Boolean(videoEditor);
  const ve = videoEditor || {};
  const liveFilter = useMemo(() => {
    if (!applyLiveEdits) return undefined;
    const b = 1 + (ve.brightness || 0) / 100;
    const c = (ve.contrast ?? 100) / 100;
    const s = (ve.saturation ?? 100) / 100;
    let extra = "";
    if (ve.preset === "warm") extra = " sepia(0.14)";
    if (ve.preset === "cool") extra = " hue-rotate(8deg)";
    return `brightness(${b.toFixed(2)}) contrast(${c.toFixed(2)}) saturate(${s.toFixed(2)})${extra}`;
  }, [applyLiveEdits, ve.brightness, ve.contrast, ve.saturation, ve.preset]);

  const liveTransform = useMemo(() => {
    if (!applyLiveEdits) return undefined;
    const sx = (ve.flip_h ? -1 : 1) * (ve.scale || 1);
    const sy = ve.scale || 1;
    return `scale(${sx.toFixed(2)}, ${sy.toFixed(2)})`;
  }, [applyLiveEdits, ve.flip_h, ve.scale]);

  const liveClipPath = useMemo(() => {
    if (!applyLiveEdits || !ve.crop_enabled) return undefined;
    return `inset(${ve.crop_top || 0}% ${ve.crop_right || 0}% ${ve.crop_bottom || 0}% ${ve.crop_left || 0}%)`;
  }, [applyLiveEdits, ve.crop_enabled, ve.crop_top, ve.crop_right, ve.crop_bottom, ve.crop_left]);

  const logoSrc =
    ve.logo_preview_url ||
    (ve.logo_filename && project?.id ? `/media/${project.id}/${ve.logo_filename}` : null);

  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div className="glass-panel flex flex-col overflow-hidden rounded-2xl shadow-panel">
      {/* Top Bar: Mode Switcher */}
      <div className="flex items-center justify-between gap-2 border-b border-white/[0.07] px-4 py-2.5 bg-white/[0.02]">
        <div className="flex items-center gap-1.5 rounded-xl bg-black/40 p-1 border border-white/[0.07]">
          <button
            onClick={() => handleSwitchMode("original")}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              previewMode === "original"
                ? "bg-white/12 text-white shadow"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <Film className="h-3.5 w-3.5 text-slate-300" />
            <span>{t.origPreview}</span>
          </button>
          <button
            onClick={() => hasFinal && handleSwitchMode("final")}
            disabled={!hasFinal}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              previewMode === "final" && hasFinal
                ? "bg-gradient-to-r from-amber-500/30 to-indigo-500/30 text-amber-200 border border-amber-400/35 shadow"
                : "text-slate-400 hover:text-slate-200 disabled:opacity-40 disabled:cursor-not-allowed"
            }`}
          >
            <Sparkles className="h-3.5 w-3.5 text-amber-400" />
            <span>{t.finalPreview}</span>
          </button>
        </div>

        <div className="hidden sm:flex items-center gap-2 font-mono text-[11px] text-slate-400">
          <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]" />
          <span>
            {project?.width}×{project?.height} • {project?.fps || 30}fps
          </span>
        </div>
      </div>

      {/* Cinema Frame */}
      <div
        ref={containerRef}
        className="relative flex aspect-video w-full items-center justify-center bg-[#03050A] overflow-hidden select-none"
      >
        <video
          ref={videoRef}
          key={videoSrc}
          src={videoSrc}
          muted={muted}
          playsInline
          onClick={togglePlay}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => setPlaying(false)}
          onLoadedMetadata={(e) => {
            if (e.currentTarget.duration) setDuration(e.currentTarget.duration);
          }}
          onTimeUpdate={(e) => onTimeUpdate(e.currentTarget.currentTime)}
          style={{
            filter: liveFilter,
            transform: liveTransform,
            clipPath: liveClipPath,
            transition: "transform 120ms ease, filter 120ms ease",
          }}
          className="max-h-full max-w-full object-contain cursor-pointer"
        />

        {/* Live Blur / Mask Overlay */}
        {applyLiveEdits && ve.blur_enabled && (
          <div
            className="pointer-events-none absolute rounded-md border border-indigo-400/40"
            style={{
              left: `${ve.blur_x ?? 5}%`,
              top: `${ve.blur_y ?? 80}%`,
              width: `${ve.blur_w ?? 90}%`,
              height: `${ve.blur_h ?? 14}%`,
              backgroundColor: ve.blur_mode === "solid" ? ve.blur_color || "#000000" : "rgba(0,0,0,0.12)",
              backdropFilter: ve.blur_mode === "blur" ? `blur(${ve.blur_strength || 12}px)` : undefined,
            }}
          />
        )}

        {/* Live Logo Overlay */}
        {applyLiveEdits && ve.logo_enabled && logoSrc && (
          <img
            src={logoSrc}
            alt="Logo"
            className="pointer-events-none absolute object-contain"
            style={{
              width: `${ve.logo_size || 14}%`,
              opacity: ve.logo_opacity ?? 0.85,
              top: (ve.logo_position || "top-right").startsWith("top") ? "12px" : undefined,
              bottom: (ve.logo_position || "top-right").startsWith("bottom") ? "12px" : undefined,
              left: (ve.logo_position || "top-right").endsWith("left") ? "12px" : undefined,
              right: (ve.logo_position || "top-right").endsWith("right") ? "12px" : undefined,
            }}
          />
        )}

        {/* Live Ads Scrolling Ticker Overlay */}
        {applyLiveEdits && ve.ads_enabled && ve.ads_text?.trim() && (
          <div
            className={`pointer-events-none absolute left-0 right-0 overflow-hidden whitespace-nowrap py-1.5 px-3 ${
              ve.ads_position === "bottom" ? "bottom-0" : "top-0"
            }`}
            style={{
              backgroundColor: ve.ads_bg_color || "#000000",
              opacity: Math.max(0.15, ve.ads_bg_opacity ?? 0.55),
              color: ve.ads_color || "#FDE047",
              fontSize: `${Math.max(12, Math.round((ve.ads_font_size || 26) * 0.65))}px`,
              fontWeight: 700,
            }}
          >
            <div className="inline-block animate-pulse">{ve.ads_text}</div>
          </div>
        )}

        {/* Live Interactive Subtitle Preview Overlay */}
        {showLiveOverlay && (
          <div
            className={`pointer-events-none absolute inset-0 flex justify-center px-6 text-center ${positionClass}`}
            style={{
              paddingBottom:
                subtitleStyle.position === "bottom"
                  ? `${Math.max(12, Math.round(subtitleStyle.margin_v * 0.7))}px`
                  : undefined,
              paddingTop:
                subtitleStyle.position === "top"
                  ? `${Math.max(12, Math.round(subtitleStyle.margin_v * 0.7))}px`
                  : undefined,
            }}
          >
            <div
              className="max-w-[90%] rounded-xl px-4 py-2 transition-all duration-100"
              style={{
                backgroundColor: subtitleStyle.bg_box
                  ? `rgba(6, 10, 20, ${subtitleStyle.bg_opacity})`
                  : "transparent",
                backdropFilter:
                  subtitleStyle.bg_box && subtitleStyle.bg_opacity > 0.1
                    ? "blur(6px)"
                    : undefined,
              }}
            >
              <div
                style={{
                  fontFamily: fontMeta.css,
                  fontSize: `${Math.max(14, Math.round(subtitleStyle.font_size * 0.78))}px`,
                  fontWeight: subtitleStyle.bold ? 700 : 500,
                  color: subtitleStyle.text_color,
                  lineHeight: 1.45,
                  textShadow:
                    !subtitleStyle.bg_box || subtitleStyle.outline_width > 0
                      ? `0 2px ${Math.max(3, subtitleStyle.outline_width * 2)}px ${subtitleStyle.outline_color}, 0 0 2px ${subtitleStyle.outline_color}`
                      : undefined,
                }}
              >
                {activeCue.km || activeCue.zh}
              </div>
              {subtitleStyle.bilingual && activeCue.zh && activeCue.km && (
                <div
                  className="mt-1 opacity-90"
                  style={{
                    fontSize: `${Math.max(11, Math.round(subtitleStyle.font_size * 0.56))}px`,
                    color: subtitleStyle.secondary_color || "#CBD5E1",
                    textShadow: `0 1px 4px ${subtitleStyle.outline_color}`,
                  }}
                >
                  {activeCue.zh}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Studio Transport Bar & Cue Timeline Scrubber */}
      <div className="border-t border-white/[0.07] bg-[#090E1A] px-4 py-3">
        {/* Timeline Track with Cue Highlights */}
        <div
          className="group relative mb-3 h-3 cursor-pointer flex items-center"
          onClick={(e) => {
            if (!videoRef.current || !duration) return;
            const rect = e.currentTarget.getBoundingClientRect();
            const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
            videoRef.current.currentTime = ratio * duration;
          }}
        >
          <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-white/10 group-hover:h-2 transition-all">
            {/* Subtitle cue density ticks */}
            {duration > 0 &&
              cues.map((c) => {
                const left = (c.start / duration) * 100;
                const width = Math.max(0.5, ((c.end - c.start) / duration) * 100);
                return (
                  <div
                    key={c.id}
                    className="absolute top-0 bottom-0 bg-indigo-400/35"
                    style={{ left: `${left}%`, width: `${width}%` }}
                  />
                );
              })}
            {/* Played progress */}
            <div
              className="absolute left-0 top-0 bottom-0 rounded-full bg-gradient-to-r from-amber-400 to-orange-500"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          {/* Playhead knob */}
          <div
            className="pointer-events-none absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-amber-300 shadow-[0_0_10px_rgba(251,191,36,0.9)] ring-2 ring-[#090E1A]"
            style={{ left: `${progressPct}%` }}
          />
        </div>

        {/* Transport Buttons */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              onClick={togglePlay}
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/35 text-amber-300 transition"
            >
              {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 ml-0.5" />}
            </button>
            <button
              onClick={() => skip(-5)}
              className="rounded-lg p-2 text-slate-400 hover:bg-white/[0.06] hover:text-white transition"
              title="-5s"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
            <button
              onClick={() => skip(5)}
              className="rounded-lg p-2 text-slate-400 hover:bg-white/[0.06] hover:text-white transition"
              title="+5s"
            >
              <RotateCw className="h-4 w-4" />
            </button>
            <span className="ml-2 font-mono text-xs text-slate-300">
              <span className="text-amber-300">{fmtTimecode(currentTime)}</span>
              <span className="mx-1.5 text-slate-600">/</span>
              <span className="text-slate-400">{fmtTimecode(duration)}</span>
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setMuted((m) => !m)}
              className="rounded-lg p-2 text-slate-400 hover:bg-white/[0.06] hover:text-white transition"
            >
              {muted ? <VolumeX className="h-4 w-4 text-rose-400" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <button
              onClick={toggleFullscreen}
              className="rounded-lg p-2 text-slate-400 hover:bg-white/[0.06] hover:text-white transition"
            >
              <Maximize2 className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
