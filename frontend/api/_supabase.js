import { createClient } from '@supabase/supabase-js';

export const MEDIA_BUCKET = 'event-media';
export const ALLOWED_MEDIA_FOLDERS = ['candidates', 'memorial'];
export const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

export function getSupabaseConfig() {
  const clean = (val) =>
    String(val || '')
      .trim()
      .replace(/^["']+/, '')
      .replace(/["';\s]+$/, '')
      .trim();
  return {
    url: clean(process.env.SUPABASE_URL),
    anonKey: clean(process.env.SUPABASE_ANON_KEY),
    serviceRoleKey: clean(process.env.SUPABASE_SERVICE_ROLE_KEY),
  };
}

export function getAnonClient() {
  const { url, anonKey } = getSupabaseConfig();
  if (!url || !anonKey) {
    throw new Error('Missing SUPABASE_URL or SUPABASE_ANON_KEY environment variable');
  }
  return createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function getAuthClient(token) {
  const { url, anonKey } = getSupabaseConfig();
  if (!url || !anonKey) {
    throw new Error('Missing SUPABASE_URL or SUPABASE_ANON_KEY environment variable');
  }
  return createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      headers: { Authorization: `Bearer ${token}` },
    },
  });
}

export function getServiceClient() {
  const { url, serviceRoleKey } = getSupabaseConfig();
  if (!url || !serviceRoleKey) return null;
  return createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/**
 * Verifies the Bearer JWT and checks admin_users membership.
 * Returns { authed, user, admin } on success, or { status, error } on failure.
 */
export async function requireAdmin(token) {
  const cleanToken = String(token || '').trim();
  if (!cleanToken) {
    return { status: 401, error: 'Missing admin token. Please sign in again.' };
  }

  let authed;
  try {
    authed = getAuthClient(cleanToken);
  } catch (err) {
    return { status: 500, error: err.message };
  }

  const { data: userData, error: userError } = await authed.auth.getUser(cleanToken);
  if (userError || !userData?.user) {
    return { status: 401, error: 'Admin session expired. Please sign in again.' };
  }

  let { data: adminRow, error: adminError } = await authed
    .from('admin_users')
    .select('user_id, display_name')
    .eq('user_id', userData.user.id)
    .maybeSingle();

  // If authenticated role lacks SELECT grant on admin_users, verify with service role
  // (JWT user identity was already verified by getUser() above).
  if (adminError && !adminRow) {
    const service = getServiceClient();
    if (service) {
      const fallback = await service
        .from('admin_users')
        .select('user_id, display_name')
        .eq('user_id', userData.user.id)
        .maybeSingle();
      adminRow = fallback.data;
      adminError = fallback.error;
    }
  }

  if (adminError || !adminRow) {
    return { status: 403, error: 'Not authorized as admin.' };
  }

  return { authed, user: userData.user, admin: adminRow };
}

/**
 * Authoritative server-side computation of voting state from event_control.
 */
export function computeVotingState(control, nowMs = Date.now()) {
  if (!control) return 'unconfigured';
  const startsMs = control.voting_starts_at ? new Date(control.voting_starts_at).getTime() : NaN;
  const endsMs = control.voting_ends_at ? new Date(control.voting_ends_at).getTime() : NaN;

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

/**
 * Authoritative server-side computation of whether results are public to students.
 */
export function computeResultsVisible(control, nowMs = Date.now()) {
  if (!control) return false;
  if (control.results_published === true) return true;
  if (control.results_publish_at) {
    const publishMs = new Date(control.results_publish_at).getTime();
    if (Number.isFinite(publishMs) && nowMs >= publishMs) {
      return true;
    }
  }
  return false;
}

/**
 * Validates a storage path inside the allowed folders (no traversal).
 */
export function sanitizeMediaPath(rawPath) {
  const path = String(rawPath || '').trim().replace(/^\/+/, '');
  const match = path.match(/^(candidates|memorial)\/[a-zA-Z0-9._-]+$/);
  if (!match || path.includes('..')) return null;
  return path;
}

/**
 * Extracts the storage path if a URL points to our /api/media proxy.
 */
export function extractMediaPathFromUrl(url) {
  if (!url || typeof url !== 'string') return null;
  if (!url.startsWith('/api/media')) return null;
  try {
    const parsed = new URL(url, 'https://placeholder.local');
    return sanitizeMediaPath(parsed.searchParams.get('path'));
  } catch {
    return null;
  }
}

export function guessContentType(path) {
  const lower = String(path || '').toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.gif')) return 'image/gif';
  return 'image/jpeg';
}

export function slugifyAwardId(name) {
  return String(name || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
}

/**
 * Normalizes a Supabase Storage URL into a clean string or keeps external URLs.
 */
export function isValidPhotoUrl(url) {
  if (!url) return true;
  const trimmed = String(url).trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('/api/media?path=') || trimmed.startsWith('/')) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}
