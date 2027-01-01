export class BaseSourceAdapter {
  constructor(meta) {
    this.id = meta.id;
    this.name = meta.name;
    this.shortName = meta.shortName || meta.name;
    this.description = meta.description || '';
    this.githubRef = meta.githubRef || '';
    this.badgeColor = meta.badgeColor || '#FF5A26';
    this.language = meta.language || 'zh';
    this.type = meta.type || 'builtin'; // 'builtin' | 'custom_rss' | 'legado'
    this.enabled = meta.enabled !== false;
  }

  getMeta() {
    return {
      id: this.id,
      name: this.name,
      shortName: this.shortName,
      description: this.description,
      githubRef: this.githubRef,
      badgeColor: this.badgeColor,
      language: this.language,
      type: this.type,
      enabled: this.enabled,
    };
  }

  makeCompositeId(rawId) {
    return `${this.id}::${encodeURIComponent(String(rawId))}`;
  }

  normalizeBook(raw) {
    return {
      id: this.makeCompositeId(raw.rawId),
      rawId: String(raw.rawId),
      sourceId: this.id,
      sourceName: this.shortName,
      sourceBadgeColor: this.badgeColor,
      title: raw.title || '未命名有声书',
      author: raw.author || '佚名',
      narrator: raw.narrator || raw.author || '官方演播',
      cover: raw.cover || '',
      description: raw.description || '',
      category: raw.category || '有声书',
      tags: Array.isArray(raw.tags) ? raw.tags.slice(0, 4) : [],
      episodeCount: Number(raw.episodeCount || 0),
      playCountText: raw.playCountText || '',
      feedUrl: raw.feedUrl || '',
      needProxy: Boolean(raw.needProxy),
      proxyReferer: raw.proxyReferer || '',
      extra: raw.extra || {},
    };
  }

  async search(_query, _options) {
    return [];
  }

  async getCategory(_categoryKey, _options) {
    return [];
  }

  async getAlbumDetail(_rawId, _meta) {
    throw new Error(`getAlbumDetail not implemented for ${this.id}`);
  }

  async checkHealth() {
    const start = Date.now();
    try {
      const items = await this.search('三国', { limit: 2 });
      return {
        ok: items.length > 0,
        latencyMs: Date.now() - start,
        sampleCount: items.length,
        message: items.length > 0 ? '连接正常' : '已连接（当前关键词无结果）',
      };
    } catch (err) {
      return {
        ok: false,
        latencyMs: Date.now() - start,
        sampleCount: 0,
        message: err?.message || '连接超时或不可达',
      };
    }
  }
}
