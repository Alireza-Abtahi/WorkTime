import type { CalendarSystem, WorkSession } from '../types/work';

const LOCAL_STORAGE_KEY = 'workledger_sessions_v1';
const CALENDAR_SYSTEM_KEY = 'workledger_calendar_system_v1';
const MONTHLY_TARGET_KEY = 'workledger_monthly_target_hours_v1';
const DAILY_TARGET_KEY = 'workledger_daily_target_hours_v1';
const WEEKLY_TARGET_KEY = 'workledger_weekly_target_hours_v1';
const CURRENCY_KEY = 'workledger_currency_v1';
const MONTHLY_INCOME_KEY = 'workledger_monthly_income_v1';
const USD_TOMAN_KEY = 'workledger_usd_toman_v1';
const SIDE_INCOME_KEY = 'workledger_side_income_v1';
const LANG_KEY = 'workledger_lang_v1';
const PRINT_OPTIONS_KEY = 'workledger_print_options_v1';
const PAUSED_FROM_KEY = 'workledger_paused_from_v1';
const FEATURES_KEY = 'workledger_features_v1';
const APPLIED_COMMAND_ID_KEY = 'workledger_applied_command_id_v1';
const NOTIFICATION_ASKED_KEY = 'workledger_notification_asked_v1';
const DB_NAME = 'workledger_offline_db';
const DB_VERSION = 1;
const STORE_NAME = 'sessions';

/** Reads a non-negative hour count, falling back to `fallback` when unset/bad. */
function loadHours(key: string, fallback: number): number {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return fallback;
    const n = Number(raw);
    return Number.isFinite(n) && n >= 0 ? n : fallback;
  } catch {
    return fallback;
  }
}

function saveHours(key: string, hours: number): void {
  if (typeof window === 'undefined') return;
  try {
    const safe = Number.isFinite(hours) && hours >= 0 ? hours : 0;
    window.localStorage.setItem(key, String(safe));
  } catch {
    // Ignore storage errors
  }
}

export function loadMonthlyTargetHours(): number {
  return loadHours(MONTHLY_TARGET_KEY, 160);
}

export function saveMonthlyTargetHours(hours: number): void {
  saveHours(MONTHLY_TARGET_KEY, hours);
}

/** Daily goal in hours. 0 hides the goal display. */
export function loadDailyTargetHours(): number {
  return loadHours(DAILY_TARGET_KEY, 0);
}

export function saveDailyTargetHours(hours: number): void {
  saveHours(DAILY_TARGET_KEY, hours);
}

/** Weekly goal in hours (Saturday → Friday). 0 hides the goal display. */
export function loadWeeklyTargetHours(): number {
  return loadHours(WEEKLY_TARGET_KEY, 0);
}

export function saveWeeklyTargetHours(hours: number): void {
  saveHours(WEEKLY_TARGET_KEY, hours);
}

/**
 * Epoch ms of the moment the current break started, or 0 when not on a break.
 * A break is stored natively too, so the widget can show it while the app is closed.
 */
export function loadPausedFrom(): number {
  if (typeof window === 'undefined') return 0;
  try {
    const raw = window.localStorage.getItem(PAUSED_FROM_KEY);
    if (!raw) return 0;
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? n : 0;
  } catch {
    return 0;
  }
}

export function savePausedFrom(ms: number): void {
  if (typeof window === 'undefined') return;
  try {
    if (ms > 0) window.localStorage.setItem(PAUSED_FROM_KEY, String(ms));
    else window.localStorage.removeItem(PAUSED_FROM_KEY);
  } catch {
    // Ignore storage errors
  }
}

/** Which optional features the user wants to see. Everything defaults to on. */
export interface FeatureToggles {
  weeklyStats: boolean;
  earnings: boolean;
  breakButton: boolean;
  liveNotification: boolean;
  calendarTab: boolean;
  historyTab: boolean;
}

export const DEFAULT_FEATURES: FeatureToggles = {
  weeklyStats: true,
  earnings: true,
  breakButton: true,
  liveNotification: true,
  calendarTab: true,
  historyTab: true,
};

export function loadFeatureToggles(): FeatureToggles {
  if (typeof window === 'undefined') return { ...DEFAULT_FEATURES };
  try {
    const raw = window.localStorage.getItem(FEATURES_KEY);
    if (!raw) return { ...DEFAULT_FEATURES };
    const parsed = JSON.parse(raw) as Partial<FeatureToggles>;
    if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_FEATURES };
    return { ...DEFAULT_FEATURES, ...parsed };
  } catch {
    return { ...DEFAULT_FEATURES };
  }
}

export function saveFeatureToggles(features: FeatureToggles): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(FEATURES_KEY, JSON.stringify(features));
  } catch {
    // Ignore storage errors
  }
}

/**
 * Highest native clock command the web app has already applied.
 *
 * Persisted next to the sessions it changed, so a crash between the two writes
 * cannot make the app replay a command and double count a shift.
 */
export function loadAppliedCommandId(): number {
  if (typeof window === 'undefined') return 0;
  try {
    const raw = window.localStorage.getItem(APPLIED_COMMAND_ID_KEY);
    if (!raw) return 0;
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  } catch {
    return 0;
  }
}

export function saveAppliedCommandId(id: number): void {
  if (typeof window === 'undefined') return;
  try {
    const safe = Number.isFinite(id) && id > 0 ? Math.floor(id) : 0;
    window.localStorage.setItem(APPLIED_COMMAND_ID_KEY, String(safe));
  } catch {
    // Ignore storage errors
  }
}

/**
 * Whether the Android notification permission has already been asked for.
 * The prompt is shown once, so declining it never turns into a nag on every
 * app launch.
 */
export function hasAskedNotificationPermission(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(NOTIFICATION_ASKED_KEY) === '1';
  } catch {
    return false;
  }
}

export function markNotificationPermissionAsked(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(NOTIFICATION_ASKED_KEY, '1');
  } catch {
    // Ignore storage errors
  }
}

/**
 * Stable key for one month of income, e.g. `gregorian:2026-12`. The calendar
 * system is part of the key because a Jalali month and a Gregorian month are
 * not the same stretch of days.
 */
export function monthIncomeKey(
  system: CalendarSystem,
  year: number,
  monthIndex: number
): string {
  const mm = String(monthIndex + 1).padStart(2, '0');
  return `${system}:${year}-${mm}`;
}

/** Every income the user has entered, keyed by {@link monthIncomeKey}. */
export function loadMonthlyIncomes(): Record<string, number> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(MONTHLY_INCOME_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return {};
    const out: Record<string, number> = {};
    for (const [key, value] of Object.entries(parsed)) {
      const n = Number(value);
      if (Number.isFinite(n) && n > 0) out[key] = n;
    }
    return out;
  } catch {
    return {};
  }
}

export function saveMonthlyIncomes(map: Record<string, number>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(MONTHLY_INCOME_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage errors
  }
}

/** Default pay currency: the user is paid in Toman. */
const DEFAULT_CURRENCY = 'تومان';

export function loadCurrency(): string {
  if (typeof window === 'undefined') return DEFAULT_CURRENCY;
  try {
    const raw = window.localStorage.getItem(CURRENCY_KEY);
    // '$' was the old hard-coded default nobody ever picked — migrate it.
    if (!raw || raw === '$') return DEFAULT_CURRENCY;
    return raw;
  } catch {
    return DEFAULT_CURRENCY;
  }
}

export function saveCurrency(currency: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CURRENCY_KEY, currency || DEFAULT_CURRENCY);
  } catch {
    // Ignore storage errors
  }
}

/**
 * How many Tomans buy one US Dollar, e.g. 90000. 0 means "not set yet" and
 * hides every dollar conversion in the app.
 */
export function loadUsdToToman(): number {
  if (typeof window === 'undefined') return 0;
  try {
    const raw = window.localStorage.getItem(USD_TOMAN_KEY);
    if (raw === null) return 0;
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? n : 0;
  } catch {
    return 0;
  }
}

export function saveUsdToToman(rate: number): void {
  if (typeof window === 'undefined') return;
  try {
    const safe = Number.isFinite(rate) && rate > 0 ? rate : 0;
    window.localStorage.setItem(USD_TOMAN_KEY, String(safe));
  } catch {
    // Ignore storage errors
  }
}

/** One entry of income earned outside the main job (side gigs, freelance). */
export interface SideIncomeEntry {
  id: string;
  /** Local date key, e.g. `2026-12-11`. */
  dateKey: string;
  amount: number;
  note: string;
}

export function loadSideIncome(): SideIncomeEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(SIDE_INCOME_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (e): e is SideIncomeEntry =>
        !!e &&
        typeof e === 'object' &&
        typeof (e as SideIncomeEntry).id === 'string' &&
        typeof (e as SideIncomeEntry).dateKey === 'string' &&
        Number.isFinite((e as SideIncomeEntry).amount) &&
        (e as SideIncomeEntry).amount > 0
    );
  } catch {
    return [];
  }
}

export function saveSideIncome(entries: SideIncomeEntry[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SIDE_INCOME_KEY, JSON.stringify(entries));
  } catch {
    // Ignore storage errors
  }
}

export type AppLang = 'en' | 'fa';

export function loadLang(): AppLang {
  if (typeof window === 'undefined') return 'en';
  try {
    return window.localStorage.getItem(LANG_KEY) === 'fa' ? 'fa' : 'en';
  } catch {
    return 'en';
  }
}

export function saveLang(lang: AppLang): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LANG_KEY, lang);
  } catch {
    // Ignore storage errors
  }
}

/** Which sections of the monthly report end up on paper. */
export interface PrintOptions {
  summary: boolean;
  income: boolean;
  sideIncome: boolean;
  dailyBreakdown: boolean;
}

export const DEFAULT_PRINT_OPTIONS: PrintOptions = {
  summary: true,
  income: true,
  sideIncome: true,
  dailyBreakdown: true,
};

export function loadPrintOptions(): PrintOptions {
  if (typeof window === 'undefined') return { ...DEFAULT_PRINT_OPTIONS };
  try {
    const raw = window.localStorage.getItem(PRINT_OPTIONS_KEY);
    if (!raw) return { ...DEFAULT_PRINT_OPTIONS };
    const parsed = JSON.parse(raw) as Partial<PrintOptions>;
    if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_PRINT_OPTIONS };
    return { ...DEFAULT_PRINT_OPTIONS, ...parsed };
  } catch {
    return { ...DEFAULT_PRINT_OPTIONS };
  }
}

export function savePrintOptions(options: PrintOptions): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PRINT_OPTIONS_KEY, JSON.stringify(options));
  } catch {
    // Ignore storage errors
  }
}

export function loadCalendarSystem(): CalendarSystem {
  if (typeof window === 'undefined') return 'gregorian';
  try {
    const val = window.localStorage.getItem(CALENDAR_SYSTEM_KEY);
    return val === 'jalali' ? 'jalali' : 'gregorian';
  } catch {
    return 'gregorian';
  }
}

export function saveCalendarSystem(system: CalendarSystem): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CALENDAR_SYSTEM_KEY, system);
  } catch {
    // Ignore storage errors
  }
}

export function loadSessionsSync(): WorkSession[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed;
  } catch {
    return [];
  }
}

export function saveSessionsSync(sessions: WorkSession[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(sessions));
  } catch {
    // Storage quota exceeded or unavailable; IndexedDB fallback still runs
  }
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB open error'));
  });
}

export async function loadSessionsFromIDB(): Promise<WorkSession[] | null> {
  try {
    const db = await openDatabase();
    return await new Promise<WorkSession[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const items = (req.result as WorkSession[]) ?? [];
        items.sort(
          (a, b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime()
        );
        resolve(items);
      };
      req.onerror = () => reject(req.error);
      tx.oncomplete = () => db.close();
    });
  } catch {
    return null;
  }
}

export async function saveSessionsToIDB(sessions: WorkSession[]): Promise<void> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.clear();
      for (const s of sessions) {
        store.put(s);
      }
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
    });
  } catch {
    // Graceful no-op if IndexedDB is blocked in private mode
  }
}

export async function requestPersistentStorage(): Promise<void> {
  try {
    if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
      await navigator.storage.persist();
    }
  } catch {
    // Ignore unsupported browsers
  }
}
