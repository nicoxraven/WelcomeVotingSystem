import React, { useMemo } from 'react';
import Item from '../components/Item';
import { useEvent } from '../context/EventContext';
import { computeAllItemStatuses, getItemDurationMinutes } from '../helpers/FormatTime';

export default function Plan() {
  const { eventItems, control, nowMs, loading } = useEvent();
  const today = new Date(nowMs).toLocaleDateString('en-US', {
    timeZone: 'Asia/Yangon',
    dateStyle: 'medium',
  });

  const statusMap = useMemo(
    () => computeAllItemStatuses(eventItems, nowMs, control),
    [eventItems, nowMs, control]
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-extrabold text-slate-900 sm:text-2xl">Event Schedule</h1>
        <span className="rounded-full bg-blue-200 px-3 py-1 text-xs font-bold text-blue-900 sm:text-sm">
          {today}
        </span>
      </div>

      {loading && eventItems.length === 0 ? (
        <p className="rounded-2xl border border-blue-200 bg-white p-6 text-center text-sm text-blue-700">
          Loading schedule…
        </p>
      ) : eventItems.length === 0 ? (
        <p className="rounded-2xl border border-blue-200 bg-white p-6 text-center text-sm text-slate-500">
          No published schedule items yet.
        </p>
      ) : (
        <div className="flex flex-col gap-3">
          {eventItems.map((item) => {
            const info = statusMap.get(item.id) || {
              isLive: false,
              isManualOverride: false,
              status: 'pending',
              durationMinutes: getItemDurationMinutes(item),
              remainingMinutes: getItemDurationMinutes(item),
              remainingSeconds: getItemDurationMinutes(item) * 60,
              progressPct: 0,
            };
            return (
              <Item
                key={item.id}
                item={item}
                isLive={info.isLive}
                isManualOverride={info.isManualOverride}
                status={info.status}
                durationMinutes={info.durationMinutes}
                remainingMinutes={info.remainingMinutes}
                remainingSeconds={info.remainingSeconds}
                progressPct={info.progressPct}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
