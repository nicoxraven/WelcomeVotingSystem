import { compressImageFile, fileToDataUrl } from '../helpers/compressImage';

export async function fetchEventData() {
  const res = await fetch('/api/event', { cache: 'no-store' });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Failed to load event data');
  return data;
}

export async function checkVotingCode(code) {
  const res = await fetch('/api/vote', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'check_code', code }),
  });
  const data = await res
    .json()
    .catch(() => ({ ok: false, error: 'Invalid server response' }));
  if (!res.ok && data.ok !== false) {
    return { ok: false, error: data.error || 'Unable to verify voting code' };
  }
  return data;
}

export async function submitVote({ code, category, candidateId }) {
  const res = await fetch('/api/vote', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'cast_vote', code, category, candidateId }),
  });
  const data = await res
    .json()
    .catch(() => ({ ok: false, error: 'Invalid server response' }));
  if (!res.ok && data.ok !== false) {
    return { ok: false, error: data.error || 'Vote failed' };
  }
  return data;
}

export async function adminAction(body) {
  const res = await fetch('/api/admin', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || 'Admin request failed');
    err.status = res.status;
    throw err;
  }
  return data;
}

/**
 * Compresses an image and uploads it through /api/media.
 * Returns { ok, path, url } where url is /api/media?path=...
 */
export async function uploadMediaFile({ file, folder = 'candidates', token }) {
  if (!file) throw new Error('No file selected.');
  if (!token) throw new Error('Admin session expired. Please sign in again.');

  const compressed = await compressImageFile(file, {
    maxWidth: folder === 'memorial' ? 1280 : 1080,
    quality: 0.78,
  });

  if (compressed.size > 3.5 * 1024 * 1024) {
    throw new Error('Image is still too large after compression (max 3.5 MB).');
  }

  const dataUrl = await fileToDataUrl(compressed);

  const res = await fetch('/api/media', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      token,
      folder,
      fileName: compressed.name || 'photo.jpg',
      contentType: compressed.type || 'image/jpeg',
      base64Data: dataUrl,
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.url) {
    const err = new Error(data.error || 'Photo upload failed');
    err.status = res.status;
    throw err;
  }

  return data;
}
