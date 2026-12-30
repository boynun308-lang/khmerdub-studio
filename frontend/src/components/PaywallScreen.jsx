import React, { useEffect, useState } from "react";
import {
  Check,
  Copy,
  Crown,
  KeyRound,
  Lock,
  QrCode,
  Send,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { api, setLicenseKey } from "../api";

export default function PaywallScreen({ onUnlocked, onOpenAdmin }) {
  const [tab, setTab] = useState("buy"); // "buy" | "activate"
  const [keyInput, setKeyInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [payment, setPayment] = useState(null);
  const [selectedPlan, setSelectedPlan] = useState("30D");
  const [copiedAba, setCopiedAba] = useState(false);

  useEffect(() => {
    api
      .getPaymentInfo()
      .then((info) => setPayment(info))
      .catch(() => {});
  }, []);

  const handleActivate = async (e) => {
    e.preventDefault();
    const trimmed = keyInput.trim().toUpperCase();
    if (!trimmed) {
      setError("សូមបញ្ចូលកូដ VIP របស់អ្នកជាមុនសិន!");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const res = await api.verifyLicense(trimmed);
      if (res.valid) {
        setLicenseKey(trimmed);
        onUnlocked(res);
      } else {
        setError(res.reason || "កូដ VIP មិនត្រឹមត្រូវ ឬផុតកំណត់!");
      }
    } catch (err) {
      setError(err.message || "មានបញ្ហាក្នុងការផ្ទៀងផ្ទាត់កូដ");
    } finally {
      setLoading(false);
    }
  };

  const plans = payment?.plans || [
    { id: "7D", name_km: "សាកល្បង VIP (7 ថ្ងៃ)", price: "$2.99", popular: false },
    { id: "30D", name_km: "ប្រចាំខែ PRO (30 ថ្ងៃ)", price: "$7.99", popular: true },
    { id: "365D", name_km: "ប្រចាំឆ្នាំ VIP (1 ឆ្នាំ)", price: "$49.00", popular: false },
    { id: "LIFE", name_km: "មួយជីវិត (Lifetime)", price: "$99.00", popular: false },
  ];

  const activePlan = plans.find((p) => p.id === selectedPlan) || plans[1];

  const copyAbaNumber = () => {
    if (!payment?.aba_number) return;
    navigator.clipboard?.writeText(payment.aba_number);
    setCopiedAba(true);
    setTimeout(() => setCopiedAba(false), 2000);
  };

  const telegramHref = payment?.telegram_url || "https://t.me/MeeYongDee";

  return (
    <div className="min-h-screen bg-[#060911] text-slate-100 flex flex-col items-center justify-center p-4 sm:p-6 relative overflow-hidden">
      {/* Ambient glows */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-32 -left-24 w-96 h-96 rounded-full bg-amber-500/15 blur-3xl" />
        <div className="absolute -bottom-32 -right-24 w-96 h-96 rounded-full bg-indigo-500/20 blur-3xl" />
      </div>

      <div className="relative z-10 w-full max-w-4xl">
        {/* Header Brand */}
        <div className="text-center mb-6">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-500/15 border border-amber-400/30 text-amber-300 text-xs font-semibold mb-3">
            <Crown className="w-4 h-4" />
            <span>KHMERDUB STUDIO VIP ACCESS</span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight bg-gradient-to-r from-amber-200 via-white to-sky-300 bg-clip-text text-transparent">
            កម្មវិធីបកប្រែ និងបញ្ចូលសំឡេងវីដេអូខ្មែរ AI
          </h1>
          <p className="text-slate-400 text-sm sm:text-base mt-2 max-w-xl mx-auto">
            បកប្រែវីដេអូចិន → ខ្មែរ អូតូ • បញ្ចូលសំឡេង Neural ប្រុស/ស្រី • សម្រាយរឿង AI • Hardsub ពុម្ពអក្សរខ្មែរស្អាត
          </p>
        </div>

        {/* Main Card */}
        <div className="bg-slate-900/80 backdrop-blur-xl border border-white/10 rounded-3xl shadow-2xl overflow-hidden">
          {/* Switch Tabs */}
          <div className="grid grid-cols-2 border-b border-white/10 bg-slate-950/60 p-1.5 gap-1.5">
            <button
              type="button"
              onClick={() => setTab("buy")}
              className={`flex items-center justify-center gap-2 py-3 rounded-2xl text-sm font-bold transition ${
                tab === "buy"
                  ? "bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 shadow-lg"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <QrCode className="w-4 h-4" />
              <span>ទិញកូដ VIP (ABA KHQR)</span>
            </button>
            <button
              type="button"
              onClick={() => setTab("activate")}
              className={`flex items-center justify-center gap-2 py-3 rounded-2xl text-sm font-bold transition ${
                tab === "activate"
                  ? "bg-gradient-to-r from-indigo-500 to-sky-500 text-white shadow-lg"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <KeyRound className="w-4 h-4" />
              <span>មានកូដ VIP ហើយ? បញ្ចូលកូដ</span>
            </button>
          </div>

          {tab === "buy" ? (
            <div className="p-5 sm:p-7 grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
              {/* Left: Pricing Plans */}
              <div>
                <h2 className="text-sm font-bold text-amber-300 uppercase tracking-wider mb-3 flex items-center gap-2">
                  <Sparkles className="w-4 h-4" />
                  ១. ជ្រើសរើសកញ្ចប់ VIP
                </h2>
                <div className="space-y-2.5">
                  {plans.map((p) => {
                    const active = selectedPlan === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setSelectedPlan(p.id)}
                        className={`w-full flex items-center justify-between p-3.5 rounded-2xl border text-left transition ${
                          active
                            ? "border-amber-400 bg-amber-500/15 shadow-lg shadow-amber-500/10"
                            : "border-white/10 bg-slate-950/50 hover:border-white/25"
                        }`}
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-white text-sm sm:text-base">
                              {p.name_km}
                            </span>
                            {p.popular && (
                              <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-amber-400 text-slate-950">
                                ពេញនិយម
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-400 mt-0.5">
                            ប្រើបានគ្រប់មុខងារ AI + Export គ្មានដែនកំណត់
                          </div>
                        </div>
                        <div className="text-lg font-extrabold text-amber-300">
                          {p.price}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="mt-4 p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-400/25 text-xs text-emerald-200 leading-relaxed">
                  ✅ បង់ប្រាក់រួច ផ្ញើវិក្កយបត្រមក Telegram — អ្នកនឹងទទួលបាន <strong>កូដ VIP</strong> ភ្លាមៗ ដើម្បីចូលប្រើកម្មវិធីពេញលេញ!
                </div>
              </div>

              {/* Right: ABA KHQR & Telegram */}
              <div className="bg-slate-950/70 border border-white/10 rounded-2xl p-5 flex flex-col items-center text-center">
                <h2 className="text-sm font-bold text-sky-300 uppercase tracking-wider mb-3">
                  ២. ស្កេន ABA KHQR ដើម្បីបង់ប្រាក់ ({activePlan?.price})
                </h2>

                {payment?.has_qr !== false ? (
                  <div className="bg-white p-2 rounded-2xl shadow-xl mb-3">
                    <img
                      src={api.paymentQrUrl()}
                      onError={(e) => {
                        e.currentTarget.src = "/aba-qr.png";
                      }}
                      alt="KHQR Payment"
                      className="w-52 h-auto object-contain rounded-xl"
                    />
                  </div>
                ) : (
                  <div className="w-48 h-48 rounded-2xl border-2 border-dashed border-white/15 bg-slate-900/80 flex flex-col items-center justify-center p-4 mb-3 text-slate-400">
                    <QrCode className="w-12 h-12 mb-2 text-amber-400/70" />
                    <span className="text-xs">
                      Admin អាច Upload រូប ABA KHQR នៅក្នុងផ្ទាំង Admin ខាងក្រោម
                    </span>
                  </div>
                )}

                <div className="w-full bg-slate-900 border border-white/10 rounded-xl p-3 mb-4 text-left">
                  <div className="text-[11px] text-slate-400">ឈ្មោះគណនី KHQR / ABA</div>
                  <div className="font-bold text-white text-sm">
                    {payment?.aba_name || "SOVANN DANUN"}
                  </div>
                  {payment?.aba_number && payment.aba_number !== "000 000 000" && (
                    <div className="flex items-center justify-between mt-1.5">
                      <div>
                        <div className="text-[11px] text-slate-400">លេខគណនី ABA</div>
                        <div className="font-mono font-bold text-amber-300 text-sm">
                          {payment.aba_number}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={copyAbaNumber}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-white transition"
                      >
                        {copiedAba ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedAba ? "Copied" : "Copy"}</span>
                      </button>
                    </div>
                  )}
                </div>

                <a
                  href={telegramHref}
                  target="_blank"
                  rel="noreferrer"
                  className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 hover:brightness-110 text-white font-bold text-sm shadow-lg shadow-sky-500/25 transition"
                >
                  <Send className="w-4 h-4" />
                  <span>ផ្ញើវិក្កយបត្រតាម Telegram យកកូដ VIP</span>
                </a>

                <button
                  type="button"
                  onClick={() => setTab("activate")}
                  className="mt-3 text-xs text-amber-300 hover:underline font-medium"
                >
                  ទទួលបានកូដ VIP ហើយ? ចុចទីនេះដើម្បីបញ្ចូលកូដ →
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleActivate} className="p-6 sm:p-8 max-w-lg mx-auto">
              <div className="text-center mb-5">
                <div className="w-14 h-14 rounded-2xl bg-indigo-500/15 border border-indigo-400/30 flex items-center justify-center mx-auto mb-3 text-indigo-300">
                  <ShieldCheck className="w-7 h-7" />
                </div>
                <h2 className="text-xl font-bold text-white">បញ្ចូលកូដ VIP ដើម្បីចូលប្រើ</h2>
                <p className="text-xs text-slate-400 mt-1">
                  ឧទាហរណ៍៖ <code className="text-amber-300">KDUB-30D-20270130-A1B2-9F8E7D6C5B</code>
                </p>
              </div>

              <input
                type="text"
                value={keyInput}
                onChange={(e) => setKeyInput(e.target.value)}
                placeholder="Paste កូដ VIP នៅទីនេះ..."
                className="w-full px-4 py-3.5 rounded-xl bg-slate-950 border border-white/15 focus:border-amber-400 outline-none text-center font-mono text-base tracking-wider text-amber-200 uppercase"
                autoFocus
              />

              {error && (
                <div className="mt-3 p-3 rounded-xl bg-rose-500/15 border border-rose-400/30 text-rose-200 text-xs text-center">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="mt-4 w-full py-3.5 rounded-xl bg-gradient-to-r from-amber-400 via-amber-500 to-orange-500 text-slate-950 font-extrabold text-sm shadow-lg shadow-amber-500/25 hover:brightness-110 disabled:opacity-50 transition"
              >
                {loading ? "កំពុងផ្ទៀងផ្ទាត់..." : "ដោះសោចូលប្រើប្រាស់ (Unlock VIP)"}
              </button>
            </form>
          )}
        </div>

        {/* Footer with subtle Admin button */}
        <div className="mt-4 flex items-center justify-between text-xs text-slate-500 px-2">
          <span>© KhmerDub Studio VIP</span>
          <button
            type="button"
            onClick={onOpenAdmin}
            className="inline-flex items-center gap-1.5 text-slate-500 hover:text-amber-300 transition"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Admin Panel</span>
          </button>
        </div>
      </div>
    </div>
  );
}
