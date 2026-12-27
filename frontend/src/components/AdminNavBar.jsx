import React from 'react';
import { useEvent } from '../context/EventContext';

export default function AdminNavBar({ votingOpen, onToggleVoting, onLogout, busy }) {
  const { adminUser } = useEvent();

  return (
    <div className="flex flex-col justify-between gap-3 rounded-3xl border border-blue-200 bg-gradient-to-r from-blue-600 to-blue-500 p-4 text-white shadow-md sm:flex-row sm:items-center sm:p-5">
      <div className="flex min-w-0 items-center gap-3">
        <img
          src="/logo.jpeg"
          alt=""
          className="h-12 w-12 shrink-0 rounded-2xl object-cover ring-2 ring-white/70"
        />
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="truncate text-xs font-bold text-blue-100">
              University of Computer Studies Meiktila
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-0.5 text-[11px] font-bold text-blue-700">
              <img src="/check.svg" alt="" className="h-3 w-3" />
              Admin Verified
            </span>
          </div>
          <h1 className="truncate text-lg font-extrabold sm:text-2xl">
            {adminUser?.display_name ? `${adminUser.display_name} · Admin Panel` : 'Admin Panel'}
          </h1>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={onToggleVoting}
          className={`inline-flex cursor-pointer items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors disabled:opacity-60 sm:text-sm ${
            votingOpen
              ? 'bg-white text-blue-700 hover:bg-blue-50'
              : 'bg-white/20 text-white hover:bg-white/30'
          }`}
        >
          <img src="/active.svg" alt="" className="h-4 w-4" />
          <span>{votingOpen ? 'Voting Active' : 'Voting Closed'}</span>
        </button>

        <button
          type="button"
          onClick={onLogout}
          className="cursor-pointer rounded-xl border border-white/30 bg-white/10 px-3 py-2 text-xs font-bold text-white hover:bg-white/20 sm:text-sm"
        >
          Sign Out
        </button>
      </div>
    </div>
  );
}
