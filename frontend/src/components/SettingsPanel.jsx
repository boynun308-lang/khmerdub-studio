import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  Cpu,
  Eye,
  EyeOff,
  Film,
  Flame,
  Ghost,
  KeyRound,
  Loader2,
  Mic2,
  Play,
  Smile,
  Sparkles,
  Subtitles,
  Swords,
  Users,
  Video,
  Volume2,
  Wand2,
  Zap,
} from "lucide-react";
import { api } from "../api";

const COLOR_PRESETS = [
  "#FFFFFF",
  "#FDE047",
  "#FBBF24",
  "#38BDF8",
  "#34D399",
  "#FB7185",
];

const RECAP_ICON_MAP = {
  film: Film,
  flame: Flame,
  swords: Swords,
  ghost: Ghost,
  smile: Smile,
};

function Toggle({ checked, onChange, label, hint, highlight = false }) {
  return (
    <label
      className={`flex cursor-pointer items-start justify-between gap-3 rounded-xl px-3.5 py-2.5 transition border ${
        highlight && checked
          ? "bg-gradient-to-r from-pink-500/12 via-amber-500/10 to-sky-500/12 border-amber-400/40"
          : "bg-white/[0.03] border-white/[0.07] hover:border-white/15"
      }`}
    >
      <div className="min-w-0">
        <div className="text-xs font-semibold text-slate-100">{label}</div>
        {hint && <div className="mt-0.5 text-[11px] text-slate-400 leading-snug">{hint}</div>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
          checked ? "bg-amber-500" : "bg-slate-700"
        }`}
      >
        <span
          className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
            checked ? "translate-x-[18px]" : "translate-x-[3px]"
          }`}
        />
      </button>
    </label>
  );
}

function VoiceCard({ v, active, lang, t, onSelect, onTest, testing }) {
  const isFemale = v.gender === "female";
  return (
    <div
      onClick={onSelect}
      className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2.5 transition ${
        active
          ? isFemale
            ? "bg-gradient-to-r from-pink-500/18 to-amber-500/12 border border-pink-400/50 shadow-[0_0_20px_-8px_rgba(244,114,182,0.5)]"
            : "bg-gradient-to-r from-sky-500/18 to-indigo-500/14 border border-sky-400/50 shadow-[0_0_20px_-8px_rgba(56,189,248,0.5)]"
          : "glass-card hover:border-white/15"
      }`}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <div
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-bold border ${
            isFemale
              ? "bg-pink-500/20 text-pink-300 border-pink-400/35"
              : "bg-sky-500/20 text-sky-300 border-sky-400/35"
          }`}
        >
          {isFemale ? "♀" : "♂"}
        </div>
        <div className="min-w-0">
          <div className="truncate text-xs font-bold text-white">
            {lang === "km" ? v.name_km : v.name_en}
          </div>
          <div className="mt-0.5 flex items-center gap-1.5">
            <span
              className={`rounded px-1.5 py-0.2 text-[9px] font-semibold ${
                v.engine === "gemini"
                  ? "bg-indigo-500/25 text-indigo-200"
                  : isFemale
                  ? "bg-pink-500/15 text-pink-300"
                  : "bg-sky-500/15 text-sky-300"
              }`}
            >
              {lang === "km" ? v.tag_km : v.tag_en}
            </span>
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onTest(v);
        }}
        disabled={testing}
        className="flex shrink-0 items-center gap-1 rounded-lg bg-white/10 hover:bg-amber-400/25 hover:text-amber-200 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 transition disabled:opacity-50"
      >
        {testing ? <Loader2 className="h-3 w-3 animate-spin" /> : <Play className="h-3 w-3" />}
        <span>{t.testVoice}</span>
      </button>
    </div>
  );
}

export default function SettingsPanel({
  t,
  lang,
  config,
  setConfig,
  options,
  geminiKey,
  setGeminiKey,
}) {
  const isRecap = config.workflow_mode === "recap";
  const [tab, setTab] = useState(isRecap ? "recap" : "ai");
  const [showKey, setShowKey] = useState(false);
  const [testingVoice, setTestingVoice] = useState(null);
  const audioRef = useRef(null);

  // Auto-focus Story Recap tab whenever user switches into Recap mode
  useEffect(() => {
    if (isRecap) {
      setTab("recap");
    } else if (tab === "recap") {
      setTab("ai");
    }
  }, [isRecap]);

  const updateDubbing = (patch) =>
    setConfig((prev) => ({ ...prev, dubbing: { ...prev.dubbing, ...patch } }));

  const updateRecap = (patch) =>
    setConfig((prev) => ({ ...prev, recap: { ...prev.recap, ...patch } }));

  const updateSub = (patch) =>
    setConfig((prev) => ({
      ...prev,
      subtitle_style: { ...prev.subtitle_style, ...patch },
    }));

  const engineVoices = useMemo(() => {
    return (options.voices || []).filter(
      (v) => (v.engine || "edge") === (config.dubbing.tts_engine || "edge")
    );
  }, [options.voices, config.dubbing.tts_engine]);

  const femaleVoices = useMemo(
    () => engineVoices.filter((v) => v.gender === "female"),
    [engineVoices]
  );
  const maleVoices = useMemo(
    () => engineVoices.filter((v) => v.gender === "male"),
    [engineVoices]
  );

  const handleSwitchTtsEngine = (engine) => {
    const nextVoices = (options.voices || []).filter((v) => (v.engine || "edge") === engine);
    const defaultMale =
      engine === "gemini"
        ? "gemini_algieba"
        : nextVoices.find((v) => v.id === "piseth_cinema")?.id || "piseth_natural";
    const defaultFemale =
      engine === "gemini"
        ? "gemini_sulafat"
        : nextVoices.find((v) => v.id === "sreymom_sweet")?.id || "sreymom_natural";
    const defaultNarrator =
      engine === "gemini" ? "gemini_charon" : "piseth_narrator";

    setConfig((prev) => ({
      ...prev,
      dubbing: {
        ...prev.dubbing,
        tts_engine: engine,
        male_voice: defaultMale,
        female_voice: defaultFemale,
        voice: defaultFemale,
      },
      recap: {
        ...prev.recap,
        narrator_voice: defaultNarrator,
      },
    }));
  };

  const handleTestVoice = async (voiceObj) => {
    try {
      setTestingVoice(voiceObj.id);
      const url = await api.previewTTS({
        text: voiceObj.sample_text,
        voice: voiceObj.id,
        rate: config.dubbing.rate,
        pitch: config.dubbing.pitch,
        studio_polish: config.dubbing.studio_polish,
        gemini_api_key: geminiKey || null,
        gemini_tts_model: config.dubbing.gemini_tts_model,
      });
      if (audioRef.current) {
        audioRef.current.pause();
      }
      const audio = new Audio(url);
      audioRef.current = audio;
      audio.onended = () => URL.revokeObjectURL(url);
      await audio.play();
    } catch (err) {
      alert(err.message);
    } finally {
      setTestingVoice(null);
    }
  };

  const tabs = isRecap
    ? [
        { id: "recap", icon: BookOpen, label: t.tabRecap },
        { id: "ai", icon: Sparkles, label: t.tabAI },
        { id: "voice", icon: Mic2, label: t.tabVoice },
        { id: "sub", icon: Subtitles, label: t.tabSub },
      ]
    : [
        { id: "ai", icon: Sparkles, label: t.tabAI },
        { id: "voice", icon: Mic2, label: t.tabVoice },
        { id: "sub", icon: Subtitles, label: t.tabSub },
      ];

  return (
    <div className="glass-panel flex flex-col rounded-2xl shadow-panel overflow-hidden h-full">
      {/* Mobile Workflow Mode Switcher */}
      <div className="grid grid-cols-2 gap-1 border-b border-white/[0.07] bg-black/40 p-1.5 md:hidden">
        <button
          type="button"
          onClick={() => setConfig((p) => ({ ...p, workflow_mode: "dub" }))}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold ${
            !isRecap ? "bg-white/15 text-white" : "text-slate-400"
          }`}
        >
          <Mic2 className="h-3.5 w-3.5 text-sky-400" />
          <span>{t.modeDub}</span>
        </button>
        <button
          type="button"
          onClick={() => setConfig((p) => ({ ...p, workflow_mode: "recap" }))}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold ${
            isRecap ? "bg-amber-500/25 text-amber-200 border border-amber-400/35" : "text-slate-400"
          }`}
        >
          <BookOpen className="h-3.5 w-3.5 text-amber-400" />
          <span>{t.modeRecap}</span>
        </button>
      </div>

      {/* Studio Tab Bar */}
      <div
        className={`grid gap-1 border-b border-white/[0.07] bg-black/25 p-1.5 ${
          isRecap ? "grid-cols-4" : "grid-cols-3"
        }`}
      >
        {tabs.map((item) => (
          <button
            key={item.id}
            onClick={() => setTab(item.id)}
            className={`flex items-center justify-center gap-1 rounded-xl py-2 px-1.5 text-[11px] font-semibold transition ${
              tab === item.id
                ? "bg-gradient-to-r from-amber-500/20 to-indigo-500/20 text-amber-200 border border-amber-400/35 shadow-sm"
                : "text-slate-400 hover:text-slate-200 hover:bg-white/[0.04]"
            }`}
          >
            <item.icon className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{item.label}</span>
          </button>
        ))}
      </div>

      {/* Scrollable Inspector Content */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* ================= STORY RECAP TAB (សម្រាយរឿង) ================= */}
        {tab === "recap" && (
          <>
            {/* Recap Style Cards */}
            <div>
              <label className="mb-2 block text-[11px] font-bold uppercase tracking-wider text-amber-300">
                {t.recapStyleTitle}
              </label>
              <div className="space-y-1.5">
                {(options.recap_styles || []).map((st) => {
                  const IconComp = RECAP_ICON_MAP[st.icon] || Film;
                  const active = config.recap.style === st.id;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => updateRecap({ style: st.id })}
                      className={`w-full flex items-start gap-2.5 rounded-xl p-2.5 text-left transition ${
                        active ? "glass-card-active" : "glass-card hover:border-white/15"
                      }`}
                    >
                      <div
                        className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border ${
                          active
                            ? "bg-amber-400/20 border-amber-400/40 text-amber-300"
                            : "bg-white/[0.05] border-white/10 text-slate-400"
                        }`}
                      >
                        <IconComp className="h-3.5 w-3.5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white">
                          {lang === "km" ? st.label_km : st.label_en}
                        </div>
                        <div className="mt-0.5 text-[10px] text-slate-400 leading-snug">
                          {lang === "km" ? st.desc_km : st.desc_en}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Pacing Selector */}
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-200">
                {t.recapPacingTitle}
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { id: "concise", label: t.pacingConcise },
                  { id: "balanced", label: t.pacingBalanced },
                  { id: "detailed", label: t.pacingDetailed },
                ].map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => updateRecap({ pacing: p.id })}
                    className={`rounded-xl py-2 text-[11px] font-semibold border transition ${
                      config.recap.pacing === p.id
                        ? "bg-amber-400/15 border-amber-400/45 text-amber-200"
                        : "bg-white/[0.03] border-white/[0.07] text-slate-400 hover:text-white"
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Visual Watching Toggle (Gemini Pro) */}
            <Toggle
              highlight
              checked={config.recap.watch_visuals}
              onChange={(v) => updateRecap({ watch_visuals: v })}
              label={
                <span className="inline-flex items-center gap-1.5">
                  <Video className="h-3.5 w-3.5 text-amber-400" />
                  <span>{t.watchVisualsLabel}</span>
                </span>
              }
              hint={t.watchVisualsHint}
            />

            {/* Narrator Voice Picker */}
            <div>
              <label className="mb-2 block text-[11px] font-bold uppercase tracking-wider text-slate-300">
                {t.narratorVoiceTitle}
              </label>
              <div className="space-y-1.5 max-h-56 overflow-y-auto pr-0.5">
                {engineVoices.map((v) => (
                  <VoiceCard
                    key={v.id}
                    v={v}
                    active={config.recap.narrator_voice === v.id}
                    lang={lang}
                    t={t}
                    onSelect={() => updateRecap({ narrator_voice: v.id })}
                    onTest={handleTestVoice}
                    testing={testingVoice === v.id}
                  />
                ))}
              </div>
            </div>

            {/* Optional Movie / Character Context */}
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-200">
                {t.storyContextLabel}
              </label>
              <textarea
                rows={2}
                value={config.recap.story_context}
                onChange={(e) => updateRecap({ story_context: e.target.value })}
                placeholder={t.storyContextPlaceholder}
                className="w-full rounded-xl border border-white/10 bg-black/45 px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:border-amber-400/60 focus:outline-none resize-none"
              />
            </div>

            {/* Opening Hook + Closing Outro */}
            <div className="space-y-2.5">
              <Toggle
                checked={config.recap.include_hook}
                onChange={(v) => updateRecap({ include_hook: v })}
                label={t.includeHookLabel}
              />
              {config.recap.include_hook && (
                <input
                  type="text"
                  value={config.recap.custom_hook}
                  onChange={(e) => updateRecap({ custom_hook: e.target.value })}
                  placeholder={t.customHookPlaceholder}
                  className="w-full rounded-xl border border-white/10 bg-black/45 px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:border-amber-400/60 focus:outline-none"
                />
              )}

              <Toggle
                checked={config.recap.include_outro}
                onChange={(v) => updateRecap({ include_outro: v })}
                label={t.includeOutroLabel}
              />
              {config.recap.include_outro && (
                <input
                  type="text"
                  value={config.recap.custom_outro}
                  onChange={(e) => updateRecap({ custom_outro: e.target.value })}
                  placeholder={t.customOutroPlaceholder}
                  className="w-full rounded-xl border border-white/10 bg-black/45 px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:border-amber-400/60 focus:outline-none"
                />
              )}
            </div>
          </>
        )}

        {/* ================= AI ENGINE TAB ================= */}
        {tab === "ai" && (
          <>
            <div>
              <label className="mb-2 block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                {t.engineTitle}
              </label>
              <div className="grid grid-cols-1 gap-2.5">
                <button
                  type="button"
                  onClick={() => setConfig((p) => ({ ...p, engine_mode: "free" }))}
                  className={`flex items-start gap-3 rounded-xl p-3 text-left transition ${
                    config.engine_mode === "free"
                      ? "glass-card-active"
                      : "glass-card hover:border-white/15"
                  }`}
                >
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-300 border border-emerald-400/25">
                    <Zap className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-white">{t.freeModeTitle}</span>
                      <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                        FREE
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-400 leading-snug">
                      {t.freeModeDesc}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setConfig((p) => ({ ...p, engine_mode: "gemini" }))}
                  className={`flex items-start gap-3 rounded-xl p-3 text-left transition ${
                    config.engine_mode === "gemini"
                      ? "glass-card-active"
                      : "glass-card hover:border-white/15"
                  }`}
                >
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-500/20 text-indigo-300 border border-indigo-400/30">
                    <Sparkles className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-white">{t.geminiModeTitle}</span>
                      <span className="rounded bg-amber-400/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                        PRO
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-400 leading-snug">
                      {t.geminiModeDesc}
                    </p>
                  </div>
                </button>
              </div>
            </div>

            {config.engine_mode === "gemini" && (
              <div className="space-y-3.5 rounded-2xl border border-indigo-400/20 bg-indigo-950/20 p-3.5">
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                      <KeyRound className="h-3.5 w-3.5 text-amber-400" />
                      {t.apiKeyLabel}
                    </label>
                    {geminiKey && (
                      <span className="text-[10px] font-medium text-emerald-400">
                        ✓ {t.apiKeySaved}
                      </span>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      type={showKey ? "text" : "password"}
                      value={geminiKey}
                      onChange={(e) => setGeminiKey(e.target.value)}
                      placeholder={t.apiKeyPlaceholder}
                      className="w-full rounded-xl border border-white/10 bg-black/45 py-2 pl-3 pr-9 font-mono text-xs text-white placeholder-slate-500 focus:border-amber-400/60 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowKey((s) => !s)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                    >
                      {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-200">
                    {t.geminiModel}
                  </label>
                  <select
                    value={config.gemini_model}
                    onChange={(e) => setConfig((p) => ({ ...p, gemini_model: e.target.value }))}
                    className="w-full rounded-xl border border-white/10 bg-[#0A0F1D] px-3 py-2 text-xs text-slate-100 focus:border-amber-400/60 focus:outline-none"
                  >
                    {(options.gemini_models || []).map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>

                {!isRecap && (
                  <>
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-slate-200">
                        {t.transcribeMethod}
                      </label>
                      <div className="grid grid-cols-1 gap-1.5">
                        {[
                          { id: "whisper", label: t.whisperLocal },
                          { id: "gemini_audio", label: t.geminiDirect },
                        ].map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setConfig((p) => ({ ...p, transcribe_mode: opt.id }))}
                            className={`rounded-xl px-3 py-2 text-left text-[11px] font-medium border transition ${
                              config.transcribe_mode === opt.id
                                ? "bg-amber-400/15 border-amber-400/40 text-amber-200"
                                : "bg-black/30 border-white/[0.07] text-slate-400 hover:text-slate-200"
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-slate-200">
                        {t.translationStyle}
                      </label>
                      <div className="grid grid-cols-2 gap-1.5">
                        {(options.translation_styles || []).map((st) => (
                          <button
                            key={st.id}
                            type="button"
                            onClick={() => setConfig((p) => ({ ...p, translation_style: st.id }))}
                            className={`rounded-xl px-2.5 py-2 text-left text-[11px] font-medium border transition ${
                              config.translation_style === st.id
                                ? "bg-indigo-500/25 border-indigo-400/50 text-white"
                                : "bg-black/30 border-white/[0.07] text-slate-400 hover:text-slate-200"
                            }`}
                          >
                            {lang === "km" ? st.label_km : st.label_en}
                          </button>
                        ))}
                      </div>
                    </div>
                  </>
                )}

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-200">
                    {t.glossaryLabel}
                  </label>
                  <textarea
                    rows={3}
                    value={config.custom_glossary}
                    onChange={(e) =>
                      setConfig((p) => ({ ...p, custom_glossary: e.target.value }))
                    }
                    placeholder={t.glossaryPlaceholder}
                    className="w-full rounded-xl border border-white/10 bg-black/45 px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:border-amber-400/60 focus:outline-none resize-none"
                  />
                </div>
              </div>
            )}

            {(config.engine_mode === "free" ||
              (!isRecap && config.transcribe_mode === "whisper") ||
              (isRecap && !config.recap.watch_visuals)) && (
              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                  <Cpu className="h-3.5 w-3.5 text-indigo-400" />
                  {t.whisperModel}
                </label>
                <select
                  value={config.whisper_model}
                  onChange={(e) => setConfig((p) => ({ ...p, whisper_model: e.target.value }))}
                  className="w-full rounded-xl border border-white/10 bg-[#0A0F1D] px-3 py-2.5 text-xs text-slate-100 focus:border-amber-400/60 focus:outline-none"
                >
                  {(options.whisper_models || []).map((wm) => (
                    <option key={wm.id} value={wm.id}>
                      {wm.label}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </>
        )}

        {/* ================= KHMER VOICE TAB ================= */}
        {tab === "voice" && (
          <>
            <Toggle
              checked={config.dubbing.enabled}
              onChange={(v) => updateDubbing({ enabled: v })}
              label={t.enableDubbing}
            />

            <div
              className={
                config.dubbing.enabled ? "space-y-4" : "space-y-4 opacity-45 pointer-events-none"
              }
            >
              {!isRecap && (
                <Toggle
                  highlight
                  checked={config.dubbing.auto_gender}
                  onChange={(v) => updateDubbing({ auto_gender: v })}
                  label={
                    <span className="inline-flex items-center gap-1.5">
                      <Users className="h-3.5 w-3.5 text-amber-400" />
                      <span>{t.autoGenderLabel}</span>
                    </span>
                  }
                  hint={t.autoGenderHint}
                />
              )}

              {/* Voice Engine Selector */}
              <div>
                <label className="mb-2 block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  {t.voiceEngineTitle}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleSwitchTtsEngine("edge")}
                    className={`rounded-xl p-2.5 text-left border transition ${
                      config.dubbing.tts_engine === "edge"
                        ? "glass-card-active"
                        : "glass-card hover:border-white/15"
                    }`}
                  >
                    <div className="flex items-center gap-1 text-[11px] font-bold text-white">
                      <Zap className="h-3 w-3 text-emerald-400 shrink-0" />
                      <span className="truncate">{t.edgeEngineTitle}</span>
                    </div>
                    <p className="mt-0.5 text-[10px] text-slate-400 leading-snug">
                      {t.edgeEngineDesc}
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSwitchTtsEngine("gemini")}
                    className={`rounded-xl p-2.5 text-left border transition ${
                      config.dubbing.tts_engine === "gemini"
                        ? "glass-card-active"
                        : "glass-card hover:border-white/15"
                    }`}
                  >
                    <div className="flex items-center gap-1 text-[11px] font-bold text-white">
                      <Wand2 className="h-3 w-3 text-amber-400 shrink-0" />
                      <span className="truncate">{t.geminiTtsTitle}</span>
                    </div>
                    <p className="mt-0.5 text-[10px] text-slate-400 leading-snug">
                      {t.geminiTtsDesc}
                    </p>
                  </button>
                </div>

                {config.dubbing.tts_engine === "gemini" && (
                  <div className="mt-2.5 space-y-2">
                    <select
                      value={config.dubbing.gemini_tts_model}
                      onChange={(e) => updateDubbing({ gemini_tts_model: e.target.value })}
                      className="w-full rounded-xl border border-white/10 bg-[#0A0F1D] px-3 py-2 text-[11px] text-slate-100 focus:border-amber-400/60 focus:outline-none"
                    >
                      {(options.gemini_tts_models || []).map((gm) => (
                        <option key={gm.id} value={gm.id}>
                          {gm.label}
                        </option>
                      ))}
                    </select>

                    {!geminiKey.trim() && (
                      <div className="flex items-start gap-2 rounded-xl border border-amber-400/35 bg-amber-500/10 p-2.5 text-[11px] text-amber-200">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5 text-amber-400" />
                        <span>{t.geminiTtsNeedKey}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {!isRecap && config.dubbing.auto_gender ? (
                <>
                  <div>
                    <label className="mb-2 block text-[11px] font-bold text-pink-300">
                      {t.femaleVoiceSection}
                    </label>
                    <div className="space-y-1.5">
                      {femaleVoices.map((v) => (
                        <VoiceCard
                          key={v.id}
                          v={v}
                          active={config.dubbing.female_voice === v.id}
                          lang={lang}
                          t={t}
                          onSelect={() => updateDubbing({ female_voice: v.id })}
                          onTest={handleTestVoice}
                          testing={testingVoice === v.id}
                        />
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="mb-2 block text-[11px] font-bold text-sky-300">
                      {t.maleVoiceSection}
                    </label>
                    <div className="space-y-1.5">
                      {maleVoices.map((v) => (
                        <VoiceCard
                          key={v.id}
                          v={v}
                          active={config.dubbing.male_voice === v.id}
                          lang={lang}
                          t={t}
                          onSelect={() => updateDubbing({ male_voice: v.id })}
                          onTest={handleTestVoice}
                          testing={testingVoice === v.id}
                        />
                      ))}
                    </div>
                  </div>
                </>
              ) : (
                <div>
                  <label className="mb-2 block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    {isRecap ? t.narratorVoiceTitle : t.voiceSelect}
                  </label>
                  <div className="space-y-1.5">
                    {engineVoices.map((v) => (
                      <VoiceCard
                        key={v.id}
                        v={v}
                        active={
                          (isRecap ? config.recap.narrator_voice : config.dubbing.voice) === v.id
                        }
                        lang={lang}
                        t={t}
                        onSelect={() =>
                          isRecap
                            ? updateRecap({ narrator_voice: v.id })
                            : updateDubbing({ voice: v.id })
                        }
                        onTest={handleTestVoice}
                        testing={testingVoice === v.id}
                      />
                    ))}
                  </div>
                </div>
              )}

              <Toggle
                checked={config.dubbing.studio_polish}
                onChange={(v) => updateDubbing({ studio_polish: v })}
                label={t.studioPolishLabel}
                hint={t.studioPolishHint}
              />

              <div className="space-y-3 rounded-xl glass-card p-3.5">
                <div>
                  <div className="mb-1.5 flex justify-between text-xs">
                    <span className="text-slate-300 font-medium">{t.speechRate}</span>
                    <span className="font-mono text-amber-300">
                      {config.dubbing.rate >= 0
                        ? `+${config.dubbing.rate}%`
                        : `${config.dubbing.rate}%`}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-30}
                    max={40}
                    step={5}
                    value={config.dubbing.rate}
                    onChange={(e) => updateDubbing({ rate: Number(e.target.value) })}
                    className="studio-slider w-full"
                  />
                </div>

                {config.dubbing.tts_engine === "edge" && (
                  <div>
                    <div className="mb-1.5 flex justify-between text-xs">
                      <span className="text-slate-300 font-medium">{t.speechPitch}</span>
                      <span className="font-mono text-amber-300">
                        {config.dubbing.pitch >= 0
                          ? `+${config.dubbing.pitch}Hz`
                          : `${config.dubbing.pitch}Hz`}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={-10}
                      max={10}
                      step={1}
                      value={config.dubbing.pitch}
                      onChange={(e) => updateDubbing({ pitch: Number(e.target.value) })}
                      className="studio-slider w-full"
                    />
                  </div>
                )}
              </div>

              <Toggle
                checked={config.dubbing.auto_sync}
                onChange={(v) => updateDubbing({ auto_sync: v })}
                label={t.autoSync}
                hint={t.autoSyncHint}
              />

              <div className="space-y-3 rounded-xl glass-card p-3.5">
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  <Volume2 className="h-3.5 w-3.5 text-amber-400" />
                  <span>Audio Mix</span>
                </div>

                <div>
                  <div className="mb-1.5 flex justify-between text-xs">
                    <span className="text-slate-300">{t.origVolume}</span>
                    <span className="font-mono text-slate-200">
                      {Math.round(config.dubbing.original_volume * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={config.dubbing.original_volume}
                    onChange={(e) => updateDubbing({ original_volume: Number(e.target.value) })}
                    className="studio-slider w-full"
                  />
                </div>

                <div>
                  <div className="mb-1.5 flex justify-between text-xs">
                    <span className="text-slate-300">{t.dubVolume}</span>
                    <span className="font-mono text-amber-300">
                      {Math.round(config.dubbing.dub_volume * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={1.8}
                    step={0.05}
                    value={config.dubbing.dub_volume}
                    onChange={(e) => updateDubbing({ dub_volume: Number(e.target.value) })}
                    className="studio-slider w-full"
                  />
                </div>
              </div>
            </div>
          </>
        )}

        {/* ================= SUBTITLE DESIGNER TAB ================= */}
        {tab === "sub" && (
          <>
            <Toggle
              checked={config.subtitle_style.burn_in}
              onChange={(v) => updateSub({ burn_in: v })}
              label={t.burnInLabel}
            />
            <Toggle
              checked={config.subtitle_style.bilingual}
              onChange={(v) => updateSub({ bilingual: v })}
              label={t.bilingualLabel}
            />

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-200">
                {t.fontFamily}
              </label>
              <select
                value={config.subtitle_style.font_id}
                onChange={(e) => updateSub({ font_id: e.target.value })}
                className="w-full rounded-xl border border-white/10 bg-[#0A0F1D] px-3 py-2.5 text-xs text-slate-100 focus:border-amber-400/60 focus:outline-none"
              >
                {(options.fonts || []).map((f) => (
                  <option key={f.id} value={f.id}>
                    {lang === "km" ? f.label_km : f.label_en}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-200">
                {t.position}
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { id: "top", label: t.posTop },
                  { id: "middle", label: t.posMiddle },
                  { id: "bottom", label: t.posBottom },
                ].map((pos) => (
                  <button
                    key={pos.id}
                    type="button"
                    onClick={() => updateSub({ position: pos.id })}
                    className={`rounded-xl py-2 text-xs font-semibold border transition ${
                      config.subtitle_style.position === pos.id
                        ? "bg-amber-400/15 border-amber-400/45 text-amber-200"
                        : "bg-white/[0.03] border-white/[0.07] text-slate-400 hover:text-white"
                    }`}
                  >
                    {pos.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-2 block text-xs font-semibold text-slate-200">
                {t.textColor}
              </label>
              <div className="flex items-center gap-2">
                {COLOR_PRESETS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => updateSub({ text_color: c })}
                    className={`h-7 w-7 rounded-full border-2 transition-transform hover:scale-110 ${
                      config.subtitle_style.text_color.toUpperCase() === c
                        ? "border-amber-400 scale-110 ring-2 ring-amber-400/40"
                        : "border-white/20"
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
                <input
                  type="color"
                  value={config.subtitle_style.text_color}
                  onChange={(e) => updateSub({ text_color: e.target.value })}
                  className="ml-auto h-7 w-9 cursor-pointer rounded-lg border border-white/15 bg-transparent"
                />
              </div>
            </div>

            <div className="space-y-3 rounded-xl glass-card p-3.5">
              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="text-slate-300">{t.fontSize}</span>
                  <span className="font-mono text-amber-300">
                    {config.subtitle_style.font_size}px
                  </span>
                </div>
                <input
                  type="range"
                  min={16}
                  max={56}
                  value={config.subtitle_style.font_size}
                  onChange={(e) => updateSub({ font_size: Number(e.target.value) })}
                  className="studio-slider w-full"
                />
              </div>

              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="text-slate-300">{t.marginV}</span>
                  <span className="font-mono text-slate-200">
                    {config.subtitle_style.margin_v}px
                  </span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={140}
                  value={config.subtitle_style.margin_v}
                  onChange={(e) => updateSub({ margin_v: Number(e.target.value) })}
                  className="studio-slider w-full"
                />
              </div>

              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="text-slate-300">{t.outlineWidth}</span>
                  <span className="font-mono text-slate-200">
                    {config.subtitle_style.outline_width}px
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={5}
                  step={0.5}
                  value={config.subtitle_style.outline_width}
                  onChange={(e) => updateSub({ outline_width: Number(e.target.value) })}
                  className="studio-slider w-full"
                />
              </div>
            </div>

            <Toggle
              checked={config.subtitle_style.bg_box}
              onChange={(v) => updateSub({ bg_box: v })}
              label={t.bgBox}
            />

            {config.subtitle_style.bg_box && (
              <div className="rounded-xl glass-card p-3.5">
                <div className="mb-1 flex justify-between text-xs">
                  <span className="text-slate-300">{t.bgOpacity}</span>
                  <span className="font-mono text-amber-300">
                    {Math.round(config.subtitle_style.bg_opacity * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.1}
                  max={0.95}
                  step={0.05}
                  value={config.subtitle_style.bg_opacity}
                  onChange={(e) => updateSub({ bg_opacity: Number(e.target.value) })}
                  className="studio-slider w-full"
                />
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
