import { router } from 'expo-router';

import { getSupabase } from '@/lib/supabase';
import type { Notice } from '@/lib/mlbb-teams';

export function isNoticeId(value: unknown): value is string {
  return typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

export function openNoticeDestination(notice: Notice) {
  const data = notice.data;
  if (!data) return false;

  if (notice.type === 'direct_message' && isNoticeId(data.peerId)) {
    router.push({ pathname: '/chat', params: { peerId: data.peerId } });
  } else if (notice.type === 'team_message' && isNoticeId(data.teamId)) {
    router.push({ pathname: '/chat', params: { teamId: data.teamId } });
  } else if (notice.type === 'coach_booking' && isNoticeId(data.coachApplicationId)) {
    router.push('/coach-approvals');
  } else if (notice.type === 'tournament_update' && isNoticeId(data.tournamentId)) {
    router.push({
      pathname: '/tournament-details',
      params: { id: data.tournamentId, teamId: isNoticeId(data.teamId) ? data.teamId : undefined },
    });
  } else if (isNoticeId(data.teamId)) {
    router.push({
      pathname: '/team-details',
      params: { teamId: data.teamId, applicationId: isNoticeId(data.applicationId) ? data.applicationId : undefined },
    });
  } else {
    return false;
  }
  return true;
}

export async function readNotice(id: string, userId: string): Promise<Notice | null> {
  const { data, error } = await getSupabase().from('notifications').select('*')
    .eq('id', id).eq('user_id', userId).maybeSingle();
  if (error) throw error;
  return data as Notice | null;
}
