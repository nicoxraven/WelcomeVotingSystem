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
  const votedCount = awards.filter((award) => votedAwards[award.id]).length;
  const remainingVotes = Math.max(0, awards.length - votedCount);

  const requestVote = (candidate) => {
    if (!activeAward) return;

    if (!passCode || !codeVerified) {
      outletCtx.setPassOpen?.(true);
      setFeedback({
        type: 'error',
        text: 'Enter your 6-character voting code first.',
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
        text: `You already voted for ${activeAward.label}.`,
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

      if (Array.isArray(res?.votedAwards)) {
        applyVotedAwardsFromServer(res.votedAwards);
      }

      if (res?.ok) {
        if (!Array.isArray(res?.votedAwards)) {
          applyVotedAwardsFromServer(activeAward.id);
        }
        setFeedback({
          type: 'success',
          text: `Voted for ${candidate.name} (${activeAward.label}). Votes cannot be changed.`,
        });
      } else {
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
    <div className="space-y-5">
      {/* Compact Responsive Header & Segmented Award Switcher (like v1) */}
      <div className="flex flex-col items-stretch justify-between gap-3 sm:flex-row sm:items-center">
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            Fresher Welcome Voting
          </h1>
          <p className="mt-0.5 text-xs font-medium text-slate-500 sm:text-sm">
            {votingIsOpen
              ? `${eligibleCandidates.length} nominees in ${activeAward.label} · ${
                  codeVerified
                    ? remainingVotes === 0
                      ? 'All votes cast'
                      : `${remainingVotes} left`
                    : 'Enter pass code to vote'
                }`
              : votingBanner}
          </p>
        </div>

        <span
          className={`self-start rounded-full px-3 py-1 text-xs font-bold sm:self-center ${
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

      {/* Wrapping Award Pill Track (never overflows on phone or laptop) */}
      <div className="flex flex-wrap gap-2 rounded-2xl bg-blue-100/90 p-2">
        {awards.map((award) => {
          const isSelected = award.id === activeAward.id;
          const isDone = Boolean(votedAwards[award.id]);
          const count = awardNominees.filter((n) => n.award_id === award.id).length;

          return (
            <button
              key={award.id}
              type="button"
              onClick={() => {
                setSelectedAward(award.id);
                setFeedback(null);
              }}
              className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-all sm:px-4 sm:py-2.5 sm:text-sm ${
                isSelected
                  ? 'bg-white text-blue-700 shadow-sm ring-1 ring-blue-200'
                  : 'text-slate-700 hover:bg-white/60 hover:text-blue-900'
              }`}
            >
              <CrownIcon className="h-4 w-4 shrink-0" />
              <span>
                {award.label} ({count})
              </span>
              {isDone && <CheckIcon className="h-3.5 w-3.5 shrink-0 text-emerald-600" />}
            </button>
          );
        })}
      </div>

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

      {/* Responsive Full-Bleed Portrait Card Grid (matches v1 exactly) */}
      {loading && eligibleCandidates.length === 0 ? (
        <p className="rounded-3xl border border-blue-200 bg-white p-8 text-center text-sm text-blue-700">
          Loading nominees…
        </p>
      ) : eligibleCandidates.length === 0 ? (
        <p className="rounded-3xl border border-blue-200 bg-white p-8 text-center text-sm text-slate-500">
          No nominees added to {formatAwardTitle(activeAward.name || activeAward.id)} yet.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {eligibleCandidates.map((candidate) => {
            const busy = submittingId === candidate.id;
            return (
              <article
                key={candidate.id}
                className="group flex flex-col overflow-hidden rounded-3xl border border-blue-100 bg-white shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-xl"
              >
                {/* Portrait Image Container (3:4 Aspect Ratio) */}
                <div
                  className="relative aspect-[3/4] w-full cursor-pointer overflow-hidden bg-slate-100"
                  onClick={() => setActiveCandidate(candidate)}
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
                    className="h-full w-full object-cover object-top transition-transform duration-500 ease-out group-hover:scale-105"
                  />

                  {/* Candidate Number Badge */}
                  <div className="absolute top-3 left-3 flex h-8 min-w-8 items-center justify-center rounded-full bg-black/50 px-2 text-xs font-bold text-white backdrop-blur-md">
                    #{candidate.number || 1}
                  </div>

                  {/* Vote Action Pill */}
                  <button
                    type="button"
                    disabled={busy || alreadyVotedAward || !votingIsOpen}
                    onClick={(e) => {
                      e.stopPropagation();
                      requestVote(candidate);
                    }}
                    className={`absolute top-3 right-3 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold shadow-md backdrop-blur-md transition-all disabled:cursor-not-allowed disabled:opacity-75 ${
                      alreadyVotedAward
                        ? 'bg-blue-600 text-white'
                        : votingIsOpen
                        ? 'bg-white/95 text-blue-700 hover:bg-blue-500 hover:text-white'
                        : 'bg-white/85 text-slate-500'
                    }`}
                  >
                    {alreadyVotedAward ? (
                      <CheckIcon className="h-3.5 w-3.5 shrink-0" />
                    ) : (
                      <HeartIcon className="h-3.5 w-3.5 shrink-0" />
                    )}
                    <span>{busy ? '…' : alreadyVotedAward ? 'Voted' : 'Vote'}</span>
                  </button>

                  {/* Gradient Overlay with Name & Section */}
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-4 pt-12 pb-3.5 text-left">
                    <h2 className="truncate text-lg font-bold text-white">
                      {candidate.name}
                    </h2>
                    <p className="truncate text-xs font-medium text-slate-200">
                      {candidate.section}
                    </p>
                  </div>
                </div>

                {/* Card Footer Action */}
                <button
                  type="button"
                  onClick={() => setActiveCandidate(candidate)}
                  className="flex w-full cursor-pointer items-center justify-between bg-white px-4 py-3 text-xs font-semibold text-slate-700 transition-colors hover:bg-blue-50/70 hover:text-blue-900"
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
