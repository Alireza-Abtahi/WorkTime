import { Capacitor, registerPlugin } from '@capacitor/core';
import type { WorkSession } from '../types/work';
import {
  formatTime24,
  getActiveSession,
  getDayRangeMs,
  getDaySummary,
  getWeekStartKey,
  getWeekSummary,
  toLocalDateKey,
} from './timeTracker';

/**
 * Shape consumed by the native WidgetBridgePlugin / widget providers.
 * The widgets add live elapsed time of a running session on top of the
 * completed totals, so they stay correct between pushes.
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
  /** Epoch ms of local midnight today. */
  todayStartMs: number;
  /** Epoch ms of the start of this week (Saturday midnight). */
  weekStartMs: number;
  /** ISO timestamp of when this payload was built. */
  updatedAt: string;
}

interface WidgetBridgePlugin {
  refresh(options: { data: WidgetPayload }): Promise<void>;
}

const WidgetBridge = registerPlugin<WidgetBridgePlugin>('WidgetBridge');

export function buildWidgetPayload(
  sessions: WorkSession[],
  now: Date = new Date()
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
    todayStartMs: getDayRangeMs(todayKey).startMs,
    weekStartMs: getDayRangeMs(weekStartKey).startMs,
    updatedAt: now.toISOString(),
  };
}

/**
 * Pushes the latest stats to the Android home screen widgets.
 * No-op on the web/PWA build — widgets only exist in the APK.
 */
export function syncWidgets(payload: WidgetPayload): void {
  if (!Capacitor.isNativePlatform()) return;
  WidgetBridge.refresh({ data: payload }).catch(() => {
    // Widget bridge unavailable (e.g. older APK) — never disturb the app
  });
}
