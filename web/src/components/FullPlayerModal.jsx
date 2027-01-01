import React, { useState, useEffect } from 'react';
import {
  ChevronDown,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  RotateCcw,
  RotateCw,
  ListMusic,
  Clock,
  Gauge,
  RefreshCw,
  Heart,
  Loader2,
  X,
  AlertCircle,
  Check,
  ArrowUpDown,
} from 'lucide-react';
import { usePlayer, PLAYBACK_RATES, SLEEP_OPTIONS } from '../store/PlayerContext.jsx';
import { useLibrary } from '../store/LibraryContext.jsx';
import { api, formatTime } from '../api/client.js';
import CoverImage from './CoverImage.jsx';
import SourceBadge from './SourceBadge.jsx';

export default function FullPlayerModal({ onSwitchAlbum }) {
  const {
    currentAlbum,
    episodes,
    currentIndex,
    currentEpisode,
    isPlaying,
    isBuffering,
    errorMsg,
    currentTime,
    duration,
    playbackRate,
    sleepMode,
    sleepRemainingSec,
    isFullPlayerOpen,
    setIsFullPlayerOpen,
    loadAndPlay,
    togglePlay,
    playNext,
    playPrev,
    seekTo,
    skipBy,
    changeRate,
    setSleepTimer,
  } = usePlayer();

  const { isFavorite, toggleFavorite } = useLibrary();

  const [sheet, setSheet] = useState(null); // null | 'chapters' | 'speed' | 'sleep' | 'sources'
  const [reverseOrder, setReverseOrder] = useState(false);
  const [alternatives, setAlternatives] = useState([]);
  const [loadingAlt, setLoadingAlt] = useState(false);
  const [draggingTime, setDraggingTime] = useState(null);

  useEffect(() => {
    if (sheet === 'sources' && currentAlbum) {
      setLoadingAlt(true);
      api
        .getAlternatives(currentAlbum.title, currentAlbum.sourceId)
        .then((res) => setAlternatives(res.items || []))
        .catch(() => setAlternatives([]))
        .finally(() => setLoadingAlt(false));
    }
  }, [sheet, currentAlbum]);

  if (!isFullPlayerOpen || !currentAlbum || !currentEpisode) return null;

  const fav = isFavorite(currentAlbum.id);
  const displayTime = draggingTime !== null ? draggingTime : currentTime;
  const maxDur = Math.max(duration || currentEpisode.duration || 1, 1);
  const progressPct = Math.min(100, (displayTime / maxDur) * 100);

  const orderedEpisodes = reverseOrder
    ? [...episodes].map((e, i) => ({ ep: e, origIdx: i })).reverse()
    : episodes.map((e, i) => ({ ep: e, origIdx: i }));

  const sleepLabel =
    sleepMode === 'episode'
      ? '本集后停'
      : sleepMode === 'timer'
      ? formatTime(sleepRemainingSec)
      : '定时';

  return (
    <div className="absolute inset-0 z-50 flex flex-col bg-[#14161C] text-white overflow-hidden animate-slide-up">
      {/* Blurred Ambient Cover Background */}
      {currentAlbum.cover && (
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <img
            src={currentAlbum.cover}
            alt=""
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover scale-125 blur-3xl opacity-35"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-[#14161C]/75 to-[#0D0F14]/95" />
        </div>
      )}

      {/* Top Bar */}
      <div className="relative z-10 flex items-center justify-between px-4 pt-[max(14px,env(safe-area-inset-top))] pb-3">
        <button
          type="button"
          onClick={() => setIsFullPlayerOpen(false)}
          className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center active:scale-90 transition-transform"
        >
          <ChevronDown className="w-5 h-5" />
        </button>

        <div className="flex-1 min-w-0 px-3 text-center">
          <p className="text-[13px] font-semibold truncate text-white/95">{currentAlbum.title}</p>
          <div className="mt-0.5 flex items-center justify-center gap-1.5">
            <span
              className="px-1.5 py-[1px] rounded-full text-[10px] font-medium"
              style={{
                backgroundColor: `${currentAlbum.sourceBadgeColor || '#FF5A26'}35`,
                color: '#FFD4C2',
              }}
            >
              来源：{currentAlbum.sourceName}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setSheet('sources')}
          className="px-2.5 h-8 rounded-full bg-white/12 hover:bg-white/20 text-[11px] font-semibold inline-flex items-center gap-1 active:scale-95 transition-all"
        >
          <RefreshCw className="w-3.5 h-3.5 text-[#FF8A54]" />
          换源
        </button>
      </div>

      {/* Main Cover & Title */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-7">
        {/* Vinyl Ring + Cover */}
        <div className="relative w-56 h-56 sm:w-60 sm:h-60 flex items-center justify-center">
          <div className="absolute inset-0 rounded-full bg-gradient-to-tr from-[#FF5A26]/30 via-white/5 to-[#FF9B54]/20 blur-xl" />
          <div
            className={`relative w-52 h-52 sm:w-56 sm:h-56 rounded-full p-3 bg-gradient-to-b from-[#2B2E38] to-[#111318] shadow-[0_20px_50px_rgba(0,0,0,0.6)] border border-white/10 ${
              isPlaying ? 'animate-vinyl-spin' : 'animate-vinyl-paused'
            }`}
          >
            <CoverImage
              src={currentAlbum.cover}
              title={currentAlbum.title}
              className="w-full h-full rounded-full"
            />
            <div className="absolute inset-0 m-auto w-9 h-9 rounded-full bg-[#181A20]/90 border-2 border-white/20" />
          </div>
        </div>

        <div className="mt-7 w-full text-center">
          <h2 className="text-[18px] font-bold leading-snug line-clamp-2 text-white">
            {currentEpisode.title}
          </h2>
          <p className="mt-1.5 text-[12px] text-white/60">
            演播：{currentAlbum.narrator || currentAlbum.author} · 第 {currentIndex + 1} / {episodes.length} 集
          </p>
        </div>

        {errorMsg && (
          <div className="mt-3 w-full px-3 py-2 rounded-xl bg-red-500/20 border border-red-400/30 text-[12px] text-red-200 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {errorMsg}
            </span>
            <button
              type="button"
              onClick={() => setSheet('sources')}
              className="px-2 py-0.5 rounded-md bg-white/15 text-white font-semibold shrink-0"
            >
              换源
            </button>
          </div>
        )}
      </div>

      {/* Progress & Playback Controls */}
      <div className="relative z-10 px-6 pb-[max(20px,env(safe-area-inset-bottom))]">
        {/* Slider */}
        <div>
          <input
            type="range"
            min={0}
            max={maxDur}
            value={displayTime}
            onChange={(e) => setDraggingTime(Number(e.target.value))}
            onMouseUp={(e) => {
              seekTo(Number(e.currentTarget.value));
              setDraggingTime(null);
            }}
            onTouchEnd={(e) => {
              seekTo(Number(e.currentTarget.value));
              setDraggingTime(null);
            }}
            className="w-full audio-range"
            style={{
              background: `linear-gradient(to right, #FF642D ${progressPct}%, rgba(255,255,255,0.22) ${progressPct}%)`,
              height: '4px',
              borderRadius: '9999px',
            }}
          />
          <div className="mt-1.5 flex items-center justify-between text-[11px] text-white/55 font-mono">
            <span>{formatTime(displayTime)}</span>
            <span>{formatTime(duration || currentEpisode.duration)}</span>
          </div>
        </div>

        {/* Main Transport Controls (-15s, Prev, Play/Pause, Next, +15s) */}
        <div className="mt-4 flex items-center justify-between">
          <button
            type="button"
            onClick={() => skipBy(-15)}
            className="flex flex-col items-center text-white/75 hover:text-white active:scale-90 transition-transform"
          >
            <RotateCcw className="w-5 h-5" />
            <span className="text-[10px] mt-0.5">15秒</span>
          </button>

          <button
            type="button"
            onClick={playPrev}
            disabled={currentIndex <= 0}
            className="p-2 text-white/90 disabled:opacity-35 active:scale-90 transition-transform"
          >
            <SkipBack className="w-7 h-7 fill-current" />
          </button>

          <button
            type="button"
            onClick={togglePlay}
            className="w-16 h-16 rounded-full bg-gradient-to-tr from-[#FF471A] to-[#FF7B3D] shadow-[0_8px_28px_rgba(255,90,38,0.5)] flex items-center justify-center active:scale-95 transition-transform"
          >
            {isBuffering ? (
              <Loader2 className="w-7 h-7 text-white animate-spin" />
            ) : isPlaying ? (
              <Pause className="w-7 h-7 text-white fill-white" />
            ) : (
              <Play className="w-7 h-7 text-white fill-white ml-1" />
            )}
          </button>

          <button
            type="button"
            onClick={playNext}
            disabled={currentIndex >= episodes.length - 1}
            className="p-2 text-white/90 disabled:opacity-35 active:scale-90 transition-transform"
          >
            <SkipForward className="w-7 h-7 fill-current" />
          </button>

          <button
            type="button"
            onClick={() => skipBy(15)}
            className="flex flex-col items-center text-white/75 hover:text-white active:scale-90 transition-transform"
          >
            <RotateCw className="w-5 h-5" />
            <span className="text-[10px] mt-0.5">15秒</span>
          </button>
        </div>

        {/* Utility Row: Speed / Sleep / Chapters / Favorite */}
        <div className="mt-6 grid grid-cols-4 gap-2 pt-3 border-t border-white/10">
          <button
            type="button"
            onClick={() => setSheet('speed')}
            className="flex flex-col items-center gap-1 text-white/75 hover:text-white"
          >
            <Gauge className="w-5 h-5" />
            <span className="text-[11px]">{playbackRate}x 倍速</span>
          </button>

          <button
            type="button"
            onClick={() => setSheet('sleep')}
            className={`flex flex-col items-center gap-1 ${
              sleepMode !== 'off' ? 'text-[#FF8547]' : 'text-white/75 hover:text-white'
            }`}
          >
            <Clock className="w-5 h-5" />
            <span className="text-[11px]">{sleepLabel}</span>
          </button>

          <button
            type="button"
            onClick={() => setSheet('chapters')}
            className="flex flex-col items-center gap-1 text-white/75 hover:text-white"
          >
            <ListMusic className="w-5 h-5" />
            <span className="text-[11px]">目录 ({episodes.length})</span>
          </button>

          <button
            type="button"
            onClick={() => toggleFavorite(currentAlbum)}
            className={`flex flex-col items-center gap-1 ${
              fav ? 'text-[#FF6B4A]' : 'text-white/75 hover:text-white'
            }`}
          >
            <Heart className={`w-5 h-5 ${fav ? 'fill-current' : ''}`} />
            <span className="text-[11px]">{fav ? '已收藏' : '收藏'}</span>
          </button>
        </div>
      </div>

      {/* Bottom Sheet Overlay */}
      {sheet && (
        <div
          className="absolute inset-0 z-20 bg-black/55 backdrop-blur-xs flex items-end"
          onClick={() => setSheet(null)}
        >
          <div
            className="w-full max-h-[72%] bg-[#1F222A] rounded-t-3xl flex flex-col overflow-hidden animate-slide-up border-t border-white/10"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
              <h3 className="text-[15px] font-bold text-white">
                {sheet === 'chapters' && `播放列表 (${episodes.length}集)`}
                {sheet === 'speed' && '选择播放倍速'}
                {sheet === 'sleep' && '定时关闭'}
                {sheet === 'sources' && '多源一键换源'}
              </h3>
              <div className="flex items-center gap-2">
                {sheet === 'chapters' && (
                  <button
                    type="button"
                    onClick={() => setReverseOrder((v) => !v)}
                    className="px-2.5 py-1 rounded-full bg-white/10 text-[11px] text-white/80 inline-flex items-center gap-1"
                  >
                    <ArrowUpDown className="w-3 h-3" />
                    {reverseOrder ? '倒序' : '正序'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSheet(null)}
                  className="p-1 rounded-full bg-white/10 text-white/70"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-3">
              {sheet === 'chapters' && (
                <div className="space-y-1.5">
                  {orderedEpisodes.map(({ ep, origIdx }) => {
                    const active = origIdx === currentIndex;
                    return (
                      <button
                        key={ep.id}
                        type="button"
                        onClick={() => {
                          loadAndPlay(currentAlbum, episodes, origIdx, 0);
                          setSheet(null);
                        }}
                        className={`w-full flex items-center justify-between gap-3 px-3.5 py-3 rounded-xl text-left transition-colors ${
                          active ? 'bg-[#FF5A26]/20 text-[#FF844D]' : 'hover:bg-white/5 text-white/85'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="text-xs font-mono opacity-60 w-7 shrink-0">
                            {String(ep.index).padStart(2, '0')}
                          </span>
                          <span className="text-[13px] font-medium truncate">{ep.title}</span>
                        </div>
                        {ep.duration > 0 && (
                          <span className="text-[11px] opacity-50 shrink-0 font-mono">
                            {formatTime(ep.duration)}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              {sheet === 'speed' && (
                <div className="grid grid-cols-3 gap-2.5 py-2">
                  {PLAYBACK_RATES.map((rate) => (
                    <button
                      key={rate}
                      type="button"
                      onClick={() => {
                        changeRate(rate);
                        setSheet(null);
                      }}
                      className={`py-3 rounded-2xl text-sm font-bold border transition-all ${
                        playbackRate === rate
                          ? 'bg-[#FF5A26] border-[#FF5A26] text-white'
                          : 'bg-white/5 border-white/10 text-white/80'
                      }`}
                    >
                      {rate}x
                    </button>
                  ))}
                </div>
              )}

              {sheet === 'sleep' && (
                <div className="space-y-2 py-1">
                  {SLEEP_OPTIONS.map((opt) => {
                    const selected =
                      (opt.key === 'off' && sleepMode === 'off') ||
                      (opt.key === 'episode' && sleepMode === 'episode');
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => {
                          setSleepTimer(opt.key);
                          setSheet(null);
                        }}
                        className={`w-full flex items-center justify-between px-4 py-3 rounded-xl text-sm font-medium ${
                          selected ? 'bg-[#FF5A26]/20 text-[#FF844D]' : 'bg-white/5 text-white/85'
                        }`}
                      >
                        <span>{opt.label}</span>
                        {selected && <Check className="w-4 h-4" />}
                      </button>
                    );
                  })}
                </div>
              )}

              {sheet === 'sources' && (
                <div className="space-y-2.5 pb-4">
                  <p className="text-xs text-white/55 px-1">
                    正在跨源自动检索与《{currentAlbum.title}》相关的其他数据源：
                  </p>
                  {loadingAlt ? (
                    <div className="py-10 flex flex-col items-center text-white/60 gap-2">
                      <Loader2 className="w-6 h-6 animate-spin text-[#FF642D]" />
                      <span className="text-xs">多源并发检索中...</span>
                    </div>
                  ) : alternatives.length === 0 ? (
                    <div className="py-8 text-center text-xs text-white/50">
                      暂未在其他已启用的数据源中找到同名专辑，可尝试在搜索页手动搜书或导入更多书源。
                    </div>
                  ) : (
                    alternatives.map((alt) => (
                      <button
                        key={alt.id}
                        type="button"
                        onClick={() => {
                          setSheet(null);
                          setIsFullPlayerOpen(false);
                          onSwitchAlbum(alt);
                        }}
                        className="w-full flex items-center gap-3 p-2.5 rounded-2xl bg-white/8 hover:bg-white/12 text-left"
                      >
                        <CoverImage src={alt.cover} title={alt.title} className="w-12 h-12 rounded-lg shrink-0" />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5">
                            <SourceBadge name={alt.sourceName} color={alt.sourceBadgeColor} size="xs" />
                            <span className="text-[13px] font-semibold text-white truncate">{alt.title}</span>
                          </div>
                          <p className="mt-1 text-[11px] text-white/60 truncate">
                            {alt.author} · {alt.playCountText || '点击切源'}
                          </p>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
