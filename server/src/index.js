import express from 'express';
import cors from 'cors';
import { Readable } from 'node:stream';
import { registry } from './sources/registry.js';
import { fetchWithTimeout } from './utils/http.js';

const app = express();
const PORT = Number(process.env.PORT || 3001);

app.use(cors());
app.use(express.json({ limit: '2mb' }));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'lanren-tingshu-aggregator', sources: registry.listSources().length });
});

// Home feed: multi-source aggregated sections for Lanren Tingshu home screen
app.get('/api/home', async (req, res) => {
  try {
    const tab = String(req.query.tab || 'recommend');
    const [mainFeed, pingshuFeed, suspenseFeed] = await Promise.all([
      registry.getCategoryFeed(tab, { limit: 8 }),
      tab === 'recommend' ? registry.getCategoryFeed('pingshu', { limit: 6 }) : Promise.resolve(null),
      tab === 'recommend' ? registry.getCategoryFeed('suspense', { limit: 6 }) : Promise.resolve(null),
    ]);

    const items = mainFeed.items || [];
    const banners = items.slice(0, 4).map((b, i) => ({
      id: b.id,
      title: b.title,
      subtitle: `${b.sourceName} · ${b.author}`,
      cover: b.cover,
      badge: ['多源热播', '主编力荐', '经典必听', '口碑高分'][i % 4],
      book: b,
    }));

    res.json({
      tab,
      banners,
      recommended: items.slice(0, 12),
      hotRank: items.slice(0, 8),
      pingshu: pingshuFeed?.items?.slice(0, 8) || [],
      suspense: suspenseFeed?.items?.slice(0, 8) || [],
      sourceStats: mainFeed.sourceStats,
    });
  } catch (err) {
    res.status(500).json({ error: err.message || '加载首页失败' });
  }
});

// Category feed
app.get('/api/category/:key', async (req, res) => {
  try {
    const sourceIds = req.query.source ? String(req.query.source).split(',').filter(Boolean) : null;
    const data = await registry.getCategoryFeed(req.params.key, {
      limit: Number(req.query.limit || 10),
      sourceIds,
    });
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message || '加载分类失败' });
  }
});

// Concurrent Multi-Source Search
app.get('/api/search', async (req, res) => {
  try {
    const q = String(req.query.q || '').trim();
    if (!q) {
      return res.json({ query: '', total: 0, sourceStats: [], items: [] });
    }
    const sourceIds = req.query.source ? String(req.query.source).split(',').filter(Boolean) : null;
    const data = await registry.searchAll(q, {
      limit: Number(req.query.limit || 12),
      sourceIds,
    });
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message || '搜索失败' });
  }
});

// Album Detail & Episode List
app.post('/api/album/detail', async (req, res) => {
  try {
    const { sourceId, rawId, meta = {} } = req.body || {};
    if (!sourceId || !rawId) {
      return res.status(400).json({ error: '缺少 sourceId 或 rawId' });
    }
    const detail = await registry.getAlbumDetail(sourceId, rawId, meta);
    res.json(detail);
  } catch (err) {
    res.status(500).json({ error: err.message || '获取专辑章节失败' });
  }
});

// Cross-source matching ("一键换源")
app.get('/api/album/alternatives', async (req, res) => {
  try {
    const title = String(req.query.title || '').trim();
    const excludeSource = String(req.query.excludeSource || '').trim();
    if (!title) return res.json({ items: [] });
    // Clean title keywords (remove brackets / subtitles)
    const cleanTitle = title.replace(/[（(【\[《》\]】)）].*$/, '').trim() || title;
    const result = await registry.searchAll(cleanTitle.slice(0, 20), { limit: 6 });
    const alternatives = result.items.filter((item) => item.sourceId !== excludeSource);
    res.json({ query: cleanTitle, items: alternatives.slice(0, 12) });
  } catch (err) {
    res.status(500).json({ error: err.message || '换源检索失败' });
  }
});

// Data Sources Management CRUD
app.get('/api/sources', (_req, res) => {
  res.json({ sources: registry.listSources() });
});

app.get('/api/sources/health', async (_req, res) => {
  try {
    const results = await registry.checkAllHealth();
    res.json({ sources: results });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.patch('/api/sources/:id', (req, res) => {
  try {
    const updated = registry.toggleSource(req.params.id, req.body?.enabled);
    res.json({ source: updated });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/sources/rss', (req, res) => {
  try {
    const added = registry.addCustomRss(req.body || {});
    res.json({ source: added });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/sources/legado', (req, res) => {
  try {
    const payload = typeof req.body?.json === 'string' ? JSON.parse(req.body.json) : req.body?.rules || req.body;
    const added = registry.importLegadoRules(payload);
    res.json({ added });
  } catch (err) {
    res.status(400).json({ error: err.message || 'JSON 格式解析失败' });
  }
});

app.post('/api/sources/import-url', async (req, res) => {
  try {
    const result = await registry.importFromUrl(req.body?.url);
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message || '网络导入失败' });
  }
});

app.delete('/api/sources/:id', (req, res) => {
  try {
    const result = registry.removeCustomSource(req.params.id);
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Helper to stream remote audio with full HTTP Range (206) seeking support
async function pipeAudioStream(targetUrl, req, res, extraHeaders = {}) {
  const headers = {
    'User-Agent':
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148',
    ...extraHeaders,
  };
  if (req.headers.range) {
    headers.Range = req.headers.range;
  }

  const upstream = await fetchWithTimeout(targetUrl, { headers }, 15000);
  if (!upstream.ok && upstream.status !== 206) {
    return res.status(upstream.status).json({ error: `音频源返回 ${upstream.status}` });
  }

  res.status(upstream.status);
  for (const h of ['content-type', 'content-length', 'content-range', 'accept-ranges', 'etag']) {
    const val = upstream.headers.get(h);
    if (val) res.setHeader(h, val);
  }
  if (!upstream.headers.get('accept-ranges')) {
    res.setHeader('Accept-Ranges', 'bytes');
  }

  if (upstream.body) {
    const nodeStream = Readable.fromWeb(upstream.body);
    nodeStream.on('error', () => {
      if (!res.headersSent) res.status(502).end();
    });
    nodeStream.pipe(res);
  } else {
    res.end();
  }
}

// Generic audio proxy (for sources that need custom Referer or CORS bypass)
app.get('/api/audio-proxy', async (req, res) => {
  try {
    const targetUrl = String(req.query.url || '');
    if (!/^https?:\/\//i.test(targetUrl)) {
      return res.status(400).json({ error: '无效的音频地址' });
    }
    const extra = {};
    if (req.query.referer) extra.Referer = String(req.query.referer);
    await pipeAudioStream(targetUrl, req, res, extra);
  } catch (err) {
    if (!res.headersSent) res.status(502).json({ error: err.message || '音频代理失败' });
  }
});

// Bilibili on-demand audio stream resolver + proxy
app.get('/api/sources/bilibili/stream', async (req, res) => {
  try {
    const { bvid, cid } = req.query;
    const bili = registry.getSource('bilibili');
    if (!bili || !bvid || !cid) {
      return res.status(400).json({ error: '缺少 bvid 或 cid' });
    }
    const audioUrl = await bili.resolveAudioUrl(String(bvid), String(cid));
    await pipeAudioStream(audioUrl, req, res, {
      Referer: 'https://www.bilibili.com/',
      Origin: 'https://www.bilibili.com',
    });
  } catch (err) {
    if (!res.headersSent) res.status(502).json({ error: err.message || 'B站音频解析失败' });
  }
});

// Legado dynamic chapter audio resolver + redirect/proxy
app.get('/api/sources/:id/legado-resolve', async (req, res) => {
  try {
    const adapter = registry.getSource(req.params.id);
    const chapterUrl = String(req.query.url || '');
    if (!adapter || typeof adapter.resolveChapterAudio !== 'function' || !chapterUrl) {
      return res.status(400).json({ error: '无效的 Legado 章节解析请求' });
    }
    const audioUrl = await adapter.resolveChapterAudio(chapterUrl);
    await pipeAudioStream(audioUrl, req, res, adapter.getHeaders?.() || {});
  } catch (err) {
    if (!res.headersSent) res.status(502).json({ error: err.message || 'Legado 音频解析失败' });
  }
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`[懒人聚听 Backend] Multi-source server running on http://127.0.0.1:${PORT}`);
});
