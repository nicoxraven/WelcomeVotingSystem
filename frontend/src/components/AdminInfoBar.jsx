import React, { useCallback, useEffect, useState } from 'react';
import { Navigate, useNavigate, useOutletContext } from 'react-router-dom';
import StageQueue from './StageQueue';
import LiveResults from './LiveResults';
import UploadNominee from './UploadNominee';
import AwardsManager from './AwardsManager';
import Memorial from './Memorial';
import { adminAction } from '../lib/api';
import { useEvent } from '../context/EventContext';
import { getVotingState } from '../helpers/eventTime';

const TABS = [
  { id: 'stage', label: 'Stage', icon: '/plan.svg' },
  { id: 'awards', label: 'Awards', icon: '/celebration.svg' },
  { id: 'candidates', label: 'Nominees', icon: '/vote.svg' },
  { id: 'memorial', label: 'Memorial', icon: '/gallery.svg' },
  { id: 'live', label: 'Results', icon: '/active.svg' },
];

export default function AdminInfoBar() {
  const { adminToken, setAdminSession, refresh: refreshPublic, nowMs } = useEvent();
  const { setAdminTopState } = useOutletContext() || {};
  const navigate = useNavigate();

  const [tab, setTab] = useState('stage');
  const [dashboard, setDashboard] = useState({
    control: { voting_open: false, time_offset_minutes: 0, override_activity_id: null },
    eventItems: [],
    candidates: [],
    awards: [],
    awardNominees: [],
    memorialPhotos: [],
    results: [],
    resultsVisible: false,
    resultsWarning: '',
    votedCandidateIds: [],
    codeStats: null,
    mediaStorageReady: true,
  });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleLogout = useCallback(() => {
    setAdminSession('', null);
    navigate('/login', { replace: true });
  }, [setAdminSession, navigate]);

  const loadDashboard = useCallback(
    async (silent = false) => {
      if (!adminToken) return;
      if (!silent) setLoading(true);
      setError('');
      try {
        const data = await adminAction({ action: 'get_dashboard', token: adminToken });
        setDashboard({
          control: data.control || {},
          eventItems: data.eventItems || [],
          candidates: data.candidates || [],
          awards: data.awards || [],
          awardNominees: data.awardNominees || [],
          memorialPhotos: data.memorialPhotos || [],
          results: data.results || [],
          resultsVisible: Boolean(data.resultsVisible),
          resultsWarning: data.resultsWarning || '',
          votedCandidateIds: Array.isArray(data.votedCandidateIds) ? data.votedCandidateIds : [],
          codeStats: data.codeStats || null,
          mediaStorageReady: data.mediaStorageReady !== false,
        });
        await refreshPublic(true);
      } catch (err) {
        if (err?.status === 401 || err?.status === 403) {
          handleLogout();
          return;
        }
        setError(err.message || 'Failed to load admin data');
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [adminToken, refreshPublic, handleLogout]
  );

  const handleToggleVoting = useCallback(async () => {
    setBusy(true);
    try {
      await adminAction({
        action: 'update_control',
        token: adminToken,
        payload: {
          voting_open: !dashboard.control?.voting_open,
        },
      });
      await loadDashboard(true);
    } catch (err) {
      if (err?.status === 401 || err?.status === 403) {
        handleLogout();
        return;
      }
      setError(err.message || 'Failed to toggle voting');
    } finally {
      setBusy(false);
    }
  }, [adminToken, dashboard.control?.voting_open, loadDashboard, handleLogout]);

  useEffect(() => {
    loadDashboard(false);
  }, [loadDashboard]);

  const currentVotingState = getVotingState(dashboard.control, nowMs);

  useEffect(() => {
    setAdminTopState?.({
      votingOpen: Boolean(dashboard.control?.voting_open),
      votingState: currentVotingState,
      busy,
      onToggleVoting: handleToggleVoting,
      onLogout: handleLogout,
    });
  }, [
    setAdminTopState,
    dashboard.control?.voting_open,
    currentVotingState,
    busy,
    handleToggleVoting,
    handleLogout,
  ]);

  if (!adminToken) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="space-y-4">
      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-800">
          {error}
        </div>
      )}

      {loading && dashboard.eventItems.length === 0 && dashboard.awards.length === 0 ? (
        <p className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-600">
          Loading admin dashboard…
        </p>
      ) : tab === 'stage' ? (
        <StageQueue
          admin
          items={dashboard.eventItems}
          control={dashboard.control}
          onRefresh={loadDashboard}
          onAuthError={handleLogout}
        />
      ) : tab === 'awards' ? (
        <AwardsManager
          awards={dashboard.awards}
          candidates={dashboard.candidates}
          awardNominees={dashboard.awardNominees}
          onRefresh={loadDashboard}
          onAuthError={handleLogout}
        />
      ) : tab === 'candidates' ? (
        <UploadNominee
          candidates={dashboard.candidates}
          awards={dashboard.awards}
          awardNominees={dashboard.awardNominees}
          votedCandidateIds={dashboard.votedCandidateIds}
          mediaStorageReady={dashboard.mediaStorageReady}
          onRefresh={loadDashboard}
          onAuthError={handleLogout}
        />
      ) : tab === 'memorial' ? (
        <Memorial
          photos={dashboard.memorialPhotos}
          mediaStorageReady={dashboard.mediaStorageReady}
          onRefresh={loadDashboard}
          onAuthError={handleLogout}
        />
      ) : (
        <LiveResults
          control={dashboard.control}
          awards={dashboard.awards}
          results={dashboard.results}
          candidates={dashboard.candidates}
          codeStats={dashboard.codeStats}
          resultsVisible={dashboard.resultsVisible}
          resultsWarning={dashboard.resultsWarning}
          onRefresh={loadDashboard}
          onAuthError={handleLogout}
        />
      )}

      <nav className="fixed bottom-0 left-0 z-50 h-16 w-full border-t border-blue-200 bg-blue-100/95 backdrop-blur-md">
        <ul className="mx-auto flex h-full w-full max-w-7xl items-center justify-around gap-0.5 px-1 sm:px-3">
          {TABS.map((t) => {
            const active = tab === t.id;
            return (
              <li key={t.id} className="min-w-0 flex-1">
                <button
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`mx-auto flex w-full max-w-[100px] cursor-pointer flex-col items-center justify-center rounded-xl px-1 py-1.5 text-[10px] font-bold transition-colors sm:text-xs ${
                    active
                      ? 'bg-white text-blue-700 shadow-sm'
                      : 'text-blue-900/70 hover:bg-blue-50 hover:text-blue-800'
                  }`}
                >
                  <img src={t.icon} alt="" className="h-5 w-5 shrink-0" />
                  <span className="mt-0.5 max-w-full truncate">{t.label}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
