import {
  computeResultsVisible,
  computeVotingState,
  getAnonClient,
  getServiceClient,
} from './_supabase.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  let supabase;
  try {
    supabase = getAnonClient();
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }

  try {
    const service = getServiceClient();
    const db = service || supabase;

    const [
      controlRes,
      itemsRes,
      candidatesRes,
      photosRes,
      awardsRes,
      nomineesRes,
    ] = await Promise.all([
      db.from('event_control').select('*').eq('id', 1).single(),
      db
        .from('event_items')
        .select('*')
        .eq('is_published', true)
        .order('starts_at', { ascending: true }),
      db
        .from('candidates')
        .select('*')
        .eq('is_published', true)
        .order('contestant_no', { ascending: true }),
      db
        .from('memorial_photos')
        .select('*')
        .eq('is_published', true)
        .order('created_at', { ascending: false }),
      db
        .from('awards')
        .select('*')
        .eq('is_active', true)
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: true }),
      db.from('award_nominees').select('award_id, candidate_id'),
    ]);

    const coreError =
      controlRes.error ||
      itemsRes.error ||
      candidatesRes.error ||
      awardsRes.error ||
      nomineesRes.error;

    if (coreError) {
      console.error('Public event API error:', coreError);
      return res.status(500).json({ error: coreError.message });
    }

    const nowMs = Date.now();
    const control = controlRes.data || {};
    const votingState = computeVotingState(control, nowMs);
    const resultsVisible = computeResultsVisible(control, nowMs);

    const activeAwards = awardsRes.data || [];
    const activeAwardIds = new Set(activeAwards.map((a) => a.id));
    const publishedCandidates = candidatesRes.data || [];
    const publishedCandidateIds = new Set(publishedCandidates.map((c) => c.id));

    const awardNominees = (nomineesRes.data || []).filter(
      (item) => activeAwardIds.has(item.award_id) && publishedCandidateIds.has(item.candidate_id)
    );

    let publishedResults = [];
    let resultsUnavailable = false;

    if (resultsVisible) {
      const service = getServiceClient();
      if (!service) {
        resultsUnavailable = true;
      } else {
        const [{ data: votesData, error: votesErr }, { data: allCandData }] = await Promise.all([
          service.from('votes').select('category, candidate_id'),
          service
            .from('candidates')
            .select('id, contestant_no, full_name, major_or_year, gender, photo_1_url'),
        ]);

        if (votesErr) {
          console.error('Published results fetch error:', votesErr);
          resultsUnavailable = true;
        } else if (Array.isArray(votesData)) {
          const tally = new Map();
          for (const row of votesData) {
            if (!row?.category || !row?.candidate_id) continue;
            if (!activeAwardIds.has(row.category)) continue;
            const key = `${row.category}::${row.candidate_id}`;
            tally.set(key, (tally.get(key) || 0) + 1);
          }

          const candidateMap = new Map(
            (Array.isArray(allCandData) && allCandData.length > 0
              ? allCandData
              : publishedCandidates
            ).map((c) => [c.id, c])
          );

          for (const [key, count] of tally.entries()) {
            const [category, candidate_id] = key.split('::');
            const cand = candidateMap.get(candidate_id);
            publishedResults.push({
              category,
              candidate_id,
              contestant_no: cand?.contestant_no ?? 0,
              full_name: cand?.full_name ?? 'Candidate',
              major_or_year: cand?.major_or_year ?? '',
              gender: cand?.gender ?? null,
              photo_1_url: cand?.photo_1_url ?? null,
              vote_count: count,
            });
          }

          publishedResults.sort((a, b) => b.vote_count - a.vote_count);
        }
      }
    }

    res.setHeader('Cache-Control', 's-maxage=3, stale-while-revalidate=6');

    return res.status(200).json({
      control,
      votingState,
      resultsVisible,
      resultsUnavailable,
      publishedResults,
      serverNow: new Date(nowMs).toISOString(),
      eventItems: itemsRes.data || [],
      candidates: publishedCandidates,
      memorialPhotos: photosRes.error ? [] : photosRes.data || [],
      awards: activeAwards,
      awardNominees,
    });
  } catch (error) {
    console.error('Public event API exception:', error);
    return res.status(500).json({ error: 'Failed to load event data' });
  }
}
