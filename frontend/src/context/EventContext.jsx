import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { checkVotingCode, fetchEventData } from '../lib/api';
import { normalizeGender } from '../helpers/awardRules';
import { getVotingState, isResultsVisible } from '../helpers/eventTime';

const EventContext = createContext(null);

function readJson(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key) || JSON.stringify(fallback));
  } catch {
    return fallback;
  }
}

function arrayToVotedMap(arr) {
  const map = {};
  if (Array.isArray(arr)) {
    for (const awardId of arr) {
      if (awardId) map[awardId] = true;
    }
  }
  return map;
}

function normalizeCandidate(c) {
  const photos = [c.photo_1_url, c.photo_2_url, c.photo_3_url].filter(Boolean);
  const rawMeta = c.major_or_year || 'Section A';
  const genderMatch = rawMeta.match(/\b(boy|girl|male|female)\b/i);
  const gender = normalizeGender(c.gender || genderMatch?.[1], c.category);
  return {
    id: c.id,
    rawCategory: String(c.category || '').toLowerCase(),
    gender,
    number: c.contestant_no,
    name: c.full_name,
    section:
      rawMeta.replace(/\s*[·|-]?\s*\b(boy|girl|male|female)\b/i, '').trim() || 'Section A',
    isPublished: c.is_published !== false,
    photos,
    image: photos[0] || '/logo.jpeg',
    photoCount: photos.length || 1,
  };
}

export function EventProvider({ children }) {
  const [control, setControl] = useState({
    voting_open: false,
    time_offset_minutes: 0,
    override_activity_id: null,
    voting_starts_at: null,
    voting_ends_at: null,
    results_publish_at: null,
    results_published: false,
  });
  const [eventItems, setEventItems] = useState([]);
  const [candidates, setCandidates] = useState([]);
  const [memorialPhotos, setMemorialPhotos] = useState([]);
  const [publishedResults, setPublishedResults] = useState([]);
  const [serverResultsVisible, setServerResultsVisible] = useState(false);
  const [resultsUnavailable, setResultsUnavailable] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Track offset between server clock and device clock so skewed phones stay accurate
  const clockOffsetRef = useRef(0);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const [awardNominees, setAwardNominees] = useState([]);
  const [awards, setAwardsState] = useState([]);

  const [passCode, setPassCodeState] = useState(() => {
    const saved = (localStorage.getItem('fw_pass_code') || '').trim().toUpperCase();
    return /^[A-Z0-9]{6}$/.test(saved) ? saved : '';
  });
  const [codeVerified, setCodeVerified] = useState(false);
  const [codeStatusError, setCodeStatusError] = useState('');
  const [votedAwards, setVotedAwards] = useState({});
  const [votedByAward, setVotedByAward] = useState({});
  const [selectedAward, setSelectedAward] = useState('');

  const [adminToken, setAdminTokenState] = useState(
    () => localStorage.getItem('fw_admin_token') || ''
  );
  const [adminUser, setAdminUserState] = useState(() => readJson('fw_admin_user', null));

  const applyServerClock = useCallback((serverNowIso) => {
    if (!serverNowIso) return;
    const srvMs = new Date(serverNowIso).getTime();
    if (Number.isFinite(srvMs)) {
      clockOffsetRef.current = srvMs - Date.now();
      setNowMs(srvMs);
    }
  }, []);

  const refresh = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        const data = await fetchEventData();
        applyServerClock(data.serverNow);
        setControl(
          data.control || {
            voting_open: false,
            time_offset_minutes: 0,
            override_activity_id: null,
            voting_starts_at: null,
            voting_ends_at: null,
            results_publish_at: null,
            results_published: false,
          }
        );
        setEventItems(Array.isArray(data.eventItems) ? data.eventItems : []);
        setCandidates(
          Array.isArray(data.candidates) ? data.candidates.map(normalizeCandidate) : []
        );

        const nextAwards = (Array.isArray(data.awards) ? data.awards : []).map((award) => ({
          ...award,
          label: award.name,
        }));
        setAwardsState(nextAwards);
        setSelectedAward((prev) => {
          if (prev && nextAwards.some((a) => a.id === prev)) return prev;
          return nextAwards[0]?.id || '';
        });

        setAwardNominees(Array.isArray(data.awardNominees) ? data.awardNominees : []);
        setMemorialPhotos(Array.isArray(data.memorialPhotos) ? data.memorialPhotos : []);
        setServerResultsVisible(Boolean(data.resultsVisible));
        setResultsUnavailable(Boolean(data.resultsUnavailable));
        setPublishedResults(
          data.resultsVisible && Array.isArray(data.publishedResults)
            ? data.publishedResults
            : []
        );
        setError('');
      } catch (err) {
        setError(err.message || 'Unable to reach event server');
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [applyServerClock]
  );

  // Validate saved code against Supabase on startup / refresh so progress syncs across devices
  const syncCodeProgress = useCallback(
    async (rawCode) => {
      const clean = String(rawCode || '').trim().toUpperCase();
      if (!clean) {
        setPassCodeState('');
        setCodeVerified(false);
        setCodeStatusError('');
        setVotedAwards({});
        setVotedByAward({});
        localStorage.removeItem('fw_pass_code');
        return { ok: false, error: '' };
      }

      if (!/^[A-Z0-9]{6}$/.test(clean)) {
        setCodeVerified(false);
        setCodeStatusError('Enter your 6-character voting code (letters and numbers only).');
        setVotedAwards({});
        setVotedByAward({});
        return {
          ok: false,
          error: 'Enter your 6-character voting code (letters and numbers only).',
        };
      }

      const res = await checkVotingCode(clean);
      if (res?.serverNow) applyServerClock(res.serverNow);

      if (!res?.ok) {
        setPassCodeState('');
        setCodeVerified(false);
        setVotedAwards({});
        setVotedByAward({});
        localStorage.removeItem('fw_pass_code');
        setCodeStatusError(res?.error || 'Invalid voting code.');
        return res;
      }

      setPassCodeState(clean);
      setCodeVerified(true);
      setCodeStatusError('');
      setVotedAwards(arrayToVotedMap(res.votedAwards));
      if (res.votedByAward && typeof res.votedByAward === 'object') {
        setVotedByAward(res.votedByAward);
      }
      localStorage.setItem('fw_pass_code', clean);
      return res;
    },
    [applyServerClock]
  );

  useEffect(() => {
    refresh(false);
    // Re-sync live event data every 12 seconds
    const syncId = setInterval(() => refresh(true), 12000);
    // 1-second tick adjusted by server clock offset
    const clockId = setInterval(() => setNowMs(Date.now() + clockOffsetRef.current), 1000);
    return () => {
      clearInterval(syncId);
      clearInterval(clockId);
    };
  }, [refresh]);

  // On mount, validate any stored code against Supabase (never trust localStorage alone)
  const initialSyncDone = useRef(false);
  useEffect(() => {
    if (initialSyncDone.current) return;
    initialSyncDone.current = true;
    const saved = (localStorage.getItem('fw_pass_code') || '').trim().toUpperCase();
    // Clean up legacy local-only progress cache so old device data never confuses users
    localStorage.removeItem('fw_voted_awards');
    localStorage.removeItem('fw_awards');
    if (saved) {
      syncCodeProgress(saved).catch(() => {});
    }
  }, [syncCodeProgress]);

  const setPassCode = useCallback((code) => {
    const clean = (code || '').trim().toUpperCase();
    setPassCodeState(clean);
    if (clean) {
      localStorage.setItem('fw_pass_code', clean);
    } else {
      localStorage.removeItem('fw_pass_code');
      setCodeVerified(false);
      setCodeStatusError('');
      setVotedAwards({});
      setVotedByAward({});
    }
  }, []);

  const applyVotedAwardsFromServer = useCallback((awardIdsOrSingle, serverVotedByAward = null, pickedCandidateId = null) => {
    if (Array.isArray(awardIdsOrSingle)) {
      setVotedAwards(arrayToVotedMap(awardIdsOrSingle));
    } else if (awardIdsOrSingle) {
      setVotedAwards((prev) => ({ ...prev, [awardIdsOrSingle]: true }));
      if (pickedCandidateId) {
        setVotedByAward((prev) => ({ ...prev, [awardIdsOrSingle]: pickedCandidateId }));
      }
    }
    if (serverVotedByAward && typeof serverVotedByAward === 'object') {
      setVotedByAward((prev) => ({ ...prev, ...serverVotedByAward }));
    }
  }, []);

  const setAdminSession = useCallback((token, user) => {
    setAdminTokenState(token || '');
    setAdminUserState(user || null);
    if (token) {
      localStorage.setItem('fw_admin_token', token);
      localStorage.setItem('fw_admin_user', JSON.stringify(user || null));
    } else {
      localStorage.removeItem('fw_admin_token');
      localStorage.removeItem('fw_admin_user');
    }
  }, []);

  const votingState = useMemo(() => getVotingState(control, nowMs), [control, nowMs]);
  const resultsVisible = useMemo(
    () => serverResultsVisible || isResultsVisible(control, nowMs),
    [serverResultsVisible, control, nowMs]
  );

  // Fetch once when scheduled publish time crosses between polls
  const fetchedForVisibleRef = useRef(false);
  useEffect(() => {
    if (resultsVisible && !serverResultsVisible && !fetchedForVisibleRef.current) {
      fetchedForVisibleRef.current = true;
      refresh(true);
    }
    if (!resultsVisible) {
      fetchedForVisibleRef.current = false;
    }
  }, [resultsVisible, serverResultsVisible, refresh]);

  const boyCandidates = useMemo(() => candidates.filter((c) => c.gender === 'male'), [candidates]);
  const girlCandidates = useMemo(
    () => candidates.filter((c) => c.gender === 'female'),
    [candidates]
  );

  const value = {
    control,
    votingState,
    resultsVisible,
    resultsUnavailable,
    publishedResults,
    eventItems,
    candidates,
    boyCandidates,
    girlCandidates,
    memorialPhotos,
    loading,
    error,
    nowMs,
    refresh,
    awards,
    awardNominees,
    passCode,
    codeVerified,
    codeStatusError,
    setPassCode,
    syncCodeProgress,
    votedAwards,
    votedByAward,
    applyVotedAwardsFromServer,
    selectedAward,
    setSelectedAward,
    adminToken,
    adminUser,
    setAdminSession,
  };

  return <EventContext.Provider value={value}>{children}</EventContext.Provider>;
}

export function useEvent() {
  const ctx = useContext(EventContext);
  if (!ctx) throw new Error('useEvent must be used inside <EventProvider>');
  return ctx;
}
