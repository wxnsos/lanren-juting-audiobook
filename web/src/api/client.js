import { standaloneEngine } from './standaloneEngine.js';

const BACKEND_URL_KEY = 'lanren_backend_url_v1';

export function isNativeApp() {
  return Boolean(
    typeof window !== 'undefined' &&
      window.Capacitor &&
      typeof window.Capacitor.isNativePlatform === 'function' &&
      window.Capacitor.isNativePlatform()
  );
}

export function getBackendUrl() {
  try {
    return (localStorage.getItem(BACKEND_URL_KEY) || '').trim().replace(/\/+$/, '');
  } catch {
    return '';
  }
}

export function setBackendUrl(url) {
  try {
    const cleaned = (url || '').trim().replace(/\/+$/, '');
    if (cleaned) localStorage.setItem(BACKEND_URL_KEY, cleaned);
    else localStorage.removeItem(BACKEND_URL_KEY);
  } catch {}
}

export function shouldUseStandalone() {
  // On native Android APK without a custom backend server configured, run standalone direct mode!
  return isNativeApp() && !getBackendUrl();
}

function getApiBase() {
  const custom = getBackendUrl();
  if (custom) return `${custom}/api`;
  return '/api';
}

async function request(path, options = {}) {
  const res = await fetch(`${getApiBase()}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `请求失败 (${res.status})`);
  }
  return data;
}

export const api = {
  getHome(tab = 'recommend') {
    if (shouldUseStandalone()) return standaloneEngine.getHome(tab);
    return request(`/home?tab=${encodeURIComponent(tab)}`);
  },
  getCategory(key, source = '') {
    if (shouldUseStandalone()) return standaloneEngine.getCategory(key, source);
    const qs = source ? `?source=${encodeURIComponent(source)}` : '';
    return request(`/category/${encodeURIComponent(key)}${qs}`);
  },
  search(q, source = '') {
    if (shouldUseStandalone()) return standaloneEngine.search(q, source);
    const params = new URLSearchParams({ q });
    if (source) params.set('source', source);
    return request(`/search?${params.toString()}`);
  },
  getAlbumDetail(book) {
    if (shouldUseStandalone()) return standaloneEngine.getAlbumDetail(book);
    return request('/album/detail', {
      method: 'POST',
      body: JSON.stringify({
        sourceId: book.sourceId,
        rawId: book.rawId,
        meta: {
          title: book.title,
          author: book.author,
          narrator: book.narrator,
          cover: book.cover,
          description: book.description,
          category: book.category,
          tags: book.tags,
          feedUrl: book.feedUrl,
          playCountText: book.playCountText,
        },
      }),
    });
  },
  getAlternatives(title, excludeSource = '') {
    if (shouldUseStandalone()) return standaloneEngine.getAlternatives(title, excludeSource);
    const params = new URLSearchParams({ title, excludeSource });
    return request(`/album/alternatives?${params.toString()}`);
  },
  listSources() {
    if (shouldUseStandalone()) return standaloneEngine.listSources();
    return request('/sources');
  },
  checkSourcesHealth() {
    if (shouldUseStandalone()) return standaloneEngine.checkSourcesHealth();
    return request('/sources/health');
  },
  toggleSource(id, enabled) {
    if (shouldUseStandalone()) return standaloneEngine.toggleSource(id, enabled);
    return request(`/sources/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ enabled }),
    });
  },
  addCustomRss({ name, feedUrl, category }) {
    if (shouldUseStandalone()) return standaloneEngine.addCustomRss({ name, feedUrl, category });
    return request('/sources/rss', {
      method: 'POST',
      body: JSON.stringify({ name, feedUrl, category }),
    });
  },
  importLegadoJson(jsonText) {
    if (shouldUseStandalone()) return standaloneEngine.importLegadoJson(jsonText);
    return request('/sources/legado', {
      method: 'POST',
      body: JSON.stringify({ json: jsonText }),
    });
  },
  importFromUrl(url) {
    if (shouldUseStandalone()) return standaloneEngine.importFromUrl(url);
    return request('/sources/import-url', {
      method: 'POST',
      body: JSON.stringify({ url }),
    });
  },
  deleteSource(id) {
    if (shouldUseStandalone()) return standaloneEngine.deleteSource(id);
    return request(`/sources/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },
};

export function formatTime(seconds) {
  const s = Math.max(0, Math.floor(Number(seconds) || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n) => String(n).padStart(2, '0');
  if (h > 0) return `${h}:${pad(m)}:${pad(sec)}`;
  return `${pad(m)}:${pad(sec)}`;
}
