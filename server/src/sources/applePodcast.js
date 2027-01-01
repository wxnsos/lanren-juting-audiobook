import { BaseSourceAdapter } from './base.js';
import { apiCache } from '../utils/cache.js';
import { fetchJson } from '../utils/http.js';
import { parseRssFeed } from '../utils/rssParser.js';

const CATEGORY_QUERY_MAP = {
  recommend: '有声小说',
  novel: '有声书 小说',
  pingshu: '评书 相声',
  suspense: '悬疑 推理 故事',
  history: '历史 讲坛',
  classic: '名著 文学 朗读',
  business: '商业 财经 读书',
  english: 'audiobook classic story',
};

export class ApplePodcastSource extends BaseSourceAdapter {
  constructor() {
    super({
      id: 'apple_cn',
      name: '苹果播客 / 中文有声书源',
      shortName: '播客听书',
      description: '基于 Apple iTunes Search 开放接口与标准 RSS 音频流解析，覆盖大量中文有声小说、评书、相声与历史人文节目',
      githubRef: 'Apple iTunes Search API + Podcast RSS Standard',
      badgeColor: '#FF5A26',
      language: 'zh',
      type: 'builtin',
    });
  }

  async search(query, options = {}) {
    const limit = Math.min(options.limit || 16, 30);
    const country = options.country || (/^[a-zA-Z0-9\s]+$/.test(query) ? 'us' : 'cn');
    const cacheKey = `apple:search:${country}:${query}:${limit}`;
    const cached = apiCache.get(cacheKey);
    if (cached) return cached;

    const url = `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&media=podcast&country=${country}&limit=${limit}`;
    const data = await fetchJson(url, {}, 7000);
    const results = (data.results || [])
      .filter((item) => item.feedUrl)
      .map((item) =>
        this.normalizeBook({
          rawId: String(item.collectionId || item.trackId),
          title: item.collectionName || item.trackName,
          author: item.artistName || '中文播客',
          narrator: item.artistName || '原声演播',
          cover: item.artworkUrl600 || item.artworkUrl100 || '',
          description: `${item.primaryGenreName || '有声节目'} · 共 ${item.trackCount || '?'} 集 · 来自公开 RSS 音源`,
          category: item.primaryGenreName || '有声书',
          tags: (item.genres || []).filter((g) => g !== '播客' && g !== 'Podcasts').slice(0, 3),
          episodeCount: item.trackCount || 0,
          playCountText: item.trackCount ? `${item.trackCount}集` : '连载中',
          feedUrl: item.feedUrl,
          extra: {
            feedUrl: item.feedUrl,
            collectionViewUrl: item.collectionViewUrl,
          },
        })
      );

    apiCache.set(cacheKey, results, 10 * 60 * 1000);
    return results;
  }

  async getCategory(categoryKey, options = {}) {
    const term = CATEGORY_QUERY_MAP[categoryKey] || categoryKey || '有声小说';
    const country = categoryKey === 'english' ? 'us' : 'cn';
    return this.search(term, { limit: options.limit || 14, country });
  }

  async checkHealth() {
    const start = Date.now();
    try {
      const items = await this.search('有声小说', { limit: 3 });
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

  async getAlbumDetail(rawId, meta = {}) {
    const cacheKey = `apple:detail:${rawId}:${meta.feedUrl || ''}`;
    const cached = apiCache.get(cacheKey);
    if (cached) return cached;

    let feedUrl = meta.feedUrl;
    let bookInfo = null;

    if (!feedUrl && /^\d+$/.test(String(rawId))) {
      const lookupUrl = `https://itunes.apple.com/lookup?id=${encodeURIComponent(rawId)}&entity=podcast`;
      const lookup = await fetchJson(lookupUrl, {}, 7000);
      const item = lookup?.results?.[0];
      if (item) {
        feedUrl = item.feedUrl;
        bookInfo = this.normalizeBook({
          rawId: String(item.collectionId || rawId),
          title: item.collectionName || item.trackName,
          author: item.artistName || '中文播客',
          narrator: item.artistName || '原声演播',
          cover: item.artworkUrl600 || item.artworkUrl100 || '',
          description: item.primaryGenreName || '',
          category: item.primaryGenreName || '有声书',
          tags: (item.genres || []).filter((g) => g !== '播客' && g !== 'Podcasts').slice(0, 3),
          episodeCount: item.trackCount || 0,
          feedUrl,
        });
      }
    }

    if (!feedUrl) {
      throw new Error('未找到该专辑的 RSS 订阅地址');
    }

    const feed = await parseRssFeed(feedUrl, { timeoutMs: 11000 });
    const base = bookInfo || this.normalizeBook({
      rawId,
      title: meta.title || feed.title,
      author: meta.author || feed.author,
      narrator: meta.narrator || feed.author,
      cover: meta.cover || feed.cover,
      description: feed.description || meta.description,
      category: meta.category || '有声书',
      tags: meta.tags || ['RSS直链'],
      episodeCount: feed.episodes.length,
      feedUrl,
    });

    const detail = {
      ...base,
      description: feed.description || base.description,
      cover: base.cover || feed.cover,
      episodeCount: feed.episodes.length || base.episodeCount,
      episodes: feed.episodes.map((ep, idx) => ({
        ...ep,
        index: idx + 1,
      })),
    };

    apiCache.set(cacheKey, detail, 15 * 60 * 1000);
    return detail;
  }
}
