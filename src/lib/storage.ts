import type { CalendarSystem, WorkSession } from '../types/work';

const LOCAL_STORAGE_KEY = 'workledger_sessions_v1';
const CALENDAR_SYSTEM_KEY = 'workledger_calendar_system_v1';
const MONTHLY_TARGET_KEY = 'workledger_monthly_target_hours_v1';
const HOURLY_RATE_KEY = 'workledger_hourly_rate_v1';
const CURRENCY_KEY = 'workledger_currency_v1';
const DB_NAME = 'workledger_offline_db';
const DB_VERSION = 1;
const STORE_NAME = 'sessions';

export function loadMonthlyTargetHours(): number {
  if (typeof window === 'undefined') return 160;
  try {
    const raw = window.localStorage.getItem(MONTHLY_TARGET_KEY);
    if (raw === null) return 160;
    const n = Number(raw);
    return Number.isFinite(n) && n >= 0 ? n : 160;
  } catch {
    return 160;
  }
}

export function saveMonthlyTargetHours(hours: number): void {
  if (typeof window === 'undefined') return;
  try {
    const safe = Number.isFinite(hours) && hours >= 0 ? hours : 0;
    window.localStorage.setItem(MONTHLY_TARGET_KEY, String(safe));
  } catch {
    // Ignore storage errors
  }
}

/** Hourly rate in the user's currency. 0 disables earnings display. */
export function loadHourlyRate(): number {
  if (typeof window === 'undefined') return 0;
  try {
    const raw = window.localStorage.getItem(HOURLY_RATE_KEY);
    if (raw === null) return 0;
    const n = Number(raw);
    return Number.isFinite(n) && n >= 0 ? n : 0;
  } catch {
    return 0;
  }
}

export function saveHourlyRate(rate: number): void {
  if (typeof window === 'undefined') return;
  try {
    const safe = Number.isFinite(rate) && rate >= 0 ? rate : 0;
    window.localStorage.setItem(HOURLY_RATE_KEY, String(safe));
  } catch {
    // Ignore storage errors
  }
}

export function loadCurrency(): string {
  if (typeof window === 'undefined') return '$';
  try {
    return window.localStorage.getItem(CURRENCY_KEY) || '$';
  } catch {
    return '$';
  }
}

export function saveCurrency(currency: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CURRENCY_KEY, currency || '$');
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
