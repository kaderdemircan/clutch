ALTER TABLE public.coaches ADD COLUMN review_requested_at timestamptz;

-- Existing listings must also pass review. Keep their IDs and booking history.
UPDATE public.coaches
SET review_requested_at = CASE WHEN btrim(specialty) <> '' AND btrim(bio) <> ''
    AND experience_years BETWEEN 0 AND 80 THEN now() END,
    published_at = NULL, is_available = false
WHERE published_at IS NOT NULL;

CREATE FUNCTION public.is_coach_admin() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM auth.users
    WHERE id = auth.uid() AND email_confirmed_at IS NOT NULL
      AND lower(email) = 'kaderdemircaann@gmail.com'
  );
$$;

CREATE FUNCTION public.can_read_booked_coach(p_coach uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.coach_bookings
    WHERE coach_id = p_coach AND student_id = auth.uid()
  );
$$;

DROP POLICY "Published coaches and own drafts are readable" ON public.coaches;
CREATE POLICY "Read published, owned, booked or reviewable profiles"
ON public.coaches FOR SELECT
USING (published_at IS NOT NULL OR user_id = (SELECT auth.uid())
  OR public.can_read_booked_coach(id)
  OR (review_requested_at IS NOT NULL AND (SELECT public.is_coach_admin())));
CREATE OR REPLACE FUNCTION public.save_coach_profile(
  p_game public.supported_game, p_specialty text, p_experience_years integer,
  p_bio text, p_publish boolean DEFAULT false
) RETURNS public.coaches
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_specialty text := nullif(btrim(p_specialty, E' \t\n\r'), '');
  v_bio text := nullif(btrim(p_bio, E' \t\n\r'), '');
  v_complete boolean := v_specialty IS NOT NULL AND p_experience_years IS NOT NULL AND v_bio IS NOT NULL;
  v_listing public.coaches;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'Sign in to manage your coach profile.' USING ERRCODE = '42501';
  END IF;
  IF p_game IS NULL OR p_publish IS NULL OR length(v_specialty) > 120
     OR length(v_bio) > 500 OR p_experience_years NOT BETWEEN 0 AND 80 THEN
    RAISE EXCEPTION 'Choose a game and enter valid coaching details.' USING ERRCODE = '22023';
  END IF;
  IF p_publish AND NOT v_complete THEN
    RAISE EXCEPTION 'Enter a specialty, years of experience and a short bio to publish.' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.coaches AS existing
    (user_id, game, specialty, experience_years, bio, hourly_rate, review_requested_at, is_available)
  VALUES
    (v_user, p_game, v_specialty, p_experience_years, v_bio, 0,
     CASE WHEN p_publish THEN now() END, false)
  ON CONFLICT (user_id, game) DO UPDATE
    SET specialty = excluded.specialty,
        experience_years = excluded.experience_years,
        bio = excluded.bio,
        review_requested_at = CASE WHEN existing.published_at IS NULL THEN excluded.review_requested_at END,
        is_available = existing.is_available OR (existing.published_at IS NOT NULL AND p_publish)
    WHERE existing.published_at IS NULL OR v_complete
  RETURNING * INTO v_listing;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'A published profile requires a specialty, years of experience and a short bio.' USING ERRCODE = '22023';
  END IF;
  RETURN v_listing;
END;
$$;

CREATE FUNCTION public.review_coach_profile(
  p_id uuid, p_requested_at timestamptz, p_approve boolean
) RETURNS public.coaches
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE v_listing public.coaches;
BEGIN
  IF NOT public.is_coach_admin() THEN
    RAISE EXCEPTION 'Coach approval requires an administrator.' USING ERRCODE = '42501';
  END IF;
  IF p_approve IS NULL THEN
    RAISE EXCEPTION 'Choose an approval decision.' USING ERRCODE = '22023';
  END IF;
  UPDATE public.coaches
    SET review_requested_at = NULL,
        published_at = CASE WHEN p_approve THEN now() END,
        is_available = p_approve
    WHERE id = p_id AND published_at IS NULL AND review_requested_at = p_requested_at
    RETURNING * INTO v_listing;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'This application changed. Refresh the queue before reviewing it.';
  END IF;
  RETURN v_listing;
END;
$$;

REVOKE ALL ON FUNCTION public.is_coach_admin(), public.can_read_booked_coach(uuid),
  public.review_coach_profile(uuid, timestamptz, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_coach_admin(), public.can_read_booked_coach(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.review_coach_profile(uuid, timestamptz, boolean) TO authenticated;
