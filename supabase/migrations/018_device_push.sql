begin;

create schema clutch_push;
revoke all on schema clutch_push from public, anon, authenticated;

create table clutch_push.preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  enabled boolean not null default false,
  teams boolean not null default true,
  messages boolean not null default true,
  tournaments boolean not null default true,
  coaching boolean not null default true
);

create table clutch_push.devices (
  id uuid primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  token text unique not null,
  platform text not null check (platform in ('android', 'ios')),
  last_seen_at timestamptz not null default now()
);
create index push_devices_user on clutch_push.devices(user_id);
create index push_devices_last_seen on clutch_push.devices(last_seen_at);

create table clutch_push.deliveries (
  id uuid primary key default gen_random_uuid(),
  notice_id uuid not null references public.notifications(id) on delete cascade,
  device_id uuid not null references clutch_push.devices(id) on delete cascade,
  category text not null,
  created_at timestamptz not null default now(),
  available_at timestamptz not null default now(),
  lease uuid,
  ticket text,
  send_attempts integer not null default 0,
  receipt_attempts integer not null default 0,
  finished_at timestamptz,
  outcome text,
  unique (notice_id, device_id)
);
create index push_due on clutch_push.deliveries(available_at) where finished_at is null;

alter table clutch_push.preferences enable row level security;
alter table clutch_push.devices enable row level security;
alter table clutch_push.deliveries enable row level security;
revoke all on all tables in schema clutch_push from public, anon, authenticated;

-- Notifications are server-authored. Keep the existing read/mark-read inbox.
drop policy if exists "Users or services can insert notifications" on public.notifications;
revoke insert, update on public.notifications from public, anon, authenticated;
grant update (is_read) on public.notifications to authenticated;

create function public.get_clutch_push_preferences()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select to_jsonb(p) - 'user_id' from clutch_push.preferences p where p.user_id = auth.uid()),
    '{"enabled":false,"teams":true,"messages":true,"tournaments":true,"coaching":true}'::jsonb
  );
$$;

create function public.set_clutch_push_preference(p_key text, p_value boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  prefs clutch_push.preferences;
begin
  if uid is null or p_value is null or p_key is null
    or p_key not in ('enabled', 'teams', 'messages', 'tournaments', 'coaching') then
    raise exception 'Invalid notification preference.';
  end if;
  insert into clutch_push.preferences(user_id) values(uid) on conflict do nothing;
  update clutch_push.preferences set
    enabled = case when p_key = 'enabled' then p_value else enabled end,
    teams = case when p_key = 'teams' then p_value else teams end,
    messages = case when p_key = 'messages' then p_value else messages end,
    tournaments = case when p_key = 'tournaments' then p_value else tournaments end,
    coaching = case when p_key = 'coaching' then p_value else coaching end
  where user_id = uid returning * into prefs;
  if not p_value then
    delete from clutch_push.deliveries job using clutch_push.devices device
    where job.device_id = device.id and device.user_id = uid and job.finished_at is null
      and job.ticket is null and (p_key = 'enabled' or job.category = p_key);
  end if;
  return to_jsonb(prefs) - 'user_id';
end;
$$;

create function public.register_clutch_push_device(p_id uuid, p_token text, p_platform text)
returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null or p_id is null or p_platform not in ('ios', 'android') or p_platform is null
    or p_token is null or p_token !~ '^(ExpoPushToken|ExponentPushToken)\[[a-zA-Z0-9_-]{1,180}\]$' then
    raise exception 'Invalid push device registration.';
  end if;
  -- Serialize rare token reassignments across reinstalls and account switches.
  perform pg_advisory_xact_lock(168224007, 18);
  delete from clutch_push.devices
  where (id = p_id or token = p_token) and (id, user_id, token) <> (p_id, uid, p_token);
  insert into clutch_push.devices(id, user_id, token, platform)
  values (p_id, uid, p_token, p_platform)
  on conflict (id) do update set last_seen_at = now(), platform = excluded.platform;
end;
$$;

create function public.remove_clutch_push_device(p_id uuid)
returns void language sql security definer set search_path = '' as $$
  delete from clutch_push.devices where id = p_id and user_id = auth.uid();
$$;

create function clutch_push.enqueue()
returns trigger language plpgsql security definer set search_path = '' as $$
declare group_name text;
begin
  if new.user_id = auth.uid() then return new; end if;
  group_name := case
    when new.type = 'team_application' and new.data ? 'applicationId' then 'teams'
    when new.type::text in ('direct_message', 'team_message') then 'messages'
    when new.type = 'tournament_update' then 'tournaments'
    when new.type = 'coach_booking' then 'coaching'
  end;
  if group_name is null then return new; end if;

  insert into clutch_push.deliveries(notice_id, device_id, category)
  select new.id, d.id, group_name
  from clutch_push.devices d join clutch_push.preferences p on p.user_id = d.user_id
  where d.user_id = new.user_id and d.last_seen_at > now() - interval '90 days'
    and p.enabled and (to_jsonb(p)->>group_name)::boolean
  on conflict (notice_id, device_id) do nothing;
  return new;
end;
$$;
create trigger enqueue_clutch_push after insert on public.notifications
for each row execute function clutch_push.enqueue();

create function clutch_push.notify_tournament_registration()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status <> 'registered' or (tg_op = 'UPDATE' and old.status <> 'withdrawn') then return new; end if;
  insert into public.notifications(user_id, type, title, body, data)
  select t.organizer_id, 'tournament_update', 'New tournament registration', tm.name || ' joined ' || t.name,
    jsonb_build_object('tournamentId', t.id)
  from public.tournaments t join public.teams tm on tm.id = new.team_id and tm.game = 'mlbb'
  where t.id = new.tournament_id and t.game = 'mlbb' and t.organizer_id <> new.registered_by;
  return new;
end;
$$;
create trigger notify_tournament_registration after insert or update of status on public.tournament_registrations
for each row execute function clutch_push.notify_tournament_registration();

create function clutch_push.notify_tournament_change()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.game <> 'mlbb'
    or (old.status, old.start_date, old.end_date, old.registration_deadline, old.rules_url, old.name, old.max_teams, old.prize_pool)
       is not distinct from
       (new.status, new.start_date, new.end_date, new.registration_deadline, new.rules_url, new.name, new.max_teams, new.prize_pool) then
    return new;
  end if;
  insert into public.notifications(user_id, type, title, body, data)
  select distinct recipient.id, 'tournament_update'::public.notification_type,
    case when new.status = 'cancelled' then 'Tournament cancelled' else 'Tournament updated' end,
    new.name, jsonb_build_object('tournamentId', new.id)
  from public.tournament_registrations r
  join public.teams t on t.id = r.team_id and t.game = 'mlbb'
  cross join lateral (
    select t.owner_id as id
    union select m.user_id from public.team_members m where m.team_id = t.id
  ) recipient
  where r.tournament_id = new.id and r.status <> 'withdrawn'
    and recipient.id <> coalesce(auth.uid(), new.organizer_id);
  return new;
end;
$$;
create trigger notify_tournament_change after update on public.tournaments
for each row execute function clutch_push.notify_tournament_change();

create function public.claim_clutch_push(p_receipts boolean, p_limit integer default 100)
returns table (id uuid, lease uuid, notice_id uuid, token text, category text, ticket text)
language plpgsql security definer set search_path = '' as $$
begin
  delete from clutch_push.devices where last_seen_at < now() - interval '90 days';
  delete from clutch_push.deliveries where created_at < now() - interval '7 days';
  update clutch_push.deliveries job set finished_at = now(), outcome = 'expired'
  where finished_at is null and available_at <= now() and (
    created_at < now() - interval '24 hours'
    or (job.ticket is null and send_attempts >= 8)
    or (job.ticket is not null and receipt_attempts >= 16)
  );

  return query
  with due as (
    select j.id from clutch_push.deliveries j
    join clutch_push.devices d on d.id = j.device_id
    join clutch_push.preferences p on p.user_id = d.user_id
    where j.finished_at is null and j.available_at <= now()
      and (j.ticket is not null) = p_receipts
      and (p_receipts or (p.enabled and (to_jsonb(p)->>j.category)::boolean))
    order by j.available_at
    limit greatest(1, least(coalesce(p_limit, 100), 100))
    for update of j skip locked
  ), claimed as (
    update clutch_push.deliveries j set
      lease = gen_random_uuid(), available_at = now() + interval '3 minutes',
      send_attempts = j.send_attempts + (not p_receipts)::integer,
      receipt_attempts = j.receipt_attempts + p_receipts::integer
    from due where j.id = due.id returning j.*
  )
  select j.id, j.lease, j.notice_id, d.token, j.category, j.ticket
  from claimed j join clutch_push.devices d on d.id = j.device_id;
end;
$$;

create function public.finish_clutch_push(p_id uuid, p_lease uuid, p_result text, p_ticket text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare job clutch_push.deliveries;
begin
  select * into job from clutch_push.deliveries
  where id = p_id and lease = p_lease and finished_at is null for update;
  if not found then return; end if;

  if p_result = 'invalid_device' then
    delete from clutch_push.devices where id = job.device_id;
  elsif p_result = 'ticket' and coalesce(length(p_ticket), 0) between 1 and 200 then
    update clutch_push.deliveries set lease = null, ticket = p_ticket, receipt_attempts = 0,
      available_at = now() + interval '15 minutes' where id = job.id;
  elsif p_result in ('retry', 'resend') then
    update clutch_push.deliveries set lease = null,
      ticket = case when p_result = 'resend' then null else ticket end,
      available_at = now() + make_interval(secs => least(3600, 30 * power(2, least(10,
        case when job.ticket is null or p_result = 'resend' then job.send_attempts else job.receipt_attempts end))))
      where id = job.id;
  else
    update clutch_push.deliveries set lease = null, finished_at = now(),
      outcome = case when p_result = 'delivered' then 'delivered' else 'failed' end where id = job.id;
  end if;
end;
$$;

revoke execute on all functions in schema clutch_push from public, anon, authenticated;
revoke all on function public.get_clutch_push_preferences(), public.set_clutch_push_preference(text,boolean),
  public.register_clutch_push_device(uuid,text,text), public.remove_clutch_push_device(uuid),
  public.claim_clutch_push(boolean,integer), public.finish_clutch_push(uuid,uuid,text,text) from public, anon, authenticated;
grant execute on function public.get_clutch_push_preferences(), public.set_clutch_push_preference(text,boolean),
  public.register_clutch_push_device(uuid,text,text), public.remove_clutch_push_device(uuid) to authenticated;
grant execute on function public.claim_clutch_push(boolean,integer), public.finish_clutch_push(uuid,uuid,text,text) to service_role;

commit;
