import React, { useState } from 'react';
import { LibraryProvider } from './store/LibraryContext.jsx';
import { PlayerProvider } from './store/PlayerContext.jsx';
import HomePage from './pages/HomePage.jsx';
import CategoryPage from './pages/CategoryPage.jsx';
import SearchPage from './pages/SearchPage.jsx';
import AlbumDetailPage from './pages/AlbumDetailPage.jsx';
import ShelfPage from './pages/ShelfPage.jsx';
import ProfileSourcesPage from './pages/ProfileSourcesPage.jsx';
import BottomNav from './components/BottomNav.jsx';
import FullPlayerModal from './components/FullPlayerModal.jsx';

function AppShell() {
  const [activeTab, setActiveTab] = useState('home'); // 'home' | 'category' | 'shelf' | 'profile'
  const [searchState, setSearchState] = useState(null); // null | { query: string }
  const [selectedBook, setSelectedBook] = useState(null);

  const openSearch = (query = '') => {
    setSelectedBook(null);
    setSearchState({ query });
  };

  const openBook = (book) => {
    setSelectedBook(book);
  };

  const handleTabChange = (tab) => {
    setSelectedBook(null);
    setSearchState(null);
    setActiveTab(tab);
  };

  const showBottomNav = !selectedBook && !searchState;

  return (
    <div className="min-h-dvh w-full bg-[#ECEEF2] sm:py-4 flex items-center justify-center">
      {/* Mobile App Viewport Container (Full-screen on phones, sleek phone frame on desktop) */}
      <div className="relative w-full h-dvh sm:h-[min(860px,calc(100dvh-2rem))] sm:max-w-[430px] sm:rounded-[34px] sm:shadow-[0_24px_80px_rgba(15,23,42,0.18)] sm:ring-1 sm:ring-black/8 bg-[#F6F7F9] flex flex-col overflow-hidden">
        {selectedBook ? (
          <AlbumDetailPage
            book={selectedBook}
            onBack={() => setSelectedBook(null)}
            onSwitchBook={(newBook) => setSelectedBook(newBook)}
          />
        ) : searchState ? (
          <SearchPage
            initialQuery={searchState.query}
            onBack={() => setSearchState(null)}
            onSelectBook={openBook}
          />
        ) : (
          <>
            {activeTab === 'home' && (
              <HomePage
                onOpenSearch={openSearch}
                onSelectBook={openBook}
                onNavigateTab={handleTabChange}
              />
            )}
            {activeTab === 'category' && (
              <CategoryPage onSelectBook={openBook} onOpenSearch={openSearch} />
            )}
            {activeTab === 'shelf' && (
              <ShelfPage
                onSelectBook={openBook}
                onGoDiscover={() => handleTabChange('home')}
              />
            )}
            {activeTab === 'profile' && <ProfileSourcesPage />}
          </>
        )}

        {showBottomNav && (
          <BottomNav activeTab={activeTab} onChangeTab={handleTabChange} />
        )}

        {/* Global Full-Screen Lanren Tingshu Player Overlay */}
        <FullPlayerModal
          onSwitchAlbum={(altBook) => {
            setSelectedBook(altBook);
          }}
        />
      </div>
    </div>
  );
}

export default function App() {
  return (
    <LibraryProvider>
      <PlayerProvider>
        <AppShell />
      </PlayerProvider>
    </LibraryProvider>
  );
}
