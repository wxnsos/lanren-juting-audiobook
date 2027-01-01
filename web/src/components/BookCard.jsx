import React from 'react';
import { Headphones, Play } from 'lucide-react';
import CoverImage from './CoverImage.jsx';
import SourceBadge from './SourceBadge.jsx';

export function GridBookCard({ book, onSelect }) {
  return (
    <button
      type="button"
      onClick={() => onSelect(book)}
      className="group text-left flex flex-col w-full active:scale-[0.97] transition-transform"
    >
      <div className="relative w-full aspect-square rounded-xl overflow-hidden shadow-xs bg-gray-100">
        <CoverImage
          src={book.cover}
          title={book.title}
          className="w-full h-full group-hover:scale-105 transition-transform duration-300"
        />
        {/* Source Pill top-left */}
        <span
          className="absolute top-1.5 left-1.5 px-1.5 py-[2px] rounded-md text-[9px] font-semibold text-white backdrop-blur-xs shadow-xs"
          style={{ backgroundColor: `${book.sourceBadgeColor || '#FF5A26'}DD` }}
        >
          {book.sourceName}
        </span>
        {/* Play count bottom bar */}
        {book.playCountText && (
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 via-black/30 to-transparent px-1.5 pt-4 pb-1 flex items-center justify-between text-white text-[10px]">
            <span className="inline-flex items-center gap-0.5 truncate">
              <Headphones className="w-2.5 h-2.5 shrink-0" />
              {book.playCountText}
            </span>
          </div>
        )}
      </div>
      <h3 className="mt-1.5 text-[13px] font-semibold text-[#1E2025] leading-snug line-clamp-2">
        {book.title}
      </h3>
      <p className="mt-0.5 text-[11px] text-[#8A8F99] truncate">{book.author}</p>
    </button>
  );
}

export function ListBookCard({ book, rank, onSelect }) {
  return (
    <button
      type="button"
      onClick={() => onSelect(book)}
      className="w-full flex items-center gap-3 p-2.5 rounded-2xl bg-white hover:bg-orange-50/40 active:scale-[0.99] transition-all text-left shadow-[0_1px_6px_rgba(15,23,42,0.04)] border border-gray-100/80"
    >
      {typeof rank === 'number' && (
        <div
          className={`w-6 text-center font-extrabold text-sm shrink-0 ${
            rank === 1
              ? 'text-[#FF471A]'
              : rank === 2
              ? 'text-[#FF7A26]'
              : rank === 3
              ? 'text-[#F59E0B]'
              : 'text-gray-400 text-xs font-semibold'
          }`}
        >
          {rank}
        </div>
      )}
      <div className="relative w-[74px] h-[74px] rounded-xl overflow-hidden shrink-0 shadow-xs">
        <CoverImage src={book.cover} title={book.title} className="w-full h-full" />
        <div className="absolute right-1 bottom-1 w-5 h-5 rounded-full bg-black/45 backdrop-blur-xs flex items-center justify-center">
          <Play className="w-2.5 h-2.5 text-white fill-white ml-0.5" />
        </div>
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-1.5">
          <h3 className="text-[14px] font-bold text-[#1A1C20] leading-snug line-clamp-1">
            {book.title}
          </h3>
          <SourceBadge name={book.sourceName} color={book.sourceBadgeColor} size="xs" className="shrink-0 mt-0.5" />
        </div>
        <p className="mt-1 text-[12px] text-[#7A7F8A] line-clamp-2 leading-relaxed">
          {book.description || `${book.category || '有声书'} · ${book.author}`}
        </p>
        <div className="mt-1.5 flex items-center gap-2 text-[11px] text-[#9AA0AC]">
          <span className="truncate max-w-[110px]">{book.author}</span>
          {book.playCountText && (
            <>
              <span>·</span>
              <span className="inline-flex items-center gap-0.5 text-[#FF5A26] font-medium">
                <Headphones className="w-3 h-3" />
                {book.playCountText}
              </span>
            </>
          )}
        </div>
      </div>
    </button>
  );
}
