import React, { useEffect, useMemo, useState } from 'react';
import {
  Briefcase,
  ChevronLeft,
  ChevronRight,
  DollarSign,
  Plus,
  Printer,
  Trash2,
} from 'lucide-react';
import type { CalendarSystem, WorkSession } from '../types/work';
import { monthIncomeKey, type SideIncomeEntry } from '../lib/storage';
import { useT } from '../lib/i18n';
import {
  computeMonthlyTargetProgress,
  computeTargetProgress,
  formatDateReadableForCalendar,
  formatDecimalHours,
  formatDurationHM,
  formatCurrency,
  formatMonthTitleForCalendar,
  formatTime24,
  getDayRangeMs,
  getDaySummary,
  getMonthSummary,
  getSessionDurationMs,
  getSessionOverlapMs,
  getWeekStartKey,
  getWeekSummary,
  isDateKeyInMonth,
  pad2,
  toLocalDateKey,
  tomanToUsd,
} from '../lib/timeTracker';
import {
  dateToJalali,
  getJalaliMonthLength,
  jalaliToDateKey,
} from '../lib/jalali';
import { JalaliDatePicker } from './JalaliDatePicker';
import { MoneyInput } from './MoneyInput';

/** Shared progress bar for daily, weekly and monthly hour goals. */
const GoalBar: React.FC<{
  title: string;
  targetHours: number;
  progress: ReturnType<typeof computeTargetProgress>;
}> = ({ title, targetHours, progress }) => {
  const t = useT();
  if (!progress) return null;
  return (
    <div className="mb-5 rounded-xl bg-[#0B0E14] border border-white/[0.06] p-4">
      <div className="flex items-center justify-between gap-2 text-xs mb-2">
        <span className="text-slate-400">
          {t('{title} ({targetHours}h)', { title, targetHours })}
        </span>
        <span
          className={`font-mono font-semibold tabular-nums ${
            progress.isMet ? 'text-emerald-400' : 'text-slate-200'
          }`}
        >
          {progress.isMet
            ? t('+{duration} ahead ({percent}%)', {
                duration: formatDurationHM(progress.overtimeMs),
                percent: progress.percent,
              })
            : t('{duration} remaining ({percent}%)', {
                duration: formatDurationHM(progress.remainingMs),
                percent: progress.percent,
              })}
        </span>
      </div>
      <div className="h-2 w-full rounded-full bg-white/[0.06] overflow-hidden">
        <div
          style={{ width: `${progress.percent}%` }}
          className="h-full rounded-full bg-emerald-500 transition-all"
        />
      </div>
    </div>
  );
};

interface StatisticsViewProps {
  sessions: WorkSession[];
  now: Date;
  calendarSystem: CalendarSystem;
  monthlyTargetHours: number;
  dailyTargetHours: number;
  weeklyTargetHours: number;
  /** When false the whole weekly section is hidden. */
  showWeekly: boolean;
  /** When false the income block is hidden. */
  showIncome: boolean;
  currency: string;
  /** Tomans per 1 USD; 0 hides every dollar figure. */
  usdToToman: number;
  incomes: Record<string, number>;
  sideIncome: SideIncomeEntry[];
  onChangeCurrency: (currency: string) => void;
  onChangeIncome: (key: string, amount: number) => void;
  onAddSideIncome: (entry: SideIncomeEntry) => void;
  onDeleteSideIncome: (id: string) => void;
  onOpenMonthlyReport: (year: number, monthIndex: number) => void;
}

export const StatisticsView: React.FC<StatisticsViewProps> = ({
  sessions,
  now,
  calendarSystem,
  monthlyTargetHours,
  dailyTargetHours,
  weeklyTargetHours,
  showWeekly,
  showIncome,
  currency,
  usdToToman,
  incomes,
  sideIncome,
  onChangeCurrency,
  onChangeIncome,
  onAddSideIncome,
  onDeleteSideIncome,
  onOpenMonthlyReport,
}) => {
  const [selectedDateKey, setSelectedDateKey] = useState(toLocalDateKey(now));
  const [statsYear, setStatsYear] = useState(() =>
    calendarSystem === 'jalali' ? dateToJalali(now).jy : now.getFullYear()
  );
  const [statsMonth, setStatsMonth] = useState(() =>
    calendarSystem === 'jalali' ? dateToJalali(now).jm - 1 : now.getMonth()
  );

  const t = useT();

  // Side-job entry form
  const [sideFormDate, setSideFormDate] = useState(() => toLocalDateKey(now));
  const [sideFormNote, setSideFormNote] = useState('');
  const [sideFormAmount, setSideFormAmount] = useState(0);

  const handleAddSideIncome = () => {
    if (sideFormAmount <= 0 || !sideFormDate) return;
    onAddSideIncome({
      id:
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `side-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      dateKey: sideFormDate,
      amount: sideFormAmount,
      note: sideFormNote.trim(),
    });
    setSideFormAmount(0);
    setSideFormNote('');
  };

  // Keep monthly stats aligned when switching calendar system
  useEffect(() => {
    const [sy, sm, sd] = selectedDateKey.split('-').map(Number);
    const anchor = new Date(sy, sm - 1, sd);
    if (calendarSystem === 'jalali') {
      const j = dateToJalali(anchor);
      setStatsYear(j.jy);
      setStatsMonth(j.jm - 1);
    } else {
      setStatsYear(anchor.getFullYear());
      setStatsMonth(anchor.getMonth());
    }
  }, [calendarSystem]);

  const daySummary = useMemo(
    () => getDaySummary(sessions, selectedDateKey),
    [sessions, selectedDateKey]
  );

  // Week is anchored to the selected day (weeks run Saturday → Friday)
  const weekStartKey = useMemo(
    () => getWeekStartKey(selectedDateKey),
    [selectedDateKey]
  );

  const weekSummary = useMemo(
    () => getWeekSummary(sessions, weekStartKey),
    [sessions, weekStartKey]
  );

  const prevWeekSummary = useMemo(() => {
    const [y, m, d] = weekStartKey.split('-').map(Number);
    const prevStart = toLocalDateKey(new Date(y, m - 1, d - 7));
    return getWeekSummary(sessions, prevStart);
  }, [sessions, weekStartKey]);

  const weekDeltaMs = weekSummary.totalMs - prevWeekSummary.totalMs;

  const weekDaysArray = useMemo(() => {
    const [y, m, d] = weekStartKey.split('-').map(Number);
    const list: Array<{
      dateKey: string;
      dayLabel: string;
      totalMs: number;
      hasActive: boolean;
    }> = [];
    for (let i = 0; i < 7; i++) {
      const date = new Date(y, m - 1, d + i);
      const dateKey = toLocalDateKey(date);
      const entry = weekSummary.dayMap[dateKey];
      list.push({
        dateKey,
        dayLabel: date.toLocaleDateString('en-US', { weekday: 'short' }),
        totalMs: entry?.totalMs ?? 0,
        hasActive: entry?.hasActive ?? false,
      });
    }
    return list;
  }, [weekStartKey, weekSummary]);

  const maxWeekDayMs = useMemo(() => {
    const peak = Math.max(...weekDaysArray.map((d) => d.totalMs), 0);
    return Math.max(peak, 8 * 3600000);
  }, [weekDaysArray]);

  const monthSummary = useMemo(
    () => getMonthSummary(sessions, statsYear, statsMonth, calendarSystem),
    [sessions, statsYear, statsMonth, calendarSystem]
  );

  const dayTimelineBlocks = useMemo(() => {
    const { startMs, endMs } = getDayRangeMs(selectedDateKey);
    const dayLengthMs = endMs - startMs;
    if (dayLengthMs <= 0) return [];

    return daySummary.sessions
      .filter((s) => s.endTime !== null)
      .map((s) => {
        const sStart = new Date(s.startTime).getTime();
        const sEnd = new Date(s.endTime!).getTime();
        const clampedStart = Math.max(sStart, startMs);
        const clampedEnd = Math.min(sEnd, endMs);
        const leftPct = ((clampedStart - startMs) / dayLengthMs) * 100;
        const widthPct = Math.max(0.8, ((clampedEnd - clampedStart) / dayLengthMs) * 100);
        return {
          id: s.id,
          leftPct,
          widthPct,
        };
      });
  }, [daySummary.sessions, selectedDateKey]);

  const monthDaysArray = useMemo(() => {
    const daysInMonth =
      calendarSystem === 'jalali'
        ? getJalaliMonthLength(statsYear, statsMonth + 1)
        : new Date(statsYear, statsMonth + 1, 0).getDate();
    const list: Array<{ day: number; dateKey: string; totalMs: number }> = [];
    for (let day = 1; day <= daysInMonth; day++) {
      const dateKey =
        calendarSystem === 'jalali'
          ? jalaliToDateKey(statsYear, statsMonth + 1, day)
          : `${statsYear}-${pad2(statsMonth + 1)}-${pad2(day)}`;
      const entry = monthSummary.dayMap[dateKey];
      list.push({ day, dateKey, totalMs: entry?.totalMs ?? 0 });
    }
    return list;
  }, [statsYear, statsMonth, monthSummary, calendarSystem]);

  const maxMonthDayMs = useMemo(() => {
    const peak = Math.max(...monthDaysArray.map((d) => d.totalMs), 0);
    return Math.max(peak, 8 * 3600000);
  }, [monthDaysArray]);

  const shiftDay = (delta: number) => {
    const [y, m, d] = selectedDateKey.split('-').map(Number);
    const next = new Date(y, m - 1, d + delta);
    setSelectedDateKey(toLocalDateKey(next));
  };

  const shiftWeek = (deltaWeeks: number) => {
    const [y, m, d] = selectedDateKey.split('-').map(Number);
    const next = new Date(y, m - 1, d + deltaWeeks * 7);
    setSelectedDateKey(toLocalDateKey(next));
  };

  const prevMonth = () => {
    if (statsMonth === 0) {
      setStatsYear((y) => y - 1);
      setStatsMonth(11);
    } else {
      setStatsMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (statsMonth === 11) {
      setStatsYear((y) => y + 1);
      setStatsMonth(0);
    } else {
      setStatsMonth((m) => m + 1);
    }
  };

  const targetProgress = useMemo(
    () => computeMonthlyTargetProgress(monthSummary.totalMs, monthlyTargetHours),
    [monthSummary.totalMs, monthlyTargetHours]
  );

  const monthTitle = formatMonthTitleForCalendar(statsYear, statsMonth, calendarSystem);
  const incomeKey = monthIncomeKey(calendarSystem, statsYear, statsMonth);
  const incomeAmount = incomes[incomeKey] ?? 0;
  const monthWorkedMs = monthSummary.totalMs;
  // Real hourly rate = what was actually paid ÷ hours actually worked.
  const realRate =
    incomeAmount > 0 && monthWorkedMs > 0
      ? incomeAmount / (monthWorkedMs / 3600000)
      : null;
  // Dollar equivalents, only when a Toman rate has been configured.
  const usdIncome = tomanToUsd(incomeAmount, usdToToman);
  const usdRatePerHour = realRate !== null ? tomanToUsd(realRate, usdToToman) : null;

  // Side jobs recorded inside the month being viewed.
  const monthSideEntries = useMemo(
    () =>
      sideIncome
        .filter((e) => isDateKeyInMonth(e.dateKey, statsYear, statsMonth, calendarSystem))
        .sort((a, b) => (a.dateKey < b.dateKey ? 1 : -1)),
    [sideIncome, statsYear, statsMonth, calendarSystem]
  );
  const monthSideTotal = monthSideEntries.reduce((sum, e) => sum + e.amount, 0);

  const dayGoal = useMemo(
    () => computeTargetProgress(daySummary.totalMs, dailyTargetHours),
    [daySummary.totalMs, dailyTargetHours]
  );

  const weekGoal = useMemo(
    () => computeTargetProgress(weekSummary.totalMs, weeklyTargetHours),
    [weekSummary.totalMs, weeklyTargetHours]
  );

  return (
    <div className="space-y-6">
      {/* Daily Statistics */}
      <section
        aria-label={t('Daily Statistics')}
        className="rounded-2xl bg-[#131822] border border-white/[0.08] p-5 sm:p-6"
      >
        <div className="mb-5">
          {/* Day arrows sit in the title row. Beside the date fields they need
              ~90px of their own, which pushed the three fields down to 48px
              wide on a phone (or wrapped one arrow above and one below). */}
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-lg font-bold text-white">{t('Daily Statistics')}</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {formatDateReadableForCalendar(selectedDateKey, calendarSystem)}
              </p>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => shiftDay(-1)}
                aria-label={t('Previous day')}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-white/10 text-slate-300 hover:bg-white/5 transition"
              >
                <ChevronLeft className="w-4 h-4 rtl:rotate-180" />
              </button>
              <button
                type="button"
                onClick={() => shiftDay(1)}
                aria-label={t('Next day')}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-white/10 text-slate-300 hover:bg-white/5 transition"
              >
                <ChevronRight className="w-4 h-4 rtl:rotate-180" />
              </button>
            </div>
          </div>

          <div className="mt-3 w-full sm:max-w-md">
            {calendarSystem === 'jalali' ? (
              <JalaliDatePicker
                value={selectedDateKey}
                onChange={setSelectedDateKey}
                ariaLabelPrefix={t('Daily statistics')}
              />
            ) : (
              <input
                type="date"
                aria-label={t('Select date for daily statistics')}
                value={selectedDateKey}
                onChange={(e) => e.target.value && setSelectedDateKey(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-white/10 bg-[#0B0E14] px-3 py-2 text-xs sm:text-sm font-mono text-white tabular-nums focus:border-emerald-500 focus:outline-none"
              />
            )}
          </div>
        </div>

        {/* Daily KPIs */}
        <div className="grid grid-cols-2 gap-3 mb-5">
          <div className="rounded-xl bg-[#0B0E14] border border-white/[0.06] p-4">
            <p className="text-xs text-slate-400">{t('Total Working Time')}</p>
            <p className="mt-1.5 font-mono text-2xl sm:text-3xl font-bold text-white tabular-nums">
              {formatDurationHM(daySummary.totalMs)}
            </p>
            <p className="mt-0.5 font-mono text-xs text-slate-400 tabular-nums">
              {t('{hours} hours', { hours: formatDecimalHours(daySummary.totalMs) })}
            </p>
          </div>
          <div className="rounded-xl bg-[#0B0E14] border border-white/[0.06] p-4">
            <p className="text-xs text-slate-400">{t('Number of Sessions')}</p>
            <p className="mt-1.5 font-mono text-2xl sm:text-3xl font-bold text-white tabular-nums">
              {daySummary.sessionCount}
            </p>
            <p className="mt-0.5 text-xs text-slate-400">
              {daySummary.hasActive ? t('Includes open entrance') : t('Recorded shifts')}
            </p>
          </div>
        </div>

        {/* Daily Goal Progress */}
        <GoalBar title={t('Daily Goal')} targetHours={dailyTargetHours} progress={dayGoal} />

        {/* 24-hour Day Timeline */}
        <div className="mb-5">
          <div className="flex items-center justify-between text-[11px] font-mono text-slate-500 mb-1.5 tabular-nums">
            <span>00:00</span>
            <span>06:00</span>
            <span>12:00</span>
            <span>18:00</span>
            <span>24:00</span>
          </div>
          <div className="relative h-5 w-full rounded-lg bg-[#0B0E14] border border-white/[0.06] overflow-hidden">
            <div className="absolute inset-y-0 left-1/2 w-px bg-white/[0.06]" aria-hidden="true" />
            {dayTimelineBlocks.map((b) => (
              <div
                key={b.id}
                style={{ left: `${b.leftPct}%`, width: `${b.widthPct}%` }}
                className="absolute inset-y-1 rounded-sm bg-emerald-500/80"
              />
            ))}
          </div>
        </div>

        {/* Daily Session Breakdown Table */}
        {daySummary.sessions.length === 0 ? (
          <p className="text-sm text-slate-400 py-4 text-center border-t border-white/[0.06]">
            {t('No sessions recorded for this day.')}
          </p>
        ) : (
          <div className="border-t border-white/[0.06] divide-y divide-white/[0.06]">
            {daySummary.sessions.map((s, idx) => {
              const { startMs, endMs } = getDayRangeMs(selectedDateKey);
              const dayOverlapMs = getSessionOverlapMs(s, startMs, endMs);
              const fullDurationMs = getSessionDurationMs(s);
              return (
                <div
                  key={s.id}
                  className="py-3 flex items-center justify-between gap-3 text-sm"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono text-slate-500 tabular-nums">
                        #{idx + 1}
                      </span>
                      <span className="font-mono font-semibold text-white tabular-nums">
                        {formatTime24(s.startTime)} –{' '}
                        {s.endTime ? formatTime24(s.endTime) : t('No exit yet')}
                      </span>
                    </div>
                    {s.note && (
                      <p className="text-xs text-slate-400 truncate mt-0.5">{s.note}</p>
                    )}
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono font-semibold text-emerald-400 tabular-nums">
                      {s.endTime ? formatDurationHM(dayOverlapMs) : t('Open')}
                    </p>
                    {s.endTime && dayOverlapMs !== fullDurationMs && (
                      <p className="font-mono text-[11px] text-slate-500 tabular-nums">
                        {t('Full: {duration}', { duration: formatDurationHM(fullDurationMs) })}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Weekly Statistics */}
      {showWeekly && (
      <section
        aria-label={t('Weekly Statistics')}
        className="rounded-2xl bg-[#131822] border border-white/[0.08] p-5 sm:p-6"
      >
        <div className="flex items-center justify-between gap-3 mb-5 flex-wrap">
          <div>
            <h2 className="text-lg font-bold text-white">{t('Weekly Statistics')}</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {formatDateReadableForCalendar(weekSummary.startKey, calendarSystem)} –{' '}
              {formatDateReadableForCalendar(weekSummary.endKey, calendarSystem)}
              {' · '}{t('Saturday to Friday')}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => shiftWeek(-1)}
              aria-label={t('Previous week')}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-white/10 text-slate-300 hover:bg-white/5 transition"
            >
              <ChevronLeft className="w-4 h-4 rtl:rotate-180" />
            </button>
            <button
              type="button"
              onClick={() => setSelectedDateKey(toLocalDateKey(now))}
              className="min-h-[44px] px-3 py-2 rounded-xl border border-white/10 bg-[#0B0E14] text-xs font-medium text-slate-200 hover:bg-white/5 transition whitespace-nowrap"
            >
              {t('This week')}
            </button>
            <button
              type="button"
              onClick={() => shiftWeek(1)}
              aria-label={t('Next week')}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-white/10 text-slate-300 hover:bg-white/5 transition"
            >
              <ChevronRight className="w-4 h-4 rtl:rotate-180" />
            </button>
          </div>
        </div>

        {/* Weekly KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
          <div className="rounded-xl bg-[#0B0E14] border border-white/[0.06] p-4">
            <p className="text-xs text-slate-400">{t('Total This Week')}</p>
            <p className="mt-1.5 font-mono text-2xl font-bold text-white tabular-nums">
              {formatDurationHM(weekSummary.totalMs)}
            </p>
            <p className="mt-0.5 font-mono text-xs text-slate-400 tabular-nums">
              {t('{hours} hrs', { hours: formatDecimalHours(weekSummary.totalMs) })}
            </p>
          </div>

          <div className="rounded-xl bg-[#0B0E14] border border-white/[0.06] p-4">
            <p className="text-xs text-slate-400">{t('Days Worked')}</p>
            <p className="mt-1.5 font-mono text-2xl font-bold text-white tabular-nums">
              {weekSummary.daysWorked}
            </p>
            <p className="mt-0.5 text-xs text-slate-400">{t('Out of 7 days')}</p>
          </div>

          <div className="rounded-xl bg-[#0B0E14] border border-white/[0.06] p-4">
            <p className="text-xs text-slate-400">{t('Total Sessions')}</p>
            <p className="mt-1.5 font-mono text-2xl font-bold text-white tabular-nums">
              {weekSummary.totalSessions}
            </p>
            <p className="mt-0.5 text-xs text-slate-400">{t('Recorded shifts')}</p>
          </div>

          <div className="rounded-xl bg-[#0B0E14] border border-white/[0.06] p-4">
            <p className="text-xs text-slate-400">{t('Avg / Working Day')}</p>
            <p className="mt-1.5 font-mono text-2xl font-bold text-emerald-400 tabular-nums">
              {formatDurationHM(weekSummary.averageMsPerWorkingDay)}
            </p>
            <p className="mt-0.5 font-mono text-xs text-slate-400 tabular-nums">
              {t('{hours} hrs/day', {
                hours: formatDecimalHours(weekSummary.averageMsPerWorkingDay),
              })}
            </p>
          </div>
        </div>

        {/* Weekly Goal Progress */}
        <GoalBar title={t('Weekly Goal')} targetHours={weeklyTargetHours} progress={weekGoal} />

        {/* Week vs Last Week */}
        <div className="mb-5 rounded-xl bg-[#0B0E14] border border-white/[0.06] px-4 py-3 flex items-center justify-between gap-3 flex-wrap">
          <span className="text-xs text-slate-400">{t('vs. last week')}</span>
          {prevWeekSummary.totalMs === 0 ? (
            <span className="text-xs text-slate-500">{t('No data last week')}</span>
          ) : (
            <span
              className={`font-mono text-sm font-semibold tabular-nums ${
                weekDeltaMs >= 0 ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {weekDeltaMs >= 0 ? '+' : '−'}
              {t('{duration} ({previous} last week)', {
                duration: formatDurationHM(Math.abs(weekDeltaMs)),
                previous: formatDurationHM(prevWeekSummary.totalMs),
              })}
            </span>
          )}
        </div>

        {/* 7-day bars (tap a bar to inspect that day above) */}
        <div>
          <p className="text-xs text-slate-400 mb-3">
            {t('Daily distribution this week (tap a bar to inspect the day)')}
          </p>
          <div className="h-28 flex items-end gap-1.5 rounded-xl bg-[#0B0E14] border border-white/[0.06] p-3">
            {weekDaysArray.map((item) => {
              const heightPct =
                item.totalMs > 0
                  ? Math.max(8, Math.round((item.totalMs / maxWeekDayMs) * 100))
                  : 0;
              const isSelected = item.dateKey === selectedDateKey;
              return (
                <button
                  key={item.dateKey}
                  type="button"
                  onClick={() => setSelectedDateKey(item.dateKey)}
                  title={`${formatDateReadableForCalendar(item.dateKey, calendarSystem)}: ${formatDurationHM(item.totalMs)}`}
                  aria-label={`${formatDateReadableForCalendar(item.dateKey, calendarSystem)}: ${formatDurationHM(item.totalMs)}`}
                  className="flex-1 h-full flex flex-col justify-end items-center group"
                >
                  <span className="font-mono text-[10px] tabular-nums mb-1 text-slate-500">
                    {item.totalMs > 0
                      ? t('{hours}h', {
                          hours: Math.round((item.totalMs / 3600000 * 10) / 10),
                        })
                      : ''}
                  </span>
                  <div
                    style={{ height: `${heightPct}%` }}
                    className={`w-full rounded-t-sm transition-colors ${
                      item.totalMs === 0
                        ? 'bg-white/[0.04] h-[3px]'
                        : isSelected
                        ? 'bg-emerald-400'
                        : item.hasActive
                        ? 'bg-amber-400/70 group-hover:bg-amber-400'
                        : 'bg-emerald-500/65 group-hover:bg-emerald-400'
                    }`}
                  />
                </button>
              );
            })}
          </div>
          <div className="flex justify-between text-[11px] font-mono text-slate-500 mt-1.5 tabular-nums">
            {weekDaysArray.map((d) => (
              <span key={d.dateKey} className="flex-1 text-center">
                {t(d.dayLabel)}
              </span>
            ))}
          </div>
        </div>
      </section>
      )}

      {/* Monthly Statistics */}
      <section
        aria-label={t('Monthly Statistics')}
        className="rounded-2xl bg-[#131822] border border-white/[0.08] p-5 sm:p-6"
      >
        <div className="flex items-center justify-between gap-3 mb-5 flex-wrap">
          <div>
            <h2 className="text-lg font-bold text-white">{t('Monthly Statistics')}</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {formatMonthTitleForCalendar(statsYear, statsMonth, calendarSystem)}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onOpenMonthlyReport(statsYear, statsMonth)}
              className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#0B0E14] px-3 py-2 text-xs font-medium text-slate-200 hover:bg-white/5 transition"
            >
              <Printer className="w-3.5 h-3.5 text-emerald-400" />
              <span>{t('PDF Report')}</span>
            </button>
            <button
              type="button"
              onClick={prevMonth}
              aria-label={t('Previous month')}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-white/10 text-slate-300 hover:bg-white/5 transition"
            >
              <ChevronLeft className="w-4 h-4 rtl:rotate-180" />
            </button>
            <button
              type="button"
              onClick={nextMonth}
              aria-label={t('Next month')}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-white/10 text-slate-300 hover:bg-white/5 transition"
            >
              <ChevronRight className="w-4 h-4 rtl:rotate-180" />
            </button>
          </div>
        </div>

        <GoalBar
          title={t('Monthly Target')}
          targetHours={monthlyTargetHours}
          progress={targetProgress}
        />

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
          <div className="rounded-xl bg-[#0B0E14] border border-white/[0.06] p-4">
            <p className="text-xs text-slate-400">{t('Total Working Hours')}</p>
            <p className="mt-1.5 font-mono text-2xl font-bold text-white tabular-nums">
              {formatDurationHM(monthSummary.totalMs)}
            </p>
            <p className="mt-0.5 font-mono text-xs text-slate-400 tabular-nums">
              {t('{hours} hrs', { hours: formatDecimalHours(monthSummary.totalMs) })}
            </p>
          </div>

          <div className="rounded-xl bg-[#0B0E14] border border-white/[0.06] p-4">
            <p className="text-xs text-slate-400">{t('Days Worked')}</p>
            <p className="mt-1.5 font-mono text-2xl font-bold text-white tabular-nums">
              {monthSummary.daysWorked}
            </p>
            <p className="mt-0.5 text-xs text-slate-400">{t('Active calendar days')}</p>
          </div>

          <div className="rounded-xl bg-[#0B0E14] border border-white/[0.06] p-4">
            <p className="text-xs text-slate-400">{t('Total Sessions')}</p>
            <p className="mt-1.5 font-mono text-2xl font-bold text-white tabular-nums">
              {monthSummary.totalSessions}
            </p>
            <p className="mt-0.5 text-xs text-slate-400">{t('Recorded shifts')}</p>
          </div>

          <div className="rounded-xl bg-[#0B0E14] border border-white/[0.06] p-4">
            <p className="text-xs text-slate-400">{t('Avg / Working Day')}</p>
            <p className="mt-1.5 font-mono text-2xl font-bold text-emerald-400 tabular-nums">
              {formatDurationHM(monthSummary.averageMsPerWorkingDay)}
            </p>
            <p className="mt-0.5 font-mono text-xs text-slate-400 tabular-nums">
              {t('{hours} hrs/day', {
                hours: formatDecimalHours(monthSummary.averageMsPerWorkingDay),
              })}
            </p>
          </div>
        </div>

        {/* Monthly income: what was actually paid, and the real hourly rate */}
        {showIncome && (
          <div className="mb-6 rounded-xl bg-[#0B0E14] border border-white/[0.06] p-4">
            <div className="flex items-center gap-2 mb-3">
              <DollarSign className="w-4 h-4 text-emerald-400 shrink-0" />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-white">{t('Income')}</p>
                <p className="text-xs text-slate-400 truncate">
                  {monthSummary.totalSessions > 0
                    ? t('What they paid for {month}', { month: monthTitle })
                    : t('Enter what you were paid at the end of {month}', {
                        month: monthTitle,
                      })}
                </p>
              </div>
            </div>

            {/* One input row that can never overflow the card on mobile */}
            <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
              <div className="flex-1 min-w-0">
                <label
                  htmlFor="monthly-income"
                  className="text-xs text-slate-400 block mb-1.5"
                >
                  {t('Paid for this month')}
                </label>
                <div className="flex items-center gap-1.5 w-full min-w-0">
                  <input
                    type="text"
                    aria-label={t('Currency')}
                    value={currency}
                    maxLength={10}
                    onChange={(e) => onChangeCurrency(e.target.value)}
                    className="shrink-0 w-20 min-h-[44px] rounded-xl border border-white/10 bg-[#131822] px-2 py-1.5 text-sm font-mono text-white text-center focus:border-emerald-500 focus:outline-none"
                  />
                  <MoneyInput
                    value={incomeAmount}
                    onChange={(amount) => onChangeIncome(incomeKey, amount)}
                    ariaLabel={t('Amount paid for this month')}
                    className="flex-1 min-w-0 w-full min-h-[44px] rounded-xl border border-white/10 bg-[#131822] px-3 py-1.5 text-sm font-mono text-white text-right tabular-nums focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                {usdIncome !== null && (
                  <p className="mt-1.5 text-xs text-emerald-400/90 font-mono tabular-nums">
                    ≈ {formatCurrency(usdIncome, '$')}
                  </p>
                )}
              </div>

              <div className="sm:w-56 shrink-0 rounded-xl bg-[#131822] border border-white/[0.06] p-3.5">
                <p className="text-xs text-slate-400">{t('Your real hourly rate')}</p>
                {realRate !== null ? (
                  <>
                    <p className="mt-1 text-2xl font-semibold text-emerald-400 tabular-nums">
                      {formatCurrency(realRate, currency)}
                      <span className="text-sm font-normal text-slate-400">{t('/hr')}</span>
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {usdRatePerHour !== null ? (
                        <>
                          ≈ {formatCurrency(usdRatePerHour, '$')}{t('/hr')} ·{' '}
                        </>
                      ) : null}
                      {formatDurationHM(monthWorkedMs)}{' '}
                      {t('worked in {month}', { month: monthTitle })}
                    </p>
                  </>
                ) : (
                  <p className="mt-1 text-sm text-slate-500">
                    {t('Work some hours and enter your income to see it.')}
                  </p>
                )}
              </div>
            </div>

            {incomeAmount > 0 && realRate !== null && (
              <p className="mt-3 text-xs text-slate-500 font-mono tabular-nums">
                {formatCurrency(incomeAmount, currency)} ÷{' '}
                {formatDecimalHours(monthWorkedMs)} {t('hrs')} ={' '}
                {formatCurrency(realRate, currency)}{t('/hr')}
                {usdRatePerHour !== null && (
                  <> · ≈ {formatCurrency(usdRatePerHour, '$')}{t('/hr')}</>
                )}
              </p>
            )}
          </div>
        )}

        {/* Side jobs: money earned outside the main job, kept separate */}
        {showIncome && (
          <div className="mb-6 rounded-xl bg-[#0B0E14] border border-white/[0.06] p-4">
            <div className="flex items-center gap-2 mb-1">
              <Briefcase className="w-4 h-4 text-sky-400 shrink-0" />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-white">
                  {t('Side jobs')}
                </p>
                <p className="text-xs text-slate-400 truncate">
                  {t('Work you do on your own — kept out of company pay')}
                </p>
              </div>
            </div>

            {/* Add an entry: date, amount, optional note */}
            <div className="mt-3 flex flex-col sm:flex-row gap-2 items-stretch sm:items-center">
              <input
                type="date"
                aria-label={t('Date of side job')}
                value={sideFormDate}
                onChange={(e) => setSideFormDate(e.target.value)}
                className="sm:w-40 min-h-[44px] rounded-xl border border-white/10 bg-[#131822] px-3 py-1.5 text-sm font-mono text-white focus:border-emerald-500 focus:outline-none"
              />
              <input
                type="text"
                aria-label={t('Side job note')}
                placeholder={t('Who it was for (optional)')}
                value={sideFormNote}
                onChange={(e) => setSideFormNote(e.target.value)}
                className="flex-1 min-w-0 min-h-[44px] rounded-xl border border-white/10 bg-[#131822] px-3 py-1.5 text-sm text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
              />
              <div className="flex items-center gap-1.5">
                <MoneyInput
                  value={sideFormAmount}
                  onChange={setSideFormAmount}
                  ariaLabel={t('Side job amount')}
                  className="w-28 min-h-[44px] rounded-xl border border-white/10 bg-[#131822] px-3 py-1.5 text-sm font-mono text-white text-right tabular-nums focus:border-emerald-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleAddSideIncome}
                  className="min-h-[44px] shrink-0 inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-3.5 py-2 text-sm font-semibold text-slate-950 hover:bg-sky-400 transition"
                >
                  <Plus className="w-4 h-4" />
                  {t('Add')}
                </button>
              </div>
            </div>

            {monthSideEntries.length === 0 ? (
              <p className="mt-3 text-xs text-slate-500">
                {t('No side income recorded for {month}.', { month: monthTitle })}
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-white/[0.06]">
                {monthSideEntries.map((entry) => (
                  <li
                    key={entry.id}
                    className="py-2.5 flex items-center justify-between gap-3 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="text-white font-mono tabular-nums">
                        {formatCurrency(entry.amount, currency)}
                        {usdToToman > 0 && (
                          <span className="text-xs text-slate-500 mr-2">
                            {' '}
                            ≈ {formatCurrency(entry.amount / usdToToman, '$')}
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-slate-400 truncate">
                        <span className="font-mono">{entry.dateKey}</span>
                        {entry.note ? ` · ${entry.note}` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteSideIncome(entry.id)}
                      aria-label={t('Delete side income entry')}
                      className="min-h-[36px] min-w-[36px] shrink-0 flex items-center justify-center rounded-lg text-slate-500 hover:text-rose-400 hover:bg-white/5 transition"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {monthSideTotal > 0 && (
              <div className="mt-3 pt-3 border-t border-white/[0.06] flex items-center justify-between gap-3">
                <span className="text-xs text-slate-400">
                  {t('Side jobs total for {month}', { month: monthTitle })}
                </span>
                <span className="text-sm font-semibold text-sky-400 font-mono tabular-nums">
                  {formatCurrency(monthSideTotal, currency)}
                  {usdToToman > 0 && (
                    <span className="text-xs text-slate-500 mr-2">
                      {' '}
                      ≈ {formatCurrency(monthSideTotal / usdToToman, '$')}
                    </span>
                  )}
                </span>
              </div>
            )}
          </div>
        )}

        {/* Month Daily Bars */}
        <div>
          <p className="text-xs text-slate-400 mb-3">
            {t('Daily distribution across {month} (tap a bar to inspect day)', {
              month: formatMonthTitleForCalendar(statsYear, statsMonth, calendarSystem),
            })}
          </p>
          <div className="h-28 flex items-end gap-1 rounded-xl bg-[#0B0E14] border border-white/[0.06] p-3">
            {monthDaysArray.map((item) => {
              const heightPct =
                item.totalMs > 0
                  ? Math.max(8, Math.round((item.totalMs / maxMonthDayMs) * 100))
                  : 0;
              const isSelected = item.dateKey === selectedDateKey;
              return (
                <button
                  key={item.dateKey}
                  type="button"
                  onClick={() => setSelectedDateKey(item.dateKey)}
                  title={`${formatDateReadableForCalendar(item.dateKey, calendarSystem)}: ${formatDurationHM(item.totalMs)}`}
                  aria-label={`${formatDateReadableForCalendar(item.dateKey, calendarSystem)}: ${formatDurationHM(item.totalMs)}`}
                  className="flex-1 h-full flex flex-col justify-end items-center group"
                >
                  <div
                    style={{ height: `${heightPct}%` }}
                    className={`w-full rounded-t-sm transition-colors ${
                      item.totalMs === 0
                        ? 'bg-white/[0.04] h-[3px]'
                        : isSelected
                        ? 'bg-emerald-400'
                        : 'bg-emerald-500/65 group-hover:bg-emerald-400'
                    }`}
                  />
                </button>
              );
            })}
          </div>
          <div className="flex justify-between text-[11px] font-mono text-slate-500 mt-1.5 tabular-nums">
            <span>1</span>
            <span>15</span>
            <span>{monthDaysArray.length}</span>
          </div>
        </div>
      </section>
    </div>
  );
};
