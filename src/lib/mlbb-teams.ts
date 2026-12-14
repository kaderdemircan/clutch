import { getSupabase } from '@/lib/supabase';
import type { TeamRow, TeamApplicationRow, TeamMemberRow, NotificationRow } from '@/types/database';

export type Team = TeamRow & { team_members: { count: number }[] };
export type Application = TeamApplicationRow & {
  applicant: { username: string; display_name: string | null } | null;
};
type Member = TeamMemberRow & { profile: { username: string; display_name: string | null } | null };
type ApplicantProfile = { application_id: string; player_id: string | null; server_id: string | null; rank: string | null; preferred_role: string | null };
export type TeamDetails = { team: Team; members: Member[]; applications: Application[]; players: ApplicantProfile[] };
export type Notice = NotificationRow & {
  data: { teamId?: string; applicationId?: string; coachApplicationId?: string; tournamentId?: string; peerId?: string } | null;
};

function unwrap<T>({ data, error }: { data: T; error: { message: string; code?: string } | null }): T {
  if (error?.code === 'PGRST202' || error?.code === '42703') {
    throw new Error('MLBB teams are unavailable. Apply the Supabase team migrations for this project.');
  }
  if (error) throw new Error(error.message);
  return data;
}

type Action = 'save_player' | 'disconnect_player' | 'create' | 'apply' | 'approve' | 'reject' | 'cancel' | 'leave' | 'recruiting';
export async function mlbbAction(action: Action, data: Record<string, unknown> = {}) {
  return unwrap(await getSupabase().rpc('clutch_mlbb', { p_action: action, p_data: data })) as {
    teamId?: string; applicationId?: string; ok?: boolean;
  };
}

export async function readMlbbProfile(userId: string) {
  return unwrap(await getSupabase().from('game_accounts').select('game_tag, preferred_role, rank')
    .eq('user_id', userId).eq('game', 'mlbb').eq('data_source', 'manual')
    .not('player_id', 'is', null).not('server_id', 'is', null).maybeSingle()) as {
      game_tag: string; preferred_role: string | null; rank: string | null;
    } | null;
}

export async function browseMlbbTeams() {
  return unwrap(await getSupabase().from('teams').select('*, team_members(count)')
    .eq('game', 'mlbb').order('created_at', { ascending: false })) as Team[];
}

export async function readMyTeams(userId: string) {
  const [memberResult, applicationResult] = await Promise.all([
    getSupabase().from('team_members').select('team:teams!inner(*, team_members(count))')
      .eq('user_id', userId).eq('team.game', 'mlbb'),
    getSupabase().from('team_applications').select('*, team:teams!inner(id, name, game)')
      .eq('applicant_id', userId).eq('team.game', 'mlbb').order('created_at', { ascending: false }),
  ]);
  const memberships = unwrap(memberResult) as unknown as { team: Team }[];
  return {
    teams: memberships.map(({ team }) => team),
    applications: unwrap(applicationResult) as unknown as (TeamApplicationRow & { team: { id: string; name: string } })[],
  };
}

export async function readTeamDetails(teamId: string, userId: string): Promise<TeamDetails> {
  const team = unwrap(await getSupabase().from('teams').select('*, team_members(count)')
    .eq('id', teamId).eq('game', 'mlbb').maybeSingle()) as Team | null;
  if (!team) throw new Error('This MLBB team is unavailable.');
  const [members, applications, players] = await Promise.all([
    getSupabase().from('team_members').select('*, profile:profiles(username, display_name)')
      .eq('team_id', teamId).order('joined_at'),
    getSupabase().from('team_applications').select('*, applicant:profiles!team_applications_applicant_id_fkey(username, display_name)')
      .eq('team_id', teamId).order('created_at', { ascending: false }),
    team.owner_id === userId ? getSupabase().rpc('clutch_mlbb_applicants', { p_team: teamId }) : null,
  ]);
  return { team, members: unwrap(members) as unknown as Member[],
    applications: unwrap(applications) as unknown as Application[],
    players: players ? unwrap(players) as ApplicantProfile[] : [] };
}

export async function readNotices(userId: string) {
  const [list, unread] = await Promise.all([
    getSupabase().from('notifications').select('*').eq('user_id', userId).order('created_at', { ascending: false }).limit(100),
    getSupabase().from('notifications').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('is_read', false),
  ]);
  const notices = unwrap(list) as Notice[];
  if (unread.error) throw new Error(unread.error.message);
  return { notices, unread: unread.count ?? 0 };
}

export async function markNoticesRead(userId: string, id?: string) {
  let query = getSupabase().from('notifications').update({ is_read: true }).eq('user_id', userId).eq('is_read', false);
  if (id) query = query.eq('id', id);
  unwrap(await query);
}
