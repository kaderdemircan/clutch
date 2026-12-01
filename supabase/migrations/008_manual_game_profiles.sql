alter table public.game_accounts
  add column player_id text,
  add column tagline text,
  add column preferred_agent text,
  add column data_source text,
  add column connected_at timestamptz,
  add column server_id text,
  add column preferred_role text,
  add column email_verified_at timestamptz,
  add constraint manual_game_profile_complete check (
    email_verified_at is null or (
      not is_verified and game_email is not null and preferred_role is not null and rank is not null
      and data_source is not distinct from 'manual' and connected_at is not null
      and ((game = 'mlbb' and player_id is not null and server_id is not null)
        or (game in ('lol', 'valorant') and tagline is not null and region is not null
          and (game <> 'valorant' or preferred_agent is not null)))
    )
  );

-- Reads retain the existing owner-only policy. Profile mutations require the trusted function.
create policy game_link_backend_insert on public.game_accounts as restrictive for insert
  to anon, authenticated with check (false);
create policy game_link_backend_update on public.game_accounts as restrictive for update
  to anon, authenticated using (false) with check (false);
create policy game_link_backend_delete on public.game_accounts as restrictive for delete
  to anon, authenticated using (false);

create table public.game_link_email_challenges (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  challenge_id uuid not null,
  game public.supported_game not null,
  code_hash text not null,
  draft jsonb not null,
  expires_at timestamptz not null,
  attempts int not null default 0
);
create table public.game_link_email_sends (
  user_id uuid not null references public.profiles(id) on delete cascade,
  recipient_hash text not null,
  sent_at timestamptz not null
);
create index game_link_sends_user on public.game_link_email_sends (user_id, sent_at);
create index game_link_sends_recipient on public.game_link_email_sends (recipient_hash, sent_at);
create index game_link_sends_time on public.game_link_email_sends (sent_at);
alter table public.game_link_email_challenges enable row level security;
alter table public.game_link_email_sends enable row level security;
revoke all on public.game_link_email_challenges, public.game_link_email_sends from public, anon, authenticated;

-- Only the authenticated Edge Function can call this RPC with a user ID.
-- A per-user lock serializes send, verify and disconnect across devices.
create function public.manage_game_profile(
  p_user uuid, p_action text, p_challenge uuid default null, p_hash text default null,
  p_recipient_hash text default null, p_draft jsonb default null, p_game public.supported_game default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  current_time_at_lock timestamptz;
  pending public.game_link_email_challenges%rowtype;
  retry_at timestamptz;
begin
  perform pg_catalog.pg_advisory_xact_lock(42, pg_catalog.hashtext(p_user::text));

  if p_action = 'disconnect' then
    delete from public.game_link_email_challenges where user_id = p_user and game = p_game;
    delete from public.game_accounts
      where user_id = p_user and game = p_game and email_verified_at is not null;
    return jsonb_build_object('ok', true);
  end if;

  if p_action = 'send' then
    perform pg_catalog.pg_advisory_xact_lock(43, pg_catalog.hashtext(p_recipient_hash));
    current_time_at_lock := clock_timestamp();
    delete from public.game_link_email_sends where sent_at <= current_time_at_lock - interval '1 day';

    select max(sent_at) + interval '60 seconds' into retry_at
      from public.game_link_email_sends where user_id = p_user;
    if retry_at > current_time_at_lock then
      return jsonb_build_object('error', 'Please wait before requesting another code.', 'retryAfter',
        ceil(extract(epoch from retry_at - current_time_at_lock)));
    end if;
    if (select count(*) from public.game_link_email_sends
        where user_id = p_user and sent_at > current_time_at_lock - interval '1 hour') >= 5
      or (select count(*) from public.game_link_email_sends where user_id = p_user) >= 12
      or (select count(*) from public.game_link_email_sends
        where recipient_hash = p_recipient_hash and sent_at > current_time_at_lock - interval '1 hour') >= 4
      or (select count(*) from public.game_link_email_sends where recipient_hash = p_recipient_hash) >= 10 then
      return jsonb_build_object('error', 'Email request limit reached. Try again later.');
    end if;

    insert into public.game_link_email_sends values (p_user, p_recipient_hash, current_time_at_lock);
    insert into public.game_link_email_challenges (user_id, challenge_id, game, code_hash, draft, expires_at)
      values (p_user, p_challenge, p_game, p_hash, p_draft, current_time_at_lock + interval '10 minutes')
      on conflict (user_id) do update set challenge_id = excluded.challenge_id, game = excluded.game,
        code_hash = excluded.code_hash, draft = excluded.draft, expires_at = excluded.expires_at, attempts = 0;
    delete from public.game_link_email_challenges
      where user_id in (
        select user_id from public.game_link_email_challenges
        where expires_at <= current_time_at_lock and user_id <> p_user
        for update skip locked
      );
    return jsonb_build_object('ok', true);
  end if;

  if p_action <> 'verify' then
    return jsonb_build_object('error', 'Invalid request.');
  end if;

  select * into pending from public.game_link_email_challenges where user_id = p_user for update;
  if not found or pending.challenge_id is distinct from p_challenge or pending.game is distinct from p_game or pending.expires_at <= clock_timestamp() then
    return jsonb_build_object('error', 'This code has expired or was replaced. Request a new code.');
  end if;
  if pending.attempts >= 5 then
    return jsonb_build_object('error', 'Too many incorrect attempts. Request a new code.');
  end if;
  if pending.code_hash is distinct from p_hash then
    update public.game_link_email_challenges set attempts = attempts + 1 where user_id = p_user;
    return jsonb_build_object('error', case when pending.attempts = 4
      then 'Too many incorrect attempts. Request a new code.' else 'That code is incorrect.' end);
  end if;

  insert into public.game_accounts
    (user_id, game, game_tag, game_email, rank, player_id, server_id, tagline, region,
     preferred_role, preferred_agent, email_verified_at, is_verified, data_source, connected_at, last_synced_at)
    values (p_user, pending.game, pending.draft->>'nickname', pending.draft->>'email', pending.draft->>'rank',
      pending.draft->>'playerId', pending.draft->>'serverId', pending.draft->>'tagline', pending.draft->>'region',
      pending.draft->>'role', pending.draft->>'agent', clock_timestamp(), false, 'manual', clock_timestamp(), null)
    on conflict (user_id, game) do update set
      game_tag = excluded.game_tag, game_email = excluded.game_email, rank = excluded.rank,
      player_id = excluded.player_id, server_id = excluded.server_id, tagline = excluded.tagline,
      region = excluded.region, preferred_role = excluded.preferred_role, preferred_agent = excluded.preferred_agent,
      email_verified_at = excluded.email_verified_at, is_verified = false, data_source = 'manual',
      connected_at = coalesce(game_accounts.connected_at, excluded.connected_at), last_synced_at = null;
  delete from public.game_link_email_challenges where user_id = p_user;
  return jsonb_build_object('ok', true);
end;
$$;
revoke all on function public.manage_game_profile(uuid,text,uuid,text,text,jsonb,public.supported_game) from public, anon, authenticated;
grant execute on function public.manage_game_profile(uuid,text,uuid,text,text,jsonb,public.supported_game) to service_role;
