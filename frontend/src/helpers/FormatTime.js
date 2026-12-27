import { YANGON_TIMEZONE } from './eventTime.js';

export function toMinutes(timeStr) {
  if (!timeStr || !timeStr.includes(':')) return null;
  const [h, m] = timeStr.split(':').map(Number);
  return h * 60 + m;
}

export function formatTime12h(timeStr) {
  if (!timeStr) return '';
  const date = new Date(timeStr);
  if (!Number.isNaN(date.getTime()) && String(timeStr).includes('T')) {
    try {
      return date.toLocaleTimeString('en-US', {
        timeZone: YANGON_TIMEZONE,
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      });
    } catch {
      return date.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      });
    }
  }
  const mins = toMinutes(timeStr);
  if (mins === null) return timeStr;
  const h24 = Math.floor(mins / 60);
  const m = mins % 60;
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${period}`;
}

export function getItemDurationMinutes(item) {
  if (typeof item?.duration_minutes === 'number' && item.duration_minutes > 0) {
    return Math.round(item.duration_minutes);
  }
  if (!item?.starts_at || !item?.ends_at) return 3;
  const diffMin = Math.round(
    (new Date(item.ends_at).getTime() - new Date(item.starts_at).getTime()) / 60000
  );
  return diffMin >= 1 ? diffMin : 3;
}

/**
 * Formats seconds cleanly as e.g. "2:45" for live countdowns.
 */
export function formatCountdown(totalSeconds) {
  const safe = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function parseMs(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (!value) return NaN;
  const ms = new Date(value).getTime();
  return Number.isFinite(ms) ? ms : NaN;
}

/**
 * Computes statuses for ALL schedule items together and strictly guarantees:
 * 1. AT MOST ONE item can ever be Live at a time (manual OR scheduled).
 * 2. Setting an item Live marks ALL earlier items as Done ('check').
 * 3. Countdowns ALWAYS tick down every second using a fixed start anchor
 *    (never resetting to `nowMs` on every render).
 *
 * Returns a Map keyed by item.id -> status object.
 */
export function computeAllItemStatuses(
  items = [],
  nowMs = Date.now(),
  control = {},
  fallbackOverrideAnchorMs = null
) {
  const statusMap = new Map();
  if (!Array.isArray(items) || items.length === 0) return statusMap;

  const shiftMs = (Number(control?.time_offset_minutes) || 0) * 60 * 1000;
  const overrideId = control?.override_activity_id || null;

  // Sort stably by starts_at ascending so "earlier" is always deterministic
  const sorted = [...items].sort((a, b) => {
    const aMs = parseMs(a?.starts_at);
    const bMs = parseMs(b?.starts_at);
    if (Number.isFinite(aMs) && Number.isFinite(bMs) && aMs !== bMs) return aMs - bMs;
    return (Number(a?.sort_order) || 0) - (Number(b?.sort_order) || 0);
  });

  // Precompute timing bounds for each item
  const meta = sorted.map((item) => {
    const durationMinutes = getItemDurationMinutes(item);
    const durationMs = durationMinutes * 60 * 1000;
    const rawStartMs = parseMs(item?.starts_at);
    const rawEndMs = parseMs(item?.ends_at);
    const startMs = Number.isFinite(rawStartMs) ? rawStartMs + shiftMs : nowMs;
    const endMs = Number.isFinite(rawEndMs) ? rawEndMs + shiftMs : startMs + durationMs;
    const spanMs = Math.max(1000, endMs - startMs);
    return { item, durationMinutes, durationMs, startMs, endMs, spanMs };
  });

  // Step 1: Check for an active (non-expired) manual override first
  let liveIndex = -1;
  let liveIsManual = false;
  let liveStartMs = 0;
  let liveEndMs = 0;
  let liveSpanMs = 0;

  if (overrideId) {
    const idx = meta.findIndex((m) => m.item?.id === overrideId && !m.item?.completed_at);
    if (idx !== -1) {
      const m = meta[idx];
      const dbAnchor = parseMs(control?.override_started_at);
      const fallbackAnchor = parseMs(fallbackOverrideAnchorMs);
      // Priority:
      // 1) DB override_started_at
      // 2) Client-saved anchor recorded when overrideId was first seen/clicked
      // 3) Item's own starts_at (only if already started, never future!)
      const anchor = Number.isFinite(dbAnchor)
        ? dbAnchor
        : Number.isFinite(fallbackAnchor)
        ? fallbackAnchor
        : m.startMs <= nowMs
        ? m.startMs
        : NaN;

      if (Number.isFinite(anchor)) {
        const effEnd = anchor + m.durationMs;
        if (nowMs < effEnd) {
          liveIndex = idx;
          liveIsManual = true;
          liveStartMs = anchor;
          liveEndMs = effEnd;
          liveSpanMs = m.durationMs;
        }
        // If nowMs >= effEnd, manual live has finished -> fall through to schedule!
      }
    }
  }

  // Step 2: If no active manual override, pick the single current scheduled item
  if (liveIndex === -1) {
    for (let i = 0; i < meta.length; i += 1) {
      const m = meta[i];
      if (m.item?.completed_at) continue;
      if (nowMs >= m.startMs && nowMs < m.endMs) {
        liveIndex = i;
        liveIsManual = false;
        liveStartMs = m.startMs;
        liveEndMs = m.endMs;
        liveSpanMs = m.spanMs;
        break;
      }
    }
  }

  // Step 3: Assign status to every item based on the single liveIndex
  for (let i = 0; i < meta.length; i += 1) {
    const m = meta[i];
    const id = m.item?.id;

    if (i === liveIndex) {
      const remainingMs = Math.max(0, Math.min(liveSpanMs, liveEndMs - nowMs));
      const elapsedMs = Math.max(0, Math.min(liveSpanMs, liveSpanMs - remainingMs));
      statusMap.set(id, {
        isLive: true,
        isManualOverride: liveIsManual,
        status: 'pending',
        durationMinutes: m.durationMinutes,
        remainingMinutes: Math.min(m.durationMinutes, Math.ceil(remainingMs / 60000)),
        remainingSeconds: Math.ceil(remainingMs / 1000),
        progressPct: Math.round((elapsedMs / liveSpanMs) * 100),
      });
      continue;
    }

    // Earlier than the current Live item -> ALWAYS mark as Done
    // Or already marked completed in DB / past its end time
    const isEarlierThanLive = liveIndex !== -1 && i < liveIndex;
    const isExpiredOverride =
      !liveIsManual && overrideId && id === overrideId && liveIndex === -1;
    const isDone =
      Boolean(m.item?.completed_at) ||
      isEarlierThanLive ||
      isExpiredOverride ||
      nowMs >= m.endMs;

    statusMap.set(id, {
      isLive: false,
      isManualOverride: false,
      status: isDone ? 'check' : 'pending',
      durationMinutes: m.durationMinutes,
      remainingMinutes: isDone ? 0 : m.durationMinutes,
      remainingSeconds: isDone ? 0 : m.durationMinutes * 60,
      progressPct: isDone ? 100 : 0,
    });
  }

  return statusMap;
}

/**
 * Convenience single-item lookup (kept for compatibility).
 */
export function getItemStatus(
  item,
  nowMs,
  offsetMinutes = 0,
  overrideId = null,
  overrideStartedAt = null
) {
  const map = computeAllItemStatuses(
    item ? [item] : [],
    nowMs,
    {
      time_offset_minutes: offsetMinutes,
      override_activity_id: overrideId,
      override_started_at: overrideStartedAt,
    }
  );
  return (
    map.get(item?.id) || {
      isLive: false,
      isManualOverride: false,
      status: 'pending',
      durationMinutes: getItemDurationMinutes(item),
      remainingMinutes: getItemDurationMinutes(item),
      remainingSeconds: getItemDurationMinutes(item) * 60,
      progressPct: 0,
    }
  );
}
