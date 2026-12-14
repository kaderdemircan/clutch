begin;

alter type public.notification_type add value 'direct_message';
alter type public.notification_type add value 'team_message';

create table public.clutch_messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles(id) on delete cascade,
  recipient_id uuid references public.profiles(id) on delete cascade,
  team_id uuid references public.teams(id) on delete cascade,
  body text not null check (length(btrim(body)) between 1 and 1000),
  created_at timestamptz not null default now(),
  check (num_nonnulls(recipient_id, team_id) = 1),
  check (recipient_id is distinct from sender_id)
);
create index clutch_message_team on public.clutch_messages(team_id, created_at desc) where team_id is not null;
create index clutch_message_sender on public.clutch_messages(sender_id, created_at desc);
create index clutch_message_recipient on public.clutch_messages(recipient_id, created_at desc) where recipient_id is not null;

alter table public.clutch_messages enable row level security;
revoke all on public.clutch_messages from public, anon, authenticated;
grant select on public.clutch_messages to authenticated;
create policy clutch_message_participants on public.clutch_messages for select to authenticated using (
  (recipient_id is not null and auth.uid() in (sender_id, recipient_id))
  or (team_id is not null and (
    exists (select 1 from public.team_members m where m.team_id = clutch_messages.team_id and m.user_id = auth.uid())
    or exists (select 1 from public.teams t where t.id = clutch_messages.team_id and t.owner_id = auth.uid())
  ))
);

create function public.send_clutch_message(p_body text, p_recipient uuid default null, p_team uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  message_id uuid;
  message_text text := btrim(coalesce(p_body, ''), E' \t\r\n');
begin
  if uid is null then raise exception 'Sign in to send a message.'; end if;
  if num_nonnulls(p_recipient, p_team) <> 1
    or p_recipient = uid or length(message_text) not between 1 and 1000 then
    raise exception 'Choose a conversation and enter a message of up to 1,000 characters.';
  end if;

  if p_team is not null then
    perform 1 from public.teams t where t.id = p_team and t.game = 'mlbb' for share;
    if not found or not (
      exists (select 1 from public.teams t where t.id = p_team and t.owner_id = uid)
      or exists (select 1 from public.team_members m where m.team_id = p_team and m.user_id = uid)
    ) then raise exception 'Only MLBB team members can send team messages.'; end if;
  end if;
  perform pg_advisory_xact_lock(hashtextextended(uid::text, 19));
  if (select count(*) from public.clutch_messages where sender_id = uid and created_at > now() - interval '1 minute') >= 15 then
    raise exception 'You have sent too many messages. Try again in a minute.';
  end if;

  insert into public.clutch_messages(sender_id, recipient_id, team_id, body)
  values (uid, p_recipient, p_team, message_text) returning id into message_id;

  if p_recipient is not null then
    insert into public.notifications(user_id, type, title, data)
    values (p_recipient, 'direct_message', 'New direct message', jsonb_build_object('peerId', uid));
  else
    insert into public.notifications(user_id, type, title, body, data)
    select member.id, 'team_message', 'New team chat message', t.name, jsonb_build_object('teamId', t.id)
    from public.teams t cross join lateral (
      select t.owner_id as id
      union select m.user_id from public.team_members m where m.team_id = t.id
    ) member
    where t.id = p_team and member.id <> uid;
  end if;
  return message_id;
end;
$$;

revoke all on function public.send_clutch_message(text,uuid,uuid) from public, anon, authenticated;
grant execute on function public.send_clutch_message(text,uuid,uuid) to authenticated;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.clutch_messages;
  end if;
end;
$$;

commit;
