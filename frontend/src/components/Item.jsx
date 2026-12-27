import React from 'react';
import { formatCountdown, formatTime12h } from '../helpers/FormatTime';

export default function Item({
  item,
  status = 'pending',
  isLive = false,
  isManualOverride = false,
  durationMinutes = 3,
  remainingMinutes = 0,
  remainingSeconds = 0,
  progressPct = 0,
  admin = false,
  onEdit,
  onSetLive,
  onMarkDone,
  onDelete,
}) {
  const title = item?.title || 'Event Activity';
  const venue = item?.stage_location || 'သုံးထပ်ဆောင် Hall';
  const timeLabel = item?.starts_at ? formatTime12h(item.starts_at) : '09:00 AM';
  const isDone = status === 'check';
  const countdownText =
    remainingSeconds > 0
      ? formatCountdown(remainingSeconds)
      : remainingMinutes > 0
      ? `${remainingMinutes}m`
      : '';

  return (
    <div
      className={`w-full rounded-2xl border-2 p-4 transition-all ${
        isLive
          ? 'border-yellow-400 bg-yellow-200/80 shadow-md ring-2 ring-yellow-300/70'
          : isDone
          ? 'border-blue-300 bg-blue-100 shadow-sm'
          : 'border-blue-300 bg-blue-200/85 shadow-sm'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`text-sm font-extrabold ${
                isLive ? 'text-yellow-950' : isDone ? 'text-blue-700' : 'text-blue-950'
              }`}
            >
              {timeLabel}
            </span>

            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                isLive ? 'bg-white/90 text-yellow-950' : 'bg-white/85 text-blue-900'
              }`}
            >
              {durationMinutes} min
            </span>

            {isLive && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-yellow-400 px-2.5 py-0.5 text-xs font-extrabold text-yellow-950 shadow-sm">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-yellow-950" />
                {isManualOverride ? 'Live (Manual)' : 'Live'}
                {countdownText ? ` · ${countdownText} left` : ''}
              </span>
            )}

            {isDone && (
              <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                <img src="/check.svg" alt="" className="h-3.5 w-3.5" />
                Done
              </span>
            )}
          </div>

          <p
            className={`truncate text-sm font-extrabold sm:text-base ${
              isLive ? 'text-slate-950' : isDone ? 'text-slate-600' : 'text-slate-900'
            }`}
          >
            {title}
          </p>

          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
            <img src="/location.svg" alt="" className="h-4 w-4 shrink-0 opacity-80" />
            <span className="truncate">{venue}</span>
          </div>

          {isLive && (
            <div className="pt-1">
              <div className="h-2 w-full overflow-hidden rounded-full bg-yellow-300">
                <div
                  className="h-full rounded-full bg-yellow-600 transition-all duration-500"
                  style={{ width: `${Math.max(4, Math.min(100, progressPct))}%` }}
                />
              </div>
            </div>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <img
            src={isDone ? '/check.svg' : '/clock.svg'}
            alt={isDone ? 'Done' : 'On schedule'}
            className="h-5 w-5"
          />
        </div>
      </div>

      {admin && (
        <div className="mt-3 flex flex-wrap items-center justify-end gap-2 border-t border-black/10 pt-2.5">
          {onSetLive && !isDone && (
            <button
              type="button"
              onClick={() => onSetLive(item)}
              className={`cursor-pointer rounded-xl px-3 py-1.5 text-xs font-bold transition-colors ${
                isManualOverride
                  ? 'bg-yellow-400 text-yellow-950 hover:bg-yellow-500'
                  : 'border border-yellow-400 bg-yellow-100 text-yellow-950 hover:bg-yellow-200'
              }`}
            >
              {isManualOverride ? 'Clear Live' : 'Set Live'}
            </button>
          )}

          {onMarkDone && !isDone && (
            <button
              type="button"
              onClick={() => onMarkDone(item)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-emerald-300 bg-white px-3 py-1.5 text-xs font-bold text-emerald-800 hover:bg-emerald-50"
            >
              <img src="/check.svg" alt="" className="h-3.5 w-3.5" />
              <span>Mark Done</span>
            </button>
          )}

          {onEdit && (
            <button
              type="button"
              onClick={() => onEdit(item)}
              className="cursor-pointer rounded-xl border border-blue-300 bg-white px-3 py-1.5 text-xs font-bold text-blue-900 hover:bg-blue-50"
            >
              Edit
            </button>
          )}

          {onDelete && (
            <button
              type="button"
              onClick={() => onDelete(item.id)}
              aria-label="Delete schedule item"
              className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-red-200 bg-white px-2.5 py-1.5 text-xs font-bold text-red-700 hover:bg-red-50"
            >
              <img src="/delete.svg" alt="" className="h-3.5 w-3.5" />
              <span>Delete</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
