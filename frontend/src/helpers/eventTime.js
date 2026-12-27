// Myanmar Standard Time is always UTC+06:30 (no Daylight Saving Time)
export const YANGON_OFFSET_MINUTES = 390;
export const YANGON_OFFSET_STR = '+06:30';
export const YANGON_TIMEZONE = 'Asia/Yangon';

const pad = (n) => String(n).padStart(2, '0');

/**
 * Returns current date ("YYYY-MM-DD") and time ("HH:MM") in Myanmar time (UTC+06:30).
 */
export function getYangonNowParts(nowMs = Date.now()) {
  const shifted = new Date(nowMs + YANGON_OFFSET_MINUTES * 60 * 1000);
  return {
    date: `${shifted.getUTCFullYear()}-${pad(shifted.getUTCMonth() + 1)}-${pad(
      shifted.getUTCDate()
    )}`,
    time: `${pad(shifted.getUTCHours())}:${pad(shifted.getUTCMinutes())}`,
  };
}

/**
 * Converts an ISO timestamp string into "YYYY-MM-DDTHH:MM" in Myanmar time
 * suitable for <input type="datetime-local" /> without timezone shift bugs.
 */
export function toYangonDateTimeLocal(isoString) {
  if (!isoString) return '';
  const ms = new Date(isoString).getTime();
  if (!Number.isFinite(ms)) return '';
  const shifted = new Date(ms + YANGON_OFFSET_MINUTES * 60 * 1000);
  return `${shifted.getUTCFullYear()}-${pad(shifted.getUTCMonth() + 1)}-${pad(
    shifted.getUTCDate()
  )}T${pad(shifted.getUTCHours())}:${pad(shifted.getUTCMinutes())}`;
}

/**
 * Converts a "YYYY-MM-DDTHH:MM" string from <input type="datetime-local" />
 * (entered as Myanmar time) into a UTC ISO timestamp string.
 */
export function fromYangonDateTimeLocal(localStr) {
  const trimmed = String(localStr || '').trim();
  if (!trimmed) return null;
  const withSeconds = trimmed.length === 16 ? `${trimmed}:00` : trimmed;
  const parsed = new Date(`${withSeconds}${YANGON_OFFSET_STR}`);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString();
}

/**
 * Converts a date ("YYYY-MM-DD") and time ("HH:MM") entered in Myanmar time
 * into a Date object.
 */
export function parseYangonDateAndTime(dateStr, timeStr) {
  if (!dateStr || !timeStr) return null;
  const withSeconds = timeStr.length === 5 ? `${timeStr}:00` : timeStr;
  const parsed = new Date(`${dateStr}T${withSeconds}${YANGON_OFFSET_STR}`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * Formats an ISO timestamp for display in Myanmar time (e.g., "Dec 27, 4:00 PM").
 */
export function formatYangonDateTime(isoString, includeDate = true) {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  try {
    if (!includeDate) {
      return date.toLocaleTimeString('en-US', {
        timeZone: YANGON_TIMEZONE,
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      });
    }
    return date.toLocaleString('en-US', {
      timeZone: YANGON_TIMEZONE,
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return date.toLocaleString('en-US');
  }
}

/**
 * Computes authoritative voting state matching backend cast_vote() rules.
 * Returns: 'open' | 'paused' | 'not_started' | 'closed' | 'unconfigured'
 */
export function getVotingState(control, nowMs = Date.now()) {
  if (!control) return 'unconfigured';
  const startsMs = control.voting_starts_at
    ? new Date(control.voting_starts_at).getTime()
    : NaN;
  const endsMs = control.voting_ends_at
    ? new Date(control.voting_ends_at).getTime()
    : NaN;

  if (!Number.isFinite(startsMs) || !Number.isFinite(endsMs)) {
    return control.voting_open ? 'unconfigured' : 'paused';
  }
  if (control.voting_open !== true) {
    if (nowMs >= endsMs) return 'closed';
    return 'paused';
  }
  if (nowMs < startsMs) return 'not_started';
  if (nowMs >= endsMs) return 'closed';
  return 'open';
}

export function getVotingStatusLabel(state, control) {
  const startLabel = formatYangonDateTime(control?.voting_starts_at);
  const endLabel = formatYangonDateTime(control?.voting_ends_at);
  switch (state) {
    case 'open':
      return endLabel ? `Voting Open · Ends ${endLabel}` : 'Voting Open';
    case 'not_started':
      return startLabel ? `Opens ${startLabel}` : 'Voting Not Started Yet';
    case 'paused':
      return 'Voting Paused by Committee';
    case 'closed':
      return endLabel ? `Voting Closed · Ended ${endLabel}` : 'Voting Closed';
    default:
      return 'Voting Schedule Not Set';
  }
}

export function isResultsVisible(control, nowMs = Date.now()) {
  if (!control) return false;
  if (control.results_published === true) return true;
  if (control.results_publish_at) {
    const publishMs = new Date(control.results_publish_at).getTime();
    if (Number.isFinite(publishMs) && nowMs >= publishMs) return true;
  }
  return false;
}
