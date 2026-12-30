const API_BASE =
  import.meta.env.VITE_API_BASE ||
  (window.location.protocol === "capacitor:" || window.location.protocol === "file:"
    ? "https://khmerdub-studio.onrender.com"
    : "");

const LICENSE_STORAGE_KEY = "khmerdub_vip_key";

export function getLicenseKey() {
  return (localStorage.getItem(LICENSE_STORAGE_KEY) || "").trim();
}

export function setLicenseKey(key) {
  if (key && key.trim()) {
    localStorage.setItem(LICENSE_STORAGE_KEY, key.trim().toUpperCase());
  } else {
    localStorage.removeItem(LICENSE_STORAGE_KEY);
  }
}

function authHeaders(extra = {}) {
  const key = getLicenseKey();
  return key ? { ...extra, "X-License-Key": key } : { ...extra };
}

async function handleJson(res) {
  if (!res.ok) {
    let msg = `HTTP ${res.status}`;
    try {
      const data = await res.json();
      msg = data.detail || data.message || msg;
    } catch {
      msg = (await res.text()) || msg;
    }
    throw new Error(msg);
  }
  return res.json();
}

export const api = {
  async getHealth() {
    const res = await fetch(`${API_BASE}/api/health`);
    return handleJson(res);
  },

  async verifyLicense(key) {
    const res = await fetch(`${API_BASE}/api/auth/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key: (key || "").trim() }),
    });
    return handleJson(res);
  },

  async getPaymentInfo() {
    const res = await fetch(`${API_BASE}/api/payment-info`);
    return handleJson(res);
  },

  paymentQrUrl(cacheBust = "") {
    return `${API_BASE}/api/payment-qr${cacheBust ? `?t=${cacheBust}` : ""}`;
  },

  async adminLogin(password) {
    const res = await fetch(`${API_BASE}/api/admin/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
    return handleJson(res);
  },

  async adminGetKeys(password) {
    const res = await fetch(`${API_BASE}/api/admin/keys`, {
      headers: { "X-Admin-Password": password },
    });
    return handleJson(res);
  },

  async adminGenerateKey(password, { plan, days, note }) {
    const res = await fetch(`${API_BASE}/api/admin/keys/generate`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Admin-Password": password,
      },
      body: JSON.stringify({ plan, days, note }),
    });
    return handleJson(res);
  },

  async adminRevokeKey(password, key) {
    const res = await fetch(`${API_BASE}/api/admin/keys/revoke`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Admin-Password": password,
      },
      body: JSON.stringify({ key }),
    });
    return handleJson(res);
  },

  async adminSavePayment(password, payload) {
    const res = await fetch(`${API_BASE}/api/admin/payment-info`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Admin-Password": password,
      },
      body: JSON.stringify(payload),
    });
    return handleJson(res);
  },

  async adminUploadQr(password, file) {
    const form = new FormData();
    form.append("file", file);
    const res = await fetch(`${API_BASE}/api/admin/payment-qr`, {
      method: "POST",
      headers: { "X-Admin-Password": password },
      body: form,
    });
    return handleJson(res);
  },

  async getOptions() {
    const res = await fetch(`${API_BASE}/api/options`, {
      headers: authHeaders(),
    });
    return handleJson(res);
  },

  async listProjects() {
    const res = await fetch(`${API_BASE}/api/projects`, {
      headers: authHeaders(),
    });
    return handleJson(res);
  },

  async getProject(id) {
    const res = await fetch(`${API_BASE}/api/projects/${id}`, {
      headers: authHeaders(),
    });
    return handleJson(res);
  },

  async deleteProject(id) {
    const res = await fetch(`${API_BASE}/api/projects/${id}`, {
      method: "DELETE",
      headers: authHeaders(),
    });
    return handleJson(res);
  },

  async uploadVideo(file, onProgress) {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("POST", `${API_BASE}/api/projects/upload`);
      const key = getLicenseKey();
      if (key) xhr.setRequestHeader("X-License-Key", key);
      xhr.upload.onprogress = (evt) => {
        if (evt.lengthComputable && onProgress) {
          onProgress(Math.round((evt.loaded / evt.total) * 100));
        }
      };
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          try {
            resolve(JSON.parse(xhr.responseText));
          } catch (e) {
            reject(e);
          }
        } else {
          try {
            const err = JSON.parse(xhr.responseText);
            reject(new Error(err.detail || `Upload failed (${xhr.status})`));
          } catch {
            reject(new Error(`Upload failed (${xhr.status})`));
          }
        }
      };
      xhr.onerror = () => reject(new Error("Network error while uploading video"));
      const form = new FormData();
      form.append("file", file);
      xhr.send(form);
    });
  },

  async uploadLogo(projectId, file) {
    const form = new FormData();
    form.append("file", file);
    const res = await fetch(`${API_BASE}/api/projects/${projectId}/logo`, {
      method: "POST",
      headers: authHeaders(),
      body: form,
    });
    return handleJson(res);
  },

  async startProcess(projectId, config) {
    const res = await fetch(`${API_BASE}/api/projects/${projectId}/process`, {
      method: "POST",
      headers: authHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify(config),
    });
    return handleJson(res);
  },

  async updateCues(projectId, cues) {
    const res = await fetch(`${API_BASE}/api/projects/${projectId}/cues`, {
      method: "PUT",
      headers: authHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify({ cues }),
    });
    return handleJson(res);
  },

  async rerenderProject(projectId, payload) {
    const res = await fetch(`${API_BASE}/api/projects/${projectId}/render`, {
      method: "POST",
      headers: authHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify(payload),
    });
    return handleJson(res);
  },

  async retranslateCue(payload) {
    const res = await fetch(`${API_BASE}/api/retranslate-cue`, {
      method: "POST",
      headers: authHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify(payload),
    });
    return handleJson(res);
  },

  async previewTTS(payload) {
    const res = await fetch(`${API_BASE}/api/tts/preview`, {
      method: "POST",
      headers: authHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      let msg = `TTS preview failed (${res.status})`;
      try {
        const data = await res.json();
        msg = data.detail || msg;
      } catch {
        // ignore
      }
      throw new Error(msg);
    }
    const blob = await res.blob();
    return URL.createObjectURL(blob);
  },

  downloadUrl(projectId, asset) {
    const key = getLicenseKey();
    const q = key ? `?license_key=${encodeURIComponent(key)}` : "";
    return `${API_BASE}/api/projects/${projectId}/download/${asset}${q}`;
  },
};
