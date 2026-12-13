import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Plus, RotateCcw } from 'lucide-react';
import type { CalendarSystem, WorkSession } from '../types/work';
import {
  formatDateReadableForCalendar,
  formatDecimalHours,
  formatDurationHM,
  getAllSessionDaySummaries,
  pad2,
  toLocalDateKey,
} from '../lib/timeTracker';
import { dateToJalali, formatJalaliYearMonthKey } from '../lib/jalali';
import { JalaliDatePicker, JalaliMonthPicker } from './JalaliDatePicker';
import { SessionRow } from './SessionRow';
import { useT } from '../lib/i18n';

interface HistoryViewProps {
  sessions: WorkSession[];
  now: Date;
  calendarSystem: CalendarSystem;
  onAddSessionForDate: (dateKey: string) => void;
  onEditSession: (session: WorkSession) => void;
  onDeleteSession: (id: string) => void;
}

type FilterMode = 'all' | 'month' | 'date';

export const HistoryView: React.FC<HistoryViewProps> = ({
  sessions,
  now,
  calendarSystem,
  onAddSessionForDate,
  onEditSession,
  onDeleteSession,
}) => {
  const todayKey = toLocalDateKey(now);
  const currentGregorianMonthKey = todayKey.slice(0, 7);
  const currentJalali = dateToJalali(now);

  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [filterMonth, setFilterMonth] = useState(currentGregorianMonthKey);
  const [jalaliFilterYear, setJalaliFilterYear] = useState(currentJalali.jy);
  const [jalaliFilterMonthIdx, setJalaliFilterMonthIdx] = useState(currentJalali.jm - 1);
  const [filterDate, setFilterDate] = useState(todayKey);
  const [expandedDays, setExpandedDays] = useState<Record<string, boolean>>({
    [todayKey]: true,
  });

  const t = useT();

  const allDaySummaries = useMemo(
    () => getAllSessionDaySummaries(sessions),
    [sessions]
  );

  const filteredSummaries = useMemo(() => {
    if (filterMode === 'month') {
      if (calendarSystem === 'jalali') {
        const targetYM = `${jalaliFilterYear}-${pad2(jalaliFilterMonthIdx + 1)}`;
        return allDaySummaries.filter(
          (d) => formatJalaliYearMonthKey(d.dateKey) === targetYM
        );
      }
      return allDaySummaries.filter((d) => d.dateKey.startsWith(filterMonth));
    }
    if (filterMode === 'date') {
      return allDaySummaries.filter((d) => d.dateKey === filterDate);
    }
    return allDaySummaries;
  }, [
    allDaySummaries,
    filterMode,
    filterMonth,
    filterDate,
    calendarSystem,
    jalaliFilterYear,
    jalaliFilterMonthIdx,
  ]);

  const totalFilteredMs = useMemo(
    () => filteredSummaries.reduce((acc, d) => acc + d.totalMs, 0),
    [filteredSummaries]
  );

  const toggleDay = (dateKey: string) => {
    setExpandedDays((prev) => ({
      ...prev,
      [dateKey]: !(prev[dateKey] ?? false),
    }));
  };

  return (
    <div className="space-y-5">
      {/* Filter Toolbar */}
      <section
        aria-label={t('History Filters')}
        className="rounded-2xl bg-[#131822] border border-white/[0.08] p-4 sm:p-5"
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0B0E14] border border-white/[0.06] self-start">
            {(['all', 'month', 'date'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setFilterMode(mode)}
                className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-medium capitalize transition whitespace-nowrap ${
                  filterMode === mode
                    ? 'bg-emerald-500 text-slate-950 font-semibold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {mode === 'all'
                  ? t('All History')
                  : mode === 'month'
                    ? t('By Month')
                    : t('By Date')}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            {filterMode === 'month' &&
              (calendarSystem === 'jalali' ? (
                <JalaliMonthPicker
                  year={jalaliFilterYear}
                  monthIndex0={jalaliFilterMonthIdx}
                  onChange={(y, m) => {
                    setJalaliFilterYear(y);
                    setJalaliFilterMonthIdx(m);
                  }}
                />
              ) : (
                <input
                  type="month"
                  aria-label={t('Filter by month')}
                  value={filterMonth}
                  onChange={(e) => e.target.value && setFilterMonth(e.target.value)}
                  className="min-h-[44px] rounded-xl border border-white/10 bg-[#0B0E14] px-3 py-2 text-sm font-mono text-white tabular-nums focus:border-emerald-500 focus:outline-none"
                />
              ))}

            {filterMode === 'date' &&
              (calendarSystem === 'jalali' ? (
                <JalaliDatePicker
                  value={filterDate}
                  onChange={setFilterDate}
                  ariaLabelPrefix={t('History filter')}
                />
              ) : (
                <input
                  type="date"
                  aria-label={t('Filter by specific date')}
                  value={filterDate}
                  onChange={(e) => e.target.value && setFilterDate(e.target.value)}
                  className="min-h-[44px] rounded-xl border border-white/10 bg-[#0B0E14] px-3 py-2 text-sm font-mono text-white tabular-nums focus:border-emerald-500 focus:outline-none"
                />
              ))}

            {filterMode !== 'all' && (
              <button
                type="button"
                onClick={() => setFilterMode('all')}
                className="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-white/10 text-xs text-slate-300 hover:bg-white/5 transition"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{t('Reset')}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                onAddSessionForDate(filterMode === 'date' ? filterDate : todayKey)
              }
              className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400 transition"
            >
              <Plus className="w-4 h-4" />
              <span>{t('Add Session')}</span>
            </button>
          </div>
        </div>

        <div className="mt-3 pt-3 border-t border-white/[0.06] flex items-center justify-between text-xs text-slate-400">
          <span>
            {t('Showing')} {filteredSummaries.length}{' '}
            {filteredSummaries.length === 1 ? t('day') : t('days')}
          </span>
          <span className="font-mono text-slate-200 tabular-nums">
            {t('Total:')} {formatDurationHM(totalFilteredMs)} (
            {formatDecimalHours(totalFilteredMs)} {t('hrs')})
          </span>
        </div>
      </section>

      {/* Day List */}
      {filteredSummaries.length === 0 ? (
        <div className="rounded-2xl bg-[#131822] border border-white/[0.08] px-5 py-12 text-center">
          <p className="text-sm text-slate-300 font-medium">
            {t('No recorded work sessions match this filter.')}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {t('Start a session from Today or add a past session manually.')}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredSummaries.map((day) => {
            const isOpen =
              filterMode === 'date' ? true : (expandedDays[day.dateKey] ?? false);

            return (
              <div
                key={day.dateKey}
                className="rounded-2xl bg-[#131822] border border-white/[0.08] overflow-hidden"
              >
                <div className="flex items-center justify-between gap-2 px-4 py-3">
                  <button
                    type="button"
                    onClick={() => toggleDay(day.dateKey)}
                    aria-expanded={isOpen}
                    className="flex-1 min-h-[44px] flex items-center justify-between gap-3 text-left"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {isOpen ? (
                        <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                      )}
                      <div className="min-w-0">
                        <p className="text-sm sm:text-base font-semibold text-white truncate">
                          {formatDateReadableForCalendar(day.dateKey, calendarSystem)}
                        </p>
                        <p className="text-xs text-slate-400">
                          {day.sessionCount}{' '}
                          {day.sessionCount === 1 ? t('session') : t('sessions')}
                          {day.hasActive ? ` · ${t('Entrance waiting for exit')}` : ''}
                        </p>
                      </div>
                    </div>

                    <span className="font-mono text-sm sm:text-base font-semibold text-emerald-400 tabular-nums shrink-0">
                      {formatDurationHM(day.totalMs)}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onAddSessionForDate(day.dateKey)}
                    aria-label={t('Add session on {date}', { date: day.dateKey })}
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-emerald-400 hover:bg-white/5 transition shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                {isOpen && (
                  <div className="border-t border-white/[0.06] bg-[#0F141D]">
                    {day.sessions.map((session) => (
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
            );
          })}
        </div>
      )}
    </div>
  );
};
