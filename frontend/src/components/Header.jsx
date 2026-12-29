import React from "react";
import {
  BookOpen,
  Download,
  FolderClock,
  Languages,
  Mic2,
  Plus,
  RefreshCw,
  Sparkles,
  Wand2,
} from "lucide-react";
import { StudioBrandWordmark, StudioLogoEmblem } from "./StudioLogo";

export function formatDuration(sec = 0) {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

export default function Header({
  t,
  lang,
  setLang,
  project,
  workflowMode,
  onChangeWorkflowMode,
  isProcessing,
  dirtyCues,
  onNewProject,
  onOpenHistory,
  onStartProcess,
  onRerender,
  onOpenExport,
  projectsCount,
}) {
  const hasOutput = Boolean(project?.outputs?.final_video_url);
  const hasCues = Boolean(project?.cues?.length);
  const isRecap = workflowMode === "recap";

  return (
    <header className="sticky top-0 z-40 h-[68px] border-b border-white/[0.08] bg-[#050812]/80 backdrop-blur-2xl">
      {/* Thin animated luminous top accent line */}
      <div className="progress-shimmer h-[2px] w-full opacity-75" />

      <div className="mx-auto flex h-[66px] max-w-[1680px] items-center justify-between gap-3 px-4 lg:px-6">
        {/* Animated Brand Logo + Mode Switcher */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={onNewProject}
            className="group flex items-center gap-3 text-left focus:outline-none"
          >
            <StudioLogoEmblem size="md" active />
            <div className="hidden sm:block">
              <StudioBrandWordmark sub={t.brandSub} />
            </div>
          </button>

          {/* Studio Mode Toggle Pill (when a project is active) */}
          {project && (
            <div className="hidden md:flex items-center gap-1 rounded-2xl bg-black/55 p-1 border border-white/[0.09] ml-2 shadow-inner">
              <button
                type="button"
                onClick={() => onChangeWorkflowMode("dub")}
                className={`flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-all ${
                  !isRecap
                    ? "bg-gradient-to-r from-sky-500/25 to-indigo-500/25 text-white border border-sky-400/35 shadow"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <Mic2 className="h-3.5 w-3.5 text-sky-400" />
                <span>{t.modeDub}</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeWorkflowMode("recap")}
                className={`flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-all ${
                  isRecap
                    ? "bg-gradient-to-r from-amber-500/30 to-orange-500/25 text-amber-200 border border-amber-400/45 shadow"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <BookOpen className="h-3.5 w-3.5 text-amber-400" />
                <span>{t.modeRecap}</span>
              </button>
            </div>
          )}

          {project && (
            <div className="hidden xl:flex items-center gap-2 ml-1 pl-3 border-l border-white/10 min-w-0">
              <div className="truncate max-w-[180px] text-xs font-semibold text-slate-200">
                {project.title}
              </div>
              <span className="shrink-0 rounded-full bg-white/[0.06] px-2.5 py-0.5 font-mono text-[10px] text-amber-200/90 border border-white/[0.08]">
                {formatDuration(project.duration)}
              </span>
            </div>
          )}
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setLang(lang === "km" ? "en" : "km")}
            className="flex items-center gap-1.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.11] border border-white/[0.09] px-3 py-2 text-xs font-semibold text-slate-200 transition"
            title="Switch Interface Language"
          >
            <Languages className="h-3.5 w-3.5 text-amber-400" />
            <span>{lang === "km" ? "ខ្មែរ" : "EN"}</span>
          </button>

          <button
            onClick={onOpenHistory}
            className="relative flex items-center gap-1.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.11] border border-white/[0.09] px-3 py-2 text-xs font-semibold text-slate-200 transition"
          >
            <FolderClock className="h-3.5 w-3.5 text-indigo-400" />
            <span className="hidden sm:inline">{t.history}</span>
            {projectsCount > 0 && (
              <span className="ml-0.5 rounded-full bg-indigo-500/30 border border-indigo-400/30 px-1.5 py-0.2 text-[10px] font-bold text-indigo-200">
                {projectsCount}
              </span>
            )}
          </button>

          {project && (
            <>
              <button
                onClick={onNewProject}
                className="flex items-center gap-1.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.11] border border-white/[0.09] px-2.5 py-2 text-xs font-semibold text-slate-200 transition"
                title={t.newProject}
              >
                <Plus className="h-3.5 w-3.5" />
                <span className="hidden 2xl:inline">{t.newProject}</span>
              </button>

              {hasCues && (
                <button
                  onClick={onRerender}
                  disabled={isProcessing}
                  className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition border ${
                    dirtyCues
                      ? "bg-amber-500/20 border-amber-400/55 text-amber-200 hover:bg-amber-500/30 animate-pulse"
                      : "bg-indigo-500/15 border-indigo-400/35 text-indigo-200 hover:bg-indigo-500/25"
                  } disabled:opacity-50`}
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${isProcessing ? "animate-spin" : ""}`} />
                  <span className="hidden lg:inline">{t.rerenderBtn}</span>
                </button>
              )}

              <button
                onClick={onStartProcess}
                disabled={isProcessing}
                className="btn-premium flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold text-white"
              >
                {isProcessing ? (
                  <>
                    <Sparkles className="h-3.5 w-3.5 animate-spin" />
                    <span>{t.processing}</span>
                  </>
                ) : (
                  <>
                    {isRecap ? (
                      <BookOpen className="h-3.5 w-3.5" />
                    ) : (
                      <Wand2 className="h-3.5 w-3.5" />
                    )}
                    <span>{isRecap ? t.startRecap : t.startTranslate}</span>
                  </>
                )}
              </button>

              {hasOutput && (
                <button
                  onClick={onOpenExport}
                  className="flex items-center gap-1.5 rounded-xl bg-emerald-500/18 hover:bg-emerald-500/28 border border-emerald-400/40 px-3.5 py-2 text-xs font-bold text-emerald-300 shadow-[0_0_20px_-6px_rgba(16,185,129,0.5)] transition"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{t.exportBtn}</span>
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </header>
  );
}
