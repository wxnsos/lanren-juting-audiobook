import React from 'react';

export default function SourceBadge({ name, color = '#FF5A26', size = 'sm', className = '' }) {
  const sizeCls =
    size === 'xs'
      ? 'text-[10px] px-1.5 py-[1px]'
      : 'text-[11px] px-2 py-0.5';

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full font-medium leading-tight whitespace-nowrap ${sizeCls} ${className}`}
      style={{
        backgroundColor: `${color}18`,
        color,
      }}
    >
      <span
        className="w-1.5 h-1.5 rounded-full shrink-0"
        style={{ backgroundColor: color }}
      />
      {name}
    </span>
  );
}
