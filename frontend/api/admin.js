import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY;

// Helper: creates a Supabase client acting as the signed-in admin
function getAuthClient(token) {
  return createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: {
      headers: { Authorization: `Bearer ${token}` }
    }
  });
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { action, email, password, token, payload } = req.body || {};

  // 1. Admin Login (returns access token if user is in admin_users)
  if (action === 'login') {
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password
    });

    if (error || !data?.session) {
      return res.status(401).json({ error: 'Invalid login credentials' });
    }

    const authed = getAuthClient(data.session.access_token);
    const { data: adminRow } = await authed
      .from('admin_users')
      .select('user_id, display_name')
      .eq('user_id', data.user.id)
      .single();

    if (!adminRow) {
      return res.status(403).json({ error: 'Not authorized as admin' });
    }

    return res.status(200).json({
      token: data.session.access_token,
      admin: adminRow
    });
  }

  // All actions below require a valid admin token
  if (!token) {
    return res.status(401).json({ error: 'Missing admin token' });
  }

  const authed = getAuthClient(token);

  // 2. Load Dashboard Data + Live Vote Results
  if (action === 'get_dashboard') {
    const [controlRes, itemsRes, candidatesRes, photosRes, resultsRes] =
      await Promise.all([
        authed.from('event_control').select('*').eq('id', 1).single(),
        authed.from('event_items').select('*').order('starts_at', { ascending: true }),
        authed.from('candidates').select('*').order('contestant_no', { ascending: true }),
        authed.from('memorial_photos').select('*').order('created_at', { ascending: false }),
        authed.from('vote_results').select('*')
      ]);

    const error =
      controlRes.error ||
      itemsRes.error ||
      candidatesRes.error ||
      photosRes.error ||
      resultsRes.error;

    if (error) return res.status(500).json({ error: error.message });

    return res.status(200).json({
      control: controlRes.data,
      eventItems: itemsRes.data,
      candidates: candidatesRes.data,
      memorialPhotos: photosRes.data,
      results: resultsRes.data
    });
  }

  // 3. Update Live Control (delay/speed-up offset, manual override, voting open/close)
  if (action === 'update_control') {
    const { error } = await authed
      .from('event_control')
      .update({
        time_offset_minutes: payload.time_offset_minutes,
        override_activity_id: payload.override_activity_id ?? null,
        voting_open: payload.voting_open,
        updated_at: new Date().toISOString()
      })
      .eq('id', 1);

    if (error) return res.status(500).json({ error: error.message });
    return res.status(200).json({ ok: true });
  }

  // 4. Add a new Event Schedule Item
  if (action === 'add_event_item') {
    const { error } = await authed.from('event_items').insert({
      title: payload.title,
      stage_location: payload.stage_location || 'Main Stage',
      starts_at: payload.starts_at,
      ends_at: payload.ends_at,
      is_published: true
    });

    if (error) return res.status(500).json({ error: error.message });
    return res.status(200).json({ ok: true });
  }

  // 5. Delete an Event Schedule Item
  if (action === 'delete_event_item') {
    const { error } = await authed
      .from('event_items')
      .delete()
      .eq('id', payload.id);

    if (error) return res.status(500).json({ error: error.message });
    return res.status(200).json({ ok: true });
  }

  // 6. Add a Candidate (with 3 photo paths/URLs)
  if (action === 'add_candidate') {
    const { error } = await authed.from('candidates').insert({
      category: payload.category,
      contestant_no: payload.contestant_no,
      full_name: payload.full_name,
      major_or_year: payload.major_or_year,
      photo_1_url: payload.photo_1_url,
      photo_2_url: payload.photo_2_url,
      photo_3_url: payload.photo_3_url,
      is_published: true
    });

    if (error) return res.status(500).json({ error: error.message });
    return res.status(200).json({ ok: true });
  }

  // 7. Add a Memorial Photo
  if (action === 'add_memorial_photo') {
    const { error } = await authed.from('memorial_photos').insert({
      caption: payload.caption || '',
      photo_url: payload.photo_url,
      is_published: true
    });

    if (error) return res.status(500).json({ error: error.message });
    return res.status(200).json({ ok: true });
  }

  return res.status(400).json({ error: 'Unknown action' });
}
