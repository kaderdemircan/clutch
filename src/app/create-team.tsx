import { router } from 'expo-router';
import { useState } from 'react';
import { Text, TextInput, View } from 'react-native';

import { useLinkingStyles } from '@/components/clutch/linking-styles';
import { RoleChoices, TeamButton, TeamPage, useTeamMutation } from '@/components/clutch/team-ui';
import { GAME_DETAILS } from '@/constants/game-details';
import { mlbbAction } from '@/lib/mlbb-teams';

export default function CreateTeamScreen() {
  const styles = useLinkingStyles();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [minimumRank, setMinimumRank] = useState('');
  const [capacity, setCapacity] = useState('5');
  const [roles, setRoles] = useState<string[]>([]);
  const [recruiting, setRecruiting] = useState(true);
  const action = useTeamMutation();

  function submit() {
    void action.run(async () => {
      const maxMembers = Number(capacity);
      if (name.trim().length < 3 || !/^\d+$/.test(capacity) || maxMembers < 2 || maxMembers > 50) {
        throw new Error('Enter a team name of at least 3 characters and a capacity from 2 to 50.');
      }
      const { teamId } = await mlbbAction('create', { name, description, minimumRank, maxMembers, roles, recruiting });
      if (!teamId) throw new Error('Could not confirm team creation.');
      router.replace({ pathname: '/team-details', params: { teamId, created: '1' } });
    }, 'Team created.');
  }

  return (
    <TeamPage title="CREATE TEAM" back error={action.error}>
      <View style={styles.card}>
        <Text style={styles.title}>Mobile Legends: Bang Bang</Text>
        <Text style={styles.label}>Team name</Text>
        <TextInput accessibilityLabel="Team name" style={styles.input} value={name} onChangeText={setName} maxLength={48} editable={!action.busy} />
        <Text style={styles.label}>Description</Text>
        <TextInput accessibilityLabel="Description" style={styles.input} value={description} onChangeText={setDescription} maxLength={400} multiline editable={!action.busy} />
        <Text style={styles.label}>Required roles</Text>
        <RoleChoices options={GAME_DETAILS.mlbb.roles} selected={roles} onChange={(role) => {
          if (!action.busy) setRoles((current) => current.includes(role) ? current.filter((entry) => entry !== role) : [...current, role]);
        }} />
        <Text style={styles.label}>Minimum rank (optional)</Text>
        <TextInput accessibilityLabel="Minimum rank" style={styles.input} value={minimumRank} onChangeText={setMinimumRank} maxLength={50} editable={!action.busy} />
        <Text style={styles.label}>Maximum members</Text>
        <TextInput accessibilityLabel="Maximum members" style={styles.input} value={capacity} onChangeText={setCapacity} keyboardType="number-pad" maxLength={2} editable={!action.busy} />
        <Text style={styles.label}>Recruitment</Text>
        <RoleChoices options={['Open', 'Closed']} selected={[recruiting ? 'Open' : 'Closed']}
          onChange={(status) => { if (!action.busy) setRecruiting(status === 'Open'); }} />
        <TeamButton onPress={submit} disabled={action.busy}>{action.busy ? 'Creating…' : 'Create Team'}</TeamButton>
      </View>
    </TeamPage>
  );
}
