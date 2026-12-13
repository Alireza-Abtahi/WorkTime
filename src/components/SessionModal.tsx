import React, { useEffect, useState } from 'react';
import { AlertCircle, X } from 'lucide-react';
import type { CalendarSystem, WorkSession } from '../types/work';
import {
  parseLocalDateAndTime,
  toLocalDateKey,
  toLocalTimeInputValue,
  validateSessionTimes,
} from '../lib/timeTracker';
import { JalaliDatePicker } from './JalaliDatePicker';
import { useT } from '../lib/i18n';

interface SessionModalProps {
  isOpen: boolean;
  mode: 'add' | 'edit' | 'complete';
  calendarSystem: CalendarSystem;
  initialDateKey?: string;
  session?: WorkSession | null;
  onClose: () => void;
  onSave: (payload: {
    id?: string;
    startTime: string;
    endTime: string | null;
    note?: string;
  }) => { error?: string } | void;
}

export const SessionModal: React.FC<SessionModalProps> = ({
  isOpen,
  mode,
  calendarSystem,
  initialDateKey,
  session,
  onClose,
  onSave,
}) => {
  const [startDate, setStartDate] = useState('');
  const [startTime, setStartTime] = useState('09:00');
  const [endDate, setEndDate] = useState('');
  const [endTime, setEndTime] = useState('17:00');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  const t = useT();

  const isEditingActive = mode === 'edit' && session?.endTime === null;

  useEffect(() => {
    if (!isOpen) return;
    setError(null);

    if ((mode === 'edit' || mode === 'complete') && session) {
      const sDate = new Date(session.startTime);
      const startKey = toLocalDateKey(sDate);
      setStartDate(startKey);
      setStartTime(toLocalTimeInputValue(sDate));

      if (session.endTime) {
        const eDate = new Date(session.endTime);
        setEndDate(toLocalDateKey(eDate));
        setEndTime(toLocalTimeInputValue(eDate));
      } else if (mode === 'complete') {
        setEndDate(startKey);
        const suggestedHour = Math.min(23, Math.max(17, sDate.getHours() + 8));
        setEndTime(`${String(suggestedHour).padStart(2, '0')}:00`);
      } else {
        const now = new Date();
        setEndDate(toLocalDateKey(now));
        setEndTime(toLocalTimeInputValue(now));
      }
      setNote(session.note ?? '');
    } else {
      const baseDate = initialDateKey || toLocalDateKey(new Date());
      setStartDate(baseDate);
      setStartTime('09:00');
      setEndDate(baseDate);
      setEndTime('17:00');
      setNote('');
    }
  }, [isOpen, mode, initialDateKey, session]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsedStart = parseLocalDateAndTime(startDate, startTime);
    if (!parsedStart) {
      setError(t('Please enter a valid start date and 24-hour time.'));
      return;
    }

    let parsedEndIso: string | null = null;
    if (!isEditingActive) {
      const parsedEnd = parseLocalDateAndTime(endDate, endTime);
      if (!parsedEnd) {
        setError(t('Please enter a valid end date and 24-hour time.'));
        return;
      }
      parsedEndIso = parsedEnd.toISOString();
    }

    const validationError = validateSessionTimes(
      parsedStart.toISOString(),
      parsedEndIso,
      !isEditingActive
    );
    if (validationError) {
      setError(t(validationError));
      return;
    }

    const result = onSave({
      id: session?.id,
      startTime: parsedStart.toISOString(),
      endTime: parsedEndIso,
      note: note.trim() || undefined,
    });

    if (result && result.error) {
      setError(t(result.error));
      return;
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="session-modal-title"
    >
      <div className="w-full md:max-w-lg rounded-t-3xl md:rounded-2xl bg-[#131822] border-t md:border border-white/10 p-5 md:p-6 max-h-[90vh] overflow-y-auto">
        <div className="w-10 h-1 rounded-full bg-white/15 mx-auto mb-4 md:hidden" />

        <div className="flex items-center justify-between gap-4 mb-5">
          <div>
            <h2 id="session-modal-title" className="text-lg font-semibold text-white">
              {mode === 'add'
                ? t('Add Work Session')
                : mode === 'complete'
                ? t('Set Forgotten Exit Time')
                : isEditingActive
                ? t('Edit Saved Entrance')
                : t('Edit Work Session')}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {t(
                calendarSystem === 'jalali'
                  ? 'Solar Hijri (Jalali) dates'
                  : 'Gregorian dates'
              )}{' '}
              · {t('24-hour time')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('Close modal')}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-white/5 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-3 text-sm text-rose-200"
            >
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3">
            <div>
              <label
                htmlFor={calendarSystem === 'gregorian' ? 'session-start-date' : undefined}
                className="block text-xs font-medium text-slate-400 mb-1.5"
              >
                {t(
                  calendarSystem === 'jalali'
                    ? 'Start Date (Jalali)'
                    : 'Start Date'
                )}
              </label>
              {calendarSystem === 'jalali' ? (
                <JalaliDatePicker
                  value={startDate}
                  onChange={(val) => {
                    setStartDate(val);
                    if (mode === 'add' && !endDate) setEndDate(val);
                  }}
                  ariaLabelPrefix={t('Start')}
                />
              ) : (
                <input
                  id="session-start-date"
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => {
                    const val = e.target.value;
                    setStartDate(val);
                    if (mode === 'add' && !endDate) setEndDate(val);
                  }}
                  className="w-full min-h-[44px] rounded-xl border border-white/10 bg-[#0B0E14] px-3.5 py-2.5 text-sm text-white font-mono tabular-nums focus:border-emerald-500 focus:outline-none"
                />
              )}
            </div>

            <div>
              <label
                htmlFor="session-start-time"
                className="block text-xs font-medium text-slate-400 mb-1.5"
              >
                {t('Entrance Time (24h)')}
              </label>
              <input
                id="session-start-time"
                type="time"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-white/10 bg-[#0B0E14] px-3.5 py-2.5 text-sm text-white font-mono tabular-nums focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          {!isEditingActive ? (
            <div className="grid grid-cols-1 gap-3">
              <div>
                <label
                  htmlFor={calendarSystem === 'gregorian' ? 'session-end-date' : undefined}
                  className="block text-xs font-medium text-slate-400 mb-1.5"
                >
                  {t(
                    calendarSystem === 'jalali'
                      ? 'End Date (Jalali)'
                      : 'End Date'
                  )}
                </label>
                {calendarSystem === 'jalali' ? (
                  <JalaliDatePicker
                    value={endDate}
                    onChange={setEndDate}
                    ariaLabelPrefix={t('End')}
                  />
                ) : (
                  <input
                    id="session-end-date"
                    type="date"
                    required
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-white/10 bg-[#0B0E14] px-3.5 py-2.5 text-sm text-white font-mono tabular-nums focus:border-emerald-500 focus:outline-none"
                  />
                )}
              </div>

              <div>
                <label
                  htmlFor="session-end-time"
                  className="block text-xs font-medium text-slate-400 mb-1.5"
                >
                  {t('Exit Time (24h)')}
                </label>
                <input
                  id="session-end-time"
                  type="time"
                  required
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-white/10 bg-[#0B0E14] px-3.5 py-2.5 text-sm text-white font-mono tabular-nums focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-400 rounded-xl border border-white/10 bg-[#0B0E14] px-3.5 py-2.5">
              {t(
                'This entrance is waiting for your exit time. Press END WORK when you leave to complete it.'
              )}
            </p>
          )}

          <div>
            <label
              htmlFor="session-note"
              className="block text-xs font-medium text-slate-400 mb-1.5"
            >
              {t('Note (optional)')}
            </label>
            <input
              id="session-note"
              type="text"
              maxLength={80}
              placeholder={t('e.g. Morning shift, evening shift')}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-white/10 bg-[#0B0E14] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 min-h-[48px] rounded-xl border border-white/10 bg-transparent px-4 py-2.5 text-sm font-medium text-slate-300 hover:bg-white/5 transition"
            >
              {t('Cancel')}
            </button>
            <button
              type="submit"
              className="flex-1 min-h-[48px] rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-emerald-400 active:scale-[0.98] transition"
            >
              {mode === 'add'
                ? t('Add Session')
                : mode === 'complete'
                ? t('Complete Shift')
                : t('Save Changes')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
