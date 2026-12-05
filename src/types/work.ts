export type CalendarSystem = 'gregorian' | 'jalali';

export interface WorkSession {
  id: string;
  startTime: string; // ISO 8601 string
  endTime: string | null; // ISO 8601 string, or null when entrance is waiting for exit
  note?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DaySummary {
  dateKey: string; // YYYY-MM-DD (local Gregorian key)
  sessions: WorkSession[];
  sessionCount: number;
  totalMs: number;
  completedMs: number;
  activeMs: number;
  hasActive: boolean;
}

export interface MonthSummary {
  year: number;
  monthIndex: number; // 0-11 (Gregorian 0=Jan, Jalali 0=Farvardin)
  totalMs: number;
  daysWorked: number;
  totalSessions: number;
  averageMsPerWorkingDay: number;
  dayMap: Record<string, { totalMs: number; sessionCount: number; hasActive: boolean }>;
}

export interface BackupPayload {
  version: number;
  appName: string;
  exportedAt: string;
  sessions: WorkSession[];
}

export interface RestoreResult {
  mergedSessions: WorkSession[];
  addedCount: number;
  skippedDuplicates: number;
  invalidCount: number;
}

export interface MonthlyTargetConfig {
  monthlyHours: number; // 0 disables target progress display
}
