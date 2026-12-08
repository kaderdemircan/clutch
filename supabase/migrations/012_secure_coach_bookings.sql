ALTER TABLE public.coaches
  ADD COLUMN rank text,
  ADD COLUMN experience_years integer CHECK (experience_years >= 0);

-- Listings are provisioned by a trusted administrator for the preview.
DROP POLICY "Users can create their own coach profile" ON public.coaches;
DROP POLICY "Coaches can update their profile" ON public.coaches;
DROP POLICY "Coaches can delete their profile" ON public.coaches;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.coaches FROM PUBLIC, anon, authenticated;

DROP POLICY "Students can create bookings" ON public.coach_bookings;
DROP POLICY "Participants can update their bookings" ON public.coach_bookings;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.coach_bookings FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.coaches, public.coach_bookings TO authenticated;

CREATE INDEX idx_coach_bookings_active_slot
  ON public.coach_bookings (coach_id, scheduled_at)
  WHERE status IN ('pending', 'confirmed');

-- A write to the same private row serializes RPCs across all game listings
-- belonging to one coach. At higher isolation levels a stale writer aborts.
CREATE TABLE public.coach_booking_locks (
  owner_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE
);
ALTER TABLE public.coach_booking_locks ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.coach_booking_locks FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.request_coach_booking(
  p_coach_id uuid, p_scheduled_at timestamptz, p_notes text DEFAULT NULL
) RETURNS public.coach_bookings
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_student uuid := auth.uid();
  v_coach public.coaches;
  v_booking public.coach_bookings;
BEGIN
  IF v_student IS NULL THEN
    RAISE EXCEPTION 'Sign in to request a booking.' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_coach FROM public.coaches WHERE id = p_coach_id FOR SHARE;
  IF NOT FOUND OR NOT v_coach.is_available OR v_coach.user_id = v_student THEN
    RAISE EXCEPTION 'This coach is unavailable for your request.';
  END IF;
  IF v_coach.hourly_rate IS DISTINCT FROM 0 THEN
    RAISE EXCEPTION 'Only coaches explicitly listed as free can be booked.';
  END IF;
  IF p_scheduled_at IS NULL OR NOT pg_catalog.isfinite(p_scheduled_at)
     OR length(p_notes) > 500 THEN
    RAISE EXCEPTION 'Choose a valid future time and keep notes to 500 characters.';
  END IF;

  INSERT INTO public.coach_booking_locks (owner_id) VALUES (v_coach.user_id)
    ON CONFLICT (owner_id) DO UPDATE SET owner_id = excluded.owner_id;

  IF p_scheduled_at <= clock_timestamp() THEN
    RAISE EXCEPTION 'Choose a future time.';
  END IF;

  SELECT b.* INTO v_booking
    FROM public.coach_bookings b
    JOIN public.coaches c ON c.id = b.coach_id
   WHERE c.user_id = v_coach.user_id AND b.student_id = v_student
     AND b.scheduled_at = p_scheduled_at AND b.status IN ('pending', 'confirmed')
   ORDER BY b.created_at, b.id
   LIMIT 1;
  IF FOUND THEN
    RETURN v_booking;
  END IF;

  INSERT INTO public.coach_bookings (coach_id, student_id, scheduled_at, status, notes)
    VALUES (p_coach_id, v_student, p_scheduled_at, 'pending', nullif(btrim(p_notes), ''))
    RETURNING * INTO v_booking;
  RETURN v_booking;
END;
$$;

CREATE FUNCTION public.respond_to_coach_booking(p_booking_id uuid, p_action text)
RETURNS public.coach_bookings
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_owner uuid;
  v_rate numeric;
  v_booking public.coach_bookings;
  v_status public.booking_status;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'Sign in to manage a booking.' USING ERRCODE = '42501';
  END IF;
  SELECT c.user_id, c.hourly_rate INTO v_owner, v_rate
    FROM public.coach_bookings b JOIN public.coaches c ON c.id = b.coach_id
   WHERE b.id = p_booking_id AND (
     (p_action = 'cancel' AND b.student_id = v_user)
     OR (p_action IN ('confirm', 'reject') AND c.user_id = v_user)
   ) FOR SHARE OF c;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Booking or action unavailable.' USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.coach_booking_locks (owner_id) VALUES (v_owner)
    ON CONFLICT (owner_id) DO UPDATE SET owner_id = excluded.owner_id;

  SELECT * INTO STRICT v_booking FROM public.coach_bookings WHERE id = p_booking_id FOR UPDATE;
  IF p_action = 'cancel' AND v_booking.status IN ('pending', 'confirmed') THEN
    IF v_booking.status = 'confirmed' AND v_booking.scheduled_at <= clock_timestamp() THEN
      RAISE EXCEPTION 'A session that has started cannot be cancelled.';
    END IF;
    v_status := 'cancelled';
  ELSIF p_action = 'reject' AND v_booking.status = 'pending' THEN
    v_status := 'rejected';
  ELSIF p_action = 'confirm' AND v_booking.status = 'pending' THEN
    IF v_rate IS DISTINCT FROM 0 THEN
      RAISE EXCEPTION 'Only coaches explicitly listed as free can confirm bookings.';
    END IF;
    IF v_booking.scheduled_at <= clock_timestamp() THEN
      RAISE EXCEPTION 'This session start time has passed.';
    END IF;
    IF EXISTS (
      SELECT 1 FROM public.coach_bookings other
      JOIN public.coaches c ON c.id = other.coach_id
      WHERE c.user_id = v_owner AND other.status = 'confirmed'
        AND other.scheduled_at < v_booking.scheduled_at + make_interval(mins => v_booking.duration_minutes)
        AND v_booking.scheduled_at < other.scheduled_at + make_interval(mins => other.duration_minutes)
    ) THEN
      RAISE EXCEPTION 'Another confirmed session overlaps this time.';
    END IF;
    v_status := 'confirmed';
  ELSE
    RAISE EXCEPTION 'This booking status no longer allows that action.';
  END IF;

  UPDATE public.coach_bookings SET status = v_status WHERE id = p_booking_id
    RETURNING * INTO v_booking;
  RETURN v_booking;
END;
$$;

REVOKE ALL ON FUNCTION public.request_coach_booking(uuid, timestamptz, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.respond_to_coach_booking(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.request_coach_booking(uuid, timestamptz, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.respond_to_coach_booking(uuid, text) TO authenticated;
