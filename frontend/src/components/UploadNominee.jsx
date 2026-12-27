import React, { useEffect, useMemo, useRef, useState } from 'react';
import { adminAction, uploadMediaFile } from '../lib/api';
import { useEvent } from '../context/EventContext';
import {
  genderLabel,
  getAutoSelectedAwardIds,
  getAwardGenderRule,
  getEligibleAwardsForGender,
  normalizeGender,
} from '../helpers/awardRules';

function getNextNumberForGender(candidates, gender) {
  const numbers = candidates
    .filter((candidate) => candidate.gender === gender)
    .map((candidate) => Number(candidate.contestant_no) || 0);
  return (numbers.length ? Math.max(...numbers) : 0) + 1;
}

const createEmptySlot = (url = '') => ({
  url,
  previewUrl: url,
  file: null,
  status: url ? 'uploaded' : 'empty', // 'empty' | 'uploading' | 'uploaded' | 'error'
  error: '',
});

export default function UploadNominee({
  candidates = [],
  awards = [],
  awardNominees = [],
  votedCandidateIds = [],
  mediaStorageReady = true,
  onRefresh,
  onAuthError,
}) {
  const { adminToken } = useEvent();

  const [poolTab, setPoolTab] = useState('all');
  const [showForm, setShowForm] = useState(false);
  const [editingNominee, setEditingNominee] = useState(null);

  const [gender, setGender] = useState('male');
  const [contestantNo, setContestantNo] = useState(1);
  const [fullName, setFullName] = useState('');
  const [section, setSection] = useState('Section A');
  const [selectedAwardIds, setSelectedAwardIds] = useState([]);

  const [slots, setSlots] = useState([
    createEmptySlot(),
    createEmptySlot(),
    createEmptySlot(),
  ]);
  const objectUrlsRef = useRef([]);

  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState({ type: '', text: '' });
  const formRef = useRef(null);

  const scrollToForm = () => {
    requestAnimationFrame(() => {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  // Revoke any temporary preview blob URLs on unmount
  useEffect(() => {
    const urls = objectUrlsRef.current;
    return () => {
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);

  const clearBlobUrls = () => {
    objectUrlsRef.current.forEach((u) => URL.revokeObjectURL(u));
    objectUrlsRef.current = [];
  };

  const votedCandidateSet = useMemo(
    () => new Set(Array.isArray(votedCandidateIds) ? votedCandidateIds : []),
    [votedCandidateIds]
  );

  const normalized = useMemo(
    () =>
      candidates.map((candidate) => {
        const rawMeta = candidate.major_or_year || 'Section A';
        const genderMatch = rawMeta.match(/\b(boy|girl|male|female)\b/i);
        const normalizedGender = normalizeGender(
          candidate.gender || genderMatch?.[1],
          candidate.category
        );
        const stripped = rawMeta
          .replace(/\s*[·|-]?\s*\b(boy|girl|male|female)\b/i, '')
          .trim();
        return {
          ...candidate,
          gender: normalizedGender,
          cleanSection: stripped === 'Section B' ? 'Section B' : 'Section A',
        };
      }),
    [candidates]
  );

  const awardsByCandidate = useMemo(() => {
    const awardLookup = new Map(awards.map((a) => [a.id, a]));
    const map = new Map();
    for (const row of awardNominees) {
      if (!map.has(row.candidate_id)) map.set(row.candidate_id, []);
      const award = awardLookup.get(row.award_id);
      if (award) map.get(row.candidate_id).push(award);
    }
    return map;
  }, [awards, awardNominees]);

  const handleError = (error, fallback) => {
    if (error?.status === 401 || error?.status === 403) {
      onAuthError?.();
      return;
    }
    setStatusMsg({ type: 'error', text: error?.message || fallback });
  };

  const openCreateForm = () => {
    clearBlobUrls();
    const defaultGender = poolTab === 'female' ? 'female' : 'male';
    setEditingNominee(null);
    setGender(defaultGender);
    setContestantNo(getNextNumberForGender(normalized, defaultGender));
    setFullName('');
    setSection('Section A');
    // Auto-select matching gender awards (e.g. Boy -> King & Prince, Girl -> Queen & Princess)
    setSelectedAwardIds(getAutoSelectedAwardIds(awards, defaultGender));
    setSlots([createEmptySlot(), createEmptySlot(), createEmptySlot()]);
    setStatusMsg({ type: '', text: '' });
    setShowForm(true);
    scrollToForm();
  };

  const openEditForm = (nominee) => {
    clearBlobUrls();
    const assigned = (awardsByCandidate.get(nominee.id) || []).map((a) => a.id);
    setEditingNominee(nominee);
    setGender(nominee.gender || 'male');
    setContestantNo(nominee.contestant_no || 1);
    setFullName(nominee.full_name || '');
    setSection(nominee.cleanSection === 'Section B' ? 'Section B' : 'Section A');
    // Keep existing assigned awards; filter out any mismatched gender awards
    const validExisting = assigned.filter((id) => {
      const award = awards.find((a) => a.id === id);
      if (!award) return false;
      const rule = getAwardGenderRule(award);
      return rule === 'any' || rule === (nominee.gender || 'male');
    });
    setSelectedAwardIds(validExisting);
    setSlots([
      createEmptySlot(nominee.photo_1_url || ''),
      createEmptySlot(nominee.photo_2_url || ''),
      createEmptySlot(nominee.photo_3_url || ''),
    ]);
    setStatusMsg({ type: '', text: '' });
    setShowForm(true);
    scrollToForm();
  };

  const closeForm = () => {
    clearBlobUrls();
    setShowForm(false);
    setEditingNominee(null);
    setSelectedAwardIds([]);
    setSlots([createEmptySlot(), createEmptySlot(), createEmptySlot()]);
  };

  const handleGenderChange = (nextGender) => {
    setGender(nextGender);
    if (!editingNominee) {
      setContestantNo(getNextNumberForGender(normalized, nextGender));
    }
    // Keep any checked 'any'-gender awards (like Most Popular) and auto-switch gender awards
    setSelectedAwardIds((prev) => {
      const keptAny = prev.filter((id) => {
        const award = awards.find((a) => a.id === id);
        return award && getAwardGenderRule(award) === 'any';
      });
      const autoMatched = getAutoSelectedAwardIds(awards, nextGender);
      return Array.from(new Set([...autoMatched, ...keptAny]));
    });
  };

  const uploadSingleSlot = async (index, file, previewUrl) => {
    setSlots((prev) =>
      prev.map((slot, i) =>
        i === index
          ? { ...slot, file, previewUrl, status: 'uploading', error: '' }
          : slot
      )
    );

    try {
      const result = await uploadMediaFile({
        file,
        folder: 'candidates',
        token: adminToken,
      });

      setSlots((prev) =>
        prev.map((slot, i) =>
          i === index
            ? {
                url: result.url,
                previewUrl, // keep instant local preview while also saving server url
                file: null,
                status: 'uploaded',
                error: '',
              }
            : slot
        )
      );
      return result.url;
    } catch (error) {
      if (error?.status === 401 || error?.status === 403) {
        onAuthError?.();
        return null;
      }
      setSlots((prev) =>
        prev.map((slot, i) =>
          i === index
            ? {
                ...slot,
                file,
                previewUrl,
                status: 'error',
                error: error?.message || 'Upload failed. Please try again.',
              }
            : slot
        )
      );
      return null;
    }
  };

  const handleFileSelect = (index, file) => {
    if (!file) return;
    const localPreview = URL.createObjectURL(file);
    objectUrlsRef.current.push(localPreview);
    uploadSingleSlot(index, file, localPreview);
  };

  const handleRetrySlot = (index) => {
    const slot = slots[index];
    if (!slot?.file) return;
    uploadSingleSlot(index, slot.file, slot.previewUrl);
  };

  const handleRemoveSlot = (index) => {
    setSlots((prev) =>
      prev.map((slot, i) => (i === index ? createEmptySlot() : slot))
    );
  };

  const handleSlotUrlPaste = (index, value) => {
    const trimmed = value;
    setSlots((prev) =>
      prev.map((slot, i) =>
        i === index
          ? {
              url: trimmed,
              previewUrl: trimmed.trim(),
              file: null,
              status: trimmed.trim() ? 'uploaded' : 'empty',
              error: '',
            }
          : slot
      )
    );
  };

  const eligibleAwards = useMemo(
    () => getEligibleAwardsForGender(awards, gender),
    [awards, gender]
  );

  const toggleAward = (awardId) => {
    setSelectedAwardIds((prev) =>
      prev.includes(awardId) ? prev.filter((id) => id !== awardId) : [...prev, awardId]
    );
  };

  const isAnyUploading = slots.some((s) => s.status === 'uploading');

  const handleSaveNominee = async (e) => {
    e.preventDefault();
    if (!adminToken) {
      onAuthError?.();
      return;
    }
    if (!fullName.trim()) {
      setStatusMsg({ type: 'error', text: 'Enter the nominee full name.' });
      return;
    }
    const number = Number(contestantNo);
    if (!Number.isInteger(number) || number < 1) {
      setStatusMsg({ type: 'error', text: 'Enter a valid contestant number.' });
      return;
    }
    if (isAnyUploading) {
      setStatusMsg({ type: 'info', text: 'Please wait for photos to finish uploading.' });
      return;
    }

    const failedSlotIndex = slots.findIndex((s) => s.status === 'error');
    if (failedSlotIndex !== -1) {
      setStatusMsg({
        type: 'error',
        text: `Photo ${failedSlotIndex + 1} failed to upload. Please tap Retry or Remove before saving.`,
      });
      return;
    }

    setSaving(true);
    setStatusMsg({ type: '', text: '' });

    const payload = {
      gender,
      contestant_no: number,
      full_name: fullName.trim(),
      major_or_year: `${section === 'Section B' ? 'Section B' : 'Section A'} · ${genderLabel(gender)}`,
      photo_1_url: slots[0].url.trim() || null,
      photo_2_url: slots[1].url.trim() || null,
      photo_3_url: slots[2].url.trim() || null,
      is_published: editingNominee ? editingNominee.is_published !== false : true,
      award_ids: selectedAwardIds,
    };

    try {
      if (editingNominee) {
        await adminAction({
          action: 'update_candidate',
          token: adminToken,
          payload: { ...payload, id: editingNominee.id },
        });
      } else {
        await adminAction({
          action: 'add_candidate',
          token: adminToken,
          payload,
        });
      }

      const awardNote =
        selectedAwardIds.length === 0
          ? ' (Saved, but not assigned to any award yet so they will not appear on the ballot until assigned.)'
          : '';
      closeForm();
      await onRefresh?.(true);
      setStatusMsg({
        type: selectedAwardIds.length === 0 ? 'info' : 'success',
        text: `${editingNominee ? 'Nominee updated' : 'Nominee added'}.${awardNote}`,
      });
    } catch (error) {
      handleError(error, 'Failed to save nominee.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteOrArchive = async (nominee) => {
    if (!adminToken) return;
    const hasVotes = votedCandidateSet.has(nominee.id);

    const confirmText = hasVotes
      ? `"${nominee.full_name}" already has vote(s). Permanently delete this nominee AND their vote(s)? This cannot be undone.`
      : `Permanently delete "${nominee.full_name}"? This cannot be undone.`;

    if (!window.confirm(confirmText)) return;

    setStatusMsg({ type: '', text: '' });
    try {
      const result = await adminAction({
        action: 'delete_candidate',
        token: adminToken,
        payload: { id: nominee.id, force: hasVotes },
      });

      if (result?.needsForceConfirm) {
        const confirmForce = window.confirm(
          `${result.message || 'This nominee has existing votes.'}\n\nClick OK to permanently delete them and those votes.`
        );
        if (!confirmForce) return;
        const forced = await adminAction({
          action: 'delete_candidate',
          token: adminToken,
          payload: { id: nominee.id, force: true },
        });
        setStatusMsg({
          type: 'success',
          text: forced?.message || 'Nominee permanently deleted.',
        });
      } else {
        setStatusMsg({
          type: 'success',
          text: result?.message || 'Nominee permanently deleted.',
        });
      }
      await onRefresh?.(true);
    } catch (error) {
      handleError(error, 'Failed to delete nominee.');
    }
  };

  const handleDeleteAllNominees = async () => {
    if (candidates.length === 0) return;
    if (
      !window.confirm(
        `Permanently delete ALL ${candidates.length} nominee(s)? This cannot be undone.`
      )
    ) {
      return;
    }

    setSaving(true);
    setStatusMsg({ type: '', text: '' });
    try {
      const res = await adminAction({
        action: 'delete_all_candidates',
        token: adminToken,
      });

      if (res?.needsForceConfirm) {
        const confirmForce = window.confirm(
          `${res.message}\n\nClick OK to permanently delete all nominees and votes.`
        );
        if (!confirmForce) return;
        const forced = await adminAction({
          action: 'delete_all_candidates',
          token: adminToken,
          payload: { force: true },
        });
        setStatusMsg({ type: 'success', text: forced?.message || 'All nominees deleted.' });
      } else {
        setStatusMsg({ type: 'success', text: res?.message || 'All nominees deleted.' });
      }
      closeForm();
      await onRefresh?.(true);
    } catch (error) {
      handleError(error, 'Failed to delete all nominees.');
    } finally {
      setSaving(false);
    }
  };

  const handleRestore = async (nominee) => {
    try {
      await adminAction({
        action: 'update_candidate',
        token: adminToken,
        payload: {
          id: nominee.id,
          gender: nominee.gender,
          contestant_no: nominee.contestant_no,
          full_name: nominee.full_name,
          major_or_year: `${nominee.cleanSection} · ${genderLabel(nominee.gender)}`,
          is_published: true,
        },
      });
      setStatusMsg({ type: 'success', text: `"${nominee.full_name}" restored.` });
      await onRefresh?.(true);
    } catch (error) {
      handleError(error, 'Failed to restore nominee.');
    }
  };

  const activePool = normalized.filter((candidate) => candidate.is_published !== false);
  const boys = activePool.filter((candidate) => candidate.gender === 'male');
  const girls = activePool.filter((candidate) => candidate.gender === 'female');
  const archived = normalized.filter((candidate) => candidate.is_published === false);

  const visibleList =
    poolTab === 'male'
      ? boys
      : poolTab === 'female'
      ? girls
      : poolTab === 'archived'
      ? archived
      : activePool;

  return (
    <div className="space-y-4">
      {!mediaStorageReady && (
        <div className="rounded-2xl border border-slate-300 bg-slate-100 px-4 py-3 text-xs font-medium text-slate-700">
          Photo upload is not finished setting up yet. Please ask the developer to add{' '}
          <code className="font-semibold">SUPABASE_SERVICE_ROLE_KEY</code> in server settings.
        </div>
      )}

      {/* Filters and primary button */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {[
            { id: 'all', label: `All (${activePool.length})` },
            { id: 'male', label: `Boys (${boys.length})` },
            { id: 'female', label: `Girls (${girls.length})` },
            ...(archived.length > 0
              ? [{ id: 'archived', label: `Hidden (${archived.length})` }]
              : []),
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setPoolTab(tab.id)}
              className={`shrink-0 cursor-pointer rounded-xl px-3.5 py-2 text-xs font-semibold sm:text-sm ${
                poolTab === tab.id
                  ? 'bg-blue-600 text-white'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {candidates.length > 0 && (
            <button
              type="button"
              disabled={saving}
              onClick={handleDeleteAllNominees}
              className="cursor-pointer rounded-xl border border-red-200 bg-white px-3.5 py-2 text-xs font-bold text-red-700 hover:bg-red-50 disabled:opacity-50 sm:text-sm"
            >
              Delete All
            </button>
          )}
          <button
            type="button"
            onClick={openCreateForm}
            className="cursor-pointer rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 sm:text-sm"
          >
            + Add Nominee
          </button>
        </div>
      </div>

      {statusMsg.text && (
        <p
          className={`rounded-2xl border px-4 py-3 text-sm font-medium ${
            statusMsg.type === 'error'
              ? 'border-red-200 bg-red-50 text-red-800'
              : 'border-slate-200 bg-white text-slate-800'
          }`}
        >
          {statusMsg.text}
        </p>
      )}

      {/* Add / Edit form */}
      {showForm && (
        <form
          ref={formRef}
          onSubmit={handleSaveNominee}
          className="scroll-mt-24 space-y-5 rounded-3xl border border-blue-200 bg-white p-4 shadow-sm sm:p-6"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-lg font-bold text-slate-900">
              {editingNominee ? 'Edit Nominee' : 'Add Nominee'}
            </h3>

            <button
              type="button"
              onClick={closeForm}
              className="cursor-pointer rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Gender</label>
              <select
                value={gender}
                onChange={(e) => handleGenderChange(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-medium text-slate-900 outline-none focus:border-blue-500"
              >
                <option value="male">Boy</option>
                <option value="female">Girl</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Contestant Number
              </label>
              <input
                type="number"
                min="1"
                required
                value={contestantNo}
                onChange={(e) => setContestantNo(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Full Name</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Enter full name"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Section</label>
              <select
                value={section}
                onChange={(e) => setSection(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-medium text-slate-900 outline-none focus:border-blue-500"
              >
                <option value="Section A">Section A</option>
                <option value="Section B">Section B</option>
              </select>
            </div>
          </div>

          {/* Award Assignments (auto-filtered by gender) */}
          {eligibleAwards.length > 0 && (
            <div className="space-y-2">
              <div>
                <h4 className="text-sm font-bold text-slate-900">
                  Awards for {gender === 'female' ? 'Girls' : 'Boys'}
                </h4>
                <p className="text-xs text-slate-500">
                  Matching awards are selected automatically based on gender. You can change them below.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {eligibleAwards.map((award) => {
                  const checked = selectedAwardIds.includes(award.id);
                  return (
                    <label
                      key={award.id}
                      className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                        checked
                          ? 'border-blue-600 bg-blue-50 text-blue-900'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleAward(award.id)}
                        className="accent-blue-600"
                      />
                      <span>
                        {award.name}
                        {!award.is_active ? ' (Hidden)' : ''}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          {/* Photos with instant preview & per-slot feedback */}
          <div className="space-y-2">
            <div>
              <h4 className="text-sm font-bold text-slate-900">Photos (up to 3)</h4>
              <p className="text-xs text-slate-500">
                Choose photos from your device. A preview will appear right away while uploading.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {slots.map((slot, index) => {
                const hasPreview = Boolean(slot.previewUrl);
                return (
                  <div
                    key={index}
                    className="flex flex-col gap-2 rounded-2xl border border-slate-200 bg-slate-50/70 p-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-700">
                        Photo {index + 1}
                      </span>
                      {slot.status === 'uploaded' && (
                        <span className="text-[11px] font-semibold text-blue-700">
                          Ready
                        </span>
                      )}
                      {slot.status === 'uploading' && (
                        <span className="text-[11px] font-semibold text-slate-500">
                          Uploading…
                        </span>
                      )}
                      {slot.status === 'error' && (
                        <span className="text-[11px] font-semibold text-red-600">
                          Failed
                        </span>
                      )}
                    </div>

                    {/* Preview Frame */}
                    <div className="relative aspect-[3/4] w-full overflow-hidden rounded-xl border border-slate-200 bg-white">
                      {hasPreview ? (
                        <img
                          src={slot.previewUrl}
                          alt={`Photo ${index + 1} preview`}
                          onError={(e) => {
                            e.currentTarget.onerror = null;
                            e.currentTarget.src = '/logo.jpeg';
                          }}
                          className={`h-full w-full object-cover object-top transition-opacity ${
                            slot.status === 'uploading' ? 'opacity-60' : 'opacity-100'
                          }`}
                        />
                      ) : (
                        <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-slate-400">
                          <img src="/gallery.svg" alt="" className="h-7 w-7 opacity-40" />
                          <span className="text-xs font-medium">No photo</span>
                        </div>
                      )}

                      {slot.status === 'uploading' && (
                        <div className="absolute inset-0 flex items-center justify-center bg-white/55">
                          <span className="rounded-full bg-slate-900/80 px-3 py-1 text-xs font-semibold text-white">
                            Uploading…
                          </span>
                        </div>
                      )}
                    </div>

                    {slot.error && (
                      <p className="rounded-lg bg-red-50 px-2.5 py-1.5 text-[11px] font-medium text-red-700">
                        {slot.error}
                      </p>
                    )}

                    <div className="flex gap-1.5">
                      <label className="inline-flex flex-1 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100">
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/gif"
                          disabled={slot.status === 'uploading'}
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            e.target.value = '';
                            if (file) handleFileSelect(index, file);
                          }}
                          className="hidden"
                        />
                        <span>
                          {slot.status === 'uploading'
                            ? 'Uploading…'
                            : hasPreview
                            ? 'Change'
                            : 'Choose Photo'}
                        </span>
                      </label>

                      {slot.status === 'error' && slot.file && (
                        <button
                          type="button"
                          onClick={() => handleRetrySlot(index)}
                          className="cursor-pointer rounded-xl bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                        >
                          Retry
                        </button>
                      )}

                      {hasPreview && slot.status !== 'uploading' && (
                        <button
                          type="button"
                          onClick={() => handleRemoveSlot(index)}
                          className="cursor-pointer rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-600 hover:bg-red-50 hover:text-red-700"
                        >
                          Remove
                        </button>
                      )}
                    </div>

                    <input
                      type="text"
                      value={slot.url}
                      onChange={(e) => handleSlotUrlPaste(index, e.target.value)}
                      placeholder="Or paste image link"
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] text-slate-700 outline-none focus:border-blue-500"
                    />
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={closeForm}
              className="cursor-pointer rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || isAnyUploading}
              className="cursor-pointer rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {saving
                ? 'Saving…'
                : isAnyUploading
                ? 'Uploading Photos…'
                : editingNominee
                ? 'Save Changes'
                : 'Save Nominee'}
            </button>
          </div>
        </form>
      )}

      {/* Candidate cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {visibleList.map((nominee) => {
          const photos = [
            nominee.photo_1_url,
            nominee.photo_2_url,
            nominee.photo_3_url,
          ].filter(Boolean);
          const assignedAwards = awardsByCandidate.get(nominee.id) || [];
          const isArchived = nominee.is_published === false;
          const hasVotes = votedCandidateSet.has(nominee.id);

          return (
            <article
              key={nominee.id}
              className="space-y-3 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <div className="flex items-center gap-3">
                <span className="rounded-xl bg-slate-100 px-3 py-1 text-sm font-bold text-slate-800">
                  #{String(nominee.contestant_no || 1).padStart(2, '0')}
                </span>

                <div className="min-w-0 flex-1">
                  <p className="truncate text-base font-bold text-slate-900">
                    {nominee.full_name}
                  </p>
                  <p className="text-xs font-medium text-slate-500">
                    {nominee.cleanSection} · {genderLabel(nominee.gender)}
                    {isArchived ? ' · Archived' : ''}
                  </p>
                </div>
              </div>

              {assignedAwards.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {assignedAwards.map((award) => (
                    <span
                      key={award.id}
                      className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-700"
                    >
                      {award.name}
                    </span>
                  ))}
                </div>
              ) : (
                !isArchived && (
                  <p className="text-xs font-medium text-slate-500">
                    Not assigned to any award yet.
                  </p>
                )
              )}

              {photos.length > 0 ? (
                <div className="grid grid-cols-3 gap-2">
                  {photos.map((photo, index) => (
                    <img
                      key={index}
                      src={photo}
                      alt={`${nominee.full_name} photo ${index + 1}`}
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = '/logo.jpeg';
                      }}
                      className="aspect-[3/4] w-full rounded-xl border border-slate-100 object-cover object-top"
                    />
                  ))}
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 py-4 text-center text-xs text-slate-400">
                  No photos uploaded
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                {isArchived ? (
                  <>
                    <button
                      type="button"
                      onClick={() => handleRestore(nominee)}
                      className="cursor-pointer rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                    >
                      Restore
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteOrArchive(nominee)}
                      className="cursor-pointer rounded-xl border border-red-200 bg-white px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50"
                    >
                      {hasVotes ? 'Delete (+ votes)' : 'Delete Permanently'}
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => openEditForm(nominee)}
                      className="cursor-pointer rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteOrArchive(nominee)}
                      className="cursor-pointer rounded-xl border border-red-200 bg-white px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50"
                    >
                      Delete
                    </button>
                  </>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {visibleList.length === 0 && (
        <p className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          No nominees in this list yet.
        </p>
      )}
    </div>
  );
}
