import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_ANON_KEY
);

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { code, category, candidateId } = req.body || {};
  if (!code || !category || !candidateId) {
    return res.status(400).json({ ok: false, error: 'Missing required fields' });
  }

  const { data, error } = await supabase.rpc('cast_vote', {
    p_code: code,
    p_category: category,
    p_candidate_id: candidateId
  });

  if (error) {
    return res.status(500).json({ ok: false, error: error.message });
  }

  return res.status(200).json(data);
}
