-- Keep legacy rows and remove the direct client paths that bypass validation.
begin;

drop policy "Tournaments are publicly readable" on public.tournaments;
drop policy "Authenticated users can create tournaments" on public.tournaments;
drop policy "Organizers can update their tournament" on public.tournaments;
drop policy "Organizers can delete their tournament" on public.tournaments;
drop policy "Tournament registrations are publicly readable" on public.tournament_registrations;
drop policy "Team owners or leaders can register team for tournament" on public.tournament_registrations;
drop policy "Organizers or registrants can update registration status" on public.tournament_registrations;
drop policy "Registrant or organizer can delete registration" on public.tournament_registrations;
revoke select, insert, update, delete on public.tournaments, public.tournament_registrations
  from public, anon, authenticated;

create function public.list_mlbb_tournaments(p_id uuid default null)
returns table (
  id uuid, name text, description text, prize_pool text, max_teams integer,
  registration_deadline timestamptz, start_date timestamptz, end_date timestamptz,
  status public.tournament_status, rules_url text, organizer text, is_organizer boolean,
  registered_count integer
)
language sql stable security definer set search_path = ''
as $$
  select t.id, t.name, t.description, t.prize_pool, t.max_teams, t.registration_deadline,
    t.start_date, t.end_date, t.status, t.rules_url,
    coalesce(nullif(p.display_name, ''), p.username, 'Organizer'),
    coalesce(t.organizer_id = auth.uid(), false),
    (select count(*)::integer from public.tournament_registrations r
      join public.teams team on team.id = r.team_id and team.game = 'mlbb'
      where r.tournament_id = t.id and r.status <> 'withdrawn')
  from public.tournaments t
  join public.profiles p on p.id = t.organizer_id
  where t.game = 'mlbb' and (p_id is null or t.id = p_id)
  order by t.start_date, t.id;
$$;

create function public.mlbb_tournament_teams(p_id uuid)
returns table (id uuid, name text, is_registered boolean, can_manage boolean)
language sql stable security definer set search_path = ''
as $$
  select team.id, team.name, coalesce(r.status <> 'withdrawn', false), permissions.can_manage
  from public.tournaments tournament
  join public.teams team on team.game = 'mlbb'
  left join public.tournament_registrations r on r.tournament_id = tournament.id and r.team_id = team.id
  cross join lateral (
    select coalesce(team.owner_id = auth.uid(), false) or exists (
      select 1 from public.team_members m
      where m.team_id = team.id and m.user_id = auth.uid() and m.role in ('owner', 'captain')
    ) as can_manage
  ) permissions
  where tournament.id = p_id and tournament.game = 'mlbb'
    and (permissions.can_manage or r.status <> 'withdrawn')
  order by team.name, team.id;
$$;

create function public.manage_mlbb_tournament(
  p_action text, p_id uuid default null, p_form jsonb default '{}'::jsonb
)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  tournament public.tournaments%rowtype;
  title text;
  details text;
  prize text;
  rules text;
  capacity integer;
  deadline timestamptz;
  starts timestamptz;
  ends timestamptz;
  iso_timestamp constant text := '^[0-9]{4}-[0-9]{2}-[0-9]{2}T([01][0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9](\.[0-9]+)?(Z|[+-][0-9]{2}:[0-9]{2})$';
begin
  if uid is null then raise exception 'Sign in to manage tournaments.'; end if;
  if p_action is null or p_action not in ('create', 'edit', 'cancel', 'delete') then
    raise exception 'Invalid tournament action.';
  end if;

  if p_action <> 'create' then
    select * into tournament from public.tournaments
    where id = p_id and game = 'mlbb' and organizer_id = uid for update;
    if not found then raise exception 'Only the organizer can manage this tournament.'; end if;

    if p_action = 'delete' then
      delete from public.tournaments where id = tournament.id;
      return tournament.id;
    end if;

    if tournament.status in ('cancelled', 'completed')
      or (tournament.end_date is not null and tournament.end_date <= clock_timestamp()) then
      raise exception 'This tournament has already ended or been cancelled.';
    end if;

    if p_action = 'cancel' then
      update public.tournaments set status = 'cancelled' where id = tournament.id;
      return tournament.id;
    end if;

    if tournament.status = 'in_progress' or tournament.start_date <= clock_timestamp() then
      raise exception 'This tournament has already started.';
    end if;
  end if;

  title := btrim(coalesce(p_form->>'name', ''), E' \t\r\n');
  details := nullif(btrim(p_form->>'description', E' \t\r\n'), '');
  prize := nullif(btrim(p_form->>'prize_pool', E' \t\r\n'), '');
  rules := nullif(btrim(p_form->>'rules_url'), '');
  if char_length(title) not between 1 and 100 then
    raise exception 'Enter a tournament name of 1 to 100 characters.';
  end if;
  if char_length(details) > 2000 or char_length(prize) > 300 then
    raise exception 'Description or prize pool is too long.';
  end if;
  if rules is not null and (length(rules) > 500 or rules !~* '^https?://[^/[:space:]?#]+([/?#][^[:space:]]*)?$') then
    raise exception 'Enter a valid HTTP or HTTPS rules URL.';
  end if;
  if coalesce(p_form->>'max_teams', '') !~ '^[0-9]{1,3}$' then
    raise exception 'Enter a whole number of teams between 1 and 128.';
  end if;
  capacity := (p_form->>'max_teams')::integer;
  if capacity not between 1 and 128 then
    raise exception 'Enter a whole number of teams between 1 and 128.';
  end if;

  begin
    -- Require complete ISO timestamps with a zone rather than accepting PostgreSQL relative dates.
    if coalesce(p_form->>'start_date', '') !~ iso_timestamp
      or coalesce(p_form->>'registration_deadline', '') !~ iso_timestamp
      or (p_form->>'end_date' is not null and p_form->>'end_date' !~ iso_timestamp) then
      raise exception 'Choose valid tournament dates and times.';
    end if;
    starts := (p_form->>'start_date')::timestamptz;
    deadline := (p_form->>'registration_deadline')::timestamptz;
    ends := (p_form->>'end_date')::timestamptz;
  exception when invalid_datetime_format or datetime_field_overflow then
    raise exception 'Choose valid tournament dates and times.';
  end;
  if starts <= clock_timestamp() then raise exception 'Choose a future tournament start.'; end if;
  if deadline > starts then raise exception 'Registration deadline cannot be after the start.'; end if;
  if p_action = 'create' and deadline <= clock_timestamp() then raise exception 'Choose a future registration deadline.'; end if;
  if ends < starts then raise exception 'End cannot be before the start.'; end if;

  if p_action = 'create' then
    insert into public.tournaments
      (name, game, description, prize_pool, max_teams, registration_deadline, start_date, end_date, status, organizer_id, rules_url)
    values (title, 'mlbb', details, prize, capacity, deadline, starts, ends, 'registration_open', uid, rules)
    returning id into p_id;
  else
    if capacity < (select count(*) from public.tournament_registrations r
      join public.teams team on team.id = r.team_id and team.game = 'mlbb'
      where r.tournament_id = tournament.id and r.status <> 'withdrawn') then
      raise exception 'Maximum teams cannot be less than the number already registered.';
    end if;
    update public.tournaments set name = title, description = details, prize_pool = prize,
      max_teams = capacity, registration_deadline = deadline, start_date = starts, end_date = ends, rules_url = rules
    where id = tournament.id;
  end if;
  return p_id;
end;
$$;

create function public.set_mlbb_tournament_registration(p_id uuid, p_team_id uuid, p_register boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  tournament public.tournaments%rowtype;
  team public.teams%rowtype;
begin
  if uid is null then raise exception 'Sign in to register a team.'; end if;
  if p_register is null then raise exception 'Choose a registration action.'; end if;

  -- Match the team subsystem's locking convention for membership changes.
  select * into team from public.teams where id = p_team_id and game = 'mlbb' for update;
  if not found or (team.owner_id <> uid and not exists (
    select 1 from public.team_members m
    where m.team_id = team.id and m.user_id = uid and m.role in ('owner', 'captain')
  )) then
    raise exception 'Only an MLBB team owner or captain can manage its registration.';
  end if;

  -- Serialize registration, withdrawal and organizer capacity edits for this tournament.
  select * into tournament from public.tournaments where id = p_id and game = 'mlbb' for update;
  if not found then raise exception 'This MLBB tournament is unavailable.'; end if;
  if tournament.status not in ('upcoming', 'registration_open') or tournament.start_date <= clock_timestamp() then
    raise exception 'Registration changes are closed for this tournament.';
  end if;

  if p_register then
    if tournament.status <> 'registration_open' or tournament.registration_deadline is null
      or tournament.registration_deadline <= clock_timestamp() then
      raise exception 'Registration is closed for this tournament.';
    end if;
    if exists (select 1 from public.tournament_registrations
      where tournament_id = p_id and team_id = p_team_id and status <> 'withdrawn') then
      raise exception 'This team is already registered.';
    end if;
    if (select count(*) from public.tournament_registrations r
      join public.teams t on t.id = r.team_id and t.game = 'mlbb'
      where r.tournament_id = p_id and r.status <> 'withdrawn') >= tournament.max_teams then
      raise exception 'This tournament is full.';
    end if;
    insert into public.tournament_registrations (tournament_id, team_id, registered_by)
    values (p_id, p_team_id, uid)
    on conflict (tournament_id, team_id) do update
      set status = 'registered', registered_by = excluded.registered_by, created_at = now()
      where tournament_registrations.status = 'withdrawn';
  else
    update public.tournament_registrations set status = 'withdrawn'
    where tournament_id = p_id and team_id = p_team_id and status <> 'withdrawn';
    if not found then raise exception 'This team has no active registration.'; end if;
  end if;

  -- Advance the locked row version so repeatable-read transactions cannot count stale registrations.
  update public.tournaments set updated_at = clock_timestamp() where id = p_id;
end;
$$;

revoke all on function public.list_mlbb_tournaments(uuid), public.mlbb_tournament_teams(uuid),
  public.manage_mlbb_tournament(text, uuid, jsonb),
  public.set_mlbb_tournament_registration(uuid, uuid, boolean) from public, anon, authenticated;
grant execute on function public.list_mlbb_tournaments(uuid), public.mlbb_tournament_teams(uuid),
  public.manage_mlbb_tournament(text, uuid, jsonb),
  public.set_mlbb_tournament_registration(uuid, uuid, boolean) to authenticated;

commit;
