import React, { useState, useEffect } from 'react';
import { Search, Loader2 } from 'lucide-react';
import { api } from '../api/client.js';
import { ListBookCard } from '../components/BookCard.jsx';

const CATEGORIES = [
  { key: 'novel', label: '有声小说' },
  { key: 'pingshu', label: '评书相声' },
  { key: 'suspense', label: '悬疑推理' },
  { key: 'history', label: '历史人文' },
  { key: 'classic', label: '名著文学' },
  { key: 'business', label: '商业财经' },
  { key: 'english', label: '外语原版' },
];

export default function CategoryPage({ onSelectBook, onOpenSearch }) {
  const [selectedCat, setSelectedCat] = useState('novel');
  const [sources, setSources] = useState([]);
  const [selectedSource, setSelectedSource] = useState('');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .listSources()
      .then((res) => setSources((res.sources || []).filter((s) => s.enabled)))
      .catch(() => {});
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api
      .getCategory(selectedCat, selectedSource)
      .then((res) => {
        if (!cancelled) setItems(res.items || []);
      })
      .catch(() => {
        if (!cancelled) setItems([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedCat, selectedSource]);

  return (
    <div className="flex-1 flex flex-col bg-[#F6F7F9] overflow-hidden">
      {/* Header */}
      <div className="shrink-0 bg-white border-b border-gray-100 px-4 pt-[max(12px,env(safe-area-inset-top))] pb-3">
        <div className="flex items-center justify-between">
          <h1 className="text-[18px] font-extrabold text-[#1A1C20]">分类书城</h1>
          <button
            type="button"
            onClick={() => onOpenSearch('')}
            className="h-8 px-3 rounded-full bg-[#F3F4F6] text-xs text-[#6B7280] inline-flex items-center gap-1.5"
          >
            <Search className="w-3.5 h-3.5 text-[#FF5A26]" />
            搜索全网
          </button>
        </div>

        {/* Source Filter Pills */}
        <div className="mt-2.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => setSelectedSource('')}
            className={`px-3 py-1 rounded-full text-[11px] font-semibold shrink-0 transition-colors ${
              selectedSource === ''
                ? 'bg-[#FF5A26] text-white'
                : 'bg-[#F3F4F6] text-[#555B66]'
            }`}
          >
            全部音源
          </button>
          {sources.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setSelectedSource(s.id)}
              className={`px-3 py-1 rounded-full text-[11px] font-semibold shrink-0 transition-colors ${
                selectedSource === s.id
                  ? 'bg-[#FF5A26] text-white'
                  : 'bg-[#F3F4F6] text-[#555B66]'
              }`}
            >
              {s.shortName}
            </button>
          ))}
        </div>
      </div>

      {/* Split Category Rail + Book List */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Rail */}
        <aside className="w-[88px] shrink-0 bg-[#EFEFF3] overflow-y-auto py-2">
          {CATEGORIES.map((c) => {
            const active = selectedCat === c.key;
            return (
              <button
                key={c.key}
                type="button"
                onClick={() => setSelectedCat(c.key)}
                className={`relative w-full py-3.5 px-2 text-center text-[13px] transition-colors ${
                  active
                    ? 'bg-[#F6F7F9] text-[#FF5A26] font-bold'
                    : 'text-[#5A606B] font-medium'
                }`}
              >
                {active && (
                  <span className="absolute left-0 top-1/2 -translate-y-1/2 w-[3.5px] h-5 rounded-r-full bg-[#FF5A26]" />
                )}
                {c.label}
              </button>
            );
          })}
        </aside>

        {/* Right List */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
          {loading ? (
            <div className="py-20 flex flex-col items-center text-gray-400 gap-2">
              <Loader2 className="w-6 h-6 animate-spin text-[#FF5A26]" />
              <span className="text-xs">正在聚合多个数据源...</span>
            </div>
          ) : items.length === 0 ? (
            <div className="py-16 text-center text-xs text-gray-400">
              当前筛选条件下暂无结果，试试切换为「全部音源」
            </div>
          ) : (
            items.map((book) => (
              <ListBookCard key={book.id} book={book} onSelect={onSelectBook} />
            ))
          )}
        </div>
      </div>
    </div>
  );
}
