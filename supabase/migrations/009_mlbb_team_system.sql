alter type public.application_status add value if not exists 'cancelled';

alter table public.teams
  add column required_roles text[] not null default '{}',
  add column minimum_rank text,
  add column max_members integer not null default 5 check (max_members >= 2);
alter table public.team_members add column player_role text;
alter table public.team_applications add column preferred_role text;
alter table public.team_applications drop constraint team_applications_team_id_applicant_id_key;
create unique index team_one_pending_application
  on public.team_applications (team_id, applicant_id) where status = 'pending';

-- Keep existing teams and repair any owner membership missing from the original schema.
insert into public.team_members (team_id, user_id, role)
select id, owner_id, 'owner' from public.teams where game = 'mlbb'
on conflict (team_id, user_id) do update set role = 'owner';
update public.teams t set max_members = greatest(t.max_members, actual.total)
from (select team_id, count(*)::integer as total from public.team_members group by team_id) actual
where t.id = actual.team_id and t.game = 'mlbb' and actual.total > t.max_members;

-- Preserve the original write policies for other games. MLBB writes go through the RPC.
create policy mlbb_team_create_rpc on public.teams as restrictive for insert to anon, authenticated
  with check (game <> 'mlbb');
create policy mlbb_team_update_rpc on public.teams as restrictive for update to anon, authenticated
  using (game <> 'mlbb') with check (game <> 'mlbb');
create policy mlbb_team_delete_rpc on public.teams as restrictive for delete to anon, authenticated
  using (game <> 'mlbb');
create policy mlbb_member_insert_rpc on public.team_members as restrictive for insert to anon, authenticated
  with check (not exists (select 1 from public.teams t where t.id = team_id and t.game = 'mlbb'));
create policy mlbb_member_delete_rpc on public.team_members as restrictive for delete to anon, authenticated
  using (not exists (select 1 from public.teams t where t.id = team_id and t.game = 'mlbb'));
create policy mlbb_application_insert_rpc on public.team_applications as restrictive for insert to anon, authenticated
  with check (not exists (select 1 from public.teams t where t.id = team_id and t.game = 'mlbb'));
create policy mlbb_application_update_rpc on public.team_applications as restrictive for update to anon, authenticated
  using (not exists (select 1 from public.teams t where t.id = team_id and t.game = 'mlbb'))
  with check (not exists (select 1 from public.teams t where t.id = team_id and t.game = 'mlbb'));

drop policy "Users or services can insert notifications" on public.notifications;
revoke insert, update on public.notifications from anon, authenticated;
grant update (is_read) on public.notifications to authenticated;

create function public.clutch_mlbb(p_action text, p_data jsonb default '{}')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  team public.teams%rowtype;
  application public.team_applications%rowtype;
  player public.game_accounts%rowtype;
  target_team uuid;
  target_application uuid;
  roles text[];
  preferred text;
  name text;
  description text;
  min_rank text;
  capacity integer;
  id_parts text[];
  player_roles constant text[] := array['EXP Lane','Jungler','Mid Lane','Gold Lane','Roamer'];
  route jsonb;
begin
  if uid is null or coalesce(auth.jwt()->>'is_anonymous', 'false') = 'true' then
    raise exception 'Sign in to CLUTCH first.';
  end if;

  if p_action = 'save_player' then
    id_parts := regexp_match(trim(p_data->>'id'), '^(\d{1,20})\s*\(\s*(\d{1,10})\s*\)$');
    preferred := nullif(trim(p_data->>'role'), '');
    min_rank := nullif(trim(p_data->>'rank'), '');
    if id_parts is null or length(min_rank) > 50 or (preferred is not null and not preferred = any(player_roles)) then
      raise exception 'Enter a valid MLBB player ID, server ID and role.';
    end if;
    insert into public.game_accounts (user_id, game, game_tag, player_id, server_id, preferred_role, rank,
      is_verified, data_source, connected_at)
    values (uid, 'mlbb', id_parts[1] || ' (' || id_parts[2] || ')', id_parts[1], id_parts[2], preferred,
      min_rank, false, 'manual', now())
    on conflict (user_id, game) do update set
      game_tag = excluded.game_tag, player_id = excluded.player_id, server_id = excluded.server_id,
      preferred_role = excluded.preferred_role, rank = excluded.rank, is_verified = false,
      email_verified_at = null, game_email = null, last_synced_at = null, data_source = 'manual',
      connected_at = coalesce(game_accounts.connected_at, excluded.connected_at);
    return jsonb_build_object('ok', true);
  elsif p_action = 'disconnect_player' then
    delete from public.game_accounts where user_id = uid and game = 'mlbb' and data_source = 'manual';
    return jsonb_build_object('ok', true);
  end if;

  if p_action in ('create', 'apply') then
    select * into player from public.game_accounts where user_id = uid and game = 'mlbb'
      and player_id is not null and server_id is not null and data_source = 'manual';
    if not found then raise exception 'Save your MLBB player profile before creating or applying to a team.'; end if;
  end if;

  if p_action = 'create' then
    name := trim(p_data->>'name');
    description := nullif(trim(p_data->>'description'), '');
    min_rank := nullif(trim(p_data->>'minimumRank'), '');
    capacity := (p_data->>'maxMembers')::integer;
    roles := array(select distinct jsonb_array_elements_text(coalesce(p_data->'roles', '[]')));
    if name is null or length(name) not between 3 and 48 or length(description) > 400
      or length(min_rank) > 50 or capacity is null or capacity not between 2 and 50
      or not roles <@ player_roles then
      raise exception 'Check the team name, roles and member limit (2–50).';
    end if;
    insert into public.teams (name, tag, game, description, region, is_recruiting, owner_id, required_roles, minimum_rank, max_members)
    values (name, 'CL-' || substr(gen_random_uuid()::text, 1, 18), 'mlbb', description, 'Global / TR',
      coalesce((p_data->>'recruiting')::boolean, true), uid, roles, min_rank, capacity)
    returning * into team;
    insert into public.team_members (team_id, user_id, role, player_role)
    values (team.id, uid, 'owner', player.preferred_role);
    return jsonb_build_object('teamId', team.id);
  end if;

  target_team := (p_data->>'teamId')::uuid;
  target_application := (p_data->>'applicationId')::uuid;
  if p_action in ('approve', 'reject', 'cancel') then
    select a.team_id into target_team from public.team_applications a where a.id = target_application;
  end if;

  -- Serialize capacity checks, application decisions and membership changes for this team.
  select * into team from public.teams where id = target_team and game = 'mlbb' for update;
  if not found then raise exception 'This MLBB team is unavailable.'; end if;
  route := jsonb_build_object('teamId', team.id);

  if p_action = 'leave' then
    if team.owner_id = uid then raise exception 'Team owners cannot leave their own team.'; end if;
    delete from public.team_members where team_id = team.id and user_id = uid;
    if not found then raise exception 'You are not a member of this team.'; end if;
    insert into public.notifications (user_id, type, title, body, data)
    select m.user_id, 'team_application'::public.notification_type, 'A member left your team', team.name, route
    from public.team_members m where m.team_id = team.id;
    return jsonb_build_object('ok', true);
  elsif p_action = 'recruiting' then
    if team.owner_id <> uid then raise exception 'Only the team owner can change recruitment.'; end if;
    update public.teams set is_recruiting = (p_data->>'recruiting')::boolean where id = team.id;
    return jsonb_build_object('ok', true);
  elsif p_action = 'apply' then
    if team.owner_id = uid then raise exception 'You cannot apply to your own team.'; end if;
    if not team.is_recruiting then raise exception 'This team has closed recruitment.'; end if;
    if (select count(*) from public.team_members where team_id = team.id) >= team.max_members then
      raise exception 'This team is full.';
    end if;
    if exists (select 1 from public.team_members where team_id = team.id and user_id = uid) then
      raise exception 'You are already a team member.';
    end if;
    if exists (select 1 from public.team_applications where team_id = team.id and applicant_id = uid and status = 'pending') then
      raise exception 'You already have a pending application.';
    end if;
    preferred := nullif(trim(p_data->>'role'), '');
    description := nullif(trim(p_data->>'message'), '');
    if length(description) > 500 or (preferred is not null and not preferred = any(player_roles)) then
      raise exception 'Check your role and application message.';
    end if;
    if preferred is null and player.preferred_role = any(player_roles) then
      preferred := player.preferred_role;
    end if;
    insert into public.team_applications (team_id, applicant_id, message, preferred_role)
    values (team.id, uid, description, preferred) returning * into application;
    insert into public.notifications (user_id, type, title, body, data)
    values (team.owner_id, 'team_application', 'New team application', team.name,
      route || jsonb_build_object('applicationId', application.id));
    return jsonb_build_object('applicationId', application.id);
  elsif p_action not in ('approve', 'reject', 'cancel') or p_action is null then
    raise exception 'Unsupported team action.';
  end if;

  select * into application from public.team_applications where id = target_application and team_id = team.id for update;
  if not found then raise exception 'Application unavailable.'; end if;
  if p_action = 'cancel' then
    if application.applicant_id <> uid then raise exception 'Only the applicant can cancel.'; end if;
  elsif team.owner_id <> uid or application.applicant_id = uid then
    raise exception 'Only the team owner can review this application.';
  end if;
  if application.status <> 'pending' then raise exception 'This application has already been resolved.'; end if;
  route := route || jsonb_build_object('applicationId', application.id);

  if p_action = 'cancel' then
    update public.team_applications set status = 'cancelled' where id = application.id;
  elsif p_action = 'reject' then
    update public.team_applications set status = 'rejected', reviewed_by = uid where id = application.id;
    insert into public.notifications (user_id, type, title, body, data)
    values (application.applicant_id, 'team_application', 'Team application rejected', team.name, route);
  else
    if (select count(*) from public.team_members where team_id = team.id) >= team.max_members then
      raise exception 'This team is full.';
    end if;
    insert into public.team_members (team_id, user_id, player_role)
    values (team.id, application.applicant_id, application.preferred_role);
    update public.team_applications set status = 'accepted', reviewed_by = uid where id = application.id;
    insert into public.notifications (user_id, type, title, body, data)
    values (application.applicant_id, 'team_application', 'Team application accepted', team.name, route);
    insert into public.notifications (user_id, type, title, body, data)
    select m.user_id, 'team_application'::public.notification_type, 'New team member', team.name, route
    from public.team_members m where m.team_id = team.id and m.user_id <> application.applicant_id;
  end if;
  return jsonb_build_object('ok', true);
end;
$$;
revoke all on function public.clutch_mlbb(text,jsonb) from public, anon;
grant execute on function public.clutch_mlbb(text,jsonb) to authenticated;

-- Owners may read game details for their applicants without exposing account emails.
create function public.clutch_mlbb_applicants(p_team uuid)
returns table (application_id uuid, player_id text, server_id text, rank text, preferred_role text)
language sql stable security definer set search_path = '' as $$
  select a.id, g.player_id, g.server_id, g.rank, g.preferred_role
  from public.team_applications a
  join public.teams t on t.id = a.team_id
  left join public.game_accounts g on g.user_id = a.applicant_id and g.game = 'mlbb'
  where t.id = p_team and t.game = 'mlbb' and t.owner_id = auth.uid()
$$;
revoke all on function public.clutch_mlbb_applicants(uuid) from public, anon;
grant execute on function public.clutch_mlbb_applicants(uuid) to authenticated;

do $$
declare
  name text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach name in array array['notifications', 'team_applications', 'team_members', 'teams']
    loop
      if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime'
        and schemaname = 'public' and tablename = name) then
        execute format('alter publication supabase_realtime add table public.%I', name);
      end if;
    end loop;
  end if;
end;
$$;
