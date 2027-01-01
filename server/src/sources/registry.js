import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ApplePodcastSource } from './applePodcast.js';
import { XimalayaSource } from './ximalaya.js';
import { BilibiliSource } from './bilibili.js';
import { InternetArchiveSource } from './internetArchive.js';
import { LibriVoxSource } from './librivox.js';
import { CustomRssSource, LegadoAudioSource } from './customEngine.js';
import { fetchJson } from '../utils/http.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, '../data');
const STATE_FILE = path.join(DATA_DIR, 'sources-state.json');

const DEFAULT_CUSTOM_RSS = [
  {
    id: 'rss_gushifm',
    name: '故事FM（亲历者自述）',
    shortName: '故事FM',
    feedUrl: 'https://storyfm.cn/feed/episodes',
    category: '人文故事',
    badgeColor: '#8B5CF6',
    enabled: true,
  },
];

export class SourceRegistry {
  constructor() {
    this.adapters = new Map();
    this.state = this.loadState();
    this.initAdapters();
  }

  loadState() {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      if (fs.existsSync(STATE_FILE)) {
        const raw = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
        return {
          disabledIds: Array.isArray(raw.disabledIds) ? raw.disabledIds : [],
          customRss: Array.isArray(raw.customRss) ? raw.customRss : DEFAULT_CUSTOM_RSS,
          legadoRules: Array.isArray(raw.legadoRules) ? raw.legadoRules : [],
        };
      }
    } catch (err) {
      console.warn('[SourceRegistry] Failed to read state, using defaults:', err.message);
    }
    return {
      disabledIds: [],
      customRss: DEFAULT_CUSTOM_RSS,
      legadoRules: [],
    };
  }

  saveState() {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      fs.writeFileSync(STATE_FILE, JSON.stringify(this.state, null, 2), 'utf8');
    } catch (err) {
      console.warn('[SourceRegistry] Failed to persist state:', err.message);
    }
  }

  initAdapters() {
    this.adapters.clear();
    const builtins = [
      new ApplePodcastSource(),
      new XimalayaSource(),
      new BilibiliSource(),
      new InternetArchiveSource(),
      new LibriVoxSource(),
    ];
    for (const adapter of builtins) {
      adapter.enabled = !this.state.disabledIds.includes(adapter.id);
      this.adapters.set(adapter.id, adapter);
    }

    for (const rssCfg of this.state.customRss) {
      const adapter = new CustomRssSource({
        ...rssCfg,
        enabled: !this.state.disabledIds.includes(rssCfg.id),
      });
      this.adapters.set(adapter.id, adapter);
    }

    for (const rule of this.state.legadoRules) {
      const adapter = new LegadoAudioSource(rule);
      adapter.enabled = !this.state.disabledIds.includes(adapter.id);
      this.adapters.set(adapter.id, adapter);
    }
  }

  listSources() {
    return Array.from(this.adapters.values()).map((a) => a.getMeta());
  }

  getSource(id) {
    return this.adapters.get(id);
  }

  getEnabledSources(filterIds = null) {
    const all = Array.from(this.adapters.values()).filter((a) => a.enabled);
    if (Array.isArray(filterIds) && filterIds.length > 0) {
      return all.filter((a) => filterIds.includes(a.id));
    }
    return all;
  }

  toggleSource(id, enabled) {
    const adapter = this.adapters.get(id);
    if (!adapter) throw new Error(`未找到数据源: ${id}`);
    adapter.enabled = Boolean(enabled);
    const set = new Set(this.state.disabledIds);
    if (adapter.enabled) set.delete(id);
    else set.add(id);
    this.state.disabledIds = Array.from(set);
    this.saveState();
    return adapter.getMeta();
  }

  addCustomRss({ name, feedUrl, category = '自定义RSS' }) {
    if (!feedUrl || !/^https?:\/\//i.test(feedUrl.trim())) {
      throw new Error('请输入有效的 http(s) RSS 订阅地址');
    }
    const id = `rss_${Date.now().toString(36)}`;
    const cfg = {
      id,
      name: (name || '自定义 RSS 源').trim(),
      shortName: (name || 'RSS源').trim().slice(0, 6),
      feedUrl: feedUrl.trim(),
      category,
      badgeColor: '#7C3AED',
      enabled: true,
    };
    this.state.customRss.push(cfg);
    this.saveState();
    const adapter = new CustomRssSource(cfg);
    this.adapters.set(id, adapter);
    return adapter.getMeta();
  }

  importLegadoRules(rulesInput) {
    const list = Array.isArray(rulesInput) ? rulesInput : [rulesInput];
    const added = [];
    for (const raw of list) {
      if (!raw || typeof raw !== 'object') continue;
      if (!raw.bookSourceName || !raw.bookSourceUrl) continue;
      // Only accept audio sources (bookSourceType === 1) or explicitly marked rules
      const rule = {
        ...raw,
        bookSourceType: raw.bookSourceType ?? 1,
        _id: `legado_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      };
      this.state.legadoRules.push(rule);
      const adapter = new LegadoAudioSource(rule);
      this.adapters.set(adapter.id, adapter);
      added.push(adapter.getMeta());
    }
    if (added.length === 0) {
      throw new Error('未识别到有效的 Legado 有声书源 JSON（需包含 bookSourceName 与 bookSourceUrl）');
    }
    this.saveState();
    return added;
  }

  async importFromUrl(url) {
    const trimmed = (url || '').trim();
    if (!/^https?:\/\//i.test(trimmed)) {
      throw new Error('请输入有效的 http(s) 链接');
    }
    // Check if it looks like a JSON rule file (e.g., GitHub Raw Legado rules)
    if (/\.json(\?|$)/i.test(trimmed) || trimmed.includes('raw.githubusercontent.com')) {
      const data = await fetchJson(trimmed, {}, 10000);
      const rules = Array.isArray(data) ? data : [data];
      // Filter to audio rules if mixed, or take first 15 if all valid
      const audioOnly = rules.filter((r) => r && Number(r.bookSourceType) === 1);
      const target = audioOnly.length > 0 ? audioOnly.slice(0, 15) : rules.slice(0, 10);
      return { kind: 'legado', added: this.importLegadoRules(target) };
    }
    // Otherwise treat as RSS feed URL
    const added = this.addCustomRss({ name: '网络订阅 RSS', feedUrl: trimmed });
    return { kind: 'rss', added: [added] };
  }

  removeCustomSource(id) {
    const adapter = this.adapters.get(id);
    if (!adapter) throw new Error('数据源不存在');
    if (adapter.type === 'builtin') throw new Error('内置数据源不可删除，可选择禁用');
    this.adapters.delete(id);
    this.state.customRss = this.state.customRss.filter((r) => r.id !== id);
    this.state.legadoRules = this.state.legadoRules.filter((r) => r._id !== id);
    this.state.disabledIds = this.state.disabledIds.filter((d) => d !== id);
    this.saveState();
    return { ok: true, id };
  }

  async searchAll(query, options = {}) {
    const sources = this.getEnabledSources(options.sourceIds);
    const limitPerSource = options.limit || 10;

    const settled = await Promise.all(
      sources.map(async (source) => {
        const start = Date.now();
        try {
          const items = await source.search(query, { limit: limitPerSource });
          return {
            sourceId: source.id,
            sourceName: source.shortName,
            badgeColor: source.badgeColor,
            status: 'ok',
            latencyMs: Date.now() - start,
            count: items.length,
            items,
          };
        } catch (err) {
          return {
            sourceId: source.id,
            sourceName: source.shortName,
            badgeColor: source.badgeColor,
            status: 'error',
            latencyMs: Date.now() - start,
            count: 0,
            error: err?.message || '请求超时',
            items: [],
          };
        }
      })
    );

    // Interleave results across sources so the user sees diverse multi-source results immediately
    const combined = [];
    const maxLen = Math.max(0, ...settled.map((s) => s.items.length));
    for (let i = 0; i < maxLen; i++) {
      for (const s of settled) {
        if (s.items[i]) combined.push(s.items[i]);
      }
    }

    return {
      query,
      total: combined.length,
      sourceStats: settled.map(({ items, ...rest }) => rest),
      items: combined,
    };
  }

  async getCategoryFeed(categoryKey, options = {}) {
    const sources = this.getEnabledSources(options.sourceIds);
    const limitPerSource = options.limit || 8;

    const settled = await Promise.all(
      sources.map(async (source) => {
        const start = Date.now();
        try {
          const items = await source.getCategory(categoryKey, { limit: limitPerSource });
          return {
            sourceId: source.id,
            sourceName: source.shortName,
            status: 'ok',
            latencyMs: Date.now() - start,
            count: items.length,
            items,
          };
        } catch (err) {
          return {
            sourceId: source.id,
            sourceName: source.shortName,
            status: 'error',
            latencyMs: Date.now() - start,
            count: 0,
            error: err?.message || '获取失败',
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
      category: categoryKey,
      total: combined.length,
      sourceStats: settled.map(({ items, ...rest }) => rest),
      items: combined,
    };
  }

  async getAlbumDetail(sourceId, rawId, meta = {}) {
    const adapter = this.adapters.get(sourceId);
    if (!adapter) {
      throw new Error(`未找到数据源: ${sourceId}`);
    }
    return adapter.getAlbumDetail(rawId, meta);
  }

  async checkAllHealth() {
    const all = Array.from(this.adapters.values());
    return Promise.all(
      all.map(async (adapter) => {
        const health = await adapter.checkHealth();
        return {
          ...adapter.getMeta(),
          health,
        };
      })
    );
  }
}

export const registry = new SourceRegistry();
