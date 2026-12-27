import React from 'react';
import { Link } from 'react-router-dom';
import { useEvent } from '../context/EventContext';
import { getVotingStatusLabel } from '../helpers/eventTime';

export default function EventView() {
  const { control, votingState } = useEvent();
  const isOpen = votingState === 'open';
  const statusLabel = getVotingStatusLabel(votingState, control);

  const buttonStyles =
    'flex w-full items-center justify-center gap-2 rounded-2xl bg-white/95 px-4 py-3 text-sm font-bold text-blue-800 shadow-sm transition-all hover:bg-blue-400 hover:text-white';

  return (
    <section className="mx-auto w-full rounded-3xl border border-blue-200 bg-gradient-to-br from-blue-300 via-blue-200 to-sky-100 p-5 shadow-md sm:p-7">
      <div className="flex flex-col items-center space-y-4 text-center">
        <img
          src="/logo.jpeg"
          alt="Fresher Welcome 2027"
          className="h-24 w-24 rounded-2xl object-cover shadow-md ring-4 ring-white/75 sm:h-28 sm:w-28"
        />

        <div className="inline-flex items-center gap-2 rounded-full border border-blue-400 bg-blue-100/95 px-3.5 py-1 text-xs font-bold text-blue-800 shadow-sm sm:text-sm">
          <span
            className={`h-2 w-2 shrink-0 rounded-full ${
              isOpen ? 'bg-emerald-500' : 'bg-blue-400'
            }`}
          />
          <span>{statusLabel}</span>
        </div>

        <h1 className="text-2xl font-extrabold tracking-tight text-blue-900 sm:text-3xl">
          King &amp; Queen Selection 2027
        </h1>

        <div className="grid w-full max-w-md grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
          <Link to="/vote" className={buttonStyles}>
            <img src="/vote.svg" alt="" className="h-5 w-5 shrink-0" />
            <span>{isOpen ? 'Vote Now' : 'View Ballot'}</span>
          </Link>
          <Link to="/plan" className={buttonStyles}>
            <img src="/plan.svg" alt="" className="h-5 w-5 shrink-0" />
            <span>Event Plan</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
