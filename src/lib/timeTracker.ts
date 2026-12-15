import type {
  BackupPayload,
  CalendarSystem,
  DaySummary,
  MonthSummary,
  RestoreResult,
  WorkSession,
} from '../types/work';
import {
  dateKeyToJalali,
  formatJalaliDateLong,
  formatJalaliDateNumeric,
  formatJalaliDateShort,
  formatJalaliMonthTitle,
  getJalaliMonthLength,
  jalaliToDateKey,
} from './jalali';
import { getAppLang, translate } from './i18n';

export function generateSessionId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `ws_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function pad2(n: number): string {
  return String(Math.floor(Math.abs(n))).padStart(2, '0');
}

export function toLocalDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function toLocalTimeInputValue(date: Date): string {
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

export function parseLocalDateAndTime(dateKey: string, timeHHMM: string): Date | null {
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey.trim());
  const timeMatch = /^(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(timeHHMM.trim());
  if (!dateMatch || !timeMatch) return null;

  const year = Number(dateMatch[1]);
  const month = Number(dateMatch[2]) - 1;
  const day = Number(dateMatch[3]);
  const hour = Number(timeMatch[1]);
  const minute = Number(timeMatch[2]);
  const second = timeMatch[3] ? Number(timeMatch[3]) : 0;

  if (month < 0 || month > 11 || day < 1 || day > 31 || hour > 23 || minute > 59 || second > 59) {
    return null;
  }

  const d = new Date(year, month, day, hour, minute, second, 0);
  if (
    d.getFullYear() !== year ||
    d.getMonth() !== month ||
    d.getDate() !== day
  ) {
    return null;
  }
  return d;
}

export function formatTime24(isoOrDate: string | Date): string {
  const d = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(d.getTime())) return '--:--';
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

export function formatTime24WithSeconds(isoOrDate: string | Date): string {
  const d = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(d.getTime())) return '--:--:--';
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
}

/** BCP-47 locale for the active UI language. */
function locale(): string {
  // fa-IR uses the Persian calendar by default, which would show Jalali dates
  // even when the user picked Gregorian. Pin Gregorian here; Jalali dates use
  // their own formatters in lib/jalali.ts.
  return getAppLang() === 'fa' ? 'fa-IR-u-ca-gregory' : 'en-US';
}

export function formatDateReadable(dateKeyOrDate: string | Date): string {
  const d =
    typeof dateKeyOrDate === 'string'
      ? /^\d{4}-\d{2}-\d{2}$/.test(dateKeyOrDate)
        ? parseLocalDateAndTime(dateKeyOrDate, '00:00')!
        : new Date(dateKeyOrDate)
      : dateKeyOrDate;
  if (!d || Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString(locale(), {
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatDateLong(date: Date): string {
  return date.toLocaleDateString(locale(), {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatMonthTitle(year: number, monthIndex: number): string {
  const d = new Date(year, monthIndex, 1);
  return d.toLocaleDateString(locale(), {
    month: 'long',
    year: 'numeric',
  });
}

export function formatDateReadableForCalendar(
  dateKeyOrDate: string | Date,
  calendarSystem: CalendarSystem
): string {
  if (calendarSystem === 'jalali') {
    const key =
      typeof dateKeyOrDate === 'string'
        ? /^\d{4}-\d{2}-\d{2}$/.test(dateKeyOrDate)
          ? dateKeyOrDate
          : toLocalDateKey(new Date(dateKeyOrDate))
        : toLocalDateKey(dateKeyOrDate);
    return formatJalaliDateShort(key);
  }
  return formatDateReadable(dateKeyOrDate);
}

export function formatDateLongForCalendar(
  date: Date,
  calendarSystem: CalendarSystem
): string {
  if (calendarSystem === 'jalali') {
    return formatJalaliDateLong(date);
  }
  return formatDateLong(date);
}

export function formatMonthTitleForCalendar(
  year: number,
  monthIndex: number,
  calendarSystem: CalendarSystem
): string {
  if (calendarSystem === 'jalali') {
    return formatJalaliMonthTitle(year, monthIndex);
  }
  return formatMonthTitle(year, monthIndex);
}

export function formatDurationHM(ms: number): string {
  const safeMs = Math.max(0, ms);
  const totalMinutes = Math.floor(safeMs / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (getAppLang() === 'fa') {
    return `${hours} ساعت ${pad2(minutes)} دقیقه`;
  }
  return `${hours}h ${pad2(minutes)}m`;
}

export function formatDurationHMS(ms: number): string {
  const safeMs = Math.max(0, ms);
  const totalSeconds = Math.floor(safeMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `${pad2(hours)}:${pad2(minutes)}:${pad2(seconds)}`;
}

export function formatDecimalHours(ms: number): string {
  const safeMs = Math.max(0, ms);
  return (safeMs / 3600000).toFixed(2);
}

/**
 * Formats an amount of money, e.g. "$1,234.50". Latin symbols go in front
 * (`$1,234.50`) while word currencies like تومان go after the number
 * (`1,234.50 تومان`), which is how each is normally written.
 */
export function formatCurrency(amount: number, currency: string): string {
  if (!Number.isFinite(amount)) return '';
  const safe = Math.max(0, amount);
  const num = safe.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const suffixStyle = /[^\x20-\x7E]/.test(currency);
  return suffixStyle ? `${num} ${currency}` : `${currency}${num}`;
}

/** Tomans → US dollars at `tomanPerUsd`. Returns null when the rate is unset. */
export function tomanToUsd(
  amount: number,
  tomanPerUsd: number
): number | null {
  if (!Number.isFinite(tomanPerUsd) || tomanPerUsd <= 0) return null;
  if (!Number.isFinite(amount) || amount <= 0) return null;
  return amount / tomanPerUsd;
}

/** True when a local date key falls inside the given year/month. */
export function isDateKeyInMonth(
  dateKey: string,
  year: number,
  monthIndex: number,
  system: CalendarSystem
): boolean {
  if (system === 'jalali') {
    const j = dateKeyToJalali(dateKey);
    return !!j && j.jy === year && j.jm === monthIndex + 1;
  }
  return dateKey.startsWith(`${year}-${pad2(monthIndex + 1)}-`);
}

export function getSessionDurationMs(session: WorkSession): number {
  if (!session.endTime) return 0;
  const startMs = new Date(session.startTime).getTime();
  const endMs = new Date(session.endTime).getTime();
  if (Number.isNaN(startMs) || Number.isNaN(endMs)) return 0;
  // Never deduct lunch breaks or pauses automatically; full elapsed time counts.
  return Math.max(0, endMs - startMs);
}

export function getActiveSession(sessions: WorkSession[]): WorkSession | null {
  return sessions.find((s) => s.endTime === null) ?? null;
}

export function validateSessionTimes(
  startIso: string,
  endIso: string | null,
  requireEnd: boolean = true
): string | null {
  const startMs = new Date(startIso).getTime();
  if (Number.isNaN(startMs)) {
    return 'Please provide a valid start date and time.';
  }

  if (endIso === null) {
    if (requireEnd) {
      return 'Please provide an end date and time.';
    }
    return null;
  }

  const endMs = new Date(endIso).getTime();
  if (Number.isNaN(endMs)) {
    return 'Please provide a valid end date and time.';
  }
  if (endMs < startMs) {
    return 'End time cannot be earlier than start time.';
  }
  if (endMs === startMs) {
    return 'End time must be after start time.';
  }
  return null;
}

export function startWorkSession(
  sessions: WorkSession[],
  now: Date = new Date(),
  note?: string
): { sessions: WorkSession[]; created?: WorkSession; error?: string } {
  if (getActiveSession(sessions)) {
    return {
      sessions,
      error: 'A work session is already active. End the current session before starting a new one.',
    };
  }

  const iso = now.toISOString();
  const created: WorkSession = {
    id: generateSessionId(),
    startTime: iso,
    endTime: null,
    note: note?.trim() || undefined,
    createdAt: iso,
    updatedAt: iso,
  };

  return {
    sessions: [created, ...sessions],
    created,
  };
}

export function endWorkSession(
  sessions: WorkSession[],
  now: Date = new Date()
): { sessions: WorkSession[]; finished?: WorkSession; error?: string } {
  const active = getActiveSession(sessions);
  if (!active) {
    return {
      sessions,
      error: 'There is no active work session to end.',
    };
  }

  const startMs = new Date(active.startTime).getTime();
  const endMs = Math.max(now.getTime(), startMs + 1000);
  const endIso = new Date(endMs).toISOString();

  const finished: WorkSession = {
    ...active,
    endTime: endIso,
    updatedAt: new Date().toISOString(),
  };

  return {
    sessions: sessions.map((s) => (s.id === active.id ? finished : s)),
    finished,
  };
}

export function addManualSession(
  sessions: WorkSession[],
  input: { startTime: string; endTime: string; note?: string }
): { sessions: WorkSession[]; created?: WorkSession; error?: string } {
  const validationError = validateSessionTimes(input.startTime, input.endTime, true);
  if (validationError) {
    return { sessions, error: validationError };
  }

  const nowIso = new Date().toISOString();
  const created: WorkSession = {
    id: generateSessionId(),
    startTime: new Date(input.startTime).toISOString(),
    endTime: new Date(input.endTime).toISOString(),
    note: input.note?.trim() || undefined,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  return {
    sessions: [created, ...sessions],
    created,
  };
}

export function updateSession(
  sessions: WorkSession[],
  id: string,
  input: { startTime: string; endTime: string | null; note?: string }
): { sessions: WorkSession[]; updated?: WorkSession; error?: string } {
  const existing = sessions.find((s) => s.id === id);
  if (!existing) {
    return { sessions, error: 'Session not found.' };
  }

  const isCurrentlyActive = existing.endTime === null && input.endTime === null;
  const validationError = validateSessionTimes(
    input.startTime,
    input.endTime,
    !isCurrentlyActive
  );
  if (validationError) {
    return { sessions, error: validationError };
  }

  if (isCurrentlyActive && new Date(input.startTime).getTime() > Date.now()) {
    return {
      sessions,
      error: 'Active session start time cannot be in the future.',
    };
  }

  const updated: WorkSession = {
    ...existing,
    startTime: new Date(input.startTime).toISOString(),
    endTime: input.endTime ? new Date(input.endTime).toISOString() : null,
    note: input.note?.trim() || undefined,
    updatedAt: new Date().toISOString(),
  };

  return {
    sessions: sessions.map((s) => (s.id === id ? updated : s)),
    updated,
  };
}

export function deleteSession(sessions: WorkSession[], id: string): WorkSession[] {
  return sessions.filter((s) => s.id !== id);
}

/**
 * Computes exact overlap in milliseconds between a session and a local calendar window [rangeStartMs, rangeEndMs).
 * Handles both same-day and cross-midnight shifts accurately without deducting breaks.
 */
export function getSessionOverlapMs(
  session: WorkSession,
  rangeStartMs: number,
  rangeEndMs: number
): number {
  if (!session.endTime) return 0;
  const sStart = new Date(session.startTime).getTime();
  const sEnd = new Date(session.endTime).getTime();
  if (Number.isNaN(sStart) || Number.isNaN(sEnd) || sEnd <= sStart) return 0;

  const overlapStart = Math.max(sStart, rangeStartMs);
  const overlapEnd = Math.min(sEnd, rangeEndMs);
  return Math.max(0, overlapEnd - overlapStart);
}

export function getDayRangeMs(dateKey: string): { startMs: number; endMs: number } {
  const startDate = parseLocalDateAndTime(dateKey, '00:00');
  if (!startDate) return { startMs: 0, endMs: 0 };
  const endDate = new Date(
    startDate.getFullYear(),
    startDate.getMonth(),
    startDate.getDate() + 1,
    0,
    0,
    0,
    0
  );
  return { startMs: startDate.getTime(), endMs: endDate.getTime() };
}

export function getDaySummary(
  sessions: WorkSession[],
  dateKey: string
): DaySummary {
  const { startMs, endMs } = getDayRangeMs(dateKey);
  const daySessions: WorkSession[] = [];
  let completedMs = 0;
  let hasActive = false;

  for (const s of sessions) {
    const overlap = getSessionOverlapMs(s, startMs, endMs);
    const startsOnDay = toLocalDateKey(new Date(s.startTime)) === dateKey;
    if (overlap > 0 || (startsOnDay && s.endTime === null)) {
      daySessions.push(s);
      if (s.endTime === null) {
        hasActive = true;
      } else {
        completedMs += overlap;
      }
    }
  }

  daySessions.sort(
    (a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime()
  );

  return {
    dateKey,
    sessions: daySessions,
    sessionCount: daySessions.length,
    totalMs: completedMs,
    completedMs,
    activeMs: 0,
    hasActive,
  };
}

export function getMonthSummary(
  sessions: WorkSession[],
  year: number,
  monthIndex: number,
  calendarSystem: CalendarSystem = 'gregorian'
): MonthSummary {
  const daysInMonth =
    calendarSystem === 'jalali'
      ? getJalaliMonthLength(year, monthIndex + 1)
      : new Date(year, monthIndex + 1, 0).getDate();
  const dayMap: MonthSummary['dayMap'] = {};
  const uniqueSessionIds = new Set<string>();
  let totalMs = 0;
  let daysWorked = 0;

  for (let day = 1; day <= daysInMonth; day++) {
    const dateKey =
      calendarSystem === 'jalali'
        ? jalaliToDateKey(year, monthIndex + 1, day)
        : `${year}-${pad2(monthIndex + 1)}-${pad2(day)}`;
    const summary = getDaySummary(sessions, dateKey);
    if (summary.sessionCount > 0) {
      dayMap[dateKey] = {
        totalMs: summary.totalMs,
        sessionCount: summary.sessionCount,
        hasActive: summary.hasActive,
      };
      totalMs += summary.totalMs;
      if (summary.totalMs > 0 || summary.sessions.some((s) => s.endTime !== null)) {
        daysWorked += 1;
      }
      for (const s of summary.sessions) {
        uniqueSessionIds.add(s.id);
      }
    }
  }

  return {
    year,
    monthIndex,
    totalMs,
    daysWorked,
    totalSessions: uniqueSessionIds.size,
    averageMsPerWorkingDay: daysWorked > 0 ? totalMs / daysWorked : 0,
    dayMap,
  };
}

export interface WeekSummary {
  startKey: string; // date key of the first day of the week (Saturday)
  endKey: string; // date key of the last day of the week (Friday)
  totalMs: number;
  daysWorked: number;
  totalSessions: number;
  averageMsPerWorkingDay: number;
  dayMap: Record<
    string,
    { totalMs: number; sessionCount: number; hasActive: boolean }
  >;
}

/**
 * Returns the date key of the Saturday that starts the week containing dateKey.
 * Weeks run Saturday → Friday (Iranian/Jalali convention).
 */
export function getWeekStartKey(dateKey: string): string {
  const d = parseLocalDateAndTime(dateKey, '00:00');
  if (!d) return dateKey;
  const offset = (d.getDay() + 1) % 7; // Sat(6)→0, Sun(0)→1, … Fri(5)→6
  d.setDate(d.getDate() - offset);
  return toLocalDateKey(d);
}

export function getWeekSummary(
  sessions: WorkSession[],
  startKey: string
): WeekSummary {
  const start = parseLocalDateAndTime(startKey, '00:00');
  if (!start) {
    return {
      startKey,
      endKey: startKey,
      totalMs: 0,
      daysWorked: 0,
      totalSessions: 0,
      averageMsPerWorkingDay: 0,
      dayMap: {},
    };
  }

  const dayMap: WeekSummary['dayMap'] = {};
  const uniqueSessionIds = new Set<string>();
  let totalMs = 0;
  let daysWorked = 0;
  let endKey = startKey;

  for (let i = 0; i < 7; i++) {
    const d = new Date(
      start.getFullYear(),
      start.getMonth(),
      start.getDate() + i
    );
    const dateKey = toLocalDateKey(d);
    endKey = dateKey;
    const summary = getDaySummary(sessions, dateKey);
    if (summary.sessionCount > 0) {
      dayMap[dateKey] = {
        totalMs: summary.totalMs,
        sessionCount: summary.sessionCount,
        hasActive: summary.hasActive,
      };
      totalMs += summary.totalMs;
      if (summary.totalMs > 0 || summary.sessions.some((s) => s.endTime !== null)) {
        daysWorked += 1;
      }
      for (const s of summary.sessions) {
        uniqueSessionIds.add(s.id);
      }
    }
  }

  return {
    startKey,
    endKey,
    totalMs,
    daysWorked,
    totalSessions: uniqueSessionIds.size,
    averageMsPerWorkingDay: daysWorked > 0 ? totalMs / daysWorked : 0,
    dayMap,
  };
}

export interface MonthlyTargetProgress {
  targetMs: number;
  completedMs: number;
  remainingMs: number;
  overtimeMs: number;
  percent: number;
  isMet: boolean;
}

export function computeMonthlyTargetProgress(
  completedMs: number,
  targetHours: number
): MonthlyTargetProgress | null {
  if (!Number.isFinite(targetHours) || targetHours <= 0) return null;
  const targetMs = targetHours * 3600000;
  const safeCompleted = Math.max(0, completedMs);
  const diff = safeCompleted - targetMs;
  return {
    targetMs,
    completedMs: safeCompleted,
    remainingMs: diff < 0 ? Math.abs(diff) : 0,
    overtimeMs: diff > 0 ? diff : 0,
    percent: Math.min(100, Math.round((safeCompleted / targetMs) * 100)),
    isMet: diff >= 0,
  };
}

/**
 * Goal progress for any target (daily, weekly or monthly hours).
 * Returns null when the target is 0 / unset, which hides the display.
 */
export const computeTargetProgress = computeMonthlyTargetProgress;

export function getAllSessionDaySummaries(
  sessions: WorkSession[]
): DaySummary[] {
  const dateKeys = new Set<string>();
  for (const s of sessions) {
    const start = new Date(s.startTime);
    if (Number.isNaN(start.getTime())) continue;
    dateKeys.add(toLocalDateKey(start));
    if (s.endTime) {
      const end = new Date(s.endTime);
      if (!Number.isNaN(end.getTime())) {
        const endKey = toLocalDateKey(end);
        const endMidnight = parseLocalDateAndTime(endKey, '00:00');
        if (endKey !== toLocalDateKey(start) && endMidnight && end.getTime() > endMidnight.getTime()) {
          const cursor = new Date(start.getFullYear(), start.getMonth(), start.getDate());
          const limit = new Date(end.getFullYear(), end.getMonth(), end.getDate());
          while (cursor <= limit) {
            dateKeys.add(toLocalDateKey(cursor));
            cursor.setDate(cursor.getDate() + 1);
          }
        }
      }
    }
  }

  const summaries = Array.from(dateKeys)
    .map((key) => getDaySummary(sessions, key))
    .filter((d) => d.sessionCount > 0);

  summaries.sort((a, b) => (a.dateKey < b.dateKey ? 1 : -1));
  return summaries;
}

function escapeCsvCell(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function exportSessionsToCSV(
  sessions: WorkSession[],
  calendarSystem: CalendarSystem = 'gregorian'
): string {
  const sorted = [...sessions].sort(
    (a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime()
  );

  const includeJalali = calendarSystem === 'jalali';
  const headers = [
    translate('Session ID'),
    ...(includeJalali ? [translate('Start Date (Jalali)')] : []),
    translate('Start Date'),
    translate('Entrance Time (24h)'),
    ...(includeJalali ? [translate('End Date (Jalali)')] : []),
    translate('End Date'),
    translate('Exit Time (24h)'),
    translate('Duration (HH:MM)'),
    translate('Duration (Hours)'),
    translate('Status'),
    translate('Note'),
  ];

  const rows = sorted.map((s) => {
    const startDate = new Date(s.startTime);
    const endDate = s.endTime ? new Date(s.endTime) : null;
    const startKey = toLocalDateKey(startDate);
    const endKey = endDate ? toLocalDateKey(endDate) : '';
    const durationMs = getSessionDurationMs(s);
    const totalMinutes = Math.floor(durationMs / 60000);
    const hhmm = endDate
      ? `${pad2(Math.floor(totalMinutes / 60))}:${pad2(totalMinutes % 60)}`
      : '';
    const decimalHours = endDate ? formatDecimalHours(durationMs) : '';

    return [
      s.id,
      ...(includeJalali ? [formatJalaliDateNumeric(startKey)] : []),
      startKey,
      formatTime24(startDate),
      ...(includeJalali ? [endKey ? formatJalaliDateNumeric(endKey) : ''] : []),
      endKey,
      endDate ? formatTime24(endDate) : '',
      hhmm,
      decimalHours,
      s.endTime ? translate('Completed') : translate('Entrance Saved'),
      s.note ?? '',
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  // Prepend UTF-8 BOM for Excel compatibility
  return '\uFEFF' + [headers.map(escapeCsvCell).join(','), ...rows].join('\r\n');
}

export function createBackupPayload(sessions: WorkSession[]): BackupPayload {
  return {
    version: 1,
    appName: 'WorkLedger',
    exportedAt: new Date().toISOString(),
    sessions: [...sessions].sort(
      (a, b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime()
    ),
  };
}

function isValidSessionCandidate(raw: unknown): raw is WorkSession {
  if (!raw || typeof raw !== 'object') return false;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.id !== 'string' || !obj.id.trim()) return false;
  if (typeof obj.startTime !== 'string') return false;
  if (obj.endTime !== null && typeof obj.endTime !== 'string') return false;
  const err = validateSessionTimes(obj.startTime, obj.endTime, false);
  return err === null;
}

export function restoreFromBackup(
  existingSessions: WorkSession[],
  rawPayload: unknown
): RestoreResult {
  let candidates: unknown[] = [];
  if (Array.isArray(rawPayload)) {
    candidates = rawPayload;
  } else if (
    rawPayload &&
    typeof rawPayload === 'object' &&
    Array.isArray((rawPayload as { sessions?: unknown[] }).sessions)
  ) {
    candidates = (rawPayload as { sessions: unknown[] }).sessions;
  } else {
    throw new Error('Invalid backup file format. Expected a WorkLedger JSON backup.');
  }

  const existingIds = new Set(existingSessions.map((s) => s.id));
  const existingSignatures = new Set(
    existingSessions.map(
      (s) => `${new Date(s.startTime).getTime()}::${s.endTime ? new Date(s.endTime).getTime() : 'ACTIVE'}`
    )
  );
  let hasActive = existingSessions.some((s) => s.endTime === null);

  const additions: WorkSession[] = [];
  let skippedDuplicates = 0;
  let invalidCount = 0;

  for (const item of candidates) {
    if (!isValidSessionCandidate(item)) {
      invalidCount += 1;
      continue;
    }

    const startIso = new Date(item.startTime).toISOString();
    const endIso = item.endTime ? new Date(item.endTime).toISOString() : null;
    const signature = `${new Date(startIso).getTime()}::${endIso ? new Date(endIso).getTime() : 'ACTIVE'}`;

    if (existingIds.has(item.id) || existingSignatures.has(signature)) {
      skippedDuplicates += 1;
      continue;
    }

    // Never allow restoring a second simultaneous active session
    if (endIso === null && hasActive) {
      skippedDuplicates += 1;
      continue;
    }

    if (endIso === null) {
      hasActive = true;
    }

    const normalized: WorkSession = {
      id: item.id,
      startTime: startIso,
      endTime: endIso,
      note: typeof item.note === 'string' && item.note.trim() ? item.note.trim() : undefined,
      createdAt: typeof item.createdAt === 'string' ? item.createdAt : new Date().toISOString(),
      updatedAt: typeof item.updatedAt === 'string' ? item.updatedAt : new Date().toISOString(),
    };

    existingIds.add(normalized.id);
    existingSignatures.add(signature);
    additions.push(normalized);
  }

  const mergedSessions = [...additions, ...existingSessions].sort(
    (a, b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime()
  );

  return {
    mergedSessions,
    addedCount: additions.length,
    skippedDuplicates,
    invalidCount,
  };
}
