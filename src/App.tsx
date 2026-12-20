import React, { useEffect, useState } from 'react';
import { LeaveProvider, useLeave } from './context/LeaveContext';
import { Header } from './components/Header';
import { BottomNav } from './components/BottomNav';
import { FloatingApplyButton } from './components/FloatingApplyButton';
import { Toast } from './components/Toast';
import { ApplyLeaveModal } from './components/ApplyLeaveModal';
import { PublicHolidaysModal } from './components/PublicHolidaysModal';
import { CompOffModal } from './components/CompOffModal';
import { AddSpecialHolidayModal } from './components/AddSpecialHolidayModal';
import { EditCycleModal } from './components/EditCycleModal';
import { LongWeekendsModal } from './components/LongWeekendsModal';
import { OnboardingModal } from './components/OnboardingModal';
import { HomeScreen } from './screens/HomeScreen';
import { CalendarScreen } from './screens/CalendarScreen';
import { HistoryScreen } from './screens/HistoryScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { OfflineIndicator } from './components/OfflineIndicator';
import { UpdateAvailableModal } from './components/UpdateAvailableModal';
import { UpToDateModal } from './components/UpToDateModal';
import { InstallAppPrompt } from './components/InstallAppPrompt';
import { profileError } from './utils/profile';
import { useAppUpdate } from './hooks/useAppUpdate';
import { GlassSpinnerTransition, type GlassTabItem } from './components/GlassSpinnerTransition';

const APP_TABS: readonly GlassTabItem<'home' | 'calendar' | 'history' | 'settings'>[] = [
  { id: 'home', label: 'Home', icon: 'home' },
  { id: 'calendar', label: 'Calendar', icon: 'calendar_month' },
  { id: 'history', label: 'History', icon: 'history' },
  { id: 'settings', label: 'Settings', icon: 'settings' },
];

const MainAppContent: React.FC = () => {
  const { currentTab, setCurrentTab, isEditCycleModalOpen, setIsEditCycleModalOpen, settings, todayDateStr, showToast } = useLeave();
  const { hasUpdate, updateInfo, currentVersion, applyUpdate, dismissUpdate, checkForUpdate, isChecking } = useAppUpdate();
  const [isUpToDateModalOpen, setIsUpToDateModalOpen] = useState(false);

  const needsProfile = !!profileError(settings, todayDateStr);
  const handleCheckForUpdate = async () => {
    const result = await checkForUpdate(true);
    if (result.error) { showToast(result.error); return; }
    if (!result.hasUpdate) {
      setIsUpToDateModalOpen(true);
    }
  };

  return (
    <>
    <div inert={needsProfile ? true : undefined} className="bg-surface text-on-surface font-body-md text-body-md min-h-screen flex flex-col antialiased selection:bg-primary-fixed selection:text-on-primary-fixed">
      {/* Top Application Header with Android status bar & sync details */}
      <Header />

      {/* Main Screen Content with responsive container padding */}
      <main className="flex-1 flex flex-col relative w-full pt-20 pb-32 md:pb-12 bg-surface min-h-screen">
        {/* Suggest Install as App when accessing via URL (auto-suppressed once installed) */}
        <InstallAppPrompt />

        <GlassSpinnerTransition
          activeKey={currentTab}
          tabs={APP_TABS}
          onSelectTab={setCurrentTab}
          durationMs={360}
        >
          {currentTab === 'home' && <HomeScreen />}
          {currentTab === 'calendar' && <CalendarScreen />}
          {currentTab === 'history' && <HistoryScreen />}
          {currentTab === 'settings' && <SettingsScreen onCheckForUpdate={handleCheckForUpdate} isCheckingUpdate={isChecking} currentVersion={currentVersion} />}
        </GlassSpinnerTransition>
      </main>

      {/* Floating Action Button (+ Apply Leave) */}
      <FloatingApplyButton />

      {/* Material Design 3 Bottom Navigation Bar */}
      <BottomNav />

      {/* Interactive Global Modals and Sheets */}
      <ApplyLeaveModal />
      <PublicHolidaysModal />
      <CompOffModal />
      <AddSpecialHolidayModal />
      <EditCycleModal
        isOpen={isEditCycleModalOpen}
        onClose={() => setIsEditCycleModalOpen(false)}
      />
      <LongWeekendsModal />



      {/* Offline Connectivity Status Badge */}
      <OfflineIndicator />

      {/* Cloud & PWA Deployment Update Notification Modal */}
      <UpdateAvailableModal
        isOpen={hasUpdate && !needsProfile}
        updateInfo={updateInfo}
        currentVersion={currentVersion}
        onUpdate={applyUpdate}
        onDismiss={dismissUpdate}
      />

      {/* Up-to-Date Confirmation Modal */}
      <UpToDateModal
        isOpen={isUpToDateModalOpen}
        onClose={() => setIsUpToDateModalOpen(false)}
        version={currentVersion}
      />

      {/* Universal Floating Toast Banner */}
      <Toast />
    </div>
    <OnboardingModal />
    </>
  );
};

const BootSpinner: React.FC<{ isExiting?: boolean }> = ({ isExiting = false }) => (
  <div
    id="cutisg-boot-splash"
    className={isExiting ? 'is-exiting' : undefined}
    role="status"
    aria-live="polite"
    aria-label="Loading CutiSG"
  >
    <div className="cutisg-boot-ring" aria-hidden="true" />
    <span className="cutisg-boot-label">Loading CutiSG…</span>
  </div>
);

function isStandaloneLaunch(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(
    window.matchMedia?.('(display-mode: standalone)').matches ||
    window.matchMedia?.('(display-mode: fullscreen)').matches ||
    window.matchMedia?.('(display-mode: window-controls-overlay)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true ||
    document.referrer?.includes('android-app://')
  );
}

export default function App() {
  const [bootPhase, setBootPhase] = useState<'visible' | 'exiting' | 'done'>(() => {
    if (typeof document === 'undefined' || !('fonts' in document)) return 'done';
    if (isStandaloneLaunch()) return 'visible';
    return document.fonts.status === 'loaded' &&
      document.fonts.check('24px "Material Symbols Outlined Variable"')
      ? 'done'
      : 'visible';
  });

  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (bootPhase === 'done') {
      document.documentElement.classList.remove('fonts-pending');
      return;
    }

    let active = true;
    const standalone = isStandaloneLaunch();
    let holdTimer: number | undefined;
    let fadeTimer: number | undefined;

    const beginExit = () => {
      if (!active) return;
      document.documentElement.classList.remove('fonts-pending');
      if (!standalone) {
        setBootPhase('done');
        return;
      }
      const elapsed = typeof performance !== 'undefined' ? performance.now() : 0;
      const minHoldRemaining = Math.max(0, 800 - Math.round(elapsed));
      holdTimer = window.setTimeout(() => {
        if (!active) return;
        setBootPhase('exiting');
        fadeTimer = window.setTimeout(() => {
          if (!active) return;
          setBootPhase('done');
        }, 240);
      }, minHoldRemaining);
    };

    const fallbackTimer = window.setTimeout(beginExit, 1800);
    const fontApi = 'fonts' in document ? document.fonts : null;
    if (!fontApi) {
      beginExit();
    } else {
      Promise.allSettled([
        fontApi.load('24px "Material Symbols Outlined Variable"'),
        fontApi.load('400 14px "Inter"'),
        fontApi.load('600 14px "Inter"'),
        fontApi.ready,
      ]).then(() => {
        window.clearTimeout(fallbackTimer);
        beginExit();
      });
    }

    return () => {
      active = false;
      window.clearTimeout(fallbackTimer);
      if (holdTimer !== undefined) window.clearTimeout(holdTimer);
      if (fadeTimer !== undefined) window.clearTimeout(fadeTimer);
    };
  }, []);

  return (
    <LeaveProvider>
      <MainAppContent />
      {bootPhase !== 'done' && <BootSpinner isExiting={bootPhase === 'exiting'} />}
    </LeaveProvider>
  );
}
