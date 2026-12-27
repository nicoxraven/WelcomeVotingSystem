import crypto from 'crypto';
import {
  ALLOWED_IMAGE_TYPES,
  ALLOWED_MEDIA_FOLDERS,
  MEDIA_BUCKET,
  getServiceClient,
  guessContentType,
  requireAdmin,
  sanitizeMediaPath,
} from './_supabase.js';

const MAX_UPLOAD_BYTES = 3.5 * 1024 * 1024;

const EXT_BY_TYPE = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

function parseBody(raw) {
  if (!raw) return {};
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw);
    } catch {
      return {};
    }
  }
  return typeof raw === 'object' ? raw : {};
}

export default async function handler(req, res) {
  if (req.method === 'GET' || req.method === 'HEAD') {
    const rawPath = Array.isArray(req.query?.path) ? req.query.path[0] : req.query?.path;
    const safePath = sanitizeMediaPath(rawPath);

    if (!safePath) {
      return res.status(400).json({ error: 'Invalid image path.' });
    }

    const service = getServiceClient();
    if (!service) {
      return res.status(503).json({
        error: 'Image storage is not configured on the server yet.',
      });
    }

    try {
      const { data, error } = await service.storage.from(MEDIA_BUCKET).download(safePath);

      if (error || !data) {
        return res.status(404).json({ error: 'Photo not found.' });
      }

      const contentType =
        data.type && ALLOWED_IMAGE_TYPES.has(data.type)
          ? data.type
          : guessContentType(safePath);

      const arrayBuffer = await data.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);

      res.setHeader('Content-Type', contentType);
      res.setHeader('Content-Length', String(buffer.length));
      res.setHeader(
        'Cache-Control',
        'public, s-maxage=31536000, max-age=86400, stale-while-revalidate=604800'
      );

      if (req.method === 'HEAD') {
        return res.status(200).end();
      }
      return res.status(200).send(buffer);
    } catch (err) {
      console.error('Media GET error:', err);
      return res.status(500).json({ error: 'Could not load photo.' });
    }
  }

  if (req.method === 'POST') {
    const body = parseBody(req.body);
    const authResult = await requireAdmin(body.token);
    if (authResult.error) {
      return res.status(authResult.status).json({ error: authResult.error });
    }

    const service = getServiceClient();
    if (!service) {
      return res.status(503).json({
        error: 'Photo upload is not configured yet. Please add SUPABASE_SERVICE_ROLE_KEY in server settings.',
      });
    }

    const folder = String(body.folder || 'candidates').trim().toLowerCase();
    if (!ALLOWED_MEDIA_FOLDERS.includes(folder)) {
      return res.status(400).json({ error: 'Invalid upload folder.' });
    }

    const rawType = String(body.contentType || 'image/jpeg').trim().toLowerCase();
    const contentType = ALLOWED_IMAGE_TYPES.has(rawType) ? rawType : 'image/jpeg';

    const rawBase64 = String(body.base64Data || '').trim();
    if (!rawBase64) {
      return res.status(400).json({ error: 'Image data is missing.' });
    }

    const base64Payload = rawBase64.includes(',') ? rawBase64.split(',').pop() : rawBase64;

    let buffer;
    try {
      buffer = Buffer.from(base64Payload, 'base64');
    } catch {
      return res.status(400).json({ error: 'Could not read image data.' });
    }

    if (!buffer || buffer.length === 0) {
      return res.status(400).json({ error: 'Selected image is empty.' });
    }

    if (buffer.length > MAX_UPLOAD_BYTES) {
      return res.status(413).json({
        error: 'Image is too large (max 3.5 MB). Please choose a smaller photo.',
      });
    }

    const ext = EXT_BY_TYPE[contentType] || 'jpg';
    const uniqueName = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${ext}`;
    const objectPath = `${folder}/${uniqueName}`;

    try {
      const { error: uploadError } = await service.storage
        .from(MEDIA_BUCKET)
        .upload(objectPath, buffer, {
          contentType,
          cacheControl: '31536000',
          upsert: false,
        });

      if (uploadError) {
        console.error('Storage upload error:', uploadError);
        const message = String(uploadError.message || 'Upload failed.');
        if (message.toLowerCase().includes('base64url') || message.toLowerCase().includes('invalid jwt')) {
          return res.status(500).json({
            error:
              'SUPABASE_SERVICE_ROLE_KEY in your server settings is invalid (check for extra quotes, spaces, or a trailing semicolon).',
          });
        }
        if (message.toLowerCase().includes('bucket') && message.toLowerCase().includes('not found')) {
          return res.status(500).json({
            error:
              'Photo storage bucket "event-media" was not found. Please run the SQL setup script in Supabase first.',
          });
        }
        return res.status(500).json({ error: message });
      }

      return res.status(200).json({
        ok: true,
        path: objectPath,
        url: `/api/media?path=${encodeURIComponent(objectPath)}`,
      });
    } catch (err) {
      console.error('Media upload exception:', err);
      return res.status(500).json({ error: 'Could not upload photo right now.' });
    }
  }

  return res.status(405).json({ error: 'Method not allowed.' });
}
