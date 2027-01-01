import { BaseSourceAdapter } from './base.js';
import { apiCache } from '../utils/cache.js';
import { fetchJson, formatPlayCount, parseDurationToSeconds, stripHtml } from '../utils/http.js';

const CATEGORY_MAP = {
  recommend: '有声小说 全集',
  novel: '有声书 完结',
  pingshu: '单田芳 评书 全集',
  suspense: '悬疑 有声小说',
  history: '历史 有声书',
  classic: '四大名著 有声书',
  business: '商业 听书',
  english: '英文有声书',
};

const BILI_HEADERS = {
  Referer: 'https://www.bilibili.com/',
  Origin: 'https://www.bilibili.com',
  'User-Agent':
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
};

export class BilibiliSource extends BaseSourceAdapter {
  constructor() {
    super({
      id: 'bilibili',
      name: '阿B听书源 (Bilibili)',
      shortName: '阿B听书',
      description: '参考 GitHub 热门项目 fengqiao57/abts（阿B听书），将 B 站长音频、有声小说分P、评书与广播剧提取为纯音频听书流',
      githubRef: 'github.com/fengqiao57/abts',
      badgeColor: '#FB7299',
      language: 'zh',
      type: 'builtin',
    });
  }

  fixPic(url) {
    if (!url) return '';
    if (url.startsWith('//')) return `https:${url}`;
    return url.replace(/^http:\/\//, 'https://');
  }

  async getBiliHeaders() {
    let buvid3 = apiCache.get('bili:buvid3');
    if (!buvid3) {
      try {
        const spi = await fetchJson('https://api.bilibili.com/x/frontend/finger/spi', { headers: BILI_HEADERS }, 5000);
        buvid3 = spi?.data?.b_3 || '';
        if (buvid3) apiCache.set('bili:buvid3', buvid3, 60 * 60 * 1000);
      } catch {
        buvid3 = '';
      }
    }
    return buvid3 ? { ...BILI_HEADERS, Cookie: `buvid3=${buvid3};` } : BILI_HEADERS;
  }

  async search(query, options = {}) {
    const limit = Math.min(options.limit || 10, 20);
    const cacheKey = `bili:search:${query}:${limit}`;
    const cached = apiCache.get(cacheKey);
    if (cached) return cached;

    const keyword = query.includes('有声') || query.includes('评书') || query.includes('听书') || query.includes('广播剧')
      ? query
      : `${query} 有声书`;
    const url = `https://api.bilibili.com/x/web-interface/search/type?search_type=video&keyword=${encodeURIComponent(keyword)}&page=1&page_size=${limit}`;

    const headers = await this.getBiliHeaders();
    const data = await fetchJson(url, { headers }, 9000);
    const items = data?.data?.result || [];

    const results = items
      .filter((v) => v.bvid)
      .map((v) =>
        this.normalizeBook({
          rawId: v.bvid,
          title: stripHtml(v.title || ''),
          author: v.author || 'UP主',
          narrator: v.author || 'B站UP主',
          cover: this.fixPic(v.pic),
          description: stripHtml(v.description || `时长 ${v.duration || ''} · B站有声合集`),
          category: v.typename || '有声合集',
          tags: (v.tag || '').split(',').filter(Boolean).slice(0, 3),
          episodeCount: 1,
          playCountText: formatPlayCount(v.play) || 'B站热门',
          needProxy: true,
          proxyReferer: 'https://www.bilibili.com/',
        })
      );

    apiCache.set(cacheKey, results, 10 * 60 * 1000);
    return results;
  }

  async getCategory(categoryKey, options = {}) {
    const kw = CATEGORY_MAP[categoryKey] || categoryKey || '有声书';
    return this.search(kw, { limit: options.limit || 8 });
  }

  async getAlbumDetail(rawId, meta = {}) {
    const cacheKey = `bili:detail:${rawId}`;
    const cached = apiCache.get(cacheKey);
    if (cached) return cached;

    const viewUrl = `https://api.bilibili.com/x/web-interface/view?bvid=${encodeURIComponent(rawId)}`;
    const viewData = await fetchJson(viewUrl, { headers: BILI_HEADERS }, 7000);
    const info = viewData?.data;
    if (!info) {
      throw new Error('无法获取 B 站分P详情');
    }

    const pages = info.pages || [];
    const episodes = pages.map((p, idx) => ({
      id: `${rawId}_${p.cid}`,
      index: idx + 1,
      title: p.part || `第 ${idx + 1} 集`,
      // Lazy resolve audio stream through our server endpoint so playback stays fast!
      audioUrl: `/api/sources/bilibili/stream?bvid=${encodeURIComponent(rawId)}&cid=${encodeURIComponent(p.cid)}`,
      duration: Number(p.duration || 0),
      pubDate: info.pubdate ? new Date(info.pubdate * 1000).toLocaleDateString('zh-CN') : '',
      description: '',
    }));

    const detail = {
      ...this.normalizeBook({
        rawId,
        title: stripHtml(info.title || meta.title),
        author: info.owner?.name || meta.author || 'UP主',
        narrator: info.owner?.name || meta.narrator || 'UP主',
        cover: this.fixPic(info.pic || meta.cover),
        description: stripHtml(info.desc || meta.description || ''),
        category: info.tname || '有声合集',
        tags: ['B站分P', '纯音频提取'],
        episodeCount: episodes.length,
        playCountText: formatPlayCount(info.stat?.view) || meta.playCountText,
        needProxy: true,
      }),
      episodes,
    };

    apiCache.set(cacheKey, detail, 15 * 60 * 1000);
    return detail;
  }

  async resolveAudioUrl(bvid, cid) {
    const playUrl = `https://api.bilibili.com/x/player/playurl?bvid=${encodeURIComponent(bvid)}&cid=${encodeURIComponent(cid)}&fnval=16&fourk=0`;
    const data = await fetchJson(playUrl, { headers: BILI_HEADERS }, 7000);
    const dashAudio = data?.data?.dash?.audio;
    if (Array.isArray(dashAudio) && dashAudio.length > 0) {
      const sorted = [...dashAudio].sort((a, b) => (a.bandwidth || 0) - (b.bandwidth || 0));
      const picked = sorted[Math.min(1, sorted.length - 1)] || sorted[0];
      return picked.baseUrl || picked.base_url || picked.backupUrl?.[0];
    }
    const durl = data?.data?.durl?.[0];
    if (durl?.url) return durl.url;
    throw new Error('未能解析到 B 站公开音频流');
  }
}
