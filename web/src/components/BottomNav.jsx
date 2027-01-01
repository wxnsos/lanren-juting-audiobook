import React from 'react';
import { Home, LayoutGrid, BookMarked, User, Play, Pause, Disc3 } from 'lucide-react';
import { usePlayer } from '../store/PlayerContext.jsx';
import CoverImage from './CoverImage.jsx';

const LEFT_TABS = [
  { key: 'home', label: '首页', icon: Home },
  { key: 'category', label: '分类', icon: LayoutGrid },
];

const RIGHT_TABS = [
  { key: 'shelf', label: '书架', icon: BookMarked },
  { key: 'profile', label: '我的', icon: User },
];

export default function BottomNav({ activeTab, onChangeTab }) {
  const { currentAlbum, isPlaying, setIsFullPlayerOpen, togglePlay } = usePlayer();

  const handleCenterClick = () => {
    if (currentAlbum) {
      setIsFullPlayerOpen(true);
    } else {
      onChangeTab('home');
    }
  };

  return (
    <nav className="shrink-0 relative bg-white/95 backdrop-blur-md border-t border-gray-100 px-2 pt-1.5 pb-[max(8px,env(safe-area-inset-bottom))] z-30 shadow-[0_-4px_20px_rgba(0,0,0,0.04)]">
      <div className="grid grid-cols-5 items-end">
        {LEFT_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => onChangeTab(tab.key)}
              className={`flex flex-col items-center justify-center py-1 gap-0.5 transition-colors ${
                active ? 'text-[#FF5A26]' : 'text-[#8C919C]'
              }`}
            >
              <Icon className={`w-[22px] h-[22px] ${active ? 'stroke-[2.4]' : 'stroke-[1.9]'}`} />
              <span className={`text-[10px] ${active ? 'font-bold' : 'font-medium'}`}>{tab.label}</span>
            </button>
          );
        })}

        {/* Classic Lanren Tingshu Center Elevated Spinning Player Disc */}
        <div className="flex flex-col items-center justify-center relative -mt-5">
          <button
            type="button"
            onClick={handleCenterClick}
            title={currentAlbum ? `正在听：${currentAlbum.title}` : '打开播放器'}
            className="relative w-[54px] h-[54px] rounded-full p-[3px] bg-gradient-to-tr from-[#FF471A] via-[#FF6F36] to-[#FFA057] shadow-[0_6px_18px_rgba(255,90,38,0.42)] active:scale-95 transition-transform"
          >
            <div className="w-full h-full rounded-full bg-white p-[2px] overflow-hidden relative flex items-center justify-center">
              {currentAlbum ? (
                <>
                  <div
                    className={`w-full h-full rounded-full overflow-hidden ${
                      isPlaying ? 'animate-vinyl-spin' : 'animate-vinyl-paused'
                    }`}
                  >
                    <CoverImage
                      src={currentAlbum.cover}
                      title={currentAlbum.title}
                      className="w-full h-full"
                    />
                  </div>
                  <div className="absolute inset-0 bg-black/20 flex items-center justify-center rounded-full">
                    {isPlaying ? (
                      <div className="flex items-end gap-[2px] h-3.5">
                        <span className="w-[2.5px] h-full bg-white rounded-full eq-bar-1 origin-bottom" />
                        <span className="w-[2.5px] h-full bg-white rounded-full eq-bar-2 origin-bottom" />
                        <span className="w-[2.5px] h-full bg-white rounded-full eq-bar-3 origin-bottom" />
                      </div>
                    ) : (
                      <Play className="w-4 h-4 text-white fill-white ml-0.5" />
                    )}
                  </div>
                </>
              ) : (
                <div className="w-full h-full rounded-full bg-gradient-to-br from-[#FF7A38] to-[#FF4A1C] flex items-center justify-center text-white">
                  <Disc3 className="w-6 h-6" />
                </div>
              )}
            </div>
          </button>
          {currentAlbum && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                togglePlay();
              }}
              className="mt-0.5 text-[10px] font-semibold text-[#FF5A26] inline-flex items-center gap-0.5"
            >
              {isPlaying ? <Pause className="w-2.5 h-2.5" /> : <Play className="w-2.5 h-2.5" />}
              {isPlaying ? '播放中' : '已暂停'}
            </button>
          )}
          {!currentAlbum && (
            <span className="mt-0.5 text-[10px] font-medium text-[#8C919C]">正在听</span>
          )}
        </div>

        {RIGHT_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => onChangeTab(tab.key)}
              className={`flex flex-col items-center justify-center py-1 gap-0.5 transition-colors ${
                active ? 'text-[#FF5A26]' : 'text-[#8C919C]'
              }`}
            >
              <Icon className={`w-[22px] h-[22px] ${active ? 'stroke-[2.4]' : 'stroke-[1.9]'}`} />
              <span className={`text-[10px] ${active ? 'font-bold' : 'font-medium'}`}>{tab.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
