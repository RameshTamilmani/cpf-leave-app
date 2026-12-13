import React, { useRef } from 'react';
import { useLeave } from '../context/LeaveContext';
import { LiquidNavPill } from './LiquidNavPill';

export const BottomNav: React.FC = () => {
  const { currentTab, selectTabByButton } = useLeave();
  const navRowRef = useRef<HTMLDivElement | null>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const tabs: Array<{
    id: 'home' | 'calendar' | 'history' | 'settings';
    label: string;
    icon: string;
  }> = [
    { id: 'home', label: 'Home', icon: 'home' },
    { id: 'calendar', label: 'Calendar', icon: 'calendar_month' },
    { id: 'history', label: 'History', icon: 'history' },
    { id: 'settings', label: 'Settings', icon: 'settings' }
  ];

  const activeIndex = Math.max(0, tabs.findIndex((t) => t.id === currentTab));

  return (
    <nav className="md:hidden fixed bottom-0 w-full z-40 pb-safe bg-surface/90 backdrop-blur-xl shadow-[0_-2px_12px_rgba(0,0,0,0.04)] border-t border-surface-container/60">
      <div ref={navRowRef} className="relative h-16 px-gutter flex items-center justify-around max-w-xl mx-auto">
        <LiquidNavPill
          activeIndex={activeIndex}
          totalCount={tabs.length}
          containerRef={navRowRef}
          itemRefs={tabRefs}
          variant="bottom"
        />
        {tabs.map((tab, idx) => {
          const isActive = currentTab === tab.id;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[idx] = el;
              }}
              type="button"
              onClick={() => selectTabByButton(tab.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative z-10 flex flex-col items-center justify-center flex-1 h-full min-w-[48px] min-h-[44px] transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                isActive ? 'text-primary font-semibold' : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <span
                className="material-symbols-outlined text-[24px]"
                style={{ fontVariationSettings: isActive ? "'FILL' 1" : "'FILL' 0" }}
              >
                {tab.icon}
              </span>
              <span className="font-label-sm text-label-sm mt-0.5">{tab.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
