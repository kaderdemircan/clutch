CREATE FUNCTION public.coach_admin_accounts()
RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT id FROM auth.users
    WHERE email_confirmed_at IS NOT NULL AND lower(email) = 'kaderdemircaann@gmail.com';
$$;

REVOKE ALL ON FUNCTION public.coach_admin_accounts() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.is_coach_admin()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT EXISTS (SELECT 1 FROM public.coach_admin_accounts() AS admins(id) WHERE admins.id = auth.uid());
$$;

CREATE FUNCTION public.notify_coach_application()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF NEW.review_requested_at IS NULL OR NEW.published_at IS NOT NULL THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' AND OLD.review_requested_at IS NOT NULL THEN
    RETURN NEW;
  END IF;

  INSERT INTO public.notifications (user_id, type, title, body, data)
    SELECT p.id, 'coach_booking', 'New coach application',
      coalesce(nullif(btrim(applicant.display_name), ''), applicant.username)
        || ' submitted a coach application for '
        || CASE NEW.game WHEN 'mlbb' THEN 'MLBB' WHEN 'lol' THEN 'LoL' ELSE 'Valorant' END || '.',
      jsonb_build_object('coachApplicationId', NEW.id)
    FROM public.coach_admin_accounts() AS admins(id)
    JOIN public.profiles p ON p.id = admins.id
    JOIN public.profiles applicant ON applicant.id = NEW.user_id;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.notify_coach_application() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER coach_application_notification
AFTER INSERT OR UPDATE OF review_requested_at ON public.coaches
FOR EACH ROW EXECUTE FUNCTION public.notify_coach_application();
