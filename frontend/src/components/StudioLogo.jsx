import React from "react";

/**
 * Custom Animated KhmerDub Studio Logo
 * Features:
 * - Rotating luminous holographic conic border ring (រត់ជុំវិញ)
 * - Gentle spring hop / bounce animation (លោតស្អាត)
 * - 4 live dancing golden sound-wave bars + play prism
 * - Glossy light sheen sweeping across the emblem
 */
export function StudioLogoEmblem({ size = "md", active = true }) {
  const dims =
    size === "xl"
      ? "h-20 w-20 rounded-[24px]"
      : size === "lg"
      ? "h-14 w-14 rounded-2xl"
      : "h-10 w-10 rounded-xl";

  const innerPad = size === "xl" ? "p-[2.5px]" : "p-[2px]";
  const innerRadius =
    size === "xl"
      ? "rounded-[21.5px]"
      : size === "lg"
      ? "rounded-[14px]"
      : "rounded-[10px]";

  const barScale = size === "xl" ? 1.55 : size === "lg" ? 1.15 : 0.85;

  return (
    <div
      className={`relative shrink-0 select-none ${dims} ${
        active ? "animate-logo-hop" : ""
      }`}
    >
      {/* Ambient pulsing outer halo */}
      <div
        className={`pointer-events-none absolute -inset-1.5 ${dims} bg-gradient-to-tr from-amber-500/45 via-fuchsia-500/35 to-cyan-400/45 blur-md opacity-75 animate-pulse-slow`}
      />

      {/* Running conic gradient border ring */}
      <div className={`relative h-full w-full overflow-hidden ${dims} ${innerPad}`}>
        <div className="logo-conic-ring absolute -inset-[100%]" />

        {/* Deep obsidian core */}
        <div
          className={`relative flex h-full w-full items-center justify-center overflow-hidden bg-gradient-to-br from-[#11172A] via-[#090D1A] to-[#05070E] ${innerRadius}`}
        >
          {/* Glossy diagonal light sweep */}
          <div className="logo-shine-sweep pointer-events-none absolute inset-0" />

          {/* Dancing AI Soundwave + Play Emblem */}
          <div className="relative z-10 flex items-center justify-center gap-[3px]">
            {[
              { delay: "0ms", h: 11, color: "from-amber-300 to-orange-500" },
              { delay: "140ms", h: 18, color: "from-amber-200 via-yellow-400 to-orange-500" },
              { delay: "280ms", h: 14, color: "from-indigo-300 to-violet-500" },
              { delay: "420ms", h: 20, color: "from-cyan-300 to-indigo-500" },
              { delay: "210ms", h: 10, color: "from-amber-300 to-pink-500" },
            ].map((bar, idx) => (
              <span
                key={idx}
                className={`block rounded-full bg-gradient-to-t ${bar.color} animate-wave-jump`}
                style={{
                  width: `${Math.max(2.5, 3 * barScale)}px`,
                  height: `${Math.round(bar.h * barScale)}px`,
                  animationDelay: bar.delay,
                }}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Tiny orbiting spark dot */}
      <span className="pointer-events-none absolute -right-1 -top-1 flex h-3.5 w-3.5 items-center justify-center">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-65" />
        <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-gradient-to-tr from-amber-300 to-orange-500 ring-2 ring-[#060911]" />
      </span>
    </div>
  );
}

/**
 * Full Brand Wordmark with Animated Gradient Shimmer
 */
export function StudioBrandWordmark({ sub, size = "md" }) {
  return (
    <div className="leading-tight text-left">
      <div className="flex items-center gap-2">
        <span
          className={`font-extrabold tracking-tight bg-gradient-to-r from-white via-amber-200 to-indigo-200 bg-[length:200%_auto] bg-clip-text text-transparent animate-text-shimmer ${
            size === "lg" ? "text-xl" : "text-[16px]"
          }`}
        >
          DeeToolsKh.com
        </span>
        <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-amber-400/20 to-indigo-500/20 px-2 py-0.5 text-[9px] font-bold uppercase tracking-widest text-amber-300 border border-amber-400/35 shadow-[0_0_12px_-3px_rgba(251,191,36,0.55)]">
          <span className="h-1.5 w-1.5 rounded-full bg-amber-400 animate-pulse" />
          AI PRO
        </span>
      </div>
      {sub && <p className="text-[11px] text-slate-400 mt-0.5">{sub}</p>}
    </div>
  );
}

/**
 * Smooth Running Logo & Studio Feature Ticker Ribbon (រត់រលូនស្អាត)
 */
export function RunningStudioRibbon({ lang = "km" }) {
  const items =
    lang === "km"
      ? [
          { icon: "🎬", text: "DeeToolsKh.com AI Studio", accent: "text-amber-300" },
          { icon: "✨", text: "សម្រាយរឿង AI ស្វ័យប្រវត្តិ", accent: "text-orange-300" },
          { icon: "♀♂", text: "ស្រីនិយាយស្រី • ប្រុសនិយាយប្រុស", accent: "text-pink-300" },
          { icon: "🎙️", text: "សំឡេងខ្មែរពិរោះៗ 18 ម៉ូដ", accent: "text-sky-300" },
          { icon: "💎", text: "Gemini 3.8 Expressive Voice", accent: "text-indigo-300" },
          { icon: "📝", text: "Khmer OS Hardsub & SRT", accent: "text-emerald-300" },
          { icon: "⚡", text: "Free Studio 100% + Pro AI", accent: "text-amber-200" },
        ]
      : [
          { icon: "🎬", text: "DeeToolsKh.com AI Studio", accent: "text-amber-300" },
          { icon: "✨", text: "AI Movie Recap Engine", accent: "text-orange-300" },
          { icon: "♀♂", text: "Auto Female / Male Casting", accent: "text-pink-300" },
          { icon: "🎙️", text: "18 Studio Khmer Voices", accent: "text-sky-300" },
          { icon: "💎", text: "Gemini 3.8 Expressive TTS", accent: "text-indigo-300" },
          { icon: "📝", text: "Khmer OS Hardsub & SRT", accent: "text-emerald-300" },
          { icon: "⚡", text: "100% Free Mode + Pro AI", accent: "text-amber-200" },
        ];

  const doubled = [...items, ...items];

  return (
    <div className="relative mx-auto max-w-4xl overflow-hidden rounded-2xl border border-white/[0.08] bg-white/[0.025] py-2.5 backdrop-blur-xl">
      {/* Left/Right soft fade masks */}
      <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 bg-gradient-to-r from-[#050811] to-transparent" />
      <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l from-[#050811] to-transparent" />

      <div className="marquee-track flex w-max items-center gap-3 hover:[animation-play-state:paused]">
        {doubled.map((item, idx) => (
          <div
            key={idx}
            className="flex items-center gap-2 rounded-xl border border-white/[0.07] bg-[#0B1120]/85 px-3.5 py-1.5 shadow-sm"
          >
            <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-white/[0.06] text-[11px] animate-mini-bob">
              {item.icon}
            </span>
            <span className={`whitespace-nowrap text-xs font-semibold ${item.accent}`}>
              {item.text}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
