import React, { useState, useEffect } from 'react';
import {
  Search,
  Flame,
  Sparkles,
  BookOpen,
  Compass,
  Radio,
  Layers,
  ChevronRight,
  RefreshCw,
  Headphones,
} from 'lucide-react';
import { api } from '../api/client.js';
import { GridBookCard, ListBookCard } from '../components/BookCard.jsx';
import CoverImage from '../components/CoverImage.jsx';

const TOP_TABS = [
  { key: 'recommend', label: '推荐' },
  { key: 'novel', label: '有声小说' },
  { key: 'pingshu', label: '评书相声' },
  { key: 'suspense', label: '悬疑推理' },
  { key: 'history', label: '历史人文' },
  { key: 'classic', label: '经典名著' },
  { key: 'english', label: '外语原版' },
];

const QUICK_ICONS = [
  { key: 'rank', label: '热播榜', icon: Flame, bg: 'from-[#FF6B35] to-[#FF471A]', action: 'tab', target: 'novel' },
  { key: 'pingshu', label: '评书戏曲', icon: Radio, bg: 'from-[#F59E0B] to-[#D97706]', action: 'tab', target: 'pingshu' },
  { key: 'suspense', label: '悬疑推理', icon: Compass, bg: 'from-[#8B5CF6] to-[#6D28D9]', action: 'tab', target: 'suspense' },
  { key: 'classic', label: '公版名著', icon: BookOpen, bg: 'from-[#10B981] to-[#059669]', action: 'tab', target: 'classic' },
  { key: 'sources', label: '多源管理', icon: Layers, bg: 'from-[#3B82F6] to-[#2563EB]', action: 'nav', target: 'profile' },
];

export default function HomePage({ onOpenSearch, onSelectBook, onNavigateTab }) {
  const [activeSubTab, setActiveSubTab] = useState('recommend');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [bannerIdx, setBannerIdx] = useState(0);

  const loadFeed = async (tab) => {
    setLoading(true);
    setError('');
    try {
      const res = await api.getHome(tab);
      setData(res);
      setBannerIdx(0);
    } catch (err) {
      setError(err.message || '加载失败，请检查网络连接');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFeed(activeSubTab);
  }, [activeSubTab]);

  // Auto rotate banner
  useEffect(() => {
    const count = data?.banners?.length || 0;
    if (count <= 1) return;
    const t = setInterval(() => setBannerIdx((i) => (i + 1) % count), 4500);
    return () => clearInterval(t);
  }, [data?.banners?.length]);

  const okSources = (data?.sourceStats || []).filter((s) => s.status === 'ok' && s.count > 0);
  const activeBanner = data?.banners?.[bannerIdx];

  return (
    <div className="flex-1 overflow-y-auto bg-[#F6F7F9] pb-6">
      {/* Lanren Tingshu Signature Warm Orange Header */}
      <div className="sticky top-0 z-20 bg-gradient-to-b from-[#FF5420] via-[#FF662E] to-[#FF763C] text-white pt-[max(12px,env(safe-area-inset-top))] pb-2.5 px-4 shadow-sm">
        {/* Top Row: Brand + Search Pill */}
        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-1.5 shrink-0">
            <div className="w-7 h-7 rounded-xl bg-white/20 backdrop-blur-xs flex items-center justify-center">
              <Headphones className="w-4 h-4 text-white" />
            </div>
            <span className="font-extrabold text-[16px] tracking-tight">懒人聚听</span>
          </div>

          <button
            type="button"
            onClick={() => onOpenSearch('')}
            className="flex-1 h-9 rounded-full bg-white/95 text-[#8A909E] px-3.5 flex items-center gap-2 text-[13px] shadow-xs active:scale-[0.99] transition-transform"
          >
            <Search className="w-4 h-4 text-[#FF5A26] shrink-0" />
            <span className="truncate">搜书名、评书、主播 · 多源聚合</span>
          </button>
        </div>

        {/* Sub-channel Horizontal Tabs */}
        <div className="mt-2.5 flex items-center gap-4 overflow-x-auto no-scrollbar pb-0.5">
          {TOP_TABS.map((t) => {
            const active = activeSubTab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setActiveSubTab(t.key)}
                className={`relative shrink-0 pb-1 text-[14px] transition-all ${
                  active ? 'font-extrabold text-white scale-105' : 'font-medium text-white/80'
                }`}
              >
                {t.label}
                {active && (
                  <span className="absolute left-1/2 -translate-x-1/2 bottom-0 w-4 h-[3px] rounded-full bg-white" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Live Multi-source Status Strip */}
      {okSources.length > 0 && (
        <div className="px-4 pt-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#FF5A26] shrink-0">
              <Sparkles className="w-3.5 h-3.5" />
              已聚合 {okSources.length} 个实时音源:
            </span>
            {okSources.map((s) => (
              <span
                key={s.sourceId}
                className="px-2 py-0.5 rounded-full bg-white text-[10px] text-[#555B66] border border-gray-200/80 shrink-0"
              >
                {s.sourceName} ({s.count})
              </span>
            ))}
          </div>
          <button
            type="button"
            onClick={() => loadFeed(activeSubTab)}
            className="p-1 text-gray-400 hover:text-[#FF5A26] shrink-0"
            title="刷新多源数据"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#FF5A26]' : ''}`} />
          </button>
        </div>
      )}

      {/* Error State */}
      {error && !loading && (
        <div className="mx-4 mt-4 p-4 rounded-2xl bg-white border border-red-100 text-center">
          <p className="text-sm text-red-500 font-medium">{error}</p>
          <button
            type="button"
            onClick={() => loadFeed(activeSubTab)}
            className="mt-2.5 px-4 py-1.5 rounded-full bg-[#FF5A26] text-white text-xs font-semibold"
          >
            重新拉取多源数据
          </button>
        </div>
      )}

      {/* Loading Skeleton */}
      {loading && (
        <div className="px-4 pt-3 space-y-4 animate-pulse">
          <div className="h-36 rounded-2xl bg-gray-200/80" />
          <div className="grid grid-cols-5 gap-2">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="flex flex-col items-center gap-1.5">
                <div className="w-11 h-11 rounded-2xl bg-gray-200" />
                <div className="w-10 h-2.5 rounded bg-gray-200" />
              </div>
            ))}
          </div>
          <div className="grid grid-cols-3 gap-3">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="space-y-1.5">
                <div className="aspect-square rounded-xl bg-gray-200" />
                <div className="h-3 rounded bg-gray-200 w-4/5" />
              </div>
            ))}
          </div>
        </div>
      )}

      {!loading && data && (
        <div className="px-4 pt-3 space-y-5">
          {/* Hero Banner Carousel */}
          {activeBanner && (
            <div
              onClick={() => onSelectBook(activeBanner.book)}
              className="relative h-36 rounded-2xl overflow-hidden shadow-[0_8px_24px_rgba(255,90,38,0.16)] cursor-pointer bg-gradient-to-r from-[#22252F] to-[#3A2824]"
            >
              {activeBanner.cover && (
                <img
                  src={activeBanner.cover}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover opacity-35 blur-md scale-110"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-r from-black/75 via-black/50 to-transparent" />
              <div className="relative h-full p-4 flex items-center justify-between gap-3">
                <div className="flex-1 min-w-0 text-white">
                  <span className="inline-block px-2 py-0.5 rounded-full bg-[#FF5A26] text-[10px] font-bold">
                    {activeBanner.badge}
                  </span>
                  <h2 className="mt-2 text-[16px] font-extrabold leading-snug line-clamp-2">
                    {activeBanner.title}
                  </h2>
                  <p className="mt-1 text-[11px] text-white/75 truncate">{activeBanner.subtitle}</p>
                </div>
                <CoverImage
                  src={activeBanner.cover}
                  title={activeBanner.title}
                  className="w-24 h-24 rounded-xl shadow-lg shrink-0 ring-2 ring-white/25"
                />
              </div>

              {/* Carousel Dots */}
              {data.banners.length > 1 && (
                <div className="absolute bottom-2.5 left-4 flex items-center gap-1.5">
                  {data.banners.map((b, idx) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setBannerIdx(idx);
                      }}
                      className={`h-1.5 rounded-full transition-all ${
                        idx === bannerIdx ? 'w-4 bg-[#FF6E38]' : 'w-1.5 bg-white/45'
                      }`}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 5-Icon King-Kong Grid */}
          <div className="grid grid-cols-5 gap-2 bg-white rounded-2xl py-3.5 px-2 shadow-[0_2px_10px_rgba(15,23,42,0.03)]">
            {QUICK_ICONS.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    if (item.action === 'nav') onNavigateTab(item.target);
                    else setActiveSubTab(item.target);
                  }}
                  className="flex flex-col items-center gap-1.5 active:scale-95 transition-transform"
                >
                  <div
                    className={`w-11 h-11 rounded-2xl bg-gradient-to-br ${item.bg} text-white flex items-center justify-center shadow-sm`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="text-[11px] font-medium text-[#373C47]">{item.label}</span>
                </button>
              );
            })}
          </div>

          {/* Section 1: 猜你喜欢 (3-Column Lanren Grid) */}
          {data.recommended?.length > 0 && (
            <section>
              <div className="flex items-center justify-between mb-2.5">
                <h3 className="text-[16px] font-extrabold text-[#1A1C20] flex items-center gap-1.5">
                  <span className="w-1 h-4 rounded-full bg-[#FF5A26]" />
                  {activeSubTab === 'recommend' ? '猜你喜欢 · 多源精选' : '多源实时聚合'}
                </h3>
                <button
                  type="button"
                  onClick={() => onNavigateTab('category')}
                  className="text-[12px] text-[#8A8F99] inline-flex items-center"
                >
                  更多 <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-3 gap-3">
                {data.recommended.slice(0, 9).map((book) => (
                  <GridBookCard key={book.id} book={book} onSelect={onSelectBook} />
                ))}
              </div>
            </section>
          )}

          {/* Section 2: 经典评书相声 (Horizontal Shelf on Recommend tab) */}
          {activeSubTab === 'recommend' && data.pingshu?.length > 0 && (
            <section>
              <div className="flex items-center justify-between mb-2.5">
                <h3 className="text-[16px] font-extrabold text-[#1A1C20] flex items-center gap-1.5">
                  <span className="w-1 h-4 rounded-full bg-[#F59E0B]" />
                  评书相声 · 经典必听
                </h3>
                <button
                  type="button"
                  onClick={() => setActiveSubTab('pingshu')}
                  className="text-[12px] text-[#8A8F99] inline-flex items-center"
                >
                  全部 <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1">
                {data.pingshu.map((book) => (
                  <div key={book.id} className="w-28 shrink-0">
                    <GridBookCard book={book} onSelect={onSelectBook} />
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Section 3: 热门榜单 (Ranked List) */}
          {data.hotRank?.length > 0 && (
            <section>
              <div className="flex items-center justify-between mb-2.5">
                <h3 className="text-[16px] font-extrabold text-[#1A1C20] flex items-center gap-1.5">
                  <span className="w-1 h-4 rounded-full bg-[#FF471A]" />
                  全网聚合热播榜
                </h3>
                <span className="text-[11px] text-[#FF5A26] bg-[#FFF1EB] px-2 py-0.5 rounded-full font-semibold">
                  实时拉取
                </span>
              </div>
              <div className="space-y-2.5">
                {data.hotRank.slice(0, 6).map((book, idx) => (
                  <ListBookCard
                    key={`rank-${book.id}`}
                    book={book}
                    rank={idx + 1}
                    onSelect={onSelectBook}
                  />
                ))}
              </div>
            </section>
          )}

          {/* Section 4: 悬疑专区 */}
          {activeSubTab === 'recommend' && data.suspense?.length > 0 && (
            <section>
              <div className="flex items-center justify-between mb-2.5">
                <h3 className="text-[16px] font-extrabold text-[#1A1C20] flex items-center gap-1.5">
                  <span className="w-1 h-4 rounded-full bg-[#8B5CF6]" />
                  悬疑推理 · 深夜必听
                </h3>
              </div>
              <div className="grid grid-cols-3 gap-3">
                {data.suspense.slice(0, 6).map((book) => (
                  <GridBookCard key={`sus-${book.id}`} book={book} onSelect={onSelectBook} />
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
