import { BaseSourceAdapter } from './base.js';
import { apiCache } from '../utils/cache.js';
import { fetchJson, formatPlayCount, stripHtml } from '../utils/http.js';

const CATEGORY_MAP = {
  recommend: '有声书',
  novel: '有声小说',
  pingshu: '单田芳评书',
  suspense: '悬疑推理',
  history: '中国历史',
  classic: '名著',
  business: '财经商业',
  english: '英语听力',
};

const XM_HEADERS = {
  Referer: 'https://m.ximalaya.com/',
  Origin: 'https://m.ximalaya.com',
  'Accept-Language': 'zh-CN,zh;q=0.9',
};

export class XimalayaSource extends BaseSourceAdapter {
  constructor() {
    super({
      id: 'ximalaya',
      name: '喜马拉雅公开免费源',
      shortName: '喜马拉雅',
      description: '参考 GitHub 热门项目 qilishidai/ximalaya-API，聚合喜马拉雅公开免费有声书与评书专辑（仅解析公开免费音频）',
      githubRef: 'github.com/qilishidai/ximalaya-API',
      badgeColor: '#F86442',
      language: 'zh',
      type: 'builtin',
    });
  }

  fixUrl(url) {
    if (!url) return '';
    if (url.startsWith('//')) return `https:${url}`;
    if (!url.startsWith('http')) return `https://imagev2.xmcdn.com/${url.replace(/^\/+/, '')}`;
    return url;
  }

  async search(query, options = {}) {
    const limit = Math.min(options.limit || 12, 20);
    const cacheKey = `xm:search:${query}:${limit}`;
    const cached = apiCache.get(cacheKey);
    if (cached) return cached;

    const url = `https://www.ximalaya.com/revision/search/main?core=album&kw=${encodeURIComponent(query)}&page=1&rows=${limit}`;
    let docs = [];
    try {
      const data = await fetchJson(url, { headers: XM_HEADERS }, 6500);
      docs = data?.data?.album?.docs || [];
    } catch {
      const mUrl = `https://m.ximalaya.com/m-revision/page/search?kw=${encodeURIComponent(query)}&core=album&page=1&rows=${limit}`;
      const mData = await fetchJson(mUrl, { headers: XM_HEADERS }, 6500);
      docs = mData?.data?.albumViews?.albums || [];
    }

    const results = docs
      .map((entry) => entry.albumInfo || entry)
      .filter((a) => a && (a.albumId || a.id) && !a.isPaid)
      .map((a) =>
        this.normalizeBook({
          rawId: String(a.albumId || a.id),
          title: stripHtml(a.title || ''),
          author: a.nickname || '喜马拉雅主播',
          narrator: a.nickname || '喜马拉雅主播',
          cover: this.fixUrl(a.coverPath || a.cover_path || ''),
          description: stripHtml(a.intro || a.custom_title || '喜马拉雅公开免费专辑'),
          category: a.categoryTitle || a.category_title || '有声书',
          tags: [a.categoryTitle || a.category_title, a.isFinished === 2 || a.is_finished === 2 ? '已完结' : '连载中'].filter(Boolean),
          episodeCount: Number(a.tracksCount || a.tracks || 0),
          playCountText: formatPlayCount(a.playCount || a.play) || `${a.tracksCount || a.tracks || 0}集`,
          needProxy: false,
        })
      );

    apiCache.set(cacheKey, results, 10 * 60 * 1000);
    return results;
  }

  async getCategory(categoryKey, options = {}) {
    const kw = CATEGORY_MAP[categoryKey] || categoryKey || '有声书';
    return this.search(kw, { limit: options.limit || 10 });
  }

  async getAlbumDetail(rawId, meta = {}) {
    const cacheKey = `xm:detail:${rawId}`;
    const cached = apiCache.get(cacheKey);
    if (cached) return cached;

    const trackUrl = `https://mobile.ximalaya.com/mobile/v1/album/track/ts-${Date.now()}?albumId=${encodeURIComponent(rawId)}&device=iPhone&isAsc=true&pageId=1&pageSize=60`;
    const data = await fetchJson(trackUrl, { headers: XM_HEADERS }, 7000);
    const list = data?.data?.list || [];

    const episodes = list
      .filter((t) => t.playUrl64 || t.playPathAacv224 || t.playUrl32 || t.playPathHq)
      .map((t, idx) => ({
        id: String(t.trackId || idx + 1),
        index: idx + 1,
        title: stripHtml(t.title || `第 ${idx + 1} 集`),
        audioUrl: t.playUrl64 || t.playPathAacv224 || t.playUrl32 || t.playPathHq,
        duration: Number(t.duration || 0),
        pubDate: t.createdAt ? new Date(t.createdAt).toLocaleDateString('zh-CN') : '',
        description: '',
      }));

    const first = list[0] || {};
    const detail = {
      ...this.normalizeBook({
        rawId,
        title: meta.title || first.albumTitle || `喜马拉雅专辑 #${rawId}`,
        author: meta.author || first.nickname || '喜马拉雅主播',
        narrator: meta.narrator || first.nickname || '喜马拉雅主播',
        cover: meta.cover || this.fixUrl(first.coverLarge || first.coverMiddle || ''),
        description: meta.description || '来自喜马拉雅公开免费接口，支持断点续播与一键换源。',
        category: meta.category || '有声书',
        tags: meta.tags || ['喜马拉雅', '公开免费'],
        episodeCount: data?.data?.totalCount || episodes.length,
        playCountText: meta.playCountText || `${episodes.length}集可播`,
      }),
      episodes,
    };

    apiCache.set(cacheKey, detail, 15 * 60 * 1000);
    return detail;
  }
}
