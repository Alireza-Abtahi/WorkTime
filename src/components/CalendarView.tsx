import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import type { CalendarSystem, WorkSession } from '../types/work';
import {
  computeMonthlyTargetProgress,
  formatDateReadableForCalendar,
  formatDecimalHours,
  formatDurationHM,
  formatMonthTitleForCalendar,
  getDaySummary,
  getMonthSummary,
  pad2,
  toLocalDateKey,
} from '../lib/timeTracker';
import {
  dateToJalali,
  getJalaliMonthLength,
  jalaliToDateKey,
  jalaliToLocalDate,
} from '../lib/jalali';
import { SessionRow } from './SessionRow';
import { useT } from '../lib/i18n';

interface CalendarViewProps {
  sessions: WorkSession[];
  now: Date;
  calendarSystem: CalendarSystem;
  monthlyTargetHours: number;
  onChangeCalendarSystem: (system: CalendarSystem) => void;
  onAddSessionForDate: (dateKey: string) => void;
  onEditSession: (session: WorkSession) => void;
  onDeleteSession: (id: string) => void;
}

const GREGORIAN_WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const JALALI_WEEKDAYS = ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'];

export const CalendarView: React.FC<CalendarViewProps> = ({
  sessions,
  now,
  calendarSystem,
  monthlyTargetHours,
  onChangeCalendarSystem,
  onAddSessionForDate,
  onEditSession,
  onDeleteSession,
}) => {
  const t = useT();
  const todayKey = toLocalDateKey(now);
  const [viewYear, setViewYear] = useState(() =>
    calendarSystem === 'jalali' ? dateToJalali(now).jy : now.getFullYear()
  );
  const [viewMonth, setViewMonth] = useState(() =>
    calendarSystem === 'jalali' ? dateToJalali(now).jm - 1 : now.getMonth()
  );
  const [selectedDateKey, setSelectedDateKey] = useState(todayKey);

  // Sync displayed month/year cleanly when switching between Gregorian and Jalali
  useEffect(() => {
    const [sy, sm, sd] = selectedDateKey.split('-').map(Number);
    const anchor = new Date(sy, sm - 1, sd);
    if (calendarSystem === 'jalali') {
      const j = dateToJalali(anchor);
      setViewYear(j.jy);
      setViewMonth(j.jm - 1);
    } else {
      setViewYear(anchor.getFullYear());
      setViewMonth(anchor.getMonth());
    }
  }, [calendarSystem]);

  const monthSummary = useMemo(
    () => getMonthSummary(sessions, viewYear, viewMonth, calendarSystem),
    [sessions, viewYear, viewMonth, calendarSystem]
  );

  const selectedDaySummary = useMemo(
    () => getDaySummary(sessions, selectedDateKey),
    [sessions, selectedDateKey]
  );

  const calendarCells = useMemo(() => {
    if (calendarSystem === 'jalali') {
      const jm1 = viewMonth + 1;
      const firstDay = jalaliToLocalDate(viewYear, jm1, 1);
      const daysInMonth = getJalaliMonthLength(viewYear, jm1);
      // Saturday=0, Sunday=1, ..., Friday=6
      const startOffset = (firstDay.getDay() + 1) % 7;

      const cells: Array<{ day: number; dateKey: string } | null> = [];
      for (let i = 0; i < startOffset; i++) {
        cells.push(null);
      }
      for (let day = 1; day <= daysInMonth; day++) {
        const dateKey = jalaliToDateKey(viewYear, jm1, day);
        cells.push({ day, dateKey });
      }
      while (cells.length % 7 !== 0) {
        cells.push(null);
      }
      return cells;
    }

    const firstDayOfMonth = new Date(viewYear, viewMonth, 1);
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    // Monday=0 .. Sunday=6
    const startOffset = (firstDayOfMonth.getDay() + 6) % 7;

    const cells: Array<{ day: number; dateKey: string } | null> = [];
    for (let i = 0; i < startOffset; i++) {
      cells.push(null);
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const dateKey = `${viewYear}-${pad2(viewMonth + 1)}-${pad2(day)}`;
      cells.push({ day, dateKey });
    }
    while (cells.length % 7 !== 0) {
      cells.push(null);
    }
    return cells;
  }, [viewYear, viewMonth, calendarSystem]);

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const jumpToToday = () => {
    if (calendarSystem === 'jalali') {
      const j = dateToJalali(now);
      setViewYear(j.jy);
      setViewMonth(j.jm - 1);
    } else {
      setViewYear(now.getFullYear());
      setViewMonth(now.getMonth());
    }
    setSelectedDateKey(todayKey);
  };

  const targetProgress = useMemo(
    () => computeMonthlyTargetProgress(monthSummary.totalMs, monthlyTargetHours),
    [monthSummary.totalMs, monthlyTargetHours]
  );

  const weekdays = calendarSystem === 'jalali' ? JALALI_WEEKDAYS : GREGORIAN_WEEKDAYS;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Calendar Grid */}
      <section
        aria-label={t('Monthly Work Calendar')}
        className="lg:col-span-7 rounded-2xl bg-[#131822] border border-white/[0.08] p-4 sm:p-6"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-white">
              {formatMonthTitleForCalendar(viewYear, viewMonth, calendarSystem)}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
              {t(
                monthSummary.daysWorked === 1 ? '{count} working day' : '{count} working days',
                { count: monthSummary.daysWorked }
              )}{' '}
              ·{' '}
              {t('{duration} total', { duration: formatDurationHM(monthSummary.totalMs) })}
              {targetProgress && (
                <>
                  {' '}
                  ·{' '}
                  <span className={targetProgress.isMet ? 'text-emerald-400' : 'text-slate-300'}>
                    {targetProgress.isMet
                      ? t('+{duration} ahead', {
                          duration: formatDurationHM(targetProgress.overtimeMs),
                        })
                      : t('{duration} to {target}h', {
                          duration: formatDurationHM(targetProgress.remainingMs),
                          target: monthlyTargetHours,
                        })}
                  </span>
                </>
              )}
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div
              role="group"
              aria-label={t('Calendar system')}
              className="flex items-center gap-0.5 p-0.5 rounded-xl bg-[#0B0E14] border border-white/10"
            >
              <button
                type="button"
                onClick={() => onChangeCalendarSystem('gregorian')}
                className={`min-h-[38px] px-2.5 py-1 rounded-lg text-xs font-medium transition whitespace-nowrap ${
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
                className={`min-h-[38px] px-2.5 py-1 rounded-lg text-xs font-medium transition whitespace-nowrap ${
                  calendarSystem === 'jalali'
                    ? 'bg-emerald-500 text-slate-950 font-semibold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {t('Jalali')}
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={jumpToToday}
                className="min-h-[44px] px-3 rounded-xl border border-white/10 text-xs font-medium text-slate-300 hover:bg-white/5 transition"
              >
                {t('Today')}
              </button>
              <button
                type="button"
                onClick={goPrevMonth}
                aria-label={t('Previous month')}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-white/10 text-slate-300 hover:bg-white/5 transition"
              >
                <ChevronLeft className="w-4 h-4 rtl:rotate-180" />
              </button>
              <button
                type="button"
                onClick={goNextMonth}
                aria-label={t('Next month')}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-white/10 text-slate-300 hover:bg-white/5 transition"
              >
                <ChevronRight className="w-4 h-4 rtl:rotate-180" />
              </button>
            </div>
          </div>
        </div>

        {/* Weekday Headers */}
        <div className="grid grid-cols-7 gap-1.5 mb-2">
          {weekdays.map((wd) => {
            const isRestHeader =
              calendarSystem === 'jalali'
                ? wd === 'Fri'
                : wd === 'Sat' || wd === 'Sun';
            return (
              <div
                key={wd}
                className={`text-center text-xs font-medium py-1 ${
                  isRestHeader ? 'text-rose-400/75' : 'text-slate-500'
                }`}
              >
                {t(wd)}
              </div>
            );
          })}
        </div>

        {/* Month Days */}
        <div className="grid grid-cols-7 gap-1.5">
          {calendarCells.map((cell, idx) => {
            if (!cell) {
              return <div key={`empty-${idx}`} className="min-h-[54px] sm:min-h-[64px]" />;
            }

            const dayInfo = monthSummary.dayMap[cell.dateKey];
            const hasWork = Boolean(dayInfo && dayInfo.sessionCount > 0);
            const isSelected = cell.dateKey === selectedDateKey;
            const isToday = cell.dateKey === todayKey;
            const colIdx = idx % 7;
            const isRestDay =
              calendarSystem === 'jalali'
                ? colIdx === 6 // Friday
                : colIdx === 5 || colIdx === 6; // Sat/Sun

            return (
              <button
                key={cell.dateKey}
                type="button"
                onClick={() => setSelectedDateKey(cell.dateKey)}
                aria-label={`${formatDateReadableForCalendar(cell.dateKey, calendarSystem)}${
                  hasWork
                    ? `, ${t('worked {duration}', {
                        duration: formatDurationHM(dayInfo!.totalMs),
                      })}`
                    : `, ${t('no work recorded')}`
                }`}
                className={`min-h-[54px] sm:min-h-[64px] rounded-xl p-1.5 sm:p-2 flex flex-col items-center justify-between transition border ${
                  isSelected
                    ? 'border-emerald-400 bg-emerald-500/15 text-white'
                    : hasWork
                    ? 'border-white/10 bg-[#1A2130] text-white hover:border-emerald-500/40'
                    : 'border-transparent bg-[#0B0E14]/60 text-slate-500 hover:bg-white/[0.04] hover:text-slate-300'
                }`}
              >
                <div className="w-full flex items-center justify-between">
                  <span
                    className={`font-mono text-xs sm:text-sm tabular-nums ${
                      isToday
                        ? 'font-bold text-emerald-400 underline underline-offset-4'
                        : hasWork
                        ? 'font-semibold text-white'
                        : isRestDay
                        ? 'text-rose-400/65'
                        : 'font-normal'
                    }`}
                  >
                    {cell.day}
                  </span>
                  {hasWork && (
                    <span
                      aria-hidden="true"
                      className="w-2 h-2 rounded-full bg-emerald-400 shrink-0"
                    />
                  )}
                </div>

                <span className="font-mono text-[10px] sm:text-[11px] tabular-nums leading-none truncate max-w-full">
                  {hasWork ? `${formatDecimalHours(dayInfo!.totalMs)}h` : '—'}
                </span>
              </button>
            );
          })}
        </div>

        {/* Legend */}
        <div className="mt-4 pt-3.5 border-t border-white/[0.06] flex items-center gap-5 text-xs text-slate-400 flex-wrap">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" aria-hidden="true" />
            <span>{t('Recorded work')}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-slate-700" aria-hidden="true" />
            <span>{t('No recorded work')}</span>
          </div>
        </div>
      </section>

      {/* Selected Day Panel */}
      <section
        aria-label={t('Selected Day Sessions')}
        className="lg:col-span-5 rounded-2xl bg-[#131822] border border-white/[0.08] overflow-hidden"
      >
        <div className="p-4 sm:p-5 border-b border-white/[0.08] flex items-start justify-between gap-3">
          <div>
            <p className="text-xs text-slate-400">{t('Selected Day')}</p>
            <h3 className="text-base sm:text-lg font-semibold text-white mt-0.5">
              {formatDateReadableForCalendar(selectedDateKey, calendarSystem)}
            </h3>
            <p className="mt-1 font-mono text-sm text-emerald-400 font-semibold tabular-nums">
              {formatDurationHM(selectedDaySummary.totalMs)}{' '}
              <span className="text-slate-400 font-normal">
                ({selectedDaySummary.sessionCount}{' '}
                {selectedDaySummary.sessionCount === 1
                  ? t('session')
                  : t('sessions')})
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => onAddSessionForDate(selectedDateKey)}
            className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400 transition shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>{t('Add Session')}</span>
          </button>
        </div>

        {selectedDaySummary.sessions.length === 0 ? (
          <div className="px-5 py-10 text-center">
            <p className="text-sm text-slate-400">
              {t('No work recorded on this day.')}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {t('Tap Add Session to log forgotten hours for {date}.', {
                date: formatDateReadableForCalendar(selectedDateKey, calendarSystem),
              })}
            </p>
          </div>
        ) : (
          <div>
            {selectedDaySummary.sessions.map((session) => (
              <SessionRow
                key={session.id}
                session={session}
                onEdit={onEditSession}
                onDelete={onDeleteSession}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
