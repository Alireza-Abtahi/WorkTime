import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Calendar,
  Clock,
  History,
  Settings,
} from 'lucide-react';
import type { CalendarSystem, WorkSession } from './types/work';
import {
  addManualSession,
  deleteSession,
  endWorkSession,
  getActiveSession,
  getDaySummary,
  startWorkSession,
  toLocalDateKey,
  updateSession,
} from './lib/timeTracker';
import {
  hasAskedNotificationPermission,
  loadAppliedCommandId,
  loadCalendarSystem,
  loadCurrency,
  loadDailyTargetHours,
  loadFeatureToggles,
  loadMonthlyIncomes,
  loadMonthlyTargetHours,
  loadPausedFrom,
  loadPrintOptions,
  loadSessionsFromIDB,
  loadSessionsSync,
  loadSideIncome,
  loadUsdToToman,
  loadWeeklyTargetHours,
  markNotificationPermissionAsked,
  requestPersistentStorage,
  saveAppliedCommandId,
  saveCalendarSystem,
  saveCurrency,
  saveDailyTargetHours,
  saveFeatureToggles,
  saveMonthlyIncomes,
  saveMonthlyTargetHours,
  savePausedFrom,
  savePrintOptions,
  saveSessionsSync,
  saveSessionsToIDB,
  saveSideIncome,
  saveUsdToToman,
  saveWeeklyTargetHours,
  type AppLang,
  type FeatureToggles,
  type PrintOptions,
  type SideIncomeEntry,
} from './lib/storage';
import { useI18n } from './lib/i18n';
import { DashboardView } from './components/DashboardView';
import { CalendarView } from './components/CalendarView';
import { StatisticsView } from './components/StatisticsView';
import { HistoryView } from './components/HistoryView';
import { SettingsView } from './components/SettingsView';
import { SessionModal } from './components/SessionModal';
import { BackupExportModal } from './components/BackupExportModal';
import { MonthlyReportModal } from './components/MonthlyReportModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import {
  WidgetBridge,
  applyClockCommand,
  buildWidgetPayload,
  isNative,
  pullClockCommands,
  syncWidgets,
} from './lib/widgetSync';

type TabKey = 'today' | 'calendar' | 'stats' | 'history' | 'settings';

declare global {
  interface Window {
    __workledgerPendingShortcut?: string;
  }
}

export default function App() {
  // The provider owns the language: switching it re-renders every screen,
  // saves the choice, and flips the document to RTL for Farsi.
  const { lang, setLang, t } = useI18n();
  const [sessions, setSessions] = useState<WorkSession[]>(() => loadSessionsSync());
  const sessionsRef = useRef<WorkSession[]>(sessions);
  sessionsRef.current = sessions;

  const [calendarSystem, setCalendarSystem] = useState<CalendarSystem>(() =>
    loadCalendarSystem()
  );
  const [monthlyTargetHours, setMonthlyTargetHours] = useState<number>(() =>
    loadMonthlyTargetHours()
  );
  const [incomes, setIncomes] = useState<Record<string, number>>(() =>
    loadMonthlyIncomes()
  );
  const [currency, setCurrency] = useState<string>(() => loadCurrency());
  const [usdToToman, setUsdToToman] = useState<number>(() => loadUsdToToman());
  const [sideIncome, setSideIncome] = useState<SideIncomeEntry[]>(() =>
    loadSideIncome()
  );
  const [printOptions, setPrintOptions] = useState<PrintOptions>(() =>
    loadPrintOptions()
  );
  const [dailyTargetHours, setDailyTargetHours] = useState<number>(() =>
    loadDailyTargetHours()
  );
  const [weeklyTargetHours, setWeeklyTargetHours] = useState<number>(() =>
    loadWeeklyTargetHours()
  );
  const [features, setFeatures] = useState<FeatureToggles>(() => loadFeatureToggles());
  const [pausedFrom, setPausedFrom] = useState<number>(() => loadPausedFrom());
  const pausedFromRef = useRef<number>(pausedFrom);
  const [appliedCommandId, setAppliedCommandId] = useState<number>(() =>
    loadAppliedCommandId()
  );
  const appliedCommandIdRef = useRef<number>(appliedCommandId);
  appliedCommandIdRef.current = appliedCommandId;
  const drainLockRef = useRef(false);
  const [activeTab, setActiveTab] = useState<TabKey>('today');
  const [now, setNow] = useState<Date>(() => new Date());
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [sessionModal, setSessionModal] = useState<{
    isOpen: boolean;
    mode: 'add' | 'edit' | 'complete';
    initialDateKey?: string;
    session?: WorkSession | null;
  }>({
    isOpen: false,
    mode: 'add',
  });

  const [isBackupOpen, setIsBackupOpen] = useState(false);
  const [reportModal, setReportModal] = useState<{
    isOpen: boolean;
    year?: number;
    monthIndex?: number;
  }>({ isOpen: false });

  // Reconcile IndexedDB on startup & request persistent local storage
  useEffect(() => {
    requestPersistentStorage();
    loadSessionsFromIDB().then((idbSessions) => {
      if (idbSessions && idbSessions.length > 0) {
        setSessions((current) => {
          if (current.length === 0) {
            saveSessionsSync(idbSessions);
            return idbSessions;
          }
          return current;
        });
      }
    });
  }, []);

  // Persist to both localStorage and IndexedDB whenever sessions change
  const commitSessions = useCallback((nextSessions: WorkSession[]) => {
    sessionsRef.current = nextSessions;
    setSessions(nextSessions);
    saveSessionsSync(nextSessions);
    void saveSessionsToIDB(nextSessions);
  }, []);

  // A break only exists while no session is open — reconcile if they disagree.
  useEffect(() => {
    if (pausedFromRef.current > 0 && getActiveSession(sessions)) {
      pausedFromRef.current = 0;
      setPausedFrom(0);
      savePausedFrom(0);
    }
  }, [sessions]);

  const pushWidgetPayload = useCallback(
    (list: WorkSession[], at: Date, pauseMs: number, appliedId: number) => {
      syncWidgets(
        buildWidgetPayload(list, at, {
          pausedFromMs: pauseMs,
          appliedCommandId: appliedId,
          dailyTargetHours,
          weeklyTargetHours,
        })
      );
    },
    [dailyTargetHours, weeklyTargetHours]
  );

  /**
   * Picks up clock actions pressed on the widget / notification while the app
   * was closed. Native keeps the queue until it sees a payload with a matching
   * appliedCommandId, and every command is idempotent, so replaying is safe.
   */
  const drainClockCommands = useCallback(async () => {
    if (drainLockRef.current) return;
    drainLockRef.current = true;
    try {
      const snap = await pullClockCommands();
      if (!snap) return;
      const cmds = Array.isArray(snap.commands) ? snap.commands : [];
      const lastId = Number(snap.lastCommandId) || 0;

      let next = sessionsRef.current;
      let nextPaused = pausedFromRef.current;
      let nextApplied = appliedCommandIdRef.current;
      for (const cmd of cmds) {
        if (!cmd || typeof cmd.id !== 'number' || cmd.id <= nextApplied) continue;
        const applied = applyClockCommand(next, nextPaused, cmd);
        next = applied.sessions;
        nextPaused = applied.pausedFromMs;
        nextApplied = Math.max(nextApplied, cmd.id);
      }
      nextApplied = Math.max(nextApplied, lastId);

      const sessionsChanged = next !== sessionsRef.current;
      const pausedChanged = nextPaused !== pausedFromRef.current;

      if (sessionsChanged) commitSessions(next);
      // Written right after the sessions it belongs to — both are synchronous
      // localStorage calls, so a restart can never replay an applied command.
      saveAppliedCommandId(nextApplied);
      if (pausedChanged) {
        pausedFromRef.current = nextPaused;
        setPausedFrom(nextPaused);
        savePausedFrom(nextPaused);
      }
      appliedCommandIdRef.current = nextApplied;
      if (nextApplied !== appliedCommandId) setAppliedCommandId(nextApplied);

      pushWidgetPayload(next, new Date(), nextPaused, nextApplied);
    } finally {
      drainLockRef.current = false;
    }
  }, [appliedCommandId, commitSessions, pushWidgetPayload]);

  // Keep home screen widgets in sync: instantly on data changes (clock
  // in/out), and at most once a minute for the live clock tick.
  const widgetSyncRef = useRef({ sig: '', at: 0 });
  useEffect(() => {
    const payload = buildWidgetPayload(sessions, now, {
      pausedFromMs: pausedFrom,
      appliedCommandId,
      dailyTargetHours,
      weeklyTargetHours,
    });
    const sig = [
      payload.todayCompletedMs,
      payload.weekCompletedMs,
      payload.activeStartMs,
      payload.pausedFromMs,
      payload.appliedCommandId,
      payload.dailyTargetMs,
      payload.weeklyTargetMs,
    ].join('|');
    const state = widgetSyncRef.current;
    const changed = sig !== state.sig;
    const stale = Date.now() - state.at >= 60_000;
    if (!changed && !stale) return;
    state.sig = sig;
    state.at = Date.now();
    syncWidgets(payload);
  }, [sessions, now, pausedFrom, appliedCommandId, dailyTargetHours, weeklyTargetHours]);

  // Tick the clock, and drain widget commands while the app is in the foreground.
  useEffect(() => {
    const interval = window.setInterval(() => {
      setNow(new Date());
      if (isNative()) void drainClockCommands();
    }, 15000);
    return () => window.clearInterval(interval);
  }, [drainClockCommands]);

  // Drain as soon as the app opens or comes back to the foreground.
  useEffect(() => {
    if (!isNative()) return;
    void drainClockCommands();
    const onVisible = () => {
      if (document.visibilityState === 'visible') void drainClockCommands();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('pageshow', onVisible);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('pageshow', onVisible);
    };
  }, [drainClockCommands]);

  // Live notification: keep native in sync and ask for the Android 13+
  // permission exactly once (declining must not nag on every launch).
  const notificationEnabled = features.liveNotification;
  useEffect(() => {
    if (!isNative()) return;
    WidgetBridge.setNotificationEnabled({ enabled: notificationEnabled }).catch(
      () => undefined
    );
    if (notificationEnabled && !hasAskedNotificationPermission()) {
      markNotificationPermissionAsked();
      WidgetBridge.ensureNotificationPermission().catch(() => undefined);
    }
  }, [notificationEnabled]);

  const handleChangeCalendarSystem = useCallback((next: CalendarSystem) => {
    setCalendarSystem(next);
    saveCalendarSystem(next);
  }, []);

  const handleChangeMonthlyTargetHours = useCallback((hours: number) => {
    setMonthlyTargetHours(hours);
    saveMonthlyTargetHours(hours);
  }, []);

  const handleChangeIncome = useCallback((key: string, amount: number) => {
    setIncomes((prev) => {
      const next = { ...prev };
      if (amount > 0) next[key] = amount;
      else delete next[key];
      saveMonthlyIncomes(next);
      return next;
    });
  }, []);

  const handleChangeCurrency = useCallback((cur: string) => {
    setCurrency(cur);
    saveCurrency(cur);
  }, []);

  const handleChangeUsdToToman = useCallback((rate: number) => {
    setUsdToToman(rate);
    saveUsdToToman(rate);
  }, []);

  const handleAddSideIncome = useCallback((entry: SideIncomeEntry) => {
    setSideIncome((prev) => {
      const next = [...prev, entry];
      saveSideIncome(next);
      return next;
    });
  }, []);

  const handleDeleteSideIncome = useCallback((id: string) => {
    setSideIncome((prev) => {
      const next = prev.filter((e) => e.id !== id);
      saveSideIncome(next);
      return next;
    });
  }, []);

  const handleChangePrintOptions = useCallback((options: PrintOptions) => {
    setPrintOptions(options);
    savePrintOptions(options);
  }, []);

  const handleChangeLang = useCallback(
    (next: AppLang) => {
      // The provider persists the choice and re-renders the whole tree.
      setLang(next);
    },
    [setLang]
  );

  const handleChangeDailyTargetHours = useCallback((hours: number) => {
    setDailyTargetHours(hours);
    saveDailyTargetHours(hours);
  }, []);

  const handleChangeWeeklyTargetHours = useCallback((hours: number) => {
    setWeeklyTargetHours(hours);
    saveWeeklyTargetHours(hours);
  }, []);

  const handleChangeFeature = useCallback((key: keyof FeatureToggles, value: boolean) => {
    setFeatures((prev) => {
      const next = { ...prev, [key]: value };
      saveFeatureToggles(next);
      return next;
    });
  }, []);

  const flashStatus = useCallback((msg: string) => {
    setStatusMessage(msg);
  }, []);

  useEffect(() => {
    if (!statusMessage) return;
    const t = window.setTimeout(() => setStatusMessage(null), 4000);
    return () => window.clearTimeout(t);
  }, [statusMessage]);

  const clearBreak = useCallback(() => {
    pausedFromRef.current = 0;
    setPausedFrom(0);
    savePausedFrom(0);
  }, []);

  // Pause: close the open session at the break time so totals stop counting.
  const handlePauseWork = useCallback(() => {
    const stamp = new Date();
    const res = endWorkSession(sessionsRef.current, stamp);
    if (res.error) {
      flashStatus(t(res.error));
      return;
    }
    commitSessions(res.sessions);
    const ms = stamp.getTime();
    pausedFromRef.current = ms;
    setPausedFrom(ms);
    savePausedFrom(ms);
    flashStatus(t('On break — your time is paused.'));
  }, [commitSessions, flashStatus, t]);

  // Resume: the break becomes a gap, and a fresh session starts now.
  const handleResumeWork = useCallback(() => {
    const res = startWorkSession(sessionsRef.current, new Date());
    if (res.error) {
      flashStatus(t(res.error));
      return;
    }
    commitSessions(res.sessions);
    clearBreak();
    flashStatus(t('Welcome back — time is running again.'));
  }, [clearBreak, commitSessions, flashStatus, t]);

  const handleFinishBreak = useCallback(() => {
    clearBreak();
    flashStatus(t('Break ended.'));
  }, [clearBreak, flashStatus, t]);

  const executeShortcutAction = useCallback(
    (action: string | null | undefined) => {
      if (action !== 'start' && action !== 'end') return;
      const current = sessionsRef.current;

      if (action === 'start') {
        const res = startWorkSession(current, new Date());
        if (res.error) {
          flashStatus(t(res.error));
          return;
        }
        commitSessions(res.sessions);
        setActiveTab('today');
        flashStatus(t('Entrance time saved via shortcut.'));
      } else {
        const res = endWorkSession(current, new Date());
        if (res.error) {
          flashStatus(t(res.error));
          return;
        }
        commitSessions(res.sessions);
        setActiveTab('today');
        flashStatus(t('Exit time saved via shortcut.'));
      }
    },
    [commitSessions, flashStatus, t]
  );

  // Handle PWA manifest shortcuts (?action=start / ?action=end) & Android APK shortcuts
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const urlAction = params.get('action');
    if (urlAction === 'start' || urlAction === 'end') {
      window.history.replaceState({}, '', window.location.pathname);
      executeShortcutAction(urlAction);
    } else if (window.__workledgerPendingShortcut) {
      const pending = window.__workledgerPendingShortcut;
      delete window.__workledgerPendingShortcut;
      executeShortcutAction(pending);
    }

    const onShortcutEvent = (e: Event) => {
      const detail = (e as CustomEvent<string>).detail;
      if (window.__workledgerPendingShortcut) {
        delete window.__workledgerPendingShortcut;
      }
      executeShortcutAction(detail);
    };

    window.addEventListener('workledger-shortcut', onShortcutEvent);
    return () => window.removeEventListener('workledger-shortcut', onShortcutEvent);
  }, [executeShortcutAction]);

  const todayKey = toLocalDateKey(now);
  const activeSession = useMemo(() => getActiveSession(sessions), [sessions]);
  const todaySummary = useMemo(
    () => getDaySummary(sessions, todayKey),
    [sessions, todayKey]
  );

  const handleStartWork = (note?: string) => {
    const result = startWorkSession(sessions, new Date(), note);
    if (result.error) {
      flashStatus(t(result.error));
      return;
    }
    commitSessions(result.sessions);
    flashStatus(t('Entrance time saved.'));
  };

  const handleEndWork = () => {
    const result = endWorkSession(sessions, new Date());
    if (result.error) {
      flashStatus(t(result.error));
      return;
    }
    commitSessions(result.sessions);
    flashStatus(t('Exit time saved and shift completed.'));
  };

  const handleOpenAddModal = (dateKey?: string) => {
    setSessionModal({
      isOpen: true,
      mode: 'add',
      initialDateKey: dateKey || todayKey,
      session: null,
    });
  };

  const handleOpenEditModal = (session: WorkSession) => {
    setSessionModal({
      isOpen: true,
      mode: 'edit',
      session,
    });
  };

  const handleOpenCompleteModal = (session: WorkSession) => {
    setSessionModal({
      isOpen: true,
      mode: 'complete',
      session,
    });
  };

  const handleSaveModalSession = (payload: {
    id?: string;
    startTime: string;
    endTime: string | null;
    note?: string;
  }) => {
    if (sessionModal.mode === 'add') {
      if (!payload.endTime) {
        return { error: t('End time is required for manual sessions.') };
      }
      const res = addManualSession(sessions, {
        startTime: payload.startTime,
        endTime: payload.endTime,
        note: payload.note,
      });
      if (res.error) return { error: t(res.error) };
      commitSessions(res.sessions);
      flashStatus(t('Manual session added.'));
      return;
    }

    if (payload.id) {
      const res = updateSession(sessions, payload.id, {
        startTime: payload.startTime,
        endTime: payload.endTime,
        note: payload.note,
      });
      if (res.error) return { error: t(res.error) };
      commitSessions(res.sessions);
      flashStatus(
        sessionModal.mode === 'complete'
          ? t('Forgotten exit saved.')
          : t('Session updated.')
      );
    }
  };

  const handleDeleteSession = (id: string) => {
    const next = deleteSession(sessions, id);
    commitSessions(next);
    flashStatus(t('Session deleted.'));
  };

  const handleRestoreSessions = (merged: WorkSession[]) => {
    commitSessions(merged);
  };

  const allNavItems: Array<{
    key: TabKey;
    label: string;
    mobileLabel: string;
    icon: typeof Clock;
  }> = [
    { key: 'today', label: 'Today', mobileLabel: 'Today', icon: Clock },
    { key: 'calendar', label: 'Calendar', mobileLabel: 'Calendar', icon: Calendar },
    { key: 'stats', label: 'Statistics', mobileLabel: 'Stats', icon: BarChart3 },
    { key: 'history', label: 'History', mobileLabel: 'History', icon: History },
    { key: 'settings', label: 'Settings', mobileLabel: 'Settings', icon: Settings },
  ];
  const navItems = allNavItems.filter((item) => {
    if (item.key === 'calendar') return features.calendarTab;
    if (item.key === 'history') return features.historyTab;
    return true;
  });

  // Never leave the user stranded on a tab they just hid.
  const visibleTabKeys = navItems.map((item) => item.key).join(',');
  useEffect(() => {
    if (!visibleTabKeys.split(',').includes(activeTab)) setActiveTab('today');
  }, [visibleTabKeys, activeTab]);

  return (
    <>
      <div className="min-h-screen bg-[#0B0E14] text-slate-100 pb-24 md:pb-12 print:hidden">
        {/* Top Bar */}
        <header className="border-b border-white/[0.08] bg-[#0B0E14]">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 md:h-16 flex items-center justify-between gap-8">
            {/* Zone 1: Brand Title */}
            <button
              type="button"
              onClick={() => setActiveTab('today')}
              className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
            >
              {t('WorkLedger')}
            </button>

            {/* Zone 2: Desktop Navigation Links */}
            <nav
              aria-label={t('Primary Navigation')}
              className="hidden md:flex items-center gap-6 mx-auto"
            >
              {navItems.map((item) => {
                const active = activeTab === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setActiveTab(item.key)}
                    className={`min-h-[44px] px-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                      active
                        ? 'text-white border-emerald-400'
                        : 'text-slate-400 border-transparent hover:text-slate-200'
                    }`}
                  >
                    {t(item.label)}
                  </button>
                );
              })}
            </nav>
          </div>
        </header>

        {/* Main Content */}
        <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-5 sm:pt-7">
          {activeTab === 'today' && (
            <DashboardView
              now={now}
              calendarSystem={calendarSystem}
              onChangeCalendarSystem={handleChangeCalendarSystem}
              todaySummary={todaySummary}
              activeSession={activeSession}
              pausedFrom={pausedFrom}
              dailyTargetHours={dailyTargetHours}
              showBreakButton={features.breakButton}
              onStartWork={handleStartWork}
              onEndWork={handleEndWork}
              onPauseWork={handlePauseWork}
              onResumeWork={handleResumeWork}
              onFinishBreak={handleFinishBreak}
              onAddManual={() => handleOpenAddModal(todayKey)}
              onCompleteUnclosedSession={handleOpenCompleteModal}
              onEditSession={handleOpenEditModal}
              onDeleteSession={handleDeleteSession}
              statusMessage={statusMessage}
            />
          )}

          {activeTab === 'calendar' && (
            <CalendarView
              sessions={sessions}
              now={now}
              calendarSystem={calendarSystem}
              monthlyTargetHours={monthlyTargetHours}
              onChangeCalendarSystem={handleChangeCalendarSystem}
              onAddSessionForDate={(dateKey) => handleOpenAddModal(dateKey)}
              onEditSession={handleOpenEditModal}
              onDeleteSession={handleDeleteSession}
            />
          )}

          {activeTab === 'stats' && (
            <StatisticsView
              sessions={sessions}
              now={now}
              calendarSystem={calendarSystem}
              monthlyTargetHours={monthlyTargetHours}
              dailyTargetHours={dailyTargetHours}
              weeklyTargetHours={weeklyTargetHours}
              showWeekly={features.weeklyStats}
              showIncome={features.earnings}
              currency={currency}
              usdToToman={usdToToman}
              incomes={incomes}
              sideIncome={sideIncome}
              onChangeCurrency={handleChangeCurrency}
              onChangeIncome={handleChangeIncome}
              onAddSideIncome={handleAddSideIncome}
              onDeleteSideIncome={handleDeleteSideIncome}
              onOpenMonthlyReport={(year, monthIndex) =>
                setReportModal({ isOpen: true, year, monthIndex })
              }
            />
          )}

          {activeTab === 'history' && (
            <HistoryView
              sessions={sessions}
              now={now}
              calendarSystem={calendarSystem}
              onAddSessionForDate={(dateKey) => handleOpenAddModal(dateKey)}
              onEditSession={handleOpenEditModal}
              onDeleteSession={handleDeleteSession}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              calendarSystem={calendarSystem}
              monthlyTargetHours={monthlyTargetHours}
              dailyTargetHours={dailyTargetHours}
              weeklyTargetHours={weeklyTargetHours}
              currency={currency}
              usdToToman={usdToToman}
              lang={lang}
              features={features}
              onChangeCalendarSystem={handleChangeCalendarSystem}
              onChangeMonthlyTargetHours={handleChangeMonthlyTargetHours}
              onChangeDailyTargetHours={handleChangeDailyTargetHours}
              onChangeWeeklyTargetHours={handleChangeWeeklyTargetHours}
              onChangeCurrency={handleChangeCurrency}
              onChangeUsdToToman={handleChangeUsdToToman}
              onChangeLang={handleChangeLang}
              onChangeFeature={handleChangeFeature}
              onOpenBackup={() => setIsBackupOpen(true)}
            />
          )}
        </main>

        {/* Mobile Bottom Tab Bar (Thumb Zone) */}
        <nav
          aria-label={t('Mobile Navigation')}
          className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 pb-safe bg-[#0B0E14]/95 backdrop-blur-md border-t border-white/[0.08] grid grid-cols-4 items-center"
          style={{ gridTemplateColumns: `repeat(${navItems.length}, minmax(0, 1fr))` }}
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveTab(item.key)}
                className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 transition-colors ${
                  active ? 'text-emerald-400' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="w-5 h-5" strokeWidth={active ? 2.4 : 1.9} />
                <span className="text-[11px] font-medium tracking-tight">
                  {t(item.mobileLabel)}
                </span>
              </button>
            );
          })}
        </nav>

        {/* Modals & Offline Indicator */}
        <SessionModal
          isOpen={sessionModal.isOpen}
          mode={sessionModal.mode}
          calendarSystem={calendarSystem}
          initialDateKey={sessionModal.initialDateKey}
          session={sessionModal.session}
          onClose={() => setSessionModal((prev) => ({ ...prev, isOpen: false }))}
          onSave={handleSaveModalSession}
        />

        <BackupExportModal
          isOpen={isBackupOpen}
          sessions={sessions}
          calendarSystem={calendarSystem}
          onOpenMonthlyReport={() => setReportModal({ isOpen: true })}
          onClose={() => setIsBackupOpen(false)}
          onRestoreSessions={handleRestoreSessions}
        />

        <OfflineIndicator />
      </div>

      <MonthlyReportModal
        isOpen={reportModal.isOpen}
        sessions={sessions}
        now={now}
        calendarSystem={calendarSystem}
        monthlyTargetHours={monthlyTargetHours}
        showIncome={features.earnings}
        incomes={incomes}
        usdToToman={usdToToman}
        sideIncome={sideIncome}
        printOptions={printOptions}
        currency={currency}
        initialYear={reportModal.year}
        initialMonthIndex={reportModal.monthIndex}
        onChangePrintOptions={handleChangePrintOptions}
        onClose={() => setReportModal({ isOpen: false })}
      />
    </>
  );
}
