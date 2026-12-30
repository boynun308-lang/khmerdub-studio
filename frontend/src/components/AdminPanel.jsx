import React, { useState } from "react";
import {
  Ban,
  Check,
  Copy,
  KeyRound,
  Lock,
  Plus,
  Save,
  Upload,
  X,
} from "lucide-react";
import { api } from "../api";

const PRESETS = [
  { label: "7 ថ្ងៃ", plan: "7D", days: 7 },
  { label: "30 ថ្ងៃ (1 ខែ)", plan: "30D", days: 30 },
  { label: "90 ថ្ងៃ (3 ខែ)", plan: "90D", days: 90 },
  { label: "365 ថ្ងៃ (1 ឆ្នាំ)", plan: "365D", days: 365 },
  { label: "Lifetime", plan: "LIFE", days: 36500 },
];

export default function AdminPanel({ open, onClose }) {
  const [password, setPassword] = useState(
    () => sessionStorage.getItem("khmerdub_admin_pw") || ""
  );
  const [authed, setAuthed] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const [keys, setKeys] = useState([]);
  const [note, setNote] = useState("");
  const [selectedPreset, setSelectedPreset] = useState(PRESETS[1]);
  const [lastCreated, setLastCreated] = useState(null);
  const [copiedKey, setCopiedKey] = useState("");

  // Payment settings
  const [telegramUrl, setTelegramUrl] = useState("");
  const [abaName, setAbaName] = useState("");
  const [abaNumber, setAbaNumber] = useState("");
  const [hasQr, setHasQr] = useState(false);
  const [qrBust, setQrBust] = useState(Date.now());
  const [savedMsg, setSavedMsg] = useState("");

  if (!open) return null;

  const loadAdminData = async (pw) => {
    const data = await api.adminGetKeys(pw);
    setKeys(data.keys || []);
    if (data.payment) {
      setTelegramUrl(data.payment.telegram_url || "");
      setAbaName(data.payment.aba_name || "");
      setAbaNumber(data.payment.aba_number || "");
      setHasQr(Boolean(data.payment.has_qr));
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      await api.adminLogin(password);
      sessionStorage.setItem("khmerdub_admin_pw", password);
      await loadAdminData(password);
      setAuthed(true);
    } catch (err) {
      setError(err.message || "លេខសម្ងាត់ Admin មិនត្រឹមត្រូវ!");
    } finally {
      setLoading(false);
    }
  };

  const handleGenerate = async () => {
    setLoading(true);
    try {
      const rec = await api.adminGenerateKey(password, {
        plan: selectedPreset.plan,
        days: selectedPreset.days,
        note,
      });
      setLastCreated(rec);
      setNote("");
      await loadAdminData(password);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleRevoke = async (key) => {
    try {
      await api.adminRevokeKey(password, key);
      await loadAdminData(password);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSavePayment = async () => {
    setLoading(true);
    setSavedMsg("");
    try {
      await api.adminSavePayment(password, {
        telegram_url: telegramUrl,
        aba_name: abaName,
        aba_number: abaNumber,
      });
      setSavedMsg("បានរក្សាទុកព័ត៌មានទូទាត់រួចរាល់!");
      setTimeout(() => setSavedMsg(""), 3000);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleUploadQr = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    try {
      await api.adminUploadQr(password, file);
      setHasQr(true);
      setQrBust(Date.now());
      setSavedMsg("បាន Upload រូប ABA KHQR រួចរាល់!");
      setTimeout(() => setSavedMsg(""), 3000);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const copyText = (txt) => {
    navigator.clipboard?.writeText(txt);
    setCopiedKey(txt);
    setTimeout(() => setCopiedKey(""), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-slate-900 border border-white/15 rounded-3xl shadow-2xl p-6 text-slate-100">
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-300 flex items-center justify-center">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-lg">Admin Panel — គ្រប់គ្រងកូដ VIP</h2>
              <p className="text-xs text-slate-400">បង្កើតកូដលក់ឱ្យភ្ញៀវ & កំណត់ ABA KHQR</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-white/10 text-slate-400 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {!authed ? (
          <form onSubmit={handleLogin} className="space-y-4 max-w-sm mx-auto py-6">
            <div>
              <label className="block text-xs text-slate-400 mb-1.5">
                លេខសម្ងាត់ Admin (លំនាំដើម៖ <code className="text-amber-300">khmerdub2026</code>)
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="បញ្ចូលលេខសម្ងាត់ Admin..."
                className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-white/15 focus:border-amber-400 outline-none text-sm"
                autoFocus
              />
            </div>
            {error && <p className="text-xs text-rose-400">{error}</p>}
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm"
            >
              {loading ? "កំពុងចូល..." : "ចូលផ្ទាំង Admin"}
            </button>
          </form>
        ) : (
          <div className="space-y-6">
            {/* 1. Generate Key */}
            <div className="p-4 rounded-2xl bg-slate-950/70 border border-white/10 space-y-3">
              <h3 className="text-sm font-bold text-amber-300 flex items-center gap-2">
                <KeyRound className="w-4 h-4" />
                បង្កើតកូដ VIP ថ្មីឱ្យអតិថិជន
              </h3>
              <div className="flex flex-wrap gap-2">
                {PRESETS.map((p) => (
                  <button
                    key={p.plan}
                    type="button"
                    onClick={() => setSelectedPreset(p)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                      selectedPreset.plan === p.plan
                        ? "bg-amber-500 text-slate-950 border-amber-400"
                        : "bg-slate-900 text-slate-300 border-white/10 hover:border-white/25"
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="ឈ្មោះភ្ញៀវ ឬ Telegram (ឧ. @dara_kh)"
                  className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-900 border border-white/10 text-sm outline-none focus:border-amber-400"
                />
                <button
                  type="button"
                  onClick={handleGenerate}
                  disabled={loading}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-bold text-sm"
                >
                  <Plus className="w-4 h-4" />
                  <span>បង្កើតកូដ</span>
                </button>
              </div>

              {lastCreated && (
                <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] text-emerald-300">កូដ VIP ថ្មីរួចរាល់ — ផ្ញើឱ្យភ្ញៀវ៖</div>
                    <div className="font-mono font-bold text-white text-sm select-all">
                      {lastCreated.key}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyText(lastCreated.key)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-bold text-xs"
                  >
                    {copiedKey === lastCreated.key ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedKey === lastCreated.key ? "Copied!" : "Copy"}</span>
                  </button>
                </div>
              )}
            </div>

            {/* 2. Payment Settings */}
            <div className="p-4 rounded-2xl bg-slate-950/70 border border-white/10 space-y-3">
              <h3 className="text-sm font-bold text-sky-300">
                កំណត់ព័ត៌មានទូទាត់ ABA KHQR & Telegram
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Link Telegram របស់អ្នក</label>
                  <input
                    type="text"
                    value={telegramUrl}
                    onChange={(e) => setTelegramUrl(e.target.value)}
                    placeholder="https://t.me/your_username"
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">ឈ្មោះគណនី ABA</label>
                  <input
                    type="text"
                    value={abaName}
                    onChange={(e) => setAbaName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">លេខគណនី ABA</label>
                  <input
                    type="text"
                    value={abaNumber}
                    onChange={(e) => setAbaNumber(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Upload រូប ABA KHQR</label>
                  <label className="flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-slate-900 border border-dashed border-sky-400/50 text-xs text-sky-300 cursor-pointer hover:bg-sky-500/10">
                    <Upload className="w-4 h-4" />
                    <span>{hasQr ? "ប្តូររូប QR ថ្មី" : "ជ្រើសរូប ABA KHQR (.png/.jpg)"}</span>
                    <input type="file" accept="image/*" onChange={handleUploadQr} className="hidden" />
                  </label>
                </div>
              </div>
              {hasQr && (
                <div className="flex items-center gap-3 pt-1">
                  <img
                    src={api.paymentQrUrl(qrBust)}
                    alt="ABA QR Preview"
                    className="w-14 h-14 rounded-lg bg-white p-1 object-contain"
                  />
                  <span className="text-xs text-emerald-300">រូប ABA KHQR កំពុងបង្ហាញលើផ្ទាំងបង់ប្រាក់</span>
                </div>
              )}
              <div className="flex items-center justify-between pt-1">
                <span className="text-xs text-emerald-400">{savedMsg}</span>
                <button
                  type="button"
                  onClick={handleSavePayment}
                  disabled={loading}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>រក្សាទុកព័ត៌មាន</span>
                </button>
              </div>
            </div>

            {/* 3. Issued Keys History */}
            <div className="space-y-2">
              <h3 className="text-sm font-bold text-slate-300">
                បញ្ជីកូដ VIP ដែលបានបង្កើត ({keys.length})
              </h3>
              <div className="max-h-56 overflow-y-auto space-y-2 pr-1">
                {keys.length === 0 ? (
                  <p className="text-xs text-slate-500 text-center py-4">មិនទាន់មានកូដនៅឡើយទេ</p>
                ) : (
                  keys.map((item) => (
                    <div
                      key={item.key}
                      className={`p-3 rounded-xl border flex items-center justify-between gap-2 text-xs ${
                        item.revoked
                          ? "bg-rose-950/30 border-rose-500/20 opacity-60"
                          : "bg-slate-950/60 border-white/10"
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-mono font-bold text-amber-200 truncate">
                          {item.key}
                        </div>
                        <div className="text-slate-400 mt-0.5">
                          {item.note || "គ្មានកំណត់ចំណាំ"} • ផុតកំណត់៖ {item.expiry}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => copyText(item.key)}
                          className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white"
                          title="Copy key"
                        >
                          {copiedKey === item.key ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                        {!item.revoked && (
                          <button
                            type="button"
                            onClick={() => handleRevoke(item.key)}
                            className="p-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/40 text-rose-300"
                            title="បិទកូដ (Revoke)"
                          >
                            <Ban className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
