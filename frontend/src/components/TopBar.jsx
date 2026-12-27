import React, { useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useEvent } from '../context/EventContext';

export default function TopBar({ setPassOpen, isAdminRoute, isLoginRoute, adminTopState }) {
  const clicksRef = useRef(0);
  const timerRef = useRef(null);
  const navigate = useNavigate();
  const { passCode, codeVerified } = useEvent();

  const handleLogoClick = () => {
    clicksRef.current += 1;
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      clicksRef.current = 0;
    }, 2000);

    if (clicksRef.current >= 5) {
      clicksRef.current = 0;
      navigate('/login');
    }
  };

  const votingState = adminTopState?.votingState || 'paused';
  const isActuallyOpen = votingState === 'open';
  const statusLabel =
    votingState === 'open'
      ? 'Voting Open'
      : votingState === 'not_started'
      ? 'Scheduled'
      : votingState === 'closed'
      ? 'Closed'
      : 'Paused';

  const statusShort =
    votingState === 'open'
      ? 'Open'
      : votingState === 'not_started'
      ? 'Soon'
      : votingState === 'closed'
      ? 'Closed'
      : 'Paused';

  return (
    <header className="fixed top-0 left-0 z-50 w-full border-b border-blue-200 bg-blue-100/95 backdrop-blur-md">
      <div className="mx-auto flex h-18 max-w-7xl items-center justify-between gap-2 px-3 sm:h-20 sm:gap-3 sm:px-6">
        <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
          <img
            src="/logo.jpeg"
            alt="UCS Meiktila Logo"
            onClick={handleLogoClick}
            className="h-9 w-9 shrink-0 cursor-pointer rounded-xl object-cover shadow-sm sm:h-11 sm:w-11"
          />
          <div className="min-w-0 leading-tight">
            <p className="truncate text-[11px] font-semibold text-blue-600 sm:text-xs">
              {isAdminRoute ? 'Admin Panel · UCS Meiktila' : 'University of Computer Studies Meiktila'}
            </p>
            <h1 className="truncate text-sm font-extrabold text-blue-900 sm:text-lg">
              Fresher Welcome 2027
            </h1>
          </div>
        </div>

        {!isAdminRoute && !isLoginRoute && (
          <button
            type="button"
            onClick={() => setPassOpen(true)}
            className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-xs font-bold shadow-sm transition-colors sm:gap-2 sm:px-3.5 sm:text-sm ${
              codeVerified && passCode
                ? 'bg-blue-600 text-white hover:bg-blue-700'
                : 'bg-blue-400 text-white hover:bg-blue-500'
            }`}
          >
            <img src="/key.svg" alt="" className="h-4 w-4 shrink-0 brightness-0 invert" />
            <span>{codeVerified && passCode ? passCode : 'Pass Code'}</span>
          </button>
        )}

        {isAdminRoute && (
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              disabled={adminTopState?.busy || !adminTopState?.onToggleVoting}
              onClick={() => adminTopState?.onToggleVoting?.()}
              className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border px-2.5 py-2 text-xs font-bold transition-colors disabled:opacity-60 sm:gap-2 sm:px-3.5 sm:text-sm ${
                isActuallyOpen
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                  : 'border-blue-200 bg-white/90 text-blue-900 hover:bg-white'
              }`}
            >
              <span
                className={`h-2 w-2 shrink-0 rounded-full ${
                  isActuallyOpen ? 'bg-emerald-500' : 'bg-slate-400'
                }`}
              />
              <span className="hidden md:inline">{statusLabel}</span>
              <span className="md:hidden">{statusShort}</span>
            </button>

            <button
              type="button"
              onClick={() => adminTopState?.onLogout?.()}
              className="shrink-0 cursor-pointer whitespace-nowrap rounded-xl border border-blue-200 bg-white/90 px-2.5 py-2 text-xs font-bold text-blue-900 transition-colors hover:bg-white sm:px-3.5 sm:text-sm"
            >
              Sign Out
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
