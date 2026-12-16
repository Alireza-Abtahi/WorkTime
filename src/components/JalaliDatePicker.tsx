import React from 'react';
import {
  dateKeyToJalali,
  getJalaliMonthLength,
  getJalaliMonthName,
  JALALI_MONTH_NAMES,
  jalaliToDateKey,
} from '../lib/jalali';
import { pad2 } from '../lib/timeTracker';
import { useT } from '../lib/i18n';

interface JalaliDatePickerProps {
  value: string; // Gregorian YYYY-MM-DD
  onChange: (dateKey: string) => void;
  ariaLabelPrefix?: string;
}

export const JalaliDatePicker: React.FC<JalaliDatePickerProps> = ({
  value,
  onChange,
  ariaLabelPrefix = 'Date',
}) => {
  const t = useT();
  const j = dateKeyToJalali(value) ?? { jy: 1405, jm: 9, jd: 1 };
  const daysInMonth = getJalaliMonthLength(j.jy, j.jm);
  const years = Array.from({ length: 16 }, (_, idx) => 1398 + idx);

  const updateParts = (jy: number, jm: number, jd: number) => {
    const clampedDay = Math.min(jd, getJalaliMonthLength(jy, jm));
    onChange(jalaliToDateKey(jy, jm, clampedDay));
  };

  return (
    <div className="grid grid-cols-3 gap-1.5 min-w-0">
      <select
        aria-label={`${ariaLabelPrefix} ${t('Jalali Year')}`}
        value={j.jy}
        onChange={(e) => updateParts(Number(e.target.value), j.jm, j.jd)}
        className="w-full min-w-0 min-h-[44px] rounded-xl border border-white/10 bg-[#0B0E14] px-2.5 py-2 text-xs sm:text-sm font-mono text-white tabular-nums focus:border-emerald-500 focus:outline-none"
      >
        {years.map((y) => (
          <option key={y} value={y}>
            {y}
          </option>
        ))}
      </select>

      <select
        aria-label={`${ariaLabelPrefix} ${t('Jalali Month')}`}
        value={j.jm}
        onChange={(e) => updateParts(j.jy, Number(e.target.value), j.jd)}
        className="w-full min-w-0 min-h-[44px] rounded-xl border border-white/10 bg-[#0B0E14] px-2 py-2 text-xs sm:text-sm text-white focus:border-emerald-500 focus:outline-none"
      >
        {JALALI_MONTH_NAMES.map((_, idx) => (
          <option key={idx} value={idx + 1}>
            {getJalaliMonthName(idx)}
          </option>
        ))}
      </select>

      <select
        aria-label={`${ariaLabelPrefix} ${t('Jalali Day')}`}
        value={j.jd}
        onChange={(e) => updateParts(j.jy, j.jm, Number(e.target.value))}
        className="w-full min-w-0 min-h-[44px] rounded-xl border border-white/10 bg-[#0B0E14] px-2.5 py-2 text-xs sm:text-sm font-mono text-white tabular-nums focus:border-emerald-500 focus:outline-none"
      >
        {Array.from({ length: daysInMonth }, (_, idx) => idx + 1).map((day) => (
          <option key={day} value={day}>
            {pad2(day)}
          </option>
        ))}
      </select>
    </div>
  );
};

interface JalaliMonthPickerProps {
  year: number;
  monthIndex0: number; // 0-11
  onChange: (year: number, monthIndex0: number) => void;
}

export const JalaliMonthPicker: React.FC<JalaliMonthPickerProps> = ({
  year,
  monthIndex0,
  onChange,
}) => {
  const t = useT();
  const years = Array.from({ length: 16 }, (_, idx) => 1398 + idx);

  return (
    <div className="flex items-center gap-1.5">
      <select
        aria-label={t('Filter Jalali Year')}
        value={year}
        onChange={(e) => onChange(Number(e.target.value), monthIndex0)}
        className="min-h-[44px] rounded-xl border border-white/10 bg-[#0B0E14] px-2.5 py-2 text-sm font-mono text-white tabular-nums focus:border-emerald-500 focus:outline-none"
      >
        {years.map((y) => (
          <option key={y} value={y}>
            {y}
          </option>
        ))}
      </select>

      <select
        aria-label={t('Filter Jalali Month')}
        value={monthIndex0}
        onChange={(e) => onChange(year, Number(e.target.value))}
        className="min-h-[44px] rounded-xl border border-white/10 bg-[#0B0E14] px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
      >
        {JALALI_MONTH_NAMES.map((_, idx) => (
          <option key={idx} value={idx}>
            {getJalaliMonthName(idx)}
          </option>
        ))}
      </select>
    </div>
  );
};
