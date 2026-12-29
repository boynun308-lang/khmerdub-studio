import React, { useRef, useState } from "react";
import {
  BookOpen,
  CheckCircle2,
  Clock,
  Film,
  Mic2,
  PlayCircle,
  Sparkles,
  Subtitles,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { formatDuration } from "./Header";
import { RunningStudioRibbon, StudioLogoEmblem } from "./StudioLogo";

export default function UploadStage({
  t,
  lang,
  workflowMode,
  setWorkflowMode,
  onUploadFile,
  uploading,
  uploadPct,
  projects,
  onSelectProject,
  onDeleteProject,
}) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  const handleFiles = (files) => {
    if (!files || !files.length || uploading) return;
    onUploadFile(files[0]);
  };

  return (
    <div className="relative overflow-hidden">
      {/* Ambient floating cinema aurora orbs */}
      <div className="pointer-events-none absolute -top-24 left-1/4 h-72 w-72 rounded-full bg-indigo-600/15 blur-[110px] animate-aurora" />
      <div
        className="pointer-events-none absolute top-16 right-1/5 h-64 w-64 rounded-full bg-amber-500/14 blur-[110px] animate-aurora"
        style={{ animationDelay: "3s" }}
      />

      <div className="relative mx-auto max-w-6xl px-4 py-8 lg:py-12">
        {/* Hero Centerpiece with Bouncing Animated Studio Logo */}
        <div className="text-center max-w-3xl mx-auto mb-7">
          <div className="mb-5 flex justify-center">
            <StudioLogoEmblem size="xl" active />
          </div>

          <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-gradient-to-r from-amber-400/12 via-orange-500/10 to-indigo-500/12 px-4 py-1.5 text-[11px] font-bold tracking-widest text-amber-200 uppercase mb-4 shadow-[0_0_24px_-6px_rgba(251,191,36,0.35)]">
            <Sparkles className="h-3.5 w-3.5 text-amber-400 animate-pulse" />
            <span>{t.heroBadge}</span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white leading-[1.2]">
            {t.heroTitle1}
            <span className="block mt-1.5 bg-gradient-to-r from-amber-200 via-orange-400 to-indigo-400 bg-[length:200%_auto] bg-clip-text text-transparent animate-text-shimmer">
              {t.heroTitle2}
            </span>
          </h1>
          <p className="mt-3.5 text-sm sm:text-base text-slate-400 leading-relaxed max-w-2xl mx-auto">
            {t.heroDesc}
          </p>
        </div>

        {/* Running Logo & Capability Marquee Strip */}
        <div className="mb-7">
          <RunningStudioRibbon lang={lang} />
        </div>

        {/* Mode Selection Cards before upload */}
        <div className="mx-auto max-w-3xl mb-6">
          <div className="mb-2.5 text-center text-xs font-semibold text-slate-400">
            {t.chooseModeLabel}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <button
              type="button"
              onClick={() => setWorkflowMode("dub")}
              className={`group flex items-start gap-3.5 rounded-2xl p-4 text-left transition-all duration-300 hover:-translate-y-0.5 ${
                workflowMode === "dub"
                  ? "bg-gradient-to-br from-sky-500/20 via-indigo-500/14 to-slate-900/90 border border-sky-400/55 shadow-[0_0_32px_-8px_rgba(56,189,248,0.45)]"
                  : "glass-panel hover:border-white/20"
              }`}
            >
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky-500/20 border border-sky-400/35 text-sky-300 transition-transform duration-300 group-hover:scale-105">
                <Mic2 className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-white">{t.modeDub}</div>
                <p className="mt-1 text-xs text-slate-400 leading-snug">{t.modeDubDesc}</p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setWorkflowMode("recap")}
              className={`group flex items-start gap-3.5 rounded-2xl p-4 text-left transition-all duration-300 hover:-translate-y-0.5 ${
                workflowMode === "recap"
                  ? "bg-gradient-to-br from-amber-500/22 via-orange-500/14 to-indigo-500/18 border border-amber-400/60 shadow-gold-glow"
                  : "glass-panel hover:border-white/20"
              }`}
            >
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 border border-amber-400/35 text-amber-300 transition-transform duration-300 group-hover:scale-105">
                <BookOpen className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-white">{t.modeRecap}</span>
                  <span className="rounded-full bg-amber-400/20 px-2 py-0.5 text-[9px] font-bold uppercase text-amber-300 border border-amber-400/35">
                    HOT
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-400 leading-snug">{t.modeRecapDesc}</p>
              </div>
            </button>
          </div>
        </div>

        {/* Luxury Viewfinder Dropzone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            handleFiles(e.dataTransfer.files);
          }}
          onClick={() => !uploading && inputRef.current?.click()}
          className={`group relative mx-auto max-w-3xl cursor-pointer overflow-hidden rounded-[26px] p-[1.5px] transition-all duration-300 ${
            dragging
              ? "scale-[1.015] bg-gradient-to-r from-amber-400 via-orange-500 to-indigo-500 shadow-gold-glow"
              : "bg-gradient-to-br from-amber-400/35 via-white/10 to-indigo-500/45 hover:from-amber-400/75 hover:via-pink-500/50 hover:to-indigo-500/75 shadow-panel"
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            accept="video/*,.mp4,.mov,.mkv,.webm,.avi"
            className="hidden"
            onChange={(e) => handleFiles(e.target.files)}
          />

          <div className="relative flex flex-col items-center justify-center rounded-[24.5px] bg-gradient-to-b from-[#0C1222]/96 to-[#070B15]/98 px-6 py-12 sm:py-14 text-center">
            {/* Subtle Cinema Viewfinder Corner Brackets */}
            <span className="pointer-events-none absolute left-4 top-4 h-5 w-5 rounded-tl-lg border-l-2 border-t-2 border-amber-400/45 transition-all group-hover:border-amber-300" />
            <span className="pointer-events-none absolute right-4 top-4 h-5 w-5 rounded-tr-lg border-r-2 border-t-2 border-amber-400/45 transition-all group-hover:border-amber-300" />
            <span className="pointer-events-none absolute bottom-4 left-4 h-5 w-5 rounded-bl-lg border-b-2 border-l-2 border-indigo-400/45 transition-all group-hover:border-indigo-300" />
            <span className="pointer-events-none absolute bottom-4 right-4 h-5 w-5 rounded-br-lg border-b-2 border-r-2 border-indigo-400/45 transition-all group-hover:border-indigo-300" />

            <div className="pointer-events-none absolute -top-20 h-56 w-56 rounded-full bg-amber-500/12 blur-3xl transition-opacity duration-500 group-hover:opacity-100 opacity-65" />

            <div className="relative mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400/22 via-orange-500/15 to-indigo-500/22 border border-amber-400/35 shadow-inner transition-transform duration-300 group-hover:scale-110 group-hover:-translate-y-1">
              <UploadCloud className="h-8 w-8 text-amber-300" />
            </div>

            {uploading ? (
              <div className="w-full max-w-sm">
                <p className="text-base font-semibold text-white mb-3">
                  {t.uploading} ({uploadPct}%)
                </p>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="progress-shimmer h-full rounded-full transition-all duration-200"
                    style={{ width: `${Math.max(8, uploadPct)}%` }}
                  />
                </div>
              </div>
            ) : (
              <>
                <h2 className="text-lg sm:text-xl font-bold text-white">{t.dropTitle}</h2>
                <p className="mt-2 text-xs sm:text-sm text-slate-400">{t.dropHint}</p>
                <button
                  type="button"
                  className="btn-premium mt-5 inline-flex items-center gap-2 rounded-xl px-7 py-3 text-sm font-bold text-white"
                >
                  <Film className="h-4 w-4" />
                  <span>{t.chooseFile}</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* 3 Studio Feature Cards */}
        <div className="mx-auto mt-10 grid max-w-5xl grid-cols-1 gap-4 sm:grid-cols-3">
          {[
            {
              icon: BookOpen,
              color: "text-amber-300 bg-amber-400/12 border-amber-400/30",
              title: t.feat1Title,
              desc: t.feat1Desc,
            },
            {
              icon: Mic2,
              color: "text-pink-300 bg-pink-500/12 border-pink-400/30",
              title: t.feat2Title,
              desc: t.feat2Desc,
            },
            {
              icon: Subtitles,
              color: "text-emerald-300 bg-emerald-400/12 border-emerald-400/30",
              title: t.feat3Title,
              desc: t.feat3Desc,
            },
          ].map((f, idx) => (
            <div
              key={idx}
              className="glass-panel rounded-2xl p-5 transition-all duration-300 hover:border-amber-400/30 hover:-translate-y-1"
            >
              <div
                className={`mb-3.5 inline-flex h-11 w-11 items-center justify-center rounded-xl border ${f.color}`}
              >
                <f.icon className="h-5 w-5" />
              </div>
              <h3 className="text-sm font-bold text-white">{f.title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{f.desc}</p>
            </div>
          ))}
        </div>

        {/* Recent Projects Gallery */}
        {projects.length > 0 && (
          <div className="mx-auto mt-12 max-w-5xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-300">
                {t.recentProjects}
              </h3>
              <span className="rounded-full bg-white/[0.06] px-2.5 py-0.5 font-mono text-xs text-slate-400">
                {projects.length}
              </span>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {projects.slice(0, 6).map((p) => (
                <div
                  key={p.id}
                  onClick={() => onSelectProject(p.id)}
                  className="group glass-panel relative cursor-pointer overflow-hidden rounded-2xl transition-all duration-300 hover:border-amber-400/45 hover:-translate-y-1"
                >
                  <div className="relative aspect-video w-full overflow-hidden bg-slate-900">
                    {p.outputs?.thumbnail_url ? (
                      <img
                        src={p.outputs.thumbnail_url}
                        alt={p.title}
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-slate-600">
                        <Film className="h-10 w-10" />
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent" />
                    <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between">
                      <span className="inline-flex items-center gap-1 rounded-md bg-black/65 px-2 py-0.5 font-mono text-[11px] text-slate-200 backdrop-blur">
                        <Clock className="h-3 w-3 text-amber-400" />
                        {formatDuration(p.duration)}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {p.config?.workflow_mode === "recap" && (
                          <span className="rounded-md bg-amber-500/25 border border-amber-400/40 px-2 py-0.5 text-[10px] font-semibold text-amber-200 backdrop-blur">
                            Recap
                          </span>
                        )}
                        {p.status === "ready" && (
                          <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/20 border border-emerald-400/35 px-2 py-0.5 text-[10px] font-semibold text-emerald-300 backdrop-blur">
                            <CheckCircle2 className="h-3 w-3" />
                            Ready
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="absolute inset-0 flex items-center justify-center opacity-0 transition group-hover:opacity-100">
                      <PlayCircle className="h-12 w-12 text-white/90 drop-shadow-lg" />
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 p-3.5">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-white">{p.title}</p>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        {p.cues?.length || 0} {t.cuesCount} • {p.width}×{p.height}
                      </p>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteProject(p.id);
                      }}
                      title={t.deleteProject}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-500/15 hover:text-rose-400 transition"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
