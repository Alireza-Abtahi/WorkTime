import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Printer, X } from 'lucide-react';
import type { CalendarSystem, WorkSession } from '../types/work';
import {
  computeMonthlyTargetProgress,
  formatDateReadableForCalendar,
  formatDecimalHours,
  formatDurationHM,
  formatCurrency,
  formatMonthTitleForCalendar,
  formatTime24,
  getDaySummary,
  getMonthSummary,
  getSessionDurationMs,
  pad2,
} from '../lib/timeTracker';
import {
  dateToJalali,
  getJalaliMonthLength,
  jalaliToDateKey,
} from '../lib/jalali';
import { monthIncomeKey } from '../lib/storage';

interface MonthlyReportModalProps {
  isOpen: boolean;
  sessions: WorkSession[];
  now: Date;
  calendarSystem: CalendarSystem;
  monthlyTargetHours: number;
  showIncome: boolean;
  incomes: Record<string, number>;
  currency: string;
  initialYear?: number;
  initialMonthIndex?: number;
  onClose: () => void;
}

export const MonthlyReportModal: React.FC<MonthlyReportModalProps> = ({
  isOpen,
  sessions,
  now,
  calendarSystem,
  monthlyTargetHours,
  showIncome,
  incomes,
  currency,
  initialYear,
  initialMonthIndex,
  onClose,
}) => {
  const defaultYear =
    initialYear ??
    (calendarSystem === 'jalali' ? dateToJalali(now).jy : now.getFullYear());
  const defaultMonth =
    initialMonthIndex ??
    (calendarSystem === 'jalali' ? dateToJalali(now).jm - 1 : now.getMonth());

  const [year, setYear] = useState(defaultYear);
  const [monthIndex, setMonthIndex] = useState(defaultMonth);

  // Sync when reopened with a different initial month
  React.useEffect(() => {
    if (!isOpen) return;
    setYear(
      initialYear ??
        (calendarSystem === 'jalali' ? dateToJalali(now).jy : now.getFullYear())
    );
    setMonthIndex(
      initialMonthIndex ??
        (calendarSystem === 'jalali' ? dateToJalali(now).jm - 1 : now.getMonth())
    );
  }, [isOpen, initialYear, initialMonthIndex, calendarSystem, now]);

  const monthSummary = useMemo(
    () => getMonthSummary(sessions, year, monthIndex, calendarSystem),
    [sessions, year, monthIndex, calendarSystem]
  );

  const targetProgress = useMemo(
    () => computeMonthlyTargetProgress(monthSummary.totalMs, monthlyTargetHours),
    [monthSummary.totalMs, monthlyTargetHours]
  );

  const incomeAmount = incomes[monthIncomeKey(calendarSystem, year, monthIndex)] ?? 0;
  // Real hourly rate = what was actually paid ÷ hours actually worked.
  const realRate =
    incomeAmount > 0 && monthSummary.totalMs > 0
      ? incomeAmount / (monthSummary.totalMs / 3600000)
      : null;
  const overtimeValue =
    realRate !== null && targetProgress && targetProgress.overtimeMs > 0
      ? (targetProgress.overtimeMs / 3600000) * realRate
      : null;

  const workedDayRows = useMemo(() => {
    const daysInMonth =
      calendarSystem === 'jalali'
        ? getJalaliMonthLength(year, monthIndex + 1)
        : new Date(year, monthIndex + 1, 0).getDate();

    const rows: Array<{
      dateKey: string;
      dateLabel: string;
      shifts: Array<{ start: string; end: string; duration: string; note?: string }>;
      dayTotal: string;
      dayHours: string;
    }> = [];

    for (let day = 1; day <= daysInMonth; day++) {
      const dateKey =
        calendarSystem === 'jalali'
          ? jalaliToDateKey(year, monthIndex + 1, day)
          : `${year}-${pad2(monthIndex + 1)}-${pad2(day)}`;
      const summary = getDaySummary(sessions, dateKey);
      const completedShifts = summary.sessions.filter((s) => s.endTime !== null);
      if (completedShifts.length === 0) continue;

      rows.push({
        dateKey,
        dateLabel: formatDateReadableForCalendar(dateKey, calendarSystem),
        shifts: completedShifts.map((s) => ({
          start: formatTime24(s.startTime),
          end: s.endTime ? formatTime24(s.endTime) : '—',
          duration: formatDurationHM(getSessionDurationMs(s)),
          note: s.note,
        })),
        dayTotal: formatDurationHM(summary.totalMs),
        dayHours: formatDecimalHours(summary.totalMs),
      });
    }
    return rows;
  }, [sessions, year, monthIndex, calendarSystem]);

  if (!isOpen) return null;

  const prevMonth = () => {
    if (monthIndex === 0) {
      setYear((y) => y - 1);
      setMonthIndex(11);
    } else {
      setMonthIndex((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (monthIndex === 11) {
      setYear((y) => y + 1);
      setMonthIndex(0);
    } else {
      setMonthIndex((m) => m + 1);
    }
  };

  const monthTitle = formatMonthTitleForCalendar(year, monthIndex, calendarSystem);

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-6 overflow-y-auto print:static print:inset-auto print:bg-white print:p-0 print:overflow-visible"
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-modal-title"
    >
      <div className="w-full max-w-3xl space-y-3 print:max-w-none print:space-y-0">
        {/* Screen-only Action Bar */}
        <div className="print:hidden flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#131822] border border-white/10 px-4 py-3">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={prevMonth}
              aria-label="Previous month"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-white/10 text-slate-300 hover:bg-white/5 transition"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-2 text-sm font-semibold text-white">{monthTitle}</span>
            <button
              type="button"
              onClick={nextMonth}
              aria-label="Next month"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-white/10 text-slate-300 hover:bg-white/5 transition"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400 transition"
            >
              <Printer className="w-4 h-4" />
              <span>Print / Save PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close report"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-white/10 text-slate-300 hover:bg-white/5 transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Clean White-Paper Printable Timesheet */}
        <article className="rounded-2xl bg-white text-slate-900 p-6 sm:p-8 shadow-xl print:shadow-none print:rounded-none print:p-4">
          <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200">
            <div>
              <p className="text-xs font-medium text-slate-500">
                WorkLedger Timesheet Report ·{' '}
                {calendarSystem === 'jalali' ? 'Solar Hijri (Jalali)' : 'Gregorian'}
              </p>
              <h2
                id="report-modal-title"
                className="text-2xl font-bold text-slate-950 mt-1"
              >
                {monthTitle}
              </h2>
            </div>
            <p className="text-xs text-slate-500 font-mono tabular-nums">
              Generated {formatDateReadableForCalendar(now, calendarSystem)}
            </p>
          </header>

          {/* Summary Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-5 border-b border-slate-200">
            <div>
              <p className="text-xs text-slate-500">Total Hours</p>
              <p className="mt-1 font-mono text-lg font-bold text-slate-950 tabular-nums">
                {formatDurationHM(monthSummary.totalMs)}
              </p>
              <p className="font-mono text-xs text-slate-500 tabular-nums">
                {formatDecimalHours(monthSummary.totalMs)} hrs
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Days Worked</p>
              <p className="mt-1 font-mono text-lg font-bold text-slate-950 tabular-nums">
                {monthSummary.daysWorked}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Completed Shifts</p>
              <p className="mt-1 font-mono text-lg font-bold text-slate-950 tabular-nums">
                {monthSummary.totalSessions}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">
                {targetProgress ? `Target (${monthlyTargetHours}h)` : 'Avg / Working Day'}
              </p>
              <p className="mt-1 font-mono text-lg font-bold text-slate-950 tabular-nums">
                {targetProgress
                  ? targetProgress.isMet
                    ? `+${formatDurationHM(targetProgress.overtimeMs)}`
                    : `-${formatDurationHM(targetProgress.remainingMs)}`
                  : formatDurationHM(monthSummary.averageMsPerWorkingDay)}
              </p>
              {targetProgress && (
                <p className="text-xs text-slate-500">
                  {targetProgress.isMet ? 'Ahead of target' : 'Remaining'}
                </p>
              )}
            </div>
          </div>

          {/* Income Strip (only when income is tracked) */}
          {showIncome && (incomeAmount > 0 || realRate !== null) && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 py-5 border-b border-slate-200">
              <div>
                <p className="text-xs text-slate-500">Income for this month</p>
                <p className="mt-1 font-mono text-lg font-bold text-slate-950 tabular-nums">
                  {incomeAmount > 0 ? formatCurrency(incomeAmount, currency) : '—'}
                </p>
                <p className="font-mono text-xs text-slate-500 tabular-nums">
                  {formatDecimalHours(monthSummary.totalMs)} hrs worked
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Your real hourly rate</p>
                <p className="mt-1 font-mono text-lg font-bold text-slate-950 tabular-nums">
                  {realRate !== null
                    ? `${formatCurrency(realRate, currency)}/hr`
                    : '—'}
                </p>
                <p className="text-xs text-slate-500">
                  {realRate !== null
                    ? 'Income ÷ hours worked'
                    : 'Enter income on the Statistics page'}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Overtime</p>
                <p
                  className={`mt-1 font-mono text-lg font-bold tabular-nums ${
                    targetProgress && targetProgress.overtimeMs > 0
                      ? 'text-emerald-600'
                      : 'text-slate-400'
                  }`}
                >
                  {targetProgress && targetProgress.overtimeMs > 0
                    ? `+${formatDurationHM(targetProgress.overtimeMs)}`
                    : '—'}
                </p>
                <p className="text-xs text-slate-500">
                  {targetProgress && targetProgress.overtimeMs > 0
                    ? overtimeValue !== null
                      ? `worth ${formatCurrency(overtimeValue, currency)}`
                      : `Target: ${monthlyTargetHours}h`
                    : targetProgress
                    ? `Target: ${monthlyTargetHours}h`
                    : 'No target set'}
                </p>
              </div>
            </div>
          )}

          {/* Daily Breakdown Table */}
          {workedDayRows.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500">
              No completed shifts recorded for {monthTitle}.
            </p>
          ) : (
            <div className="mt-5 overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-300 text-xs text-slate-500">
                    <th className="py-2 pr-3 font-medium">Date</th>
                    <th className="py-2 pr-3 font-medium">Shifts (24h Entrance → Exit)</th>
                    <th className="py-2 text-right font-medium">Day Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {workedDayRows.map((row) => (
                    <tr key={row.dateKey} className="align-top">
                      <td className="py-2.5 pr-3 font-medium text-slate-900 whitespace-nowrap">
                        {row.dateLabel}
                      </td>
                      <td className="py-2.5 pr-3">
                        <div className="space-y-1">
                          {row.shifts.map((sh, i) => (
                            <div
                              key={`${row.dateKey}-${i}`}
                              className="font-mono text-xs text-slate-700 tabular-nums"
                            >
                              {sh.start} → {sh.end} ({sh.duration})
                              {sh.note && (
                                <span className="font-sans text-slate-500 ml-2">
                                  · {sh.note}
                                </span>
                              )}
                            </div>
                          ))}
                        </div>
                      </td>
                      <td className="py-2.5 text-right font-mono font-semibold text-slate-950 tabular-nums whitespace-nowrap">
                        {row.dayTotal}
                        <span className="block text-[11px] font-normal text-slate-500">
                          {row.dayHours} h
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </article>
      </div>
    </div>
  );
};
