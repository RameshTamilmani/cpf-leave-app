import { effectiveStatus } from '../utils/leaveAccounting';
import { halfDaySummary } from '../utils/leaveDuration';
import { useModalScrollLock } from '../hooks/useModalScrollLock';
import { compOffReason } from '../utils/compOff';
import React, { useEffect, useMemo, useState } from 'react';
import { useLeave } from '../context/LeaveContext';
import { LeaveType, LeaveRecord } from '../types/leave';
import { formatDateDDMMYYYY, getShortDayName } from '../data/singaporeHolidays2026';

type StatusFilter = 'all' | 'planned' | 'taken';
type CycleScope = 'cycle' | 'all';

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const HistoryScreen: React.FC = () => {
  const {
    records,
    cycleRecords,
    deleteRecord,
    openApplyModal,
    exportCSV,
    alAvailable,
    slAvailable,
    coAvailable,
    todayDateStr,
  } = useLeave();

  const [typeFilter, setTypeFilter] = useState<'ALL' | LeaveType>('ALL');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [cycleScope, setCycleScope] = useState<CycleScope>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Active record action sheet state for delete confirmation
  const [selectedRecordForSheet, setSelectedRecordForSheet] = useState<LeaveRecord | null>(null);

  useModalScrollLock(!!selectedRecordForSheet);

  useEffect(() => {
    if (!selectedRecordForSheet) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedRecordForSheet(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedRecordForSheet]);

  const getEffectiveStatus = (r: LeaveRecord) => effectiveStatus(r, todayDateStr);

  const scopedRecords = cycleScope === 'cycle' ? cycleRecords : records;

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scopedRecords.filter((r) => {
      if (typeFilter !== 'ALL' && r.type !== typeFilter && !(typeFilter === 'CO' && r.type === 'CL')) return false;
      const eff = getEffectiveStatus(r);
      if (statusFilter === 'planned' && eff !== 'planned') return false;
      if (statusFilter === 'taken' && eff !== 'taken' && eff !== 'retroactive') return false;
      if (q) {
        const hay = [
          r.title || '',
          r.notes || '',
          compOffReason(r) || '',
          formatDateDDMMYYYY(r.startDate),
          formatDateDDMMYYYY(r.endDate),
          r.type === 'CL' ? 'CO' : r.type,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [scopedRecords, typeFilter, statusFilter, searchQuery, todayDateStr]);

  const sortedRecords = useMemo(
    () => [...filteredRecords].sort((a, b) => b.startDate.localeCompare(a.startDate)),
    [filteredRecords]
  );

  // Calculate live stats respecting the selected cycle scope and taken/planned rule
  const consumedDays = scopedRecords
    .filter((r) => {
      const eff = getEffectiveStatus(r);
      return eff === 'taken' || eff === 'retroactive';
    })
    .reduce((s, r) => s + (Number(r.days) || 0), 0);

  const scheduledDays = scopedRecords
    .filter((r) => getEffectiveStatus(r) === 'planned')
    .reduce((s, r) => s + (Number(r.days) || 0), 0);

  const statutoryLeft = alAvailable + slAvailable + coAvailable;

  // Compact monthly stacked breakdown (AL / SL / CO) for scopedRecords
  const monthlyData = useMemo(() => {
    const map = new Map<string, { key: string; label: string; al: number; sl: number; co: number; total: number }>();
    for (const r of scopedRecords) {
      const ym = r.startDate.slice(0, 7);
      if (!/^\d{4}-\d{2}$/.test(ym)) continue;
      const mIdx = Number(ym.slice(5, 7)) - 1;
      const yrShort = ym.slice(2, 4);
      const bucket = map.get(ym) || {
        key: ym,
        label: `${MONTH_SHORT[mIdx] || ''} '${yrShort}`,
        al: 0,
        sl: 0,
        co: 0,
        total: 0,
      };
      const days = Number(r.days) || 0;
      if (r.type === 'AL') bucket.al += days;
      else if (r.type === 'SL') bucket.sl += days;
      else bucket.co += days;
      bucket.total += days;
      map.set(ym, bucket);
    }
    return [...map.values()].sort((a, b) => a.key.localeCompare(b.key)).slice(-6);
  }, [scopedRecords]);

  const maxMonthlyTotal = Math.max(1, ...monthlyData.map((m) => m.total));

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

  const hasActiveFilters =
    typeFilter !== 'ALL' || statusFilter !== 'all' || cycleScope !== 'all' || searchQuery.trim().length > 0;

  const clearAllFilters = () => {
    setTypeFilter('ALL');
    setStatusFilter('all');
    setCycleScope('all');
    setSearchQuery('');
  };

  const filterOptions: Array<{
    key: 'ALL' | LeaveType;
    shortLabel: string;
    accessibleName: string;
    dotClass?: string;
    count?: number;
  }> = [
    { key: 'ALL', shortLabel: 'All', accessibleName: 'All Records', count: scopedRecords.length },
    { key: 'AL', shortLabel: 'AL', accessibleName: 'Annual Leave', dotClass: 'bg-leave-annual' },
    { key: 'SL', shortLabel: 'SL', accessibleName: 'Sick Leave', dotClass: 'bg-leave-sick' },
    { key: 'CO', shortLabel: 'CO', accessibleName: 'Comp Off', dotClass: 'bg-leave-compoff' },
  ];

  return (
    <div className="flex flex-col w-full px-margin md:px-8 pb-24 md:pb-6 gap-3.5 max-w-xl md:max-w-5xl lg:max-w-6xl mx-auto pt-2">
      {/* Top Filter & Export Bar */}
      <div className="flex items-center justify-between gap-2">
        <div
          role="group"
          aria-label="Filter leave history by category"
          className="inline-flex items-center bg-surface-card p-1 rounded-xl border border-surface-container shadow-2xs gap-0.5 overflow-x-auto max-w-full"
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
                className={`px-2.5 sm:px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-gradient-to-r from-teal-600 via-cyan-600 to-indigo-600 dark:from-teal-400 dark:via-cyan-400 dark:to-indigo-400 text-white dark:text-slate-950 shadow-xs'
                    : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low'
                }`}
              >
                {opt.dotClass && (
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      active ? 'bg-white dark:bg-slate-950' : opt.dotClass
                    }`}
                  />
                )}
                <span>{opt.shortLabel}</span>
                {typeof opt.count === 'number' && (
                  <span
                    className={`text-[11px] font-bold tabular-nums ${
                      active ? 'opacity-85' : 'text-on-surface-variant/75'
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
              ? 'bg-surface-card text-teal-700 dark:text-cyan-300 border-teal-200/70 dark:border-teal-400/25 hover:bg-teal-50/70 dark:hover:bg-teal-950/40 active:scale-95 cursor-pointer shadow-2xs'
              : 'bg-surface-container-low text-on-surface-variant/40 border-surface-container cursor-not-allowed opacity-50 pointer-events-none'
          }`}
          title={records.length > 0 ? 'Export leave entries to CSV' : 'No records to export'}
        >
          <span className="material-symbols-outlined text-[17px]">ios_share</span>
          <span>Export</span>
        </button>
      </div>

      {/* Search, Status & Cycle Controls */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1 min-w-0">
          <span
            aria-hidden="true"
            className="material-symbols-outlined text-[18px] text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
          >
            search
          </span>
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search remarks, reason, or date…"
            aria-label="Search leave entries"
            className="w-full h-10 pl-9 pr-8 rounded-xl bg-surface-card border border-surface-container text-xs sm:text-sm text-on-surface placeholder:text-on-surface-variant/65 focus:outline-none focus:ring-2 focus:ring-teal-500/50 shadow-2xs"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full hover:bg-surface-container flex items-center justify-center text-on-surface-variant cursor-pointer"
            >
              <span aria-hidden="true" className="material-symbols-outlined text-[15px]">close</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div
            role="group"
            aria-label="Filter by status"
            className="inline-flex items-center bg-surface-card p-1 rounded-xl border border-surface-container shadow-2xs"
          >
            {(['all', 'planned', 'taken'] as const).map((st) => (
              <button
                key={st}
                type="button"
                aria-pressed={statusFilter === st}
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold capitalize transition-colors cursor-pointer ${
                  statusFilter === st
                    ? 'bg-teal-50 dark:bg-teal-950/70 text-teal-800 dark:text-teal-200'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setCycleScope((s) => (s === 'all' ? 'cycle' : 'all'))}
            aria-pressed={cycleScope === 'cycle'}
            className={`h-10 px-3 rounded-xl border text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer shadow-2xs ${
              cycleScope === 'cycle'
                ? 'bg-teal-50 dark:bg-teal-950/60 border-teal-300/70 dark:border-teal-400/30 text-teal-900 dark:text-teal-200'
                : 'bg-surface-card border-surface-container text-on-surface-variant hover:text-on-surface'
            }`}
          >
            {cycleScope === 'cycle' ? 'Current Cycle' : 'All Time'}
          </button>
        </div>
      </div>

      {/* Summary Metric Strip */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="bg-surface-card px-3 sm:px-3.5 py-3 rounded-2xl shadow-2xs border border-surface-container flex flex-col">
          <span className="text-[11px] sm:text-xs font-medium text-on-surface-variant">Consumed</span>
          <div className="flex items-baseline gap-1 mt-1 tabular-nums">
            <span className="text-lg sm:text-xl text-on-surface font-bold">
              {formatDays(consumedDays)}
            </span>
            <span className="text-[11px] sm:text-xs text-on-surface-variant">
              d
            </span>
          </div>
        </div>

        <div className="bg-surface-card px-3 sm:px-3.5 py-3 rounded-2xl shadow-2xs border border-surface-container flex flex-col">
          <span className="text-[11px] sm:text-xs font-medium text-on-surface-variant">Scheduled</span>
          <div className="flex items-baseline gap-1 mt-1 tabular-nums">
            <span className="text-lg sm:text-xl text-leave-annual font-bold">
              {formatDays(scheduledDays)}
            </span>
            <span className="text-[11px] sm:text-xs text-on-surface-variant">
              d
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-teal-300/55 dark:border-teal-400/25 bg-gradient-to-br from-teal-50/90 via-cyan-50/60 to-indigo-50/75 dark:from-teal-950/70 dark:via-cyan-950/50 dark:to-indigo-950/65 px-3 sm:px-3.5 py-3 shadow-2xs flex flex-col">
          <span className="text-[11px] sm:text-xs font-semibold text-teal-900/80 dark:text-teal-100/80">Available</span>
          <div className="flex items-baseline gap-1 mt-1 tabular-nums">
            <span className="text-lg sm:text-xl font-bold bg-gradient-to-r from-teal-700 via-cyan-700 to-indigo-700 dark:from-teal-200 dark:via-cyan-200 dark:to-indigo-200 bg-clip-text text-transparent">
              {formatDays(statutoryLeft)}
            </span>
            <span className="text-[11px] sm:text-xs text-teal-900/65 dark:text-cyan-100/65">
              d
            </span>
          </div>
        </div>
      </div>

      {/* Compact Monthly Leave Breakdown Bar Chart */}
      {monthlyData.length > 0 && (
        <section
          aria-label="Monthly leave breakdown"
          className="rounded-2xl border border-surface-container bg-surface-card p-3.5 shadow-2xs space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h2 className="text-xs font-bold text-on-surface">
              Monthly Breakdown ({cycleScope === 'cycle' ? 'Current Cycle' : 'Recent Months'})
            </h2>
            <div className="flex items-center gap-2.5 text-[10.5px] font-medium text-on-surface-variant">
              <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-leave-annual" />AL</span>
              <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-leave-sick" />SL</span>
              <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-leave-compoff" />CO</span>
            </div>
          </div>

          <div className="grid gap-2 items-end h-20 pt-2" style={{ gridTemplateColumns: `repeat(${monthlyData.length}, minmax(0, 1fr))` }}>
            {monthlyData.map((m) => {
              const barHeightPct = Math.max(8, Math.round((m.total / maxMonthlyTotal) * 100));
              const alPct = (m.al / m.total) * 100;
              const slPct = (m.sl / m.total) * 100;
              const coPct = (m.co / m.total) * 100;
              return (
                <div key={m.key} className="flex flex-col items-center gap-1 h-full justify-end min-w-0">
                  <span className="text-[10px] font-bold text-on-surface tabular-nums leading-none">
                    {formatDays(m.total)}
                  </span>
                  <div
                    className="w-full max-w-[2.25rem] rounded-t-md overflow-hidden flex flex-col-reverse bg-surface-container-low"
                    style={{ height: `${Math.round(barHeightPct * 0.62)}%`, minHeight: '6px' }}
                    title={`${m.label}: ${formatDays(m.al)} AL, ${formatDays(m.sl)} SL, ${formatDays(m.co)} CO`}
                  >
                    {m.al > 0 && <div className="bg-leave-annual w-full" style={{ height: `${alPct}%` }} />}
                    {m.sl > 0 && <div className="bg-leave-sick w-full" style={{ height: `${slPct}%` }} />}
                    {m.co > 0 && <div className="bg-leave-compoff w-full" style={{ height: `${coPct}%` }} />}
                  </div>
                  <span className="text-[10px] text-on-surface-variant truncate w-full text-center tabular-nums">
                    {m.label}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Section Heading */}
      <div className="flex items-center justify-between px-0.5 pt-0.5">
        <h3 className="text-sm text-on-surface font-semibold">
          Logged Entries{' '}
          <span className="text-on-surface-variant font-medium tabular-nums">
            ({sortedRecords.length})
          </span>
        </h3>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={clearAllFilters}
            className="text-xs font-semibold text-teal-700 dark:text-cyan-300 hover:underline cursor-pointer"
          >
            Clear filters
          </button>
        )}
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
                className="bg-surface-card rounded-2xl px-3 py-2.5 sm:px-3.5 sm:py-3 shadow-2xs border border-surface-container hover:border-teal-300/60 dark:hover:border-teal-400/30 flex items-center justify-between gap-2.5 sm:gap-3 transition-colors"
              >
                <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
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
                      <span className="text-[11px] sm:text-xs text-teal-700 dark:text-cyan-300 font-medium mt-0.5">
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
                    className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center text-on-surface-variant hover:text-teal-700 dark:hover:text-cyan-300 hover:bg-teal-50 dark:hover:bg-teal-950/40 transition-colors cursor-pointer"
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
        <div className="bg-surface-card rounded-2xl p-6 shadow-2xs border border-surface-container flex flex-col items-center text-center">
          <div className="w-12 h-12 rounded-xl bg-surface-container-high flex items-center justify-center text-on-surface-variant mb-2">
            <span className="material-symbols-outlined text-[24px]">
              {hasActiveFilters ? 'filter_list_off' : 'event_busy'}
            </span>
          </div>
          <h2 className="text-sm text-on-surface font-semibold">
            {hasActiveFilters ? 'No Matching Leave Entries' : 'No Leave Entries Logged Yet'}
          </h2>
          <p className="text-xs text-on-surface-variant mt-1">
            {hasActiveFilters
              ? 'Adjust your search or filters to see more entries.'
              : 'Recorded leaves will be listed here.'}
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearAllFilters}
              className="mt-3 px-4 py-2 rounded-xl bg-gradient-to-r from-teal-600 via-cyan-600 to-indigo-600 dark:from-teal-400 dark:via-cyan-400 dark:to-indigo-400 text-white dark:text-slate-950 text-xs font-bold cursor-pointer"
            >
              Clear Filters
            </button>
          )}
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {selectedRecordForSheet && (
        <div
          className="fixed inset-0 bg-black/50 z-50 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4"
          onClick={() => setSelectedRecordForSheet(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-md bg-surface-card rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl flex flex-col gap-3.5 border border-surface-container animate-in slide-in-from-bottom-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 rounded-full bg-outline-variant/60 self-center mb-0.5 sm:hidden" />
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
                className="w-9 h-9 rounded-full bg-surface-container hover:bg-surface-container-high flex items-center justify-center text-on-surface-variant cursor-pointer"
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
