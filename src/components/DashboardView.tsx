import React, { useState } from 'react';
import {
  AlertTriangle,
  Coffee,
  LogIn,
  LogOut,
  Pause,
  Play,
  Plus,
  Clock,
  CalendarDays,
  Layers,
} from 'lucide-react';
import type { CalendarSystem, DaySummary, WorkSession } from '../types/work';
import {
  computeTargetProgress,
  formatDateLongForCalendar,
  formatDateReadableForCalendar,
  formatDecimalHours,
  formatDurationHM,
  formatTime24,
  toLocalDateKey,
} from '../lib/timeTracker';
import { useT } from '../lib/i18n';
import { SessionRow } from './SessionRow';
import { PWAInstallButton } from './PWAInstallButton';

interface DashboardViewProps {
  now: Date;
  calendarSystem: CalendarSystem;
  onChangeCalendarSystem: (system: CalendarSystem) => void;
  todaySummary: DaySummary;
  activeSession: WorkSession | null;
  /** Epoch ms of the current break, or 0 when not on a break. */
  pausedFrom: number;
  /** Daily goal in hours, 0 hides the goal bar. */
  dailyTargetHours: number;
  showBreakButton: boolean;
  onStartWork: (note?: string) => void;
  onEndWork: () => void;
  onPauseWork: () => void;
  onResumeWork: () => void;
  onFinishBreak: () => void;
  onAddManual: () => void;
  onCompleteUnclosedSession: (session: WorkSession) => void;
  onEditSession: (session: WorkSession) => void;
  onDeleteSession: (id: string) => void;
  statusMessage: string | null;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  now,
  calendarSystem,
  onChangeCalendarSystem,
  todaySummary,
  activeSession,
  pausedFrom,
  dailyTargetHours,
  showBreakButton,
  onStartWork,
  onEndWork,
  onPauseWork,
  onResumeWork,
  onFinishBreak,
  onAddManual,
  onCompleteUnclosedSession,
  onEditSession,
  onDeleteSession,
  statusMessage,
}) => {
  const t = useT();
  const [quickNote, setQuickNote] = useState('');
  const [confirmDiscardOpen, setConfirmDiscardOpen] = useState(false);
  const hasOpenEntrance = activeSession !== null;
  const isOnBreak = pausedFrom > 0 && !hasOpenEntrance;
  const isWorking = hasOpenEntrance && !isOnBreak;
  const todayKey = toLocalDateKey(now);
  const openStartKey = activeSession
    ? toLocalDateKey(new Date(activeSession.startTime))
    : null;
  const hasStalePastEntrance =
    activeSession !== null && openStartKey !== null && openStartKey < todayKey;
  const completedCount = todaySummary.sessions.filter((s) => s.endTime !== null).length;

  // While a shift is open the total is still climbing, so the goal counts it.
  const liveTodayMs =
    hasOpenEntrance && activeSession
      ? todaySummary.totalMs +
        Math.max(0, now.getTime() - new Date(activeSession.startTime).getTime())
      : todaySummary.totalMs;
  const dayGoal = computeTargetProgress(liveTodayMs, dailyTargetHours);

  const firstEntrance =
    todaySummary.sessions.length > 0
      ? formatTime24(todaySummary.sessions[0].startTime)
      : '—';

  const handleStart = () => {
    onStartWork(quickNote);
    setQuickNote('');
  };

  return (
    <div className="space-y-6">
      {hasStalePastEntrance && activeSession && openStartKey && (
        <div
          role="alert"
          className="rounded-2xl border border-amber-500/30 bg-amber-500/[0.08] px-4 py-3.5 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-3 min-w-0">
            <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-amber-100">
                {t('Unclosed entrance from {date} ({time})', {
                  date: formatDateReadableForCalendar(openStartKey, calendarSystem),
                  time: formatTime24(activeSession.startTime),
                })}
              </p>
              <p className="text-xs text-amber-200/80 mt-0.5">
                {t(
                  "Set the exit time for that day or discard it before logging today's shift."
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onCompleteUnclosedSession(activeSession)}
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-amber-400 text-slate-950 text-xs font-semibold hover:bg-amber-300 transition whitespace-nowrap"
            >
              {t('Set Exit Time')}
            </button>
            {confirmDiscardOpen ? (
              <button
                type="button"
                onClick={() => {
                  onDeleteSession(activeSession.id);
                  setConfirmDiscardOpen(false);
                }}
                className="min-h-[44px] px-3.5 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-500 transition whitespace-nowrap"
              >
                {t('Confirm Discard')}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDiscardOpen(true)}
                className="min-h-[44px] px-3 py-2 rounded-xl border border-white/15 text-xs font-medium text-slate-200 hover:bg-white/5 transition whitespace-nowrap"
              >
                {t('Discard')}
              </button>
            )}
          </div>
        </div>
      )}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Entrance / Exit Logger */}
        <section
          aria-label={t('Entrance and Exit Logger')}
          className="lg:col-span-5 rounded-2xl bg-[#131822] border border-white/[0.08] p-5 sm:p-6"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm text-slate-400">
                {formatDateLongForCalendar(now, calendarSystem)}
              </p>
              <p className="mt-1 font-mono text-4xl sm:text-5xl font-bold tracking-tight text-white tabular-nums">
                {formatTime24(now)}
              </p>
            </div>
            <div className="shrink-0 text-right space-y-2">
              <div className="inline-flex items-center gap-2 text-xs font-semibold tracking-tight">
                <span
                  aria-hidden="true"
                  className={`h-2.5 w-2.5 rounded-full ${
                    isOnBreak
                      ? 'bg-amber-400'
                      : hasOpenEntrance
                      ? 'bg-emerald-400'
                      : 'bg-slate-600'
                  }`}
                />
                <span
                  className={
                    isOnBreak
                      ? 'text-amber-400'
                      : hasOpenEntrance
                      ? 'text-emerald-400'
                      : 'text-slate-400'
                  }
                >
                  {isOnBreak
                    ? t('On break')
                    : hasOpenEntrance
                    ? t('Entrance saved')
                    : t('No open shift')}
                </span>
              </div>

              <div
                role="group"
                aria-label={t('Calendar system switcher')}
                className="flex items-center gap-0.5 p-0.5 rounded-lg bg-[#0B0E14] border border-white/[0.08]"
              >
                <button
                  type="button"
                  onClick={() => onChangeCalendarSystem('gregorian')}
                  className={`px-2 py-1 rounded-md text-[11px] font-medium transition whitespace-nowrap ${
                    calendarSystem === 'gregorian'
                      ? 'bg-emerald-500 text-slate-950 font-semibold'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {t('Gregorian')}
                </button>
                <button
                  type="button"
                  onClick={() => onChangeCalendarSystem('jalali')}
                  className={`px-2 py-1 rounded-md text-[11px] font-medium transition whitespace-nowrap ${
                    calendarSystem === 'jalali'
                      ? 'bg-emerald-500 text-slate-950 font-semibold'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {t('Jalali')}
                </button>
              </div>
            </div>
          </div>

          {/* Saved Entrance Panel (Static timestamp — nothing runs in background) */}
          <div
            className={`mt-5 rounded-xl border p-4 ${
              isOnBreak
                ? 'border-amber-500/30 bg-amber-500/[0.07]'
                : hasOpenEntrance
                ? 'border-emerald-500/30 bg-emerald-500/[0.07]'
                : 'border-white/[0.06] bg-[#0B0E14]'
            }`}
          >
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-medium text-slate-400">
                {isOnBreak
                  ? t('Break Started')
                  : hasOpenEntrance
                  ? t('Saved Entrance Time')
                  : t('Shift Status')}
              </span>
              {isOnBreak && (
                <span className="text-xs font-mono text-amber-300 tabular-nums">
                  {formatTime24(new Date(pausedFrom))}
                </span>
              )}
              {!isOnBreak && hasOpenEntrance && activeSession && (
                <span className="text-xs font-mono text-emerald-300 tabular-nums">
                  {toLocalDateKey(new Date(activeSession.startTime)) === toLocalDateKey(now)
                    ? t('Today')
                    : formatDateReadableForCalendar(
                        toLocalDateKey(new Date(activeSession.startTime)),
                        calendarSystem
                      )}
                </span>
              )}
            </div>

            {isOnBreak ? (
              <>
                <p className="mt-1.5 font-mono text-3xl sm:text-4xl font-bold text-amber-400 tabular-nums">
                  {formatTime24(new Date(pausedFrom))}
                </p>
                <p className="mt-1.5 text-xs text-slate-300">
                  {t(
                    'Time is paused — the clock stopped at break time. Press BACK TO WORK when you return, or FINISH DAY to close out.'
                  )}
                </p>
              </>
            ) : hasOpenEntrance && activeSession ? (
              <>
                <p className="mt-1.5 font-mono text-3xl sm:text-4xl font-bold text-emerald-400 tabular-nums">
                  {formatTime24(activeSession.startTime)}
                </p>
                <p className="mt-1.5 text-xs text-slate-300">
                  {t(
                    'Entrance stored locally. Nothing runs in the background — press END WORK when you leave.'
                  )}
                </p>
              </>
            ) : (
              <>
                <p className="mt-1.5 text-lg font-semibold text-slate-200">
                  {t('Ready to log arrival')}
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  {t('Press START WORK to save your entrance time, then END WORK when you get out.')}
                </p>
              </>
            )}
          </div>

          {!hasOpenEntrance && !isOnBreak && (
            <div className="mt-4">
              <label htmlFor="quick-shift-note" className="sr-only">
                {t('Optional note for next session')}
              </label>
              <input
                id="quick-shift-note"
                type="text"
                maxLength={80}
                value={quickNote}
                onChange={(e) => setQuickNote(e.target.value)}
                placeholder={t('Optional note (e.g. Morning shift, remote)')}
                className="w-full min-h-[44px] rounded-xl border border-white/10 bg-[#0B0E14] px-3.5 py-2 text-sm text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>
          )}

          {/* Primary Action Buttons — context aware: idle / working / on break */}
          {isOnBreak ? (
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={onResumeWork}
                className="min-h-[68px] w-full rounded-2xl px-4 py-3 flex flex-col items-center justify-center transition active:scale-[0.98] bg-emerald-500 text-slate-950 hover:bg-emerald-400"
              >
                <span className="flex items-center gap-2 text-base font-bold tracking-wide whitespace-nowrap">
                  <Play className="w-5 h-5 shrink-0" />
                  <span>{t('BACK TO WORK')}</span>
                </span>
                <span className="text-[11px] font-medium mt-0.5 text-slate-900/80">
                  {t('Resume the clock')}
                </span>
              </button>

              <button
                type="button"
                onClick={onFinishBreak}
                className="min-h-[68px] w-full rounded-2xl px-4 py-3 flex flex-col items-center justify-center transition active:scale-[0.98] border border-white/15 bg-[#0B0E14] text-slate-200 hover:bg-white/5"
              >
                <span className="flex items-center gap-2 text-base font-bold tracking-wide whitespace-nowrap">
                  <Coffee className="w-5 h-5 shrink-0" />
                  <span>{t('FINISH DAY')}</span>
                </span>
                <span className="text-[11px] font-medium mt-0.5 text-slate-400">
                  {t('Stop for today')}
                </span>
              </button>
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
              {isWorking && showBreakButton ? (
                <button
                  type="button"
                  onClick={onPauseWork}
                  className="min-h-[68px] w-full rounded-2xl px-4 py-3 flex flex-col items-center justify-center transition active:scale-[0.98] border border-amber-400/40 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20"
                >
                  <span className="flex items-center gap-2 text-base font-bold tracking-wide whitespace-nowrap">
                    <Pause className="w-5 h-5 shrink-0" />
                    <span>{t('TAKE BREAK')}</span>
                  </span>
                  <span className="text-[11px] font-medium mt-0.5 text-amber-200/80">
                    {t('Pause the clock')}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={hasOpenEntrance}
                  onClick={handleStart}
                  className={`min-h-[68px] w-full rounded-2xl px-4 py-3 flex flex-col items-center justify-center transition active:scale-[0.98] ${
                    hasOpenEntrance
                      ? 'bg-slate-800/70 text-slate-500 border border-white/[0.06] cursor-not-allowed'
                      : 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                  }`}
                >
                  <span className="flex items-center gap-2 text-base font-bold tracking-wide whitespace-nowrap">
                    <LogIn className="w-5 h-5 shrink-0" />
                    <span>{t('START WORK')}</span>
                  </span>
                  <span
                    className={`text-[11px] font-medium mt-0.5 ${
                      hasOpenEntrance ? 'text-slate-500' : 'text-slate-900/80'
                    }`}
                  >
                    {t('Save entrance time')}
                  </span>
                </button>
              )}

              <button
                type="button"
                disabled={!hasOpenEntrance}
                onClick={onEndWork}
                className={`min-h-[68px] w-full rounded-2xl px-4 py-3 flex flex-col items-center justify-center transition active:scale-[0.98] ${
                  !hasOpenEntrance
                    ? 'bg-slate-800/70 text-slate-500 border border-white/[0.06] cursor-not-allowed'
                    : 'bg-rose-600 text-white hover:bg-rose-500'
                }`}
              >
                <span className="flex items-center gap-2 text-base font-bold tracking-wide whitespace-nowrap">
                  <LogOut className="w-5 h-5 shrink-0" />
                  <span>{t('END WORK')}</span>
                </span>
                <span
                  className={`text-[11px] font-medium mt-0.5 ${
                    !hasOpenEntrance ? 'text-slate-500' : 'text-rose-100'
                  }`}
                >
                  {t('Save exit time')}
                </span>
              </button>
            </div>
          )}

          {statusMessage && (
            <p role="status" className="mt-3 text-xs text-emerald-300 font-medium">
              {statusMessage}
            </p>
          )}

          <div className="mt-4 pt-4 border-t border-white/[0.06] flex items-center justify-between gap-3 flex-wrap">
            <button
              type="button"
              onClick={onAddManual}
              className="inline-flex items-center gap-2 min-h-[44px] px-3.5 py-2 rounded-xl border border-white/10 bg-[#0B0E14] text-sm font-medium text-slate-200 hover:bg-white/5 transition"
            >
              <Plus className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{t('Add Missed Session')}</span>
            </button>
            <PWAInstallButton compact />
          </div>
        </section>

        {/* Right Column: Today's Metrics & Session Log */}
        <section
          aria-label={t('Today Summary and Sessions')}
          className="lg:col-span-7 space-y-5"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-2xl bg-[#131822] border border-white/[0.08] p-4">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>{t('Total Today')}</span>
                <Clock className="w-4 h-4 text-slate-500" />
              </div>
              <p className="mt-2 font-mono text-2xl font-bold text-white tabular-nums">
                {formatDurationHM(todaySummary.totalMs)}
              </p>
              <p className="mt-0.5 font-mono text-xs text-slate-400 tabular-nums">
                {t('{hours} hrs completed', {
                  hours: formatDecimalHours(todaySummary.totalMs),
                })}
              </p>
            </div>

            <div className="rounded-2xl bg-[#131822] border border-white/[0.08] p-4">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>{t('Sessions Today')}</span>
                <Layers className="w-4 h-4 text-slate-500" />
              </div>
              <p className="mt-2 font-mono text-2xl font-bold text-white tabular-nums">
                {completedCount}
              </p>
              <p className="mt-0.5 text-xs text-slate-400">
                {todaySummary.hasActive
                  ? t('+ 1 entrance waiting')
                  : t('Completed shifts')}
              </p>
            </div>

            <div className="rounded-2xl bg-[#131822] border border-white/[0.08] p-4">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>{t('First Entrance')}</span>
                <CalendarDays className="w-4 h-4 text-slate-500" />
              </div>
              <p className="mt-2 font-mono text-2xl font-bold text-white tabular-nums">
                {firstEntrance}
              </p>
              <p className="mt-0.5 text-xs text-slate-400">{t('24-hour local time')}</p>
            </div>
          </div>

          {/* Daily Goal Progress */}
          {dayGoal && (
            <div className="rounded-2xl bg-[#131822] border border-white/[0.08] p-4">
              <div className="flex items-center justify-between gap-2 text-xs mb-2">
                <span className="text-slate-400">
                  {t('Daily Goal ({hours}h)', { hours: dailyTargetHours })}
                </span>
                <span
                  className={`font-mono font-semibold tabular-nums ${
                    dayGoal.isMet ? 'text-emerald-400' : 'text-slate-200'
                  }`}
                >
                  {dayGoal.isMet
                    ? t('+{duration} ahead ({percent}%)', {
                        duration: formatDurationHM(dayGoal.overtimeMs),
                        percent: dayGoal.percent,
                      })
                    : t('{duration} remaining ({percent}%)', {
                        duration: formatDurationHM(dayGoal.remainingMs),
                        percent: dayGoal.percent,
                      })}
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-white/[0.06] overflow-hidden">
                <div
                  style={{ width: `${dayGoal.percent}%` }}
                  className="h-full rounded-full bg-emerald-500 transition-all"
                />
              </div>
            </div>
          )}

          {/* Today's Sessions Card */}
          <div className="rounded-2xl bg-[#131822] border border-white/[0.08] overflow-hidden">
            <div className="flex items-center justify-between gap-3 px-4 py-3.5 border-b border-white/[0.08]">
              <div>
                <h2 className="text-base font-semibold text-white">
                  {t("Today's Shifts")}
                </h2>
                <p className="text-xs text-slate-400">
                  {todaySummary.sessionCount === 0
                    ? t('No entrance or exit recorded yet today')
                    : `${t('{count} completed', { count: completedCount })}${
                        todaySummary.hasActive ? ` · ${t('1 open entrance')}` : ''
                      } · ${formatDurationHM(todaySummary.totalMs)}`}
                </p>
              </div>
              <button
                type="button"
                onClick={onAddManual}
                className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium text-emerald-400 hover:bg-emerald-500/10 transition"
              >
                <Plus className="w-4 h-4" />
                <span>{t('Add')}</span>
              </button>
            </div>

            {todaySummary.sessions.length === 0 ? (
              <div className="px-4 py-10 text-center">
                <p className="text-sm text-slate-400">
                  {t('No shifts recorded for today yet.')}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {t(
                    'Tap START WORK to save your entrance time, or add a missed shift manually.'
                  )}
                </p>
              </div>
            ) : (
              <div>
                {todaySummary.sessions.map((session) => (
                  <SessionRow
                    key={session.id}
                    session={session}
                    onEdit={onEditSession}
                    onDelete={onDeleteSession}
                  />
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
