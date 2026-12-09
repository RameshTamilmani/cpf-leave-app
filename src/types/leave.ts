export type LeaveType = 'AL' | 'SL' | 'CO' | 'CL';

export type LeaveStatus = 'planned' | 'taken' | 'retroactive';

export interface CompOffCredit { holidayDate: string; holidayName: string; leaveDate: string; }

export interface LeaveRecord {
  id: string;
  type: LeaveType;
  title: string;
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
  days: number;
  halfDay?: 'full' | 'am' | 'pm';
  compOffCredits?: CompOffCredit[]; // Explicit holiday credits; each credit covers 1 day or two 0.5-day sessions
  halfDayDate?: string; // Working date with AM/PM leave, including within a multi-day period
  status: LeaveStatus;
  notes?: string;
  createdAt: string;
}

export interface PublicHoliday {
  date: string; // YYYY-MM-DD
  name: string;
  dayOfWeek: string;
  isLongWeekend: boolean;
  longWeekendText?: string;
  observedDate?: string;
  description: string;
  emoji?: string;
  momSection?: string;
  isSpecial?: boolean;
  source?: 'official' | 'manual';
  sourceUrl?: string;
  id?: string;
  category?: 'gazetted_adhoc' | 'company' | 'national';
  isCompOffEligible?: boolean;
}

export interface SpecialHoliday extends PublicHoliday {
  id: string;
  isSpecial: boolean;
  category: 'gazetted_adhoc' | 'company' | 'national';
  isCompOffEligible?: boolean;
  createdAt: string;
}

export interface UserSettings {
  contactNumber?: string; // Employee profile/export only; never shown on Home
  timesheetContact?: string; // Legacy key retained for migration
  userName?: string;
  employeeId?: string;
  department?: string; // Maximum 25 characters
  avatarUrl?: string;
  dateOfJoining?: string; // YYYY-MM-DD (Current company joining date)
  itCareerStartDate?: string; // YYYY-MM-DD (Overall IT career start date)
  alEntitlement: number;
  slEntitlement: number;
  cycle: string;
  cycleStartMonth?: number; // 1-12
  cycleStartDay?: number;   // 1-31
  cycleEndMonth?: number;   // 1-12
  cycleEndDay?: number;     // 1-31
  saturdayCompOffEnabled: boolean;
  compOffValidityDays: number;
  phAlertsEnabled: boolean;
  expiryAlertsEnabled: boolean;
  lastSynced: string;
  excludedHolidayDates?: string[];
  expiredHolidayDates?: string[];
  carryForwardCompOff?: number;
  manualExpiredCompOffCount?: number;
  notificationsEnabled?: boolean;
  wishesEnabled?: boolean;
  weekendWishesEnabled?: boolean;
  anniversaryWishesEnabled?: boolean;
  holidayWishesEnabled?: boolean;
  wishSoundEnabled?: boolean;
  wishPopupEnabled?: boolean;
  theme?: 'light' | 'dark' | 'system';
}
