import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Printer,
  Smartphone,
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
import { useT } from '../lib/i18n';

interface BackupExportModalProps {
  isOpen: boolean;
  sessions: WorkSession[];
  calendarSystem: CalendarSystem;
  onOpenMonthlyReport: () => void;
  onClose: () => void;
  onRestoreSessions: (mergedSessions: WorkSession[]) => void;
}

/**
 * Backup, restore and export only — preferences (calendar, goals, earnings,
 * feature switches) live on the Settings tab.
 */
export const BackupExportModal: React.FC<BackupExportModalProps> = ({
  isOpen,
  sessions,
  calendarSystem,
  onOpenMonthlyReport,
  onClose,
  onRestoreSessions,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const t = useT();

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
            ? t('Saved {filename} to your Documents folder.', { filename })
            : t('Exported {count} {unit} to CSV ({note}).', {
                count: sessions.length,
                unit: t(sessions.length === 1 ? 'session' : 'sessions'),
                note:
                  calendarSystem === 'jalali'
                    ? t('with Jalali + Gregorian dates')
                    : t('Excel-ready'),
              }),
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: t('Could not save the file: {message}', {
          message: err instanceof Error ? err.message : t('unknown error'),
        }),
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
            ? t('Saved {filename} to your Documents folder.', { filename })
            : t('Downloaded JSON backup with {count} {unit}.', {
                count: sessions.length,
                unit: t(sessions.length === 1 ? 'session' : 'sessions'),
              }),
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: t('Could not save the file: {message}', {
          message: err instanceof Error ? err.message : t('unknown error'),
        }),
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

      const parts = [t('Added {count} new', { count: result.addedCount })];
      if (result.skippedDuplicates > 0) {
        parts.push(
          t('skipped {count} duplicates', { count: result.skippedDuplicates })
        );
      }
      if (result.invalidCount > 0) {
        parts.push(t('ignored {count} invalid', { count: result.invalidCount }));
      }

      setFeedback({
        type: 'success',
        message: t('Restore complete: {parts}.', { parts: parts.join(t(', ')) }),
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message:
          err instanceof Error
            ? t(err.message)
            : t(
                'Could not read backup file. Please select a valid WorkLedger JSON backup.'
              ),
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
              {t('Backup & Export')}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {t('All records are stored locally on your device.')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('Close backup modal')}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-white/5 transition"
          >
            <X className="w-5 h-5" />
          </button>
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
                <p className="text-sm font-semibold text-white">
                  {t('Monthly Report (Print / PDF)')}
                </p>
                <p className="text-xs text-slate-400 truncate">
                  {t('Clean 1-page printable timesheet for your selected calendar')}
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
                <p className="text-sm font-semibold text-white">
                  {t('Export CSV (Excel)')}
                </p>
                <p className="text-xs text-slate-400 truncate">
                  {t('Download spreadsheet of all {count} work sessions', {
                    count: sessions.length,
                  })}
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
                <p className="text-sm font-semibold text-white">
                  {t('Download JSON Backup')}
                </p>
                <p className="text-xs text-slate-400 truncate">
                  {t('Save full local database for safekeeping or phone transfer')}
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
                <p className="text-sm font-semibold text-white">
                  {t('Restore from JSON Backup')}
                </p>
                <p className="text-xs text-slate-400 truncate">
                  {t('Merges sessions safely and prevents duplicate records')}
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
              <p className="text-sm font-semibold text-white">
                {t('Install on Android')}
              </p>
              <p className="mt-1 text-xs text-slate-400 leading-relaxed">
                {t(
                  'Open this app in Chrome on Android and tap Install App (or browser menu → Add to Home screen) to run completely offline. You can also build a native APK using the included GitHub Actions workflow.'
                )}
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
