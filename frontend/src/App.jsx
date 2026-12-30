import React, { useEffect, useRef, useState } from "react";
import { CheckCircle2, Clock, Crown, Film, Lock, LogOut, Trash2, X } from "lucide-react";
import { api, getLicenseKey, setLicenseKey } from "./api";
import { DICT } from "./i18n";
import Header, { formatDuration } from "./components/Header";
import UploadStage from "./components/UploadStage";
import VideoPlayer from "./components/VideoPlayer";
import PipelineTracker from "./components/PipelineTracker";
import RecapCard from "./components/RecapCard";
import SettingsPanel from "./components/SettingsPanel";
import SubtitleEditor from "./components/SubtitleEditor";
import ExportModal from "./components/ExportModal";
import PaywallScreen from "./components/PaywallScreen";
import AdminPanel from "./components/AdminPanel";
import VideoEditorPanel, { DEFAULT_VIDEO_EDITOR } from "./components/VideoEditorPanel";

const DEFAULT_CONFIG = {
  workflow_mode: "dub",
  engine_mode: "free",
  transcribe_mode: "whisper",
  whisper_model: "small",
  gemini_model: "gemini-helium",
  translation_style: "natural",
  custom_glossary: "",
  dubbing: {
    enabled: true,
    tts_engine: "edge",
    gemini_tts_model: "gemini-3.8-flash-tts",
    auto_gender: true,
    male_voice: "piseth_cinema",
    female_voice: "sreymom_sweet",
    voice: "piseth_natural",
    studio_polish: true,
    rate: 0,
    pitch: 0,
    auto_sync: true,
    max_speedup: 1.35,
    original_volume: 0.12,
    dub_volume: 1.15,
  },
  recap: {
    style: "classic",
    pacing: "balanced",
    watch_visuals: true,
    narrator_voice: "piseth_narrator",
    include_hook: true,
    include_outro: true,
    custom_hook: "",
    custom_outro: "កុំភ្លេចចុច Like និង Follow ដើម្បីតាមដានវគ្គបន្តណា!",
    story_context: "",
  },
  subtitle_style: {
    burn_in: true,
    bilingual: false,
    font_id: "battambang",
    font_size: 28,
    text_color: "#FFFFFF",
    secondary_color: "#CBD5E1",
    outline_color: "#090D16",
    outline_width: 2.2,
    bg_box: true,
    bg_opacity: 0.62,
    position: "bottom",
    margin_v: 34,
    bold: false,
  },
  video_editor: DEFAULT_VIDEO_EDITOR,
};

export default function App() {
  const [lang, setLang] = useState("km");
  const t = DICT[lang];

  const [options, setOptions] = useState({
    voices: [],
    fonts: [],
    gemini_models: [],
    gemini_tts_models: [],
    whisper_models: [],
    translation_styles: [],
    recap_styles: [],
  });

  const [projects, setProjects] = useState([]);
  const [project, setProject] = useState(null);
  const [cues, setCues] = useState([]);
  const [dirtyCues, setDirtyCues] = useState(false);
  const [savingCues, setSavingCues] = useState(false);

  const [config, setConfig] = useState(DEFAULT_CONFIG);
  const [geminiKey, setGeminiKey] = useState(
    () => localStorage.getItem("khmerdub_gemini_key") || ""
  );

  const [uploading, setUploading] = useState(false);
  const [uploadPct, setUploadPct] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [seekTarget, setSeekTarget] = useState(null);
  const [previewMode, setPreviewMode] = useState("original");

  const [historyOpen, setHistoryOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [toast, setToast] = useState(null);

  // VIP License Paywall & Admin Panel
  const [vipState, setVipState] = useState({ checked: false, valid: false, info: null });
  const [adminOpen, setAdminOpen] = useState(false);

  const prevStatusRef = useRef(null);

  useEffect(() => {
    if (geminiKey) {
      localStorage.setItem("khmerdub_gemini_key", geminiKey);
    } else {
      localStorage.removeItem("khmerdub_gemini_key");
    }
  }, [geminiKey]);

  const showToast = (msg, type = "info") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4000);
  };

  const refreshProjects = async () => {
    try {
      const data = await api.listProjects();
      setProjects(data.projects || []);
    } catch {
      // Backend might still be starting
    }
  };

  useEffect(() => {
    const saved = getLicenseKey();
    if (!saved) {
      setVipState({ checked: true, valid: false, info: null });
      return;
    }
    api
      .verifyLicense(saved)
      .then((res) => {
        if (res.valid) {
          setVipState({ checked: true, valid: true, info: res });
        } else {
          setLicenseKey("");
          setVipState({ checked: true, valid: false, info: null });
        }
      })
      .catch(() => setVipState({ checked: true, valid: false, info: null }));
  }, []);

  useEffect(() => {
    if (!vipState.valid) return;
    api.getOptions().then(setOptions).catch(() => {});
    refreshProjects();
  }, [vipState.valid]);

  // Poll active project while processing
  useEffect(() => {
    if (!project || project.status !== "processing") return;
    const timer = setInterval(async () => {
      try {
        const latest = await api.getProject(project.id);
        setProject(latest);
        if (!dirtyCues && latest.cues?.length) {
          setCues(latest.cues);
        }
        if (latest.status === "ready" && prevStatusRef.current === "processing") {
          setCues(latest.cues || []);
          setDirtyCues(false);
          setPreviewMode("final");
          refreshProjects();
          showToast(
            lang === "km"
              ? latest.config?.workflow_mode === "recap"
                ? "បង្កើតវីដេអូសម្រាយរឿងខ្មែររួចរាល់!"
                : "បកប្រែ និង Render វីដេអូខ្មែររួចរាល់!"
              : "Khmer video ready!",
            "success"
          );
        } else if (latest.status === "error") {
          refreshProjects();
        }
        prevStatusRef.current = latest.status;
      } catch {
        // ignore transient poll error
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [project?.id, project?.status, dirtyCues, lang]);

  const handleUploadFile = async (file) => {
    try {
      setUploading(true);
      setUploadPct(0);
      const created = await api.uploadVideo(file, setUploadPct);
      setProject(created);
      setCues(created.cues || []);
      setDirtyCues(false);
      setPreviewMode("original");
      setCurrentTime(0);
      prevStatusRef.current = created.status;
      refreshProjects();
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setUploading(false);
      setUploadPct(0);
    }
  };

  const handleSelectProject = async (id) => {
    try {
      const loaded = await api.getProject(id);
      setProject(loaded);
      setCues(loaded.cues || []);
      setDirtyCues(false);
      if (loaded.config) {
        setConfig((prev) => ({
          ...prev,
          ...loaded.config,
          dubbing: { ...prev.dubbing, ...(loaded.config.dubbing || {}) },
          recap: { ...prev.recap, ...(loaded.config.recap || {}) },
          subtitle_style: {
            ...prev.subtitle_style,
            ...(loaded.config.subtitle_style || {}),
          },
        }));
      }
      setPreviewMode(loaded.outputs?.final_video_url ? "final" : "original");
      setCurrentTime(0);
      prevStatusRef.current = loaded.status;
      setHistoryOpen(false);
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const handleDeleteProject = async (id) => {
    try {
      await api.deleteProject(id);
      if (project?.id === id) {
        setProject(null);
        setCues([]);
      }
      refreshProjects();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const handleStartProcess = async () => {
    if (!project) return;
    const needsGeminiKey =
      config.engine_mode === "gemini" ||
      (config.dubbing.enabled && config.dubbing.tts_engine === "gemini");

    if (needsGeminiKey && !geminiKey.trim()) {
      showToast(
        lang === "km"
          ? "សូមបញ្ចូល Gemini API Key ជាមុន ឬប្តូរទៅ Free Studio Mode"
          : "Please enter your Gemini API Key or switch to Free Studio Mode",
        "error"
      );
      return;
    }
    try {
      await api.startProcess(project.id, {
        ...config,
        gemini_api_key: geminiKey.trim() || null,
      });
      prevStatusRef.current = "processing";
      setProject((p) => ({
        ...p,
        status: "processing",
        stage: "extract",
        progress: 4,
        error: null,
        status_message:
          config.workflow_mode === "recap"
            ? lang === "km"
              ? "កំពុងចាប់ផ្តើមសម្រាយរឿង AI..."
              : "Starting Story Recap AI..."
            : lang === "km"
            ? "កំពុងចាប់ផ្តើមដំណើរការ AI..."
            : "Starting AI pipeline...",
      }));
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const handleSaveCues = async () => {
    if (!project) return;
    try {
      setSavingCues(true);
      const updated = await api.updateCues(project.id, cues);
      setProject(updated);
      setDirtyCues(false);
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setSavingCues(false);
    }
  };

  const handleRerender = async () => {
    if (!project) return;
    if (config.dubbing.enabled && config.dubbing.tts_engine === "gemini" && !geminiKey.trim()) {
      showToast(
        lang === "km"
          ? "សូមបញ្ចូល Gemini API Key ដើម្បីប្រើសំឡេង Gemini 3.8 AI ឬប្តូរទៅ Free Studio"
          : "Please enter your Gemini API Key for Gemini 3.8 TTS or switch to Free Studio",
        "error"
      );
      return;
    }

    // In Story Recap mode, always render with the selected Narrator Voice
    const effectiveDubbing =
      config.workflow_mode === "recap"
        ? {
            ...config.dubbing,
            auto_gender: false,
            voice: config.recap.narrator_voice,
          }
        : config.dubbing;

    try {
      await api.rerenderProject(project.id, {
        dubbing: effectiveDubbing,
        subtitle_style: config.subtitle_style,
        video_editor: config.video_editor,
        cues,
        gemini_api_key: geminiKey.trim() || null,
      });
      setDirtyCues(false);
      prevStatusRef.current = "processing";
      setProject((p) => ({
        ...p,
        status: "processing",
        stage: "dubbing",
        progress: 10,
        error: null,
        status_message:
          lang === "km"
            ? "កំពុង Render វីដេអូ និងសំឡេងខ្មែរឡើងវិញ..."
            : "Re-rendering video & Khmer audio...",
      }));
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const isProcessing = project?.status === "processing";

  // Effective config passed to SubtitleEditor so previewing a cue uses narrator voice in Recap mode
  const editorConfig =
    config.workflow_mode === "recap"
      ? {
          ...config,
          dubbing: {
            ...config.dubbing,
            auto_gender: false,
            voice: config.recap.narrator_voice,
          },
        }
      : config;

  if (!vipState.checked) {
    return (
      <div className="min-h-screen bg-[#060911] flex items-center justify-center text-amber-300 text-sm">
        កំពុងផ្ទៀងផ្ទាត់សិទ្ធិ VIP...
      </div>
    );
  }

  if (!vipState.valid) {
    return (
      <>
        <PaywallScreen
          onUnlocked={(info) => setVipState({ checked: true, valid: true, info })}
          onOpenAdmin={() => setAdminOpen(true)}
        />
        <AdminPanel open={adminOpen} onClose={() => setAdminOpen(false)} />
      </>
    );
  }

  return (
    <div className="studio-bg min-h-screen flex flex-col text-slate-100">
      {/* Floating VIP Status Bar */}
      <div className="bg-gradient-to-r from-amber-500/15 via-slate-900/90 to-indigo-500/15 border-b border-amber-400/20 px-4 py-1.5 flex items-center justify-between text-xs">
        <div className="flex items-center gap-2 text-amber-300 font-semibold">
          <Crown className="w-3.5 h-3.5" />
          <span>
            VIP Active{" "}
            {vipState.info?.is_lifetime
              ? "• Lifetime"
              : `• នៅសល់ ${vipState.info?.days_left ?? 0} ថ្ងៃ (${vipState.info?.expiry})`}
          </span>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setAdminOpen(true)}
            className="inline-flex items-center gap-1 text-slate-400 hover:text-amber-300 transition"
          >
            <Lock className="w-3 h-3" />
            <span>Admin</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setLicenseKey("");
              setVipState({ checked: true, valid: false, info: null });
            }}
            className="inline-flex items-center gap-1 text-slate-400 hover:text-rose-300 transition"
          >
            <LogOut className="w-3 h-3" />
            <span>ចាកចេញ</span>
          </button>
        </div>
      </div>
      <AdminPanel open={adminOpen} onClose={() => setAdminOpen(false)} />
      <Header
        t={t}
        lang={lang}
        setLang={setLang}
        project={project}
        workflowMode={config.workflow_mode}
        onChangeWorkflowMode={(mode) =>
          setConfig((p) => ({ ...p, workflow_mode: mode }))
        }
        isProcessing={isProcessing}
        dirtyCues={dirtyCues}
        onNewProject={() => {
          setProject(null);
          setCues([]);
          setDirtyCues(false);
        }}
        onOpenHistory={() => {
          refreshProjects();
          setHistoryOpen(true);
        }}
        onStartProcess={handleStartProcess}
        onRerender={handleRerender}
        onOpenExport={() => setExportOpen(true)}
        projectsCount={projects.length}
      />

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 animate-bounce">
          <div
            className={`rounded-2xl border px-4 py-3 text-xs font-semibold shadow-2xl backdrop-blur-xl ${
              toast.type === "error"
                ? "border-rose-400/40 bg-rose-950/90 text-rose-200"
                : toast.type === "success"
                ? "border-emerald-400/40 bg-emerald-950/90 text-emerald-200"
                : "border-amber-400/40 bg-slate-900/95 text-amber-200"
            }`}
          >
            {toast.msg}
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1">
        {!project ? (
          <UploadStage
            t={t}
            lang={lang}
            workflowMode={config.workflow_mode}
            setWorkflowMode={(mode) =>
              setConfig((p) => ({ ...p, workflow_mode: mode }))
            }
            onUploadFile={handleUploadFile}
            uploading={uploading}
            uploadPct={uploadPct}
            projects={projects}
            onSelectProject={handleSelectProject}
            onDeleteProject={handleDeleteProject}
          />
        ) : (
          <div className="mx-auto grid max-w-[1680px] grid-cols-1 gap-4 p-4 lg:grid-cols-12 lg:p-5 lg:h-[calc(100vh-4rem)]">
            {/* Left Inspector: Story Recap / AI Engine / Voice / Subtitles */}
            <div className="lg:col-span-3 lg:h-full lg:overflow-hidden">
              <SettingsPanel
                t={t}
                lang={lang}
                config={config}
                setConfig={setConfig}
                options={options}
                geminiKey={geminiKey}
                setGeminiKey={setGeminiKey}
              />
            </div>

            {/* Center Cinema Stage, Pipeline Tracker & Story Recap Kit Card */}
            <div className="flex flex-col gap-4 lg:col-span-5 xl:col-span-5 lg:h-full lg:overflow-y-auto pr-0.5">
              <VideoPlayer
                t={t}
                project={project}
                cues={cues}
                subtitleStyle={config.subtitle_style}
                videoEditor={config.video_editor}
                fonts={options.fonts}
                currentTime={currentTime}
                onTimeUpdate={setCurrentTime}
                seekTarget={seekTarget}
                previewMode={previewMode}
                setPreviewMode={setPreviewMode}
              />
              <VideoEditorPanel
                project={project}
                videoEditor={config.video_editor}
                onChangeVideoEditor={(nextVe) =>
                  setConfig((p) => ({ ...p, video_editor: nextVe }))
                }
                subtitleStyle={config.subtitle_style}
                onChangeSubtitleStyle={(nextSub) =>
                  setConfig((p) => ({ ...p, subtitle_style: nextSub }))
                }
                fonts={options.fonts}
                onToast={showToast}
              />
              <PipelineTracker t={t} project={project} />
              <RecapCard t={t} project={project} />
            </div>

            {/* Right Interactive Subtitle & Script Editor */}
            <div className="lg:col-span-4 xl:col-span-4 lg:h-full lg:overflow-hidden">
              <SubtitleEditor
                t={t}
                lang={lang}
                cues={cues}
                onChangeCues={(next) => {
                  setCues(next);
                  setDirtyCues(true);
                }}
                currentTime={currentTime}
                onSeek={(time, autoplay = true) =>
                  setSeekTarget({ time, autoplay, nonce: Date.now() })
                }
                dirty={dirtyCues}
                saving={savingCues}
                onSaveCues={handleSaveCues}
                config={editorConfig}
                options={options}
                geminiKey={geminiKey}
              />
            </div>
          </div>
        )}
      </main>

      {/* Projects History Slide-over Drawer */}
      {historyOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-sm"
          onClick={() => setHistoryOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="glass-panel flex h-full w-full max-w-md flex-col border-l border-white/10 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-4">
              <h2 className="text-sm font-bold text-white">{t.recentProjects}</h2>
              <button
                onClick={() => setHistoryOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {projects.length === 0 ? (
                <div className="py-16 text-center text-xs text-slate-500">
                  {t.noProjects}
                </div>
              ) : (
                projects.map((p) => (
                  <div
                    key={p.id}
                    onClick={() => handleSelectProject(p.id)}
                    className={`flex cursor-pointer items-center gap-3 rounded-2xl p-2.5 transition ${
                      project?.id === p.id
                        ? "glass-card-active"
                        : "glass-card hover:border-white/20"
                    }`}
                  >
                    <div className="relative h-16 w-28 shrink-0 overflow-hidden rounded-xl bg-slate-900">
                      {p.outputs?.thumbnail_url ? (
                        <img
                          src={p.outputs.thumbnail_url}
                          alt={p.title}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-slate-600">
                          <Film className="h-5 w-5" />
                        </div>
                      )}
                      <span className="absolute bottom-1 right-1 rounded bg-black/75 px-1.5 py-0.5 font-mono text-[9px] text-slate-200">
                        {formatDuration(p.duration)}
                      </span>
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-bold text-white">{p.title}</p>
                      <div className="mt-1 flex items-center gap-2 text-[10px] text-slate-400">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {p.cues?.length || 0} {t.cuesCount}
                        </span>
                        {p.config?.workflow_mode === "recap" && (
                          <span className="text-amber-300 font-semibold">Recap</span>
                        )}
                        {p.status === "ready" && (
                          <span className="inline-flex items-center gap-0.5 text-emerald-400 font-semibold">
                            <CheckCircle2 className="h-3 w-3" /> Ready
                          </span>
                        )}
                      </div>
                    </div>

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteProject(p.id);
                      }}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-500/15 hover:text-rose-400 transition"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Export Center Modal */}
      {exportOpen && (
        <ExportModal t={t} project={project} onClose={() => setExportOpen(false)} />
      )}
    </div>
  );
}
