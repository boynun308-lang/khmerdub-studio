const API_BASE =
  import.meta.env.VITE_API_BASE ||
  (window.location.protocol === "capacitor:" || window.location.protocol === "file:"
    ? "https://khmerdub-studio.onrender.com"
    : "");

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

  async getOptions() {
    const res = await fetch(`${API_BASE}/api/options`);
    return handleJson(res);
  },

  async listProjects() {
    const res = await fetch(`${API_BASE}/api/projects`);
    return handleJson(res);
  },

  async getProject(id) {
    const res = await fetch(`${API_BASE}/api/projects/${id}`);
    return handleJson(res);
  },

  async deleteProject(id) {
    const res = await fetch(`${API_BASE}/api/projects/${id}`, { method: "DELETE" });
    return handleJson(res);
  },

  async uploadVideo(file, onProgress) {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("POST", `${API_BASE}/api/projects/upload`);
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

  async startProcess(projectId, config) {
    const res = await fetch(`${API_BASE}/api/projects/${projectId}/process`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(config),
    });
    return handleJson(res);
  },

  async updateCues(projectId, cues) {
    const res = await fetch(`${API_BASE}/api/projects/${projectId}/cues`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cues }),
    });
    return handleJson(res);
  },

  async rerenderProject(projectId, payload) {
    const res = await fetch(`${API_BASE}/api/projects/${projectId}/render`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return handleJson(res);
  },

  async retranslateCue(payload) {
    const res = await fetch(`${API_BASE}/api/retranslate-cue`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return handleJson(res);
  },

  async previewTTS(payload) {
    const res = await fetch(`${API_BASE}/api/tts/preview`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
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
    return `${API_BASE}/api/projects/${projectId}/download/${asset}`;
  },
};
