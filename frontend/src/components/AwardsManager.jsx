import React, { useMemo, useState } from 'react';
import { adminAction } from '../lib/api';
import { useEvent } from '../context/EventContext';
import {
  genderLabel,
  getAwardGenderLabel,
  getAwardGenderRule,
  normalizeGender,
} from '../helpers/awardRules';

export default function AwardsManager({
  awards = [],
  candidates = [],
  awardNominees = [],
  onRefresh,
  onAuthError,
}) {
  const { adminToken } = useEvent();

  const [newName, setNewName] = useState('');
  const [newGender, setNewGender] = useState('any');
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState({ type: '', text: '' });

  const [editingAwardId, setEditingAwardId] = useState(null);
  const [editName, setEditName] = useState('');
  const [editGender, setEditGender] = useState('any');

  // Nominee assignment drawer state
  const [assigningAwardId, setAssigningAwardId] = useState(null);
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [filterGender, setFilterGender] = useState('all');

  const publishedCandidates = useMemo(
    () =>
      candidates
        .filter((c) => c.is_published !== false)
        .map((c) => ({
          ...c,
          normalizedGender: normalizeGender(c.gender, c.category),
        })),
    [candidates]
  );

  const nomineeMapByAward = useMemo(() => {
    const map = new Map();
    for (const row of awardNominees) {
      if (!map.has(row.award_id)) map.set(row.award_id, new Set());
      map.get(row.award_id).add(row.candidate_id);
    }
    return map;
  }, [awardNominees]);

  const reportError = (err, fallback) => {
    if (err?.status === 401 || err?.status === 403) {
      onAuthError?.();
      return;
    }
    setStatusMsg({ type: 'error', text: err?.message || fallback });
  };

  const handleAddAward = async (e) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) {
      setStatusMsg({ type: 'error', text: 'Enter an award name.' });
      return;
    }

    setSaving(true);
    setStatusMsg({ type: '', text: '' });
    try {
      await adminAction({
        action: 'add_award',
        token: adminToken,
        payload: {
          name: trimmed,
          target_gender: newGender,
          sort_order: awards.length + 1,
          is_active: true,
        },
      });
      setNewName('');
      setNewGender('any');
      setStatusMsg({ type: 'success', text: `Award "${trimmed}" created.` });
      await onRefresh?.();
    } catch (err) {
      reportError(err, 'Failed to add award.');
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (award) => {
    setEditingAwardId(award.id);
    setEditName(award.name || '');
    setEditGender(getAwardGenderRule(award));
    setAssigningAwardId(null);
  };

  const handleSaveEdit = async (award) => {
    const trimmed = editName.trim();
    if (!trimmed) {
      setStatusMsg({ type: 'error', text: 'Award name cannot be empty.' });
      return;
    }
    setSaving(true);
    setStatusMsg({ type: '', text: '' });
    try {
      await adminAction({
        action: 'update_award',
        token: adminToken,
        payload: {
          id: award.id,
          name: trimmed,
          target_gender: editGender,
        },
      });
      setEditingAwardId(null);
      setStatusMsg({ type: 'success', text: 'Award updated.' });
      await onRefresh?.();
    } catch (err) {
      reportError(err, 'Failed to update award.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (award) => {
    setSaving(true);
    setStatusMsg({ type: '', text: '' });
    try {
      await adminAction({
        action: 'update_award',
        token: adminToken,
        payload: {
          id: award.id,
          is_active: !award.is_active,
        },
      });
      setStatusMsg({
        type: 'success',
        text: `${award.name} ${award.is_active ? 'deactivated' : 'activated'}.`,
      });
      await onRefresh?.();
    } catch (err) {
      reportError(err, 'Failed to update award status.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAward = async (award) => {
    const confirmed = window.confirm(
      `Remove "${award.name}"? If it already has nominees or votes, it will be safely deactivated instead.`
    );
    if (!confirmed) return;

    setSaving(true);
    setStatusMsg({ type: '', text: '' });
    try {
      const res = await adminAction({
        action: 'delete_award',
        token: adminToken,
        payload: { id: award.id },
      });
      setStatusMsg({
        type: res?.deactivated ? 'info' : 'success',
        text: res?.message || `Award "${award.name}" removed.`,
      });
      await onRefresh?.();
    } catch (err) {
      reportError(err, 'Failed to remove award.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAllAwards = async () => {
    if (awards.length === 0) return;
    if (
      !window.confirm(
        `Permanently delete ALL ${awards.length} award(s) and their nominee assignments?`
      )
    ) {
      return;
    }

    setSaving(true);
    setStatusMsg({ type: '', text: '' });
    try {
      const res = await adminAction({
        action: 'delete_all_awards',
        token: adminToken,
      });

      if (res?.needsForceConfirm) {
        const confirmForce = window.confirm(
          `${res.message}\n\nClick OK to permanently delete all awards and votes.`
        );
        if (!confirmForce) return;
        const forced = await adminAction({
          action: 'delete_all_awards',
          token: adminToken,
          payload: { force: true },
        });
        setStatusMsg({ type: 'success', text: forced?.message || 'All awards deleted.' });
      } else {
        setStatusMsg({ type: 'success', text: res?.message || 'All awards deleted.' });
      }
      setAssigningAwardId(null);
      setEditingAwardId(null);
      await onRefresh?.();
    } catch (err) {
      reportError(err, 'Failed to delete all awards.');
    } finally {
      setSaving(false);
    }
  };

  const openAssignPanel = (award) => {
    const currentSet = nomineeMapByAward.get(award.id) || new Set();
    const rule = getAwardGenderRule(award);
    setAssigningAwardId(award.id);
    setSelectedIds(new Set(currentSet));
    // Auto-focus on matching gender (e.g. King/Prince -> Boys, Queen/Princess -> Girls)
    setFilterGender(rule === 'male' ? 'male' : rule === 'female' ? 'female' : 'all');
    setEditingAwardId(null);
    setStatusMsg({ type: '', text: '' });
  };

  const toggleCandidateSelection = (candidateId) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(candidateId)) next.delete(candidateId);
      else next.add(candidateId);
      return next;
    });
  };

  const handleSaveNominees = async (award) => {
    setSaving(true);
    setStatusMsg({ type: '', text: '' });
    try {
      await adminAction({
        action: 'set_award_nominees',
        token: adminToken,
        payload: {
          award_id: award.id,
          candidate_ids: Array.from(selectedIds),
        },
      });
      setStatusMsg({
        type: 'success',
        text: `Saved ${selectedIds.size} nominee(s) for ${award.name}.`,
      });
      setAssigningAwardId(null);
      await onRefresh?.();
    } catch (err) {
      reportError(err, 'Failed to save nominee assignments.');
    } finally {
      setSaving(false);
    }
  };

  const filteredCandidates = useMemo(() => {
    if (filterGender === 'male') {
      return publishedCandidates.filter((c) => c.normalizedGender === 'male');
    }
    if (filterGender === 'female') {
      return publishedCandidates.filter((c) => c.normalizedGender === 'female');
    }
    if (filterGender === 'selected') {
      return publishedCandidates.filter((c) => selectedIds.has(c.id));
    }
    return publishedCandidates;
  }, [publishedCandidates, filterGender, selectedIds]);

  return (
    <div className="space-y-4">
      {/* Create Award Form */}
      <form
        onSubmit={handleAddAward}
        className="space-y-3 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Awards</h2>
            <p className="text-xs text-slate-500">
              Add awards and choose whether each award is for All, Boys, or Girls.
            </p>
          </div>
          {awards.length > 0 && (
            <button
              type="button"
              disabled={saving}
              onClick={handleDeleteAllAwards}
              className="shrink-0 cursor-pointer rounded-xl border border-red-200 bg-white px-3 py-1.5 text-xs font-bold text-red-700 hover:bg-red-50 disabled:opacity-50 sm:text-sm"
            >
              Delete All
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-6">
          <label className="space-y-1 text-xs font-semibold text-slate-600 sm:col-span-3">
            <span>Award Name</span>
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. Master, Most Popular"
              className="w-full rounded-xl border border-blue-200 bg-blue-50/50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500"
            />
          </label>

          <label className="space-y-1 text-xs font-semibold text-slate-600 sm:col-span-1">
            <span>For</span>
            <select
              value={newGender}
              onChange={(e) => setNewGender(e.target.value)}
              className="w-full rounded-xl border border-blue-200 bg-blue-50/50 px-3 py-2 text-sm font-semibold text-slate-900 outline-none focus:border-blue-500"
            >
              <option value="any">All</option>
              <option value="male">Boys</option>
              <option value="female">Girls</option>
            </select>
          </label>

          <div className="flex items-end sm:col-span-2">
            <button
              type="submit"
              disabled={saving}
              className="w-full cursor-pointer rounded-xl bg-sky-500 px-4 py-2 text-sm font-bold text-white hover:bg-sky-600 disabled:opacity-60"
            >
              {saving ? 'Saving…' : '+ Add Award'}
            </button>
          </div>
        </div>
      </form>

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

      {/* Awards List */}
      {awards.length === 0 ? (
        <p className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          No awards created yet. Add your first award above.
        </p>
      ) : (
        <div className="space-y-3">
          {awards.map((award) => {
            const assignedSet = nomineeMapByAward.get(award.id) || new Set();
            const isEditing = editingAwardId === award.id;
            const isAssigning = assigningAwardId === award.id;

            return (
              <section
                key={award.id}
                className={`space-y-3 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 ${
                  award.is_active ? '' : 'opacity-75'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    {isEditing ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          className="min-w-[180px] flex-1 rounded-xl border border-blue-300 bg-blue-50 px-3 py-1.5 text-sm font-bold text-slate-900 outline-none"
                        />
                        <select
                          value={editGender}
                          onChange={(e) => setEditGender(e.target.value)}
                          aria-label="Eligible gender"
                          className="rounded-xl border border-blue-300 bg-blue-50 px-3 py-1.5 text-sm font-semibold text-slate-900 outline-none"
                        >
                          <option value="any">All</option>
                          <option value="male">Boys</option>
                          <option value="female">Girls</option>
                        </select>
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => handleSaveEdit(award)}
                          className="cursor-pointer rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-700"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingAwardId(null)}
                          className="cursor-pointer rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-extrabold text-slate-900 sm:text-lg">
                          {award.name}
                        </h3>
                        <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700">
                          {getAwardGenderLabel(award)}
                        </span>
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                          {award.is_active ? 'Active' : 'Hidden'}
                        </span>
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                          {assignedSet.size}{' '}
                          {assignedSet.size === 1 ? 'nominee' : 'nominees'}
                        </span>
                      </div>
                    )}
                  </div>

                  {!isEditing && (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          isAssigning ? setAssigningAwardId(null) : openAssignPanel(award)
                        }
                        className={`cursor-pointer rounded-xl px-3 py-1.5 text-xs font-semibold ${
                          isAssigning
                            ? 'bg-blue-600 text-white'
                            : 'border border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
                        }`}
                      >
                        {isAssigning ? 'Close' : 'Nominees'}
                      </button>

                      <button
                        type="button"
                        onClick={() => startEdit(award)}
                        className="cursor-pointer rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Edit
                      </button>

                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => handleToggleActive(award)}
                        className="cursor-pointer rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        {award.is_active ? 'Hide' : 'Show'}
                      </button>

                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => handleDeleteAward(award)}
                        className="cursor-pointer rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50"
                      >
                        Delete
                      </button>
                    </div>
                  )}
                </div>

                {/* Inline Nominee Assignment Picker */}
                {isAssigning && (
                  <div className="space-y-3 border-t border-slate-100 pt-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap gap-1.5">
                        {(() => {
                          const rule = getAwardGenderRule(award);
                          const boyCount = publishedCandidates.filter(
                            (c) => c.normalizedGender === 'male'
                          ).length;
                          const girlCount = publishedCandidates.filter(
                            (c) => c.normalizedGender === 'female'
                          ).length;
                          const tabs =
                            rule === 'male'
                              ? [
                                  { id: 'male', label: `Boys (${boyCount})` },
                                  { id: 'selected', label: `Selected (${selectedIds.size})` },
                                ]
                              : rule === 'female'
                              ? [
                                  { id: 'female', label: `Girls (${girlCount})` },
                                  { id: 'selected', label: `Selected (${selectedIds.size})` },
                                ]
                              : [
                                  { id: 'all', label: `All (${publishedCandidates.length})` },
                                  { id: 'male', label: `Boys (${boyCount})` },
                                  { id: 'female', label: `Girls (${girlCount})` },
                                  { id: 'selected', label: `Selected (${selectedIds.size})` },
                                ];
                          return tabs;
                        })().map((tab) => (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setFilterGender(tab.id)}
                            className={`cursor-pointer rounded-lg px-2.5 py-1 text-xs font-bold ${
                              filterGender === tab.id
                                ? 'bg-blue-600 text-white'
                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                            }`}
                          >
                            {tab.label}
                          </button>
                        ))}
                      </div>

                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedIds((prev) => {
                              const next = new Set(prev);
                              filteredCandidates.forEach((c) => next.add(c.id));
                              return next;
                            })
                          }
                          className="cursor-pointer rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-bold text-slate-700 hover:bg-slate-50"
                        >
                          Select Shown
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedIds((prev) => {
                              const next = new Set(prev);
                              filteredCandidates.forEach((c) => next.delete(c.id));
                              return next;
                            })
                          }
                          className="cursor-pointer rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-bold text-slate-700 hover:bg-slate-50"
                        >
                          Clear Shown
                        </button>
                      </div>
                    </div>

                    {filteredCandidates.length === 0 ? (
                      <p className="rounded-xl bg-slate-50 p-4 text-center text-xs text-slate-500">
                        No published candidates match this filter.
                      </p>
                    ) : (
                      <div className="grid max-h-80 grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
                        {filteredCandidates.map((cand) => {
                          const checked = selectedIds.has(cand.id);
                          return (
                            <label
                              key={cand.id}
                              className={`flex cursor-pointer items-center gap-2.5 rounded-2xl border p-2.5 transition-colors ${
                                checked
                                  ? 'border-blue-400 bg-blue-50'
                                  : 'border-slate-200 bg-slate-50/50 hover:bg-slate-50'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleCandidateSelection(cand.id)}
                                className="h-4 w-4 accent-blue-600"
                              />
                              <img
                                src={cand.photo_1_url || '/logo.jpeg'}
                                alt={cand.full_name}
                                onError={(e) => {
                                  e.currentTarget.onerror = null;
                                  e.currentTarget.src = '/logo.jpeg';
                                }}
                                className="h-10 w-10 shrink-0 rounded-xl object-cover object-top"
                              />
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-xs font-extrabold text-slate-900">
                                  #{String(cand.contestant_no || 1).padStart(2, '0')}{' '}
                                  {cand.full_name}
                                </p>
                                <p className="truncate text-[11px] font-medium text-slate-500">
                                  {genderLabel(cand.normalizedGender)} · {cand.major_or_year}
                                </p>
                              </div>
                            </label>
                          );
                        })}
                      </div>
                    )}

                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setAssigningAwardId(null)}
                        className="cursor-pointer rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => handleSaveNominees(award)}
                        className="cursor-pointer rounded-xl bg-blue-500 px-4 py-2 text-xs font-extrabold text-white hover:bg-blue-600 disabled:opacity-60"
                      >
                        {saving ? 'Saving…' : `Save Nominees (${selectedIds.size})`}
                      </button>
                    </div>
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
