import { useModalScrollLock } from '../hooks/useModalScrollLock';
import React, { useEffect } from 'react';

interface UpToDateModalProps {
  isOpen: boolean;
  onClose: () => void;
  version: string;
}

export const UpToDateModal: React.FC<UpToDateModalProps> = ({ isOpen, onClose, version }) => {
  useModalScrollLock(isOpen);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4 animate-in fade-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-sm rounded-3xl bg-surface-card p-6 shadow-2xl border border-surface-container flex flex-col items-center text-center gap-4 animate-in zoom-in-95"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-teal-600 via-cyan-600 to-indigo-600 dark:from-teal-400 dark:via-cyan-400 dark:to-indigo-400 text-white dark:text-slate-950 flex items-center justify-center shadow-sm">
          <span className="material-symbols-outlined text-[32px]">check_circle</span>
        </div>

        <div>
          <h3 className="font-title-md text-title-md font-bold text-on-surface">
            You&apos;re Up to Date
          </h3>
          <div className="mt-1.5 flex items-center justify-center gap-1.5">
            <span className="font-mono text-xs font-bold px-2.5 py-0.5 rounded-full bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-200 border border-teal-200/70 dark:border-teal-400/25 tabular-nums">
              Version {version}
            </span>
            <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
              Latest
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full h-11 rounded-xl bg-gradient-to-r from-teal-600 via-cyan-600 to-indigo-600 dark:from-teal-400 dark:via-cyan-400 dark:to-indigo-400 text-white dark:text-slate-950 font-label-md text-sm font-bold hover:opacity-95 active:scale-[0.99] transition-all cursor-pointer shadow-sm mt-1"
        >
          Got It
        </button>
      </div>
    </div>
  );
};
