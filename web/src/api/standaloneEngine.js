/**
 * Standalone Client-Side Multi-Source Engine for Android APK (Capacitor Native HTTP).
 * When running inside the Capacitor Android app (CapacitorHttp enabled), `fetch` executes
 * natively on Android with zero CORS restrictions, allowing the APK to work completely
 * independently without requiring a separate laptop/cloud backend server.
 */

const STATE_KEY = 'lanren_standalone_sources_v1';

const DEFAULT_RSS = [
  {
    id: 'rss_gushifm',
    name: '故事FM（亲历者自述）',
    shortName: '故事FM',
    feedUrl: 'https://storyfm.cn/feed/episodes',
    category: '人文故事',
    badgeColor: '#8B5CF6',
    type: 'custom_rss',
    githubRef: 'Standard Podcast RSS 2.0',
    description: '标准 Podcast RSS 订阅源，收录千集真实亲历者声音故事',
  },
];

const BUILTIN_META = [
  {
    id: 'apple_cn',
    name: '苹果播客 / 中文有声书源',
    shortName: '播客听书',
    description: '手机直连 Apple iTunes Search API 与标准 RSS 音频流解析，覆盖大量中文有声小说、评书、相声与历史人文',
    githubRef: 'Apple iTunes Search API + Podcast RSS',
    badgeColor: '#FF5A26',
    type: 'builtin',
  },
  {
    id: 'archive',
    name: 'Internet Archive 公共有声库',
    shortName: 'Archive档案',
    description: '手机直连全球最大公益数字图书馆开放接口，收录大量公版评书、经典名著与世界有声书直链 MP3',
    githubRef: 'archive.org Advanced Search & Metadata API',
    badgeColor: '#2563EB',
    type: 'builtin',
  },
  {
    id: 'librivox',
    name: 'LibriVox 全球公版有声书',
    shortName: 'LibriVox',
    description: '手机直连开源志愿者有声书库，提供完整章节 MP3 直链，适合外语原版与世界名著听书',
    githubRef: 'librivox.org Open REST API',
    badgeColor: '#059669',
    type: 'builtin',
  },
];

const APPLE_CAT = {
  recommend: '有声小说',
  novel: '有声书 小说',
  pingshu: '评书 相声',
  suspense: '悬疑 推理 故事',
  history: '历史 讲坛',
  classic: '名著 文学 朗读',
  business: '商业 财经 读书',
  english: 'audiobook classic story',
};

const ARCHIVE_CAT = {
  recommend: '(pingshu OR 评书 OR 有声书 OR audiobook) AND mediatype:audio',
  novel: '(有声小说 OR 小说 OR audiobook fiction) AND mediatype:audio',
  pingshu: '(单田芳 OR 评书 OR 相声 OR 郭德纲) AND mediatype:audio',
  suspense: '(mystery OR detective OR 悬疑 OR 福尔摩斯) AND mediatype:audio',
  history: '(三国 OR 历史 OR 百家讲坛 OR history audiobook) AND mediatype:audio',
  classic: '(红楼梦 OR 西游记 OR classic audiobook OR librivox) AND mediatype:audio',
  business: '(philosophy OR economics OR 商业 OR 读书) AND mediatype:audio',
  english: 'collection:librivoxaudio AND mediatype:audio',
};

const ZH_TO_EN = {
  三国: 'Three Kingdoms',
  福尔摩斯: 'Sherlock Holmes',
  孙子兵法: 'Art of War',
  傲慢与偏见: 'Pride and Prejudice',
  莎士比亚: 'Shakespeare',
  简爱: 'Jane Eyre',
  爱丽丝: 'Alice',
  悬疑: 'Mystery',
};

const memCache = new Map();

function cacheGet(key) {
  const hit = memCache.get(key);
  if (!hit || Date.now() > hit.exp) return null;
  return hit.val;
}

function cacheSet(key, val, ttlMs = 10 * 60 * 1000) {
  if (memCache.size > 200) {
    const firstKey = memCache.keys().next().value;
    if (firstKey) memCache.delete(firstKey);
  }
  memCache.set(key, { val, exp: Date.now() + ttlMs });
}

function loadState() {
  try {
    const raw = JSON.parse(localStorage.getItem(STATE_KEY) || '{}');
    return {
      disabledIds: Array.isArray(raw.disabledIds) ? raw.disabledIds : [],
      customRss: Array.isArray(raw.customRss) ? raw.customRss : DEFAULT_RSS,
    };
  } catch {
    return { disabledIds: [], customRss: DEFAULT_RSS };
  }
}

function saveState(st) {
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(st));
  } catch {}
}

function stripHtml(str = '') {
  return String(str)
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseDur(val) {
  if (!val) return 0;
  if (typeof val === 'number') return Math.floor(val);
  const s = String(val).trim();
  if (/^\d+(\.\d+)?$/.test(s)) return Math.floor(Number(s));
  const parts = s.split(':').map(Number);
  if (parts.some(Number.isNaN)) return 0;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return parts[0] || 0;
}

function fmtCount(n) {
  const num = Number(n);
  if (!num || Number.isNaN(num)) return '';
  if (num >= 100000000) return `${(num / 100000000).toFixed(1)}亿`;
  if (num >= 10000) return `${(num / 10000).toFixed(1)}万`;
  return String(num);
}

async function fetchJsonTimed(url, timeoutMs = 9000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function fetchTextTimed(url, timeoutMs = 11000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

function parseRssXml(xmlText, feedUrl) {
  const doc = new DOMParser().parseFromString(xmlText, 'text/xml');
  const channel = doc.querySelector('channel') || doc.querySelector('feed');
  if (!channel) throw new Error('无效的 RSS XML');

  const getTag = (parent, names) => {
    for (const name of names) {
      const el = parent.getElementsByTagName(name)[0];
      if (el?.textContent) return stripHtml(el.textContent);
    }
    return '';
  };

  const title = getTag(channel, ['title']) || '未命名专辑';
  const description = getTag(channel, ['itunes:summary', 'description', 'subtitle']);
  const author = getTag(channel, ['itunes:author', 'author']) || '播客主播';
  const itunesImg = channel.getElementsByTagName('itunes:image')[0]?.getAttribute('href');
  const imgUrl = channel.querySelector('image > url')?.textContent?.trim();
  const cover = itunesImg || imgUrl || '';

  const itemNodes = Array.from(channel.getElementsByTagName('item'));
  const episodes = [];

  for (let i = 0; i < itemNodes.length; i++) {
    const item = itemNodes[i];
    const enc = item.getElementsByTagName('enclosure')[0];
    let audioUrl = enc?.getAttribute('url') || '';
    if (!audioUrl) {
      const media = item.getElementsByTagName('media:content')[0];
      audioUrl = media?.getAttribute('url') || '';
    }
    if (!audioUrl) continue;

    episodes.push({
      id: getTag(item, ['guid']) || `ep-${i + 1}`,
      index: episodes.length + 1,
      title: getTag(item, ['title']) || `第 ${episodes.length + 1} 集`,
      audioUrl,
      duration: parseDur(getTag(item, ['itunes:duration'])),
      pubDate: getTag(item, ['pubDate', 'published']),
      description: getTag(item, ['itunes:summary', 'description']).slice(0, 220),
    });
  }

  return { title, description, author, cover, feedUrl, episodes };
}

async function searchApple(query, limit = 12, countryOpt) {
  const country = countryOpt || (/^[a-zA-Z0-9\s]+$/.test(query) ? 'us' : 'cn');
  const ck = `ap:${country}:${query}:${limit}`;
  const cached = cacheGet(ck);
  if (cached) return cached;

  const url = `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&media=podcast&country=${country}&limit=${limit}`;
  const data = await fetchJsonTimed(url, 8000);
  const items = (data.results || [])
    .filter((i) => i.feedUrl)
    .map((i) => ({
      id: `apple_cn::${i.collectionId || i.trackId}`,
      rawId: String(i.collectionId || i.trackId),
      sourceId: 'apple_cn',
      sourceName: '播客听书',
      sourceBadgeColor: '#FF5A26',
      title: i.collectionName || i.trackName,
      author: i.artistName || '中文播客',
      narrator: i.artistName || '原声演播',
      cover: i.artworkUrl600 || i.artworkUrl100 || '',
      description: `${i.primaryGenreName || '有声书'} · 共 ${i.trackCount || '?'} 集 · 手机直连 RSS 音源`,
      category: i.primaryGenreName || '有声书',
      tags: (i.genres || []).filter((g) => g !== '播客' && g !== 'Podcasts').slice(0, 3),
      episodeCount: i.trackCount || 0,
      playCountText: i.trackCount ? `${i.trackCount}集` : '连载中',
      feedUrl: i.feedUrl,
    }));
  cacheSet(ck, items);
  return items;
}

async function searchArchive(query, limit = 10) {
  const q = query.includes('mediatype:')
    ? query
    : `(${query.replace(/["()]/g, ' ')}) AND mediatype:audio`;
  const ck = `ia:${q}:${limit}`;
  const cached = cacheGet(ck);
  if (cached) return cached;

  const url = `https://archive.org/advancedsearch.php?q=${encodeURIComponent(q)}&fl[]=identifier&fl[]=title&fl[]=creator&fl[]=description&fl[]=downloads&sort[]=downloads+desc&rows=${limit}&page=1&output=json`;
  const data = await fetchJsonTimed(url, 9500);
  const docs = data?.response?.docs || [];
  const items = docs
    .filter((d) => d.identifier && d.title)
    .map((d) => {
      const creator = Array.isArray(d.creator) ? d.creator.join(', ') : d.creator || '公版档案馆';
      return {
        id: `archive::${encodeURIComponent(d.identifier)}`,
        rawId: d.identifier,
        sourceId: 'archive',
        sourceName: 'Archive档案',
        sourceBadgeColor: '#2563EB',
        title: Array.isArray(d.title) ? d.title[0] : d.title,
        author: creator,
        narrator: creator,
        cover: `https://archive.org/services/img/${encodeURIComponent(d.identifier)}`,
        description: stripHtml(Array.isArray(d.description) ? d.description[0] : d.description || 'Internet Archive 公益有声库'),
        category: '公版有声',
        tags: ['Archive公版'],
        episodeCount: 0,
        playCountText: fmtCount(d.downloads) ? `${fmtCount(d.downloads)}次` : '公益公版',
      };
    });
  cacheSet(ck, items);
  return items;
}

async function searchLibriVox(query, limit = 8, isCategory = false) {
  const ck = `lv:${isCategory}:${query}:${limit}`;
  const cached = cacheGet(ck);
  if (cached) return cached;

  let url = '';
  if (isCategory) {
    const genreMap = {
      suspense: 'Detective Fiction',
      history: 'History',
      classic: 'General Fiction',
      novel: 'Action & Adventure Fiction',
      english: 'Short Stories',
    };
    const g = genreMap[query];
    url = g
      ? `https://librivox.org/api/feed/audiobooks/?genre=${encodeURIComponent(g)}&format=json&limit=${limit}`
      : `https://librivox.org/api/feed/audiobooks/?format=json&limit=${limit}`;
  } else {
    const trimmed = query.trim();
    const isAscii = /^[\x00-\x7F]+$/.test(trimmed);
    let eff = trimmed;
    if (!isAscii) {
      const m = Object.entries(ZH_TO_EN).find(([k]) => trimmed.includes(k));
      if (!m) return [];
      eff = m[1];
    }
    url = `https://librivox.org/api/feed/audiobooks/?title=^${encodeURIComponent(eff)}&format=json&limit=${limit}`;
  }

  let books = [];
  try {
    const data = await fetchJsonTimed(url, 8500);
    books = data?.books || [];
  } catch {
    books = [];
  }

  const items = books.map((b) => {
    const author = (b.authors || [])
      .map((a) => `${a.first_name || ''} ${a.last_name || ''}`.trim())
      .filter(Boolean)
      .join(', ') || 'Public Domain';
    const coverId = b.url_iarchive ? b.url_iarchive.split('/').filter(Boolean).pop() : '';
    return {
      id: `librivox::${b.id}`,
      rawId: String(b.id),
      sourceId: 'librivox',
      sourceName: 'LibriVox',
      sourceBadgeColor: '#059669',
      title: stripHtml(b.title || ''),
      author,
      narrator: 'LibriVox Volunteers',
      cover: coverId ? `https://archive.org/services/img/${encodeURIComponent(coverId)}` : '',
      description: stripHtml(b.description || ''),
      category: b.language || '外语名著',
      tags: [b.language || 'English'],
      episodeCount: Number(b.num_sections || 0),
      playCountText: b.totaltime || `${b.num_sections || 0}章`,
      feedUrl: b.url_rss || '',
    };
  });
  cacheSet(ck, items);
  return items;
}

async function loadCustomRss(cfg, query = '') {
  const ck = `rss:${cfg.feedUrl}`;
  let feed = cacheGet(ck);
  if (!feed) {
    const xml = await fetchTextTimed(cfg.feedUrl, 11000);
    feed = parseRssXml(xml, cfg.feedUrl);
    cacheSet(ck, feed, 15 * 60 * 1000);
  }
  const q = query.trim().toLowerCase();
  if (
    q &&
    !feed.title.toLowerCase().includes(q) &&
    !feed.author.toLowerCase().includes(q) &&
    !feed.episodes.some((e) => e.title.toLowerCase().includes(q))
  ) {
    return [];
  }
  return [
    {
      id: `${cfg.id}::channel`,
      rawId: 'channel',
      sourceId: cfg.id,
      sourceName: cfg.shortName || cfg.name.slice(0, 6),
      sourceBadgeColor: cfg.badgeColor || '#7C3AED',
      title: feed.title,
      author: feed.author,
      narrator: feed.author,
      cover: feed.cover,
      description: feed.description,
      category: cfg.category || '播客RSS',
      tags: ['RSS订阅'],
      episodeCount: feed.episodes.length,
      playCountText: `${feed.episodes.length}集`,
      feedUrl: cfg.feedUrl,
    },
  ];
}

function getAllSourceMetas() {
  const st = loadState();
  const list = [
    ...BUILTIN_META,
    ...st.customRss.map((r) => ({
      ...r,
      type: 'custom_rss',
      description: r.description || `自定义 RSS 订阅源：${r.feedUrl}`,
      githubRef: 'Standard Podcast RSS 2.0',
    })),
  ];
  return list.map((s) => ({ ...s, enabled: !st.disabledIds.includes(s.id) }));
}

async function runMultiSource(fnBySource, sourceFilter = '') {
  const filterIds = sourceFilter ? sourceFilter.split(',').filter(Boolean) : [];
  const enabled = getAllSourceMetas().filter(
    (s) => s.enabled && (filterIds.length === 0 || filterIds.includes(s.id))
  );

  const settled = await Promise.all(
    enabled.map(async (src) => {
      const start = Date.now();
      try {
        const items = await fnBySource(src);
        return {
          sourceId: src.id,
          sourceName: src.shortName,
          badgeColor: src.badgeColor,
          status: 'ok',
          latencyMs: Date.now() - start,
          count: items.length,
          items,
        };
      } catch (err) {
        return {
          sourceId: src.id,
          sourceName: src.shortName,
          badgeColor: src.badgeColor,
          status: 'error',
          latencyMs: Date.now() - start,
          count: 0,
          error: err?.message || '连接超时',
          items: [],
        };
      }
    })
  );

  const combined = [];
  const maxLen = Math.max(0, ...settled.map((s) => s.items.length));
  for (let i = 0; i < maxLen; i++) {
    for (const s of settled) {
      if (s.items[i]) combined.push(s.items[i]);
    }
  }
  return {
    total: combined.length,
    sourceStats: settled.map(({ items, ...rest }) => rest),
    items: combined,
  };
}

export const standaloneEngine = {
  async getHome(tab = 'recommend') {
    const fetchTab = (key, lim = 8) =>
      runMultiSource(async (src) => {
        if (src.id === 'apple_cn') {
          return searchApple(APPLE_CAT[key] || key, lim, key === 'english' ? 'us' : 'cn');
        }
        if (src.id === 'archive') {
          return searchArchive(ARCHIVE_CAT[key] || ARCHIVE_CAT.recommend, lim);
        }
        if (src.id === 'librivox') {
          return searchLibriVox(key, lim, true);
        }
        if (src.type === 'custom_rss') {
          return loadCustomRss(src, '');
        }
        return [];
      });

    const [main, pingshu, suspense] = await Promise.all([
      fetchTab(tab, 8),
      tab === 'recommend' ? fetchTab('pingshu', 6) : Promise.resolve(null),
      tab === 'recommend' ? fetchTab('suspense', 6) : Promise.resolve(null),
    ]);

    const items = main.items || [];
    const banners = items.slice(0, 4).map((b, i) => ({
      id: b.id,
      title: b.title,
      subtitle: `${b.sourceName} · ${b.author}`,
      cover: b.cover,
      badge: ['多源热播', '主编力荐', '经典必听', '口碑高分'][i % 4],
      book: b,
    }));

    return {
      tab,
      banners,
      recommended: items.slice(0, 12),
      hotRank: items.slice(0, 8),
      pingshu: pingshu?.items?.slice(0, 8) || [],
      suspense: suspense?.items?.slice(0, 8) || [],
      sourceStats: main.sourceStats,
    };
  },

  async getCategory(key, source = '') {
    return runMultiSource(async (src) => {
      if (src.id === 'apple_cn') {
        return searchApple(APPLE_CAT[key] || key, 10, key === 'english' ? 'us' : 'cn');
      }
      if (src.id === 'archive') {
        return searchArchive(ARCHIVE_CAT[key] || ARCHIVE_CAT.recommend, 10);
      }
      if (src.id === 'librivox') {
        return searchLibriVox(key, 10, true);
      }
      if (src.type === 'custom_rss') {
        return loadCustomRss(src, '');
      }
      return [];
    }, source);
  },

  async search(q, source = '') {
    if (!q.trim()) return { query: '', total: 0, sourceStats: [], items: [] };
    const res = await runMultiSource(async (src) => {
      if (src.id === 'apple_cn') return searchApple(q, 12);
      if (src.id === 'archive') return searchArchive(q, 10);
      if (src.id === 'librivox') return searchLibriVox(q, 8, false);
      if (src.type === 'custom_rss') return loadCustomRss(src, q);
      return [];
    }, source);
    return { query: q, ...res };
  },

  async getAlbumDetail(book) {
    const ck = `detail:${book.id}`;
    const cached = cacheGet(ck);
    if (cached) return cached;

    if (book.sourceId === 'apple_cn' || book.sourceId === 'librivox' || book.sourceId.startsWith('rss_')) {
      let feedUrl = book.feedUrl;
      if (!feedUrl && book.sourceId === 'apple_cn') {
        const lookup = await fetchJsonTimed(`https://itunes.apple.com/lookup?id=${encodeURIComponent(book.rawId)}&entity=podcast`, 8000);
        feedUrl = lookup?.results?.[0]?.feedUrl;
      }
      if (!feedUrl && book.sourceId === 'librivox') {
        const lv = await fetchJsonTimed(`https://librivox.org/api/feed/audiobooks/?id=${encodeURIComponent(book.rawId)}&format=json`, 8000);
        feedUrl = lv?.books?.[0]?.url_rss;
      }
      if (!feedUrl) throw new Error('未找到该专辑的 RSS 音频源地址');
      const xml = await fetchTextTimed(feedUrl, 12000);
      const feed = parseRssXml(xml, feedUrl);
      const detail = {
        ...book,
        description: feed.description || book.description,
        cover: book.cover || feed.cover,
        episodeCount: feed.episodes.length,
        episodes: feed.episodes,
      };
      cacheSet(ck, detail, 15 * 60 * 1000);
      return detail;
    }

    if (book.sourceId === 'archive') {
      const data = await fetchJsonTimed(`https://archive.org/metadata/${encodeURIComponent(book.rawId)}`, 11000);
      const files = data?.files || [];
      const audioFiles = files.filter(
        (f) => /\.(mp3|m4a|ogg)$/i.test(f.name || '') && !f.name.includes('_64kb.mp3')
      );
      const picked = audioFiles.length > 0 ? audioFiles : files.filter((f) => /\.(mp3|m4a|ogg)$/i.test(f.name || ''));
      picked.sort((a, b) => (a.name || '').localeCompare(b.name || '', undefined, { numeric: true }));
      const episodes = picked.slice(0, 200).map((f, idx) => ({
        id: f.md5 || f.name || `ia-${idx + 1}`,
        index: idx + 1,
        title: stripHtml(f.title || f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ')),
        audioUrl: `https://archive.org/download/${encodeURIComponent(book.rawId)}/${encodeURIComponent(f.name).replace(/%2F/g, '/')}`,
        duration: parseDur(f.length),
      }));
      const detail = { ...book, episodeCount: episodes.length, episodes };
      cacheSet(ck, detail, 15 * 60 * 1000);
      return detail;
    }

    throw new Error('当前单机直连模式暂不支持此源，可在「我的」配置远程聚合后端地址');
  },

  async getAlternatives(title, excludeSource = '') {
    const clean = title.replace(/[（(【\[《》\]】)）].*$/, '').trim() || title;
    const res = await this.search(clean.slice(0, 18));
    return {
      query: clean,
      items: res.items.filter((i) => i.sourceId !== excludeSource).slice(0, 12),
    };
  },

  async listSources() {
    return { sources: getAllSourceMetas() };
  },

  async checkSourcesHealth() {
    const metas = getAllSourceMetas();
    const sources = await Promise.all(
      metas.map(async (src) => {
        const start = Date.now();
        try {
          let items = [];
          if (src.id === 'apple_cn') items = await searchApple('有声小说', 2);
          else if (src.id === 'archive') items = await searchArchive('audiobook', 2);
          else if (src.id === 'librivox') items = await searchLibriVox('classic', 2, true);
          else if (src.type === 'custom_rss') items = await loadCustomRss(src, '');
          return {
            ...src,
            health: {
              ok: items.length > 0,
              latencyMs: Date.now() - start,
              sampleCount: items.length,
              message: items.length > 0 ? '手机直连正常' : '已连接',
            },
          };
        } catch (err) {
          return {
            ...src,
            health: {
              ok: false,
              latencyMs: Date.now() - start,
              sampleCount: 0,
              message: err?.message || '连接超时',
            },
          };
        }
      })
    );
    return { sources };
  },

  async toggleSource(id, enabled) {
    const st = loadState();
    const set = new Set(st.disabledIds);
    if (enabled) set.delete(id);
    else set.add(id);
    st.disabledIds = Array.from(set);
    saveState(st);
    const found = getAllSourceMetas().find((s) => s.id === id);
    return { source: found };
  },

  async addCustomRss({ name, feedUrl, category = '自定义RSS' }) {
    if (!feedUrl || !/^https?:\/\//i.test(feedUrl.trim())) {
      throw new Error('请输入有效的 http(s) RSS 订阅地址');
    }
    const st = loadState();
    const cfg = {
      id: `rss_${Date.now().toString(36)}`,
      name: (name || '自定义 RSS').trim(),
      shortName: (name || 'RSS').trim().slice(0, 6),
      feedUrl: feedUrl.trim(),
      category,
      badgeColor: '#7C3AED',
    };
    st.customRss.push(cfg);
    saveState(st);
    return { source: { ...cfg, type: 'custom_rss', enabled: true } };
  },

  async importFromUrl(url) {
    const added = await this.addCustomRss({ name: '网络订阅 RSS', feedUrl: url });
    return { kind: 'rss', added: [added.source] };
  },

  async importLegadoJson() {
    throw new Error('Legado HTML 规则解析需连接 Node.js 后端，请在「我的 → 连接模式」中填入你的后端服务器地址');
  },

  async deleteSource(id) {
    const st = loadState();
    st.customRss = st.customRss.filter((r) => r.id !== id);
    st.disabledIds = st.disabledIds.filter((d) => d !== id);
    saveState(st);
    return { ok: true, id };
  },
};
