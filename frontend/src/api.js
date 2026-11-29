const TOKEN_KEY = "adviser_token";

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

async function request(path, options = {}) {
  const headers = { "Content-Type": "application/json" };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(path, { headers, ...options });
  if (res.status === 401 && !path.startsWith("/api/auth/")) {
    setToken(null);
    window.dispatchEvent(new Event("auth-expired"));
  }
  if (!res.ok) {
    let detail = res.statusText;
    try {
      const body = await res.json();
      detail = body.detail || detail;
    } catch {
      /* non-JSON error body */
    }
    throw new Error(detail);
  }
  return res.json();
}

export const api = {
  login: (username, password) =>
    request("/api/auth/login", { method: "POST", body: JSON.stringify({ username, password }) }),
  watchlist: (market = "IN") => request(`/api/watchlist?market=${market}`),
  allocation: () => request("/api/allocation"),
  addShare: (symbol, name) =>
    request("/api/watchlist", { method: "POST", body: JSON.stringify({ symbol, name }) }),
  removeShare: (symbol) => request(`/api/watchlist/${symbol}`, { method: "DELETE" }),
  search: (q, market = "IN") => request(`/api/search?q=${encodeURIComponent(q)}&market=${market}`),
  history: (symbol, period) => request(`/api/stocks/${symbol}/history?period=${period}`),
  summary: (symbol) => request(`/api/stocks/${symbol}/summary`),
  holders: (symbol, refresh = false) =>
    request(`/api/stocks/${symbol}/holders${refresh ? "?refresh=true" : ""}`),
  fundamentals: (symbol) => request(`/api/stocks/${symbol}/fundamentals`),
  fundamentalsGuide: () => request("/api/stocks/fundamentals/guide"),
  analysis: (symbol, refresh = false) =>
    request(`/api/stocks/${symbol}/analysis${refresh ? "?refresh=true" : ""}`),
  picks: (refresh = false, market = "IN") =>
    request(`/api/picks?market=${market}${refresh ? "&refresh=true" : ""}`),
  smallcaps: (refresh = false) => request(`/api/smallcaps${refresh ? "?refresh=true" : ""}`),
  chat: (message, history) =>
    request("/api/chat", { method: "POST", body: JSON.stringify({ message, history }) }),
  metrics: () => request("/api/metrics"),
  listDocuments: () => request("/api/documents"),
  deleteDocument: (name) =>
    request(`/api/documents/${encodeURIComponent(name)}`, { method: "DELETE" }),
  uploadDocument: async (file) => {
    const fd = new FormData();
    fd.append("file", file);
    const headers = {};
    const token = getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch("/api/documents", { method: "POST", headers, body: fd });
    if (!res.ok) {
      let detail = res.statusText;
      try {
        detail = (await res.json()).detail || detail;
      } catch {
        /* non-JSON error body */
      }
      throw new Error(detail);
    }
    return res.json();
  },
};
