import React from 'react';
import { Link } from 'react-router-dom';
import { useEvent } from '../context/EventContext';

export default function BallotInfo() {
  const { awards, votedAwards, setSelectedAward, passCode, codeVerified, loading } = useEvent();

  const awardList = Array.isArray(awards) ? awards : [];
  const votedCount = awardList.filter((a) => Boolean(votedAwards?.[a.id])).length;
  const remaining = Math.max(0, awardList.length - votedCount);

  return (
    <section className="mt-4 w-full space-y-3 rounded-3xl border border-blue-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-extrabold text-slate-900 sm:text-xl">
          {awardList.length === 0
            ? 'Your Ballot'
            : codeVerified
            ? `Your Ballot (${remaining} left)`
            : `Your Ballot (${awardList.length} ${awardList.length === 1 ? 'award' : 'awards'})`}
        </h2>
        <span
          className={`rounded-full px-3 py-1 text-xs font-bold ${
            codeVerified ? 'bg-blue-400 text-white' : 'bg-blue-100 text-blue-700'
          }`}
        >
          {codeVerified && passCode ? `Code: ${passCode}` : 'Enter code to vote'}
        </span>
      </div>

      {awardList.length === 0 ? (
        <p className="rounded-2xl bg-blue-50 p-4 text-center text-sm text-blue-700">
          {loading ? 'Loading awards…' : 'Awards will appear here soon.'}
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {awardList.map((award) => {
            const isVoted = Boolean(votedAwards?.[award.id]);
            return (
              <Link
                key={award.id}
                to="/vote"
                onClick={() => setSelectedAward?.(award.id)}
                className="flex items-center justify-between rounded-2xl border border-blue-200 bg-blue-100/80 p-3.5 transition-colors hover:bg-blue-200/80"
              >
                <div className="min-w-0">
                  <h3 className="truncate text-xs font-bold uppercase tracking-wide text-blue-700">
                    {award.label || award.name}
                  </h3>
                  <p className="text-base font-extrabold text-slate-900">
                    {isVoted ? 'Voted' : 'Tap to Vote'}
                  </p>
                </div>
                <img
                  src={isVoted ? '/check.svg' : '/forward.svg'}
                  alt=""
                  className="h-5 w-5 shrink-0"
                />
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}
