import React, { useCallback, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  Bell,
  Calendar,
  CheckCircle2,
  Database,
  DollarSign,
  Download,
  Eye,
  History,
  Languages,
  Loader2,
  Pause,
  RefreshCw,
  Target,
} from 'lucide-react';
import type { CalendarSystem } from '../types/work';
import type { AppLang, FeatureToggles } from '../lib/storage';
import { useT } from '../lib/i18n';
import {
  checkForUpdate,
  getCurrentBuild,
  getCurrentVersion,
  type UpdateInfo,
} from '../lib/updateChecker';
import { openExternalUrl } from '../lib/widgetSync';

interface SettingsViewProps {
  calendarSystem: CalendarSystem;
  monthlyTargetHours: number;
  dailyTargetHours: number;
  weeklyTargetHours: number;
  currency: string;
  usdToToman: number;
  lang: AppLang;
  features: FeatureToggles;
  onChangeCalendarSystem: (system: CalendarSystem) => void;
  onChangeMonthlyTargetHours: (hours: number) => void;
  onChangeDailyTargetHours: (hours: number) => void;
  onChangeWeeklyTargetHours: (hours: number) => void;
  onChangeCurrency: (currency: string) => void;
  onChangeUsdToToman: (rate: number) => void;
  onChangeLang: (lang: AppLang) => void;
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
}> = ({ icon, title, description, checked, onChange }) => {
  const t = useT();
  return (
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
      aria-label={t('Toggle {title}', { title })}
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
};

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

type UpdateState =
  | { kind: 'idle' }
  | { kind: 'checking' }
  | { kind: 'current'; build: number }
  | { kind: 'available'; latest: UpdateInfo }
  | { kind: 'error' };

/**
 * "Check for updates" card.
 *
 * The APK has no store behind it, so this asks the public GitHub release for
 * the newest test build and offers a download button when a newer one exists.
 */
const UpdateCard: React.FC = () => {
  const t = useT();
  const [state, setState] = useState<UpdateState>({ kind: 'idle' });
  const currentBuild = getCurrentBuild();

  const runCheck = useCallback(async () => {
    setState({ kind: 'checking' });
    try {
      const result = await checkForUpdate();
      if (result.status === 'available') {
        setState({ kind: 'available', latest: result.latest });
      } else if (result.status === 'current') {
        setState({ kind: 'current', build: result.latest.build });
      } else {
        setState({ kind: 'error' });
      }
    } catch {
      setState({ kind: 'error' });
    }
  }, []);

  const buildLabel =
    currentBuild > 0
      ? t('Version {version} · build {build}', {
          version: getCurrentVersion(),
          build: String(currentBuild),
        })
      : t('Preview build (not from an installed APK)');

  return (
    <Card
      icon={<RefreshCw className="w-4 h-4 text-emerald-400" />}
      title={t('Updates')}
      subtitle={t('Install the newest build without losing your records')}
    >
      <div className="space-y-3">
        <p className="text-xs text-slate-400 font-mono tabular-nums break-words">
          {buildLabel}
        </p>

        {state.kind === 'available' && (
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 space-y-2">
            <p className="text-sm font-semibold text-amber-200 flex items-center gap-2">
              <Download className="w-4 h-4 shrink-0" />
              {t('Update available')}
            </p>
            <p className="text-xs text-amber-100/80">
              {t('Newest build: {build} · {version}', {
                build: String(state.latest.build),
                version: state.latest.version,
              })}
            </p>
            <button
              type="button"
              onClick={() => {
                void openExternalUrl(state.latest.downloadUrl);
              }}
              className="w-full min-h-[48px] rounded-xl bg-amber-400 text-slate-950 text-sm font-semibold hover:bg-amber-300 transition flex items-center justify-center gap-2"
            >
              <Download className="w-4 h-4" />
              {t('Download update')}
            </button>
            <p className="text-[11px] text-amber-100/70 leading-relaxed">
              {t('Open the downloaded file to install it over this version. Your records stay on the phone.')}
            </p>
          </div>
        )}

        {state.kind === 'current' && (
          <p className="text-sm text-emerald-400 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {state.build > 0
              ? t('You are on the latest build ({build}).', {
                  build: String(state.build),
                })
              : t('You are on the latest version.')}
          </p>
        )}

        {state.kind === 'error' && (
          <p className="text-sm text-rose-400 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            {t("Couldn't check for updates. Check your internet connection and try again.")}
          </p>
        )}

        <button
          type="button"
          onClick={() => {
            void runCheck();
          }}
          disabled={state.kind === 'checking'}
          className="w-full min-h-[48px] rounded-xl border border-white/10 bg-[#0B0E14] text-sm font-medium text-white hover:bg-white/[0.04] transition disabled:opacity-60 disabled:cursor-wait flex items-center justify-center gap-2"
        >
          {state.kind === 'checking' ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <RefreshCw className="w-4 h-4" />
          )}
          {state.kind === 'checking'
            ? t('Checking…')
            : state.kind === 'available'
              ? t('Check again')
              : t('Check for updates')}
        </button>
      </div>
    </Card>
  );
};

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
  currency,
  usdToToman,
  lang,
  features,
  onChangeCalendarSystem,
  onChangeMonthlyTargetHours,
  onChangeDailyTargetHours,
  onChangeWeeklyTargetHours,
  onChangeCurrency,
  onChangeUsdToToman,
  onChangeLang,
  onChangeFeature,
  onOpenBackup,
}) => {
  const t = useT();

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
        <span className="text-xs text-slate-400">{t('hrs')}</span>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-white">{t('Settings')}</h1>
        <p className="text-sm text-slate-400 mt-1">
          {t('Preferences are saved instantly and stay on your device.')}
        </p>
      </div>

      {/* Language Preference */}
      <Card
        icon={<Languages className="w-4 h-4 text-emerald-400" />}
        title={t('Language')}
        subtitle={t('Interface language — English is the default')}
      >
        <div
          role="group"
          aria-label={t('Choose language')}
          className="flex items-center gap-1 p-1 rounded-xl bg-[#0B0E14] border border-white/10 w-fit"
        >
          <button
            type="button"
            onClick={() => onChangeLang('en')}
            className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium transition whitespace-nowrap ${
              lang === 'en'
                ? 'bg-emerald-500 text-slate-950 font-semibold'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            {t('English')}
          </button>
          <button
            type="button"
            onClick={() => onChangeLang('fa')}
            className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium transition whitespace-nowrap ${
              lang === 'fa'
                ? 'bg-emerald-500 text-slate-950 font-semibold'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            فارسی
          </button>
        </div>
      </Card>

      {/* Calendar System Preference */}
      <Card
        icon={<Calendar className="w-4 h-4 text-emerald-400" />}
        title={t('Calendar System')}
        subtitle={t('Organizes dates, months, stats, and exports')}
      >
        <div
          role="group"
          aria-label={t('Choose calendar system')}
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
            {t('Gregorian')}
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
            {t('Jalali (Solar Hijri)')}
          </button>
        </div>
      </Card>

      {/* Work Goals: daily, weekly and monthly hour targets */}
      <Card
        icon={<Target className="w-4 h-4 text-emerald-400" />}
        title={t('Work Goals')}
        subtitle={t('Set 0 to hide a goal · weeks run Saturday to Friday')}
      >
        <div className="divide-y divide-white/[0.06]">
          {goalRow(
            'daily-target-hours',
            t('Daily Goal'),
            t('Shown on the dashboard and in statistics'),
            dailyTargetHours,
            24,
            onChangeDailyTargetHours
          )}
          {goalRow(
            'weekly-target-hours',
            t('Weekly Goal'),
            t('Saturday to Friday, shown in weekly statistics'),
            weeklyTargetHours,
            168,
            onChangeWeeklyTargetHours
          )}
          {goalRow(
            'monthly-target-hours',
            t('Monthly Target'),
            t('Drives the monthly progress bar and report'),
            monthlyTargetHours,
            744,
            onChangeMonthlyTargetHours
          )}
        </div>
      </Card>

      {/* Money: pay currency and the Toman → dollar rate */}
      <Card
        icon={<DollarSign className="w-4 h-4 text-emerald-400" />}
        title={t('Money')}
        subtitle={t('What you are paid in, and how to see it in dollars')}
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <label htmlFor="currency" className="text-sm font-medium text-white">
              {t('You are paid in')}
            </label>
            <input
              id="currency"
              type="text"
              aria-label={t('Currency')}
              value={currency}
              maxLength={10}
              onChange={(e) => onChangeCurrency(e.target.value)}
              className="w-28 min-h-[40px] rounded-xl border border-white/10 bg-[#0B0E14] px-3 py-1.5 text-sm font-mono text-white text-center focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="min-w-0">
              <label
                htmlFor="usd-toman"
                className="text-sm font-medium text-white block"
              >
                {t('1 Dollar = ___ Toman')}
              </label>
              <p className="text-xs text-slate-400">
                {t('Leave 0 to hide dollar amounts')}
              </p>
            </div>
            <input
              id="usd-toman"
              type="number"
              min={0}
              step={1000}
              value={usdToToman || ''}
              placeholder="0"
              onChange={(e) => {
                const val = Number(e.target.value) || 0;
                onChangeUsdToToman(Math.max(0, Math.min(10000000, val)));
              }}
              className="w-32 min-h-[40px] rounded-xl border border-white/10 bg-[#0B0E14] px-3 py-1.5 text-sm font-mono text-white text-right tabular-nums focus:border-emerald-500 focus:outline-none"
            />
          </div>

          {usdToToman > 0 && (
            <p className="text-xs text-emerald-400/90 font-mono tabular-nums">
              {t('Example')}: 1,000,000 {currency} ≈{' '}
              {((1000000 / usdToToman) * 1).toLocaleString('en-US', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}{' '}
              $
            </p>
          )}
        </div>
      </Card>

      {/* Features — hide anything you don't use */}
      <Card
        icon={<Eye className="w-4 h-4 text-emerald-400" />}
        title={t('Features')}
        subtitle={t("Turn off anything you don't want to see")}
      >
        <div className="divide-y divide-white/[0.06]">
          <FeatureToggle
            icon={<BarChart3 className="w-4 h-4 text-slate-400" />}
            title={t('Weekly statistics')}
            description={t('The weekly section on the Statistics page')}
            checked={features.weeklyStats}
            onChange={(v) => onChangeFeature('weeklyStats', v)}
          />
          <FeatureToggle
            icon={<DollarSign className="w-4 h-4 text-slate-400" />}
            title={t('Income tracking')}
            description={t('Monthly income entry and your real hourly rate')}
            checked={features.earnings}
            onChange={(v) => onChangeFeature('earnings', v)}
          />
          <FeatureToggle
            icon={<Pause className="w-4 h-4 text-slate-400" />}
            title={t('Break button')}
            description={t('TAKE BREAK on the dashboard')}
            checked={features.breakButton}
            onChange={(v) => onChangeFeature('breakButton', v)}
          />
          <FeatureToggle
            icon={<Bell className="w-4 h-4 text-slate-400" />}
            title={t('Live notification')}
            description={t('Running timer in the notification shade')}
            checked={features.liveNotification}
            onChange={(v) => onChangeFeature('liveNotification', v)}
          />
          <FeatureToggle
            icon={<Calendar className="w-4 h-4 text-slate-400" />}
            title={t('Calendar tab')}
            description={t('Hide the Calendar tab from the navigation')}
            checked={features.calendarTab}
            onChange={(v) => onChangeFeature('calendarTab', v)}
          />
          <FeatureToggle
            icon={<History className="w-4 h-4 text-slate-400" />}
            title={t('History tab')}
            description={t('Hide the History tab from the navigation')}
            checked={features.historyTab}
            onChange={(v) => onChangeFeature('historyTab', v)}
          />
        </div>
      </Card>

      {/* In-app update check — the APK has no store behind it */}
      <UpdateCard />

      {/* Backup & Export lives on its own screen */}
      <Card
        icon={<Database className="w-4 h-4 text-emerald-400" />}
        title={t('Backup & Export')}
        subtitle={t('Save, restore or export your records')}
      >
        <button
          type="button"
          onClick={onOpenBackup}
          className="w-full min-h-[56px] flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0B0E14] px-4 py-3 text-left hover:bg-white/[0.04] transition"
        >
          <div className="flex items-center gap-3 min-w-0">
            <Database className="w-5 h-5 text-emerald-400 shrink-0" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white">
                {t('Open Backup & Export')}
              </p>
              <p className="text-xs text-slate-400 truncate">
                {t('JSON backup, CSV export, restore and monthly report')}
              </p>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 shrink-0 rtl:rotate-180" />
        </button>
      </Card>
    </div>
  );
};
