import React, { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Loader2,
  Terminal,
} from "lucide-react";

const STAGE_ORDER = ["extract", "transcribe", "translate", "dubbing", "render"];

export default function PipelineTracker({ t, project }) {
  const [showLogs, setShowLogs] = useState(false);

  if (!project) return null;

  const stages = [
    { id: "extract", label: t.stageExtract },
    { id: "transcribe", label: t.stageTranscribe },
    { id: "translate", label: t.stageTranslate },
    { id: "dubbing", label: t.stageDubbing },
    { id: "render", label: t.stageRender },
  ];

  const isDone = project.status === "ready";
  const isError = project.status === "error";
  const isProcessing = project.status === "processing";
  const activeIdx = isDone
    ? STAGE_ORDER.length
    : STAGE_ORDER.indexOf(project.stage);

  return (
    <div className="glass-panel rounded-2xl p-4 shadow-panel">
      {/* Status Headline + Percentage */}
      <div className="flex items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-2.5 min-w-0">
          {isProcessing && (
            <div className="flex h-5 items-center gap-[2.5px] shrink-0 px-0.5">
              <span className="h-3.5 w-[2.5px] rounded-full bg-amber-400 animate-wave-jump" />
              <span
                className="h-4 w-[2.5px] rounded-full bg-orange-400 animate-wave-jump"
                style={{ animationDelay: "160ms" }}
              />
              <span
                className="h-3 w-[2.5px] rounded-full bg-indigo-400 animate-wave-jump"
                style={{ animationDelay: "320ms" }}
              />
            </div>
          )}
          {isDone && (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          )}
          {isError && (
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
          )}
          <span
            className={`truncate text-xs sm:text-sm font-medium ${
              isError
                ? "text-rose-300"
                : isDone
                ? "text-emerald-300"
                : "text-slate-200"
            }`}
          >
            {project.status_message || "Ready"}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="font-mono text-xs font-semibold text-amber-300">
            {project.progress || 0}%
          </span>
          <button
            onClick={() => setShowLogs((s) => !s)}
            className="flex items-center gap-1 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] px-2 py-1 text-[11px] text-slate-300 transition"
          >
            <Terminal className="h-3 w-3 text-indigo-400" />
            <span className="hidden sm:inline">{t.logs}</span>
            {showLogs ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
          </button>
        </div>
      </div>

      {/* Shimmering Progress Bar */}
      <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.07] mb-3.5">
        <div
          className={`h-full rounded-full transition-all duration-500 ${
            isError
              ? "bg-rose-500"
              : isDone
              ? "bg-gradient-to-r from-emerald-400 to-teal-400"
              : "progress-shimmer"
          }`}
          style={{ width: `${project.progress || 0}%` }}
        />
      </div>

      {/* 5 Stage Pills */}
      <div className="grid grid-cols-5 gap-1.5">
        {stages.map((st, idx) => {
          const completed = isDone || (activeIdx > idx && activeIdx !== -1);
          const current = isProcessing && activeIdx === idx;
          return (
            <div
              key={st.id}
              className={`flex items-center justify-center gap-1.5 rounded-xl px-2 py-1.5 text-[11px] font-medium border transition ${
                completed
                  ? "bg-emerald-500/12 border-emerald-400/30 text-emerald-300"
                  : current
                  ? "bg-amber-500/15 border-amber-400/45 text-amber-200 shadow-[0_0_16px_-4px_rgba(251,191,36,0.45)]"
                  : "bg-white/[0.02] border-white/[0.06] text-slate-500"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  completed
                    ? "bg-emerald-400"
                    : current
                    ? "bg-amber-400 animate-ping"
                    : "bg-slate-600"
                }`}
              />
              <span className="truncate">{st.label}</span>
            </div>
          );
        })}
      </div>

      {/* Error Detail */}
      {isError && project.error && (
        <div className="mt-3 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200 break-words">
          {project.error}
        </div>
      )}

      {/* Collapsible Console Logs */}
      {showLogs && project.logs?.length > 0 && (
        <div className="mt-3 max-h-36 overflow-y-auto rounded-xl border border-white/[0.07] bg-black/50 p-3 font-mono text-[11px] text-slate-400 space-y-1">
          {project.logs.map((ln, idx) => (
            <div key={idx} className="leading-relaxed">
              {ln}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
