import { Capacitor, registerPlugin } from '@capacitor/core';
import type { WorkSession } from '../types/work';
import {
  endWorkSession,
  formatTime24,
  getActiveSession,
  getDayRangeMs,
  getDaySummary,
  getWeekStartKey,
  getWeekSummary,
  startWorkSession,
  toLocalDateKey,
} from './timeTracker';

/**
 * Shape consumed by the native WidgetBridgePlugin / widget providers.
 *
 * The native side owns the clock state while the WebView is not running
 * (active start, break, queued commands) and adds live elapsed time on top of
 * the completed totals, so the widgets stay correct between pushes.
 */
interface WidgetPayload {
  /** Completed ms today (a running session is NOT included). */
  todayCompletedMs: number;
  /** Completed ms this week, Saturday → Friday (running session NOT included). */
  weekCompletedMs: number;
  /** Epoch ms the active session started, or 0 when clocked out. */
  activeStartMs: number;
  /** Local HH:MM the active session started, or null. */
  activeStartLabel: string | null;
  /** Epoch ms the current break started, or 0 when not on a break. */
  pausedFromMs: number;
  /** Epoch ms of local midnight today. */
  todayStartMs: number;
  /** Epoch ms of the start of this week (Saturday midnight). */
  weekStartMs: number;
  /** Highest native command id this payload has already applied. */
  appliedCommandId: number;
  /** Daily goal in ms, 0 = hidden. */
  dailyTargetMs: number;
  /** Weekly goal in ms, 0 = hidden. */
  weeklyTargetMs: number;
  /** ISO timestamp of when this payload was built. */
  updatedAt: string;
}

/** A clock action recorded natively (widget / notification buttons). */
export interface ClockCommand {
  id: number;
  /** 'start' | 'end' | 'pause' | 'resume' */
  type: string;
  /** Epoch ms the user pressed the button. */
  at: number;
}

export interface ClockSnapshot {
  commands: ClockCommand[];
  lastCommandId: number;
  activeStartMs: number;
  pausedFromMs: number;
}

interface WidgetBridgePlugin {
  refresh(options: { data: WidgetPayload }): Promise<void>;
  pullCommands(): Promise<ClockSnapshot>;
  ensureNotificationPermission(): Promise<{ granted: boolean }>;
  setNotificationEnabled(options: { enabled: boolean }): Promise<void>;
  openUrl(options: { url: string }): Promise<void>;
}

export const WidgetBridge = registerPlugin<WidgetBridgePlugin>('WidgetBridge');

export function isNative(): boolean {
  return Capacitor.isNativePlatform();
}

/**
 * Opens a link in the phone's browser. Inside the APK the WebView cannot
 * download files itself, so the native bridge hands the URL to Chrome — that
 * is how the update checker delivers the new APK. Falls back to a regular
 * window in the browser preview.
 */
export async function openExternalUrl(url: string): Promise<void> {
  if (isNative()) {
    try {
      await WidgetBridge.openUrl({ url });
      return;
    } catch {
      // Older APK without the bridge method - fall through to window.open.
    }
  }
  window.open(url, '_blank', 'noopener,noreferrer');
}

export interface PayloadContext {
  pausedFromMs: number;
  appliedCommandId: number;
  dailyTargetHours: number;
  weeklyTargetHours: number;
}

export function buildWidgetPayload(
  sessions: WorkSession[],
  now: Date = new Date(),
  ctx: PayloadContext
): WidgetPayload {
  const todayKey = toLocalDateKey(now);
  const weekStartKey = getWeekStartKey(todayKey);
  const day = getDaySummary(sessions, todayKey);
  const week = getWeekSummary(sessions, weekStartKey);
  const active = getActiveSession(sessions);

  let activeStartMs = 0;
  let activeStartLabel: string | null = null;
  if (active) {
    const startMs = new Date(active.startTime).getTime();
    if (!Number.isNaN(startMs)) {
      activeStartMs = startMs;
      activeStartLabel = formatTime24(active.startTime);
    }
  }

  return {
    todayCompletedMs: day.totalMs,
    weekCompletedMs: week.totalMs,
    activeStartMs,
    activeStartLabel,
    pausedFromMs: ctx.pausedFromMs > 0 ? ctx.pausedFromMs : 0,
    todayStartMs: getDayRangeMs(todayKey).startMs,
    weekStartMs: getDayRangeMs(weekStartKey).startMs,
    appliedCommandId: ctx.appliedCommandId,
    dailyTargetMs: Math.max(0, ctx.dailyTargetHours) * 3600000,
    weeklyTargetMs: Math.max(0, ctx.weeklyTargetHours) * 3600000,
    updatedAt: now.toISOString(),
  };
}

/**
 * Pushes the latest stats to the Android home screen widgets and the live
 * notification. No-op on the web/PWA build.
 */
export function syncWidgets(payload: WidgetPayload): void {
  if (!isNative()) return;
  WidgetBridge.refresh({ data: payload }).catch(() => {
    // Widget bridge unavailable (e.g. older APK) — never disturb the app
  });
}

/** Reads the clock actions recorded natively while the app was not running. */
export async function pullClockCommands(): Promise<ClockSnapshot | null> {
  if (!isNative()) return null;
  try {
    return await WidgetBridge.pullCommands();
  } catch {
    return null;
  }
}

/**
 * Applies one native clock command to the session list.
 *
 * Every command is guarded so replaying it is harmless: a 'start' is skipped
 * when a session is already open, an 'end' when none is. That lets us keep the
 * native queue until the web app confirms it has caught up.
 */
export function applyClockCommand(
  sessions: WorkSession[],
  pausedFromMs: number,
  cmd: ClockCommand
): { sessions: WorkSession[]; pausedFromMs: number } {
  if (!cmd || typeof cmd.at !== 'number' || !Number.isFinite(cmd.at)) {
    return { sessions, pausedFromMs };
  }
  const at = new Date(cmd.at);

  if (cmd.type === 'start' || cmd.type === 'resume') {
    if (getActiveSession(sessions)) return { sessions, pausedFromMs: 0 };
    const res = startWorkSession(sessions, at);
    if (res.error) return { sessions, pausedFromMs };
    return { sessions: res.sessions, pausedFromMs: 0 };
  }

  if (cmd.type === 'end') {
    let next = sessions;
    const active = getActiveSession(next);
    if (active) {
      const res = endWorkSession(next, at);
      if (!res.error) next = res.sessions;
    }
    return { sessions: next, pausedFromMs: 0 };
  }

  if (cmd.type === 'pause') {
    const active = getActiveSession(sessions);
    if (!active) return { sessions, pausedFromMs };
    const res = endWorkSession(sessions, at);
    if (res.error) return { sessions, pausedFromMs };
    return { sessions: res.sessions, pausedFromMs: cmd.at };
  }

  return { sessions, pausedFromMs };
}
