import React, { useState } from "react";
import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Hash,
  Sparkles,
} from "lucide-react";
import { api } from "../api";

export default function RecapCard({ t, project }) {
  const summary = project?.recap_summary;
  const [copiedKey, setCopiedKey] = useState(null);
  const [showScript, setShowScript] = useState(false);

  if (!summary || (!summary.title_km && !summary.full_script)) return null;

  const copyText = async (key, text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const fullCaption = `${summary.social_caption || ""}\n${(summary.hashtags || []).join(" ")}`.trim();

  return (
    <div className="glass-panel rounded-2xl p-4 shadow-panel border border-amber-400/25 space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-amber-400/25 to-orange-500/25 border border-amber-400/35 text-amber-300">
            <BookOpen className="h-3.5 w-3.5" />
          </div>
          <h4 className="truncate text-xs font-bold text-amber-200">{t.recapCardTitle}</h4>
        </div>

        <a
          href={api.downloadUrl(project.id, "script")}
          download
          className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-white/[0.06] hover:bg-amber-400/20 hover:text-amber-200 px-2.5 py-1 text-[11px] font-semibold text-slate-300 transition"
        >
          <Download className="h-3 w-3" />
          <span>.TXT</span>
        </a>
      </div>

      {/* Viral Title */}
      {summary.title_km && (
        <div className="rounded-xl bg-black/35 border border-white/[0.07] p-3">
          <div className="mb-1 flex items-center justify-between">
            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-amber-300">
              <Sparkles className="h-3 w-3" />
              {t.viralTitleLabel}
            </span>
            <button
              type="button"
              onClick={() => copyText("title", summary.title_km)}
              className="inline-flex items-center gap-1 rounded-md bg-white/[0.06] hover:bg-white/[0.12] px-2 py-0.5 text-[10px] font-semibold text-slate-200 transition"
            >
              {copiedKey === "title" ? (
                <>
                  <Check className="h-3 w-3 text-emerald-400" />
                  <span className="text-emerald-300">{t.copiedBtn}</span>
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" />
                  <span>{t.copyBtn}</span>
                </>
              )}
            </button>
          </div>
          <p className="text-sm font-bold text-white leading-snug">{summary.title_km}</p>
        </div>
      )}

      {/* Social Caption & Hashtags */}
      {fullCaption && (
        <div className="rounded-xl bg-black/35 border border-white/[0.07] p-3">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-indigo-300">
              <Hash className="h-3 w-3" />
              {t.socialCaptionLabel}
            </span>
            <button
              type="button"
              onClick={() => copyText("caption", fullCaption)}
              className="inline-flex items-center gap-1 rounded-md bg-white/[0.06] hover:bg-white/[0.12] px-2 py-0.5 text-[10px] font-semibold text-slate-200 transition"
            >
              {copiedKey === "caption" ? (
                <>
                  <Check className="h-3 w-3 text-emerald-400" />
                  <span className="text-emerald-300">{t.copiedBtn}</span>
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" />
                  <span>{t.copyBtn}</span>
                </>
              )}
            </button>
          </div>
          <p className="whitespace-pre-line text-xs text-slate-300 leading-relaxed">
            {summary.social_caption}
          </p>
          {summary.hashtags?.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {summary.hashtags.map((tag, idx) => (
                <span
                  key={idx}
                  className="rounded-md bg-indigo-500/15 border border-indigo-400/25 px-2 py-0.5 text-[10px] font-medium text-indigo-200"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Full Narration Script Collapsible */}
      {summary.full_script && (
        <div className="rounded-xl bg-black/30 border border-white/[0.07] overflow-hidden">
          <div className="flex items-center justify-between px-3 py-2">
            <button
              type="button"
              onClick={() => setShowScript((s) => !s)}
              className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-300 hover:text-white"
            >
              {showScript ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
              <span>
                {t.fullScriptLabel} ({showScript ? t.hideScript : t.showScript})
              </span>
            </button>
            <button
              type="button"
              onClick={() => copyText("script", summary.full_script)}
              className="inline-flex items-center gap-1 rounded-md bg-white/[0.06] hover:bg-white/[0.12] px-2 py-0.5 text-[10px] font-semibold text-slate-200 transition"
            >
              {copiedKey === "script" ? (
                <>
                  <Check className="h-3 w-3 text-emerald-400" />
                  <span className="text-emerald-300">{t.copiedBtn}</span>
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" />
                  <span>{t.copyBtn}</span>
                </>
              )}
            </button>
          </div>

          {showScript && (
            <div className="max-h-48 overflow-y-auto border-t border-white/[0.06] px-3 py-2.5 text-xs text-slate-200 leading-relaxed whitespace-pre-line">
              {summary.full_script}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
