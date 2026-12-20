import React from 'react';
import type { UserSettings } from '../types/leave';
import { experienceLabel, tenureColors, tenureTier } from '../utils/profile';
import { isValidISODate } from '../data/singaporeHolidays2026';

export const EmployeeProfileCard: React.FC<{ settings: UserSettings; today: string; onEdit: () => void }> = ({ settings, today, onEdit }) => {
  const tier = tenureTier(settings.dateOfJoining, today);
  const colors = tenureColors[tier];
  const formatShortDate = (iso?: string) =>
    iso && isValidISODate(iso)
      ? new Date(iso + 'T00:00:00').toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
      : 'Not set';
  const companyJoined = formatShortDate(settings.dateOfJoining);
  const companyExperience = experienceLabel(settings.dateOfJoining, today);
  const overallItJoined = formatShortDate(settings.itCareerStartDate);
  const overallItExperience = experienceLabel(settings.itCareerStartDate, today, '0 days');
  const hasOverallItDate = Boolean(settings.itCareerStartDate && isValidISODate(settings.itCareerStartDate));

  return (
    <section aria-label="Employee profile" data-tenure={tier} className="rounded-2xl border border-teal-200/70 dark:border-teal-400/20 bg-surface-card p-3.5 sm:p-4 shadow-[0_4px_18px_rgba(13,148,136,0.06)] dark:shadow-[0_4px_20px_rgba(0,0,0,0.22)] overflow-hidden">
      <div className="flex items-center gap-3">
        <div data-testid="profile-ring" className={`relative w-14 h-14 rounded-full ring-2 ring-offset-2 ring-offset-surface-card shrink-0 ${colors.ring}`}>
          {settings.avatarUrl ? <img src={settings.avatarUrl} alt={settings.userName || 'Employee'} className="w-full h-full rounded-full object-cover" />
            : <div className="w-full h-full rounded-full bg-primary-container text-on-primary-container text-xl font-bold flex items-center justify-center">{settings.userName?.slice(0, 1).toUpperCase() || 'E'}</div>}
          <span className={`absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-surface-card flex items-center justify-center ${colors.accent}`} title="Employee profile">
            <span aria-hidden="true" className="material-symbols-outlined text-[14px]" style={{ fontVariationSettings: "'FILL' 1" }}>verified</span>
          </span>
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="text-sm sm:text-base font-bold text-on-surface leading-snug break-words">{settings.userName || 'Employee Name'}</h1>
          <div className="mt-1 flex items-center flex-wrap gap-x-2 gap-y-1">
            <span data-testid="employee-id-badge" className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-mono font-bold shadow-xs ${colors.badge}`}>
              <span aria-hidden="true" className="material-symbols-outlined text-[13px]">badge</span>EMP {settings.employeeId}
            </span>
            {settings.department ? (
              <span aria-label="Department" className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-violet-500/15 text-violet-800 dark:bg-violet-400/20 dark:text-violet-300 border border-violet-500/30 dark:border-violet-400/30 shadow-2xs">
                <span aria-hidden="true" className="material-symbols-outlined text-[12px]">domain</span>
                <span className="truncate max-w-[130px]">{settings.department}</span>
              </span>
            ) : null}
          </div>
        </div>
        <button type="button" onClick={onEdit} aria-label="Edit profile" className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 bg-surface-container text-on-surface-variant hover:text-primary cursor-pointer">
          <span aria-hidden="true" className="material-symbols-outlined text-[16px]">edit</span>
        </button>
      </div>

      {/* 4-Way Dual-Track Career Quadrant */}
      <div className="-mx-3.5 -mb-3.5 sm:-mx-4 sm:-mb-4 mt-3.5 border-t border-surface-container grid grid-cols-2">
        {/* Top-Left: Company Joined */}
        <div className="p-2.5 sm:px-4 sm:py-3 bg-teal-50/60 dark:bg-teal-950/25 border-b border-r border-surface-container">
          <p className="text-[10.5px] sm:text-xs font-semibold text-teal-800 dark:text-teal-300 flex items-center gap-1 whitespace-nowrap">
            <span aria-hidden="true" className="material-symbols-outlined text-[14px] sm:text-[15px] text-teal-700 dark:text-teal-300 shrink-0">calendar_month</span>
            <span>Company Joined</span>
          </p>
          <time data-testid="profile-company-joined" dateTime={settings.dateOfJoining} className="block mt-1 text-xs sm:text-sm font-semibold text-on-surface tabular-nums">
            {companyJoined}
          </time>
        </div>

        {/* Top-Right: Company Experience */}
        <div className="p-2.5 sm:px-4 sm:py-3 bg-teal-50/60 dark:bg-teal-950/25 border-b border-surface-container text-right">
          <p className="text-[10.5px] sm:text-xs font-semibold text-teal-800 dark:text-teal-300 flex items-center justify-end gap-1 whitespace-nowrap">
            <span aria-hidden="true" className="material-symbols-outlined text-[14px] sm:text-[15px] text-emerald-700 dark:text-emerald-300 shrink-0">workspace_premium</span>
            <span>Company Experience</span>
          </p>
          <p data-testid="profile-experience" className="mt-1 text-xs sm:text-sm font-bold text-teal-900 dark:text-teal-200 tabular-nums">
            {companyExperience}
          </p>
        </div>

        {/* Bottom-Left: Overall IT Joined */}
        <div className="p-2.5 sm:px-4 sm:py-3 bg-indigo-50/60 dark:bg-indigo-950/25 border-r border-surface-container">
          <p className="text-[10.5px] sm:text-xs font-semibold text-indigo-800 dark:text-indigo-300 flex items-center gap-1 whitespace-nowrap">
            <span aria-hidden="true" className="material-symbols-outlined text-[14px] sm:text-[15px] text-indigo-700 dark:text-indigo-300 shrink-0">event_available</span>
            <span>Overall IT Joined</span>
          </p>
          <time
            data-testid="profile-it-joined"
            dateTime={settings.itCareerStartDate || undefined}
            className={`block mt-1 text-xs sm:text-sm tabular-nums ${hasOverallItDate ? 'font-semibold text-on-surface' : 'font-medium text-on-surface-variant'}`}
          >
            {overallItJoined}
          </time>
        </div>

        {/* Bottom-Right: Overall IT Experience */}
        <div className="p-2.5 sm:px-4 sm:py-3 bg-indigo-50/60 dark:bg-indigo-950/25 text-right">
          <p className="text-[10.5px] sm:text-xs font-semibold text-indigo-800 dark:text-indigo-300 flex items-center justify-end gap-1 whitespace-nowrap">
            <span aria-hidden="true" className="material-symbols-outlined text-[14px] sm:text-[15px] text-violet-700 dark:text-violet-300 shrink-0">laptop_mac</span>
            <span>Overall IT Experience</span>
          </p>
          <p
            data-testid="profile-total-it-experience"
            className={`mt-1 text-xs sm:text-sm tabular-nums ${hasOverallItDate ? 'font-bold text-indigo-900 dark:text-indigo-200' : 'font-medium text-on-surface-variant'}`}
          >
            {overallItExperience}
          </p>
        </div>
      </div>
    </section>
  );
};
