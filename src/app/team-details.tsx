import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Alert, Text, TextInput, View } from 'react-native';

import { useLinkingStyles } from '@/components/clutch/linking-styles';
import { RoleChoices, TeamButton, TeamPage, TeamStatus, useTeamMutation } from '@/components/clutch/team-ui';
import { GAME_DETAILS } from '@/constants/game-details';
import { useClutchTheme } from '@/context/theme-context';
import { useLiveTeams } from '@/hooks/use-live-teams';
import { mlbbAction, readTeamDetails } from '@/lib/mlbb-teams';

export default function TeamDetailsScreen() {
  const styles = useLinkingStyles();
  const { theme } = useClutchTheme();
  const { teamId, applicationId, created } = useLocalSearchParams<{ teamId: string; applicationId?: string; created?: string }>();
  const load = useCallback((userId: string) => readTeamDetails(teamId, userId), [teamId]);
  const changes = useMemo(() => [
    { table: 'team_members', filter: `team_id=eq.${teamId}` },
    { table: 'team_applications', filter: `team_id=eq.${teamId}` },
    { table: 'teams', filter: `id=eq.${teamId}` },
    { table: 'notifications', filter: 'user_id=eq.$user' },
  ], [teamId]);
  const query = useLiveTeams(teamId, load, changes, !!teamId);
  const action = useTeamMutation(query.refresh);
  const [role, setRole] = useState('');
  const [message, setMessage] = useState('');
  const { data } = query;
  const team = data?.team;
  const owner = !!team && team.owner_id === query.userId;
  const member = data?.members.some((item) => item.user_id === query.userId);
  const full = !!data && data.members.length >= data.team.max_members;
  const pending = data?.applications.some((item) => item.applicant_id === query.userId && item.status === 'pending');
  const applications = data?.applications;
  const ordered = applicationId && applications
    ? [...applications].sort((left, right) => Number(right.id === applicationId) - Number(left.id === applicationId))
    : applications;

  return (
    <TeamPage title="TEAM DETAILS" back loading={query.loading} error={action.error || query.error} refresh={query.refresh}>
      {!!action.message && <Text accessibilityLiveRegion="polite" style={styles.label}>{action.message}</Text>}
      {created === '1' && team && <Text style={styles.label}>Team created.</Text>}
      {!teamId && <Text style={styles.description}>Choose an MLBB team to view its details.</Text>}
      {!query.userId && <Text style={styles.description}>Sign in to CLUTCH to view MLBB teams.</Text>}
      {data && team && (
        <>
          <View style={styles.card}>
            <Text style={styles.title}>{team.name}</Text>
            <Text style={styles.description}>MLBB · {data.members.length}/{team.max_members} players · {team.is_recruiting ? 'Recruiting' : 'Recruitment closed'}</Text>
            {!!team.description && <Text style={styles.description}>{team.description}</Text>}
            {(owner || member) && <TeamButton onPress={() => router.push({
              pathname: '/chat', params: { teamId },
            })}>Team Chat</TeamButton>}
            <Text style={styles.description}>Minimum rank: {team.minimum_rank || 'Any'}</Text>
            <Text style={styles.description}>Required roles: {team.required_roles.join(', ') || 'Any role'}</Text>
            {owner && (
              <TeamButton disabled={action.busy} onPress={() => void action.run(
                () => mlbbAction('recruiting', { teamId, recruiting: !team.is_recruiting }),
                team.is_recruiting ? 'Recruitment closed.' : 'Recruitment opened.',
              )}>{team.is_recruiting ? 'Close Recruitment' : 'Open Recruitment'}</TeamButton>
            )}
            {member && !owner && (
              <TeamButton disabled={action.busy} onPress={() => Alert.alert('Leave team?', team.name, [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Leave', style: 'destructive', onPress: () => void action.run(() => mlbbAction('leave', { teamId }), 'You left this team.') },
              ])}>Leave Team</TeamButton>
            )}
          </View>
          <View style={styles.card}>
            <Text style={styles.title}>Team Roster</Text>
            {data.members.map((item) => (
              <Text key={item.id} style={styles.description}>
                {item.profile?.display_name ?? item.profile?.username ?? 'Player'} · {item.player_role || item.role}
              </Text>
            ))}
          </View>
          {!owner && !member && !pending && team.is_recruiting && !full && (
            <View style={styles.card}>
              <Text style={styles.title}>Apply to Join</Text>
              <Text style={styles.description}>Preferred role (optional)</Text>
              <RoleChoices options={GAME_DETAILS.mlbb.roles} selected={role ? [role] : []}
                onChange={(next) => setRole(role === next ? '' : next)} />
              <TextInput accessibilityLabel="Application message" style={styles.input} placeholder="Application message (optional)"
                placeholderTextColor={theme.colors.textMuted} maxLength={500} multiline value={message} onChangeText={setMessage} editable={!action.busy} />
              <TeamButton disabled={action.busy} onPress={() => void action.run(
                () => mlbbAction('apply', { teamId, role, message }), 'Your application was sent.',
              )}>{action.busy ? 'Sending…' : 'Send Application'}</TeamButton>
              <Text style={styles.description}>Set up your MLBB ID in Game Profiles before applying.</Text>
            </View>
          )}
          {!owner && !member && (full || !team.is_recruiting) &&
            <Text style={styles.description}>{full ? 'This team is full.' : 'Recruitment is closed.'}</Text>}
          <View style={styles.card}>
            <Text style={styles.title}>{owner ? 'Incoming Applications' : 'Your Applications'}</Text>
            {!ordered?.length && <Text style={styles.description}>No applications yet.</Text>}
            {ordered?.map((item) => {
              const profile = data.players.find((player) => player.application_id === item.id);
              return (
                <View key={item.id} style={{ gap: 8, paddingVertical: 8 }}>
                  <Text style={styles.label}>{item.applicant?.username ?? 'Player'} · {new Date(item.created_at).toLocaleDateString()}</Text>
                  <TeamStatus status={item.status} />
                  {owner && (
                    <Text style={styles.description}>
                      MLBB ID: {profile?.player_id ? `${profile.player_id} (${profile.server_id})` : 'Unavailable'} · Rank: {profile?.rank || 'Not provided'}
                    </Text>
                  )}
                  <Text style={styles.description}>Preferred role: {item.preferred_role || profile?.preferred_role || 'Any role'}</Text>
                  {!!item.message && <Text style={styles.description}>{item.message}</Text>}
                  {item.status === 'pending' && (owner ? (
                    <>
                      <TeamButton disabled={action.busy || full} onPress={() => void action.run(
                        () => mlbbAction('approve', { applicationId: item.id }), 'Application accepted.',
                      )}>Approve</TeamButton>
                      <TeamButton disabled={action.busy} onPress={() => void action.run(
                        () => mlbbAction('reject', { applicationId: item.id }), 'Application rejected.',
                      )}>Reject</TeamButton>
                    </>
                  ) : (
                    <TeamButton disabled={action.busy} onPress={() => void action.run(
                      () => mlbbAction('cancel', { applicationId: item.id }), 'Application cancelled.',
                    )}>Cancel Application</TeamButton>
                  ))}
                </View>
              );
            })}
          </View>
        </>
      )}
      {!!query.error && <TeamButton onPress={() => void query.refresh()}>Retry</TeamButton>}
      {!data && !!query.error && <TeamButton onPress={() => router.push('/my-team')}>My Teams</TeamButton>}
    </TeamPage>
  );
}
