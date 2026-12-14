import { router } from 'expo-router';
import { Text, View } from 'react-native';

import { useLinkingStyles } from '@/components/clutch/linking-styles';
import { TeamButton, TeamPage, TeamStatus, useTeamMutation } from '@/components/clutch/team-ui';
import { useLiveTeams } from '@/hooks/use-live-teams';
import { mlbbAction, readMyTeams } from '@/lib/mlbb-teams';

const changes = [
  { table: 'team_members', filter: 'user_id=eq.$user' },
  { table: 'team_applications', filter: 'applicant_id=eq.$user' },
  { table: 'notifications', filter: 'user_id=eq.$user' },
  { table: 'teams', filter: 'game=eq.mlbb' },
] as const;

export function MyMlbbTeams() {
  const styles = useLinkingStyles();
  const query = useLiveTeams('my-teams', readMyTeams, changes);
  const action = useTeamMutation(query.refresh);
  return (
    <TeamPage title="MY TEAM" back loading={query.loading} error={action.error || query.error} refresh={query.refresh}>
      {!!action.message && <Text accessibilityLiveRegion="polite" style={styles.label}>{action.message}</Text>}
      {!query.userId ? <Text style={styles.description}>Sign in to CLUTCH to manage MLBB teams.</Text> : (
        <>
          <View style={styles.card}>
            <Text style={styles.title}>MLBB Teams</Text>
            <TeamButton onPress={() => router.push('/create-team')}>Create Team</TeamButton>
            {!query.loading && !query.error && !query.data?.teams.length && <Text style={styles.description}>You have no MLBB team memberships yet.</Text>}
            {query.data?.teams.map((team) => (
              <View key={team.id} style={{ gap: 8 }}>
                <Text style={styles.label}>{team.name}</Text>
                <Text style={styles.description}>{team.team_members[0]?.count ?? 0}/{team.max_members} members · {team.owner_id === query.userId ? 'Owner' : 'Member'}</Text>
                <TeamButton onPress={() => router.push({ pathname: '/team-details', params: { teamId: team.id } })}>View Team</TeamButton>
              </View>
            ))}
          </View>
          <View style={styles.card}>
            <Text style={styles.title}>My Applications</Text>
            {!query.loading && !query.error && !query.data?.applications.length && <Text style={styles.description}>No applications yet.</Text>}
            {query.data?.applications.map((item) => (
              <View key={item.id} style={{ gap: 8 }}>
                <Text style={styles.label}>{item.team.name}</Text>
                <TeamStatus status={item.status} />
                <TeamButton onPress={() => router.push({
                  pathname: '/team-details', params: { teamId: item.team_id, applicationId: item.id },
                })}>View Application</TeamButton>
                {item.status === 'pending' && <TeamButton disabled={action.busy} onPress={() => void action.run(
                  () => mlbbAction('cancel', { applicationId: item.id }), 'Application cancelled.',
                )}>Cancel Application</TeamButton>}
              </View>
            ))}
          </View>
        </>
      )}
      {!!query.error && <TeamButton onPress={() => void query.refresh()}>Retry</TeamButton>}
    </TeamPage>
  );
}
