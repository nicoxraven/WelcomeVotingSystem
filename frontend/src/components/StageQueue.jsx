import React, { useMemo, useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import Item from './Item';
import { adminAction } from '../lib/api';
import { useEvent } from '../context/EventContext';
import {
  computeAllItemStatuses,
  getItemDurationMinutes,
} from '../helpers/FormatTime';
import {
  getYangonNowParts,
  parseYangonDateAndTime,
  toYangonDateTimeLocal,
} from '../helpers/eventTime';

const ANCHOR_KEY = 'fw_override_anchor';

function readLocalAnchor(overrideId) {
  if (!overrideId) return null;
  try {
    const raw = JSON.parse(localStorage.getItem(ANCHOR_KEY) || 'null');
    if (raw && raw.id === overrideId && Number.isFinite(raw.startedAtMs)) {
      return raw.startedAtMs;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

function saveLocalAnchor(overrideId, startedAtMs) {
  try {
    if (!overrideId || !Number.isFinite(startedAtMs)) {
      localStorage.removeItem(ANCHOR_KEY);
    } else {
      localStorage.setItem(ANCHOR_KEY, JSON.stringify({ id: overrideId, startedAtMs }));
    }
  } catch {
    // ignore storage errors
  }
}

export default function StageQueue({
  admin = true,
  items = [],
  control: propControl = null,
  onRefresh,
  onAuthError,
}) {
  const { adminToken, control: contextControl, nowMs } = useEvent();
  const control = propControl || contextControl;

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);

  const [initialTime] = useState(() => getYangonNowParts());
  const [date, setDate] = useState(initialTime.date);
  const [startTime, setStartTime] = useState(initialTime.time);
  const [durationMin, setDurationMin] = useState(3);
  const [title, setTitle] = useState('');
  const [venue, setVenue] = useState('သုံးထပ်ဆောင် Hall');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const formRef = useRef(null);

  const handleError = (err, fallback) => {
    if (err?.status === 401 || err?.status === 403) {
      onAuthError?.();
      return;
    }
    setMessage(`Warning: ${err?.message || fallback}`);
  };

  const resetForm = () => {
    const current = getYangonNowParts();
    setEditingId(null);
    setTitle('');
    setDate(current.date);
    setStartTime(current.time);
    setDurationMin(3);
    setVenue('သုံးထပ်ဆောင် Hall');
    setShowForm(false);
  };

  const handleSaveItem = async (e) => {
    e.preventDefault();

    const trimmed = title.trim();
    const mins = Number(durationMin);

    if (!trimmed) {
      setMessage('Warning: Please enter an event title.');
      return;
    }

    if (!date || !startTime) {
      setMessage('Warning: Please select date and start time.');
      return;
    }

    if (!Number.isFinite(mins) || mins < 1 || mins > 480) {
      setMessage('Warning: Duration must be between 1 and 480 minutes.');
      return;
    }

    const startsAt = parseYangonDateAndTime(date, startTime);
    if (!startsAt) {
      setMessage('Warning: Invalid date or time.');
      return;
    }

    const endsAt = new Date(startsAt.getTime() + mins * 60000);

    setSaving(true);
    setMessage('');

    try {
      await adminAction({
        action: editingId ? 'update_event_item' : 'add_event_item',
        token: adminToken,
        payload: {
          ...(editingId ? { id: editingId } : {}),
          title: trimmed,
          stage_location: venue.trim() || 'သုံးထပ်ဆောင် Hall',
          starts_at: startsAt.toISOString(),
          ends_at: endsAt.toISOString(),
        },
      });

      // Let the schedule timeline drive Live state automatically — no stuck manual override!
      setMessage('Event saved successfully.');
      resetForm();
      await onRefresh?.(true);
    } catch (err) {
      handleError(err, 'Failed to save event.');
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (item) => {
    const localStr = toYangonDateTimeLocal(item.starts_at);
    const [dPart, tPart] = localStr ? localStr.split('T') : ['', ''];
    const mins = Math.max(1, getItemDurationMinutes(item));

    setEditingId(item.id);
    setDate(dPart || getYangonNowParts().date);
    setStartTime(tPart || getYangonNowParts().time);
    setDurationMin(mins);
    setTitle(item.title || '');
    setVenue(item.stage_location || 'သုံးထပ်ဆောင် Hall');
    setShowForm(true);
    requestAnimationFrame(() => {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const handleSetLive = async (item) => {
    const isClearing = control?.override_activity_id === item.id;
    const nextOverride = isClearing ? null : item.id;
    const anchorMs = Date.now();
    const startedAtIso = isClearing ? null : new Date(anchorMs).toISOString();
    setMessage('');

    // Save local anchor immediately so countdown ticks smoothly even before DB returns
    saveLocalAnchor(nextOverride, isClearing ? null : anchorMs);

    try {
      await adminAction({
        action: 'update_control',
        token: adminToken,
        payload: {
          override_activity_id: nextOverride,
          override_started_at: startedAtIso,
          time_offset_minutes: 0,
        },
      });

      setMessage(
        nextOverride
          ? `"${item.title}" is now Live (${getItemDurationMinutes(item)} min). Earlier events marked done.`
          : 'Returned to schedule timeline.'
      );

      await onRefresh?.(true);
    } catch (err) {
      handleError(err, 'Failed to set live item.');
    }
  };

  const handleMarkDone = async (item) => {
    if (!window.confirm(`Mark "${item.title}" as completed?`)) {
      return;
    }

    setMessage('');
    setSaving(true);

    try {
      const result = await adminAction({
        action: 'complete_event_and_shift',
        token: adminToken,
        payload: { id: item.id },
      });

      if (control?.override_activity_id === item.id) {
        saveLocalAnchor(null, null);
      }

      setMessage(
        `"${item.title}" completed. ${result.shifted_events ?? 0} later events rescheduled.`
      );

      await onRefresh?.(true);
    } catch (err) {
      handleError(err, 'Failed to complete event.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this schedule item?')) return;
    setMessage('');

    try {
      await adminAction({
        action: 'delete_event_item',
        token: adminToken,
        payload: { id },
      });

      if (control?.override_activity_id === id) {
        saveLocalAnchor(null, null);
      }
      if (editingId === id) {
        resetForm();
      }

      await onRefresh?.(true);
    } catch (err) {
      handleError(err, 'Failed to delete item.');
    }
  };

  const handleDeleteAll = async () => {
    if (items.length === 0) return;
    if (
      !window.confirm(
        `Permanently delete ALL ${items.length} schedule event(s)? This cannot be undone.`
      )
    ) {
      return;
    }

    setSaving(true);
    setMessage('');
    try {
      await adminAction({
        action: 'delete_all_event_items',
        token: adminToken,
      });
      saveLocalAnchor(null, null);
      resetForm();
      setMessage('All schedule events deleted.');
      await onRefresh?.(true);
    } catch (err) {
      handleError(err, 'Failed to delete all events.');
    } finally {
      setSaving(false);
    }
  };

  const fallbackAnchorMs = readLocalAnchor(control?.override_activity_id);

  const statusMap = useMemo(
    () => computeAllItemStatuses(items, nowMs, control, fallbackAnchorMs),
    [items, nowMs, control, fallbackAnchorMs]
  );

  return (
    <div className="space-y-4">
      <div
        ref={formRef}
        className="scroll-mt-24 space-y-3 rounded-3xl border border-blue-200 bg-white p-4 shadow-sm sm:p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900 sm:text-xl">
              Event Plans &amp; Stage Queue
            </h2>
            <p className="text-xs text-slate-500">
              All event times use Myanmar time (UTC+06:30). Only one event can be Live at a time.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {items.length > 0 && (
              <button
                type="button"
                disabled={saving}
                onClick={handleDeleteAll}
                className="cursor-pointer rounded-xl border border-red-200 bg-white px-3 py-2 text-xs font-bold text-red-700 hover:bg-red-50 disabled:opacity-50 sm:text-sm"
              >
                Delete All
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (showForm) {
                  resetForm();
                } else {
                  const current = getYangonNowParts();
                  setEditingId(null);
                  setDate(current.date);
                  setStartTime(current.time);
                  setDurationMin(3);
                  setTitle('');
                  setMessage('');
                  setShowForm(true);
                }
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-blue-500 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-blue-600 sm:text-sm"
            >
              <Plus className="h-4 w-4 stroke-[2.75]" />
              <span>{showForm ? 'Hide Form' : 'Add Event'}</span>
            </button>
          </div>
        </div>

        {showForm && (
          <form
            onSubmit={handleSaveItem}
            className="grid grid-cols-1 gap-3 border-t border-blue-100 pt-4 sm:grid-cols-2 lg:grid-cols-6"
          >
            <label className="space-y-1 text-xs font-bold text-slate-600">
              <span>Date *</span>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-xl border border-blue-200 bg-blue-50/70 px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500"
              />
            </label>

            <label className="space-y-1 text-xs font-bold text-slate-600">
              <span>Start Time *</span>
              <input
                type="time"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full rounded-xl border border-blue-200 bg-blue-50/70 px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500"
              />
            </label>

            <label className="space-y-1 text-xs font-bold text-slate-600">
              <span>Duration (min) *</span>
              <input
                type="number"
                required
                min={1}
                max={480}
                step={1}
                value={durationMin}
                onChange={(e) => setDurationMin(e.target.value)}
                className="w-full rounded-xl border border-blue-200 bg-blue-50/70 px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500"
              />
            </label>

            <label className="space-y-1 text-xs font-bold text-slate-600 lg:col-span-2">
              <span>Activity Title *</span>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Opening Ceremony"
                className="w-full rounded-xl border border-blue-200 bg-blue-50/70 px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500"
              />
            </label>

            <div className="flex items-end">
              <button
                type="submit"
                disabled={saving}
                className="w-full cursor-pointer rounded-xl bg-blue-500 px-4 py-2 text-sm font-bold text-white hover:bg-blue-600 disabled:opacity-60"
              >
                {saving ? 'Saving…' : editingId ? 'Update' : 'Save Item'}
              </button>
            </div>

            <label className="space-y-1 text-xs font-bold text-slate-600 sm:col-span-2 lg:col-span-6">
              <span>Hall / Location</span>
              <input
                type="text"
                value={venue}
                onChange={(e) => setVenue(e.target.value)}
                placeholder="သုံးထပ်ဆောင် Hall"
                className="w-full rounded-xl border border-blue-200 bg-blue-50/50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500"
              />
            </label>
          </form>
        )}

        {message && <p className="text-sm font-semibold text-blue-800">{message}</p>}
      </div>

      <div className="space-y-3">
        {items.length === 0 ? (
          <p className="rounded-2xl border border-blue-200 bg-white p-6 text-center text-sm text-slate-600">
            No schedule items yet.
          </p>
        ) : (
          items.map((item) => {
            const info = statusMap.get(item.id) || {
              isLive: false,
              isManualOverride: false,
              status: 'pending',
              durationMinutes: getItemDurationMinutes(item),
              remainingMinutes: getItemDurationMinutes(item),
              remainingSeconds: getItemDurationMinutes(item) * 60,
              progressPct: 0,
            };

            return (
              <Item
                key={item.id}
                item={item}
                admin={admin}
                isLive={info.isLive}
                isManualOverride={info.isManualOverride}
                status={info.status}
                durationMinutes={info.durationMinutes}
                remainingMinutes={info.remainingMinutes}
                remainingSeconds={info.remainingSeconds}
                progressPct={info.progressPct}
                onEdit={handleEdit}
                onSetLive={handleSetLive}
                onMarkDone={handleMarkDone}
                onDelete={handleDelete}
              />
            );
          })
        )}
      </div>
    </div>
  );
}
