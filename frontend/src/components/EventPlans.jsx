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
    <section className="mt-5 mb-6 space-y-3">
      <div className="flex items-center justify-between px-0.5">
        <h2 className="text-lg font-extrabold text-slate-900 sm:text-xl">Event Plans</h2>
        <Link
          to="/plan"
          className="rounded-full bg-blue-100 px-3 py-1 text-xs font-bold text-blue-800 transition-colors hover:bg-blue-200 sm:text-sm"
        >
          Full Schedule →
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {/* Live / Next Stage Card with stronger visual identity */}
        <Link
          to="/plan"
          className={`flex items-center gap-3.5 rounded-3xl border-2 p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md ${
            liveItem
              ? 'border-yellow-400 bg-yellow-200/85 text-yellow-950'
              : 'border-blue-500 bg-gradient-to-br from-blue-600 to-blue-500 text-white'
          }`}
        >
          <span
            className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${
              liveItem ? 'bg-yellow-300' : 'bg-white/20'
            }`}
          >
            <img
              src="/clock.svg"
              alt=""
              className={`h-6 w-6 ${liveItem ? '' : 'brightness-0 invert'}`}
            />
          </span>
          <div className="min-w-0 flex-1">
            <p
              className={`inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide ${
                liveItem ? 'text-yellow-950' : 'text-blue-100'
              }`}
            >
              {liveItem && (
                <span className="h-2 w-2 animate-pulse rounded-full bg-yellow-950" />
              )}
              <span>{liveItem ? 'Live Now' : nextItem ? 'Up Next' : 'Stage Schedule'}</span>
            </p>
            <p className="mt-0.5 truncate text-base font-extrabold">
              {liveItem
                ? liveItem.title
                : nextItem
                ? `${nextItem.title} · ${formatTime12h(nextItem.starts_at)}`
                : 'View full ceremony timeline'}
            </p>
          </div>
          <img
            src="/forward.svg"
            alt=""
            className={`h-5 w-5 shrink-0 ${liveItem ? '' : 'brightness-0 invert'}`}
          />
        </Link>

        {/* Winners & Gallery Card */}
        <Link
          to="/gallery"
          className="flex items-center gap-3.5 rounded-3xl border-2 border-blue-300 bg-gradient-to-br from-sky-100 via-blue-100 to-indigo-100 p-4 text-slate-900 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md"
        >
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white shadow-sm">
            <img src="/celebration.svg" alt="" className="h-6 w-6" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-extrabold uppercase tracking-wide text-blue-700">
              After-Event
            </p>
            <p className="mt-0.5 truncate text-base font-extrabold text-blue-950">
              {resultsVisible ? 'Official Results Published' : 'Winners & Event Photos'}
            </p>
          </div>
          <img src="/forward.svg" alt="" className="h-5 w-5 shrink-0" />
        </Link>
      </div>
    </section>
  );
}
