import { computeVotingState, getAnonClient, getServiceClient } from './_supabase.js';

const CODE_REGEX = /^[A-Z0-9]{6}$/;

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  let supabase;
  try {
    supabase = getAnonClient();
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }

  const { action, code, category, candidateId } = req.body || {};
  const cleanCode = String(code || '').trim().toUpperCase();

  // ---------------------------------------------------------------------------
  // Validate a 6-character code and return cross-device voting progress
  // ---------------------------------------------------------------------------
  if (action === 'check_code') {
    if (!CODE_REGEX.test(cleanCode)) {
      return res.status(400).json({
        ok: false,
        reason: 'format',
        error: 'Enter your 6-character voting code (letters and numbers only).',
      });
    }

    try {
      const controlDb = getServiceClient() || supabase;
      const [{ data: codeRes, error: codeErr }, { data: control }] = await Promise.all([
        supabase.rpc('check_voting_code', { p_code: cleanCode }),
        controlDb.from('event_control').select('*').eq('id', 1).maybeSingle(),
      ]);

      if (codeErr) {
        console.error('check_voting_code RPC error:', codeErr);
        const msg = String(codeErr.message || '');
        if (msg.toLowerCase().includes('check_voting_code')) {
          return res.status(500).json({
            ok: false,
            error:
              'Database function check_voting_code is missing. Please run supabase/migrations/001_fix_voting_system.sql in Supabase.',
          });
        }
        return res.status(500).json({ ok: false, error: 'Unable to validate voting code.' });
      }

      const votingState = computeVotingState(control, Date.now());

      if (!codeRes?.ok) {
        return res.status(400).json({
          ...codeRes,
          votingState,
        });
      }

      return res.status(200).json({
        ok: true,
        code: cleanCode,
        votedAwards: Array.isArray(codeRes.votedAwards) ? codeRes.votedAwards : [],
        votingState,
        serverNow: codeRes.serverNow || new Date().toISOString(),
      });
    } catch (error) {
      console.error('check_code server error:', error);
      return res.status(500).json({
        ok: false,
        error: 'Server error while checking code',
      });
    }
  }

  // ---------------------------------------------------------------------------
  // Default / cast_vote: submit a single vote for one award
  // ---------------------------------------------------------------------------
  if (!cleanCode || !category || !candidateId) {
    return res.status(400).json({
      ok: false,
      error: 'Missing required fields',
    });
  }

  if (!CODE_REGEX.test(cleanCode)) {
    return res.status(400).json({
      ok: false,
      error: 'Voting code must be 6 letters or numbers with no prefix.',
    });
  }

  try {
    const { data, error } = await supabase.rpc('cast_vote', {
      p_code: cleanCode,
      p_category: String(category).trim(),
      p_candidate_id: String(candidateId).trim(),
    });

    if (error) {
      console.error('Vote RPC error:', error);
      return res.status(500).json({
        ok: false,
        error: 'Unable to process vote',
      });
    }

    return res.status(data?.ok ? 200 : 400).json(data);
  } catch (error) {
    console.error('Vote server error:', error);
    return res.status(500).json({
      ok: false,
      error: 'Server error while submitting vote',
    });
  }
}
