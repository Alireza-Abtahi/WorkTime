import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addManualSession,
  createBackupPayload,
  deleteSession,
  endWorkSession,
  exportSessionsToCSV,
  getDaySummary,
  getMonthSummary,
  getSessionDurationMs,
  restoreFromBackup,
  startWorkSession,
  toLocalDateKey,
  updateSession,
} from '../timeTracker.ts';
import type { WorkSession } from '../../types/work.ts';

function localIso(year: number, month: number, day: number, hour: number, minute: number): string {
  return new Date(year, month - 1, day, hour, minute, 0, 0).toISOString();
}

test('starts and ends a single session and blocks simultaneous second session', () => {
  let sessions: WorkSession[] = [];

  const startRes = startWorkSession(sessions, new Date(2026, 11, 3, 9, 0, 0));
  assert.equal(startRes.error, undefined);
  assert.equal(startRes.sessions.length, 1);
  sessions = startRes.sessions;

  // Open entrance does not accumulate background duration before exit is saved
  assert.equal(getSessionDurationMs(sessions[0]), 0);
  const openDaySummary = getDaySummary(sessions, toLocalDateKey(new Date(2026, 11, 3)));
  assert.equal(openDaySummary.totalMs, 0);
  assert.equal(openDaySummary.hasActive, true);

  // Cannot start another session while one is active
  const secondStart = startWorkSession(sessions, new Date(2026, 11, 3, 10, 0, 0));
  assert.ok(secondStart.error);
  assert.equal(secondStart.sessions.length, 1);

  const endRes = endWorkSession(sessions, new Date(2026, 11, 3, 11, 30, 0));
  assert.equal(endRes.error, undefined);
  assert.ok(endRes.finished?.endTime);
  const durationMs = getSessionDurationMs(endRes.finished!);
  assert.equal(durationMs, 2.5 * 3600 * 1000);
});

test('continuous session through noon counts 100% with zero lunch deduction', () => {
  let sessions: WorkSession[] = [];
  sessions = startWorkSession(sessions, new Date(2026, 11, 3, 9, 0, 0)).sessions;
  sessions = endWorkSession(sessions, new Date(2026, 11, 3, 15, 30, 0)).sessions;

  const dayKey = toLocalDateKey(new Date(2026, 11, 3));
  const summary = getDaySummary(sessions, dayKey);
  assert.equal(summary.sessionCount, 1);
  // 09:00 to 15:30 = 6h 30m (390 minutes), never minus 30m or 60m lunch
  assert.equal(summary.totalMs, 6.5 * 3600 * 1000);
});

test('multiple sessions on the same day (morning + leave at noon + return at 16:30)', () => {
  let sessions: WorkSession[] = [];
  // Morning: 08:30 - 12:00 (3.5h)
  sessions = startWorkSession(sessions, new Date(2026, 11, 3, 8, 30, 0)).sessions;
  sessions = endWorkSession(sessions, new Date(2026, 11, 3, 12, 0, 0)).sessions;
  // Evening: 16:30 - 19:45 (3.25h)
  sessions = startWorkSession(sessions, new Date(2026, 11, 3, 16, 30, 0)).sessions;
  sessions = endWorkSession(sessions, new Date(2026, 11, 3, 19, 45, 0)).sessions;

  const dayKey = toLocalDateKey(new Date(2026, 11, 3));
  const summary = getDaySummary(sessions, dayKey);
  assert.equal(summary.sessionCount, 2);
  assert.equal(summary.totalMs, 6.75 * 3600 * 1000);
});

test('manual session creation, editing, deletion, and end-before-start validation', () => {
  let sessions: WorkSession[] = [];

  // Invalid: end earlier than start
  const bad = addManualSession(sessions, {
    startTime: localIso(2026, 11, 15, 14, 0),
    endTime: localIso(2026, 11, 15, 13, 30),
  });
  assert.ok(bad.error);
  assert.equal(bad.sessions.length, 0);

  // Valid past month manual session
  const good = addManualSession(sessions, {
    startTime: localIso(2026, 11, 15, 10, 0),
    endTime: localIso(2026, 11, 15, 14, 0),
    note: 'Past day shift',
  });
  assert.equal(good.error, undefined);
  sessions = good.sessions;
  assert.equal(sessions.length, 1);

  // Edit invalid end time
  const badEdit = updateSession(sessions, sessions[0].id, {
    startTime: localIso(2026, 11, 15, 10, 0),
    endTime: localIso(2026, 11, 15, 9, 0),
  });
  assert.ok(badEdit.error);

  // Valid edit: extend until 15:00 (5h)
  const goodEdit = updateSession(sessions, sessions[0].id, {
    startTime: localIso(2026, 11, 15, 10, 0),
    endTime: localIso(2026, 11, 15, 15, 0),
    note: 'Updated shift',
  });
  assert.equal(goodEdit.error, undefined);
  sessions = goodEdit.sessions;
  assert.equal(getSessionDurationMs(sessions[0]), 5 * 3600 * 1000);

  // Delete session
  sessions = deleteSession(sessions, sessions[0].id);
  assert.equal(sessions.length, 0);
});

test('monthly statistics and calendar indicators match actual recorded sessions', () => {
  let sessions: WorkSession[] = [];
  // Dec 1: 4h + 2h = 6h (2 sessions)
  sessions = addManualSession(sessions, {
    startTime: localIso(2026, 12, 1, 8, 0),
    endTime: localIso(2026, 12, 1, 12, 0),
  }).sessions;
  sessions = addManualSession(sessions, {
    startTime: localIso(2026, 12, 1, 16, 30),
    endTime: localIso(2026, 12, 1, 18, 30),
  }).sessions;
  // Dec 2: 8h (1 session)
  sessions = addManualSession(sessions, {
    startTime: localIso(2026, 12, 2, 9, 0),
    endTime: localIso(2026, 12, 2, 17, 0),
  }).sessions;

  const decStats = getMonthSummary(sessions, 2026, 11); // Dec = monthIndex 11
  assert.equal(decStats.daysWorked, 2);
  assert.equal(decStats.totalSessions, 3);
  assert.equal(decStats.totalMs, 14 * 3600 * 1000);
  assert.equal(decStats.averageMsPerWorkingDay, 7 * 3600 * 1000);
  assert.equal(decStats.dayMap['2026-12-01']?.sessionCount, 2);
  assert.equal(decStats.dayMap['2026-12-02']?.totalMs, 8 * 3600 * 1000);
  assert.equal(decStats.dayMap['2026-12-03'], undefined);
});

test('persistence round-trip, CSV export, and deduplicated backup restore', () => {
  let sessions: WorkSession[] = [];
  sessions = addManualSession(sessions, {
    startTime: localIso(2026, 12, 3, 9, 0),
    endTime: localIso(2026, 12, 3, 12, 30),
    note: 'Morning coding',
  }).sessions;

  // Simulate closing and reopening via JSON storage serialization
  const serialized = JSON.stringify(sessions);
  const reopened: WorkSession[] = JSON.parse(serialized);
  assert.equal(reopened.length, 1);
  assert.equal(reopened[0].note, 'Morning coding');

  // CSV export includes UTF-8 BOM and 24-hour times
  const csv = exportSessionsToCSV(reopened);
  assert.ok(csv.startsWith('\uFEFF'));
  assert.ok(csv.includes('09:00'));
  assert.ok(csv.includes('12:30'));
  assert.ok(csv.includes('3.50'));

  // Backup and restore twice -> must not duplicate!
  const backup = createBackupPayload(reopened);
  const firstRestore = restoreFromBackup(reopened, backup);
  assert.equal(firstRestore.addedCount, 0);
  assert.equal(firstRestore.skippedDuplicates, 1);
  assert.equal(firstRestore.mergedSessions.length, 1);

  // Restore into empty app -> adds 1, then restore again -> skips 1
  const emptyRestore = restoreFromBackup([], backup);
  assert.equal(emptyRestore.addedCount, 1);
  assert.equal(emptyRestore.mergedSessions.length, 1);
});
