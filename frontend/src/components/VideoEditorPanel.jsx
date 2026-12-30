import React, { useState } from "react";
import {
  Crop,
  Droplets,
  Film,
  FlipHorizontal2,
  Image as ImageIcon,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Type,
  Upload,
  ZoomIn,
} from "lucide-react";
import { api } from "../api";

export const DEFAULT_VIDEO_EDITOR = {
  preset: "original",
  brightness: 0,
  contrast: 100,
  saturation: 100,
  sharpen: 0.0,
  denoise: 0,
  scale: 1.0,
  flip_h: false,
  crop_enabled: false,
  crop_top: 0,
  crop_bottom: 0,
  crop_left: 0,
  crop_right: 0,
  blur_enabled: false,
  blur_mode: "blur",
  blur_color: "#000000",
  blur_strength: 12,
  blur_x: 5,
  blur_y: 80,
  blur_w: 90,
  blur_h: 14,
  logo_enabled: false,
  logo_filename: null,
  logo_preview_url: null,
  logo_position: "top-right",
  logo_size: 14,
  logo_opacity: 0.85,
  ads_enabled: false,
  ads_text: "",
  ads_position: "top",
  ads_speed: 90,
  ads_font_size: 26,
  ads_color: "#FDE047",
  ads_bg_color: "#000000",
  ads_bg_opacity: 0.55,
};

const COLOR_PRESETS = [
  { id: "original", label: "ដើម", icon: "↺", brightness: 0, contrast: 100, saturation: 100, sharpen: 0.0 },
  { id: "vivid", label: "Vivid", icon: "✨", brightness: 4, contrast: 114, saturation: 132, sharpen: 0.4 },
  { id: "cinema", label: "Cinema", icon: "🎬", brightness: -4, contrast: 118, saturation: 92, sharpen: 0.2 },
  { id: "warm", label: "Warm", icon: "☀️", brightness: 3, contrast: 106, saturation: 115, sharpen: 0.1 },
  { id: "cool", label: "Cool", icon: "❄️", brightness: 0, contrast: 108, saturation: 95, sharpen: 0.2 },
];

const TABS = [
  { id: "color", label: "ពណ៌ & Crop", icon: Sun },
  { id: "blur", label: "Blur / Mask", icon: Droplets },
  { id: "logo", label: "Logo", icon: ImageIcon },
  { id: "ads", label: "Ads", icon: Film },
  { id: "subtitle", label: "Subtitle", icon: Type },
];

export default function VideoEditorPanel({
  project,
  videoEditor,
  onChangeVideoEditor,
  subtitleStyle,
  onChangeSubtitleStyle,
  fonts,
  onToast,
}) {
  const [tab, setTab] = useState("color");
  const [uploadingLogo, setUploadingLogo] = useState(false);

  const ve = { ...DEFAULT_VIDEO_EDITOR, ...(videoEditor || {}) };
  const update = (patch) => onChangeVideoEditor({ ...ve, ...patch });

  const applyPreset = (p) => {
    update({
      preset: p.id,
      brightness: p.brightness,
      contrast: p.contrast,
      saturation: p.saturation,
      sharpen: p.sharpen,
    });
  };

  const resetAll = () => {
    onChangeVideoEditor({
      ...DEFAULT_VIDEO_EDITOR,
      logo_filename: ve.logo_filename,
      logo_preview_url: ve.logo_preview_url,
    });
  };

  const handleLogoFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !project?.id) return;
    setUploadingLogo(true);
    try {
      const localUrl = URL.createObjectURL(file);
      const res = await api.uploadLogo(project.id, file);
      update({
        logo_enabled: true,
        logo_filename: res.filename,
        logo_preview_url: localUrl,
      });
      onToast?.("បានដាក់ Logo រួចរាល់!", "success");
    } catch (err) {
      onToast?.(err.message || "មិនអាច Upload Logo បានទេ", "error");
    } finally {
      setUploadingLogo(false);
    }
  };

  return (
    <div className="rounded-2xl border border-white/[0.08] bg-[#0b1020]/95 shadow-2xl overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/[0.07]">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="w-4 h-4 text-indigo-400" />
          <h3 className="text-sm font-bold text-slate-100">
            កែសម្រួលវីដេអូ & អក្សររត់ <span className="text-slate-400 font-medium">(Video Editor)</span>
          </h3>
        </div>
        <button
          type="button"
          onClick={resetAll}
          className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-white transition px-2 py-1 rounded-lg hover:bg-white/5"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>ដើម</span>
        </button>
      </div>

      {/* 5 Pill Tabs */}
      <div className="px-4 pt-3">
        <div className="grid grid-cols-5 gap-1 p-1 rounded-2xl bg-[#070b15] border border-white/[0.07]">
          {TABS.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex items-center justify-center gap-1.5 py-2 px-1.5 rounded-xl text-[11px] sm:text-xs font-semibold transition truncate ${
                  active
                    ? "bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-lg shadow-indigo-600/30"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab Body */}
      <div className="p-4 space-y-4">
        {/* TAB 1: COLOR & CROP */}
        {tab === "color" && (
          <>
            {/* Color Presets */}
            <div>
              <div className="text-xs text-slate-400 mb-2">គំរូពណ៌ស្រាប់ៗ (Color Presets)</div>
              <div className="grid grid-cols-5 gap-1.5">
                {COLOR_PRESETS.map((p) => {
                  const active = ve.preset === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => applyPreset(p)}
                      className={`py-2 px-1 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1 transition ${
                        active
                          ? "border-indigo-500 bg-indigo-600/25 text-indigo-200 shadow-inner"
                          : "border-white/[0.08] bg-[#0e1528] text-slate-300 hover:border-white/20"
                      }`}
                    >
                      <span>{p.icon}</span>
                      <span>{p.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Brightness */}
            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="text-slate-200 flex items-center gap-1.5">
                  <Sun className="w-3.5 h-3.5 text-amber-400" /> ពន្លឺ (Brightness)
                </span>
                <span className="font-mono font-bold text-indigo-300">
                  {ve.brightness > 0 ? `+${ve.brightness}%` : `${ve.brightness}%`}
                </span>
              </div>
              <input
                type="range"
                min={-50}
                max={50}
                step={1}
                value={ve.brightness}
                onChange={(e) => update({ brightness: Number(e.target.value) })}
                className="w-full accent-indigo-500 cursor-pointer"
              />
            </div>

            {/* Contrast & Saturation */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="text-slate-200">Contrast</span>
                  <span className="font-mono font-bold text-sky-300">{ve.contrast}%</span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={150}
                  step={1}
                  value={ve.contrast}
                  onChange={(e) => update({ contrast: Number(e.target.value) })}
                  className="w-full accent-indigo-500 cursor-pointer"
                />
              </div>
              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="text-slate-200">Saturation</span>
                  <span className="font-mono font-bold text-fuchsia-300">{ve.saturation}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={200}
                  step={1}
                  value={ve.saturation}
                  onChange={(e) => update({ saturation: Number(e.target.value) })}
                  className="w-full accent-indigo-500 cursor-pointer"
                />
              </div>
            </div>

            {/* Sharpen & Denoise */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="text-slate-200 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-400" /> ភាពច្បាស់ (Sharpen)
                  </span>
                  <span className="font-mono font-bold text-amber-300">{ve.sharpen.toFixed(1)}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={2}
                  step={0.1}
                  value={ve.sharpen}
                  onChange={(e) => update({ sharpen: Number(e.target.value) })}
                  className="w-full accent-amber-500 cursor-pointer"
                />
              </div>
              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="text-slate-200">កាត់ Noise (Denoise)</span>
                  <span className="font-mono font-bold text-sky-400">{ve.denoise}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={10}
                  step={1}
                  value={ve.denoise}
                  onChange={(e) => update({ denoise: Number(e.target.value) })}
                  className="w-full accent-sky-500 cursor-pointer"
                />
              </div>
            </div>

            {/* Scale / Zoom */}
            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="text-slate-200 flex items-center gap-1.5">
                  <ZoomIn className="w-3.5 h-3.5 text-emerald-400" /> ពង្រីកវីដេអូ (Scale)
                </span>
                <span className="font-mono font-bold text-emerald-400">{ve.scale.toFixed(2)}x</span>
              </div>
              <input
                type="range"
                min={1}
                max={1.5}
                step={0.01}
                value={ve.scale}
                onChange={(e) => update({ scale: Number(e.target.value) })}
                className="w-full accent-emerald-500 cursor-pointer"
              />
            </div>

            {/* Flip & Crop Toggles */}
            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                onClick={() => update({ flip_h: !ve.flip_h })}
                className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-xs font-semibold transition ${
                  ve.flip_h
                    ? "border-indigo-500 bg-indigo-600/20 text-white"
                    : "border-white/[0.08] bg-[#0e1528] text-slate-300"
                }`}
              >
                <span className="flex items-center gap-2">
                  <FlipHorizontal2 className="w-4 h-4 text-indigo-400" />
                  Flip
                </span>
                <span
                  className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                    ve.flip_h ? "bg-indigo-500 text-white" : "bg-white/10 text-slate-400"
                  }`}
                >
                  {ve.flip_h ? "ON" : "OFF"}
                </span>
              </button>

              <button
                type="button"
                onClick={() => update({ crop_enabled: !ve.crop_enabled })}
                className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-xs font-semibold transition ${
                  ve.crop_enabled
                    ? "border-emerald-500 bg-emerald-600/20 text-white"
                    : "border-white/[0.08] bg-[#0e1528] text-slate-300"
                }`}
              >
                <span className="flex items-center gap-2">
                  <Crop className="w-4 h-4 text-emerald-400" />
                  Crop គែម
                </span>
                <span
                  className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                    ve.crop_enabled ? "bg-emerald-500 text-slate-950" : "bg-white/10 text-slate-400"
                  }`}
                >
                  {ve.crop_enabled ? "ON" : "OFF"}
                </span>
              </button>
            </div>

            {ve.crop_enabled && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3 rounded-xl bg-[#070b15] border border-white/[0.07]">
                {[
                  { key: "crop_top", label: "លើ (Top)" },
                  { key: "crop_bottom", label: "ក្រោម (Bot)" },
                  { key: "crop_left", label: "ឆ្វេង (Left)" },
                  { key: "crop_right", label: "ស្តាំ (Right)" },
                ].map((c) => (
                  <div key={c.key}>
                    <div className="flex justify-between text-[11px] text-slate-300 mb-1">
                      <span>{c.label}</span>
                      <span className="font-mono text-emerald-300">{ve[c.key]}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={25}
                      value={ve[c.key]}
                      onChange={(e) => update({ [c.key]: Number(e.target.value) })}
                      className="w-full accent-emerald-500"
                    />
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {/* TAB 2: BLUR / MASK */}
        {tab === "blur" && (
          <div className="space-y-3.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-200">
                បិទបាំង / ព្រាលអក្សរចិនដើម (Blur / Mask)
              </span>
              <button
                type="button"
                onClick={() => update({ blur_enabled: !ve.blur_enabled })}
                className={`px-3 py-1 rounded-lg text-xs font-bold ${
                  ve.blur_enabled ? "bg-indigo-500 text-white" : "bg-white/10 text-slate-400"
                }`}
              >
                {ve.blur_enabled ? "ON" : "OFF"}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => update({ blur_mode: "blur" })}
                className={`py-2 rounded-xl border text-xs font-semibold ${
                  ve.blur_mode === "blur"
                    ? "border-indigo-500 bg-indigo-600/25 text-white"
                    : "border-white/10 bg-[#0e1528] text-slate-400"
                }`}
              >
                ព្រាល (Blur)
              </button>
              <button
                type="button"
                onClick={() => update({ blur_mode: "solid" })}
                className={`py-2 rounded-xl border text-xs font-semibold ${
                  ve.blur_mode === "solid"
                    ? "border-indigo-500 bg-indigo-600/25 text-white"
                    : "border-white/10 bg-[#0e1528] text-slate-400"
                }`}
              >
                ប្រអប់ពណ៌ (Solid Box)
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {[
                { key: "blur_y", label: "ទីតាំងបញ្ឈរ (Y)", max: 95 },
                { key: "blur_h", label: "កម្ពស់ប្រអប់ (Height)", max: 45 },
                { key: "blur_x", label: "ទីតាំងផ្តេក (X)", max: 90 },
                { key: "blur_w", label: "ទទឹងប្រអប់ (Width)", max: 100 },
              ].map((b) => (
                <div key={b.key}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-300">{b.label}</span>
                    <span className="font-mono text-indigo-300">{ve[b.key]}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={b.max}
                    value={ve[b.key]}
                    onChange={(e) => update({ [b.key]: Number(e.target.value) })}
                    className="w-full accent-indigo-500"
                  />
                </div>
              ))}
            </div>

            {ve.blur_mode === "blur" ? (
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-300">កម្រិតព្រាល (Blur Strength)</span>
                  <span className="font-mono text-sky-300">{ve.blur_strength}</span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={30}
                  value={ve.blur_strength}
                  onChange={(e) => update({ blur_strength: Number(e.target.value) })}
                  className="w-full accent-sky-500"
                />
              </div>
            ) : (
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-300">ពណ៌ប្រអប់ (Mask Color)</span>
                <input
                  type="color"
                  value={ve.blur_color}
                  onChange={(e) => update({ blur_color: e.target.value })}
                  className="h-8 w-14 rounded-lg bg-transparent cursor-pointer"
                />
              </div>
            )}
          </div>
        )}

        {/* TAB 3: LOGO */}
        {tab === "logo" && (
          <div className="space-y-3.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-200">ដាក់ Logo / Watermark</span>
              <button
                type="button"
                onClick={() => update({ logo_enabled: !ve.logo_enabled })}
                className={`px-3 py-1 rounded-lg text-xs font-bold ${
                  ve.logo_enabled ? "bg-indigo-500 text-white" : "bg-white/10 text-slate-400"
                }`}
              >
                {ve.logo_enabled ? "ON" : "OFF"}
              </button>
            </div>

            <label className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl border border-dashed border-indigo-400/50 bg-indigo-500/10 hover:bg-indigo-500/20 text-xs font-semibold text-indigo-200 cursor-pointer transition">
              <Upload className="w-4 h-4" />
              <span>
                {uploadingLogo
                  ? "កំពុង Upload Logo..."
                  : ve.logo_filename
                  ? `ប្តូរ Logo (${ve.logo_filename})`
                  : "ជ្រើសរើសរូបភាព Logo (PNG / JPG)"}
              </span>
              <input type="file" accept="image/*" onChange={handleLogoFile} className="hidden" />
            </label>

            <div className="grid grid-cols-4 gap-1.5">
              {[
                { id: "top-left", label: "លើ-ឆ្វេង" },
                { id: "top-right", label: "លើ-ស្តាំ" },
                { id: "bottom-left", label: "ក្រោម-ឆ្វេង" },
                { id: "bottom-right", label: "ក្រោម-ស្តាំ" },
              ].map((pos) => (
                <button
                  key={pos.id}
                  type="button"
                  onClick={() => update({ logo_position: pos.id })}
                  className={`py-2 rounded-xl border text-[11px] font-semibold ${
                    ve.logo_position === pos.id
                      ? "border-indigo-500 bg-indigo-600/25 text-white"
                      : "border-white/10 bg-[#0e1528] text-slate-400"
                  }`}
                >
                  {pos.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-300">ទំហំ Logo</span>
                  <span className="font-mono text-indigo-300">{ve.logo_size}%</span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={40}
                  value={ve.logo_size}
                  onChange={(e) => update({ logo_size: Number(e.target.value) })}
                  className="w-full accent-indigo-500"
                />
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-300">ភាពថ្លា (Opacity)</span>
                  <span className="font-mono text-sky-300">{Math.round(ve.logo_opacity * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.1}
                  max={1}
                  step={0.05}
                  value={ve.logo_opacity}
                  onChange={(e) => update({ logo_opacity: Number(e.target.value) })}
                  className="w-full accent-sky-500"
                />
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: ADS (SCROLLING TICKER) */}
        {tab === "ads" && (
          <div className="space-y-3.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-200">ដាក់អក្សររត់ផ្សព្វផ្សាយ (Ads Ticker)</span>
              <button
                type="button"
                onClick={() => update({ ads_enabled: !ve.ads_enabled })}
                className={`px-3 py-1 rounded-lg text-xs font-bold ${
                  ve.ads_enabled ? "bg-amber-500 text-slate-950" : "bg-white/10 text-slate-400"
                }`}
              >
                {ve.ads_enabled ? "ON" : "OFF"}
              </button>
            </div>

            <input
              type="text"
              value={ve.ads_text}
              onChange={(e) => update({ ads_text: e.target.value })}
              placeholder="វាយអក្សររត់ផ្សព្វផ្សាយនៅទីនេះ... (ឧ. ទាក់ទងផ្សព្វផ្សាយ Telegram @MeeYongDee)"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#070b15] border border-white/15 focus:border-amber-400 outline-none text-xs text-white"
            />

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => update({ ads_position: "top" })}
                className={`py-2 rounded-xl border text-xs font-semibold ${
                  ve.ads_position === "top"
                    ? "border-amber-500 bg-amber-500/20 text-amber-200"
                    : "border-white/10 bg-[#0e1528] text-slate-400"
                }`}
              >
                ផ្នែកខាងលើ (Top)
              </button>
              <button
                type="button"
                onClick={() => update({ ads_position: "bottom" })}
                className={`py-2 rounded-xl border text-xs font-semibold ${
                  ve.ads_position === "bottom"
                    ? "border-amber-500 bg-amber-500/20 text-amber-200"
                    : "border-white/10 bg-[#0e1528] text-slate-400"
                }`}
              >
                ផ្នែកខាងក្រោម (Bottom)
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-300">ល្បឿនរត់</span>
                  <span className="font-mono text-amber-300">{ve.ads_speed} px/s</span>
                </div>
                <input
                  type="range"
                  min={30}
                  max={250}
                  step={5}
                  value={ve.ads_speed}
                  onChange={(e) => update({ ads_speed: Number(e.target.value) })}
                  className="w-full accent-amber-500"
                />
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-300">ទំហំអក្សរ</span>
                  <span className="font-mono text-sky-300">{ve.ads_font_size}px</span>
                </div>
                <input
                  type="range"
                  min={14}
                  max={56}
                  value={ve.ads_font_size}
                  onChange={(e) => update({ ads_font_size: Number(e.target.value) })}
                  className="w-full accent-sky-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 items-center">
              <div className="flex items-center justify-between bg-[#0e1528] px-3 py-2 rounded-xl border border-white/10">
                <span className="text-[11px] text-slate-300">ពណ៌អក្សរ</span>
                <input
                  type="color"
                  value={ve.ads_color}
                  onChange={(e) => update({ ads_color: e.target.value })}
                  className="w-7 h-7 bg-transparent cursor-pointer"
                />
              </div>
              <div className="flex items-center justify-between bg-[#0e1528] px-3 py-2 rounded-xl border border-white/10">
                <span className="text-[11px] text-slate-300">ពណ៌ផ្ទៃ</span>
                <input
                  type="color"
                  value={ve.ads_bg_color}
                  onChange={(e) => update({ ads_bg_color: e.target.value })}
                  className="w-7 h-7 bg-transparent cursor-pointer"
                />
              </div>
              <div>
                <div className="flex justify-between text-[11px] text-slate-300 mb-1">
                  <span>ផ្ទៃថ្លា</span>
                  <span>{Math.round(ve.ads_bg_opacity * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={ve.ads_bg_opacity}
                  onChange={(e) => update({ ads_bg_opacity: Number(e.target.value) })}
                  className="w-full accent-indigo-500"
                />
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: SUBTITLE QUICK DESIGN */}
        {tab === "subtitle" && subtitleStyle && (
          <div className="space-y-3.5">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onChangeSubtitleStyle({ ...subtitleStyle, burn_in: !subtitleStyle.burn_in })}
                className={`flex items-center justify-between px-3 py-2 rounded-xl border text-xs font-semibold ${
                  subtitleStyle.burn_in
                    ? "border-indigo-500 bg-indigo-600/20 text-white"
                    : "border-white/10 bg-[#0e1528] text-slate-400"
                }`}
              >
                <span>ដាក់ Hardsub</span>
                <span>{subtitleStyle.burn_in ? "ON" : "OFF"}</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeSubtitleStyle({ ...subtitleStyle, bilingual: !subtitleStyle.bilingual })}
                className={`flex items-center justify-between px-3 py-2 rounded-xl border text-xs font-semibold ${
                  subtitleStyle.bilingual
                    ? "border-emerald-500 bg-emerald-600/20 text-white"
                    : "border-white/10 bg-[#0e1528] text-slate-400"
                }`}
              >
                <span>២ ភាសា (ខ្មែរ+ចិន)</span>
                <span>{subtitleStyle.bilingual ? "ON" : "OFF"}</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">ពុម្ពអក្សរខ្មែរ</label>
                <select
                  value={subtitleStyle.font_id}
                  onChange={(e) => onChangeSubtitleStyle({ ...subtitleStyle, font_id: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-[#070b15] border border-white/10 text-xs text-white"
                >
                  {(fonts || []).map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.label || f.id}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                  <span>ទំហំអក្សរ</span>
                  <span className="font-mono text-indigo-300">{subtitleStyle.font_size}px</span>
                </div>
                <input
                  type="range"
                  min={16}
                  max={64}
                  value={subtitleStyle.font_size}
                  onChange={(e) => onChangeSubtitleStyle({ ...subtitleStyle, font_size: Number(e.target.value) })}
                  className="w-full accent-indigo-500 mt-1.5"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {[
                { id: "bottom", label: "ក្រោម" },
                { id: "middle", label: "កណ្តាល" },
                { id: "top", label: "លើ" },
              ].map((pos) => (
                <button
                  key={pos.id}
                  type="button"
                  onClick={() => onChangeSubtitleStyle({ ...subtitleStyle, position: pos.id })}
                  className={`py-1.5 rounded-xl border text-xs font-semibold ${
                    subtitleStyle.position === pos.id
                      ? "border-indigo-500 bg-indigo-600/25 text-white"
                      : "border-white/10 bg-[#0e1528] text-slate-400"
                  }`}
                >
                  {pos.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
