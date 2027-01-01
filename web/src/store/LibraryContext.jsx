import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

const STORAGE_KEYS = {
  FAVORITES: 'lanren_favorites_v1',
  HISTORY: 'lanren_history_v1',
  SEARCH_HISTORY: 'lanren_search_history_v1',
  LISTEN_SECONDS: 'lanren_listen_seconds_v1',
};

function loadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

const LibraryContext = createContext(null);

export function LibraryProvider({ children }) {
  const [favorites, setFavorites] = useState(() => loadJson(STORAGE_KEYS.FAVORITES, []));
  const [history, setHistory] = useState(() => loadJson(STORAGE_KEYS.HISTORY, []));
  const [searchHistory, setSearchHistory] = useState(() => loadJson(STORAGE_KEYS.SEARCH_HISTORY, []));
  const [totalListenSeconds, setTotalListenSeconds] = useState(() =>
    Number(localStorage.getItem(STORAGE_KEYS.LISTEN_SECONDS) || 0)
  );

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.FAVORITES, JSON.stringify(favorites));
    } catch {}
  }, [favorites]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.HISTORY, JSON.stringify(history));
    } catch {}
  }, [history]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.SEARCH_HISTORY, JSON.stringify(searchHistory));
    } catch {}
  }, [searchHistory]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.LISTEN_SECONDS, String(totalListenSeconds));
    } catch {}
  }, [totalListenSeconds]);

  const isFavorite = useCallback(
    (bookId) => favorites.some((b) => b.id === bookId),
    [favorites]
  );

  const toggleFavorite = useCallback((book) => {
    if (!book?.id) return;
    setFavorites((prev) => {
      const exists = prev.some((b) => b.id === book.id);
      if (exists) return prev.filter((b) => b.id !== book.id);
      const compact = {
        id: book.id,
        rawId: book.rawId,
        sourceId: book.sourceId,
        sourceName: book.sourceName,
        sourceBadgeColor: book.sourceBadgeColor,
        title: book.title,
        author: book.author,
        narrator: book.narrator,
        cover: book.cover,
        description: book.description,
        category: book.category,
        tags: book.tags,
        episodeCount: book.episodeCount,
        playCountText: book.playCountText,
        feedUrl: book.feedUrl,
        addedAt: Date.now(),
      };
      return [compact, ...prev].slice(0, 100);
    });
  }, []);

  const recordProgress = useCallback((album, episode, position, duration) => {
    if (!album?.id || !episode?.id) return;
    setHistory((prev) => {
      const filtered = prev.filter((item) => item.album.id !== album.id);
      const entry = {
        album: {
          id: album.id,
          rawId: album.rawId,
          sourceId: album.sourceId,
          sourceName: album.sourceName,
          sourceBadgeColor: album.sourceBadgeColor,
          title: album.title,
          author: album.author,
          narrator: album.narrator,
          cover: album.cover,
          feedUrl: album.feedUrl,
          episodeCount: album.episodeCount,
        },
        episodeId: episode.id,
        episodeIndex: episode.index,
        episodeTitle: episode.title,
        position: Math.floor(position || 0),
        duration: Math.floor(duration || episode.duration || 0),
        updatedAt: Date.now(),
      };
      return [entry, ...filtered].slice(0, 60);
    });
  }, []);

  const getAlbumProgress = useCallback(
    (albumId) => history.find((h) => h.album.id === albumId) || null,
    [history]
  );

  const removeHistory = useCallback((albumId) => {
    setHistory((prev) => prev.filter((h) => h.album.id !== albumId));
  }, []);

  const addSearchTerm = useCallback((term) => {
    const t = term.trim();
    if (!t) return;
    setSearchHistory((prev) => [t, ...prev.filter((x) => x !== t)].slice(0, 12));
  }, []);

  const clearSearchHistory = useCallback(() => setSearchHistory([]), []);

  const addListenSeconds = useCallback((sec) => {
    setTotalListenSeconds((prev) => prev + sec);
  }, []);

  return (
    <LibraryContext.Provider
      value={{
        favorites,
        history,
        searchHistory,
        totalListenSeconds,
        isFavorite,
        toggleFavorite,
        recordProgress,
        getAlbumProgress,
        removeHistory,
        addSearchTerm,
        clearSearchHistory,
        addListenSeconds,
      }}
    >
      {children}
    </LibraryContext.Provider>
  );
}

export function useLibrary() {
  const ctx = useContext(LibraryContext);
  if (!ctx) throw new Error('useLibrary must be used within LibraryProvider');
  return ctx;
}
