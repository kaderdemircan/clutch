import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Linking, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { useLinkingStyles } from '@/components/clutch/linking-styles';
import { TeamButton, TeamPage, useTeamMutation } from '@/components/clutch/team-ui';
import { TournamentSummary } from '@/components/clutch/tournament-summary';
import type { AppTheme } from '@/constants/theme';
import { useTeamNotices } from '@/context/team-notices';
import { useThemeStyles } from '@/context/theme-context';
import { useTournamentQuery } from '@/hooks/use-tournament-query';
import {
  manageTournament,
  readTournament,
  reviewTournamentRegistration,
  setTournamentRegistration,
  tournamentDate,
  tournamentStatus,
} from '@/lib/tournaments';
import type { RegistrationStatus } from '@/types/database';

function registrationBadge(status: RegistrationStatus | null) {
  if (status === 'pending') return ' · Pending approval';
  if (status === 'registered' || status === 'checked_in' || status === 'eliminated') return ' · Registered';
  if (status === 'rejected') return ' · Rejected';
  return '';
}

export default function TournamentDetailsScreen() {
  const { id, saved, teamId } = useLocalSearchParams<{ id?: string; saved?: 'created' | 'edited'; teamId?: string }>();
  if (!id) return <TeamPage title="TOURNAMENT" back error="Choose a tournament from the list.">{null}</TeamPage>;
  return <TournamentDetails key={id} id={id} saved={saved} focusedTeamId={teamId} />;
}

function TournamentDetails({ id, saved, focusedTeamId }: { id: string; saved?: 'created' | 'edited'; focusedTeamId?: string }) {
  const styles = useLinkingStyles();
  const localStyles = useThemeStyles(createStyles);
  const load = useCallback(() => readTournament(id), [id]);
  const query = useTournamentQuery(load);
  const refresh = query.refresh;
  const action = useTeamMutation(refresh);
  const { data: noticesData } = useTeamNotices();
  const latestNoticeId = noticesData?.notices.find(
    (notice) => notice.type === 'tournament_update' && notice.data?.tournamentId === id,
  )?.id;
  const didMountNotice = useRef(false);
  const seenNoticeId = useRef<string | undefined>(undefined);
  const [teamId, setTeamId] = useState('');
  const [confirmation, setConfirmation] = useState<'cancel' | 'delete'>();

  useEffect(() => {
    if (!noticesData) return;
    if (!didMountNotice.current) {
      didMountNotice.current = true;
      seenNoticeId.current = latestNoticeId;
      return;
    }
    if (latestNoticeId && latestNoticeId !== seenNoticeId.current) {
      seenNoticeId.current = latestNoticeId;
      void refresh();
    }
  }, [noticesData, latestNoticeId, refresh]);

  const tournament = query.data?.tournament;
  const teams = query.data?.teams ?? [];
  const participants = teams.filter((team) => team.is_registered);
  const rawPendingRequests = teams.filter((team) => team.registration_status === 'pending');
  const pendingRequests = focusedTeamId
    ? [...rawPendingRequests].sort((left, right) => Number(right.id === focusedTeamId) - Number(left.id === focusedTeamId))
    : rawPendingRequests;
  const rejectedRequests = teams.filter((team) => team.registration_status === 'rejected');
  const eligible = teams.filter((team) => team.can_manage);
  const effectiveTeamId = teamId || focusedTeamId || '';
  const selected = eligible.find((team) => team.id === effectiveTeamId) ?? (eligible.length === 1 ? eligible[0] : undefined);
  const status = tournament && tournamentStatus(tournament);
  const canEdit = status === 'Registration open' || status === 'Registration closed' || status === 'Upcoming' || status === 'Full';
  const canCancel = canEdit || status === 'In progress';
  const canReview = canEdit;
  const isFull = !!tournament && tournament.registered_count >= tournament.max_teams;

  const selectedStatus = selected?.registration_status ?? null;
  const isSelectedApproved = !!selected?.is_registered;
  const isSelectedPending = selectedStatus === 'pending';
  const isSelectedRejected = selectedStatus === 'rejected';
  const canRequest = status === 'Registration open' && selected && !isSelectedApproved && !isSelectedPending;
  const canCancelRequest = canEdit && selected && isSelectedPending;
  const canWithdraw = canEdit && selected && isSelectedApproved;

  async function changeRegistration(team: string, register: boolean, cancellingRequest = false) {
    const successMessage = register
      ? 'Join request sent. Waiting for organizer approval.'
      : cancellingRequest
        ? 'Join request cancelled.'
        : 'Team registration cancelled.';
    const success = await action.run(
      () => setTournamentRegistration(id, team, register),
      successMessage,
    );
    if (!success) await query.refresh();
  }

  async function reviewRegistration(team: string, approve: boolean) {
    const success = await action.run(
      () => reviewTournamentRegistration(id, team, approve),
      approve ? 'Join request approved.' : 'Join request rejected.',
    );
    if (!success) await query.refresh();
  }

  async function applyManagement() {
    if (!confirmation) return;
    const deleting = confirmation === 'delete';
    const success = await action.run(async () => {
      await manageTournament(confirmation, id);
      if (deleting) router.dismissTo('/(tabs)/tournaments');
    }, deleting ? '' : 'Tournament cancelled.');
    if (success) setConfirmation(undefined);
  }

  return (
    <TeamPage title="TOURNAMENT DETAILS" back loading={query.loading} error={query.error || action.error} refresh={query.refresh}>
      {saved && !action.message && !action.error &&
        <Text accessibilityLiveRegion="polite" style={styles.label}>{saved === 'created' ? 'Tournament created.' : 'Changes saved.'}</Text>}
      {!!action.message && <Text accessibilityLiveRegion="polite" style={styles.label}>{action.message}</Text>}
      {!!query.error && <TeamButton onPress={() => void query.refresh()}>Try Again</TeamButton>}
      {!tournament && query.loading && <Text style={styles.description}>Loading tournament…</Text>}
      {query.data === null && <Text style={styles.description}>This tournament is unavailable.</Text>}
      {tournament && (
        <>
          <View style={styles.card}>
            <TournamentSummary tournament={tournament} />
            {tournament.rules_url && /^https?:\/\//i.test(tournament.rules_url) && (
              <TeamButton disabled={action.busy} onPress={() => void action.run(
                async () => Linking.openURL(tournament.rules_url!), '',
              )}>Open Rules</TeamButton>
            )}
          </View>

          {tournament.is_organizer && (
            <View style={styles.card}>
              <Text style={styles.title}>
                Join Requests{pendingRequests.length ? ` (${pendingRequests.length})` : ''}
              </Text>
              {!pendingRequests.length && (
                <Text style={styles.description}>No pending join requests.</Text>
              )}
              {isFull && pendingRequests.length > 0 && (
                <Text style={styles.description}>
                  All team spots have been filled. Reject requests or raise maximum teams before approving more.
                </Text>
              )}
              {!canReview && pendingRequests.length > 0 && (
                <Text style={styles.description}>
                  Registration reviews are closed because this tournament has started or ended.
                </Text>
              )}
              {pendingRequests.map((team) => (
                <View key={team.id} style={localStyles.requestItem}>
                  <View style={localStyles.requestHeader}>
                    <View style={localStyles.requestInfo}>
                      <Text style={styles.label}>{team.name}</Text>
                      <Text style={styles.description}>
                        {team.member_count} {team.member_count === 1 ? 'member' : 'members'}
                        {team.requested_at ? ` · Requested ${tournamentDate(team.requested_at)}` : ''}
                      </Text>
                    </View>
                    <TouchableOpacity
                      accessibilityRole="button"
                      hitSlop={6}
                      disabled={action.busy}
                      style={styles.choice}
                      onPress={() => router.push({ pathname: '/team-details', params: { teamId: team.id } })}>
                      <Text style={styles.secondary}>View Team</Text>
                    </TouchableOpacity>
                  </View>
                  <View style={localStyles.decisionRow}>
                    <View style={localStyles.decisionButton}>
                      <TeamButton
                        disabled={action.busy || isFull || !canReview}
                        onPress={() => void reviewRegistration(team.id, true)}>
                        Approve
                      </TeamButton>
                    </View>
                    <View style={localStyles.decisionButton}>
                      <TeamButton
                        variant="outline"
                        disabled={action.busy || !canReview}
                        onPress={() => void reviewRegistration(team.id, false)}>
                        Reject
                      </TeamButton>
                    </View>
                  </View>
                </View>
              ))}
              {rejectedRequests.length > 0 && (
                <View style={localStyles.rejectedSection}>
                  <Text style={styles.label}>Rejected Requests</Text>
                  {rejectedRequests.map((team) => (
                    <Text key={team.id} style={styles.description}>{team.name} · Rejected</Text>
                  ))}
                </View>
              )}
            </View>
          )}

          <View style={styles.card}>
            <Text style={styles.title}>Team Registration</Text>
            <Text style={styles.description}>
              {eligible.length ? 'Select a team you own or captain to request or manage tournament entry.' : 'An MLBB team owner or captain can request to join.'}
            </Text>
            {eligible.map((team) => (
              <TouchableOpacity key={team.id} accessibilityRole="button" accessibilityState={{ selected: selected?.id === team.id }}
                style={[styles.choice, selected?.id === team.id && styles.choiceActive]} onPress={() => setTeamId(team.id)} disabled={action.busy}>
                <Text style={styles.secondary}>{team.name}{registrationBadge(team.registration_status)}</Text>
              </TouchableOpacity>
            ))}
            {status === 'Full' && !isSelectedPending && !isSelectedApproved && (
              <Text style={styles.description}>All team spots have been filled.</Text>
            )}
            {status !== 'Full' && status !== 'Registration open' && !isSelectedPending && !isSelectedApproved && (
              <Text style={styles.description}>Registration is currently closed.</Text>
            )}
            {status === 'Registration open' && !!eligible.length && !selected && (
              <Text style={styles.description}>Select a team to continue.</Text>
            )}
            {isSelectedPending && (
              <Text style={styles.description}>Join request sent. Waiting for the tournament organizer to approve or reject.</Text>
            )}
            {isSelectedRejected && (
              <Text style={styles.description}>Your previous join request was rejected by the organizer.</Text>
            )}
            {canRequest && (
              <TeamButton disabled={action.busy} onPress={() => void changeRegistration(selected.id, true)}>
                {action.busy ? 'Sending…' : isSelectedRejected ? 'Request to Join Again' : 'Request to Join'}
              </TeamButton>
            )}
            {canCancelRequest && (
              <TeamButton variant="outline" disabled={action.busy} onPress={() => void changeRegistration(selected.id, false, true)}>
                {action.busy ? 'Saving…' : 'Cancel Join Request'}
              </TeamButton>
            )}
            {canWithdraw && (
              <TeamButton variant="outline" disabled={action.busy} onPress={() => void changeRegistration(selected.id, false)}>
                {action.busy ? 'Saving…' : 'Cancel Team Registration'}
              </TeamButton>
            )}
            {(isSelectedApproved || isSelectedPending) && !canEdit && (
              <Text style={styles.description}>Team registration changes are closed.</Text>
            )}
          </View>

          <View style={styles.card}>
            <Text style={styles.title}>Participating Teams</Text>
            {participants.length ? participants.map((team) => (
              <Text key={team.id} style={styles.description}>{team.name}</Text>
            )) : <Text style={styles.description}>No teams have registered yet.</Text>}
          </View>

          {tournament.is_organizer && (
            <View style={styles.card}>
              <Text style={styles.title}>Manage Tournament</Text>
              {confirmation ? (
                <>
                  <Text style={styles.description}>
                    {confirmation === 'delete'
                      ? 'Permanently delete this tournament and its team registrations?'
                      : 'Cancel this tournament and close registration for all teams?'}
                  </Text>
                  <TeamButton disabled={action.busy} onPress={() => void applyManagement()}>
                    {confirmation === 'delete' ? 'Confirm Delete' : 'Confirm Cancellation'}
                  </TeamButton>
                  <TeamButton disabled={action.busy} onPress={() => setConfirmation(undefined)}>Keep Tournament</TeamButton>
                </>
              ) : (
                <>
                  {canEdit && <TeamButton disabled={action.busy} onPress={() => router.push({
                    pathname: '/tournament-form', params: { id },
                  })}>Edit Tournament</TeamButton>}
                  {canCancel && <TeamButton disabled={action.busy} onPress={() => setConfirmation('cancel')}>Cancel Tournament</TeamButton>}
                  <TeamButton disabled={action.busy} onPress={() => setConfirmation('delete')}>Delete Tournament</TeamButton>
                </>
              )}
            </View>
          )}
        </>
      )}
    </TeamPage>
  );
}

const createStyles = (theme: AppTheme) => StyleSheet.create({
  requestItem: {
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: theme.colors.cardBorderLight,
    gap: 10,
  },
  requestHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  requestInfo: {
    flex: 1,
    gap: 2,
  },
  decisionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  decisionButton: {
    flex: 1,
  },
  rejectedSection: {
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: theme.colors.cardBorderLight,
    gap: 4,
  },
});
