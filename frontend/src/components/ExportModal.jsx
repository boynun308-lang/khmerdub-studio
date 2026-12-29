import React from "react";
import {
  BookOpen,
  Download,
  FileAudio,
  FileText,
  Film,
  Globe2,
  Subtitles,
  X,
} from "lucide-react";
import { api } from "../api";

export default function ExportModal({ t, project, onClose }) {
  if (!project) return null;

  const items = [
    {
      key: "video",
      ready: Boolean(project.outputs?.final_video_url),
      icon: Film,
      accent: "from-amber-400/20 to-orange-500/20 text-amber-300 border-amber-400/35",
      title: t.dlVideo,
      desc: t.dlVideoDesc,
      primary: true,
    },
    {
      key: "dub",
      ready: Boolean(project.outputs?.dub_audio_url),
      icon: FileAudio,
      accent: "from-indigo-500/20 to-violet-500/20 text-indigo-300 border-indigo-400/35",
      title: t.dlDub,
      desc: t.dlDubDesc,
    },
    ...(project.recap_summary
      ? [
          {
            key: "script",
            ready: Boolean(project.recap_summary?.full_script),
            icon: BookOpen,
            accent: "from-orange-500/20 to-rose-500/20 text-orange-300 border-orange-400/35",
            title: t.dlScript,
            desc: t.dlScriptDesc,
          },
        ]
      : []),
    {
      key: "srt_km",
      ready: Boolean(project.outputs?.srt_km_url),
      icon: Subtitles,
      accent: "from-emerald-500/20 to-teal-500/20 text-emerald-300 border-emerald-400/35",
      title: t.dlSrtKm,
      desc: t.dlSrtKmDesc,
    },
    {
      key: "srt_bi",
      ready: Boolean(project.outputs?.srt_bi_url),
      icon: Globe2,
      accent: "from-sky-500/20 to-cyan-500/20 text-sky-300 border-sky-400/35",
      title: t.dlSrtBi,
      desc: t.dlSrtBiDesc,
    },
    {
      key: "vtt_km",
      ready: Boolean(project.outputs?.vtt_km_url),
      icon: FileText,
      accent: "from-slate-500/20 to-slate-600/20 text-slate-300 border-white/15",
      title: t.dlVtt,
      desc: t.dlVttDesc,
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="glass-panel w-full max-w-xl overflow-hidden rounded-3xl shadow-2xl border border-white/15"
      >
        <div className="flex items-center justify-between border-b border-white/[0.08] px-6 py-4 bg-white/[0.02]">
          <div>
            <h2 className="text-base font-bold text-white">{t.exportTitle}</h2>
            <p className="text-xs text-slate-400 mt-0.5">{t.exportSubtitle}</p>
          </div>
          <button
            onClick={onClose}
            className="rounded-xl p-2 text-slate-400 hover:bg-white/10 hover:text-white transition"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5 space-y-3 max-h-[78vh] overflow-y-auto">
          {items.map((item) => (
            <div
              key={item.key}
              className={`flex items-center justify-between gap-4 rounded-2xl p-4 border transition ${
                item.primary && item.ready
                  ? "bg-gradient-to-r from-amber-500/12 via-orange-500/8 to-indigo-500/12 border-amber-400/35"
                  : "glass-card"
              }`}
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br border ${item.accent}`}
                >
                  <item.icon className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <div className="truncate text-sm font-bold text-white">{item.title}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{item.desc}</div>
                </div>
              </div>

              {item.ready ? (
                <a
                  href={api.downloadUrl(project.id, item.key)}
                  download
                  className={`shrink-0 inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition ${
                    item.primary
                      ? "btn-premium text-white"
                      : "bg-white/10 hover:bg-white/20 text-white"
                  }`}
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{t.download}</span>
                </a>
              ) : (
                <span className="shrink-0 rounded-xl bg-white/[0.04] px-3 py-1.5 text-[11px] text-slate-500">
                  {t.notReady}
                </span>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
