import { APP_VERSION } from '../release';
import { useModalScrollLock } from '../hooks/useModalScrollLock';
import React, { useEffect } from 'react';

interface AboutModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AboutModal: React.FC<AboutModalProps> = ({ isOpen, onClose }) => {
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 animate-in fade-in"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="about-cutisg-title"
        className="w-full max-w-md md:max-w-lg bg-surface-card rounded-3xl shadow-2xl border border-surface-container flex flex-col max-h-[85vh] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 bg-gradient-to-br from-teal-50/90 via-cyan-50/55 to-indigo-50/65 dark:from-teal-950/70 dark:via-cyan-950/45 dark:to-indigo-950/55 border-b border-teal-200/50 dark:border-teal-400/15">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-teal-600 via-cyan-600 to-indigo-600 dark:from-teal-400 dark:via-cyan-400 dark:to-indigo-400 text-white dark:text-slate-950 flex items-center justify-center shadow-sm">
              <span className="material-symbols-outlined text-[22px]">info</span>
            </div>
            <div className="min-w-0">
              <h3 id="about-cutisg-title" className="font-title-md text-title-md font-bold text-slate-900 dark:text-teal-50">About CutiSG</h3>
              <p className="text-xs text-teal-900/75 dark:text-cyan-100/75 tabular-nums">Version {APP_VERSION}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-9 h-9 rounded-full bg-white/75 dark:bg-white/10 hover:bg-white dark:hover:bg-white/18 border border-teal-200/60 dark:border-white/15 flex items-center justify-center text-slate-700 dark:text-teal-50 cursor-pointer transition-colors"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-3 text-sm text-on-surface-variant leading-relaxed">
          <p>Your personal Singapore leave and holiday tracker. “Cuti” means leave.</p>
          <dl className="space-y-3">
            <div>
              <dt className="font-semibold text-on-surface">Leave Balances</dt>
              <dd>Track annual, sick, comp-off and unpaid leave. Default annual and sick leave: 12 days each; follow your company policy.</dd>
            </div>
            <div>
              <dt className="font-semibold text-on-surface">Comp-Off</dt>
              <dd>The app credits Saturday public holidays as comp-off within a 90-day window.</dd>
            </div>
            <div>
              <dt className="font-semibold text-on-surface">Public Holidays</dt>
              <dd>Syncs MOM holiday dates online; uses saved or built-in dates offline.</dd>
            </div>
            <div>
              <dt className="font-semibold text-on-surface">Planning &amp; Backup</dt>
              <dd>Plan long weekends, export calendars (.ics), and create full JSON backups locally.</dd>
            </div>
          </dl>
          <a
            href="https://data.gov.sg/datasets/d_8ef23381f9417e4d4254ee8b4dcdb176/view"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 font-semibold text-teal-700 dark:text-cyan-300 underline"
          >
            Official holiday source
            <span aria-hidden="true" className="material-symbols-outlined text-[14px]">open_in_new</span>
          </a>
        </div>

        <div className="px-5 pb-5 pt-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="w-full h-11 rounded-xl bg-gradient-to-r from-teal-600 via-cyan-600 to-indigo-600 dark:from-teal-400 dark:via-cyan-400 dark:to-indigo-400 text-white dark:text-slate-950 text-sm font-bold hover:opacity-95 active:scale-[0.99] transition-all cursor-pointer shadow-sm"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
