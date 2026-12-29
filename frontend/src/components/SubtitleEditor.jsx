import React, { useMemo, useRef, useState } from "react";
import {
  Check,
  Loader2,
  Plus,
  Save,
  Search,
  Sparkles,
  Subtitles,
  Trash2,
  Volume2,
} from "lucide-react";
import { api } from "../api";

function fmtSec(sec = 0) {
  const s = Math.max(0, Number(sec) || 0);
  const m = Math.floor(s / 60);
  const r = (s % 60).toFixed(1).padStart(4, "0");
  return `${String(m).padStart(2, "0")}:${r}`;
}

export default function SubtitleEditor({
  t,
  lang,
  cues,
  onChangeCues,
  currentTime,
  onSeek,
  dirty,
  saving,
  onSaveCues,
  config,
  options,
  geminiKey,
}) {
  const [query, setQuery] = useState("");
  const [retranslatingId, setRetranslatingId] = useState(null);
  const [previewingId, setPreviewingId] = useState(null);
  const [justSaved, setJustSaved] = useState(false);
  const audioRef = useRef(null);

  const maleCount = useMemo(
    () => cues.filter((c) => (c.gender || "male") === "male").length,
    [cues]
  );
  const femaleCount = useMemo(
    () => cues.filter((c) => c.gender === "female").length,
    [cues]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return cues;
    return cues.filter(
      (c) =>
        (c.zh || "").toLowerCase().includes(q) ||
        (c.km || "").toLowerCase().includes(q)
    );
  }, [cues, query]);

  const updateCue = (id, patch) => {
    onChangeCues(cues.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  };

  const deleteCue = (id) => {
    onChangeCues(cues.filter((c) => c.id !== id));
  };

  const addCue = () => {
    const start = Math.round(currentTime * 10) / 10;
    const newCue = {
      id: Math.random().toString(36).slice(2, 12),
      start,
      end: Math.round((start + 2.5) * 10) / 10,
      zh: "",
      km: "",
      gender: "male",
      voice_override: null,
    };
    const next = [...cues, newCue].sort((a, b) => a.start - b.start);
    onChangeCues(next);
  };

  const handleSave = async () => {
    await onSaveCues();
    setJustSaved(true);
    setTimeout(() => setJustSaved(false), 1800);
  };

  const handleRetranslate = async (cue, idx) => {
    if (!cue.zh?.trim()) return;
    try {
      setRetranslatingId(cue.id);
      const res = await api.retranslateCue({
        zh: cue.zh,
        context_before: idx > 0 ? cues[idx - 1].zh : "",
        context_after: idx + 1 < cues.length ? cues[idx + 1].zh : "",
        engine_mode: config.engine_mode,
        gemini_api_key: geminiKey || null,
        gemini_model: config.gemini_model,
        translation_style: config.translation_style,
        custom_glossary: config.custom_glossary,
      });
      if (res.km) {
        updateCue(cue.id, { km: res.km });
      }
    } catch (err) {
      alert(err.message);
    } finally {
      setRetranslatingId(null);
    }
  };

  const resolveVoiceForCue = (cue) => {
    if (cue.voice_override) return cue.voice_override;
    if (config.dubbing.auto_gender) {
      return cue.gender === "female"
        ? config.dubbing.female_voice
        : config.dubbing.male_voice;
    }
    return config.dubbing.voice;
  };

  const handlePreviewVoice = async (cue) => {
    if (!cue.km?.trim()) return;
    try {
      setPreviewingId(cue.id);
      const url = await api.previewTTS({
        text: cue.km,
        voice: resolveVoiceForCue(cue),
        rate: config.dubbing.rate,
        pitch: config.dubbing.pitch,
        studio_polish: config.dubbing.studio_polish,
        emotion: cue.emotion || null,
        gemini_api_key: geminiKey || null,
        gemini_tts_model: config.dubbing.gemini_tts_model,
      });
      if (audioRef.current) audioRef.current.pause();
      const audio = new Audio(url);
      audioRef.current = audio;
      audio.onended = () => URL.revokeObjectURL(url);
      await audio.play();
    } catch (err) {
      alert(err.message);
    } finally {
      setPreviewingId(null);
    }
  };

  const availableVoices = options?.voices || [];

  return (
    <div className="glass-panel flex flex-col rounded-2xl shadow-panel overflow-hidden h-full">
      {/* Header */}
      <div className="border-b border-white/[0.07] bg-black/25 px-4 py-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Subtitles className="h-4 w-4 text-amber-400 shrink-0" />
            <h3 className="truncate text-xs font-bold uppercase tracking-wider text-slate-200">
              {t.editorTitle}
            </h3>
            <span className="rounded-full bg-white/[0.08] px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-300">
              {cues.length} {t.cuesCount}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={addCue}
              className="flex items-center gap-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 transition"
              title={t.addCue}
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
            {cues.length > 0 && (
              <button
                type="button"
                onClick={handleSave}
                disabled={saving || !dirty}
                className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition ${
                  justSaved
                    ? "bg-emerald-500/20 text-emerald-300 border border-emerald-400/35"
                    : dirty
                    ? "bg-amber-400/20 text-amber-200 border border-amber-400/40 hover:bg-amber-400/30"
                    : "bg-white/[0.04] text-slate-500 cursor-default"
                }`}
              >
                {saving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : justSaved ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                <span>{justSaved ? t.saved : t.saveCues}</span>
              </button>
            )}
          </div>
        </div>

        {/* Gender Summary Pills + Search */}
        {cues.length > 0 && (
          <div className="flex items-center gap-2">
            <div className="flex shrink-0 items-center gap-1.5">
              <span className="inline-flex items-center gap-1 rounded-lg bg-sky-500/15 border border-sky-400/30 px-2 py-1 text-[10px] font-bold text-sky-300">
                ♂ {t.maleShort}: {maleCount}
              </span>
              <span className="inline-flex items-center gap-1 rounded-lg bg-pink-500/15 border border-pink-400/30 px-2 py-1 text-[10px] font-bold text-pink-300">
                ♀ {t.femaleShort}: {femaleCount}
              </span>
            </div>
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t.searchPlaceholder}
                className="w-full rounded-xl border border-white/[0.08] bg-black/40 py-1.5 pl-8 pr-2.5 text-xs text-slate-200 placeholder-slate-500 focus:border-amber-400/50 focus:outline-none"
              />
            </div>
          </div>
        )}

        {dirty && (
          <div className="rounded-lg bg-amber-500/10 border border-amber-400/25 px-2.5 py-1.5 text-[11px] text-amber-200">
            {t.unsavedHint}
          </div>
        )}
      </div>

      {/* Cue List */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
        {cues.length === 0 ? (
          <div className="flex h-full min-h-[260px] flex-col items-center justify-center text-center px-6 py-10">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-white/[0.04] border border-white/[0.08] text-slate-500">
              <Subtitles className="h-6 w-6" />
            </div>
            <p className="text-sm font-semibold text-slate-300">{t.emptyEditorTitle}</p>
            <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">
              {t.emptyEditorDesc}
            </p>
          </div>
        ) : (
          filtered.map((cue, i) => {
            const isActive = currentTime >= cue.start && currentTime <= cue.end;
            const isFemale = cue.gender === "female";

            return (
              <div
                key={cue.id}
                className={`rounded-xl p-3 transition-all ${
                  isActive
                    ? "glass-card-active shadow-[0_0_24px_-8px_rgba(251,191,36,0.4)]"
                    : "glass-card hover:border-white/15"
                }`}
              >
                {/* Cue Top Row: Time + Gender Toggle + Actions */}
                <div className="mb-2 flex items-center justify-between gap-1.5 flex-wrap">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onSeek(cue.start, true)}
                      className={`rounded-lg px-2 py-0.5 font-mono text-[11px] font-semibold transition ${
                        isActive
                          ? "bg-amber-400 text-slate-950"
                          : "bg-white/[0.07] text-amber-300 hover:bg-amber-400/20"
                      }`}
                    >
                      #{i + 1} • {fmtSec(cue.start)}
                    </button>

                    {/* Clickable Male/Female Gender Flip Pill */}
                    <button
                      type="button"
                      onClick={() =>
                        updateCue(cue.id, {
                          gender: isFemale ? "male" : "female",
                          voice_override: null,
                        })
                      }
                      className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[10px] font-bold border transition ${
                        isFemale
                          ? "bg-pink-500/20 border-pink-400/45 text-pink-200 hover:bg-pink-500/30"
                          : "bg-sky-500/20 border-sky-400/45 text-sky-200 hover:bg-sky-500/30"
                      }`}
                      title="Click to switch Female / Male voice"
                    >
                      <span>{isFemale ? "♀" : "♂"}</span>
                      <span>{isFemale ? t.femaleShort : t.maleShort}</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleRetranslate(cue, i)}
                      disabled={retranslatingId === cue.id}
                      title={t.retranslateCue}
                      className="rounded-lg p-1.5 text-indigo-300 hover:bg-indigo-500/20 transition disabled:opacity-40"
                    >
                      {retranslatingId === cue.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePreviewVoice(cue)}
                      disabled={previewingId === cue.id}
                      title={t.previewCueVoice}
                      className="rounded-lg p-1.5 text-amber-300 hover:bg-amber-400/20 transition disabled:opacity-40"
                    >
                      {previewingId === cue.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Volume2 className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteCue(cue.id)}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-500/15 hover:text-rose-400 transition"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Second Compact Meta Row: Exact Start/End + Per-Cue Voice Override */}
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      value={cue.start}
                      onChange={(e) =>
                        updateCue(cue.id, { start: Math.max(0, Number(e.target.value) || 0) })
                      }
                      className="w-14 rounded-md border border-white/[0.08] bg-black/40 px-1.5 py-0.5 font-mono text-[10px] text-slate-300 focus:border-amber-400/50 focus:outline-none"
                    />
                    <span className="text-[10px] text-slate-600">→</span>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      value={cue.end}
                      onChange={(e) =>
                        updateCue(cue.id, { end: Math.max(0, Number(e.target.value) || 0) })
                      }
                      className="w-14 rounded-md border border-white/[0.08] bg-black/40 px-1.5 py-0.5 font-mono text-[10px] text-slate-300 focus:border-amber-400/50 focus:outline-none"
                    />
                  </div>

                  <select
                    value={cue.voice_override || ""}
                    onChange={(e) =>
                      updateCue(cue.id, { voice_override: e.target.value || null })
                    }
                    className="max-w-[165px] truncate rounded-md border border-white/[0.08] bg-[#090E1A] px-2 py-0.5 text-[10px] text-slate-300 focus:border-amber-400/50 focus:outline-none"
                  >
                    <option value="">{t.autoVoiceOption}</option>
                    {availableVoices.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.gender === "female" ? "♀ " : "♂ "}
                        {lang === "km" ? v.name_km : v.name_en}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Chinese Source Text */}
                <input
                  type="text"
                  value={cue.zh}
                  onChange={(e) => updateCue(cue.id, { zh: e.target.value })}
                  placeholder="中文..."
                  className="mb-1.5 w-full rounded-lg border border-white/[0.06] bg-black/30 px-2.5 py-1.5 text-[11px] text-slate-400 placeholder-slate-600 focus:border-indigo-400/40 focus:text-slate-200 focus:outline-none"
                />

                {/* Khmer Translation Text */}
                <textarea
                  rows={2}
                  value={cue.km}
                  onChange={(e) => updateCue(cue.id, { km: e.target.value })}
                  placeholder="អក្សរខ្មែរ..."
                  className="w-full rounded-lg border border-white/10 bg-[#070B14]/80 px-2.5 py-1.5 text-xs leading-relaxed text-white placeholder-slate-600 focus:border-amber-400/60 focus:outline-none resize-none"
                />
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
