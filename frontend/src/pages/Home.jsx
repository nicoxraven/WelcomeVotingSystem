import React from 'react';
import EventView from '../components/EventView';
import BallotInfo from '../components/BallotInfo';
import EventPlans from '../components/EventPlans';
import { useEvent } from '../context/EventContext';

export default function Home() {
  const { loading, error, refresh } = useEvent();

  return (
    <div>
      {error && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-800">
          <span>Showing cached view ({error})</span>
          <button
            type="button"
            onClick={() => refresh(false)}
            className="cursor-pointer rounded-lg bg-blue-600 px-3 py-1 text-xs font-bold text-white hover:bg-blue-700"
          >
            Retry
          </button>
        </div>
      )}
      <EventView />
      <BallotInfo />
      <EventPlans />
      {loading && <p className="text-center text-xs text-slate-400">Syncing live event data…</p>}
    </div>
  );
}
