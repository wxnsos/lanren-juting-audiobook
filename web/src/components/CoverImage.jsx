import React, { useState } from 'react';
import { Headphones } from 'lucide-react';

const GRADIENTS = [
  'from-[#FF7E3E] to-[#FF4A1C]',
  'from-[#F59E0B] to-[#EA580C]',
  'from-[#FB7185] to-[#E11D48]',
  'from-[#3B82F6] to-[#1D4ED8]',
  'from-[#10B981] to-[#047857]',
  'from-[#8B5CF6] to-[#6D28D9]',
];

export default function CoverImage({ src, alt = '', className = '', title = '' }) {
  const [failed, setFailed] = useState(false);

  const hash = (title || alt || 'book')
    .split('')
    .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const grad = GRADIENTS[hash % GRADIENTS.length];

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br ${grad} text-white select-none overflow-hidden ${className}`}
      >
        <Headphones className="w-7 h-7 opacity-85 mb-1" />
        {title && (
          <span className="px-2 text-[10px] font-semibold text-center leading-tight line-clamp-2 opacity-95">
            {title}
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt || title}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover bg-gray-100 ${className}`}
    />
  );
}
