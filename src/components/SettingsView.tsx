import React from 'react';
import {
  ArrowRight,
  BarChart3,
  Bell,
  Calendar,
  Database,
  DollarSign,
  Eye,
  History,
  Pause,
  Target,
} from 'lucide-react';
import type { CalendarSystem } from '../types/work';
import type { FeatureToggles } from '../lib/storage';

interface SettingsViewProps {
  calendarSystem: CalendarSystem;
  monthlyTargetHours: number;
  dailyTargetHours: number;
  weeklyTargetHours: number;
  hourlyRate: number;
  currency: string;
  features: FeatureToggles;
  onChangeCalendarSystem: (system: CalendarSystem) => void;
  onChangeMonthlyTargetHours: (hours: number) => void;
  onChangeDailyTargetHours: (hours: number) => void;
  onChangeWeeklyTargetHours: (hours: number) => void;
  onChangeHourlyRate: (rate: number) => void;
  onChangeCurrency: (currency: string) => void;
  onChangeFeature: (key: keyof FeatureToggles, value: boolean) => void;
  onOpenBackup: () => void;
}

/** One row of the Features card: icon, label, and an on/off switch. */
const FeatureToggle: React.FC<{
  icon: React.ReactNode;
  title: string;
  description: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}> = ({ icon, title, description, checked, onChange }) => (
  <div className="flex items-center justify-between gap-3 py-2.5">
    <div className="flex items-center gap-2.5 min-w-0">
      <span className="shrink-0">{icon}</span>
      <div className="min-w-0">
        <p className="text-sm font-medium text-white">{title}</p>
        <p className="text-xs text-slate-400">{description}</p>
      </div>
    </div>
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={`Toggle ${title}`}
      onClick={() => onChange(!checked)}
      className={`shrink-0 relative h-7 w-12 rounded-full transition-colors ${
        checked ? 'bg-emerald-500' : 'bg-slate-600'
      }`}
    >
      <span
        className={`absolute top-1 h-5 w-5 rounded-full bg-white transition-all ${
          checked ? 'left-6' : 'left-1'
        }`}
      />
    </button>
  </div>
);

/** Card shell shared by every settings section. */
const Card: React.FC<{
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  children: React.ReactNode;
}> = ({ icon, title, subtitle, children }) => (
  <section className="rounded-2xl bg-[#131822] border border-white/[0.08] p-5 sm:p-6">
    <div className="flex items-center gap-2.5 pb-1">
      <span className="shrink-0">{icon}</span>
      <div>
        <h2 className="text-sm font-semibold text-white">{title}</h2>
        <p className="text-xs text-slate-400">{subtitle}</p>
      </div>
    </div>
    <div className="mt-2">{children}</div>
  </section>
);

/**
 * The app's settings page: calendar system, work goals, earnings and the
 * feature switches that hide anything the user does not use. Backup & Export
 * stays a separate screen, linked from the bottom of this page.
 */
export const SettingsView: React.FC<SettingsViewProps> = ({
  calendarSystem,
  monthlyTargetHours,
  dailyTargetHours,
  weeklyTargetHours,
  hourlyRate,
  currency,
  features,
  onChangeCalendarSystem,
  onChangeMonthlyTargetHours,
  onChangeDailyTargetHours,
  onChangeWeeklyTargetHours,
  onChangeHourlyRate,
  onChangeCurrency,
  onChangeFeature,
  onOpenBackup,
}) => {
  const goalRow = (
    id: string,
    label: string,
    hint: string,
    value: number,
    max: number,
    onChange: (hours: number) => void
  ) => (
    <div className="flex items-center justify-between gap-3 py-2">
      <div className="min-w-0">
        <label htmlFor={id} className="text-sm font-medium text-white block">
          {label}
        </label>
        <p className="text-xs text-slate-400">{hint}</p>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        <input
          id={id}
          type="number"
          min={0}
          max={max}
          step={1}
          value={value}
          onChange={(e) => {
            const val = Math.max(0, Math.min(max, Number(e.target.value) || 0));
            onChange(val);
          }}
          className="w-20 min-h-[40px] rounded-xl border border-white/10 bg-[#0B0E14] px-3 py-1.5 text-sm font-mono text-white text-right tabular-nums focus:border-emerald-500 focus:outline-none"
        />
        <span className="text-xs text-slate-400">hrs</span>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-white">Settings</h1>
        <p className="text-sm text-slate-400 mt-1">
          Preferences are saved instantly and stay on your device.
        </p>
      </div>

      {/* Calendar System Preference */}
      <Card
        icon={<Calendar className="w-4 h-4 text-emerald-400" />}
        title="Calendar System"
        subtitle="Organizes dates, months, stats, and exports"
      >
        <div
          role="group"
          aria-label="Choose calendar system"
          className="flex items-center gap-1 p-1 rounded-xl bg-[#0B0E14] border border-white/10 w-fit"
        >
          <button
            type="button"
            onClick={() => onChangeCalendarSystem('gregorian')}
            className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium transition whitespace-nowrap ${
              calendarSystem === 'gregorian'
                ? 'bg-emerald-500 text-slate-950 font-semibold'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Gregorian
          </button>
          <button
            type="button"
            onClick={() => onChangeCalendarSystem('jalali')}
            className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium transition whitespace-nowrap ${
              calendarSystem === 'jalali'
                ? 'bg-emerald-500 text-slate-950 font-semibold'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Jalali (Solar Hijri)
          </button>
        </div>
      </Card>

      {/* Work Goals: daily, weekly and monthly hour targets */}
      <Card
        icon={<Target className="w-4 h-4 text-emerald-400" />}
        title="Work Goals"
        subtitle="Set 0 to hide a goal · weeks run Saturday to Friday"
      >
        <div className="divide-y divide-white/[0.06]">
          {goalRow(
            'daily-target-hours',
            'Daily Goal',
            'Shown on the dashboard and in statistics',
            dailyTargetHours,
            24,
            onChangeDailyTargetHours
          )}
          {goalRow(
            'weekly-target-hours',
            'Weekly Goal',
            'Saturday to Friday, shown in weekly statistics',
            weeklyTargetHours,
            168,
            onChangeWeeklyTargetHours
          )}
          {goalRow(
            'monthly-target-hours',
            'Monthly Target',
            'Drives the monthly progress bar and report',
            monthlyTargetHours,
            744,
            onChangeMonthlyTargetHours
          )}
        </div>
      </Card>

      {/* Hourly Rate / Earnings Setting */}
      {features.earnings && (
        <Card
          icon={<DollarSign className="w-4 h-4 text-emerald-400" />}
          title="Hourly Rate"
          subtitle="Shows earnings in the monthly report · set 0 to hide"
        >
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <label htmlFor="hourly-rate" className="text-sm font-medium text-white">
              Rate per hour
            </label>
            <div className="flex items-center gap-1.5 shrink-0">
              <input
                id="currency"
                type="text"
                aria-label="Currency symbol"
                value={currency}
                maxLength={3}
                onChange={(e) => onChangeCurrency(e.target.value)}
                className="w-14 min-h-[40px] rounded-xl border border-white/10 bg-[#0B0E14] px-2 py-1.5 text-sm font-mono text-white text-center focus:border-emerald-500 focus:outline-none"
              />
              <input
                id="hourly-rate"
                type="number"
                min={0}
                step={0.5}
                value={hourlyRate}
                onChange={(e) => {
                  const val = Math.max(0, Math.min(1000000, Number(e.target.value) || 0));
                  onChangeHourlyRate(val);
                }}
                className="w-24 min-h-[40px] rounded-xl border border-white/10 bg-[#0B0E14] px-3 py-1.5 text-sm font-mono text-white text-right tabular-nums focus:border-emerald-500 focus:outline-none"
              />
              <span className="text-xs text-slate-400">/hr</span>
            </div>
          </div>
        </Card>
      )}

      {/* Features — hide anything you don't use */}
      <Card
        icon={<Eye className="w-4 h-4 text-emerald-400" />}
        title="Features"
        subtitle="Turn off anything you don't want to see"
      >
        <div className="divide-y divide-white/[0.06]">
          <FeatureToggle
            icon={<BarChart3 className="w-4 h-4 text-slate-400" />}
            title="Weekly statistics"
            description="The weekly section on the Statistics page"
            checked={features.weeklyStats}
            onChange={(v) => onChangeFeature('weeklyStats', v)}
          />
          <FeatureToggle
            icon={<DollarSign className="w-4 h-4 text-slate-400" />}
            title="Earnings & overtime"
            description="Hourly rate setting and money in the report"
            checked={features.earnings}
            onChange={(v) => onChangeFeature('earnings', v)}
          />
          <FeatureToggle
            icon={<Pause className="w-4 h-4 text-slate-400" />}
            title="Break button"
            description="TAKE BREAK on the dashboard"
            checked={features.breakButton}
            onChange={(v) => onChangeFeature('breakButton', v)}
          />
          <FeatureToggle
            icon={<Bell className="w-4 h-4 text-slate-400" />}
            title="Live notification"
            description="Running timer in the notification shade"
            checked={features.liveNotification}
            onChange={(v) => onChangeFeature('liveNotification', v)}
          />
          <FeatureToggle
            icon={<Calendar className="w-4 h-4 text-slate-400" />}
            title="Calendar tab"
            description="Hide the Calendar tab from the navigation"
            checked={features.calendarTab}
            onChange={(v) => onChangeFeature('calendarTab', v)}
          />
          <FeatureToggle
            icon={<History className="w-4 h-4 text-slate-400" />}
            title="History tab"
            description="Hide the History tab from the navigation"
            checked={features.historyTab}
            onChange={(v) => onChangeFeature('historyTab', v)}
          />
        </div>
      </Card>

      {/* Backup & Export lives on its own screen */}
      <Card
        icon={<Database className="w-4 h-4 text-emerald-400" />}
        title="Backup & Export"
        subtitle="Save, restore or export your records"
      >
        <button
          type="button"
          onClick={onOpenBackup}
          className="w-full min-h-[56px] flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0B0E14] px-4 py-3 text-left hover:bg-white/[0.04] transition"
        >
          <div className="flex items-center gap-3 min-w-0">
            <Database className="w-5 h-5 text-emerald-400 shrink-0" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white">Open Backup &amp; Export</p>
              <p className="text-xs text-slate-400 truncate">
                JSON backup, CSV export, restore and monthly report
              </p>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
        </button>
      </Card>
    </div>
  );
};
