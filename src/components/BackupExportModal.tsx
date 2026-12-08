import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Download,
  DollarSign,
  FileSpreadsheet,
  Printer,
  Smartphone,
  Target,
  Upload,
  X,
} from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import type { CalendarSystem, WorkSession } from '../types/work';
import {
  createBackupPayload,
  exportSessionsToCSV,
  restoreFromBackup,
  toLocalDateKey,
} from '../lib/timeTracker';
import { PWAInstallButton } from './PWAInstallButton';

interface BackupExportModalProps {
  isOpen: boolean;
  sessions: WorkSession[];
  calendarSystem: CalendarSystem;
  monthlyTargetHours: number;
  hourlyRate: number;
  currency: string;
  onChangeCalendarSystem: (system: CalendarSystem) => void;
  onChangeMonthlyTargetHours: (hours: number) => void;
  onChangeHourlyRate: (rate: number) => void;
  onChangeCurrency: (currency: string) => void;
  onOpenMonthlyReport: () => void;
  onClose: () => void;
  onRestoreSessions: (mergedSessions: WorkSession[]) => void;
}

export const BackupExportModal: React.FC<BackupExportModalProps> = ({
  isOpen,
  sessions,
  calendarSystem,
  monthlyTargetHours,
  hourlyRate,
  currency,
  onChangeCalendarSystem,
  onChangeMonthlyTargetHours,
  onChangeHourlyRate,
  onChangeCurrency,
  onOpenMonthlyReport,
  onClose,
  onRestoreSessions,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  if (!isOpen) return null;

  const dateStamp = toLocalDateKey(new Date());

  const triggerDownload = async (
    content: string,
    filename: string,
    mimeType: string
  ): Promise<'native' | 'browser'> => {
    // Inside the Android APK the WebView has no download manager, so the old
    // <a download> click silently did nothing. Write the file straight to the
    // device's public Documents folder instead (accessible on Android 10+).
    if (Capacitor.isNativePlatform()) {
      await Filesystem.writeFile({
        path: filename,
        data: content,
        directory: Directory.Documents,
        encoding: Encoding.UTF8,
      });
      return 'native';
    }

    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    return 'browser';
  };

  const handleExportCSV = async () => {
    const csv = exportSessionsToCSV(sessions, calendarSystem);
    const filename = `workledger-history-${dateStamp}.csv`;
    try {
      const mode = await triggerDownload(csv, filename, 'text/csv;charset=utf-8;');
      setFeedback({
        type: 'success',
        message:
          mode === 'native'
            ? `Saved ${filename} to your Documents folder.`
            : `Exported ${sessions.length} ${sessions.length === 1 ? 'session' : 'sessions'} to CSV (${
                calendarSystem === 'jalali' ? 'with Jalali + Gregorian dates' : 'Excel-ready'
              }).`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: `Could not save the file: ${err instanceof Error ? err.message : 'unknown error'}`,
      });
    }
  };

  const handleBackupJSON = async () => {
    const payload = createBackupPayload(sessions);
    const filename = `workledger-backup-${dateStamp}.json`;
    try {
      const mode = await triggerDownload(JSON.stringify(payload, null, 2), filename, 'application/json');
      setFeedback({
        type: 'success',
        message:
          mode === 'native'
            ? `Saved ${filename} to your Documents folder.`
            : `Downloaded JSON backup with ${sessions.length} ${sessions.length === 1 ? 'session' : 'sessions'}.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: `Could not save the file: ${err instanceof Error ? err.message : 'unknown error'}`,
      });
    }
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const result = restoreFromBackup(sessions, parsed);
      onRestoreSessions(result.mergedSessions);

      const parts = [`Added ${result.addedCount} new`];
      if (result.skippedDuplicates > 0) {
        parts.push(`skipped ${result.skippedDuplicates} duplicates`);
      }
      if (result.invalidCount > 0) {
        parts.push(`ignored ${result.invalidCount} invalid`);
      }

      setFeedback({
        type: 'success',
        message: `Restore complete: ${parts.join(', ')}.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Could not read backup file. Please select a valid WorkLedger JSON backup.',
      });
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="backup-modal-title"
    >
      <div className="w-full md:max-w-lg rounded-t-3xl md:rounded-2xl bg-[#131822] border-t md:border border-white/10 p-5 md:p-6 max-h-[90vh] overflow-y-auto">
        <div className="w-10 h-1 rounded-full bg-white/15 mx-auto mb-4 md:hidden" />

        <div className="flex items-center justify-between gap-4 mb-5">
          <div>
            <h2 id="backup-modal-title" className="text-lg font-semibold text-white">
              Settings, Backup &amp; Export
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              All records are stored locally on your device.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close backup modal"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-white/5 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Calendar System Preference */}
        <div className="mb-4 rounded-xl border border-white/10 bg-[#0B0E14] p-4">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2.5">
              <Calendar className="w-4 h-4 text-emerald-400 shrink-0" />
              <div>
                <p className="text-sm font-semibold text-white">Calendar System</p>
                <p className="text-xs text-slate-400">
                  Organizes dates, months, stats, and exports
                </p>
              </div>
            </div>

            <div
              role="group"
              aria-label="Choose calendar system"
              className="flex items-center gap-1 p-1 rounded-xl bg-[#131822] border border-white/10"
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
          </div>
        </div>

        {/* Monthly Target Hours Setting */}
        <div className="mb-4 rounded-xl border border-white/10 bg-[#0B0E14] p-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <Target className="w-4 h-4 text-emerald-400 shrink-0" />
              <div className="min-w-0">
                <label
                  htmlFor="monthly-target-hours"
                  className="text-sm font-semibold text-white block"
                >
                  Monthly Target Hours
                </label>
                <p className="text-xs text-slate-400">
                  Set 0 to hide target progress
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <input
                id="monthly-target-hours"
                type="number"
                min={0}
                max={744}
                step={1}
                value={monthlyTargetHours}
                onChange={(e) => {
                  const val = Math.max(0, Math.min(744, Number(e.target.value) || 0));
                  onChangeMonthlyTargetHours(val);
                }}
                className="w-20 min-h-[40px] rounded-xl border border-white/10 bg-[#131822] px-3 py-1.5 text-sm font-mono text-white text-right tabular-nums focus:border-emerald-500 focus:outline-none"
              />
              <span className="text-xs text-slate-400">hrs</span>
            </div>
          </div>
        </div>

        {/* Hourly Rate / Earnings Setting */}
        <div className="mb-4 rounded-xl border border-white/10 bg-[#0B0E14] p-4">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2.5 min-w-0">
              <DollarSign className="w-4 h-4 text-emerald-400 shrink-0" />
              <div className="min-w-0">
                <label
                  htmlFor="hourly-rate"
                  className="text-sm font-semibold text-white block"
                >
                  Hourly Rate
                </label>
                <p className="text-xs text-slate-400">
                  Shows earnings in the monthly report · set 0 to hide
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <input
                id="currency"
                type="text"
                aria-label="Currency symbol"
                value={currency}
                maxLength={3}
                onChange={(e) => onChangeCurrency(e.target.value)}
                className="w-14 min-h-[40px] rounded-xl border border-white/10 bg-[#131822] px-2 py-1.5 text-sm font-mono text-white text-center focus:border-emerald-500 focus:outline-none"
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
                className="w-24 min-h-[40px] rounded-xl border border-white/10 bg-[#131822] px-3 py-1.5 text-sm font-mono text-white text-right tabular-nums focus:border-emerald-500 focus:outline-none"
              />
              <span className="text-xs text-slate-400">/hr</span>
            </div>
          </div>
        </div>

        {feedback && (
          <div
            role="status"
            className={`mb-4 flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-sm ${
              feedback.type === 'success'
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                : 'border-rose-500/30 bg-rose-500/10 text-rose-200'
            }`}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            )}
            <span>{feedback.message}</span>
          </div>
        )}

        <div className="space-y-3">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenMonthlyReport();
            }}
            className="w-full min-h-[56px] flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0B0E14] px-4 py-3 text-left hover:bg-white/[0.04] transition"
          >
            <div className="flex items-center gap-3 min-w-0">
              <Printer className="w-5 h-5 text-emerald-400 shrink-0" />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-white">Monthly Report (Print / PDF)</p>
                <p className="text-xs text-slate-400 truncate">
                  Clean 1-page printable timesheet for your selected calendar
                </p>
              </div>
            </div>
            <Printer className="w-4 h-4 text-slate-400 shrink-0" />
          </button>

          <button
            type="button"
            onClick={handleExportCSV}
            className="w-full min-h-[56px] flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0B0E14] px-4 py-3 text-left hover:bg-white/[0.04] transition"
          >
            <div className="flex items-center gap-3 min-w-0">
              <FileSpreadsheet className="w-5 h-5 text-emerald-400 shrink-0" />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-white">Export CSV (Excel)</p>
                <p className="text-xs text-slate-400 truncate">
                  Download spreadsheet of all {sessions.length} work sessions
                </p>
              </div>
            </div>
            <Download className="w-4 h-4 text-slate-400 shrink-0" />
          </button>

          <button
            type="button"
            onClick={handleBackupJSON}
            className="w-full min-h-[56px] flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0B0E14] px-4 py-3 text-left hover:bg-white/[0.04] transition"
          >
            <div className="flex items-center gap-3 min-w-0">
              <Download className="w-5 h-5 text-sky-400 shrink-0" />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-white">Download JSON Backup</p>
                <p className="text-xs text-slate-400 truncate">
                  Save full local database for safekeeping or phone transfer
                </p>
              </div>
            </div>
            <Download className="w-4 h-4 text-slate-400 shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-full min-h-[56px] flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0B0E14] px-4 py-3 text-left hover:bg-white/[0.04] transition"
          >
            <div className="flex items-center gap-3 min-w-0">
              <Upload className="w-5 h-5 text-amber-400 shrink-0" />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-white">Restore from JSON Backup</p>
                <p className="text-xs text-slate-400 truncate">
                  Merges sessions safely and prevents duplicate records
                </p>
              </div>
            </div>
            <Upload className="w-4 h-4 text-slate-400 shrink-0" />
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleFileSelected}
            className="hidden"
          />
        </div>

        {/* Install on Android / PWA Section */}
        <div className="mt-5 rounded-xl border border-white/10 bg-[#0B0E14] p-4">
          <div className="flex items-start gap-3">
            <Smartphone className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-white">Install on Android</p>
              <p className="mt-1 text-xs text-slate-400 leading-relaxed">
                Open this app in Chrome on Android and tap Install App (or browser menu → Add to Home screen) to run completely offline. You can also build a native APK using the included GitHub Actions workflow.
              </p>
              <div className="mt-3">
                <PWAInstallButton />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
