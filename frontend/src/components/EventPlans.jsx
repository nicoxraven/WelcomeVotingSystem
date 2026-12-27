import React from 'react';
import { Link } from 'react-router-dom';
import { useEvent } from '../context/EventContext';
import { computeAllItemStatuses, formatTime12h } from '../helpers/FormatTime';

export default function EventPlans() {
  const { eventItems, control, nowMs, resultsVisible } = useEvent();

  const statusMap = computeAllItemStatuses(eventItems, nowMs, control);
  const liveItem = eventItems.find((item) => statusMap.get(item.id)?.isLive);

  const nextItem = !liveItem
    ? eventItems.find(
        (item) => !item.completed_at && new Date(item.starts_at).getTime() > nowMs
      )
    : null;

  return (
    <section className="mt-4 mb-6 space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-extrabold text-slate-900 sm:text-xl">Event Plans</h2>
        <Link to="/plan" className="text-xs font-bold text-blue-600 hover:underline sm:text-sm">
          Full Schedule
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div
          className={`flex items-center gap-3 rounded-2xl border p-3.5 shadow-sm ${
            liveItem
              ? 'border-yellow-300 bg-yellow-100'
              : 'border-blue-200 bg-blue-100/70'
          }`}
        >
          <img
            src="/clock.svg"
            alt=""
            className={`h-9 w-9 shrink-0 rounded-xl p-2 ${
              liveItem ? 'bg-yellow-200' : 'bg-white'
            }`}
          />
          <div className="min-w-0">
            <h3
              className={`text-xs font-bold uppercase ${
                liveItem ? 'text-yellow-900' : 'text-blue-700'
              }`}
            >
              {liveItem ? 'Live Now' : nextItem ? 'Up Next' : 'Stage Schedule'}
            </h3>
            <p className="truncate text-sm font-bold text-slate-900">
              {liveItem
                ? liveItem.title
                : nextItem
                ? `${nextItem.title} (${formatTime12h(nextItem.starts_at)})`
                : 'Check full schedule'}
            </p>
          </div>
        </div>

        <Link
          to="/gallery"
          className="flex items-center gap-3 rounded-2xl border border-blue-200 bg-blue-100/70 p-3.5 shadow-sm transition-colors hover:bg-blue-200/70"
        >
          <img
            src="/celebration.svg"
            alt=""
            className="h-9 w-9 shrink-0 rounded-xl bg-white p-2"
          />
          <div className="min-w-0">
            <h3 className="text-xs font-bold uppercase text-blue-700">After-Event</h3>
            <p className="truncate text-sm font-bold text-slate-900">
              {resultsVisible ? 'Results Published · View Winners' : 'Winners & Photos'}
            </p>
          </div>
        </Link>
      </div>
    </section>
  );
}
