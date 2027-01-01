import React, { createContext, useContext, useState, useRef, useEffect, useCallback } from 'react';
import { useLibrary } from './LibraryContext.jsx';
import { shouldUseStandalone, getBackendUrl } from '../api/client.js';

const PlayerContext = createContext(null);

export const PLAYBACK_RATES = [0.75, 1.0, 1.25, 1.5, 1.75, 2.0];
export const SLEEP_OPTIONS = [
  { key: 'off', label: '不开启', minutes: 0 },
  { key: 'episode', label: '播完本集', minutes: -1 },
  { key: '15m', label: '15分钟后', minutes: 15 },
  { key: '30m', label: '30分钟后', minutes: 30 },
  { key: '60m', label: '60分钟后', minutes: 60 },
];

export function PlayerProvider({ children }) {
  const { recordProgress, addListenSeconds } = useLibrary();

  const audioRef = useRef(null);
  const proxyTriedRef = useRef(false);
  const lastSavedSecRef = useRef(0);

  const [currentAlbum, setCurrentAlbum] = useState(null);
  const [episodes, setEpisodes] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(-1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1.0);
  const [sleepMode, setSleepMode] = useState('off'); // 'off' | 'episode' | 'timer'
  const [sleepRemainingSec, setSleepRemainingSec] = useState(0);
  const [isFullPlayerOpen, setIsFullPlayerOpen] = useState(false);

  const currentEpisode = currentIndex >= 0 ? episodes[currentIndex] || null : null;

  // Create single persistent Audio element
  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'metadata';
    audioRef.current = audio;
    return () => {
      audio.pause();
      audio.src = '';
    };
  }, []);

  const loadAndPlay = useCallback(
    (album, episodeList, index, startPosition = 0) => {
      const audio = audioRef.current;
      if (!audio || !episodeList?.[index]) return;
      const ep = episodeList[index];

      setCurrentAlbum(album);
      setEpisodes(episodeList);
      setCurrentIndex(index);
      setErrorMsg('');
      setIsBuffering(true);
      setCurrentTime(startPosition || 0);
      setDuration(ep.duration || 0);
      proxyTriedRef.current = false;
      lastSavedSecRef.current = 0;

      const src = ep.audioUrl;
      audio.src = src;
      audio.playbackRate = playbackRate;

      const onCanPlay = () => {
        if (startPosition > 2 && startPosition < (audio.duration || Infinity) - 3) {
          try {
            audio.currentTime = startPosition;
          } catch {}
        }
        audio.removeEventListener('canplay', onCanPlay);
      };
      if (startPosition > 2) {
        audio.addEventListener('canplay', onCanPlay);
      }

      audio
        .play()
        .then(() => {
          setIsPlaying(true);
          setIsBuffering(false);
          recordProgress(album, ep, startPosition || 0, ep.duration || 0);
        })
        .catch((err) => {
          setIsBuffering(false);
          setIsPlaying(false);
          setErrorMsg(err?.name === 'NotAllowedError' ? '请再次点击播放按钮开始收听' : '音频加载受限，正在尝试代理或可点击换源');
        });
    },
    [playbackRate, recordProgress]
  );

  const playNext = useCallback(() => {
    if (!currentAlbum || currentIndex < 0) return;
    if (currentIndex + 1 < episodes.length) {
      loadAndPlay(currentAlbum, episodes, currentIndex + 1, 0);
    } else {
      setIsPlaying(false);
    }
  }, [currentAlbum, episodes, currentIndex, loadAndPlay]);

  const playPrev = useCallback(() => {
    if (!currentAlbum || currentIndex <= 0) return;
    loadAndPlay(currentAlbum, episodes, currentIndex - 1, 0);
  }, [currentAlbum, episodes, currentIndex, loadAndPlay]);

  const togglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !currentEpisode) return;
    if (audio.paused) {
      setErrorMsg('');
      audio
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => setErrorMsg('播放失败，请尝试切换其他数据源'));
    } else {
      audio.pause();
      setIsPlaying(false);
    }
  }, [currentEpisode]);

  const seekTo = useCallback((seconds) => {
    const audio = audioRef.current;
    if (!audio) return;
    const clamped = Math.max(0, Math.min(seconds, audio.duration || duration || 0));
    try {
      audio.currentTime = clamped;
      setCurrentTime(clamped);
    } catch {}
  }, [duration]);

  const skipBy = useCallback((deltaSeconds) => {
    const audio = audioRef.current;
    if (!audio) return;
    seekTo((audio.currentTime || 0) + deltaSeconds);
  }, [seekTo]);

  const changeRate = useCallback((rate) => {
    setPlaybackRate(rate);
    if (audioRef.current) {
      audioRef.current.playbackRate = rate;
    }
  }, []);

  const setSleepTimer = useCallback((optionKey) => {
    const opt = SLEEP_OPTIONS.find((o) => o.key === optionKey);
    if (!opt || opt.key === 'off') {
      setSleepMode('off');
      setSleepRemainingSec(0);
    } else if (opt.key === 'episode') {
      setSleepMode('episode');
      setSleepRemainingSec(0);
    } else {
      setSleepMode('timer');
      setSleepRemainingSec(opt.minutes * 60);
    }
  }, []);

  // Sleep timer countdown
  useEffect(() => {
    if (sleepMode !== 'timer' || sleepRemainingSec <= 0) return;
    const id = setInterval(() => {
      setSleepRemainingSec((prev) => {
        if (prev <= 1) {
          if (audioRef.current) audioRef.current.pause();
          setIsPlaying(false);
          setSleepMode('off');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [sleepMode, sleepRemainingSec]);

  // Audio event bindings
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const onTimeUpdate = () => {
      const t = audio.currentTime || 0;
      const d = audio.duration || currentEpisode?.duration || 0;
      setCurrentTime(t);
      if (d && !Number.isNaN(d) && Number.isFinite(d)) setDuration(d);

      // Persist progress every 5 seconds
      if (currentAlbum && currentEpisode && Math.abs(t - lastSavedSecRef.current) >= 5) {
        const diff = Math.min(10, Math.max(0, Math.floor(t - lastSavedSecRef.current)));
        if (diff > 0) addListenSeconds(diff);
        lastSavedSecRef.current = t;
        recordProgress(currentAlbum, currentEpisode, t, d);
      }
    };

    const onLoadedMetadata = () => {
      if (audio.duration && Number.isFinite(audio.duration)) {
        setDuration(audio.duration);
      }
    };

    const onWaiting = () => setIsBuffering(true);
    const onPlaying = () => {
      setIsBuffering(false);
      setIsPlaying(true);
      setErrorMsg('');
    };
    const onPause = () => setIsPlaying(false);

    const onEnded = () => {
      if (sleepMode === 'episode') {
        setIsPlaying(false);
        setSleepMode('off');
        return;
      }
      playNext();
    };

    const onError = () => {
      // Auto-retry once through backend audio proxy if backend is available
      if (
        !shouldUseStandalone() &&
        !proxyTriedRef.current &&
        currentEpisode?.audioUrl &&
        /^https?:\/\//i.test(currentEpisode.audioUrl)
      ) {
        proxyTriedRef.current = true;
        setIsBuffering(true);
        const base = getBackendUrl();
        const proxied = `${base}/api/audio-proxy?url=${encodeURIComponent(currentEpisode.audioUrl)}`;
        audio.src = proxied;
        audio.playbackRate = playbackRate;
        audio.play().catch(() => {
          setIsBuffering(false);
          setIsPlaying(false);
          setErrorMsg('该音源暂时无法播放，请点击「换源」切换其他数据源');
        });
        return;
      }
      setIsBuffering(false);
      setIsPlaying(false);
      setErrorMsg('音频加载失败，建议使用「一键换源」切换数据源');
    };

    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('loadedmetadata', onLoadedMetadata);
    audio.addEventListener('waiting', onWaiting);
    audio.addEventListener('playing', onPlaying);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('error', onError);

    return () => {
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('loadedmetadata', onLoadedMetadata);
      audio.removeEventListener('waiting', onWaiting);
      audio.removeEventListener('playing', onPlaying);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('error', onError);
    };
  }, [currentAlbum, currentEpisode, playbackRate, sleepMode, playNext, recordProgress, addListenSeconds]);

  // Browser / Mobile Lock-screen MediaSession integration
  useEffect(() => {
    if (!('mediaSession' in navigator) || !currentAlbum || !currentEpisode) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: currentEpisode.title,
        artist: currentAlbum.narrator || currentAlbum.author,
        album: currentAlbum.title,
        artwork: currentAlbum.cover ? [{ src: currentAlbum.cover, sizes: '512x512' }] : [],
      });
      navigator.mediaSession.setActionHandler('play', togglePlay);
      navigator.mediaSession.setActionHandler('pause', togglePlay);
      navigator.mediaSession.setActionHandler('previoustrack', playPrev);
      navigator.mediaSession.setActionHandler('nexttrack', playNext);
      navigator.mediaSession.setActionHandler('seekbackward', () => skipBy(-15));
      navigator.mediaSession.setActionHandler('seekforward', () => skipBy(15));
    } catch {}
  }, [currentAlbum, currentEpisode, togglePlay, playPrev, playNext, skipBy]);

  return (
    <PlayerContext.Provider
      value={{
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
      }}
    >
      {children}
    </PlayerContext.Provider>
  );
}

export function usePlayer() {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error('usePlayer must be used within PlayerProvider');
  return ctx;
}
