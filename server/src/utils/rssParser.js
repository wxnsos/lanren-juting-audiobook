import { XMLParser } from 'fast-xml-parser';
import { fetchText, parseDurationToSeconds, stripHtml } from './http.js';

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  trimValues: true,
  parseTagValue: false,
});

function toArray(val) {
  if (!val) return [];
  return Array.isArray(val) ? val : [val];
}

function extractText(val) {
  if (!val) return '';
  if (typeof val === 'string') return val;
  if (typeof val === 'number') return String(val);
  if (typeof val === 'object') {
    return val['#text'] || val['@_href'] || val['@_url'] || '';
  }
  return '';
}

export async function parseRssFeed(feedUrl, options = {}) {
  const xml = await fetchText(feedUrl, {
    headers: {
      Accept: 'application/rss+xml, application/xml, text/xml, */*',
    },
  }, options.timeoutMs || 10000);

  const parsed = xmlParser.parse(xml);
  const channel = parsed?.rss?.channel || parsed?.feed;
  if (!channel) {
    throw new Error('无效的 RSS/Podcast XML 格式');
  }

  const channelTitle = stripHtml(extractText(channel.title)) || '未命名专辑';
  const channelDesc = stripHtml(
    extractText(channel['itunes:summary'] || channel.description || channel.subtitle)
  );
  const channelAuthor = stripHtml(
    extractText(channel['itunes:author'] || channel.author?.name || channel.managingEditor)
  );
  const channelCover =
    channel['itunes:image']?.['@_href'] ||
    channel.image?.url ||
    channel['media:thumbnail']?.['@_url'] ||
    '';

  const rawItems = toArray(channel.item || channel.entry);
  const episodes = [];

  for (let i = 0; i < rawItems.length; i++) {
    const item = rawItems[i];
    const enclosures = toArray(item.enclosure);
    const mediaContents = toArray(item['media:content']);
    let audioUrl = '';
    let size = 0;

    for (const enc of enclosures) {
      const url = enc?.['@_url'] || '';
      const type = (enc?.['@_type'] || '').toLowerCase();
      if (url && (!type || type.includes('audio') || /\.(mp3|m4a|ogg|aac|wav|opus)(\?|$)/i.test(url))) {
        audioUrl = url;
        size = Number(enc?.['@_length'] || 0);
        break;
      }
    }
    if (!audioUrl) {
      for (const mc of mediaContents) {
        const url = mc?.['@_url'] || '';
        if (url) {
          audioUrl = url;
          break;
        }
      }
    }
    if (!audioUrl && item.link) {
      const links = toArray(item.link);
      const audioLink = links.find((l) => l?.['@_rel'] === 'enclosure' && l?.['@_href']);
      if (audioLink) audioUrl = audioLink['@_href'];
    }

    if (!audioUrl) continue;

    episodes.push({
      id: stripHtml(extractText(item.guid)) || `ep-${i + 1}`,
      index: episodes.length + 1,
      title: stripHtml(extractText(item.title)) || `第 ${episodes.length + 1} 集`,
      audioUrl,
      duration: parseDurationToSeconds(item['itunes:duration'] || item['media:content']?.['@_duration']),
      pubDate: stripHtml(extractText(item.pubDate || item.published || item.updated)),
      size,
      description: stripHtml(
        extractText(item['itunes:summary'] || item.description || item.summary)
      ).slice(0, 260),
    });
  }

  return {
    title: channelTitle,
    description: channelDesc,
    author: channelAuthor || '播客主播',
    cover: channelCover,
    feedUrl,
    episodes,
  };
}
