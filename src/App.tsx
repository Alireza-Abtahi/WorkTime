import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Calendar,
  Clock,
  Database,
  History,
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
  loadCalendarSystem,
  loadCurrency,
  loadHourlyRate,
  loadMonthlyTargetHours,
  loadSessionsFromIDB,
  loadSessionsSync,
  requestPersistentStorage,
  saveCalendarSystem,
  saveCurrency,
  saveHourlyRate,
  saveMonthlyTargetHours,
  saveSessionsSync,
  saveSessionsToIDB,
} from './lib/storage';
import { DashboardView } from './components/DashboardView';
import { CalendarView } from './components/CalendarView';
import { StatisticsView } from './components/StatisticsView';
import { HistoryView } from './components/HistoryView';
import { SessionModal } from './components/SessionModal';
import { BackupExportModal } from './components/BackupExportModal';
import { MonthlyReportModal } from './components/MonthlyReportModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { buildWidgetPayload, syncWidgets } from './lib/widgetSync';

type TabKey = 'today' | 'calendar' | 'stats' | 'history';

declare global {
  interface Window {
    __workledgerPendingShortcut?: string;
  }
}

export default function App() {
  const [sessions, setSessions] = useState<WorkSession[]>(() => loadSessionsSync());
  const sessionsRef = useRef<WorkSession[]>(sessions);
  sessionsRef.current = sessions;

  const [calendarSystem, setCalendarSystem] = useState<CalendarSystem>(() =>
    loadCalendarSystem()
  );
  const [monthlyTargetHours, setMonthlyTargetHours] = useState<number>(() =>
    loadMonthlyTargetHours()
  );
  const [hourlyRate, setHourlyRate] = useState<number>(() => loadHourlyRate());
  const [currency, setCurrency] = useState<string>(() => loadCurrency());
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

  // Update displayed 24h clock without running a per-second stopwatch
  useEffect(() => {
    const interval = window.setInterval(() => {
      setNow(new Date());
    }, 15000);
    return () => window.clearInterval(interval);
  }, []);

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

  // Keep home screen widgets in sync: instantly on data changes (clock
  // in/out), and at most once a minute for the live clock tick.
  const widgetSyncRef = useRef({ sig: '', at: 0 });
  useEffect(() => {
    const payload = buildWidgetPayload(sessions, now);
    const sig = `${payload.todayCompletedMs}|${payload.weekCompletedMs}|${payload.activeStartMs}`;
    const state = widgetSyncRef.current;
    const changed = sig !== state.sig;
    const stale = Date.now() - state.at >= 60_000;
    if (!changed && !stale) return;
    state.sig = sig;
    state.at = Date.now();
    syncWidgets(payload);
  }, [sessions, now]);

  const handleChangeCalendarSystem = useCallback((next: CalendarSystem) => {
    setCalendarSystem(next);
    saveCalendarSystem(next);
  }, []);

  const handleChangeMonthlyTargetHours = useCallback((hours: number) => {
    setMonthlyTargetHours(hours);
    saveMonthlyTargetHours(hours);
  }, []);

  const handleChangeHourlyRate = useCallback((rate: number) => {
    setHourlyRate(rate);
    saveHourlyRate(rate);
  }, []);

  const handleChangeCurrency = useCallback((cur: string) => {
    setCurrency(cur);
    saveCurrency(cur);
  }, []);

  const flashStatus = useCallback((msg: string) => {
    setStatusMessage(msg);
  }, []);

  useEffect(() => {
    if (!statusMessage) return;
    const t = window.setTimeout(() => setStatusMessage(null), 4000);
    return () => window.clearTimeout(t);
  }, [statusMessage]);

  const executeShortcutAction = useCallback(
    (action: string | null | undefined) => {
      if (action !== 'start' && action !== 'end') return;
      const current = sessionsRef.current;

      if (action === 'start') {
        const res = startWorkSession(current, new Date());
        if (res.error) {
          flashStatus(res.error);
          return;
        }
        commitSessions(res.sessions);
        setActiveTab('today');
        flashStatus('Entrance time saved via shortcut.');
      } else {
        const res = endWorkSession(current, new Date());
        if (res.error) {
          flashStatus(res.error);
          return;
        }
        commitSessions(res.sessions);
        setActiveTab('today');
        flashStatus('Exit time saved via shortcut.');
      }
    },
    [commitSessions, flashStatus]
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
      flashStatus(result.error);
      return;
    }
    commitSessions(result.sessions);
    flashStatus('Entrance time saved.');
  };

  const handleEndWork = () => {
    const result = endWorkSession(sessions, new Date());
    if (result.error) {
      flashStatus(result.error);
      return;
    }
    commitSessions(result.sessions);
    flashStatus('Exit time saved and shift completed.');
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
        return { error: 'End time is required for manual sessions.' };
      }
      const res = addManualSession(sessions, {
        startTime: payload.startTime,
        endTime: payload.endTime,
        note: payload.note,
      });
      if (res.error) return { error: res.error };
      commitSessions(res.sessions);
      flashStatus('Manual session added.');
      return;
    }

    if (payload.id) {
      const res = updateSession(sessions, payload.id, {
        startTime: payload.startTime,
        endTime: payload.endTime,
        note: payload.note,
      });
      if (res.error) return { error: res.error };
      commitSessions(res.sessions);
      flashStatus(
        sessionModal.mode === 'complete' ? 'Forgotten exit saved.' : 'Session updated.'
      );
    }
  };

  const handleDeleteSession = (id: string) => {
    const next = deleteSession(sessions, id);
    commitSessions(next);
    flashStatus('Session deleted.');
  };

  const handleRestoreSessions = (merged: WorkSession[]) => {
    commitSessions(merged);
  };

  const navItems: Array<{
    key: TabKey;
    label: string;
    mobileLabel: string;
    icon: typeof Clock;
  }> = [
    { key: 'today', label: 'Today', mobileLabel: 'Today', icon: Clock },
    { key: 'calendar', label: 'Calendar', mobileLabel: 'Calendar', icon: Calendar },
    { key: 'stats', label: 'Statistics', mobileLabel: 'Stats', icon: BarChart3 },
    { key: 'history', label: 'History', mobileLabel: 'History', icon: History },
  ];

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
              WorkLedger
            </button>

            {/* Zone 2: Desktop Navigation Links */}
            <nav
              aria-label="Primary Navigation"
              className="hidden md:flex items-center gap-6"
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
                    {item.label}
                  </button>
                );
              })}
            </nav>

            {/* Zone 3: Single Primary Action */}
            <div className="shrink-0">
              <button
                type="button"
                onClick={() => setIsBackupOpen(true)}
                className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-white/10 bg-[#131822] px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-200 hover:bg-[#1A2130] transition whitespace-nowrap shrink-0"
              >
                <Database className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Backup &amp; Export</span>
              </button>
            </div>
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
              onStartWork={handleStartWork}
              onEndWork={handleEndWork}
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
        </main>

        {/* Mobile Bottom Tab Bar (Thumb Zone) */}
        <nav
          aria-label="Mobile Navigation"
          className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 pb-safe bg-[#0B0E14]/95 backdrop-blur-md border-t border-white/[0.08] grid grid-cols-4 items-center"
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
                  {item.mobileLabel}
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
          monthlyTargetHours={monthlyTargetHours}
          hourlyRate={hourlyRate}
          currency={currency}
          onChangeCalendarSystem={handleChangeCalendarSystem}
          onChangeMonthlyTargetHours={handleChangeMonthlyTargetHours}
          onChangeHourlyRate={handleChangeHourlyRate}
          onChangeCurrency={handleChangeCurrency}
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
        hourlyRate={hourlyRate}
        currency={currency}
        initialYear={reportModal.year}
        initialMonthIndex={reportModal.monthIndex}
        onClose={() => setReportModal({ isOpen: false })}
      />
    </>
  );
}
