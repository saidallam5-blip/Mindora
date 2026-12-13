import { Brain, Calendar, Gamepad2, Home, User } from 'lucide-react';
import React from 'react';
import { GamePlayerArena } from './components/games/GamePlayerArena.tsx';
import { CoachScreen } from './components/screens/CoachScreen.tsx';
import { DailyScreen } from './components/screens/DailyScreen.tsx';
import { GamesScreen } from './components/screens/GamesScreen.tsx';
import { HomeScreen } from './components/screens/HomeScreen.tsx';
import { ProfileScreen } from './components/screens/ProfileScreen.tsx';
import { AppProvider, useApp, type NavTab } from './context/AppContext.tsx';

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message || 'Unexpected error' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-[#F8F9FA] p-6 text-center dark:bg-slate-950">
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
            Something went wrong
          </h1>
          <p className="mt-2 max-w-md text-sm text-slate-600 dark:text-slate-400">
            {this.state.message}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-5 min-h-[44px] rounded-xl bg-blue-600 px-6 text-sm font-semibold text-white hover:bg-blue-700"
          >
            Reload App
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

function CortexaShell() {
  const {
    t,
    activeTab,
    setActiveTab,
    activeSession,
    exitGame,
    firebaseUser,
    signIn,
    displayName,
  } = useApp();

  const navItems: Array<{ id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'home', label: t.nav.home, icon: Home },
    { id: 'games', label: t.nav.games, icon: Gamepad2 },
    { id: 'daily', label: t.nav.daily, icon: Calendar },
    { id: 'coach', label: t.nav.coach, icon: Brain },
    { id: 'profile', label: t.nav.profile, icon: User },
  ];

  const handleNavClick = (tab: NavTab) => {
    if (activeSession) exitGame();
    setActiveTab(tab);
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA] pb-20 md:pb-8 dark:bg-slate-950">
      {/* Desktop & Mobile Top Navigation Bar (Strict 3-zone contract) */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/90">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
          {/* Zone 1: Single-line Brand wordmark */}
          <button
            type="button"
            onClick={() => handleNavClick('home')}
            className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0"
          >
            {t.brand}
          </button>

          {/* Zone 2: 5 concise single-line nav links (desktop) */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-400">
            {navItems.map((item) => {
              const isActive = !activeSession && activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  className={`py-1 transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'text-slate-950 underline decoration-2 underline-offset-8 dark:text-white'
                      : 'hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div className="flex items-center shrink-0">
            {firebaseUser ? (
              <button
                type="button"
                onClick={() => handleNavClick('profile')}
                className="min-h-[36px] max-w-[140px] truncate rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-xs font-semibold text-slate-900 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0"
              >
                {displayName}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void signIn()}
                className="min-h-[36px] rounded-xl bg-slate-900 px-4 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200 whitespace-nowrap shrink-0"
              >
                {t.auth.signIn}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main>
        {activeSession ? (
          <GamePlayerArena />
        ) : activeTab === 'home' ? (
          <HomeScreen />
        ) : activeTab === 'games' ? (
          <GamesScreen />
        ) : activeTab === 'daily' ? (
          <DailyScreen />
        ) : activeTab === 'coach' ? (
          <CoachScreen />
        ) : (
          <ProfileScreen />
        )}
      </main>

      {/* Mobile Fixed Bottom Navigation Bar (5 tabs, <= 15% mobile height) */}
      {!activeSession && (
        <nav
          aria-label="Mobile Navigation"
          className="fixed bottom-0 left-0 right-0 z-40 grid h-16 grid-cols-5 items-center border-t border-slate-200 bg-white/95 backdrop-blur-md md:hidden dark:border-slate-800 dark:bg-slate-950/95"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`flex min-h-[48px] flex-col items-center justify-center transition-colors ${
                  isActive
                    ? 'text-blue-600 dark:text-blue-400'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span className="mt-1 text-[10px] font-semibold tracking-tight whitespace-nowrap">
                  {item.label}
                </span>
              </button>
            );
          })}
        </nav>
      )}
    </div>
  );
}

export default function App() {
  return (
    <AppErrorBoundary>
      <AppProvider>
        <CortexaShell />
      </AppProvider>
    </AppErrorBoundary>
  );
}
