import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_ANON_KEY
);

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const [controlRes, itemsRes, candidatesRes, photosRes] = await Promise.all([
    supabase.from('event_control').select('*').eq('id', 1).single(),
    supabase
      .from('event_items')
      .select('*')
      .eq('is_published', true)
      .order('starts_at', { ascending: true }),
    supabase
      .from('candidates')
      .select('*')
      .eq('is_published', true)
      .order('contestant_no', { ascending: true }),
    supabase
      .from('memorial_photos')
      .select('*')
      .eq('is_published', true)
      .order('created_at', { ascending: false })
  ]);

  const error =
    controlRes.error || itemsRes.error || candidatesRes.error || photosRes.error;

  if (error) {
    return res.status(500).json({ error: error.message });
  }

  // Cache for 15s on Vercel Edge so 1,000 students don't overload Supabase
  res.setHeader('Cache-Control', 's-maxage=15, stale-while-revalidate=30');
  return res.status(200).json({
    control: controlRes.data,
    eventItems: itemsRes.data,
    candidates: candidatesRes.data,
    memorialPhotos: photosRes.data
  });
}
