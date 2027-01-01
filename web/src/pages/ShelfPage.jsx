import React, { useState } from 'react';
import { BookMarked, Clock, Play, Trash2, Compass } from 'lucide-react';
import { useLibrary } from '../store/LibraryContext.jsx';
import { formatTime } from '../api/client.js';
import CoverImage from '../components/CoverImage.jsx';
import SourceBadge from '../components/SourceBadge.jsx';

export default function ShelfPage({ onSelectBook, onGoDiscover }) {
  const { favorites, history, toggleFavorite, removeHistory } = useLibrary();
  const [subTab, setSubTab] = useState('favorites'); // 'favorites' | 'history'

  return (
    <div className="flex-1 flex flex-col bg-[#F6F7F9] overflow-hidden">
      {/* Header */}
      <div className="shrink-0 bg-gradient-to-r from-[#FF5420] to-[#FF763C] text-white pt-[max(14px,env(safe-area-inset-top))] pb-3 px-4">
        <h1 className="text-[19px] font-extrabold">我的书架</h1>
        <div className="mt-3 flex items-center gap-2 bg-white/18 p-1 rounded-full">
          <button
            type="button"
            onClick={() => setSubTab('favorites')}
            className={`flex-1 py-1.5 rounded-full text-[13px] font-bold transition-all ${
              subTab === 'favorites' ? 'bg-white text-[#FF5A26] shadow-xs' : 'text-white/90'
            }`}
          >
            我的收藏 ({favorites.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('history')}
            className={`flex-1 py-1.5 rounded-full text-[13px] font-bold transition-all ${
              subTab === 'history' ? 'bg-white text-[#FF5A26] shadow-xs' : 'text-white/90'
            }`}
          >
            最近收听 ({history.length})
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-4">
        {subTab === 'favorites' ? (
          favorites.length === 0 ? (
            <div className="py-20 flex flex-col items-center text-center text-gray-400">
              <BookMarked className="w-12 h-12 text-gray-300 mb-3" />
              <p className="text-sm font-semibold text-gray-500">书架空空如也</p>
              <p className="text-xs mt-1">去发现你喜欢的有声小说、评书与播客吧</p>
              <button
                type="button"
                onClick={onGoDiscover}
                className="mt-4 px-5 py-2 rounded-full bg-gradient-to-r from-[#FF6D33] to-[#FF4B1A] text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Compass className="w-4 h-4" />
                去首页逛逛
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-3.5">
              {favorites.map((book) => (
                <div key={book.id} className="relative group">
                  <button
                    type="button"
                    onClick={() => onSelectBook(book)}
                    className="w-full text-left"
                  >
                    <div className="relative aspect-square rounded-xl overflow-hidden shadow-xs">
                      <CoverImage src={book.cover} title={book.title} className="w-full h-full" />
                      <span
                        className="absolute top-1.5 left-1.5 px-1.5 py-[1px] rounded text-[9px] font-semibold text-white"
                        style={{ backgroundColor: `${book.sourceBadgeColor || '#FF5A26'}DD` }}
                      >
                        {book.sourceName}
                      </span>
                    </div>
                    <h3 className="mt-1.5 text-[12px] font-bold text-[#1A1C20] line-clamp-2 leading-snug">
                      {book.title}
                    </h3>
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleFavorite(book)}
                    title="移出书架"
                    className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/50 text-white flex items-center justify-center opacity-85 hover:bg-red-500"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )
        ) : history.length === 0 ? (
          <div className="py-20 flex flex-col items-center text-center text-gray-400">
            <Clock className="w-12 h-12 text-gray-300 mb-3" />
            <p className="text-sm font-semibold text-gray-500">还没有收听记录</p>
            <p className="text-xs mt-1">每次播放都会自动记录断点，方便下次续听</p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {history.map((item) => {
              const pct =
                item.duration > 0
                  ? Math.min(100, Math.round((item.position / item.duration) * 100))
                  : 0;
              return (
                <div
                  key={item.album.id}
                  onClick={() => onSelectBook(item.album)}
                  className="p-3 rounded-2xl bg-white shadow-[0_1px_6px_rgba(15,23,42,0.04)] flex items-center gap-3 cursor-pointer active:scale-[0.99] transition-transform"
                >
                  <CoverImage
                    src={item.album.cover}
                    title={item.album.title}
                    className="w-16 h-16 rounded-xl shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-[14px] font-bold text-[#1A1C20] truncate">
                        {item.album.title}
                      </h3>
                      <SourceBadge
                        name={item.album.sourceName}
                        color={item.album.sourceBadgeColor}
                        size="xs"
                      />
                    </div>
                    <p className="mt-1 text-[12px] text-[#555B66] truncate">
                      上次听到：第 {item.episodeIndex} 集 · {item.episodeTitle}
                    </p>
                    <div className="mt-2 flex items-center gap-2">
                      <div className="flex-1 h-1.5 rounded-full bg-gray-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#FF5A26]"
                          style={{ width: `${Math.max(pct, 4)}%` }}
                        />
                      </div>
                      <span className="text-[10px] font-mono text-gray-400 shrink-0">
                        {formatTime(item.position)}
                        {item.duration > 0 ? ` / ${formatTime(item.duration)}` : ''}
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-col items-center gap-1.5 shrink-0">
                    <div className="w-8 h-8 rounded-full bg-[#FFF1EB] text-[#FF5A26] flex items-center justify-center">
                      <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        removeHistory(item.album.id);
                      }}
                      className="text-gray-300 hover:text-red-400 p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
