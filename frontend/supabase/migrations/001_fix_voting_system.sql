-- =============================================================================
-- School Welcome Voting System - Consolidated Minimal SQL Migration
-- Run once in the Supabase SQL Editor. Safe and idempotent to re-run.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Ensure pgcrypto is available in the `extensions` schema (used by sha256)
-- -----------------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

-- -----------------------------------------------------------------------------
-- 2. event_control: add explicit admin publish override & live start anchor
--    - results_published = true  -> immediately public to students
--    - results_published = false -> hidden until results_publish_at (if set)
--    - override_started_at       -> exact moment admin clicked "Set Live"
-- -----------------------------------------------------------------------------
ALTER TABLE public.event_control
  ADD COLUMN IF NOT EXISTS results_published boolean NOT NULL DEFAULT false;

ALTER TABLE public.event_control
  ADD COLUMN IF NOT EXISTS override_started_at timestamptz;

-- -----------------------------------------------------------------------------
-- 2b. awards: add explicit target_gender ('all'/'any', 'male', 'female')
--     so admins choose Boys / Girls / All directly when creating an award
-- -----------------------------------------------------------------------------
ALTER TABLE public.awards
  ADD COLUMN IF NOT EXISTS target_gender text NOT NULL DEFAULT 'any';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'awards_target_gender_check'
      AND conrelid = 'public.awards'::regclass
  ) THEN
    ALTER TABLE public.awards
      ADD CONSTRAINT awards_target_gender_check
      CHECK (target_gender IN ('any', 'male', 'female'));
  END IF;
END $$;

-- Backfill existing default awards if they are still set to 'any'
UPDATE public.awards SET target_gender = 'male'
WHERE target_gender = 'any' AND lower(id) IN ('king', 'prince');

UPDATE public.awards SET target_gender = 'female'
WHERE target_gender = 'any' AND lower(id) IN ('queen', 'princess');

-- Ensure row id=1 always exists
INSERT INTO public.event_control (id, time_offset_minutes, voting_open, results_published)
VALUES (1, 0, false, false)
ON CONFLICT (id) DO NOTHING;

-- -----------------------------------------------------------------------------
-- 3. Protect votes from ever being modified or deleted by students/clients
--    (Allows explicit server-only admin cleanup when force-deleting a test nominee)
-- -----------------------------------------------------------------------------
REVOKE INSERT, UPDATE, DELETE ON public.votes FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.prevent_vote_modification()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
BEGIN
  IF TG_OP = 'DELETE' AND current_setting('app.allow_admin_cleanup', true) = 'true' THEN
    RETURN OLD;
  END IF;
  RAISE EXCEPTION 'Submitted votes cannot be changed or deleted';
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_force_delete_candidate(p_candidate_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_deleted_votes integer := 0;
BEGIN
  IF p_candidate_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Candidate ID is required');
  END IF;

  PERFORM set_config('app.allow_admin_cleanup', 'true', true);

  DELETE FROM public.votes WHERE candidate_id = p_candidate_id;
  GET DIAGNOSTICS v_deleted_votes = ROW_COUNT;

  DELETE FROM public.award_nominees WHERE candidate_id = p_candidate_id;
  DELETE FROM public.candidates WHERE id = p_candidate_id;

  RETURN jsonb_build_object('ok', true, 'deletedVotes', v_deleted_votes);
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_force_delete_candidate(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_force_delete_candidate(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.admin_force_delete_all_candidates()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_deleted_votes integer := 0;
  v_deleted_candidates integer := 0;
BEGIN
  PERFORM set_config('app.allow_admin_cleanup', 'true', true);
  DELETE FROM public.votes;
  GET DIAGNOSTICS v_deleted_votes = ROW_COUNT;
  DELETE FROM public.award_nominees;
  DELETE FROM public.candidates;
  GET DIAGNOSTICS v_deleted_candidates = ROW_COUNT;
  RETURN jsonb_build_object(
    'ok', true,
    'deletedVotes', v_deleted_votes,
    'deletedCandidates', v_deleted_candidates
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_force_delete_all_awards()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_deleted_votes integer := 0;
  v_deleted_awards integer := 0;
BEGIN
  PERFORM set_config('app.allow_admin_cleanup', 'true', true);
  DELETE FROM public.votes;
  GET DIAGNOSTICS v_deleted_votes = ROW_COUNT;
  DELETE FROM public.award_nominees;
  DELETE FROM public.awards;
  GET DIAGNOSTICS v_deleted_awards = ROW_COUNT;
  RETURN jsonb_build_object(
    'ok', true,
    'deletedVotes', v_deleted_votes,
    'deletedAwards', v_deleted_awards
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_force_delete_all_candidates() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_force_delete_all_candidates() TO service_role;

REVOKE ALL ON FUNCTION public.admin_force_delete_all_awards() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_force_delete_all_awards() TO service_role;

DROP TRIGGER IF EXISTS trg_prevent_vote_update ON public.votes;
CREATE TRIGGER trg_prevent_vote_update
  BEFORE UPDATE ON public.votes
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_vote_modification();

DROP TRIGGER IF EXISTS trg_prevent_vote_delete ON public.votes;
CREATE TRIGGER trg_prevent_vote_delete
  BEFORE DELETE ON public.votes
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_vote_modification();

-- Ensure unique one-vote-per-code-per-award constraint exists (no-op if present)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'votes_code_id_category_key'
      AND conrelid = 'public.votes'::regclass
  ) THEN
    ALTER TABLE public.votes
      ADD CONSTRAINT votes_code_id_category_key UNIQUE (code_id, category);
  END IF;
END $$;

-- Helpful index for fast per-code progress lookup
CREATE INDEX IF NOT EXISTS idx_votes_code_id ON public.votes (code_id);
CREATE INDEX IF NOT EXISTS idx_votes_category ON public.votes (category);
CREATE INDEX IF NOT EXISTS idx_award_nominees_award_id ON public.award_nominees (award_id);
CREATE INDEX IF NOT EXISTS idx_award_nominees_candidate_id ON public.award_nominees (candidate_id);

-- -----------------------------------------------------------------------------
-- 4. Lock down vote_results view so students cannot bypass RLS directly
--    (Admin reads it via authenticated JWT; public API reads aggregates only
--     after checking results_published / results_publish_at server-side.)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.vote_results
WITH (security_invoker = true) AS
SELECT
  v.candidate_id,
  v.category,
  c.contestant_no,
  c.full_name,
  count(v.id)::integer AS vote_count
FROM public.votes v
JOIN public.candidates c ON c.id = v.candidate_id
GROUP BY v.candidate_id, v.category, c.contestant_no, c.full_name;

REVOKE ALL ON public.vote_results FROM anon;
GRANT SELECT ON public.vote_results TO authenticated;

-- -----------------------------------------------------------------------------
-- 5. Hardened cast_vote RPC (6-char code, no prefix, strict window & pause,
--    active/expiry checks, award active, nominee eligible, atomic single vote)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.cast_vote(
  p_code text,
  p_category text,
  p_candidate_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'extensions'
AS $function$
DECLARE
  v_now timestamptz := clock_timestamp();
  v_clean_code text;
  v_voting_open boolean;
  v_starts_at timestamptz;
  v_ends_at timestamptz;
  v_code_hash text;
  v_code_row public.voting_codes%rowtype;
  v_inserted integer;
  v_voted_categories text[];
BEGIN
  v_clean_code := upper(trim(coalesce(p_code, '')));

  -- Strictly require a 6-character alphanumeric code with no prefix
  IF v_clean_code !~ '^[A-Z0-9]{6}$'
     OR trim(coalesce(p_category, '')) = ''
     OR p_candidate_id IS NULL THEN
    RETURN jsonb_build_object(
      'ok', false,
      'error', 'Invalid voting information. Codes must be 6 letters or numbers.'
    );
  END IF;

  -- Load organizer controls and schedule
  SELECT voting_open, voting_starts_at, voting_ends_at
  INTO v_voting_open, v_starts_at, v_ends_at
  FROM public.event_control
  WHERE id = 1;

  IF NOT FOUND OR v_starts_at IS NULL OR v_ends_at IS NULL THEN
    RETURN jsonb_build_object(
      'ok', false,
      'error', 'Voting schedule has not been configured'
    );
  END IF;

  -- Respect admin pause button
  IF v_voting_open IS DISTINCT FROM true THEN
    RETURN jsonb_build_object(
      'ok', false,
      'error', 'Voting is currently paused'
    );
  END IF;

  -- Respect start time
  IF v_now < v_starts_at THEN
    RETURN jsonb_build_object(
      'ok', false,
      'error', 'Voting has not started yet'
    );
  END IF;

  -- Respect end time
  IF v_now >= v_ends_at THEN
    RETURN jsonb_build_object(
      'ok', false,
      'error', 'Voting is closed'
    );
  END IF;

  -- Award must exist and be active
  IF NOT EXISTS (
    SELECT 1
    FROM public.awards
    WHERE id = p_category
      AND is_active = true
  ) THEN
    RETURN jsonb_build_object(
      'ok', false,
      'error', 'This award is currently unavailable'
    );
  END IF;

  -- Nominee must be assigned to this award and published
  IF NOT EXISTS (
    SELECT 1
    FROM public.award_nominees an
    JOIN public.candidates c ON c.id = an.candidate_id
    WHERE an.award_id = p_category
      AND an.candidate_id = p_candidate_id
      AND c.is_published = true
  ) THEN
    RETURN jsonb_build_object(
      'ok', false,
      'error', 'This nominee is not eligible for this award'
    );
  END IF;

  -- Hash the 6-character code (SHA-256 hex)
  v_code_hash := encode(extensions.digest(v_clean_code, 'sha256'), 'hex');

  -- Lock the code row to prevent race conditions across devices/tabs
  SELECT *
  INTO v_code_row
  FROM public.voting_codes
  WHERE code_hash = v_code_hash
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'ok', false,
      'error', 'Invalid voting code'
    );
  END IF;

  IF v_code_row.is_active IS DISTINCT FROM true THEN
    RETURN jsonb_build_object(
      'ok', false,
      'error', 'This voting code is inactive'
    );
  END IF;

  -- Check individual expiration or voting deadline
  IF coalesce(v_code_row.expires_at, v_ends_at) <= v_now THEN
    RETURN jsonb_build_object(
      'ok', false,
      'error', 'This voting code has expired'
    );
  END IF;

  -- Insert strictly once per code per award
  INSERT INTO public.votes (code_id, category, candidate_id)
  VALUES (v_code_row.id, p_category, p_candidate_id)
  ON CONFLICT (code_id, category) DO NOTHING;

  GET DIAGNOSTICS v_inserted = ROW_COUNT;

  SELECT coalesce(array_agg(v.category ORDER BY v.created_at), ARRAY[]::text[])
  INTO v_voted_categories
  FROM public.votes v
  WHERE v.code_id = v_code_row.id;

  IF v_inserted = 0 THEN
    RETURN jsonb_build_object(
      'ok', false,
      'error', 'You have already voted for this award',
      'alreadyVoted', true,
      'votedAwards', v_voted_categories
    );
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'category', p_category,
    'votedAwards', v_voted_categories
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.cast_vote(text, text, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.cast_vote(text, text, uuid) TO anon, authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 6. check_voting_code RPC: validate 6-char code & load cross-device progress
--    Never reveals code_id, code_hash, or which candidate was voted for.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.check_voting_code(p_code text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'extensions'
AS $function$
DECLARE
  v_now timestamptz := clock_timestamp();
  v_clean_code text;
  v_code_hash text;
  v_code_row public.voting_codes%rowtype;
  v_voted_categories text[];
BEGIN
  v_clean_code := upper(trim(coalesce(p_code, '')));

  IF v_clean_code !~ '^[A-Z0-9]{6}$' THEN
    RETURN jsonb_build_object(
      'ok', false,
      'reason', 'format',
      'error', 'Enter your 6-character voting code (letters and numbers only).'
    );
  END IF;

  v_code_hash := encode(extensions.digest(v_clean_code, 'sha256'), 'hex');

  SELECT *
  INTO v_code_row
  FROM public.voting_codes
  WHERE code_hash = v_code_hash;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'ok', false,
      'reason', 'invalid',
      'error', 'Invalid voting code. Please check the 6 characters on your slip.'
    );
  END IF;

  IF v_code_row.is_active IS DISTINCT FROM true THEN
    RETURN jsonb_build_object(
      'ok', false,
      'reason', 'inactive',
      'error', 'This voting code is inactive.'
    );
  END IF;

  IF v_code_row.expires_at IS NOT NULL AND v_code_row.expires_at <= v_now THEN
    RETURN jsonb_build_object(
      'ok', false,
      'reason', 'expired',
      'error', 'This voting code has expired.'
    );
  END IF;

  SELECT coalesce(array_agg(v.category ORDER BY v.created_at), ARRAY[]::text[])
  INTO v_voted_categories
  FROM public.votes v
  WHERE v.code_id = v_code_row.id;

  RETURN jsonb_build_object(
    'ok', true,
    'code', v_clean_code,
    'votedAwards', v_voted_categories,
    'serverNow', v_now
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.check_voting_code(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.check_voting_code(text) TO anon, authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 7. Ensure schema & table privileges match RLS policies for ALL roles
--    (Fixes "permission denied for table award_nominees", "event_control", etc.)
-- -----------------------------------------------------------------------------
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

-- Service role (server-side Vercel API) gets full access
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT ALL ON ALL ROUTINES IN SCHEMA public TO service_role;

-- Authenticated admins (enforced by RLS is_admin() policies)
GRANT SELECT ON public.admin_users TO authenticated;

GRANT SELECT ON public.awards TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.awards TO authenticated;

GRANT SELECT ON public.award_nominees TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.award_nominees TO authenticated;

GRANT SELECT ON public.candidates TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.candidates TO authenticated;

GRANT SELECT ON public.event_control TO anon, authenticated;
GRANT INSERT, UPDATE ON public.event_control TO authenticated;

GRANT SELECT ON public.event_items TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.event_items TO authenticated;

GRANT SELECT ON public.memorial_photos TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.memorial_photos TO authenticated;

-- Votes are immutable: authenticated admins can read only; students vote via cast_vote() RPC
GRANT SELECT ON public.votes TO authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.votes FROM anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.voting_codes TO authenticated;
REVOKE ALL ON public.voting_codes FROM anon;

GRANT SELECT ON public.vote_results TO authenticated;
REVOKE ALL ON public.vote_results FROM anon;

-- Ensure schedule RPCs run cleanly even if called directly by an authenticated admin
GRANT EXECUTE ON FUNCTION public.is_admin() TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_add_event_item_safe(text, text, timestamptz, timestamptz) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_update_event_item_safe(uuid, text, text, timestamptz, timestamptz) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_complete_event_and_shift(uuid) TO authenticated, service_role;

-- Ensure future tables/sequences in public keep service_role access
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO service_role;

-- -----------------------------------------------------------------------------
-- 8. Supabase Storage bucket for nominee & memorial photos
--    Kept private so all student traffic goes through Vercel /api/media proxy
--    (no VPN required for students to view uploaded photos).
-- -----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'event-media',
  'event-media',
  false,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
ON CONFLICT (id) DO NOTHING;

-- Notify PostgREST to reload schema cache
NOTIFY pgrst, 'reload schema';
