import { useModalScrollLock } from '../hooks/useModalScrollLock';
import React, { useEffect, useState } from 'react';
import { VersionInfo } from '../hooks/useAppUpdate';

interface UpdateAvailableModalProps {
  isOpen: boolean;
  updateInfo: VersionInfo | null;
  currentVersion: string;
  onUpdate: () => Promise<void>;
  onDismiss: () => void;
}

export const UpdateAvailableModal: React.FC<UpdateAvailableModalProps> = ({
  isOpen,
  updateInfo,
  onUpdate,
  onDismiss,
}) => {
  const [isApplying, setIsApplying] = useState(false);
  const [error, setError] = useState('');

  // Builds can differ even when their human-readable version labels match.
  useModalScrollLock(isOpen && !!updateInfo);

  useEffect(() => {
    if (!isOpen || !updateInfo || isApplying) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onDismiss();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, updateInfo, isApplying, onDismiss]);

  if (!isOpen || !updateInfo) {
    return null;
  }

  const handleUpdateClick = async () => {
    setIsApplying(true); setError('');
    try { await onUpdate(); } catch (error) {
      setError(error instanceof Error ? error.message : 'Update failed. Please try again.');
      setIsApplying(false);
    }
  };

  const newVersion = updateInfo.version;

  // Always describe the downloaded release, including when version labels match.
  const highlights = updateInfo.highlights && updateInfo.highlights.length > 0
    ? updateInfo.highlights
    : [{ title: 'App update', description: updateInfo.releaseNotes || 'Improvements and fixes are ready to install.', icon: 'system_update', color: 'blue' }];

  const getColorClasses = (color?: string) => {
    switch (color) {
      case 'amber':
        return {
          bg: 'bg-amber-100 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300',
          icon: 'text-amber-700 dark:text-amber-300'
        };
      case 'emerald':
        return {
          bg: 'bg-emerald-100 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300',
          icon: 'text-emerald-700 dark:text-emerald-300'
        };
      case 'blue':
        return {
          bg: 'bg-blue-100 dark:bg-blue-950/40 text-blue-800 dark:text-blue-300',
          icon: 'text-blue-700 dark:text-blue-300'
        };
      case 'purple':
      default:
        return {
          bg: 'bg-purple-100 dark:bg-purple-950/40 text-purple-800 dark:text-purple-300',
          icon: 'text-purple-700 dark:text-purple-300'
        };
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in"
      onClick={isApplying ? undefined : onDismiss}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-sm rounded-3xl bg-surface-card shadow-2xl border border-surface-container flex flex-col overflow-hidden animate-in zoom-in-95"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Icon & Title */}
        <div className="flex items-start gap-3.5 px-5 py-4 bg-gradient-to-br from-teal-50/90 via-cyan-50/55 to-indigo-50/65 dark:from-teal-950/70 dark:via-cyan-950/45 dark:to-indigo-950/55 border-b border-teal-200/50 dark:border-teal-400/15">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-teal-600 via-cyan-600 to-indigo-600 dark:from-teal-400 dark:via-cyan-400 dark:to-indigo-400 text-white dark:text-slate-950 flex items-center justify-center shrink-0 shadow-sm">
            <span className="material-symbols-outlined text-[24px]">system_update</span>
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-title-md text-title-md font-bold text-slate-900 dark:text-teal-50">New Update Available</h3>
              <span className="px-2 py-0.5 rounded-full bg-white/75 dark:bg-white/12 text-teal-900 dark:text-teal-100 text-[11px] font-bold tracking-wide tabular-nums">
                v{newVersion}
              </span>
            </div>
            <p className="font-body-sm text-body-sm text-teal-900/75 dark:text-cyan-100/75 text-[12px] mt-0.5">
              This update has been downloaded. Apply it now or keep your current version.
            </p>
          </div>
        </div>

        {/* Dynamic Highlights from Server Version Info */}
        <div className="m-4 p-4 rounded-2xl bg-surface-container-low border border-surface-container space-y-2.5 max-h-[48vh] overflow-y-auto">
          <p className="text-[11.5px] font-bold text-teal-700 dark:text-cyan-300 flex items-center gap-1.5">
            <span className="material-symbols-outlined text-[15px]">auto_awesome</span>
            <span>What&apos;s New in v{newVersion}</span>
          </p>

          <ul className="space-y-2.5 text-[12.5px] text-on-surface">
            {highlights.map((item, idx) => {
              const colors = getColorClasses(item.color);
              return (
                <li key={idx} className="flex items-start gap-2.5">
                  <div className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${colors.bg}`}>
                    <span className={`material-symbols-outlined text-[13px] ${colors.icon}`}>
                      {item.icon || 'star'}
                    </span>
                  </div>
                  <div>
                    <span className="font-semibold text-on-surface">{item.title}:</span>{' '}
                    <span className="text-on-surface-variant text-[12px] leading-snug">
                      {item.description}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        {error && <p role="alert" className="px-4 text-sm text-error">{error}</p>}
        {/* Action Buttons */}
        <div className="flex items-center gap-2.5 px-4 pb-5">
          <button
            type="button"
            onClick={isApplying ? undefined : onDismiss}
            className="flex-1 py-2.5 rounded-xl bg-surface-container hover:bg-surface-container-high text-on-surface font-label-md text-label-md font-semibold transition-colors cursor-pointer text-center"
          >
            Later (6 hrs)
          </button>
          <button
            type="button"
            onClick={handleUpdateClick}
            disabled={isApplying}
            className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-teal-600 via-cyan-600 to-indigo-600 dark:from-teal-400 dark:via-cyan-400 dark:to-indigo-400 hover:opacity-95 active:scale-95 text-white dark:text-slate-950 font-label-md text-label-md font-bold transition-all shadow-sm cursor-pointer flex items-center justify-center gap-1.5"
          >
            <span className={`material-symbols-outlined text-[18px] ${isApplying ? 'animate-spin' : ''}`}>
              {isApplying ? 'progress_activity' : 'refresh'}
            </span>
            <span>{isApplying ? 'Updating...' : 'Update Now'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

