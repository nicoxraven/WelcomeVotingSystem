import React from 'react';
import { Link } from 'react-router-dom';
import { useEvent } from '../context/EventContext';
import { getVotingStatusLabel } from '../helpers/eventTime';

export default function EventView() {
  const { control, votingState, awards } = useEvent();
  const isOpen = votingState === 'open';
  const statusLabel = getVotingStatusLabel(votingState, control);

  return (
    <section className="relative mx-auto w-full overflow-hidden rounded-3xl border border-blue-200 bg-gradient-to-br from-blue-600 via-blue-400 to-sky-200 p-6 shadow-lg sm:p-9">
      {/* Subtle decorative circles for depth */}
      <div className="pointer-events-none absolute -top-12 -right-12 h-44 w-44 rounded-full bg-white/15" />
      <div className="pointer-events-none absolute -bottom-16 -left-12 h-52 w-52 rounded-full bg-sky-100/20" />

      <div className="relative flex flex-col items-center space-y-4 text-center">
        <img
          src="/logo.jpeg"
          alt="Fresher Welcome 2027"
          className="h-24 w-24 rounded-3xl object-cover shadow-lg ring-4 ring-white/80 sm:h-28 sm:w-28"
        />

        <div className="inline-flex items-center gap-2 rounded-full bg-white/95 px-4 py-1.5 text-xs font-bold text-blue-900 shadow-sm sm:text-sm">
          <span
            className={`h-2 w-2 shrink-0 rounded-full ${
              isOpen ? 'bg-emerald-500' : 'bg-blue-400'
            }`}
          />
          <span>{statusLabel}</span>
        </div>

        <div className="space-y-1">
          <h1 className="text-2xl font-extrabold tracking-tight text-white drop-shadow-sm sm:text-4xl">
            King &amp; Queen Selection 2027
          </h1>
          <p className="text-xs font-semibold text-blue-50 sm:text-sm">
            UCS Meiktila · Cast one vote in each of the {awards.length || 'active'} awards
          </p>
        </div>

        <div className="grid w-full max-w-md grid-cols-1 gap-3 pt-2 sm:grid-cols-2">
          <Link
            to="/vote"
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-blue-900 px-5 py-3.5 text-sm font-bold text-white shadow-md transition-colors hover:bg-blue-950"
          >
            <img src="/vote.svg" alt="" className="h-5 w-5 shrink-0 brightness-0 invert" />
            <span>{isOpen ? 'Vote Now' : 'View Ballot'}</span>
          </Link>
          <Link
            to="/plan"
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-white px-5 py-3.5 text-sm font-bold text-blue-900 shadow-sm transition-colors hover:bg-blue-50"
          >
            <img src="/plan.svg" alt="" className="h-5 w-5 shrink-0" />
            <span>Event Plan</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
