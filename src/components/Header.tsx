import React, { useRef } from 'react';
import { useLeave } from '../context/LeaveContext';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { LiquidNavPill } from './LiquidNavPill';

export const Header: React.FC = () => {
  const {
    settings,
    currentTab,
    setCurrentTab,
    selectTabByButton,
    openApplyModal
  } = useLeave();

  const { isInstalled, isIOS, isAndroid, openGuide, install } = usePWAInstall();
  const desktopNavRef = useRef<HTMLElement | null>(null);
  const desktopTabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const handleHeaderInstall = () => {
    if (isIOS) {
      openGuide();
    } else {
      install();
    }
  };

  const navTabs: Array<{ id: 'home' | 'calendar' | 'history' | 'settings'; label: string; icon: string }> = [
    { id: 'home', label: 'Home', icon: 'home' },
    { id: 'calendar', label: 'Calendar', icon: 'calendar_month' },
    { id: 'history', label: 'History', icon: 'history' },
    { id: 'settings', label: 'Settings', icon: 'settings' }
  ];

  const activeIndex = Math.max(0, navTabs.findIndex((t) => t.id === currentTab));

  return (
    <header className="fixed top-0 w-full z-40 bg-surface/90 backdrop-blur-xl shadow-[0_1px_8px_rgba(0,0,0,0.03)] border-b border-surface-container/50">
      <div className="w-full h-16 flex items-center justify-between px-margin md:px-8 max-w-xl md:max-w-6xl lg:max-w-7xl mx-auto">
        {/* App Title & Header Actions */}
        <div className="flex items-center gap-space-sm cursor-pointer" onClick={() => setCurrentTab('home')}>
          <img
            alt="CutiSG Logo"
            className="h-8 w-auto object-contain"
            src="/icon.svg"
          />
          <div className="flex items-center gap-space-xs">
            <span className="font-title-md text-title-md text-on-surface leading-tight font-semibold">CutiSG</span>
          </div>
        </div>

        {/* Desktop Navigation Bar (Visible on md and above) */}
        <nav
          ref={desktopNavRef}
          aria-label="Desktop Navigation"
          className="hidden md:flex relative items-center gap-1 bg-surface-container-low px-1.5 py-1 rounded-full border border-surface-container"
        >
          <LiquidNavPill
            activeIndex={activeIndex}
            totalCount={navTabs.length}
            containerRef={desktopNavRef}
            itemRefs={desktopTabRefs}
            variant="header"
          />
          {navTabs.map((tab, idx) => {
            const isActive = currentTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  desktopTabRefs.current[idx] = el;
                }}
                type="button"
                onClick={() => selectTabByButton(tab.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative z-10 flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors duration-200 cursor-pointer whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'text-on-primary font-bold'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                <span className="material-symbols-outlined text-[17px]">
                  {tab.icon}
                </span>
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 sm:gap-2.5">
          {/* Desktop Primary Action: Apply Leave */}
          <button
            type="button"
            onClick={() => openApplyModal({ initialType: 'AL', initialStatus: 'planned' })}
            className="hidden md:flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-primary hover:opacity-95 active:scale-95 text-on-primary text-xs font-bold transition-all shadow-xs cursor-pointer mr-1"
          >
            <span className="material-symbols-outlined text-[17px]">add</span>
            <span>Apply Leave</span>
          </button>

          {/* Suggest Install on Home Screen (ONLY shown when accessing via URL; hidden once installed) */}
          {!isInstalled && (
            <button
              type="button"
              onClick={handleHeaderInstall}
              className="h-8.5 px-2.5 rounded-full bg-primary/10 hover:bg-primary/20 text-primary text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors border border-primary/20 active:scale-95 shadow-2xs mr-0.5"
              title={isAndroid ? 'Install CutiSG App on Home Screen' : isIOS ? 'Add CutiSG to iPhone Home Screen' : 'Install App'}
              aria-label="Install App"
            >
              <span className="material-symbols-outlined text-[16px]">
                {isIOS ? 'add_to_home_screen' : 'get_app'}
              </span>
              <span className="text-[11.5px] font-bold">
                {isIOS ? 'Add to Home' : 'Install App'}
              </span>
            </button>
          )}

          <button
            onClick={() => setCurrentTab('settings')}
            aria-label="User profile"
            className="w-9 h-9 rounded-full bg-primary flex items-center justify-center cursor-pointer hover:opacity-90 transition-opacity overflow-hidden border border-primary-fixed shadow-xs"
            title={settings.userName || 'Settings'}
          >
            {settings.avatarUrl ? (
              <img src={settings.avatarUrl} alt="User" className="w-full h-full object-cover" />
            ) : settings.userName ? (
              <span className="text-on-primary font-bold text-sm">
                {settings.userName.slice(0, 1).toUpperCase()}
              </span>
            ) : (
              <span className="material-symbols-outlined text-[20px] text-on-primary">
                person
              </span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
};
