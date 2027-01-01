const DEFAULT_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';

export async function fetchWithTimeout(url, options = {}, timeoutMs = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const headers = {
      'User-Agent': DEFAULT_UA,
      Accept: '*/*',
      ...(options.headers || {}),
    };
    const res = await fetch(url, {
      ...options,
      headers,
      signal: controller.signal,
      redirect: 'follow',
    });
    return res;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchJson(url, options = {}, timeoutMs = 8000) {
  const res = await fetchWithTimeout(
    url,
    {
      ...options,
      headers: {
        Accept: 'application/json, text/plain, */*',
        ...(options.headers || {}),
      },
    },
    timeoutMs
  );
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} for ${url}`);
  }
  return res.json();
}

export async function fetchText(url, options = {}, timeoutMs = 9000) {
  const res = await fetchWithTimeout(url, options, timeoutMs);
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} for ${url}`);
  }
  return res.text();
}

export function stripHtml(str = '') {
  return String(str)
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

export function parseDurationToSeconds(val) {
  if (val === undefined || val === null || val === '') return 0;
  if (typeof val === 'number' && !Number.isNaN(val)) return Math.max(0, Math.floor(val));
  const str = String(val).trim();
  if (/^\d+(\.\d+)?$/.test(str)) return Math.floor(Number(str));
  const parts = str.split(':').map((p) => Number(p));
  if (parts.some((n) => Number.isNaN(n))) return 0;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return parts[0] || 0;
}

export function formatPlayCount(num) {
  const n = Number(num);
  if (!n || Number.isNaN(n)) return '';
  if (n >= 100000000) return `${(n / 100000000).toFixed(1)}亿`;
  if (n >= 10000) return `${(n / 10000).toFixed(1)}万`;
  return `${n}`;
}
