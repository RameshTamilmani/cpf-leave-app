import { effectiveStatus } from '../utils/leaveAccounting';
import { halfDaySummary } from '../utils/leaveDuration';
import { useModalScrollLock } from '../hooks/useModalScrollLock';
import { compOffReason } from '../utils/compOff';
import React, { useState } from 'react';
import { useLeave } from '../context/LeaveContext';
import { LeaveType, LeaveRecord } from '../types/leave';
import { formatDateDDMMYYYY, getShortDayName } from '../data/singaporeHolidays2026';

export const HistoryScreen: React.FC = () => {
  const {
    records,
    deleteRecord,
    openApplyModal,
    exportCSV,
    alAvailable,
    slAvailable,
    coAvailable,
    todayDateStr
  } = useLeave();

  const [typeFilter, setTypeFilter] = useState<'ALL' | LeaveType>('ALL');

  // Active record action sheet state for delete confirmation
  const [selectedRecordForSheet, setSelectedRecordForSheet] = useState<LeaveRecord | null>(null);

  useModalScrollLock(!!selectedRecordForSheet);

  // Helper to determine effective status:
  // "Leave on the current date should be considered taken, not planned. Only leave greater than the current date should be considered as planned."
  const getEffectiveStatus = (r: LeaveRecord) => effectiveStatus(r, todayDateStr);

  // Filter records by leave type
  const filteredRecords = records.filter((r) => {
    if (typeFilter !== 'ALL' && r.type !== typeFilter && !(typeFilter === 'CO' && r.type === 'CL')) return false;
    return true;
  });

  // Sort logged entries based on Leave Date in descending order
  const sortedRecords = [...filteredRecords].sort((a, b) => b.startDate.localeCompare(a.startDate));

  // Calculate live stats respecting the taken/planned rule
  const consumedDays = records
    .filter((r) => {
      const eff = getEffectiveStatus(r);
      return eff === 'taken' || eff === 'retroactive';
    })
    .reduce((s, r) => s + (Number(r.days) || 0), 0);

  const scheduledDays = records
    .filter((r) => {
      const eff = getEffectiveStatus(r);
      return eff === 'planned';
    })
    .reduce((s, r) => s + (Number(r.days) || 0), 0);

  const statutoryLeft = alAvailable + slAvailable + coAvailable;

  const getShortCode = (type: LeaveType): 'AL' | 'SL' | 'CO' => {
    switch (type) {
      case 'AL':
        return 'AL';
      case 'SL':
        return 'SL';
      case 'CL':
      case 'CO':
      default:
        return 'CO';
    }
  };

  const formatDays = (value: number): string => {
    const num = Number(value) || 0;
    return Number.isInteger(num) ? String(num) : Number(num.toFixed(1)).toString();
  };

  const getCustomTitle = (record: LeaveRecord, coReason: string): string => {
    const raw = (record.title || '').trim();
    if (!raw) return '';
    const lower = raw.toLowerCase();
    if (
      lower === 'annual leave' ||
      lower === 'sick leave' ||
      lower === 'comp-off' ||
      lower === 'comp off' ||
      lower === 'leave'
    ) {
      return '';
    }
    if (coReason && (lower === coReason.toLowerCase() || coReason.toLowerCase().includes(lower))) {
      return '';
    }
    return raw;
  };

  const filterOptions: Array<{
    key: 'ALL' | LeaveType;
    shortLabel: string;
    accessibleName: string;
    dotClass?: string;
    count?: number;
  }> = [
    { key: 'ALL', shortLabel: 'All', accessibleName: 'All Records', count: records.length },
    { key: 'AL', shortLabel: 'AL', accessibleName: 'Annual Leave', dotClass: 'bg-leave-annual' },
    { key: 'SL', shortLabel: 'SL', accessibleName: 'Sick Leave', dotClass: 'bg-leave-sick' },
    { key: 'CO', shortLabel: 'CO', accessibleName: 'Comp Off', dotClass: 'bg-leave-compoff' }
  ];

  return (
    <div className="flex flex-col w-full px-margin md:px-8 pb-24 md:pb-6 gap-3.5 max-w-xl md:max-w-5xl lg:max-w-6xl mx-auto pt-2">
      {/* Top Filter & Export Bar */}
      <div className="flex items-center justify-between gap-2">
        <div
          role="group"
          aria-label="Filter leave history by category"
          className="inline-flex items-center bg-surface-card p-1 rounded-xl border border-surface-container shadow-2xs gap-0.5"
        >
          {filterOptions.map((opt) => {
            const active = typeFilter === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                aria-label={opt.accessibleName}
                aria-pressed={active}
                onClick={() => setTypeFilter(opt.key)}
                className={`px-3 sm:px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-primary text-on-primary shadow-2xs'
                    : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low'
                }`}
              >
                {opt.dotClass && (
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      active ? 'bg-on-primary/90' : opt.dotClass
                    }`}
                  />
                )}
                <span>{opt.shortLabel}</span>
                {typeof opt.count === 'number' && (
                  <span
                    className={`text-[11px] font-bold tabular-nums ${
                      active ? 'text-on-primary/85' : 'text-on-surface-variant/75'
                    }`}
                  >
                    {opt.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={exportCSV}
          disabled={records.length === 0}
          aria-label="Export leave records"
          className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border whitespace-nowrap shrink-0 transition-all ${
            records.length > 0
              ? 'bg-surface-card text-primary border-surface-container hover:bg-primary-container/15 active:scale-95 cursor-pointer shadow-2xs'
              : 'bg-surface-container-low text-on-surface-variant/40 border-surface-container cursor-not-allowed opacity-50 pointer-events-none'
          }`}
          title={records.length > 0 ? 'Export leave entries to CSV' : 'No records to export'}
        >
          <span className="material-symbols-outlined text-[17px]">ios_share</span>
          <span>Export</span>
        </button>
      </div>

      {/* Summary Metric Strip */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="bg-surface-card px-3.5 py-3 rounded-xl shadow-2xs border border-surface-container flex flex-col">
          <span className="text-xs font-medium text-on-surface-variant">Consumed</span>
          <div className="flex items-baseline gap-1 mt-1 tabular-nums">
            <span className="text-lg sm:text-xl text-on-surface font-bold">
              {formatDays(consumedDays)}
            </span>
            <span className="text-xs text-on-surface-variant">
              day{consumedDays !== 1 ? 's' : ''}
            </span>
          </div>
        </div>

        <div className="bg-surface-card px-3.5 py-3 rounded-xl shadow-2xs border border-surface-container flex flex-col">
          <span className="text-xs font-medium text-on-surface-variant">Scheduled</span>
          <div className="flex items-baseline gap-1 mt-1 tabular-nums">
            <span className="text-lg sm:text-xl text-leave-annual font-bold">
              {formatDays(scheduledDays)}
            </span>
            <span className="text-xs text-on-surface-variant">
              day{scheduledDays !== 1 ? 's' : ''}
            </span>
          </div>
        </div>

        <div className="bg-surface-card px-3.5 py-3 rounded-xl shadow-2xs border border-surface-container flex flex-col">
          <span className="text-xs font-medium text-on-surface-variant">Available Left</span>
          <div className="flex items-baseline gap-1 mt-1 tabular-nums">
            <span className="text-lg sm:text-xl text-primary font-bold">
              {formatDays(statutoryLeft)}
            </span>
            <span className="text-xs text-on-surface-variant">
              day{statutoryLeft !== 1 ? 's' : ''}
            </span>
          </div>
        </div>
      </div>

      {/* Section Heading */}
      <div className="flex items-center justify-between px-0.5 pt-0.5">
        <h3 className="text-sm text-on-surface font-semibold">
          Logged Entries{' '}
          <span className="text-on-surface-variant font-medium tabular-nums">
            ({sortedRecords.length})
          </span>
        </h3>
      </div>

      {/* Clean Single-Row Vertical List (Sorted by date descending, dates in DD/MM/YYYY) */}
      {sortedRecords.length > 0 ? (
        <div className="flex flex-col gap-2">
          {sortedRecords.map((record) => {
            const isAL = record.type === 'AL';
            const isSL = record.type === 'SL';
            const shortCode = getShortCode(record.type);
            const effStatus = getEffectiveStatus(record);
            const coReason = compOffReason(record);
            const halfSummary = halfDaySummary(record);
            const customTitle = getCustomTitle(record, coReason);
            const daysNum = Number(record.days) || 0;
            const startDay = getShortDayName(record.startDate);
            const endDay = getShortDayName(record.endDate);
            const rawNote = (record.notes || '').trim();
            const extraNote =
              rawNote &&
              (!coReason || !rawNote.toLowerCase().includes(coReason.toLowerCase())) &&
              (!customTitle || rawNote.toLowerCase() !== customTitle.toLowerCase())
                ? rawNote
                : '';

            return (
              <div
                key={record.id}
                className="bg-surface-card rounded-xl px-3 py-2.5 sm:px-3.5 sm:py-3 shadow-2xs border border-surface-container hover:border-outline-variant/60 flex items-center justify-between gap-2.5 sm:gap-3 transition-colors"
              >
                <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
                  {/* Clean AL / SL / CO Category Monogram */}
                  <div
                    className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0 text-[11px] sm:text-xs font-extrabold tracking-wider uppercase border ${
                      isAL
                        ? 'bg-leave-annual-container text-leave-annual-on-container border-leave-annual/20'
                        : isSL
                        ? 'bg-leave-sick-container text-leave-sick-on-container border-leave-sick/20'
                        : 'bg-leave-compoff-container text-leave-compoff-on-container border-leave-compoff/20'
                    }`}
                  >
                    {shortCode}
                  </div>

                  {/* Date, Short Weekday, Duration, and Non-Redundant Details */}
                  <div className="flex flex-col min-w-0 flex-1">
                    <div className="flex items-center flex-wrap gap-x-1.5 gap-y-0.5">
                      {record.startDate === record.endDate ? (
                        <span className="text-xs sm:text-[13px] font-medium text-on-surface tabular-nums whitespace-nowrap">
                          {formatDateDDMMYYYY(record.startDate)}
                          {startDay && (
                            <span className="text-[11px] sm:text-xs font-normal text-on-surface-variant ml-1">
                              ({startDay})
                            </span>
                          )}
                        </span>
                      ) : (
                        <span className="text-xs sm:text-[13px] font-medium text-on-surface tabular-nums inline-flex flex-wrap items-center gap-x-1">
                          <span className="whitespace-nowrap">
                            {formatDateDDMMYYYY(record.startDate)}
                            {startDay && (
                              <span className="text-[11px] sm:text-xs font-normal text-on-surface-variant ml-1">
                                ({startDay})
                              </span>
                            )}
                          </span>
                          <span className="text-on-surface-variant/60" aria-hidden="true">
                            –
                          </span>
                          <span className="whitespace-nowrap">
                            {formatDateDDMMYYYY(record.endDate)}
                            {endDay && (
                              <span className="text-[11px] sm:text-xs font-normal text-on-surface-variant ml-1">
                                ({endDay})
                              </span>
                            )}
                          </span>
                        </span>
                      )}

                      <span className="text-[11px] sm:text-xs font-medium text-on-surface-variant tabular-nums whitespace-nowrap">
                        • {formatDays(daysNum)} day{daysNum !== 1 ? 's' : ''}
                      </span>

                      {customTitle && (
                        <>
                          <span className="text-on-surface-variant/40 text-xs" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-[11px] sm:text-xs font-medium text-on-surface-variant truncate">
                            {customTitle}
                          </span>
                        </>
                      )}
                    </div>

                    {halfSummary && (
                      <span className="text-[11px] sm:text-xs text-primary font-medium mt-0.5">
                        {halfSummary}
                      </span>
                    )}
                    {coReason && (
                      <span className="text-[11px] sm:text-xs text-on-surface-variant mt-0.5 truncate">
                        Comp-Off: {coReason}
                      </span>
                    )}
                    {extraNote && (
                      <span className="text-[11px] sm:text-xs text-on-surface-variant/90 mt-0.5 truncate">
                        {extraNote}
                      </span>
                    )}
                  </div>
                </div>

                {/* Unboxed Status & Row Actions */}
                <div className="flex items-center gap-0.5 sm:gap-2 shrink-0">
                  <span
                    className={`text-[11px] sm:text-xs font-semibold capitalize px-1 whitespace-nowrap ${
                      effStatus === 'planned'
                        ? 'text-leave-annual'
                        : effStatus === 'retroactive'
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    {effStatus}
                  </span>

                  <span
                    className="h-4 w-px bg-surface-container mx-0.5 hidden sm:inline-block"
                    aria-hidden="true"
                  />

                  <button
                    type="button"
                    onClick={() => openApplyModal({ editingRecord: record })}
                    aria-label="Edit leave record"
                    className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center text-on-surface-variant hover:text-primary hover:bg-primary-container/20 transition-colors cursor-pointer"
                    title="Edit Leave"
                  >
                    <span aria-hidden="true" className="material-symbols-outlined text-[17px] sm:text-[18px]">
                      edit
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedRecordForSheet(record)}
                    aria-label="Delete leave record"
                    className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center text-on-surface-variant hover:text-error hover:bg-error-container/25 transition-colors cursor-pointer"
                    title="Delete Leave Record"
                  >
                    <span aria-hidden="true" className="material-symbols-outlined text-[17px] sm:text-[18px]">
                      delete
                    </span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Empty State Card */
        <div className="bg-surface-card rounded-2xl p-6 shadow-2xs border border-surface-container flex flex-col items-center text-center">
          <div className="w-12 h-12 rounded-xl bg-surface-container-high flex items-center justify-center text-on-surface-variant mb-2">
            <span className="material-symbols-outlined text-[24px]">event_busy</span>
          </div>
          <h2 className="text-sm text-on-surface font-semibold">
            No Leave Entries Logged Yet
          </h2>
          <p className="text-xs text-on-surface-variant mt-1">
            Recorded leaves will be listed here.
          </p>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {selectedRecordForSheet && (
        <div
          className="fixed inset-0 bg-black/40 z-50 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4"
          onClick={() => setSelectedRecordForSheet(null)}
        >
          <div
            className="w-full max-w-md bg-surface-card rounded-t-3xl sm:rounded-2xl p-5 shadow-2xl flex flex-col gap-3.5 border border-surface-container animate-in slide-in-from-bottom-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-12 h-1.5 rounded-full bg-surface-variant self-center mb-1 sm:hidden" />
            <div className="flex items-center justify-between pb-1">
              <div className="flex flex-col">
                <span className="text-base text-on-surface font-bold">
                  Delete Leave Record
                </span>
                <span className="text-xs text-on-surface-variant tabular-nums mt-0.5">
                  {getShortCode(selectedRecordForSheet.type)} •{' '}
                  {formatDateDDMMYYYY(selectedRecordForSheet.startDate)}
                  {getShortDayName(selectedRecordForSheet.startDate)
                    ? ` (${getShortDayName(selectedRecordForSheet.startDate)})`
                    : ''}
                  {selectedRecordForSheet.startDate !== selectedRecordForSheet.endDate
                    ? ` – ${formatDateDDMMYYYY(selectedRecordForSheet.endDate)}${
                        getShortDayName(selectedRecordForSheet.endDate)
                          ? ` (${getShortDayName(selectedRecordForSheet.endDate)})`
                          : ''
                      }`
                    : ''}{' '}
                  • {formatDays(selectedRecordForSheet.days)} day
                  {Number(selectedRecordForSheet.days) !== 1 ? 's' : ''}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRecordForSheet(null)}
                aria-label="Close delete confirmation"
                className="w-8 h-8 rounded-full bg-surface-container hover:bg-surface-container-high flex items-center justify-center text-on-surface-variant cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            <div className="p-3 rounded-xl bg-error-container/20 border border-error/20 flex flex-col gap-1">
              <span className="text-xs text-error font-semibold flex items-center gap-1.5">
                <span className="material-symbols-outlined text-[16px]">warning</span>
                <span>Confirm Deletion</span>
              </span>
              <p className="text-xs text-on-surface-variant leading-relaxed">
                Are you sure you want to delete this {getShortCode(selectedRecordForSheet.type)}{' '}
                booking? Balances for its leave year will be recalculated.
              </p>
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSelectedRecordForSheet(null)}
                className="flex-1 py-2.5 rounded-xl bg-surface-container-high text-on-surface text-xs font-semibold hover:bg-surface-variant transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteRecord(selectedRecordForSheet.id);
                  setSelectedRecordForSheet(null);
                }}
                className="flex-1 py-2.5 rounded-xl bg-error text-on-error text-xs font-semibold hover:opacity-90 active:scale-98 transition-all cursor-pointer shadow-2xs"
              >
                Delete Record
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
