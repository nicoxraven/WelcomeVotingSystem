import React, { useEffect, useMemo, useState } from 'react';
import { adminAction } from '../lib/api';
import { useEvent } from '../context/EventContext';
import {
  formatYangonDateTime,
  fromYangonDateTimeLocal,
  getVotingState,
  toYangonDateTimeLocal,
} from '../helpers/eventTime';

function AwardResultsCard({ title, isActive, rows, totalVotes }) {
  return (
    <section className="space-y-3 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h3 className="text-base font-bold text-slate-900">{title}</h3>
          {!isActive && (
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">
              Hidden
            </span>
          )}
        </div>
        <span className="text-xs font-semibold text-slate-500">
          {totalVotes} {totalVotes === 1 ? 'vote' : 'votes'}
        </span>
      </div>

      {rows.length === 0 ? (
        <p className="rounded-xl bg-slate-50 py-5 text-center text-sm text-slate-400">
          No votes yet
        </p>
      ) : (
        <div className="divide-y divide-slate-100">
          {rows.map((row, idx) => {
            const pct = totalVotes > 0 ? Math.round((row.votes / totalVotes) * 100) : 0;
            return (
              <div key={row.id} className="space-y-1.5 py-3 first:pt-1 last:pb-1">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <img
                      src={row.photo}
                      alt={row.name}
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = '/logo.jpeg';
                      }}
                      className="h-11 w-11 shrink-0 rounded-xl border border-slate-100 object-cover object-top"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-slate-900">
                        {idx === 0 && row.votes > 0 ? `${row.name}` : row.name}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        #{String(row.number || 1).padStart(2, '0')}
                        {row.section ? ` · ${row.section}` : ''}
                      </p>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-sm font-bold text-slate-900">{row.votes}</p>
                    <p className="text-xs text-slate-500">{pct}%</p>
                  </div>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      idx === 0 && row.votes > 0 ? 'bg-blue-600' : 'bg-blue-300'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

export default function LiveResults({
  control = {},
  awards = [],
  results = [],
  candidates = [],
  codeStats = null,
  resultsVisible = false,
  resultsWarning = '',
  onRefresh,
  onAuthError,
}) {
  const { adminToken, nowMs } = useEvent();

  const [votingOpen, setVotingOpen] = useState(Boolean(control?.voting_open));
  const [editingTime, setEditingTime] = useState(false);
  const [opensAt, setOpensAt] = useState('');
  const [closesAt, setClosesAt] = useState('');
  const [publishAt, setPublishAt] = useState('');
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [notice, setNotice] = useState({ type: '', text: '' });

  const votingState = getVotingState(control, nowMs);

  useEffect(() => {
    setVotingOpen(Boolean(control?.voting_open));
  }, [control?.voting_open]);

  useEffect(() => {
    setOpensAt(toYangonDateTimeLocal(control?.voting_starts_at));
    setClosesAt(toYangonDateTimeLocal(control?.voting_ends_at));
    setPublishAt(toYangonDateTimeLocal(control?.results_publish_at));
  }, [control?.voting_starts_at, control?.voting_ends_at, control?.results_publish_at]);

  useEffect(() => {
    if (votingState !== 'open') return;
    const id = setInterval(() => {
      onRefresh?.(true);
    }, 15000);
    return () => clearInterval(id);
  }, [votingState, onRefresh]);

  const handleError = (err, fallback) => {
    if (err?.status === 401 || err?.status === 403) {
      onAuthError?.();
      return;
    }
    setNotice({ type: 'error', text: err?.message || fallback });
  };

  const handlePauseOrResume = async () => {
    const nextOpen = !votingOpen;
    setBusy(true);
    setNotice({ type: '', text: '' });
    try {
      await adminAction({
        action: 'update_control',
        token: adminToken,
        payload: { voting_open: nextOpen },
      });
      setVotingOpen(nextOpen);
      setNotice({
        type: 'success',
        text: nextOpen ? 'Voting is now turned on.' : 'Voting is paused.',
      });
      await onRefresh?.(true);
    } catch (err) {
      handleError(err, 'Could not update voting.');
    } finally {
      setBusy(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    setNotice({ type: '', text: '' });
    try {
      await onRefresh?.(false);
    } finally {
      setRefreshing(false);
    }
  };

  const handleExtend = async (minutesToAdd) => {
    const currentEndIso = fromYangonDateTimeLocal(closesAt) || control?.voting_ends_at;
    const baseMs = currentEndIso ? new Date(currentEndIso).getTime() : nowMs;
    const nextIso = new Date(baseMs + minutesToAdd * 60000).toISOString();
    setClosesAt(toYangonDateTimeLocal(nextIso));

    setBusy(true);
    setNotice({ type: '', text: '' });
    try {
      const payload = {
        voting_starts_at: fromYangonDateTimeLocal(opensAt),
        voting_ends_at: nextIso,
      };
      const currentPublishIso = fromYangonDateTimeLocal(publishAt);
      if (
        currentPublishIso &&
        new Date(currentPublishIso).getTime() < new Date(nextIso).getTime()
      ) {
        payload.results_publish_at = nextIso;
      }
      await adminAction({
        action: 'update_control',
        token: adminToken,
        payload,
      });
      setNotice({
        type: 'success',
        text: `Added ${minutesToAdd >= 60 ? `${minutesToAdd / 60} hour` : `${minutesToAdd} minutes`} to end time.`,
      });
      await onRefresh?.(true);
    } catch (err) {
      handleError(err, 'Could not update end time.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveSchedule = async (e) => {
    e.preventDefault();
    const startsIso = fromYangonDateTimeLocal(opensAt);
    const endsIso = fromYangonDateTimeLocal(closesAt);
    const publishIso = fromYangonDateTimeLocal(publishAt);

    if (startsIso && endsIso && new Date(endsIso).getTime() <= new Date(startsIso).getTime()) {
      setNotice({ type: 'error', text: 'End time must be after start time.' });
      return;
    }
    if (publishIso && endsIso && new Date(publishIso).getTime() < new Date(endsIso).getTime()) {
      setNotice({
        type: 'error',
        text: 'Result release time must be at or after the voting end time.',
      });
      return;
    }

    setBusy(true);
    setNotice({ type: '', text: '' });
    try {
      await adminAction({
        action: 'update_control',
        token: adminToken,
        payload: {
          voting_starts_at: startsIso,
          voting_ends_at: endsIso,
          results_publish_at: publishIso,
        },
      });
      setNotice({ type: 'success', text: 'Times saved.' });
      setEditingTime(false);
      await onRefresh?.(true);
    } catch (err) {
      handleError(err, 'Could not save times.');
    } finally {
      setBusy(false);
    }
  };

  const handlePublishNow = async () => {
    if (!window.confirm('Show voting results to all students now?')) return;
    setBusy(true);
    setNotice({ type: '', text: '' });
    try {
      await adminAction({
        action: 'update_control',
        token: adminToken,
        payload: { results_published: true },
      });
      setNotice({ type: 'success', text: 'Students can now see the results.' });
      await onRefresh?.(true);
    } catch (err) {
      handleError(err, 'Could not show results.');
    } finally {
      setBusy(false);
    }
  };

  const handleHideNow = async () => {
    setBusy(true);
    setNotice({ type: '', text: '' });
    try {
      await adminAction({
        action: 'update_control',
        token: adminToken,
        payload: { results_published: false, results_publish_at: null },
      });
      setNotice({ type: 'success', text: 'Results are now hidden from students.' });
      await onRefresh?.(true);
    } catch (err) {
      handleError(err, 'Could not hide results.');
    } finally {
      setBusy(false);
    }
  };

  const handleSavePublishTime = async () => {
    const publishIso = fromYangonDateTimeLocal(publishAt);
    const endsIso = control?.voting_ends_at;
    if (publishIso && endsIso && new Date(publishIso).getTime() < new Date(endsIso).getTime()) {
      setNotice({
        type: 'error',
        text: 'Release time must be at or after the voting end time.',
      });
      return;
    }
    setBusy(true);
    setNotice({ type: '', text: '' });
    try {
      await adminAction({
        action: 'update_control',
        token: adminToken,
        payload: { results_publish_at: publishIso },
      });
      setNotice({
        type: 'success',
        text: publishIso ? 'Result release time saved.' : 'Auto-release time cleared.',
      });
      await onRefresh?.(true);
    } catch (err) {
      handleError(err, 'Could not save release time.');
    } finally {
      setBusy(false);
    }
  };

  const groupedStandings = useMemo(() => {
    const map = new Map((candidates || []).map((c) => [c.id, c]));
    return (awards || []).map((award) => {
      const rows = (results || [])
        .filter((r) => r.category === award.id)
        .map((r) => {
          const c = map.get(r.candidate_id);
          return {
            id: r.candidate_id,
            votes: Number(r.vote_count ?? r.votes ?? 0),
            number: c?.contestant_no ?? r.contestant_no ?? 1,
            name: c?.full_name ?? r.full_name ?? 'Candidate',
            section: c?.major_or_year
              ? String(c.major_or_year)
                  .replace(/\s*[·|-]?\s*\b(boy|girl|male|female)\b/i, '')
                  .trim()
              : '',
            photo: c?.photo_1_url || '/logo.jpeg',
          };
        })
        .sort((a, b) => b.votes - a.votes);

      const totalVotes = rows.reduce((sum, x) => sum + x.votes, 0);
      return { ...award, rows, totalVotes };
    });
  }, [awards, results, candidates]);

  const statusText =
    votingState === 'open'
      ? 'Voting is open'
      : votingState === 'paused'
      ? 'Voting is paused'
      : votingState === 'not_started'
      ? 'Waiting for start time'
      : votingState === 'closed'
      ? 'Voting has ended'
      : 'Times not set yet';

  const scheduleSummary =
    control?.voting_starts_at && control?.voting_ends_at
      ? `${formatYangonDateTime(control.voting_starts_at)} – ${formatYangonDateTime(
          control.voting_ends_at
        )}`
      : 'Tap "Edit Time" to set when voting opens and closes.';

  return (
    <div className="space-y-4">
      {notice.text && (
        <p
          className={`rounded-2xl border px-4 py-3 text-sm font-medium ${
            notice.type === 'error'
              ? 'border-red-200 bg-red-50 text-red-800'
              : 'border-slate-200 bg-white text-slate-800'
          }`}
        >
          {notice.text}
        </p>
      )}

      {resultsWarning && (
        <p className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600">
          {resultsWarning}
        </p>
      )}

      {/* 1. Voting Control */}
      <section className="space-y-4 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  votingState === 'open' ? 'bg-emerald-500' : 'bg-slate-400'
                }`}
              />
              <h2 className="text-base font-bold text-slate-900">{statusText}</h2>
            </div>
            <p className="text-xs text-slate-500">{scheduleSummary}</p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={handlePauseOrResume}
              className={`cursor-pointer rounded-xl px-4 py-2 text-xs font-bold transition-colors disabled:opacity-50 sm:text-sm ${
                votingOpen
                  ? 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                  : 'bg-blue-600 text-white hover:bg-blue-700'
              }`}
            >
              {busy ? 'Saving…' : votingOpen ? 'Pause Voting' : 'Resume Voting'}
            </button>

            <button
              type="button"
              onClick={() => setEditingTime((v) => !v)}
              className="cursor-pointer rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 sm:text-sm"
            >
              {editingTime ? 'Close' : 'Edit Time'}
            </button>
          </div>
        </div>

        {editingTime && (
          <form
            onSubmit={handleSaveSchedule}
            className="space-y-3 border-t border-slate-100 pt-4"
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="w-full min-w-0 space-y-1 text-xs font-semibold text-slate-600">
                <span>Start Time</span>
                <input
                  type="datetime-local"
                  value={opensAt}
                  onChange={(e) => setOpensAt(e.target.value)}
                  className="block w-full min-w-0 max-w-full rounded-xl border border-blue-200 bg-blue-50/50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500"
                />
              </label>

              <label className="w-full min-w-0 space-y-1 text-xs font-semibold text-slate-600">
                <span>End Time</span>
                <input
                  type="datetime-local"
                  value={closesAt}
                  onChange={(e) => setClosesAt(e.target.value)}
                  className="block w-full min-w-0 max-w-full rounded-xl border border-blue-200 bg-blue-50/50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {[
                  { label: '+30 min', mins: 30 },
                  { label: '+1 hour', mins: 60 },
                ].map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    disabled={busy}
                    onClick={() => handleExtend(opt.mins)}
                    className="cursor-pointer rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <button
                type="submit"
                disabled={busy}
                className="cursor-pointer rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-50 sm:text-sm"
              >
                {busy ? 'Saving…' : 'Save Times'}
              </button>
            </div>
          </form>
        )}
      </section>

      {/* 2. Share Results with Students */}
      <section className="space-y-3 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h2 className="text-base font-bold text-slate-900">
              {resultsVisible ? 'Results are public' : 'Results are hidden from students'}
            </h2>
            <p className="text-xs text-slate-500">
              {resultsVisible
                ? 'Students can see winners and vote counts on the Gallery page.'
                : control?.results_publish_at
                ? `Will open automatically at ${formatYangonDateTime(control.results_publish_at)}.`
                : 'Only admins can see the numbers below.'}
            </p>
          </div>

          {resultsVisible ? (
            <button
              type="button"
              disabled={busy}
              onClick={handleHideNow}
              className="cursor-pointer rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 disabled:opacity-50 sm:text-sm"
            >
              Hide Results
            </button>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={handlePublishNow}
              className="cursor-pointer rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-50 sm:text-sm"
            >
              Show Results Now
            </button>
          )}
        </div>

        {!resultsVisible && (
          <div className="flex flex-col gap-2.5 border-t border-slate-100 pt-3 sm:flex-row sm:items-end">
            <label className="w-full min-w-0 flex-1 space-y-1 text-xs font-semibold text-slate-600">
              <span>Or show automatically at (optional)</span>
              <input
                type="datetime-local"
                value={publishAt}
                onChange={(e) => setPublishAt(e.target.value)}
                className="block w-full min-w-0 max-w-full rounded-xl border border-blue-200 bg-blue-50/50 px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-500"
              />
            </label>
            <div className="flex shrink-0 gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={handleSavePublishTime}
                className="flex-1 cursor-pointer rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-xs font-bold text-blue-900 hover:bg-blue-100 disabled:opacity-50 sm:flex-none sm:text-sm"
              >
                Save
              </button>
              {publishAt && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setPublishAt('')}
                  className="flex-1 cursor-pointer rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 sm:flex-none sm:text-sm"
                >
                  Clear
                </button>
              )}
            </div>
          </div>
        )}
      </section>

      {/* 3. Vote Counts */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 pt-1">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium text-slate-600 sm:text-sm">
          <span className="font-bold text-slate-900">Vote Counts</span>
          {codeStats && (
            <>
              <span>{codeStats.totalVotes} votes</span>
              <span>{codeStats.votersCount} students voted</span>
              <span>{codeStats.activeCodes} active codes</span>
            </>
          )}
        </div>
        <button
          type="button"
          disabled={refreshing}
          onClick={handleRefresh}
          className="cursor-pointer rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          {refreshing ? 'Refreshing…' : 'Refresh'}
        </button>
      </div>

      {groupedStandings.length === 0 ? (
        <p className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          No awards yet.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {groupedStandings.map((item) => (
            <AwardResultsCard
              key={item.id}
              title={item.name}
              isActive={item.is_active !== false}
              rows={item.rows}
              totalVotes={item.totalVotes}
            />
          ))}
        </div>
      )}
    </div>
  );
}
