import { useEffect, useRef, useState } from 'react';
import { useModalScrollLock } from '../hooks/useModalScrollLock';
import { useLeave } from '../context/LeaveContext';
import { exportTimesheet } from '../utils/timesheetExport';

const MONTHS = [
  { short: 'Jan', name: 'January' },
  { short: 'Feb', name: 'February' },
  { short: 'Mar', name: 'March' },
  { short: 'Apr', name: 'April' },
  { short: 'May', name: 'May' },
  { short: 'Jun', name: 'June' },
  { short: 'Jul', name: 'July' },
  { short: 'Aug', name: 'August' },
  { short: 'Sep', name: 'September' },
  { short: 'Oct', name: 'October' },
  { short: 'Nov', name: 'November' },
  { short: 'Dec', name: 'December' },
];

export function TimesheetExportModal({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useModalScrollLock(true);

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  const { settings, records, allHolidays, todayDateStr, showToast } = useLeave();
  const [month, setMonth] = useState(todayDateStr.slice(0, 7));
  const monthInput = useRef<HTMLInputElement>(null);

  const initialYear = Number(month.slice(0, 4)) || new Date().getFullYear();
  const [pickerYear, setPickerYear] = useState(initialYear);
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [showYearSelect, setShowYearSelect] = useState(false);
  const [yearRangeStart, setYearRangeStart] = useState(initialYear - 4);

  // Sync picker year when month state changes externally or via keyboard input
  useEffect(() => {
    if (month && /^\d{4}-\d{2}$/.test(month)) {
      const y = Number(month.slice(0, 4));
      if (!isNaN(y)) {
        setPickerYear(y);
        setYearRangeStart(y - 4);
      }
    }
  }, [month]);

  function openMonthPicker() {
    const input = monthInput.current;
    if (input) {
      try {
        const hasCustomPickerHook = Object.prototype.hasOwnProperty.call(input, 'showPicker');
        if (typeof input.showPicker === 'function' && (hasCustomPickerHook || window.self !== window.top)) {
          input.showPicker();
        }
      } catch {
        // showPicker() may throw in cross-origin / sandboxed iframes; inline picker handles selection
      }
    }
    setIsPickerOpen(prev => {
      if (prev) setShowYearSelect(false);
      return !prev;
    });
  }

  const handleDialogCancel = (e: React.SyntheticEvent) => {
    if (showYearSelect) {
      e.preventDefault();
      setShowYearSelect(false);
      return;
    }
    if (isPickerOpen) {
      e.preventDefault();
      setIsPickerOpen(false);
      return;
    }
    onClose();
  };

  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState('');

  async function download() {
    if (exporting) return;
    setError('');
    setExporting(true);
    try {
      await exportTimesheet(month, settings, records, allHolidays);
      showToast('Timesheet exported.');
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Timesheet could not be exported.');
    } finally {
      setExporting(false);
    }
  }

  const clampYear = (y: number) => Math.max(1901, Math.min(9998, y));
  const clampRangeStart = (y: number) => Math.max(1901, Math.min(9987, y));
  const yearOptions = Array.from({ length: 12 }, (_, i) => clampRangeStart(yearRangeStart) + i);

  return (
    <dialog
      ref={dialog}
      aria-labelledby="timesheet-heading"
      onCancel={handleDialogCancel}
      className="m-auto w-[calc(100%_-_2rem)] max-w-md md:max-w-xl max-h-[92dvh] overflow-y-auto overscroll-contain rounded-3xl border border-surface-container bg-surface-card p-0 text-on-surface shadow-2xl backdrop:bg-black/50 backdrop:backdrop-blur-xs"
    >
      <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-4 bg-gradient-to-br from-teal-50/90 via-cyan-50/55 to-indigo-50/65 dark:from-teal-950/70 dark:via-cyan-950/45 dark:to-indigo-950/55 border-b border-teal-200/50 dark:border-teal-400/15">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-teal-600 via-cyan-600 to-indigo-600 dark:from-teal-400 dark:via-cyan-400 dark:to-indigo-400 text-white dark:text-slate-950 flex items-center justify-center shrink-0 shadow-sm">
            <span aria-hidden="true" className="material-symbols-outlined text-[20px]">table_view</span>
          </div>
          <h2 id="timesheet-heading" className="text-base font-bold text-slate-900 dark:text-teal-50 truncate">
            Export Timesheet
          </h2>
        </div>
        <button
          type="button"
          aria-label="Close Timesheet"
          onClick={onClose}
          disabled={exporting}
          className="w-9 h-9 rounded-full bg-white/75 dark:bg-white/10 hover:bg-white dark:hover:bg-white/18 border border-teal-200/60 dark:border-white/15 text-slate-700 dark:text-teal-50 flex items-center justify-center cursor-pointer transition-colors shrink-0"
        >
          <span aria-hidden="true" className="material-symbols-outlined text-[20px]">
            close
          </span>
        </button>
      </div>

      <div className="flex flex-col gap-3.5 p-4 sm:p-5">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="timesheet-month" className="text-sm font-medium text-on-surface">
            Timesheet Month
          </label>
          <div className="relative flex items-center">
            <input
              ref={monthInput}
              id="timesheet-month"
              aria-label="Timesheet Month"
              type="month"
              min="1901-01"
              max="9998-12"
              value={month}
              onChange={e => setMonth(e.target.value)}
              onClick={() => {
                if (
                  !isPickerOpen &&
                  typeof window !== 'undefined' &&
                  (window.self !== window.top || window.matchMedia?.('(pointer: fine)').matches)
                ) {
                  setIsPickerOpen(true);
                }
              }}
              className="timesheet-month-input h-11 min-w-0 w-full rounded-xl border border-surface-outline bg-surface-container-lowest pl-3.5 pr-12 text-on-surface font-medium focus:outline-none focus:ring-2 focus:ring-primary"
            />
            <button
              type="button"
              onClick={openMonthPicker}
              aria-label="Choose Timesheet Month"
              aria-expanded={isPickerOpen}
              title="Choose month and year"
              className={`absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center transition-colors border cursor-pointer z-10 active:scale-95 shadow-2xs ${
                isPickerOpen
                  ? 'bg-primary text-on-primary border-primary'
                  : 'bg-surface-container hover:bg-surface-container-high text-primary border-surface-container'
              } focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary`}
            >
              <span aria-hidden="true" className="material-symbols-outlined text-[19px]">
                calendar_month
              </span>
            </button>
          </div>
        </div>

        {/* Inline Month & Year Picker — expands modal naturally without clipping or scrolling */}
        {isPickerOpen && (
          <div
            role="region"
            aria-label="Select month and year"
            className="w-full p-3 sm:p-3.5 bg-surface-container-low rounded-2xl border border-surface-container"
          >
            {/* Year Header */}
            <div className="flex items-center justify-between mb-2.5 px-0.5">
              <button
                type="button"
                onClick={() => {
                  if (showYearSelect) {
                    setYearRangeStart(y => clampRangeStart(y - 12));
                  } else {
                    setPickerYear(y => clampYear(y - 1));
                  }
                }}
                aria-label={showYearSelect ? 'Previous 12 Years' : 'Previous Year'}
                className="w-9 h-9 rounded-lg flex items-center justify-center hover:bg-surface-container text-on-surface cursor-pointer transition-colors"
              >
                <span aria-hidden="true" className="material-symbols-outlined text-[19px]">
                  chevron_left
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setYearRangeStart(clampRangeStart(pickerYear - 4));
                  setShowYearSelect(prev => !prev);
                }}
                aria-expanded={showYearSelect}
                className="px-3 py-1.5 rounded-lg hover:bg-surface-container text-on-surface font-semibold text-sm tabular-nums flex items-center gap-1 cursor-pointer transition-colors"
                title={showYearSelect ? 'Back to months' : 'Select year'}
              >
                <span>
                  {showYearSelect ? `${yearOptions[0]} – ${yearOptions[yearOptions.length - 1]}` : pickerYear}
                </span>
                <span aria-hidden="true" className="material-symbols-outlined text-[17px] text-on-surface-variant">
                  {showYearSelect ? 'arrow_drop_up' : 'arrow_drop_down'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (showYearSelect) {
                    setYearRangeStart(y => clampRangeStart(y + 12));
                  } else {
                    setPickerYear(y => clampYear(y + 1));
                  }
                }}
                aria-label={showYearSelect ? 'Next 12 Years' : 'Next Year'}
                className="w-9 h-9 rounded-lg flex items-center justify-center hover:bg-surface-container text-on-surface cursor-pointer transition-colors"
              >
                <span aria-hidden="true" className="material-symbols-outlined text-[19px]">
                  chevron_right
                </span>
              </button>
            </div>

            {showYearSelect ? (
              /* 12-Year Grid (Zero Scroll) */
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                {yearOptions.map(yr => {
                  const isSelectedYear = yr === pickerYear;
                  const isCurrentYear = yr === Number(todayDateStr.slice(0, 4));
                  return (
                    <button
                      key={yr}
                      type="button"
                      onClick={() => {
                        setPickerYear(yr);
                        setShowYearSelect(false);
                      }}
                      className={`min-h-[44px] py-2 px-2 rounded-xl text-sm tabular-nums text-center transition-colors cursor-pointer ${
                        isSelectedYear
                          ? 'bg-primary text-on-primary font-bold shadow-2xs'
                          : isCurrentYear
                          ? 'bg-surface-container border border-primary/40 text-primary font-semibold hover:bg-surface-container-high'
                          : 'bg-surface-container-lowest hover:bg-surface-container text-on-surface border border-surface-outline/60'
                      }`}
                    >
                      {yr}
                    </button>
                  );
                })}
              </div>
            ) : (
              /* Month Grid: 3x4 on Mobile, 4x3 on Desktop (Zero Scroll) */
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                {MONTHS.map((m, index) => {
                  const mStr = String(index + 1).padStart(2, '0');
                  const valueStr = `${pickerYear}-${mStr}`;
                  const isSelected = month === valueStr;
                  const isCurrentMonth = todayDateStr.slice(0, 7) === valueStr;

                  return (
                    <button
                      key={m.short}
                      type="button"
                      onClick={() => {
                        setMonth(valueStr);
                        setIsPickerOpen(false);
                        setShowYearSelect(false);
                      }}
                      className={`min-h-[44px] py-1.5 px-2 rounded-xl text-center transition-colors cursor-pointer flex flex-col items-center justify-center ${
                        isSelected
                          ? 'bg-primary text-on-primary font-bold shadow-2xs'
                          : isCurrentMonth
                          ? 'bg-surface-container border border-primary/40 text-primary font-semibold hover:bg-surface-container-high'
                          : 'bg-surface-container-lowest hover:bg-surface-container text-on-surface border border-surface-outline/60'
                      }`}
                    >
                      <span className="text-xs font-semibold leading-tight whitespace-nowrap">{m.short}</span>
                      <span
                        className={`text-[10px] leading-tight whitespace-nowrap ${
                          isSelected ? 'text-on-primary/85' : 'text-on-surface-variant'
                        }`}
                      >
                        {m.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Footer quick action */}
            <div className="mt-2.5 pt-2 border-t border-surface-container flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  const current = todayDateStr.slice(0, 7);
                  setMonth(current);
                  const y = Number(current.slice(0, 4));
                  if (!isNaN(y)) {
                    setPickerYear(y);
                    setYearRangeStart(y - 4);
                  }
                  setIsPickerOpen(false);
                  setShowYearSelect(false);
                }}
                className="text-xs text-primary font-semibold py-1 px-1.5 rounded-md hover:underline cursor-pointer"
              >
                Current Month
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsPickerOpen(false);
                  setShowYearSelect(false);
                }}
                className="text-xs font-medium px-3 py-1 rounded-lg bg-surface-container hover:bg-surface-container-high text-on-surface cursor-pointer transition-colors"
              >
                Done
              </button>
            </div>
          </div>
        )}

        {error && (
          <p role="alert" className="text-sm text-error">
            {error}
          </p>
        )}

        <button
          type="button"
          disabled={exporting || !month}
          onClick={download}
          className="w-full sm:w-auto self-start rounded-xl bg-gradient-to-r from-teal-600 via-cyan-600 to-indigo-600 dark:from-teal-400 dark:via-cyan-400 dark:to-indigo-400 text-white dark:text-slate-950 text-sm font-bold px-5 h-11 disabled:opacity-50 cursor-pointer hover:opacity-95 transition-all shadow-sm"
        >
          {exporting ? 'Exporting…' : 'Export Timesheet'}
        </button>
      </div>
    </dialog>
  );
}
