import { BaseSourceAdapter } from './base.js';
import { apiCache } from '../utils/cache.js';
import { fetchJson, stripHtml } from '../utils/http.js';
import { parseRssFeed } from '../utils/rssParser.js';

export class LibriVoxSource extends BaseSourceAdapter {
  constructor() {
    super({
      id: 'librivox',
      name: 'LibriVox 全球公版有声书',
      shortName: 'LibriVox',
      description: '全球知名开源志愿者有声书库（Public Domain），提供完整章节 MP3 直链，适合外语原版与世界名著听书',
      githubRef: 'librivox.org Open REST API',
      badgeColor: '#059669',
      language: 'en',
      type: 'builtin',
    });
  }

  normalizeLvBook(b) {
    const authorName = (b.authors || [])
      .map((a) => `${a.first_name || ''} ${a.last_name || ''}`.trim())
      .filter(Boolean)
      .join(', ') || 'Public Domain';
    const coverId = b.url_iarchive ? b.url_iarchive.split('/').filter(Boolean).pop() : '';
    const cover = coverId
      ? `https://archive.org/services/img/${encodeURIComponent(coverId)}`
      : '';
    return this.normalizeBook({
      rawId: String(b.id),
      title: stripHtml(b.title || ''),
      author: authorName,
      narrator: 'LibriVox Volunteers',
      cover,
      description: stripHtml(b.description || ''),
      category: b.language || '外语名著',
      tags: [b.language || 'English', b.totaltime || '完整版'].filter(Boolean),
      episodeCount: Number(b.num_sections || 0),
      playCountText: b.totaltime || `${b.num_sections || 0}章`,
      feedUrl: b.url_rss || '',
      extra: {
        url_rss: b.url_rss,
        url_iarchive: b.url_iarchive,
      },
    });
  }

  async search(query, options = {}) {
    const limit = Math.min(options.limit || 10, 20);
    const cacheKey = `lv:search:${query}:${limit}`;
    const cached = apiCache.get(cacheKey);
    if (cached) return cached;

    // LibriVox is mostly English/Latin public-domain works. Map well-known Chinese classics cleanly;
    // otherwise return [] for Chinese queries so search results remain strictly relevant.
    const zhToEnMap = {
      三国: 'Three Kingdoms',
      福尔摩斯: 'Sherlock Holmes',
      孙子兵法: 'Art of War',
      傲慢与偏见: 'Pride and Prejudice',
      莎士比亚: 'Shakespeare',
      基督山: 'Monte Cristo',
      简爱: 'Jane Eyre',
      爱丽丝: 'Alice',
      科幻: 'Time Machine',
      侦探: 'Detective',
      悬疑: 'Mystery',
    };
    const trimmed = query.trim();
    const isAscii = /^[\x00-\x7F]+$/.test(trimmed);
    let effectiveQuery = trimmed;
    if (!isAscii) {
      const matched = Object.entries(zhToEnMap).find(([k]) => trimmed.includes(k));
      if (!matched) {
        apiCache.set(cacheKey, [], 5 * 60 * 1000);
        return [];
      }
      effectiveQuery = matched[1];
    }

    const url = `https://librivox.org/api/feed/audiobooks/?title=^${encodeURIComponent(effectiveQuery)}&format=json&limit=${limit}`;

    let books = [];
    try {
      const data = await fetchJson(url, {}, 8500);
      books = data?.books || [];
    } catch {
      books = [];
    }

    // Fallback to author search if title prefix search found nothing
    if (books.length === 0) {
      const broadUrl = `https://librivox.org/api/feed/audiobooks/?author=${encodeURIComponent(effectiveQuery)}&format=json&limit=${limit}`;
      try {
        const broad = await fetchJson(broadUrl, {}, 6000);
        books = broad?.books || [];
      } catch {
        books = [];
      }
    }

    const results = books.map((b) => this.normalizeLvBook(b));
    apiCache.set(cacheKey, results, 15 * 60 * 1000);
    return results;
  }

  async checkHealth() {
    const start = Date.now();
    try {
      const items = await this.getCategory('classic', { limit: 2 });
      return {
        ok: items.length > 0,
        latencyMs: Date.now() - start,
        sampleCount: items.length,
        message: items.length > 0 ? '连接正常' : '已连接',
      };
    } catch (err) {
      return {
        ok: false,
        latencyMs: Date.now() - start,
        sampleCount: 0,
        message: err?.message || '连接超时',
      };
    }
  }

  async getCategory(categoryKey, options = {}) {
    const limit = options.limit || 10;
    const genreMap = {
      suspense: 'Detective Fiction',
      history: 'History',
      classic: 'General Fiction',
      novel: 'Action & Adventure Fiction',
      english: 'Short Stories',
    };
    const genre = genreMap[categoryKey];
    const cacheKey = `lv:cat:${categoryKey}:${limit}`;
    const cached = apiCache.get(cacheKey);
    if (cached) return cached;

    const url = genre
      ? `https://librivox.org/api/feed/audiobooks/?genre=${encodeURIComponent(genre)}&format=json&limit=${limit}`
      : `https://librivox.org/api/feed/audiobooks/?format=json&limit=${limit}`;
    const data = await fetchJson(url, {}, 8500);
    const results = (data?.books || []).map((b) => this.normalizeLvBook(b));
    apiCache.set(cacheKey, results, 20 * 60 * 1000);
    return results;
  }

  async getAlbumDetail(rawId, meta = {}) {
    const cacheKey = `lv:detail:${rawId}`;
    const cached = apiCache.get(cacheKey);
    if (cached) return cached;

    let rssUrl = meta.feedUrl;
    let bookMeta = null;

    const apiUrl = `https://librivox.org/api/feed/audiobooks/?id=${encodeURIComponent(rawId)}&format=json`;
    const data = await fetchJson(apiUrl, {}, 8500);
    const b = data?.books?.[0];
    if (b) {
      bookMeta = this.normalizeLvBook(b);
      rssUrl = b.url_rss || rssUrl;
    }

    if (!rssUrl) {
      throw new Error('未找到 LibriVox 章节 RSS 地址');
    }

    const feed = await parseRssFeed(rssUrl, { timeoutMs: 10000 });
    const detail = {
      ...(bookMeta || this.normalizeBook({ rawId, ...meta })),
      episodeCount: feed.episodes.length,
      episodes: feed.episodes,
    };

    apiCache.set(cacheKey, detail, 20 * 60 * 1000);
    return detail;
  }
}
