import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  Play,
  Heart,
  RefreshCw,
  ArrowUpDown,
  Loader2,
  Headphones,
  AlertCircle,
  X,
} from 'lucide-react';
import { api, formatTime } from '../api/client.js';
import { usePlayer } from '../store/PlayerContext.jsx';
import { useLibrary } from '../store/LibraryContext.jsx';
import CoverImage from '../components/CoverImage.jsx';
import SourceBadge from '../components/SourceBadge.jsx';

export default function AlbumDetailPage({ book, onBack, onSwitchBook }) {
  const {
    currentAlbum,
    currentEpisode,
    isPlaying,
    loadAndPlay,
    setIsFullPlayerOpen,
  } = usePlayer();
  const { isFavorite, toggleFavorite, getAlbumProgress } = useLibrary();

  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reverseOrder, setReverseOrder] = useState(false);
  const [expandedDesc, setExpandedDesc] = useState(false);
  const [showAltModal, setShowAltModal] = useState(false);
  const [alternatives, setAlternatives] = useState([]);
  const [loadingAlt, setLoadingAlt] = useState(false);

  const loadDetail = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.getAlbumDetail(book);
      setDetail(res);
    } catch (err) {
      setError(err.message || '加载专辑章节失败，可尝试换源');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDetail();
  }, [book.id]);

  const openAlternatives = () => {
    setShowAltModal(true);
    setLoadingAlt(true);
    api
      .getAlternatives(book.title, book.sourceId)
      .then((res) => setAlternatives(res.items || []))
      .catch(() => setAlternatives([]))
      .finally(() => setLoadingAlt(false));
  };

  const album = detail || book;
  const episodes = detail?.episodes || [];
  const fav = isFavorite(album.id);
  const savedProgress = getAlbumProgress(album.id);

  const orderedEpisodes = reverseOrder
    ? [...episodes].map((ep, idx) => ({ ep, idx })).reverse()
    : episodes.map((ep, idx) => ({ ep, idx }));

  const handlePrimaryPlay = () => {
    if (episodes.length === 0) return;
    if (savedProgress) {
      const foundIdx = episodes.findIndex((e) => e.id === savedProgress.episodeId);
      const targetIdx = foundIdx >= 0 ? foundIdx : 0;
      loadAndPlay(album, episodes, targetIdx, savedProgress.position || 0);
    } else {
      loadAndPlay(album, episodes, 0, 0);
    }
    setIsFullPlayerOpen(true);
  };

  return (
    <div className="flex-1 flex flex-col bg-[#F6F7F9] overflow-hidden relative">
      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto pb-8">
        {/* Hero Blurred Backdrop Header */}
        <div className="relative bg-[#1E2028] text-white pt-[max(12px,env(safe-area-inset-top))] pb-6 px-4 overflow-hidden">
          {album.cover && (
            <img
              src={album.cover}
              alt=""
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover scale-125 blur-2xl opacity-35"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-[#1E2028]/70 to-[#1E2028]" />

          {/* Top Navigation Bar */}
          <div className="relative z-10 flex items-center justify-between mb-4">
            <button
              type="button"
              onClick={onBack}
              className="w-9 h-9 rounded-full bg-white/12 flex items-center justify-center active:scale-90 transition-transform"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <span className="text-xs font-medium text-white/75">专辑详情</span>
            <button
              type="button"
              onClick={openAlternatives}
              className="px-3 h-8 rounded-full bg-white/14 text-xs font-semibold inline-flex items-center gap-1 active:scale-95 transition-transform"
            >
              <RefreshCw className="w-3.5 h-3.5 text-[#FF8A54]" />
              换源
            </button>
          </div>

          {/* Album Cover & Meta */}
          <div className="relative z-10 flex gap-4">
            <CoverImage
              src={album.cover}
              title={album.title}
              className="w-28 h-28 rounded-2xl shadow-xl shrink-0 ring-1 ring-white/15"
            />
            <div className="flex-1 min-w-0 flex flex-col justify-between py-0.5">
              <div>
                <h1 className="text-[17px] font-extrabold leading-snug line-clamp-2">
                  {album.title}
                </h1>
                <p className="mt-1.5 text-xs text-white/70 truncate">
                  演播 / 作者：{album.narrator || album.author}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 mt-2">
                <span
                  className="px-2 py-0.5 rounded-full text-[10px] font-semibold text-white"
                  style={{ backgroundColor: album.sourceBadgeColor || '#FF5A26' }}
                >
                  {album.sourceName}
                </span>
                {album.category && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] bg-white/15 text-white/90">
                    {album.category}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Intro Description */}
          {album.description && (
            <div
              onClick={() => setExpandedDesc((v) => !v)}
              className="relative z-10 mt-4 text-[12px] leading-relaxed text-white/75 cursor-pointer"
            >
              <p className={expandedDesc ? '' : 'line-clamp-2'}>{album.description}</p>
            </div>
          )}

          {/* Action Buttons */}
          <div className="relative z-10 mt-5 flex items-center gap-2.5">
            <button
              type="button"
              disabled={loading || episodes.length === 0}
              onClick={handlePrimaryPlay}
              className="flex-1 h-11 rounded-full bg-gradient-to-r from-[#FF6D33] to-[#FF491A] text-white text-[14px] font-bold shadow-[0_6px_20px_rgba(255,90,38,0.4)] flex items-center justify-center gap-2 disabled:opacity-50 active:scale-[0.98] transition-transform"
            >
              <Play className="w-4 h-4 fill-white" />
              {savedProgress
                ? `续播：第 ${savedProgress.episodeIndex} 集`
                : '立即开始听书'}
            </button>

            <button
              type="button"
              onClick={() => toggleFavorite(album)}
              className={`h-11 px-4 rounded-full text-[13px] font-semibold inline-flex items-center gap-1.5 border transition-colors ${
                fav
                  ? 'bg-[#FF5A26]/20 border-[#FF6B3D] text-[#FF926B]'
                  : 'bg-white/10 border-white/15 text-white'
              }`}
            >
              <Heart className={`w-4 h-4 ${fav ? 'fill-current' : ''}`} />
              {fav ? '已收藏' : '书架'}
            </button>
          </div>
        </div>

        {/* Episodes Sheet Container */}
        <div className="bg-white rounded-t-3xl -mt-3 relative z-10 px-4 pt-4 min-h-[300px]">
          <div className="flex items-center justify-between pb-3 border-b border-gray-100">
            <h2 className="text-[15px] font-extrabold text-[#1A1C20] flex items-center gap-1.5">
              声音目录
              <span className="text-xs font-medium text-gray-400">
                ({episodes.length} 集)
              </span>
            </h2>
            <button
              type="button"
              onClick={() => setReverseOrder((v) => !v)}
              className="px-2.5 py-1 rounded-full bg-[#F3F4F6] text-[11px] font-medium text-[#4B5563] inline-flex items-center gap-1"
            >
              <ArrowUpDown className="w-3 h-3" />
              {reverseOrder ? '倒序' : '正序'}
            </button>
          </div>

          {loading ? (
            <div className="py-16 flex flex-col items-center gap-2.5 text-gray-400">
              <Loader2 className="w-6 h-6 animate-spin text-[#FF5A26]" />
              <span className="text-xs">正在解析数据源章节音频流...</span>
            </div>
          ) : error ? (
            <div className="py-12 flex flex-col items-center text-center gap-3 px-4">
              <AlertCircle className="w-8 h-8 text-red-400" />
              <p className="text-xs text-gray-500">{error}</p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={loadDetail}
                  className="px-4 py-1.5 rounded-full bg-gray-100 text-xs font-semibold text-gray-700"
                >
                  重试
                </button>
                <button
                  type="button"
                  onClick={openAlternatives}
                  className="px-4 py-1.5 rounded-full bg-[#FF5A26] text-xs font-semibold text-white"
                >
                  一键换源
                </button>
              </div>
            </div>
          ) : episodes.length === 0 ? (
            <div className="py-14 text-center text-xs text-gray-400 space-y-2">
              <p>该专辑暂未解析到可免费播放的音频章节</p>
              <button
                type="button"
                onClick={openAlternatives}
                className="px-4 py-1.5 rounded-full bg-[#FF5A26] text-white font-semibold"
              >
                搜索其他数据源
              </button>
            </div>
          ) : (
            <div className="divide-y divide-gray-100/80">
              {orderedEpisodes.map(({ ep, idx }) => {
                const isCurrent =
                  currentAlbum?.id === album.id && currentEpisode?.id === ep.id;
                return (
                  <button
                    key={ep.id}
                    type="button"
                    onClick={() => {
                      loadAndPlay(album, episodes, idx, 0);
                      setIsFullPlayerOpen(true);
                    }}
                    className={`w-full py-3.5 flex items-center gap-3 text-left transition-colors ${
                      isCurrent ? 'text-[#FF5A26]' : 'text-[#1E2025]'
                    }`}
                  >
                    <div className="w-7 text-center shrink-0">
                      {isCurrent && isPlaying ? (
                        <div className="inline-flex items-end gap-[2px] h-3.5">
                          <span className="w-[2.5px] h-full bg-[#FF5A26] rounded-full eq-bar-1 origin-bottom" />
                          <span className="w-[2.5px] h-full bg-[#FF5A26] rounded-full eq-bar-2 origin-bottom" />
                          <span className="w-[2.5px] h-full bg-[#FF5A26] rounded-full eq-bar-3 origin-bottom" />
                        </div>
                      ) : (
                        <span className="text-xs font-mono text-gray-400">
                          {ep.index}
                        </span>
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <p
                        className={`text-[14px] leading-snug line-clamp-2 ${
                          isCurrent ? 'font-bold text-[#FF5A26]' : 'font-medium'
                        }`}
                      >
                        {ep.title}
                      </p>
                      <div className="mt-1 flex items-center gap-2 text-[11px] text-gray-400">
                        {ep.duration > 0 && (
                          <span className="inline-flex items-center gap-0.5 font-mono">
                            <Headphones className="w-3 h-3" />
                            {formatTime(ep.duration)}
                          </span>
                        )}
                        {ep.pubDate && <span>{ep.pubDate.slice(0, 16)}</span>}
                      </div>
                    </div>

                    <div
                      className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
                        isCurrent ? 'bg-[#FFF1EB] text-[#FF5A26]' : 'bg-gray-100 text-gray-500'
                      }`}
                    >
                      <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Alternatives Switcher Modal */}
      {showAltModal && (
        <div
          className="absolute inset-0 z-40 bg-black/50 backdrop-blur-xs flex items-end"
          onClick={() => setShowAltModal(false)}
        >
          <div
            className="w-full max-h-[70%] bg-white rounded-t-3xl flex flex-col overflow-hidden animate-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
              <div>
                <h3 className="text-[15px] font-extrabold text-[#1A1C20]">多源一键换源</h3>
                <p className="text-[11px] text-gray-400 mt-0.5">自动在其他音源中匹配同名或相关有声书</p>
              </div>
              <button
                type="button"
                onClick={() => setShowAltModal(false)}
                className="p-1.5 rounded-full bg-gray-100 text-gray-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
              {loadingAlt ? (
                <div className="py-12 flex flex-col items-center gap-2 text-gray-400">
                  <Loader2 className="w-6 h-6 animate-spin text-[#FF5A26]" />
                  <span className="text-xs">正在跨源检索...</span>
                </div>
              ) : alternatives.length === 0 ? (
                <div className="py-10 text-center text-xs text-gray-400">
                  暂未在其他音源匹配到更多结果
                </div>
              ) : (
                alternatives.map((alt) => (
                  <button
                    key={alt.id}
                    type="button"
                    onClick={() => {
                      setShowAltModal(false);
                      onSwitchBook(alt);
                    }}
                    className="w-full flex items-center gap-3 p-2.5 rounded-2xl bg-[#F8F9FB] hover:bg-orange-50/60 text-left"
                  >
                    <CoverImage src={alt.cover} title={alt.title} className="w-14 h-14 rounded-xl shrink-0" />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <SourceBadge name={alt.sourceName} color={alt.sourceBadgeColor} size="xs" />
                        <span className="text-[13px] font-bold text-[#1A1C20] truncate">{alt.title}</span>
                      </div>
                      <p className="mt-1 text-[11px] text-gray-500 truncate">{alt.author}</p>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
