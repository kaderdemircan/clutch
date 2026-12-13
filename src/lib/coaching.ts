import { getSupabase } from '@/lib/supabase';
import type { CoachBookingRow, CoachRow, ProfileRow } from '@/types/database';

type Person = Pick<ProfileRow, 'display_name' | 'username'>;

export type CoachListing = CoachRow & { profile: Person | null };
export type CoachBooking = CoachBookingRow & {
  coach: Pick<CoachRow, 'game' | 'user_id' | 'hourly_rate'> & { profile: Person | null };
  student: Person | null;
};
export type BookingAction = 'confirm' | 'reject' | 'cancel';
export type CoachProfileDetails = Pick<CoachRow, 'game' | 'specialty' | 'experience_years' | 'bio'>;

export async function isCoachAdmin(signal: AbortSignal) {
  const { data, error } = await getSupabase().rpc('is_coach_admin').abortSignal(signal);
  if (error) throw error;
  return data === true;
}

export async function loadCoachApplications(signal: AbortSignal) {
  if (!await isCoachAdmin(signal)) return null;
  const client = getSupabase();
  const applications: CoachListing[] = [];
  const pageSize = 100;
  while (!signal.aborted) {
    const offset = applications.length;
    const { data, error } = await client.from('coaches')
      .select('*,profile:profiles!coaches_user_id_fkey(display_name,username)')
      .or('review_requested_at.not.is.null,published_at.not.is.null').order('created_at').order('id')
      .range(offset, offset + pageSize - 1).abortSignal(signal).returns<CoachListing[]>();
    if (error) throw error;
    applications.push(...data);
    if (data.length < pageSize) break;
  }
  return applications;
}

export async function reviewCoachApplication(id: string, requestedAt: string, approve: boolean) {
  const { error } = await getSupabase().rpc('review_coach_profile', {
    p_id: id, p_requested_at: requestedAt, p_approve: approve,
  }).single();
  if (error) throw error;
}

export async function revokeCoachApproval(id: string, publishedAt: string) {
  const { error } = await getSupabase().rpc('revoke_coach_approval', {
    p_id: id, p_published_at: publishedAt,
  }).single();
  if (error) throw error;
}

export async function loadOwnCoachProfiles(userId: string, signal: AbortSignal) {
  const { data, error } = await getSupabase().from('coaches').select('*')
    .eq('user_id', userId).abortSignal(signal).returns<CoachRow[]>();
  if (error) throw error;
  return data;
}

export async function saveCoachProfile(details: CoachProfileDetails, publish: boolean) {
  const { data, error } = await getSupabase().rpc('save_coach_profile', {
    p_game: details.game,
    p_specialty: details.specialty,
    p_experience_years: details.experience_years,
    p_bio: details.bio,
    p_publish: publish,
  }).single().returns<CoachRow>();
  if (error) throw error;
  if (!data) throw new Error('The coach profile could not be saved.');
  return data;
}

export async function pauseCoachBookings(game: CoachRow['game']) {
  const { data, error } = await getSupabase().rpc('pause_coach_bookings', {
    p_game: game,
  }).single().returns<CoachRow>();
  if (error) throw error;
  if (!data) throw new Error('Bookings could not be paused.');
  return data;
}

export function coachingName(profile: Person | null, fallback: string) {
  return profile?.display_name?.trim() || profile?.username || fallback;
}

export function coachingFee(coach: CoachListing) {
  if (coach.hourly_rate === null) return 'Rate not listed';
  if (coach.hourly_rate === 0) return 'Free';
  return `${coach.currency} ${coach.hourly_rate.toFixed(2)} / hour`;
}

export async function loadCoaching(userId: string, signal: AbortSignal) {
  const client = getSupabase();
  const [listings, requests] = await Promise.all([
    client.from('coaches')
      .select('*,profile:profiles!coaches_user_id_fkey(display_name,username)')
      .or(`is_available.eq.true,user_id.eq.${userId}`)
      .order('rating', { ascending: false })
      .order('id')
      .abortSignal(signal)
      .returns<CoachListing[]>(),
    client.from('coach_bookings')
      .select('*,coach:coaches(game,user_id,hourly_rate,profile:profiles!coaches_user_id_fkey(display_name,username)),student:profiles!coach_bookings_student_id_fkey(display_name,username)')
      .order('scheduled_at', { ascending: false })
      .order('id')
      .abortSignal(signal)
      .returns<CoachBooking[]>(),
  ]);
  if (listings.error) throw listings.error;
  if (requests.error) throw requests.error;
  return { listings: listings.data, requests: requests.data };
}

export async function requestCoachBooking(coachId: string, start: Date, notes: string) {
  const { data, error } = await getSupabase().rpc('request_coach_booking', {
    p_coach_id: coachId,
    p_scheduled_at: start.toISOString(),
    p_notes: notes,
  }).single().returns<CoachBookingRow>();
  if (error) throw error;
  if (!data) throw new Error('The booking could not be saved.');
  return data;
}

export async function respondToCoachBooking(bookingId: string, action: BookingAction) {
  const { error } = await getSupabase().rpc('respond_to_coach_booking', {
    p_booking_id: bookingId,
    p_action: action,
  });
  if (error) throw error;
}
