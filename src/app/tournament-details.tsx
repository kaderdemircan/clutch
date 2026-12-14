import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Linking, Text, TouchableOpacity, View } from 'react-native';

import { useLinkingStyles } from '@/components/clutch/linking-styles';
import { TeamButton, TeamPage, useTeamMutation } from '@/components/clutch/team-ui';
import { TournamentSummary } from '@/components/clutch/tournament-summary';
import { useTournamentQuery } from '@/hooks/use-tournament-query';
import { manageTournament, readTournament, setTournamentRegistration, tournamentStatus } from '@/lib/tournaments';

export default function TournamentDetailsScreen() {
  const { id, saved } = useLocalSearchParams<{ id?: string; saved?: 'created' | 'edited' }>();
  if (!id) return <TeamPage title="TOURNAMENT" back error="Choose a tournament from the list.">{null}</TeamPage>;
  return <TournamentDetails key={id} id={id} saved={saved} />;
}

function TournamentDetails({ id, saved }: { id: string; saved?: 'created' | 'edited' }) {
  const styles = useLinkingStyles();
  const load = useCallback(() => readTournament(id), [id]);
  const query = useTournamentQuery(load);
  const action = useTeamMutation(query.refresh);
  const [teamId, setTeamId] = useState('');
  const [confirmation, setConfirmation] = useState<'cancel' | 'delete'>();
  const tournament = query.data?.tournament;
  const teams = query.data?.teams ?? [];
  const participants = teams.filter((team) => team.is_registered);
  const eligible = teams.filter((team) => team.can_manage);
  const selected = eligible.find((team) => team.id === teamId);
  const status = tournament && tournamentStatus(tournament);
  const canEdit = status === 'Registration open' || status === 'Registration closed' || status === 'Upcoming' || status === 'Full';
  const canCancel = canEdit || status === 'In progress';
  const canWithdraw = canEdit && selected?.is_registered;
  const canRegister = status === 'Registration open' && selected && !selected.is_registered;

  async function changeRegistration(team: string, register: boolean) {
    const success = await action.run(
      () => setTournamentRegistration(id, team, register),
      register ? 'Team registered.' : 'Team registration cancelled.',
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

          <View style={styles.card}>
            <Text style={styles.title}>Team Registration</Text>
            <Text style={styles.description}>
              {eligible.length ? 'Select a team you own or captain to manage its registration.' : 'An MLBB team owner or captain can register their team.'}
            </Text>
            {eligible.map((team) => (
              <TouchableOpacity key={team.id} accessibilityRole="button" accessibilityState={{ selected: selected?.id === team.id }}
                style={[styles.choice, selected?.id === team.id && styles.choiceActive]} onPress={() => setTeamId(team.id)} disabled={action.busy}>
                <Text style={styles.secondary}>{team.name}{team.is_registered ? ' · Registered' : ''}</Text>
              </TouchableOpacity>
            ))}
            {status === 'Full' && <Text style={styles.description}>All team spots have been filled.</Text>}
            {status !== 'Full' && status !== 'Registration open' && <Text style={styles.description}>Registration is currently closed.</Text>}
            {status === 'Registration open' && !!eligible.length && !selected && <Text style={styles.description}>Select a team to continue.</Text>}
            {!!canRegister && (
              <TeamButton disabled={action.busy} onPress={() => void changeRegistration(selected.id, true)}>{action.busy ? 'Saving…' : 'Register Team'}</TeamButton>
            )}
            {!!canWithdraw && (
              <TeamButton disabled={action.busy} onPress={() => void changeRegistration(selected.id, false)}>{action.busy ? 'Saving…' : 'Cancel Team Registration'}</TeamButton>
            )}
            {selected?.is_registered && !canWithdraw &&
              <Text style={styles.description}>Team registration changes are closed.</Text>}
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
