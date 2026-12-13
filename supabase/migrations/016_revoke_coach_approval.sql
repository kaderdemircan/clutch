CREATE FUNCTION public.revoke_coach_approval(p_id uuid, p_published_at timestamptz)
RETURNS public.coaches
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_listing public.coaches;
BEGIN
  IF NOT public.is_coach_admin() THEN
    RAISE EXCEPTION 'Removing coach approval requires an administrator.' USING ERRCODE = '42501';
  END IF;

  UPDATE public.coaches
    SET published_at = NULL,
        is_available = false,
        review_requested_at = NULL
    WHERE id = p_id AND published_at = p_published_at
    RETURNING * INTO v_listing;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'This approval changed. Refresh the list and try again.';
  END IF;
  RETURN v_listing;
END;
$$;

REVOKE ALL ON FUNCTION public.revoke_coach_approval(uuid, timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.revoke_coach_approval(uuid, timestamptz) TO authenticated;
