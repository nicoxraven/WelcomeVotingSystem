import {
  MEDIA_BUCKET,
  computeResultsVisible,
  computeVotingState,
  extractMediaPathFromUrl,
  getAnonClient,
  getAuthClient,
  getServiceClient,
  isValidPhotoUrl,
  requireAdmin,
  slugifyAwardId,
} from './_supabase.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { action, email, password, token, payload } = req.body || {};
  const safePayload = payload || {};

  // ---------------------------------------------------------------------------
  // Login (public endpoint)
  // ---------------------------------------------------------------------------
  if (action === 'login') {
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    let supabase;
    try {
      supabase = getAnonClient();
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email: String(email).trim(),
      password,
    });

    if (error || !data?.session) {
      return res.status(401).json({ error: 'Invalid login credentials' });
    }

    const authed = getAuthClient(data.session.access_token);
    const { data: adminRow } = await authed
      .from('admin_users')
      .select('user_id, display_name')
      .eq('user_id', data.user.id)
      .maybeSingle();

    if (!adminRow) {
      return res.status(403).json({ error: 'Not authorized as admin' });
    }

    return res.status(200).json({
      token: data.session.access_token,
      admin: adminRow,
    });
  }

  // ---------------------------------------------------------------------------
  // Verify admin JWT and membership for EVERY action below
  // ---------------------------------------------------------------------------
  const authResult = await requireAdmin(token);
  if (authResult.error) {
    return res.status(authResult.status).json({ error: authResult.error });
  }
  const { authed } = authResult;
  const service = getServiceClient();
  // Admin identity is strictly verified above via requireAdmin(token).
  // Use service role for table queries when available so missing Postgres
  // GRANTs on authenticated (e.g. award_nominees) never block admin actions.
  // Keep `authed` for RPCs that check auth.uid() via public.is_admin().
  const db = service || authed;

  // ---------------------------------------------------------------------------
  // Dashboard Loader
  // ---------------------------------------------------------------------------
  if (action === 'get_dashboard') {
    const [
      controlRes,
      itemsRes,
      candidatesRes,
      photosRes,
      awardsRes,
      nomineesRes,
      resultsRes,
      codesRes,
      votesRes,
    ] = await Promise.all([
      db.from('event_control').select('*').eq('id', 1).single(),
      db.from('event_items').select('*').order('starts_at', { ascending: true }),
      db.from('candidates').select('*').order('contestant_no', { ascending: true }),
      db.from('memorial_photos').select('*').order('created_at', { ascending: false }),
      db
        .from('awards')
        .select('*')
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: true }),
      db.from('award_nominees').select('award_id, candidate_id'),
      db.from('vote_results').select('*'),
      db.from('voting_codes').select('id, is_active, expires_at'),
      db.from('votes').select('code_id, category, candidate_id'),
    ]);

    const coreError =
      controlRes.error ||
      itemsRes.error ||
      candidatesRes.error ||
      photosRes.error ||
      awardsRes.error ||
      nomineesRes.error;

    if (coreError) {
      return res.status(500).json({ error: coreError.message });
    }

    const nowMs = Date.now();
    const control = controlRes.data;
    const allCodes = codesRes.data || [];
    const allVotes = votesRes.data || [];
    const uniqueVoterIds = new Set(allVotes.map((v) => v.code_id));
    const votedCandidateIds = Array.from(new Set(allVotes.map((v) => v.candidate_id)));
    const activeCodes = allCodes.filter((c) => {
      if (!c.is_active) return false;
      if (c.expires_at && new Date(c.expires_at).getTime() <= nowMs) return false;
      return true;
    });

    // If vote_results view failed, fall back to aggregating votes directly
    let results = resultsRes.error ? [] : resultsRes.data || [];
    let resultsWarning = resultsRes.error ? resultsRes.error.message : '';
    if (resultsRes.error && allVotes.length > 0) {
      const candMap = new Map((candidatesRes.data || []).map((c) => [c.id, c]));
      const tally = new Map();
      for (const v of allVotes) {
        const key = `${v.category}::${v.candidate_id}`;
        tally.set(key, (tally.get(key) || 0) + 1);
      }
      results = Array.from(tally.entries()).map(([key, count]) => {
        const [category, candidate_id] = key.split('::');
        const c = candMap.get(candidate_id);
        return {
          category,
          candidate_id,
          contestant_no: c?.contestant_no ?? 0,
          full_name: c?.full_name ?? 'Candidate',
          vote_count: count,
        };
      });
      resultsWarning = '';
    }

    return res.status(200).json({
      control,
      votingState: computeVotingState(control, nowMs),
      resultsVisible: computeResultsVisible(control, nowMs),
      serverNow: new Date(nowMs).toISOString(),
      eventItems: itemsRes.data || [],
      candidates: candidatesRes.data || [],
      awards: awardsRes.data || [],
      awardNominees: nomineesRes.data || [],
      memorialPhotos: photosRes.data || [],
      results,
      resultsWarning,
      votedCandidateIds,
      codeStats: {
        totalCodes: allCodes.length,
        activeCodes: activeCodes.length,
        votersCount: uniqueVoterIds.size,
        totalVotes: allVotes.length,
      },
      mediaStorageReady: Boolean(service),
    });
  }

  // ---------------------------------------------------------------------------
  // Event Control (Voting Window, Pause/Resume, Results Publication)
  // ---------------------------------------------------------------------------
  if (action === 'update_control') {
    const updateFields = {
      updated_at: new Date().toISOString(),
    };

    if ('time_offset_minutes' in safePayload) {
      updateFields.time_offset_minutes = Number(safePayload.time_offset_minutes ?? 0);
    }
    if ('override_activity_id' in safePayload) {
      updateFields.override_activity_id = safePayload.override_activity_id || null;
      if (safePayload.override_activity_id) {
        updateFields.override_started_at =
          safePayload.override_started_at || new Date().toISOString();
        updateFields.time_offset_minutes = 0;
      } else {
        updateFields.override_started_at = null;
      }
    }
    if ('voting_open' in safePayload) {
      updateFields.voting_open = Boolean(safePayload.voting_open);
    }
    if ('voting_starts_at' in safePayload) {
      updateFields.voting_starts_at = safePayload.voting_starts_at || null;
    }
    if ('voting_ends_at' in safePayload) {
      updateFields.voting_ends_at = safePayload.voting_ends_at || null;
    }
    if ('results_publish_at' in safePayload) {
      updateFields.results_publish_at = safePayload.results_publish_at || null;
    }
    if ('results_published' in safePayload) {
      updateFields.results_published = Boolean(safePayload.results_published);
    }

    // Read current row so we can validate combined constraints clearly
    const { data: current } = await db
      .from('event_control')
      .select('voting_starts_at, voting_ends_at, results_publish_at')
      .eq('id', 1)
      .single();

    const nextStarts =
      'voting_starts_at' in updateFields ? updateFields.voting_starts_at : current?.voting_starts_at;
    const nextEnds =
      'voting_ends_at' in updateFields ? updateFields.voting_ends_at : current?.voting_ends_at;
    const nextPublish =
      'results_publish_at' in updateFields
        ? updateFields.results_publish_at
        : current?.results_publish_at;

    if (nextStarts && nextEnds && new Date(nextEnds).getTime() <= new Date(nextStarts).getTime()) {
      return res.status(400).json({ error: 'Voting end time must be after the start time.' });
    }
    if (
      nextPublish &&
      nextEnds &&
      new Date(nextPublish).getTime() < new Date(nextEnds).getTime()
    ) {
      return res.status(400).json({
        error:
          'Scheduled results publish time must be at or after the voting end time. (Or use "Publish Now" to override immediately.)',
      });
    }

    // When an admin sets an item Live manually, mark all earlier uncompleted events as Done
    // so only ONE event is ever Live across all devices.
    if (updateFields.override_activity_id) {
      const { data: targetItem } = await db
        .from('event_items')
        .select('id, starts_at')
        .eq('id', updateFields.override_activity_id)
        .maybeSingle();

      if (targetItem?.starts_at) {
        const doneIso = updateFields.override_started_at || new Date().toISOString();
        await db
          .from('event_items')
          .update({ completed_at: doneIso, updated_at: doneIso })
          .neq('id', targetItem.id)
          .is('completed_at', null)
          .lt('starts_at', targetItem.starts_at);
      }
    }

    let { data: updated, error } = await db
      .from('event_control')
      .update(updateFields)
      .eq('id', 1)
      .select('*')
      .single();

    // Retry without override_started_at if migration hasn't added the column yet
    if (error && String(error.message || '').includes('override_started_at')) {
      const retryFields = { ...updateFields };
      delete retryFields.override_started_at;
      const retry = await db
        .from('event_control')
        .update(retryFields)
        .eq('id', 1)
        .select('*')
        .single();
      updated = retry.data;
      error = retry.error;
    }

    if (error) {
      const msg = String(error.message || '');
      if (msg.includes('results_published')) {
        return res.status(500).json({
          error:
            'Column results_published is missing. Please run supabase/migrations/001_fix_voting_system.sql in Supabase.',
        });
      }
      return res.status(400).json({ error: msg });
    }

    return res.status(200).json({
      ok: true,
      control: updated,
      votingState: computeVotingState(updated, Date.now()),
      resultsVisible: computeResultsVisible(updated, Date.now()),
    });
  }

  // ---------------------------------------------------------------------------
  // Helper: detect Postgres permission denied errors cleanly
  // ---------------------------------------------------------------------------
  const isPermDenied = (err) =>
    Boolean(
      err &&
        (err.code === '42501' ||
          String(err.message || '').toLowerCase().includes('permission denied'))
    );

  const checkOverlap = async (startsIso, endsIso, excludeId = null) => {
    const startMs = new Date(startsIso).getTime();
    const endMs = new Date(endsIso).getTime();
    const { data: rows, error } = await db
      .from('event_items')
      .select('id, starts_at, ends_at');
    if (error) return { error };
    const overlaps = (rows || []).some((row) => {
      if (excludeId && row.id === excludeId) return false;
      const rStart = new Date(row.starts_at).getTime();
      const rEnd = new Date(row.ends_at).getTime();
      return startMs < rEnd && endMs > rStart;
    });
    return { overlaps };
  };

  // ---------------------------------------------------------------------------
  // Stage Schedule Items
  // ---------------------------------------------------------------------------
  if (action === 'add_event_item') {
    const { data, error } = await authed.rpc('admin_add_event_item_safe', {
      p_title: safePayload.title,
      p_stage_location: safePayload.stage_location || 'သုံးထပ်ဆောင် Hall',
      p_starts_at: safePayload.starts_at,
      p_ends_at: safePayload.ends_at,
    });

    if (!error) return res.status(200).json(data);
    if (!isPermDenied(error) || !service) {
      return res.status(400).json({ error: error.message });
    }

    // Fallback with verified admin + service role when authenticated lacks table GRANTs
    const title = String(safePayload.title || '').trim();
    if (!title) return res.status(400).json({ error: 'Event title is required' });
    if (
      !safePayload.starts_at ||
      !safePayload.ends_at ||
      new Date(safePayload.ends_at).getTime() <= new Date(safePayload.starts_at).getTime()
    ) {
      return res.status(400).json({ error: 'Invalid event time range' });
    }
    const overlapCheck = await checkOverlap(safePayload.starts_at, safePayload.ends_at);
    if (overlapCheck.error) return res.status(400).json({ error: overlapCheck.error.message });
    if (overlapCheck.overlaps) {
      return res.status(400).json({ error: 'This event overlaps another scheduled event' });
    }
    const { data: inserted, error: insErr } = await db
      .from('event_items')
      .insert({
        title,
        stage_location: String(safePayload.stage_location || '').trim() || 'သုံးထပ်ဆောင် Hall',
        starts_at: safePayload.starts_at,
        ends_at: safePayload.ends_at,
        is_published: true,
      })
      .select('id')
      .single();
    if (insErr) return res.status(400).json({ error: insErr.message });
    return res.status(200).json({ ok: true, id: inserted?.id });
  }

  if (action === 'update_event_item') {
    const { data, error } = await authed.rpc('admin_update_event_item_safe', {
      p_id: safePayload.id,
      p_title: safePayload.title,
      p_stage_location: safePayload.stage_location || 'သုံးထပ်ဆောင် Hall',
      p_starts_at: safePayload.starts_at,
      p_ends_at: safePayload.ends_at,
    });

    if (!error) return res.status(200).json(data);
    if (!isPermDenied(error) || !service) {
      return res.status(400).json({ error: error.message });
    }

    const title = String(safePayload.title || '').trim();
    if (!safePayload.id || !title) {
      return res.status(400).json({ error: 'Event ID and title are required' });
    }
    if (
      !safePayload.starts_at ||
      !safePayload.ends_at ||
      new Date(safePayload.ends_at).getTime() <= new Date(safePayload.starts_at).getTime()
    ) {
      return res.status(400).json({ error: 'Invalid event time range' });
    }
    const { data: existing, error: exErr } = await db
      .from('event_items')
      .select('completed_at')
      .eq('id', safePayload.id)
      .maybeSingle();
    if (exErr) return res.status(400).json({ error: exErr.message });
    if (!existing) return res.status(400).json({ error: 'Event not found' });
    if (existing.completed_at) {
      return res.status(400).json({ error: 'A completed event cannot be edited' });
    }
    const overlapCheck = await checkOverlap(
      safePayload.starts_at,
      safePayload.ends_at,
      safePayload.id
    );
    if (overlapCheck.error) return res.status(400).json({ error: overlapCheck.error.message });
    if (overlapCheck.overlaps) {
      return res.status(400).json({ error: 'This event overlaps another scheduled event' });
    }
    const { error: updErr } = await db
      .from('event_items')
      .update({
        title,
        stage_location: String(safePayload.stage_location || '').trim() || 'သုံးထပ်ဆောင် Hall',
        starts_at: safePayload.starts_at,
        ends_at: safePayload.ends_at,
        updated_at: new Date().toISOString(),
      })
      .eq('id', safePayload.id);
    if (updErr) return res.status(400).json({ error: updErr.message });
    return res.status(200).json({ ok: true });
  }

  if (action === 'complete_event_and_shift') {
    const { data, error } = await authed.rpc('admin_complete_event_and_shift', {
      p_event_id: safePayload.id,
    });

    if (!error) return res.status(200).json(data);
    if (!isPermDenied(error) || !service) {
      return res.status(400).json({ error: error.message });
    }

    const { data: ev, error: evErr } = await db
      .from('event_items')
      .select('*')
      .eq('id', safePayload.id)
      .maybeSingle();
    if (evErr) return res.status(400).json({ error: evErr.message });
    if (!ev) return res.status(400).json({ error: 'Event not found' });
    if (ev.completed_at) return res.status(400).json({ error: 'This event is already completed' });

    const doneMs = Date.now();
    const startMs = new Date(ev.starts_at).getTime();
    const endMs = new Date(ev.ends_at).getTime();
    if (doneMs <= startMs) {
      return res.status(400).json({ error: 'An event cannot be marked done before it starts' });
    }
    const doneIso = new Date(doneMs).toISOString();
    const deltaMs = doneMs - endMs;

    const { error: updEvErr } = await db
      .from('event_items')
      .update({ ends_at: doneIso, completed_at: doneIso, updated_at: doneIso })
      .eq('id', ev.id);
    if (updEvErr) return res.status(400).json({ error: updEvErr.message });

    const { data: laterItems } = await db
      .from('event_items')
      .select('id, starts_at, ends_at')
      .neq('id', ev.id)
      .is('completed_at', null)
      .gte('starts_at', ev.ends_at);

    let shiftedCount = 0;
    for (const later of laterItems || []) {
      const nextStart = new Date(new Date(later.starts_at).getTime() + deltaMs).toISOString();
      const nextEnd = new Date(new Date(later.ends_at).getTime() + deltaMs).toISOString();
      await db
        .from('event_items')
        .update({ starts_at: nextStart, ends_at: nextEnd, updated_at: doneIso })
        .eq('id', later.id);
      shiftedCount += 1;
    }

    await db
      .from('event_control')
      .update({ override_activity_id: null, time_offset_minutes: 0, updated_at: doneIso })
      .eq('id', 1);

    return res.status(200).json({
      ok: true,
      completed_at: doneIso,
      shifted_events: shiftedCount,
      shift_seconds: deltaMs / 1000,
    });
  }

  if (action === 'delete_event_item') {
    const { error } = await db.from('event_items').delete().eq('id', safePayload.id);
    if (error) return res.status(400).json({ error: error.message });
    return res.status(200).json({ ok: true });
  }

  if (action === 'delete_all_event_items') {
    await db
      .from('event_control')
      .update({
        override_activity_id: null,
        override_started_at: null,
        time_offset_minutes: 0,
        updated_at: new Date().toISOString(),
      })
      .eq('id', 1);

    const { error } = await db.from('event_items').delete().not('id', 'is', null);
    if (error) return res.status(400).json({ error: error.message });
    return res.status(200).json({ ok: true, message: 'All schedule events deleted.' });
  }

  if (action === 'delete_all_awards') {
    const forceDelete = Boolean(safePayload.force);
    const { count: voteCount, error: voteCheckErr } = await db
      .from('votes')
      .select('id', { count: 'exact', head: true });

    if (voteCheckErr) return res.status(400).json({ error: voteCheckErr.message });

    if ((voteCount || 0) > 0 && !forceDelete) {
      return res.status(200).json({
        ok: false,
        needsForceConfirm: true,
        voteCount: voteCount || 0,
        message: `There are ${voteCount} recorded vote(s). Confirm to permanently delete ALL awards and those votes.`,
      });
    }

    if ((voteCount || 0) > 0) {
      const { error: rpcErr } = await db.rpc('admin_force_delete_all_awards');
      if (rpcErr) {
        const { error: delVotesErr } = await db.from('votes').delete().not('id', 'is', null);
        if (delVotesErr) {
          return res.status(400).json({
            error:
              'Please run the updated SQL cleanup functions (001_fix_voting_system.sql) in Supabase once to delete awards that already have votes.',
          });
        }
        await db.from('award_nominees').delete().not('award_id', 'is', null);
        const { error: delAwardsErr } = await db.from('awards').delete().not('id', 'is', null);
        if (delAwardsErr) return res.status(400).json({ error: delAwardsErr.message });
      }
    } else {
      const { error: delLinksErr } = await db.from('award_nominees').delete().not('award_id', 'is', null);
      if (delLinksErr) return res.status(400).json({ error: delLinksErr.message });
      const { error: delAwardsErr } = await db.from('awards').delete().not('id', 'is', null);
      if (delAwardsErr) return res.status(400).json({ error: delAwardsErr.message });
    }

    return res.status(200).json({ ok: true, message: 'All awards deleted.' });
  }

  if (action === 'delete_all_candidates') {
    const forceDelete = Boolean(safePayload.force);
    const { count: voteCount, error: voteCheckErr } = await db
      .from('votes')
      .select('id', { count: 'exact', head: true });

    if (voteCheckErr) return res.status(400).json({ error: voteCheckErr.message });

    if ((voteCount || 0) > 0 && !forceDelete) {
      return res.status(200).json({
        ok: false,
        needsForceConfirm: true,
        voteCount: voteCount || 0,
        message: `There are ${voteCount} recorded vote(s). Confirm to permanently delete ALL nominees and those votes.`,
      });
    }

    // Collect uploaded candidate image paths for cleanup
    const { data: allCandidates } = await db
      .from('candidates')
      .select('photo_1_url, photo_2_url, photo_3_url');

    if ((voteCount || 0) > 0) {
      const { error: rpcErr } = await db.rpc('admin_force_delete_all_candidates');
      if (rpcErr) {
        const { error: delVotesErr } = await db.from('votes').delete().not('id', 'is', null);
        if (delVotesErr) {
          return res.status(400).json({
            error:
              'Please run the updated SQL cleanup functions (001_fix_voting_system.sql) in Supabase once to delete nominees that already have votes.',
          });
        }
        await db.from('award_nominees').delete().not('candidate_id', 'is', null);
        const { error: delCandErr } = await db.from('candidates').delete().not('id', 'is', null);
        if (delCandErr) return res.status(400).json({ error: delCandErr.message });
      }
    } else {
      const { error: delLinksErr } = await db.from('award_nominees').delete().not('candidate_id', 'is', null);
      if (delLinksErr) return res.status(400).json({ error: delLinksErr.message });
      const { error: delCandErr } = await db.from('candidates').delete().not('id', 'is', null);
      if (delCandErr) return res.status(400).json({ error: delCandErr.message });
    }

    if (service && Array.isArray(allCandidates) && allCandidates.length > 0) {
      const paths = allCandidates
        .flatMap((c) => [c.photo_1_url, c.photo_2_url, c.photo_3_url])
        .map((url) => extractMediaPathFromUrl(url))
        .filter(Boolean);
      if (paths.length > 0) {
        await service.storage.from(MEDIA_BUCKET).remove(paths).catch(() => {});
      }
    }

    return res.status(200).json({ ok: true, message: 'All nominees deleted.' });
  }

  // ---------------------------------------------------------------------------
  // Awards Management (Add, Edit, Deactivate, Delete unused)
  // ---------------------------------------------------------------------------
  if (action === 'add_award') {
    const name = String(safePayload.name || '').trim();
    if (!name) return res.status(400).json({ error: 'Award name is required.' });

    const baseId = slugifyAwardId(safePayload.id || name);
    if (!baseId) {
      return res.status(400).json({
        error: 'Award name must contain at least one English letter or number for its ID.',
      });
    }

    let finalId = baseId;
    const { data: existing } = await db.from('awards').select('id').eq('id', finalId).maybeSingle();
    if (existing) {
      finalId = `${baseId}_${Math.floor(100 + Math.random() * 900)}`;
    }

    const allowedGender = ['any', 'male', 'female'].includes(safePayload.target_gender)
      ? safePayload.target_gender
      : 'any';

    let insertPayload = {
      id: finalId,
      name,
      target_gender: allowedGender,
      is_active: safePayload.is_active !== false,
      sort_order: Number.isFinite(Number(safePayload.sort_order))
        ? Number(safePayload.sort_order)
        : 0,
    };

    let { data, error } = await db.from('awards').insert(insertPayload).select('*').single();

    // Graceful retry if target_gender column hasn't been added to DB yet
    if (error && String(error.message || '').includes('target_gender')) {
      delete insertPayload.target_gender;
      const retry = await db.from('awards').insert(insertPayload).select('*').single();
      data = retry.data;
      error = retry.error;
    }

    if (error) return res.status(400).json({ error: error.message });
    return res.status(200).json({ ok: true, award: data });
  }

  if (action === 'update_award') {
    const id = String(safePayload.id || '').trim();
    if (!id) return res.status(400).json({ error: 'Award ID is required.' });

    const updateFields = {};
    if ('name' in safePayload) {
      const name = String(safePayload.name || '').trim();
      if (!name) return res.status(400).json({ error: 'Award name cannot be empty.' });
      updateFields.name = name;
    }
    if ('target_gender' in safePayload) {
      updateFields.target_gender = ['any', 'male', 'female'].includes(safePayload.target_gender)
        ? safePayload.target_gender
        : 'any';
    }
    if ('is_active' in safePayload) {
      updateFields.is_active = Boolean(safePayload.is_active);
    }
    if ('sort_order' in safePayload) {
      updateFields.sort_order = Number(safePayload.sort_order) || 0;
    }

    let { data, error } = await db
      .from('awards')
      .update(updateFields)
      .eq('id', id)
      .select('*')
      .single();

    if (error && String(error.message || '').includes('target_gender')) {
      delete updateFields.target_gender;
      if (Object.keys(updateFields).length === 0) {
        return res.status(400).json({
          error: 'Please run the latest SQL migration to enable Boys/Girls/All award selection.',
        });
      }
      const retry = await db
        .from('awards')
        .update(updateFields)
        .eq('id', id)
        .select('*')
        .single();
      data = retry.data;
      error = retry.error;
    }

    if (error) return res.status(400).json({ error: error.message });
    return res.status(200).json({ ok: true, award: data });
  }

  if (action === 'delete_award') {
    const id = String(safePayload.id || '').trim();
    if (!id) return res.status(400).json({ error: 'Award ID is required.' });

    const { error } = await db.from('awards').delete().eq('id', id);
    if (error) {
      const isFkConflict =
        error.code === '23503' || String(error.message || '').toLowerCase().includes('foreign key');
      if (isFkConflict) {
        const { error: deactivateErr } = await db
          .from('awards')
          .update({ is_active: false })
          .eq('id', id);
        if (deactivateErr) return res.status(400).json({ error: deactivateErr.message });
        return res.status(200).json({
          ok: true,
          deactivated: true,
          message:
            'This award has existing nominees or votes, so it was deactivated instead of deleted.',
        });
      }
      return res.status(400).json({ error: error.message });
    }
    return res.status(200).json({ ok: true, deactivated: false });
  }

  // Replace the list of nominees assigned to a single award (diff sync)
  if (action === 'set_award_nominees') {
    const awardId = String(safePayload.award_id || '').trim();
    const candidateIds = Array.isArray(safePayload.candidate_ids)
      ? Array.from(new Set(safePayload.candidate_ids.filter(Boolean)))
      : null;

    if (!awardId || !candidateIds) {
      return res.status(400).json({ error: 'award_id and candidate_ids array are required.' });
    }

    const { data: currentRows, error: fetchErr } = await db
      .from('award_nominees')
      .select('candidate_id')
      .eq('award_id', awardId);

    if (fetchErr) return res.status(400).json({ error: fetchErr.message });

    const currentSet = new Set((currentRows || []).map((r) => r.candidate_id));
    const targetSet = new Set(candidateIds);

    const toAdd = candidateIds.filter((cid) => !currentSet.has(cid));
    const toRemove = Array.from(currentSet).filter((cid) => !targetSet.has(cid));

    if (toRemove.length > 0) {
      const { error: delErr } = await db
        .from('award_nominees')
        .delete()
        .eq('award_id', awardId)
        .in('candidate_id', toRemove);
      if (delErr) return res.status(400).json({ error: delErr.message });
    }

    if (toAdd.length > 0) {
      const rows = toAdd.map((cid) => ({ award_id: awardId, candidate_id: cid }));
      const { error: insErr } = await db.from('award_nominees').insert(rows);
      if (insErr) return res.status(400).json({ error: insErr.message });
    }

    return res.status(200).json({ ok: true, added: toAdd.length, removed: toRemove.length });
  }

  // Replace the list of awards assigned to a single candidate (diff sync)
  if (action === 'set_candidate_awards') {
    const candidateId = String(safePayload.candidate_id || '').trim();
    const awardIds = Array.isArray(safePayload.award_ids)
      ? Array.from(new Set(safePayload.award_ids.filter(Boolean)))
      : null;

    if (!candidateId || !awardIds) {
      return res.status(400).json({ error: 'candidate_id and award_ids array are required.' });
    }

    const { data: currentRows, error: fetchErr } = await db
      .from('award_nominees')
      .select('award_id')
      .eq('candidate_id', candidateId);

    if (fetchErr) return res.status(400).json({ error: fetchErr.message });

    const currentSet = new Set((currentRows || []).map((r) => r.award_id));
    const targetSet = new Set(awardIds);

    const toAdd = awardIds.filter((aid) => !currentSet.has(aid));
    const toRemove = Array.from(currentSet).filter((aid) => !targetSet.has(aid));

    if (toRemove.length > 0) {
      const { error: delErr } = await db
        .from('award_nominees')
        .delete()
        .eq('candidate_id', candidateId)
        .in('award_id', toRemove);
      if (delErr) return res.status(400).json({ error: delErr.message });
    }

    if (toAdd.length > 0) {
      const rows = toAdd.map((aid) => ({ award_id: aid, candidate_id: candidateId }));
      const { error: insErr } = await db.from('award_nominees').insert(rows);
      if (insErr) return res.status(400).json({ error: insErr.message });
    }

    return res.status(200).json({ ok: true, added: toAdd.length, removed: toRemove.length });
  }

  // ---------------------------------------------------------------------------
  // Candidates (Nominees)
  // ---------------------------------------------------------------------------
  if (action === 'add_candidate') {
    const p1 = safePayload.photo_1_url || null;
    const p2 = safePayload.photo_2_url || null;
    const p3 = safePayload.photo_3_url || null;

    if (!isValidPhotoUrl(p1) || !isValidPhotoUrl(p2) || !isValidPhotoUrl(p3)) {
      return res.status(400).json({ error: 'Invalid photo URL format.' });
    }

    const fullName = String(safePayload.full_name || '').trim();
    if (!fullName) {
      return res.status(400).json({ error: 'Candidate full name is required.' });
    }

    const { data: created, error } = await db
      .from('candidates')
      .insert({
        category: null,
        gender: safePayload.gender === 'female' ? 'female' : 'male',
        contestant_no: Number(safePayload.contestant_no) || 1,
        full_name: fullName,
        major_or_year: String(safePayload.major_or_year || 'Section A').trim(),
        photo_1_url: p1,
        photo_2_url: p2,
        photo_3_url: p3,
        is_published: safePayload.is_published ?? true,
      })
      .select('*')
      .single();

    if (error) return res.status(400).json({ error: error.message });

    // Optional: immediately assign awards on creation (roll back candidate if this fails)
    if (Array.isArray(safePayload.award_ids) && safePayload.award_ids.length > 0 && created?.id) {
      const uniqueAwardIds = Array.from(new Set(safePayload.award_ids.filter(Boolean)));
      const rows = uniqueAwardIds.map((aid) => ({
        award_id: aid,
        candidate_id: created.id,
      }));
      const { error: nomErr } = await db.from('award_nominees').insert(rows);
      if (nomErr) {
        await db.from('candidates').delete().eq('id', created.id);
        return res.status(400).json({ error: nomErr.message });
      }
    }

    return res.status(200).json({ ok: true, candidate: created });
  }

  if (action === 'update_candidate') {
    const updatePayload = {
      category: null,
      gender: safePayload.gender === 'female' ? 'female' : 'male',
      contestant_no: Number(safePayload.contestant_no) || 1,
      full_name: String(safePayload.full_name || '').trim(),
      major_or_year: String(safePayload.major_or_year || 'Section A').trim(),
      is_published: safePayload.is_published ?? true,
    };

    if (!updatePayload.full_name) {
      return res.status(400).json({ error: 'Candidate full name is required.' });
    }

    for (const field of ['photo_1_url', 'photo_2_url', 'photo_3_url']) {
      if (safePayload[field] !== undefined) {
        if (!isValidPhotoUrl(safePayload[field])) {
          return res.status(400).json({ error: `Invalid URL for ${field}.` });
        }
        updatePayload[field] = safePayload[field] || null;
      }
    }

    const { error } = await db
      .from('candidates')
      .update(updatePayload)
      .eq('id', safePayload.id);

    if (error) return res.status(400).json({ error: error.message });

    // Optional: sync awards if award_ids array was provided
    if (Array.isArray(safePayload.award_ids) && safePayload.id) {
      const { data: currentRows, error: fetchErr } = await db
        .from('award_nominees')
        .select('award_id')
        .eq('candidate_id', safePayload.id);

      if (fetchErr) return res.status(400).json({ error: fetchErr.message });

      const currentSet = new Set((currentRows || []).map((r) => r.award_id));
      const targetIds = Array.from(new Set(safePayload.award_ids.filter(Boolean)));
      const targetSet = new Set(targetIds);

      const toAdd = targetIds.filter((aid) => !currentSet.has(aid));
      const toRemove = Array.from(currentSet).filter((aid) => !targetSet.has(aid));

      if (toRemove.length > 0) {
        const { error: delErr } = await db
          .from('award_nominees')
          .delete()
          .eq('candidate_id', safePayload.id)
          .in('award_id', toRemove);
        if (delErr) return res.status(400).json({ error: delErr.message });
      }
      if (toAdd.length > 0) {
        const { error: insErr } = await db
          .from('award_nominees')
          .insert(toAdd.map((aid) => ({ award_id: aid, candidate_id: safePayload.id })));
        if (insErr) return res.status(400).json({ error: insErr.message });
      }
    }

    return res.status(200).json({ ok: true });
  }

  if (action === 'delete_candidate') {
    const candidateId = String(safePayload.id || '').trim();
    const forceDelete = Boolean(safePayload.force);
    if (!candidateId) {
      return res.status(400).json({ error: 'Candidate ID is required.' });
    }

    // Fetch photo URLs first so we can clean up uploaded images after deletion
    const { data: existingCandidate } = await db
      .from('candidates')
      .select('photo_1_url, photo_2_url, photo_3_url')
      .eq('id', candidateId)
      .maybeSingle();

    const cleanupPhotos = async () => {
      if (!service || !existingCandidate) return;
      const paths = [
        existingCandidate.photo_1_url,
        existingCandidate.photo_2_url,
        existingCandidate.photo_3_url,
      ]
        .map((url) => extractMediaPathFromUrl(url))
        .filter(Boolean);
      if (paths.length > 0) {
        await service.storage.from(MEDIA_BUCKET).remove(paths).catch(() => {});
      }
    };

    // Check how many votes exist for this candidate
    const { count: voteCount, error: voteCheckErr } = await db
      .from('votes')
      .select('id', { count: 'exact', head: true })
      .eq('candidate_id', candidateId);

    if (voteCheckErr) {
      return res.status(400).json({ error: voteCheckErr.message });
    }

    if ((voteCount || 0) > 0) {
      if (!forceDelete) {
        return res.status(200).json({
          ok: false,
          needsForceConfirm: true,
          hasVotes: true,
          voteCount: voteCount || 0,
          message: `This nominee has ${voteCount} vote(s). Confirm to permanently delete them and those vote(s).`,
        });
      }

      // Force-delete test nominee including votes via server-only RPC
      const { data: rpcRes, error: rpcErr } = await db.rpc('admin_force_delete_candidate', {
        p_candidate_id: candidateId,
      });

      if (rpcErr) {
        // Fallback: attempt direct delete via service role in case the DB trigger isn't blocking
        const { error: directVotesErr } = await db
          .from('votes')
          .delete()
          .eq('candidate_id', candidateId);

        if (!directVotesErr) {
          const { error: directLinkErr } = await db
            .from('award_nominees')
            .delete()
            .eq('candidate_id', candidateId);
          if (directLinkErr) return res.status(400).json({ error: directLinkErr.message });

          const { error: directCandErr } = await db
            .from('candidates')
            .delete()
            .eq('id', candidateId);
          if (directCandErr) return res.status(400).json({ error: directCandErr.message });

          await cleanupPhotos();
          return res.status(200).json({
            ok: true,
            archived: false,
            deleted: true,
            deletedVotes: voteCount || 0,
            message: `Nominee and ${voteCount || 0} vote(s) permanently deleted.`,
          });
        }

        return res.status(400).json({
          error:
            'Run the short SQL command (admin_force_delete_candidate) in Supabase SQL Editor once so the vote-protection trigger allows admin cleanup.',
        });
      }

      await cleanupPhotos();
      return res.status(200).json({
        ok: true,
        archived: false,
        deleted: true,
        deletedVotes: rpcRes?.deletedVotes ?? voteCount ?? 0,
        message: `Nominee and ${rpcRes?.deletedVotes ?? voteCount ?? 0} vote(s) permanently deleted.`,
      });
    }

    // No votes exist -> remove award nominee assignments first so FK won't block delete
    const { error: unlinkErr } = await db
      .from('award_nominees')
      .delete()
      .eq('candidate_id', candidateId);

    if (unlinkErr) {
      return res.status(400).json({ error: unlinkErr.message });
    }

    const { error: delErr } = await db.from('candidates').delete().eq('id', candidateId);

    if (delErr) {
      return res.status(400).json({ error: delErr.message });
    }

    await cleanupPhotos();

    return res.status(200).json({
      ok: true,
      archived: false,
      deleted: true,
      message: 'Nominee permanently deleted.',
    });
  }

  // ---------------------------------------------------------------------------
  // Memorial Photos
  // ---------------------------------------------------------------------------
  if (action === 'add_memorial_photo') {
    const photoUrl = String(safePayload.photo_url || '').trim();
    if (!photoUrl || !isValidPhotoUrl(photoUrl)) {
      return res.status(400).json({ error: 'A valid photo URL is required.' });
    }
    const { error } = await db.from('memorial_photos').insert({
      caption: String(safePayload.caption || '').trim(),
      photo_url: photoUrl,
      is_published: true,
    });
    if (error) return res.status(400).json({ error: error.message });
    return res.status(200).json({ ok: true });
  }

  if (action === 'update_memorial_photo') {
    const { error } = await db
      .from('memorial_photos')
      .update({
        caption: String(safePayload.caption ?? '').trim(),
        is_published: Boolean(safePayload.is_published),
      })
      .eq('id', safePayload.id);
    if (error) return res.status(400).json({ error: error.message });
    return res.status(200).json({ ok: true });
  }

  if (action === 'delete_memorial_photo') {
    // Look up URL before delete so we can best-effort remove from Storage
    const { data: existing } = await db
      .from('memorial_photos')
      .select('photo_url')
      .eq('id', safePayload.id)
      .maybeSingle();

    const { error } = await db.from('memorial_photos').delete().eq('id', safePayload.id);
    if (error) return res.status(400).json({ error: error.message });

    if (service && existing?.photo_url) {
      const storagePath = extractMediaPathFromUrl(existing.photo_url);
      if (storagePath) {
        await service.storage.from(MEDIA_BUCKET).remove([storagePath]).catch(() => {});
      }
    }

    return res.status(200).json({ ok: true });
  }

  return res.status(400).json({ error: 'Unknown action' });
}
