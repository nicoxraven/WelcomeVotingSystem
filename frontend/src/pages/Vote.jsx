import React, { useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { useEvent } from '../context/EventContext';
import { submitVote } from '../lib/api';
import DetailPhotos from '../components/DetailPhotos';
import { formatAwardTitle } from '../helpers/awardRules';
import { getVotingStatusLabel } from '../helpers/eventTime';

export default function Vote() {
  const {
    control,
    votingState,
    candidates,
    awards,
    awardNominees,
    selectedAward,
    setSelectedAward,
    passCode,
    codeVerified,
    votedAwards,
    votedByAward,
    applyVotedAwardsFromServer,
    syncCodeProgress,
    loading,
  } = useEvent();

  const outletCtx = useOutletContext() || {};

  const [submittingId, setSubmittingId] = useState(null);
  const [confirmCandidate, setConfirmCandidate] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [activeCandidate, setActiveCandidate] = useState(null);

  const votingIsOpen = votingState === 'open';
  const votingBanner = getVotingStatusLabel(votingState, control);

  const activeAward = useMemo(
    () => awards.find((a) => a.id === selectedAward) || awards[0] || null,
    [awards, selectedAward]
  );

  const activePool = useMemo(
    () => candidates.filter((c) => c.isPublished !== false),
    [candidates]
  );

  const eligibleIds = useMemo(
    () =>
      new Set(
        awardNominees
          .filter((item) => item.award_id === activeAward?.id)
          .map((item) => item.candidate_id)
      ),
    [awardNominees, activeAward?.id]
  );

  const eligibleCandidates = useMemo(
    () => activePool.filter((candidate) => eligibleIds.has(candidate.id)),
    [activePool, eligibleIds]
  );

  const alreadyVotedAward = activeAward ? Boolean(votedAwards[activeAward.id]) : false;
  const pickedCandidateId = activeAward ? votedByAward?.[activeAward.id] || null : null;
  const pickedCandidate = useMemo(
    () =>
      pickedCandidateId
        ? candidates.find((c) => c.id === pickedCandidateId) || null
        : null,
    [candidates, pickedCandidateId]
  );

  const votedCount = awards.filter((award) => votedAwards[award.id]).length;
  const remainingVotes = Math.max(0, awards.length - votedCount);

  const requestVote = (candidate) => {
    if (!activeAward) return;

    if (!passCode || !codeVerified) {
      outletCtx.setPassOpen?.(true);
      setFeedback({
        type: 'info',
        text: 'Please enter your 6-character voting code to vote.',
      });
      return;
    }

    if (!votingIsOpen) {
      setFeedback({
        type: 'error',
        text: votingBanner,
      });
      return;
    }

    if (!eligibleIds.has(candidate.id)) {
      setFeedback({
        type: 'error',
        text: `${candidate.name} is not eligible for ${activeAward.label}.`,
      });
      return;
    }

    if (alreadyVotedAward) {
      setFeedback({
        type: 'info',
        text: pickedCandidate
          ? `You already voted for ${pickedCandidate.name} in ${activeAward.label}.`
          : `You already voted in ${activeAward.label}.`,
      });
      return;
    }

    setConfirmCandidate(candidate);
  };

  const confirmAndSubmitVote = async () => {
    const candidate = confirmCandidate;
    if (!candidate || !activeAward) return;
    setConfirmCandidate(null);
    setSubmittingId(candidate.id);
    setFeedback(null);

    try {
      const res = await submitVote({
        code: passCode,
        category: activeAward.id,
        candidateId: candidate.id,
      });

      if (res?.ok) {
        if (Array.isArray(res?.votedAwards)) {
          applyVotedAwardsFromServer(res.votedAwards, res?.votedByAward, candidate.id);
        } else {
          applyVotedAwardsFromServer(activeAward.id, res?.votedByAward, candidate.id);
        }
        // Guarantee the picked candidate is recorded immediately
        applyVotedAwardsFromServer(activeAward.id, { [activeAward.id]: candidate.id });
        setFeedback({
          type: 'success',
          text: `Voted for ${candidate.name} (${activeAward.label}). Votes cannot be changed.`,
        });
      } else {
        if (Array.isArray(res?.votedAwards)) {
          applyVotedAwardsFromServer(res.votedAwards, res?.votedByAward);
        }
        setFeedback({
          type: res?.alreadyVoted ? 'info' : 'error',
          text: res?.error || 'Could not record vote.',
        });
        if (/invalid|inactive|expired/i.test(String(res?.error || ''))) {
          await syncCodeProgress(passCode).catch(() => {});
        }
      }
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.message || 'Network error while voting.',
      });
    } finally {
      setSubmittingId(null);
    }
  };

  if (loading && awards.length === 0) {
    return (
      <p className="rounded-3xl border border-blue-200 bg-white p-8 text-center text-sm text-blue-700">
        Loading awards…
      </p>
    );
  }

  if (!activeAward) {
    return (
      <p className="rounded-3xl border border-blue-200 bg-white p-8 text-center text-sm text-slate-500">
        No active awards are available yet.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header + Clean Award Dropdown (NO duplicate checkmarks) */}
      <div className="flex flex-col gap-3 rounded-3xl border border-blue-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="truncate text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
              Fresher Welcome Voting
            </h1>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                !votingIsOpen
                  ? 'bg-blue-100 text-blue-800'
                  : remainingVotes === 0 && codeVerified
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-blue-200 text-blue-900'
              }`}
            >
              {!votingIsOpen
                ? votingState === 'paused'
                  ? 'Paused'
                  : votingState === 'not_started'
                  ? 'Not Open Yet'
                  : 'Closed'
                : `${votedCount}/${awards.length} Voted`}
            </span>
          </div>
          <p className="mt-0.5 text-xs font-medium text-slate-500 sm:text-sm">
            {votingIsOpen
              ? codeVerified
                ? remainingVotes === 0
                  ? 'All votes submitted. Thank you!'
                  : `${remainingVotes} ${remainingVotes === 1 ? 'award' : 'awards'} left to vote`
                : 'Tap Pass Code above or Vote on any nominee to enter your code.'
              : votingBanner}
          </p>
        </div>

        <label className="relative block w-full shrink-0 sm:w-72">
          <span className="sr-only">Choose award</span>
          <CrownIcon className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-blue-600" />
          <select
            value={activeAward.id}
            onChange={(e) => {
              setSelectedAward(e.target.value);
              setFeedback(null);
            }}
            className="w-full cursor-pointer appearance-none rounded-2xl border border-blue-200 bg-blue-100/80 py-2.5 pr-10 pl-10 text-sm font-bold text-blue-950 outline-none transition-colors hover:bg-blue-100 focus:border-blue-500 focus:bg-white"
          >
            {awards.map((award) => {
              const count = awardNominees.filter((n) => n.award_id === award.id).length;
              const isDone = Boolean(votedAwards[award.id]);
              return (
                <option key={award.id} value={award.id}>
                  {award.label} ({count}){isDone ? ' — Voted' : ''}
                </option>
              );
            })}
          </select>
          <ChevronDownIcon className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-blue-700" />
        </label>
      </div>

      {/* Clear Banner Showing Who the Student Voted For in This Award */}
      {alreadyVotedAward && (
        <div className="flex items-center gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900">
          <CheckIcon className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>
            {pickedCandidate
              ? `Your ${activeAward.label} vote: #${pickedCandidate.number || 1} ${pickedCandidate.name}`
              : `You have already voted in ${activeAward.label}.`}
          </span>
        </div>
      )}

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`rounded-2xl border px-4 py-3 text-sm font-semibold ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : feedback.type === 'info'
              ? 'border-blue-200 bg-blue-100 text-blue-900'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* 1 card on phone, 2 on half-laptop/tablet, 3 on laptop, 4 on desktop */}
      {loading && eligibleCandidates.length === 0 ? (
        <p className="rounded-3xl border border-blue-200 bg-white p-8 text-center text-sm text-blue-700">
          Loading nominees…
        </p>
      ) : eligibleCandidates.length === 0 ? (
        <p className="rounded-3xl border border-blue-200 bg-white p-8 text-center text-sm text-slate-500">
          No nominees added to {formatAwardTitle(activeAward.name || activeAward.id)} yet.
        </p>
      ) : (
        <div className="mx-auto grid max-w-sm grid-cols-1 gap-5 sm:max-w-none sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {eligibleCandidates.map((candidate) => {
            const busy = submittingId === candidate.id;
            const isMyVote = Boolean(pickedCandidateId && candidate.id === pickedCandidateId);

            return (
              <article
                key={candidate.id}
                className={`group flex flex-col overflow-hidden rounded-3xl border bg-white shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg ${
                  isMyVote
                    ? 'border-emerald-500 ring-2 ring-emerald-200'
                    : 'border-blue-200/80'
                }`}
              >
                {/* Portrait Image Area */}
                <div className="relative aspect-[3/4] w-full overflow-hidden bg-slate-100">
                  <button
                    type="button"
                    onClick={() => setActiveCandidate(candidate)}
                    aria-label={`View photos of ${candidate.name}`}
                    className="block h-full w-full cursor-pointer"
                  >
                    <img
                      src={candidate.image}
                      alt={candidate.name}
                      loading="lazy"
                      decoding="async"
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = '/logo.jpeg';
                      }}
                      className={`h-full w-full object-cover object-top transition-transform duration-500 ease-out group-hover:scale-105 ${
                        alreadyVotedAward && !isMyVote ? 'opacity-80' : 'opacity-100'
                      }`}
                    />
                  </button>

                  {/* Number Badge */}
                  <div className="pointer-events-none absolute top-3 left-3 flex h-8 min-w-8 items-center justify-center rounded-full bg-black/55 px-2 text-xs font-bold text-white backdrop-blur-md">
                    #{candidate.number || 1}
                  </div>

                  {/* Show "Your Vote" ONLY on the nominee this student actually picked! */}
                  {isMyVote ? (
                    <span className="pointer-events-none absolute top-3 right-3 z-10 inline-flex items-center gap-1 rounded-full bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white shadow-md">
                      <CheckIcon className="h-3.5 w-3.5 shrink-0" />
                      <span>Your Vote</span>
                    </span>
                  ) : !alreadyVotedAward ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (busy) return;
                        requestVote(candidate);
                      }}
                      className={`absolute top-3 right-3 z-10 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold shadow-md backdrop-blur-md transition-all ${
                        votingIsOpen
                          ? 'bg-white/95 text-blue-700 hover:bg-blue-600 hover:text-white'
                          : 'bg-white/90 text-slate-600 hover:bg-white'
                      }`}
                    >
                      <HeartIcon className="h-3.5 w-3.5 shrink-0" />
                      <span>{busy ? '…' : 'Vote'}</span>
                    </button>
                  ) : null}

                  {/* Name & Section Overlay */}
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-4 pt-12 pb-3.5 text-left">
                    <h2 className="truncate text-lg font-bold text-white">{candidate.name}</h2>
                    <p className="truncate text-xs font-medium text-slate-200">
                      {candidate.section}
                    </p>
                  </div>
                </div>

                {/* Footer Button */}
                <button
                  type="button"
                  onClick={() => setActiveCandidate(candidate)}
                  className="flex w-full cursor-pointer items-center justify-between bg-white px-4 py-3 text-xs font-semibold text-blue-900 transition-colors hover:bg-blue-50"
                >
                  <span>
                    View {candidate.photoCount} {candidate.photoCount === 1 ? 'Photo' : 'Photos'}
                  </span>
                  <ChevronRightIcon className="h-4 w-4 shrink-0 text-blue-400 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-blue-700" />
                </button>
              </article>
            );
          })}
        </div>
      )}

      {/* Confirm Vote Modal */}
      {confirmCandidate && (
        <div
          className="fixed inset-0 z-[65] flex items-center justify-center bg-black/60 px-4 backdrop-blur-sm"
          onClick={() => setConfirmCandidate(null)}
        >
          <div
            className="w-full max-w-sm space-y-4 rounded-3xl border border-blue-200 bg-white p-5 text-center shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={confirmCandidate.image}
              alt={confirmCandidate.name}
              onError={(e) => {
                e.currentTarget.onerror = null;
                e.currentTarget.src = '/logo.jpeg';
              }}
              className="mx-auto h-32 w-24 rounded-2xl object-cover object-top shadow-sm"
            />
            <div className="space-y-1">
              <p className="text-xs font-bold uppercase text-blue-600">
                Confirm {activeAward.label} Vote
              </p>
              <h3 className="text-lg font-extrabold text-slate-900">
                #{confirmCandidate.number || 1} {confirmCandidate.name}
              </h3>
              <p className="text-xs text-slate-500">
                Once submitted, your vote for {activeAward.label} cannot be changed.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setConfirmCandidate(null)}
                className="cursor-pointer rounded-2xl border border-blue-200 bg-blue-50 py-2.5 text-sm font-bold text-blue-900 hover:bg-blue-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmAndSubmitVote}
                className="cursor-pointer rounded-2xl bg-blue-500 py-2.5 text-sm font-bold text-white hover:bg-blue-600"
              >
                Confirm Vote
              </button>
            </div>
          </div>
        </div>
      )}

      <DetailPhotos candidate={activeCandidate} onClose={() => setActiveCandidate(null)} />
    </div>
  );
}

function CrownIcon({ className }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M2 4l3 12h14l3-12-6 7-4-7-4 7-6-7zm3 16h14" />
    </svg>
  );
}

function HeartIcon({ className }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
    </svg>
  );
}

function CheckIcon({ className }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

function ChevronRightIcon({ className }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="m9 18 6-6-6-6" />
    </svg>
  );
}

function ChevronDownIcon({ className }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}
