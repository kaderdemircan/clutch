ALTER TABLE public.coaches ADD COLUMN published_at timestamptz;

-- Preserve the publication and availability of existing listings.
UPDATE public.coaches SET published_at = created_at;

ALTER TABLE public.coaches
  ALTER COLUMN is_available SET DEFAULT false,
  ADD CONSTRAINT coaches_available_requires_publication
    CHECK (NOT is_available OR published_at IS NOT NULL);

DROP POLICY "Coaches are publicly readable" ON public.coaches;
CREATE POLICY "Published coaches and own drafts are readable"
  ON public.coaches FOR SELECT
  USING (published_at IS NOT NULL OR user_id = (SELECT auth.uid()));

CREATE FUNCTION public.save_coach_profile(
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
    (user_id, game, specialty, experience_years, bio, hourly_rate, published_at, is_available)
  VALUES
    (v_user, p_game, v_specialty, p_experience_years, v_bio, 0,
     CASE WHEN p_publish THEN now() END, p_publish)
  ON CONFLICT (user_id, game) DO UPDATE
    SET specialty = excluded.specialty,
        experience_years = excluded.experience_years,
        bio = excluded.bio,
        published_at = coalesce(existing.published_at, excluded.published_at),
        is_available = existing.is_available OR excluded.is_available
    WHERE existing.published_at IS NULL OR v_complete
  RETURNING * INTO v_listing;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'A published profile requires a specialty, years of experience and a short bio.' USING ERRCODE = '22023';
  END IF;
  RETURN v_listing;
END;
$$;

CREATE FUNCTION public.pause_coach_bookings(p_game public.supported_game)
RETURNS public.coaches
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_listing public.coaches;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Sign in to manage your coach profile.' USING ERRCODE = '42501';
  END IF;
  -- The request RPC takes a share lock on this same listing before reading availability.
  UPDATE public.coaches SET is_available = false
    WHERE user_id = auth.uid() AND game = p_game AND published_at IS NOT NULL
    RETURNING * INTO v_listing;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'You do not have a published profile for this game.' USING ERRCODE = '42501';
  END IF;
  RETURN v_listing;
END;
$$;

REVOKE ALL ON FUNCTION public.save_coach_profile(public.supported_game, text, integer, text, boolean),
  public.pause_coach_bookings(public.supported_game) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_coach_profile(public.supported_game, text, integer, text, boolean),
  public.pause_coach_bookings(public.supported_game) TO authenticated;
