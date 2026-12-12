import React, { useState } from 'react';
import { Pencil, Trash2, Check, X } from 'lucide-react';
import type { WorkSession } from '../types/work';
import {
  formatDurationHM,
  formatTime24,
  getSessionDurationMs,
  toLocalDateKey,
} from '../lib/timeTracker';
import { useT } from '../lib/i18n';

interface SessionRowProps {
  session: WorkSession;
  onEdit: (session: WorkSession) => void;
  onDelete: (id: string) => void;
}

export const SessionRow: React.FC<SessionRowProps> = ({
  session,
  onEdit,
  onDelete,
}) => {
  const t = useT();
  const [confirmDelete, setConfirmDelete] = useState(false);

  const isOpenEntrance = session.endTime === null;
  const start = new Date(session.startTime);
  const end = session.endTime ? new Date(session.endTime) : null;
  const durationMs = getSessionDurationMs(session);

  const startKey = toLocalDateKey(start);
  const endKey = end ? toLocalDateKey(end) : null;
  const crossesMidnight = endKey !== null && endKey !== startKey;

  return (
    <div className="flex items-center justify-between gap-3 py-3.5 px-4 border-b border-white/[0.06] last:border-b-0">
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-2 flex-wrap">
          <span className="font-mono text-sm sm:text-base font-semibold text-white tabular-nums">
            {formatTime24(start)}
            <span className="text-slate-500 mx-1.5">→</span>
            {end ? formatTime24(end) : t('No exit yet')}
          </span>
          {crossesMidnight && (
            <span className="text-xs font-mono text-slate-400">{t('(+1d)')}</span>
          )}
          {!isOpenEntrance && (
            <>
              <span className="text-slate-600" aria-hidden="true">
                ·
              </span>
              <span className="font-mono text-sm tabular-nums font-medium text-emerald-400">
                {formatDurationHM(durationMs)}
              </span>
            </>
          )}
        </div>

        <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-400 truncate">
          <span>
            {isOpenEntrance
              ? t('Entrance saved — waiting for exit')
              : t('Completed shift')}
          </span>
          {session.note && (
            <>
              <span aria-hidden="true">·</span>
              <span className="truncate text-slate-300">{session.note}</span>
            </>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        {confirmDelete ? (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onDelete(session.id)}
              aria-label={t('Confirm delete session')}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-rose-600 text-white hover:bg-rose-500 transition"
            >
              <Check className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              aria-label={t('Cancel delete')}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-white/10 text-slate-300 hover:bg-white/5 transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <>
            <button
              type="button"
              onClick={() => onEdit(session)}
              aria-label={t('Edit session')}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-white/5 transition"
            >
              <Pencil className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              aria-label={t('Delete session')}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </>
        )}
      </div>
    </div>
  );
};
