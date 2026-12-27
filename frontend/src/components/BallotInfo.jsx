import React from 'react';
import { Link } from 'react-router-dom';
import { useEvent } from '../context/EventContext';

export default function BallotInfo() {
  const {
    awards,
    candidates,
    votedAwards,
    votedByAward,
    setSelectedAward,
    passCode,
    codeVerified,
    loading,
  } = useEvent();

  const awardList = Array.isArray(awards) ? awards : [];
  const votedCount = awardList.filter((a) => Boolean(votedAwards?.[a.id])).length;
  const remaining = Math.max(0, awardList.length - votedCount);
  const progressPct = awardList.length > 0 ? Math.round((votedCount / awardList.length) * 100) : 0;

  return (
    <section className="mt-5 w-full space-y-4 rounded-3xl border border-blue-200 bg-white p-4 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900 sm:text-xl">Your Ballot</h2>
          <p className="text-xs font-medium text-slate-500">
            {awardList.length === 0
              ? 'Awards coming soon'
              : codeVerified
              ? remaining === 0
                ? 'All votes submitted'
                : `${votedCount} of ${awardList.length} completed · ${remaining} left`
              : `${awardList.length} ${awardList.length === 1 ? 'award' : 'awards'} open for voting`}
          </p>
        </div>
        <span
          className={`rounded-full px-3.5 py-1 text-xs font-bold ${
            codeVerified ? 'bg-blue-600 text-white' : 'bg-blue-100 text-blue-800'
          }`}
        >
          {codeVerified && passCode ? `Code: ${passCode}` : 'Enter code to vote'}
        </span>
      </div>

      {/* Slim Ballot Progress Bar */}
      {codeVerified && awardList.length > 0 && (
        <div className="h-2 w-full overflow-hidden rounded-full bg-blue-100">
          <div
            className="h-full rounded-full bg-blue-500 transition-all duration-500"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      )}

      {awardList.length === 0 ? (
        <p className="rounded-2xl bg-blue-50 p-4 text-center text-sm text-blue-700">
          {loading ? 'Loading awards…' : 'Awards will appear here soon.'}
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {awardList.map((award) => {
            const isVoted = Boolean(votedAwards?.[award.id]);
            const pickedId = votedByAward?.[award.id];
            const picked = pickedId ? candidates.find((c) => c.id === pickedId) : null;

            return (
              <Link
                key={award.id}
                to="/vote"
                onClick={() => setSelectedAward?.(award.id)}
                className={`flex items-center justify-between rounded-2xl border p-4 transition-all ${
                  isVoted
                    ? 'border-emerald-200 bg-emerald-50/70 hover:bg-emerald-50'
                    : 'border-blue-200 bg-blue-100/75 hover:-translate-y-0.5 hover:bg-blue-200/80'
                }`}
              >
                <div className="min-w-0 pr-2">
                  <h3
                    className={`truncate text-xs font-bold uppercase tracking-wide ${
                      isVoted ? 'text-emerald-700' : 'text-blue-700'
                    }`}
                  >
                    {award.label || award.name}
                  </h3>
                  <p className="truncate text-base font-extrabold text-slate-900">
                    {isVoted ? (picked ? picked.name : 'Voted') : 'Tap to Vote'}
                  </p>
                </div>
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                    isVoted ? 'bg-emerald-100' : 'bg-white'
                  }`}
                >
                  <img
                    src={isVoted ? '/check.svg' : '/forward.svg'}
                    alt=""
                    className="h-4 w-4"
                  />
                </span>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}
