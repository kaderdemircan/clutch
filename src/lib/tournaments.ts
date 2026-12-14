import { getSupabase } from '@/lib/supabase';
import type { MlbbTournament, TournamentTeam } from '@/types/database';

export type TournamentForm = {
  name: string;
  description: string;
  prize_pool: string;
  max_teams: number;
  registration_deadline: string;
  start_date: string;
  end_date: string | null;
  rules_url: string;
};

function unwrap<T>({ data, error }: { data: T; error: { message: string; code?: string } | null }): T {
  if (error?.code === 'PGRST202') throw new Error('The tournament service is not ready. Please try again later.');
  if (error?.code === '40001' || error?.code === '40P01') throw new Error('The tournament changed while you were saving. Refresh and try again.');
  if (error) throw new Error(error.message);
  return data;
}

export async function readTournaments() {
  return unwrap(await getSupabase().rpc('list_mlbb_tournaments')) as MlbbTournament[];
}

export async function readTournament(id: string) {
  const [listing, entries] = await Promise.all([
    getSupabase().rpc('list_mlbb_tournaments', { p_id: id }),
    getSupabase().rpc('mlbb_tournament_teams', { p_id: id }),
  ]);
  const [tournament] = unwrap(listing) as MlbbTournament[];
  if (!tournament) return null;
  const teams = unwrap(entries) as TournamentTeam[];
  return { tournament, teams };
}

export async function manageTournament(action: 'create' | 'edit' | 'cancel' | 'delete', id?: string, form?: TournamentForm) {
  return unwrap(await getSupabase().rpc('manage_mlbb_tournament', {
    p_action: action, p_id: id, p_form: form,
  })) as string;
}

export async function setTournamentRegistration(id: string, teamId: string, register: boolean) {
  unwrap(await getSupabase().rpc('set_mlbb_tournament_registration', {
    p_id: id, p_team_id: teamId, p_register: register,
  }));
}

export async function reviewTournamentRegistration(id: string, teamId: string, approve: boolean) {
  unwrap(await getSupabase().rpc('review_mlbb_tournament_registration', {
    p_id: id, p_team_id: teamId, p_approve: approve,
  }));
}

export function tournamentStatus(tournament: MlbbTournament, now = Date.now()) {
  if (tournament.status === 'cancelled') return 'Cancelled';
  if (tournament.status === 'completed' || (tournament.end_date && Date.parse(tournament.end_date) <= now)) return 'Completed';
  if (tournament.status === 'in_progress' || Date.parse(tournament.start_date) <= now) return 'In progress';
  if (tournament.status === 'upcoming') return 'Upcoming';
  if (!tournament.registration_deadline || Date.parse(tournament.registration_deadline) <= now) return 'Registration closed';
  if (tournament.registered_count >= tournament.max_teams) return 'Full';
  return 'Registration open';
}

export function tournamentDate(value: string | null) {
  return value ? new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : 'Not set';
}
