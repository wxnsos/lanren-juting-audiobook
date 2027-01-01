import * as cheerio from 'cheerio';
import { BaseSourceAdapter } from './base.js';
import { apiCache } from '../utils/cache.js';
import { fetchText, stripHtml } from '../utils/http.js';
import { parseRssFeed } from '../utils/rssParser.js';

/**
 * Evaluate a subset of Legado (开源阅读) CSS / rule syntax against a cheerio node.
 * Supports:
 * - Standard CSS selectors: ".item a@text", "img@src", "audio@src"
 * - Legado tag/class/id syntax: "class.book-item.0@tag.a.0@href"
 */
function evalLegadoRule($, root, ruleStr, baseUrl = '') {
  if (!ruleStr || typeof ruleStr !== 'string') return '';
  const cleaned = ruleStr.trim();
  if (!cleaned) return '';

  const parts = cleaned.split('@').filter(Boolean);
  let attr = 'text';
  let selectorParts = parts;

  const last = parts[parts.length - 1];
  if (['text', 'href', 'src', 'html', 'ownText', 'textNodes', 'data-src', 'content'].includes(last)) {
    attr = last;
    selectorParts = parts.slice(0, -1);
  }

  let $cur = root ? $(root) : $.root();

  for (const part of selectorParts) {
    if (part.startsWith('class.')) {
      const segs = part.slice(6).split('.');
      const cls = segs[0];
      const idx = segs[1] !== undefined ? Number(segs[1]) : null;
      $cur = $cur.find(`.${cls}`);
      if (idx !== null && !Number.isNaN(idx)) $cur = $cur.eq(idx);
    } else if (part.startsWith('tag.')) {
      const segs = part.slice(4).split('.');
      const tag = segs[0];
      const idx = segs[1] !== undefined ? Number(segs[1]) : null;
      $cur = $cur.find(tag);
      if (idx !== null && !Number.isNaN(idx)) $cur = $cur.eq(idx);
    } else if (part.startsWith('id.')) {
      const id = part.slice(3).split('.')[0];
      $cur = $cur.find(`#${id}`);
    } else {
      $cur = $cur.find(part);
    }
  }

  if (attr === 'text' || attr === 'ownText' || attr === 'textNodes') {
    return stripHtml($cur.first().text());
  }
  if (attr === 'html') {
    return $cur.first().html() || '';
  }
  const rawVal = $cur.first().attr(attr) || '';
  if ((attr === 'href' || attr === 'src' || attr === 'data-src') && rawVal && baseUrl) {
    try {
      return new URL(rawVal, baseUrl).toString();
    } catch {
      return rawVal;
    }
  }
  return rawVal;
}

function selectLegadoList($, listRule) {
  if (!listRule) return [];
  const parts = listRule.split('@').filter(Boolean);
  let $cur = $.root();
  for (const part of parts) {
    if (part.startsWith('class.')) {
      const cls = part.slice(6).split('.')[0];
      $cur = $cur.find(`.${cls}`);
    } else if (part.startsWith('tag.')) {
      const tag = part.slice(4).split('.')[0];
      $cur = $cur.find(tag);
    } else if (part.startsWith('id.')) {
      const id = part.slice(3).split('.')[0];
      $cur = $cur.find(`#${id}`);
    } else {
      $cur = $cur.find(part);
    }
  }
  return $cur.toArray();
}

export class CustomRssSource extends BaseSourceAdapter {
  constructor(config) {
    super({
      id: config.id,
      name: config.name || '自定义 RSS 听书源',
      shortName: config.shortName || config.name?.slice(0, 6) || '自定义RSS',
      description: config.description || `自定义 Podcast/RSS 订阅源：${config.feedUrl}`,
      githubRef: 'Standard Podcast RSS 2.0 / Atom',
      badgeColor: config.badgeColor || '#7C3AED',
      language: 'zh',
      type: 'custom_rss',
      enabled: config.enabled !== false,
    });
    this.feedUrl = config.feedUrl;
    this.category = config.category || '精选播客';
  }

  getMeta() {
    return {
      ...super.getMeta(),
      feedUrl: this.feedUrl,
      category: this.category,
    };
  }

  async loadChannel() {
    const cacheKey = `custom_rss:${this.feedUrl}`;
    const cached = apiCache.get(cacheKey);
    if (cached) return cached;
    const feed = await parseRssFeed(this.feedUrl, { timeoutMs: 10000 });
    apiCache.set(cacheKey, feed, 15 * 60 * 1000);
    return feed;
  }

  async search(query = '') {
    const feed = await this.loadChannel();
    const q = (query || '').trim().toLowerCase();
    const matchesChannel =
      !q ||
      feed.title.toLowerCase().includes(q) ||
      feed.author.toLowerCase().includes(q) ||
      feed.description.toLowerCase().includes(q) ||
      feed.episodes.some((ep) => ep.title.toLowerCase().includes(q));

    if (!matchesChannel) return [];
    return [
      this.normalizeBook({
        rawId: 'channel',
        title: feed.title,
        author: feed.author,
        narrator: feed.author,
        cover: feed.cover,
        description: feed.description,
        category: this.category,
        tags: ['RSS订阅', `${feed.episodes.length}集`],
        episodeCount: feed.episodes.length,
        playCountText: `${feed.episodes.length}集`,
        feedUrl: this.feedUrl,
      }),
    ];
  }

  async getCategory() {
    return this.search('');
  }

  async checkHealth() {
    const start = Date.now();
    try {
      const feed = await this.loadChannel();
      return {
        ok: feed.episodes.length > 0,
        latencyMs: Date.now() - start,
        sampleCount: feed.episodes.length,
        message: feed.episodes.length > 0 ? `连接正常 (${feed.episodes.length}集)` : 'RSS 无音频节目',
      };
    } catch (err) {
      return {
        ok: false,
        latencyMs: Date.now() - start,
        sampleCount: 0,
        message: err?.message || 'RSS 解析失败',
      };
    }
  }

  async getAlbumDetail() {
    const feed = await this.loadChannel();
    return {
      ...this.normalizeBook({
        rawId: 'channel',
        title: feed.title,
        author: feed.author,
        narrator: feed.author,
        cover: feed.cover,
        description: feed.description,
        category: this.category,
        tags: ['RSS直链', '自定义源'],
        episodeCount: feed.episodes.length,
        playCountText: `${feed.episodes.length}集`,
        feedUrl: this.feedUrl,
      }),
      episodes: feed.episodes,
    };
  }
}

export class LegadoAudioSource extends BaseSourceAdapter {
  constructor(rule) {
    const safeId =
      rule._id ||
      `legado_${Buffer.from(rule.bookSourceUrl || rule.bookSourceName || Date.now().toString())
        .toString('base64url')
        .slice(0, 12)}`;
    super({
      id: safeId,
      name: rule.bookSourceName || 'Legado 有声书源',
      shortName: (rule.bookSourceName || 'Legado').slice(0, 6),
      description:
        rule.bookSourceComment ||
        `兼容 GitHub 开源阅读 (Legado) bookSourceType=1 规则 · ${rule.bookSourceUrl || ''}`,
      githubRef: 'github.com/gedoor/legado (bookSourceType: 1)',
      badgeColor: '#0EA5E9',
      language: 'zh',
      type: 'legado',
      enabled: rule.enabled !== false,
    });
    this.rule = rule;
  }

  getMeta() {
    return {
      ...super.getMeta(),
      bookSourceUrl: this.rule.bookSourceUrl,
      rule: this.rule,
    };
  }

  getHeaders() {
    if (!this.rule.header) return {};
    try {
      return typeof this.rule.header === 'string' ? JSON.parse(this.rule.header) : this.rule.header;
    } catch {
      return {};
    }
  }

  async search(query, options = {}) {
    const baseUrl = this.rule.bookSourceUrl || '';
    const rawSearchUrl = this.rule.searchUrl || '';
    if (!baseUrl || !rawSearchUrl) return [];

    const filled = rawSearchUrl
      .replace(/\{\{key\}\}/g, encodeURIComponent(query))
      .replace(/\{\{page\}\}/g, String(options.page || 1));
    const url = new URL(filled, baseUrl).toString();

    const html = await fetchText(url, { headers: this.getHeaders() }, 8000);
    const $ = cheerio.load(html);
    const rs = this.rule.ruleSearch || {};
    const nodes = selectLegadoList($, rs.bookList);

    return nodes
      .slice(0, options.limit || 15)
      .map((el) => {
        const title = evalLegadoRule($, el, rs.name, baseUrl);
        const bookUrl = evalLegadoRule($, el, rs.bookUrl, baseUrl);
        if (!title || !bookUrl) return null;
        return this.normalizeBook({
          rawId: bookUrl,
          title,
          author: evalLegadoRule($, el, rs.author, baseUrl) || '书源演播',
          narrator: evalLegadoRule($, el, rs.author, baseUrl) || '书源演播',
          cover: evalLegadoRule($, el, rs.coverUrl, baseUrl),
          description: evalLegadoRule($, el, rs.intro, baseUrl),
          category: 'Legado有声源',
          tags: ['Legado规则'],
          episodeCount: 0,
        });
      })
      .filter(Boolean);
  }

  async getAlbumDetail(rawId, meta = {}) {
    const baseUrl = this.rule.bookSourceUrl || rawId;
    const html = await fetchText(rawId, { headers: this.getHeaders() }, 9000);
    const $ = cheerio.load(html);

    const rb = this.rule.ruleBookInfo || {};
    const rt = this.rule.ruleToc || {};
    const chapterNodes = selectLegadoList($, rt.chapterList);

    const episodes = chapterNodes.map((el, idx) => {
      const chTitle = evalLegadoRule($, el, rt.chapterName || 'text', rawId) || `第 ${idx + 1} 集`;
      const chUrl = evalLegadoRule($, el, rt.chapterUrl || 'href', rawId);
      const isDirectAudio = /\.(mp3|m4a|ogg|aac|wav|m3u8)(\?|$)/i.test(chUrl);
      return {
        id: `legado-ep-${idx + 1}`,
        index: idx + 1,
        title: chTitle,
        audioUrl: isDirectAudio
          ? chUrl
          : `/api/sources/${encodeURIComponent(this.id)}/legado-resolve?url=${encodeURIComponent(chUrl)}`,
        duration: 0,
      };
    });

    return {
      ...this.normalizeBook({
        rawId,
        title: meta.title || evalLegadoRule($, null, rb.name, baseUrl) || 'Legado 有声书',
        author: meta.author || evalLegadoRule($, null, rb.author, baseUrl) || '未知',
        narrator: meta.narrator || evalLegadoRule($, null, rb.author, baseUrl) || '未知',
        cover: meta.cover || evalLegadoRule($, null, rb.coverUrl, baseUrl),
        description: meta.description || evalLegadoRule($, null, rb.intro, baseUrl),
        category: 'Legado有声源',
        tags: ['Legado书源'],
        episodeCount: episodes.length,
      }),
      episodes,
    };
  }

  async resolveChapterAudio(chapterUrl) {
    const html = await fetchText(chapterUrl, { headers: this.getHeaders() }, 8000);
    const $ = cheerio.load(html);
    const rc = this.rule.ruleContent || {};
    const audioUrl = evalLegadoRule($, null, rc.content || 'tag.audio.0@src', chapterUrl);
    if (!audioUrl) {
      // Fallback: look for any mp3/m4a link in page source
      const match = html.match(/https?:\/\/[^"'\s<>]+\.(?:mp3|m4a|aac|ogg)(?:\?[^"'\s<>]*)?/i);
      if (match) return match[0];
      throw new Error('未能根据 Legado 规则提取到音频直链');
    }
    return audioUrl;
  }
}
