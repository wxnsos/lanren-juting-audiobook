import { BaseSourceAdapter } from './base.js';
import { apiCache } from '../utils/cache.js';
import { fetchJson, formatPlayCount, parseDurationToSeconds, stripHtml } from '../utils/http.js';

const CATEGORY_QUERY_MAP = {
  recommend: '(pingshu OR 评书 OR 有声书 OR audiobook) AND mediatype:audio',
  novel: '(有声小说 OR 小说 OR audiobook fiction) AND mediatype:audio',
  pingshu: '(单田芳 OR 评书 OR 相声 OR 郭德纲) AND mediatype:audio',
  suspense: '(mystery OR detective OR 悬疑 OR 福尔摩斯) AND mediatype:audio',
  history: '(三国 OR 历史 OR 百家讲坛 OR history audiobook) AND mediatype:audio',
  classic: '(红楼梦 OR 西游记 OR classic audiobook OR librivox) AND mediatype:audio',
  business: '(philosophy OR economics OR 商业 OR 读书) AND mediatype:audio',
  english: 'collection:librivoxaudio AND mediatype:audio',
};

export class InternetArchiveSource extends BaseSourceAdapter {
  constructor() {
    super({
      id: 'archive',
      name: 'Internet Archive 公共有声库',
      shortName: 'Archive档案',
      description: '全球最大公益数字图书馆开放接口，收录大量公版中文评书、经典名著与世界有声书直链 MP3',
      githubRef: 'archive.org Advanced Search & Metadata API',
      badgeColor: '#2563EB',
      language: 'multi',
      type: 'builtin',
    });
  }

  async search(query, options = {}) {
    const limit = Math.min(options.limit || 12, 24);
    const isRawLucene = query.includes('mediatype:');
    const q = isRawLucene
      ? query
      : `(${query.replace(/["()]/g, ' ')}) AND mediatype:audio`;
    const cacheKey = `ia:search:${q}:${limit}`;
    const cached = apiCache.get(cacheKey);
    if (cached) return cached;

    const params = new URLSearchParams({
      q,
      'fl[]': 'identifier',
      'sort[]': 'downloads desc',
      rows: String(limit),
      page: '1',
      output: 'json',
    });
    const url = `https://archive.org/advancedsearch.php?${params.toString()}&fl[]=title&fl[]=creator&fl[]=description&fl[]=downloads&fl[]=subject`;
    const data = await fetchJson(url, {}, 9000);
    const docs = data?.response?.docs || [];

    const results = docs
      .filter((d) => d.identifier && d.title)
      .map((d) => {
        const creator = Array.isArray(d.creator) ? d.creator.join(', ') : d.creator || '公版档案馆';
        const subjects = Array.isArray(d.subject) ? d.subject : d.subject ? [d.subject] : [];
        return this.normalizeBook({
          rawId: d.identifier,
          title: Array.isArray(d.title) ? d.title[0] : d.title,
          author: creator,
          narrator: creator,
          cover: `https://archive.org/services/img/${encodeURIComponent(d.identifier)}`,
          description: stripHtml(Array.isArray(d.description) ? d.description[0] : d.description || '来自 Internet Archive 公益有声图书馆'),
          category: '公版有声',
          tags: subjects.slice(0, 3),
          episodeCount: 0,
          playCountText: formatPlayCount(d.downloads) ? `${formatPlayCount(d.downloads)}次` : '公益公版',
        });
      });

    apiCache.set(cacheKey, results, 15 * 60 * 1000);
    return results;
  }

  async getCategory(categoryKey, options = {}) {
    const q = CATEGORY_QUERY_MAP[categoryKey] || CATEGORY_QUERY_MAP.recommend;
    return this.search(q, { limit: options.limit || 10 });
  }

  async getAlbumDetail(rawId, meta = {}) {
    const cacheKey = `ia:detail:${rawId}`;
    const cached = apiCache.get(cacheKey);
    if (cached) return cached;

    const url = `https://archive.org/metadata/${encodeURIComponent(rawId)}`;
    const data = await fetchJson(url, {}, 10000);
    const md = data?.metadata || {};
    const files = data?.files || [];

    // Prefer 128kbps / VBR MP3 audio files, avoiding duplicates of the same track
    const audioFiles = files.filter((f) => {
      const name = (f.name || '').toLowerCase();
      return (
        (name.endsWith('.mp3') || name.endsWith('.m4a') || name.endsWith('.ogg')) &&
        !name.includes('_64kb.mp3') &&
        !name.includes('_spectrogram')
      );
    });

    const fallbackAudio = audioFiles.length > 0
      ? audioFiles
      : files.filter((f) => /\.(mp3|m4a|ogg)$/i.test(f.name || ''));

    fallbackAudio.sort((a, b) => (a.name || '').localeCompare(b.name || '', undefined, { numeric: true }));

    const episodes = fallbackAudio.slice(0, 200).map((f, idx) => ({
      id: f.md5 || f.name || `ia-${idx + 1}`,
      index: idx + 1,
      title: stripHtml(f.title || f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ')),
      audioUrl: `https://archive.org/download/${encodeURIComponent(rawId)}/${encodeURIComponent(f.name).replace(/%2F/g, '/')}`,
      duration: parseDurationToSeconds(f.length),
      pubDate: md.date || '',
      size: Number(f.size || 0),
      description: '',
    }));

    const creator = Array.isArray(md.creator) ? md.creator.join(', ') : md.creator || meta.author || '公版档案馆';
    const detail = {
      ...this.normalizeBook({
        rawId,
        title: (Array.isArray(md.title) ? md.title[0] : md.title) || meta.title || rawId,
        author: creator,
        narrator: creator,
        cover: meta.cover || `https://archive.org/services/img/${encodeURIComponent(rawId)}`,
        description: stripHtml(Array.isArray(md.description) ? md.description[0] : md.description || meta.description),
        category: '公版有声',
        tags: ['Archive公版', 'MP3直链'],
        episodeCount: episodes.length,
        playCountText: meta.playCountText || `${episodes.length}集`,
      }),
      episodes,
    };

    apiCache.set(cacheKey, detail, 20 * 60 * 1000);
    return detail;
  }
}
