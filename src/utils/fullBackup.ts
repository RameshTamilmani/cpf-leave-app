import type { LeaveRecord, SpecialHoliday, UserSettings } from '../types/leave';
import { isValidISODate } from '../data/singaporeHolidays2026';

export const FULL_BACKUP_SCHEMA_VERSION = 1;

export interface FullAppBackup {
  schemaVersion: number;
  app: 'CutiSG';
  exportedAt: string;
  settings: UserSettings;
  records: LeaveRecord[];
  specialHolidays: SpecialHoliday[];
  manualCompOffCredits: number;
}

export function buildFullBackup(
  settings: UserSettings,
  records: LeaveRecord[],
  specialHolidays: SpecialHoliday[],
  manualCompOffCredits: number
): FullAppBackup {
  return {
    schemaVersion: FULL_BACKUP_SCHEMA_VERSION,
    app: 'CutiSG',
    exportedAt: new Date().toISOString(),
    settings,
    records,
    specialHolidays,
    manualCompOffCredits: Number(manualCompOffCredits) || 0,
  };
}

export function serializeFullBackup(backup: FullAppBackup): string {
  return JSON.stringify(backup, null, 2);
}

export function validateFullBackup(rawText: string): FullAppBackup {
  if (!rawText || !rawText.trim()) {
    throw new Error('The selected backup file is empty.');
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('The selected file is not valid JSON.');
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Invalid CutiSG backup format.');
  }
  const obj = parsed as Record<string, unknown>;
  if (obj.app !== 'CutiSG' || obj.schemaVersion !== FULL_BACKUP_SCHEMA_VERSION) {
    throw new Error('Unsupported backup file version. Please export a fresh CutiSG JSON backup.');
  }
  if (!obj.settings || typeof obj.settings !== 'object' || Array.isArray(obj.settings)) {
    throw new Error('Backup is missing profile and settings data.');
  }
  if (!Array.isArray(obj.records)) {
    throw new Error('Backup is missing leave records.');
  }
  if (!Array.isArray(obj.specialHolidays)) {
    throw new Error('Backup is missing special holiday entries.');
  }

  const validTypes = new Set(['AL', 'SL', 'CO', 'CL']);
  const validStatuses = new Set(['taken', 'planned', 'retroactive']);

  const validatedRecords: LeaveRecord[] = obj.records.map((item, idx) => {
    if (!item || typeof item !== 'object') {
      throw new Error(`Leave record #${idx + 1} is malformed.`);
    }
    const r = item as Record<string, unknown>;
    const startDate = typeof r.startDate === 'string' ? r.startDate : '';
    const endDate = typeof r.endDate === 'string' ? r.endDate : '';
    const type = typeof r.type === 'string' ? r.type : '';
    const status = typeof r.status === 'string' ? r.status : 'planned';
    const days = Number(r.days);
    if (!validTypes.has(type)) {
      throw new Error(`Leave record #${idx + 1} has an unknown leave type.`);
    }
    if (!isValidISODate(startDate) || !isValidISODate(endDate) || endDate < startDate) {
      throw new Error(`Leave record #${idx + 1} has invalid dates.`);
    }
    if (!Number.isFinite(days) || days < 0.5) {
      throw new Error(`Leave record #${idx + 1} has an invalid day count.`);
    }
    if (!validStatuses.has(status)) {
      throw new Error(`Leave record #${idx + 1} has an invalid status.`);
    }
    return {
      ...(r as unknown as LeaveRecord),
      id: typeof r.id === 'string' && r.id.trim() ? r.id : `restored-${idx + 1}`,
      title: typeof r.title === 'string' ? r.title : type,
      startDate,
      endDate,
      days,
      type: type as LeaveRecord['type'],
      status: status as LeaveRecord['status'],
      createdAt: typeof r.createdAt === 'string' ? r.createdAt : new Date().toISOString(),
    };
  });

  const validatedSpecials: SpecialHoliday[] = obj.specialHolidays.map((item, idx) => {
    if (!item || typeof item !== 'object') {
      throw new Error(`Special holiday #${idx + 1} is malformed.`);
    }
    const h = item as Record<string, unknown>;
    if (typeof h.name !== 'string' || !h.name.trim() || typeof h.date !== 'string' || !isValidISODate(h.date)) {
      throw new Error(`Special holiday #${idx + 1} has an invalid name or date.`);
    }
    return {
      ...(h as unknown as SpecialHoliday),
      id: typeof h.id === 'string' && h.id.trim() ? h.id : `special-${idx + 1}`,
      isSpecial: true,
      name: h.name.trim(),
      date: h.date,
    };
  });

  const manualCredits = Number(obj.manualCompOffCredits);

  return {
    schemaVersion: FULL_BACKUP_SCHEMA_VERSION,
    app: 'CutiSG',
    exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
    settings: obj.settings as UserSettings,
    records: validatedRecords,
    specialHolidays: validatedSpecials,
    manualCompOffCredits: Number.isFinite(manualCredits) && manualCredits >= 0 ? manualCredits : 0,
  };
}

export function triggerDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
