import React, { useState, useEffect } from 'react';
import {
  Activity,
  Plus,
  Trash2,
  CheckCircle2,
  XCircle,
  Loader2,
  Globe,
  Code2,
  Rss,
  Headphones,
  BookMarked,
  Layers,
  X,
  Github,
} from 'lucide-react';
import { api, isNativeApp, getBackendUrl, setBackendUrl, shouldUseStandalone } from '../api/client.js';
import { useLibrary } from '../store/LibraryContext.jsx';

const LEGADO_SAMPLE = JSON.stringify(
  [
    {
      bookSourceName: '示例有声书源 (Legado)',
      bookSourceGroup: '有声书',
      bookSourceType: 1,
      bookSourceUrl: 'https://example-audiobook.org',
      searchUrl: '/search?q={{key}}&page={{page}}',
      ruleSearch: {
        bookList: 'class.book-item',
        name: 'tag.a.0@text',
        bookUrl: 'tag.a.0@href',
        author: 'class.author.0@text',
        coverUrl: 'tag.img.0@src',
      },
      ruleToc: {
        chapterList: 'class.chapter-list@tag.a',
        chapterName: 'text',
        chapterUrl: 'href',
      },
      ruleContent: {
        content: 'tag.audio.0@src',
      },
    },
  ],
  null,
  2
);

export default function ProfileSourcesPage() {
  const { favorites, history, totalListenSeconds } = useLibrary();

  const [sources, setSources] = useState([]);
  const [loading, setLoading] = useState(true);
  const [testingHealth, setTestingHealth] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [importTab, setImportTab] = useState('rss'); // 'rss' | 'legado' | 'url'
  const [rssName, setRssName] = useState('');
  const [rssUrl, setRssUrl] = useState('');
  const [legadoJson, setLegadoJson] = useState('');
  const [remoteUrl, setRemoteUrl] = useState('');
  const [backendInput, setBackendInput] = useState(() => getBackendUrl());
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState(null);

  const showToast = (text, ok = true) => {
    setToast({ text, ok });
    setTimeout(() => setToast(null), 3200);
  };

  const fetchSources = async () => {
    setLoading(true);
    try {
      const res = await api.listSources();
      setSources(res.sources || []);
    } catch (err) {
      showToast(err.message || '加载数据源失败', false);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSources();
  }, []);

  const handleToggle = async (source) => {
    try {
      const res = await api.toggleSource(source.id, !source.enabled);
      setSources((prev) => prev.map((s) => (s.id === source.id ? { ...s, ...res.source } : s)));
      showToast(`${source.shortName} 已${res.source.enabled ? '启用' : '停用'}`);
    } catch (err) {
      showToast(err.message, false);
    }
  };

  const handleHealthCheck = async () => {
    setTestingHealth(true);
    try {
      const res = await api.checkSourcesHealth();
      setSources(res.sources || []);
      const okCount = (res.sources || []).filter((s) => s.health?.ok).length;
      showToast(`测速完成：${okCount} / ${(res.sources || []).length} 个数据源响应正常`);
    } catch (err) {
      showToast(err.message || '测速失败', false);
    } finally {
      setTestingHealth(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.deleteSource(id);
      setSources((prev) => prev.filter((s) => s.id !== id));
      showToast('已删除自定义数据源');
    } catch (err) {
      showToast(err.message, false);
    }
  };

  const handleImportSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (importTab === 'rss') {
        await api.addCustomRss({ name: rssName || '自定义RSS', feedUrl: rssUrl });
        setRssName('');
        setRssUrl('');
        showToast('RSS 听书源添加成功！');
      } else if (importTab === 'legado') {
        const res = await api.importLegadoJson(legadoJson);
        setLegadoJson('');
        showToast(`成功导入 ${res.added?.length || 1} 个 Legado 有声书源！`);
      } else {
        const res = await api.importFromUrl(remoteUrl);
        setRemoteUrl('');
        showToast(`网络导入成功（新增 ${res.added?.length || 1} 个源）`);
      }
      setShowImport(false);
      fetchSources();
    } catch (err) {
      showToast(err.message || '导入失败', false);
    } finally {
      setSubmitting(false);
    }
  };

  const listenMinutes = Math.max(Math.round(totalListenSeconds / 60), history.length * 3);
  const enabledCount = sources.filter((s) => s.enabled).length;

  return (
    <div className="flex-1 flex flex-col bg-[#F6F7F9] overflow-hidden relative">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`absolute top-4 left-4 right-4 z-50 px-4 py-2.5 rounded-2xl text-xs font-semibold text-white shadow-lg flex items-center gap-2 ${
            toast.ok ? 'bg-[#1A1C20]' : 'bg-red-500'
          }`}
        >
          {toast.ok ? <CheckCircle2 className="w-4 h-4 text-emerald-400" /> : <XCircle className="w-4 h-4" />}
          <span>{toast.text}</span>
        </div>
      )}

      <div className="flex-1 overflow-y-auto pb-8">
        {/* Top Profile Card */}
        <div className="bg-gradient-to-br from-[#FF5420] via-[#FF672F] to-[#FF8547] text-white pt-[max(18px,env(safe-area-inset-top))] pb-6 px-4">
          <div className="flex items-center gap-3.5">
            <div className="w-14 h-14 rounded-2xl bg-white/20 backdrop-blur-xs flex items-center justify-center shadow-inner">
              <Headphones className="w-7 h-7 text-white" />
            </div>
            <div>
              <h1 className="text-[18px] font-extrabold">懒人聚听 · 多源引擎</h1>
              <p className="text-xs text-white/80 mt-0.5">
                融合 GitHub 开源听书生态 · 自动并发聚合多个数据源
              </p>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-3 gap-2.5">
            <div className="rounded-2xl bg-white/15 backdrop-blur-xs py-2.5 text-center">
              <div className="text-[18px] font-extrabold">{listenMinutes}</div>
              <div className="text-[11px] text-white/80 mt-0.5">听书分钟</div>
            </div>
            <div className="rounded-2xl bg-white/15 backdrop-blur-xs py-2.5 text-center">
              <div className="text-[18px] font-extrabold">{favorites.length}</div>
              <div className="text-[11px] text-white/80 mt-0.5 flex items-center justify-center gap-0.5">
                <BookMarked className="w-3 h-3" /> 书架收藏
              </div>
            </div>
            <div className="rounded-2xl bg-white/15 backdrop-blur-xs py-2.5 text-center">
              <div className="text-[18px] font-extrabold">
                {enabledCount}/{sources.length}
              </div>
              <div className="text-[11px] text-white/80 mt-0.5 flex items-center justify-center gap-0.5">
                <Layers className="w-3 h-3" /> 启用数据源
              </div>
            </div>
          </div>
        </div>

        {/* Data Sources Manager Section */}
        <div className="px-4 -mt-3 space-y-3">
          {/* Android / Server Mode Switch Card */}
          <div className="p-3.5 rounded-2xl bg-white shadow-[0_2px_12px_rgba(15,23,42,0.05)] border border-gray-100">
            <div className="flex items-center justify-between gap-2">
              <div className="text-[12px] font-bold text-[#1A1C20]">
                运行模式：{shouldUseStandalone() ? '手机独立直连（无需后端）' : getBackendUrl() ? '自定义聚合服务器' : '本地聚合后端'}
              </div>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#FFF1EB] text-[#FF5A26] font-semibold">
                {isNativeApp() ? 'Android App' : 'Web / PWA'}
              </span>
            </div>
            <div className="mt-2 flex items-center gap-2">
              <input
                type="url"
                value={backendInput}
                onChange={(e) => setBackendInput(e.target.value)}
                placeholder="可选：填入自建后端地址如 http://192.168.1.10:3001"
                className="flex-1 h-8 px-2.5 rounded-lg bg-gray-50 border border-gray-200 text-[11px] outline-none focus:border-[#FF5A26]"
              />
              <button
                type="button"
                onClick={() => {
                  setBackendUrl(backendInput);
                  showToast(backendInput.trim() ? '已切换至自定义聚合服务器' : '已切换为默认直连模式');
                  fetchSources();
                }}
                className="px-3 h-8 rounded-lg bg-[#1A1C20] text-white text-[11px] font-semibold shrink-0"
              >
                保存
              </button>
            </div>
          </div>

          {/* Action Toolbar */}
          <div className="p-3 rounded-2xl bg-white shadow-[0_2px_12px_rgba(15,23,42,0.05)] flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleHealthCheck}
              disabled={testingHealth}
              className="flex-1 h-10 rounded-xl bg-[#FFF1EB] text-[#FF5A26] text-[13px] font-bold inline-flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform disabled:opacity-60"
            >
              {testingHealth ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Activity className="w-4 h-4" />
              )}
              {testingHealth ? '并发测速中...' : '全源测速检测'}
            </button>

            <button
              type="button"
              onClick={() => setShowImport(true)}
              className="flex-1 h-10 rounded-xl bg-gradient-to-r from-[#FF6D33] to-[#FF491A] text-white text-[13px] font-bold inline-flex items-center justify-center gap-1.5 shadow-sm active:scale-[0.98] transition-transform"
            >
              <Plus className="w-4 h-4" />
              导入 RSS / 书源
            </button>
          </div>

          {/* Sources List */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between px-1 pt-1">
              <h2 className="text-[14px] font-extrabold text-[#1A1C20]">已接入的数据源引擎</h2>
              <span className="text-[11px] text-gray-400">支持实时开关与扩展</span>
            </div>

            {loading ? (
              <div className="py-12 flex justify-center">
                <Loader2 className="w-6 h-6 animate-spin text-[#FF5A26]" />
              </div>
            ) : (
              sources.map((src) => (
                <div
                  key={src.id}
                  className="p-3.5 rounded-2xl bg-white shadow-[0_1px_6px_rgba(15,23,42,0.04)] border border-gray-100"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: src.badgeColor }}
                        />
                        <h3 className="text-[14px] font-bold text-[#1A1C20] truncate">
                          {src.name}
                        </h3>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-gray-100 text-gray-500 font-medium">
                          {src.type === 'builtin'
                            ? '内置引擎'
                            : src.type === 'legado'
                            ? 'Legado JSON'
                            : 'RSS 订阅'}
                        </span>
                      </div>

                      <p className="mt-1.5 text-[11px] text-[#6B7280] leading-relaxed">
                        {src.description}
                      </p>

                      {src.githubRef && (
                        <div className="mt-1.5 inline-flex items-center gap-1 text-[10px] text-[#4B5563] bg-gray-50 px-2 py-0.5 rounded-md border border-gray-100">
                          <Github className="w-3 h-3 text-gray-500" />
                          <span>参考 / 协议：{src.githubRef}</span>
                        </div>
                      )}

                      {src.health && (
                        <div className="mt-2 flex items-center gap-2 text-[11px]">
                          <span
                            className={`inline-flex items-center gap-1 font-semibold ${
                              src.health.ok ? 'text-emerald-600' : 'text-amber-600'
                            }`}
                          >
                            {src.health.ok ? (
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            ) : (
                              <XCircle className="w-3.5 h-3.5" />
                            )}
                            {src.health.message}
                          </span>
                          <span className="text-gray-400 font-mono">{src.health.latencyMs}ms</span>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-col items-end gap-2 shrink-0">
                      {/* Toggle Switch */}
                      <button
                        type="button"
                        onClick={() => handleToggle(src)}
                        className={`w-11 h-6 rounded-full p-0.5 transition-colors ${
                          src.enabled ? 'bg-[#FF5A26]' : 'bg-gray-300'
                        }`}
                      >
                        <span
                          className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                            src.enabled ? 'translate-x-5' : 'translate-x-0'
                          }`}
                        />
                      </button>

                      {src.type !== 'builtin' && (
                        <button
                          type="button"
                          onClick={() => handleDelete(src.id)}
                          className="text-gray-400 hover:text-red-500 p-1"
                          title="删除此数据源"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Import Source Modal */}
      {showImport && (
        <div
          className="absolute inset-0 z-40 bg-black/50 backdrop-blur-xs flex items-end"
          onClick={() => setShowImport(false)}
        >
          <div
            className="w-full max-h-[84%] bg-white rounded-t-3xl flex flex-col overflow-hidden animate-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
              <h3 className="text-[16px] font-extrabold text-[#1A1C20]">导入扩展听书数据源</h3>
              <button
                type="button"
                onClick={() => setShowImport(false)}
                className="p-1.5 rounded-full bg-gray-100 text-gray-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Import Mode Tabs */}
            <div className="px-4 pt-3 flex gap-2">
              {[
                { key: 'rss', label: '播客 RSS', icon: Rss },
                { key: 'legado', label: 'Legado 书源 JSON', icon: Code2 },
                { key: 'url', label: 'GitHub 网络导入', icon: Globe },
              ].map((t) => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setImportTab(t.key)}
                    className={`flex-1 py-2 rounded-xl text-[12px] font-bold inline-flex items-center justify-center gap-1 border ${
                      importTab === t.key
                        ? 'bg-[#FFF1EB] border-[#FF5A26] text-[#FF5A26]'
                        : 'bg-gray-50 border-gray-200 text-gray-600'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {t.label}
                  </button>
                );
              })}
            </div>

            <form onSubmit={handleImportSubmit} className="p-4 space-y-3 overflow-y-auto">
              {importTab === 'rss' && (
                <>
                  <div>
                    <label className="block text-xs font-bold text-gray-700 mb-1">源名称</label>
                    <input
                      type="text"
                      required
                      value={rssName}
                      onChange={(e) => setRssName(e.target.value)}
                      placeholder="例如：故事FM / 评书播客"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 border border-gray-200 text-sm outline-none focus:border-[#FF5A26]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-700 mb-1">RSS XML 订阅地址</label>
                    <input
                      type="url"
                      required
                      value={rssUrl}
                      onChange={(e) => setRssUrl(e.target.value)}
                      placeholder="https://example.com/feed.xml"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 border border-gray-200 text-sm outline-none focus:border-[#FF5A26]"
                    />
                  </div>
                </>
              )}

              {importTab === 'legado' && (
                <>
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-gray-700">
                      粘贴 GitHub 开源阅读 (Legado) 有声书源 JSON
                    </label>
                    <button
                      type="button"
                      onClick={() => setLegadoJson(LEGADO_SAMPLE)}
                      className="text-[11px] font-semibold text-[#FF5A26]"
                    >
                      填入格式示例
                    </button>
                  </div>
                  <textarea
                    required
                    rows={7}
                    value={legadoJson}
                    onChange={(e) => setLegadoJson(e.target.value)}
                    placeholder='支持 bookSourceType: 1 的 JSON 数组或单个对象...'
                    className="w-full p-3 rounded-xl bg-gray-50 border border-gray-200 text-xs font-mono outline-none focus:border-[#FF5A26]"
                  />
                </>
              )}

              {importTab === 'url' && (
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    GitHub Raw 书源 JSON 链接或 RSS 订阅链接
                  </label>
                  <input
                    type="url"
                    required
                    value={remoteUrl}
                    onChange={(e) => setRemoteUrl(e.target.value)}
                    placeholder="https://raw.githubusercontent.com/.../audio-sources.json"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 border border-gray-200 text-sm outline-none focus:border-[#FF5A26]"
                  />
                  <p className="mt-1.5 text-[11px] text-gray-400">
                    会自动识别 Legado 有声书源（bookSourceType=1）或标准 Podcast RSS 订阅源。
                  </p>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-11 rounded-full bg-gradient-to-r from-[#FF6D33] to-[#FF491A] text-white text-sm font-bold shadow-md disabled:opacity-60 flex items-center justify-center gap-2"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                确认导入并立即生效
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
