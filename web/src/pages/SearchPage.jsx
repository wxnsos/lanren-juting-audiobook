import React, { useState, useEffect, useRef } from 'react';
import { ArrowLeft, Search, X, Trash2, Loader2, Flame } from 'lucide-react';
import { api } from '../api/client.js';
import { useLibrary } from '../store/LibraryContext.jsx';
import { ListBookCard } from '../components/BookCard.jsx';

const HOT_KEYWORDS = [
  '单田芳',
  '三国演义',
  '郭德纲',
  '悬疑推理',
  '红楼梦',
  '历史',
  '鬼故事',
  'Sherlock Holmes',
];

export default function SearchPage({ initialQuery = '', onBack, onSelectBook }) {
  const { searchHistory, addSearchTerm, clearSearchHistory } = useLibrary();
  const [query, setQuery] = useState(initialQuery);
  const [result, setResult] = useState(null);
  const [activeSourceFilter, setActiveSourceFilter] = useState('all');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const inputRef = useRef(null);

  const runSearch = async (term) => {
    const q = term.trim();
    if (!q) return;
    setQuery(q);
    addSearchTerm(q);
    setLoading(true);
    setError('');
    setActiveSourceFilter('all');
    try {
      const res = await api.search(q);
      setResult(res);
    } catch (err) {
      setError(err.message || '多源搜索失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialQuery) {
      runSearch(initialQuery);
    } else {
      inputRef.current?.focus();
    }
  }, [initialQuery]);

  const filteredItems =
    !result?.items
      ? []
      : activeSourceFilter === 'all'
      ? result.items
      : result.items.filter((b) => b.sourceId === activeSourceFilter);

  return (
    <div className="flex-1 flex flex-col bg-[#F6F7F9] overflow-hidden">
      {/* Top Search Bar */}
      <div className="shrink-0 bg-white border-b border-gray-100 px-3 pt-[max(12px,env(safe-area-inset-top))] pb-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            runSearch(query);
          }}
          className="flex items-center gap-2"
        >
          <button
            type="button"
            onClick={onBack}
            className="p-1.5 text-[#333842] active:scale-90 transition-transform"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          <div className="flex-1 flex items-center bg-[#F3F4F6] rounded-full px-3.5 h-9 gap-2">
            <Search className="w-4 h-4 text-[#FF5A26] shrink-0" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜书名、主播、评书，并发检索全网音源"
              className="flex-1 bg-transparent text-[13px] text-[#1A1C20] outline-none placeholder:text-gray-400"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setResult(null);
                  inputRef.current?.focus();
                }}
                className="text-gray-400"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <button
            type="submit"
            className="px-3.5 h-9 rounded-full bg-gradient-to-r from-[#FF6E35] to-[#FF4B1A] text-white text-[13px] font-bold shrink-0 active:scale-95 transition-transform"
          >
            搜索
          </button>
        </form>

        {/* Source Stats Filter Tabs */}
        {result && (
          <div className="mt-2.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => setActiveSourceFilter('all')}
              className={`px-3 py-1 rounded-full text-[11px] font-semibold shrink-0 ${
                activeSourceFilter === 'all'
                  ? 'bg-[#FF5A26] text-white'
                  : 'bg-[#F3F4F6] text-[#555B66]'
              }`}
            >
              全部 ({result.total})
            </button>
            {(result.sourceStats || []).map((st) => (
              <button
                key={st.sourceId}
                type="button"
                onClick={() => setActiveSourceFilter(st.sourceId)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-medium shrink-0 inline-flex items-center gap-1 ${
                  activeSourceFilter === st.sourceId
                    ? 'bg-[#1A1C20] text-white'
                    : st.status === 'ok'
                    ? 'bg-[#F3F4F6] text-[#4B5563]'
                    : 'bg-red-50 text-red-400'
                }`}
              >
                <span>{st.sourceName}</span>
                <span className="opacity-75">
                  {st.status === 'ok' ? `${st.count} · ${st.latencyMs}ms` : '超时'}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto px-4 py-4">
        {loading && (
          <div className="py-20 flex flex-col items-center gap-2.5 text-gray-500">
            <Loader2 className="w-7 h-7 animate-spin text-[#FF5A26]" />
            <p className="text-xs font-medium">正在并发检索多个数据源...</p>
          </div>
        )}

        {error && !loading && (
          <div className="p-4 rounded-2xl bg-white text-center text-sm text-red-500">{error}</div>
        )}

        {/* Default View: Hot Keywords & History */}
        {!loading && !result && (
          <div className="space-y-6">
            <div>
              <h3 className="text-[13px] font-bold text-[#1A1C20] flex items-center gap-1.5 mb-3">
                <Flame className="w-4 h-4 text-[#FF5A26]" />
                热门搜书
              </h3>
              <div className="flex flex-wrap gap-2">
                {HOT_KEYWORDS.map((kw) => (
                  <button
                    key={kw}
                    type="button"
                    onClick={() => runSearch(kw)}
                    className="px-3.5 py-1.5 rounded-full bg-white text-[12px] font-medium text-[#374151] shadow-[0_1px_4px_rgba(0,0,0,0.04)] active:scale-95 transition-transform"
                  >
                    {kw}
                  </button>
                ))}
              </div>
            </div>

            {searchHistory.length > 0 && (
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-[13px] font-bold text-[#1A1C20]">搜索历史</h3>
                  <button
                    type="button"
                    onClick={clearSearchHistory}
                    className="text-xs text-gray-400 inline-flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    清空
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {searchHistory.map((term) => (
                    <button
                      key={term}
                      type="button"
                      onClick={() => runSearch(term)}
                      className="px-3 py-1.5 rounded-full bg-gray-200/70 text-[12px] text-[#4B5563]"
                    >
                      {term}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Search Results */}
        {!loading && result && (
          <div className="space-y-2.5">
            {filteredItems.length === 0 ? (
              <div className="py-16 text-center text-xs text-gray-400">
                该筛选条件下没有找到匹配的有声书，换个关键词或点击「全部」看看
              </div>
            ) : (
              filteredItems.map((book) => (
                <ListBookCard key={book.id} book={book} onSelect={onSelectBook} />
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
