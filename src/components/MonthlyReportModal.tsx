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
import {
  monthIncomeKey,
  type PrintOptions,
  type SideIncomeEntry,
} from '../lib/storage';
import { isDateKeyInMonth, tomanToUsd } from '../lib/timeTracker';
import { useT } from '../lib/i18n';

/** Screen-only checkbox controlling what ends up on the printed page. */
const PrintCheck: React.FC<{
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}> = ({ label, checked, onChange }) => (
  <label className="flex items-center gap-2 text-sm text-slate-200 cursor-pointer select-none min-h-[32px]">
    <input
      type="checkbox"
      checked={checked}
      onChange={(e) => onChange(e.target.checked)}
      className="h-4 w-4 rounded border-white/20 bg-[#0B0E14] accent-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
    />
    {label}
  </label>
);

interface MonthlyReportModalProps {
  isOpen: boolean;
  sessions: WorkSession[];
  now: Date;
  calendarSystem: CalendarSystem;
  monthlyTargetHours: number;
  showIncome: boolean;
  incomes: Record<string, number>;
  usdToToman: number;
  sideIncome: SideIncomeEntry[];
  printOptions: PrintOptions;
  currency: string;
  initialYear?: number;
  initialMonthIndex?: number;
  onChangePrintOptions: (options: PrintOptions) => void;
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
  usdToToman,
  sideIncome,
  printOptions,
  currency,
  initialYear,
  initialMonthIndex,
  onChangePrintOptions,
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
  const t = useT();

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
  const usdIncome = tomanToUsd(incomeAmount, usdToToman);
  const usdRate = realRate !== null ? tomanToUsd(realRate, usdToToman) : null;

  // Side jobs recorded in the month being printed.
  const monthSideEntries = useMemo(
    () =>
      sideIncome.filter((e) =>
        isDateKeyInMonth(e.dateKey, year, monthIndex, calendarSystem)
      ),
    [sideIncome, year, monthIndex, calendarSystem]
  );
  const sideTotal = monthSideEntries.reduce((sum, e) => sum + e.amount, 0);
  const usdSideTotal = tomanToUsd(sideTotal, usdToToman);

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
              aria-label={t('Previous month')}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-white/10 text-slate-300 hover:bg-white/5 transition"
            >
              <ChevronLeft className="w-4 h-4 rtl:rotate-180" />
            </button>
            <span className="px-2 text-sm font-semibold text-white">{monthTitle}</span>
            <button
              type="button"
              onClick={nextMonth}
              aria-label={t('Next month')}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-white/10 text-slate-300 hover:bg-white/5 transition"
            >
              <ChevronRight className="w-4 h-4 rtl:rotate-180" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400 transition"
            >
              <Printer className="w-4 h-4" />
              <span>{t('Print / Save PDF')}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={t('Close report')}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-white/10 text-slate-300 hover:bg-white/5 transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* What goes on paper — screen only, never printed */}
        <div className="print:hidden rounded-2xl bg-[#131822] border border-white/10 px-4 py-3">
          <p className="text-xs font-medium text-slate-400 mb-2">
            {t('Include in print')}
          </p>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            <PrintCheck
              label={t('Summary')}
              checked={printOptions.summary}
              onChange={(v) => onChangePrintOptions({ ...printOptions, summary: v })}
            />
            <PrintCheck
              label={t('Income')}
              checked={printOptions.income}
              onChange={(v) => onChangePrintOptions({ ...printOptions, income: v })}
            />
            <PrintCheck
              label={t('Side jobs')}
              checked={printOptions.sideIncome}
              onChange={(v) =>
                onChangePrintOptions({ ...printOptions, sideIncome: v })
              }
            />
            <PrintCheck
              label={t('Daily breakdown')}
              checked={printOptions.dailyBreakdown}
              onChange={(v) =>
                onChangePrintOptions({ ...printOptions, dailyBreakdown: v })
              }
            />
          </div>
        </div>

        {/* Clean White-Paper Printable Timesheet */}
        <article className="rounded-2xl bg-white text-slate-900 p-6 sm:p-8 shadow-xl print:shadow-none print:rounded-none print:p-4">
          <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200">
            <div>
              <p className="text-xs font-medium text-slate-500">
                {t('WorkLedger Timesheet Report')} ·{' '}
                {calendarSystem === 'jalali'
                  ? t('Solar Hijri (Jalali)')
                  : t('Gregorian')}
              </p>
              <h2
                id="report-modal-title"
                className="text-2xl font-bold text-slate-950 mt-1"
              >
                {monthTitle}
              </h2>
            </div>
            <p className="text-xs text-slate-500 font-mono tabular-nums">
              {t('Generated {date}', {
                date: formatDateReadableForCalendar(now, calendarSystem),
              })}
            </p>
          </header>

          {/* Summary Strip */}
          {printOptions.summary && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-5 border-b border-slate-200">
            <div>
              <p className="text-xs text-slate-500">{t('Total Hours')}</p>
              <p className="mt-1 font-mono text-lg font-bold text-slate-950 tabular-nums">
                {formatDurationHM(monthSummary.totalMs)}
              </p>
              <p className="font-mono text-xs text-slate-500 tabular-nums">
                {t('{hours} hrs', {
                  hours: formatDecimalHours(monthSummary.totalMs),
                })}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">{t('Days Worked')}</p>
              <p className="mt-1 font-mono text-lg font-bold text-slate-950 tabular-nums">
                {monthSummary.daysWorked}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">{t('Completed Shifts')}</p>
              <p className="mt-1 font-mono text-lg font-bold text-slate-950 tabular-nums">
                {monthSummary.totalSessions}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">
                {targetProgress
                  ? t('Target ({hours}h)', { hours: monthlyTargetHours })
                  : t('Avg / Working Day')}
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
                  {targetProgress.isMet
                    ? t('Ahead of target')
                    : t('Remaining')}
                </p>
              )}
            </div>
          </div>
          )}

          {/* Side jobs strip — separate from company pay */}
          {showIncome && printOptions.sideIncome && monthSideEntries.length > 0 && (
            <div className="py-5 border-b border-slate-200">
              <p className="text-xs text-slate-500 mb-2">
                {t('Side jobs (outside the main job)')}
              </p>
              <ul className="space-y-1">
                {monthSideEntries.map((entry) => (
                  <li
                    key={entry.id}
                    className="flex items-baseline justify-between gap-3 text-sm"
                  >
                    <span className="text-slate-700">
                      <span className="font-mono text-slate-500">
                        {entry.dateKey}
                      </span>
                      {entry.note ? ` · ${entry.note}` : ''}
                    </span>
                    <span className="font-mono font-medium text-slate-950 tabular-nums">
                      {formatCurrency(entry.amount, currency)}
                      {usdToToman > 0 && (
                        <span className="text-slate-500 font-normal">
                          {' '}
                          ≈ {formatCurrency(entry.amount / usdToToman, '$')}
                        </span>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="mt-2 pt-2 border-t border-slate-200 flex items-baseline justify-between gap-3 text-sm">
                <span className="text-slate-500">{t('Side jobs total')}</span>
                <span className="font-mono font-bold text-slate-950 tabular-nums">
                  {formatCurrency(sideTotal, currency)}
                  {usdSideTotal !== null && (
                    <span className="text-slate-500 font-normal">
                      {' '}
                      ≈ {formatCurrency(usdSideTotal, '$')}
                    </span>
                  )}
                </span>
              </div>
            </div>
          )}

          {/* Income Strip (only when income is tracked) */}
          {showIncome && printOptions.income && (incomeAmount > 0 || realRate !== null) && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 py-5 border-b border-slate-200">
              <div>
                <p className="text-xs text-slate-500">
                  {t('Income for this month')}
                </p>
                <p className="mt-1 font-mono text-lg font-bold text-slate-950 tabular-nums">
                  {incomeAmount > 0 ? formatCurrency(incomeAmount, currency) : '—'}
                </p>
                <p className="font-mono text-xs text-slate-500 tabular-nums">
                  {t('{hours} hrs worked', {
                    hours: formatDecimalHours(monthSummary.totalMs),
                  })}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">
                  {t('Your real hourly rate')}
                </p>
                <p className="mt-1 font-mono text-lg font-bold text-slate-950 tabular-nums">
                  {realRate !== null
                    ? t('{rate}/hr', {
                        rate: formatCurrency(realRate, currency),
                      })
                    : '—'}
                </p>
                <p className="text-xs text-slate-500">
                  {realRate !== null
                    ? t('Income ÷ hours worked')
                    : t('Enter income on the Statistics page')}
                </p>
                {usdIncome !== null && (
                  <p className="font-mono text-xs text-slate-500 tabular-nums">
                    ≈ {formatCurrency(usdIncome, '$')}
                  </p>
                )}
              </div>
              <div>
                <p className="text-xs text-slate-500">{t('Overtime')}</p>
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
                      ? t('worth {amount}', {
                          amount: formatCurrency(overtimeValue, currency),
                        })
                      : t('Target: {hours}h', { hours: monthlyTargetHours })
                    : targetProgress
                    ? t('Target: {hours}h', { hours: monthlyTargetHours })
                    : t('No target set')}
                </p>
              </div>
            </div>
          )}

          {/* Daily Breakdown Table */}
          {printOptions.dailyBreakdown &&
          (workedDayRows.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500">
              {t('No completed shifts recorded for {month}.', { month: monthTitle })}
            </p>
          ) : (
            <div className="mt-5 overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-300 text-xs text-slate-500">
                    <th className="py-2 pr-3 font-medium">{t('Date')}</th>
                    <th className="py-2 pr-3 font-medium">
                      {t('Shifts (24h Entrance → Exit)')}
                    </th>
                    <th className="py-2 text-right font-medium">{t('Day Total')}</th>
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
                          {t('{hours} h', { hours: row.dayHours })}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </article>
      </div>
    </div>
  );
};
