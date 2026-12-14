import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Text, TextInput, View } from 'react-native';

import { useLinkingStyles } from '@/components/clutch/linking-styles';
import { TeamButton, TeamPage, useTeamMutation } from '@/components/clutch/team-ui';
import { TournamentDateField } from '@/components/clutch/tournament-date-field';
import { useClutchTheme } from '@/context/theme-context';
import { useTournamentQuery } from '@/hooks/use-tournament-query';
import { manageTournament, readTournament } from '@/lib/tournaments';
import type { MlbbTournament } from '@/types/database';

export default function TournamentFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return id ? <EditTournament key={id} id={id} /> : <TournamentForm />;
}

function EditTournament({ id }: { id: string }) {
  const load = useCallback(() => readTournament(id), [id]);
  const query = useTournamentQuery(load);
  if (query.data?.tournament.is_organizer) return <TournamentForm tournament={query.data.tournament} />;
  const error = query.error || (query.data !== undefined ? 'Only the organizer can edit this tournament.' : '');
  return (
    <TeamPage title="EDIT TOURNAMENT" back loading={query.loading} error={error}>
      {!!query.error && <TeamButton onPress={() => void query.refresh()}>Try Again</TeamButton>}
    </TeamPage>
  );
}

function TournamentForm({ tournament }: { tournament?: MlbbTournament }) {
  const styles = useLinkingStyles();
  const { theme } = useClutchTheme();
  const action = useTeamMutation();
  const [name, setName] = useState(tournament?.name ?? '');
  const [description, setDescription] = useState(tournament?.description ?? '');
  const [prize, setPrize] = useState(tournament?.prize_pool ?? '');
  const [capacity, setCapacity] = useState(String(tournament?.max_teams ?? 16));
  const [deadline, setDeadline] = useState(tournament?.registration_deadline ? new Date(tournament.registration_deadline) : null);
  const [start, setStart] = useState(tournament ? new Date(tournament.start_date) : null);
  const [end, setEnd] = useState(tournament?.end_date ? new Date(tournament.end_date) : null);
  const [rules, setRules] = useState(tournament?.rules_url ?? '');
  const [validation, setValidation] = useState('');

  async function save() {
    if (!name.trim()) return setValidation('Enter a tournament name.');
    const maxTeams = Number(capacity);
    if (!/^\d{1,3}$/.test(capacity) || maxTeams < 1 || maxTeams > 128) {
      return setValidation('Enter a whole number from 1 to 128 for maximum teams.');
    }
    const now = Date.now();
    if (!start || !Number.isFinite(start.getTime()) || start.getTime() <= now) {
      return setValidation('Choose a valid tournament start in the future.');
    }
    if (!deadline || !Number.isFinite(deadline.getTime()) || (!tournament && deadline.getTime() <= now)) {
      return setValidation(tournament ? 'Choose a valid registration deadline.' : 'Choose a registration deadline in the future.');
    }
    if (deadline > start) return setValidation('Registration deadline cannot be after the start.');
    if (end && (!Number.isFinite(end.getTime()) || end < start)) return setValidation('Choose a valid end at or after the start.');
    const rulesUrl = rules.trim();
    if (rulesUrl) {
      try {
        const url = new URL(rulesUrl);
        if (!/^https?:\/\/[^/\s?#]+(?:[/?#][^\s]*)?$/i.test(rulesUrl) || !url.hostname) {
          return setValidation('Enter a valid HTTP or HTTPS rules URL.');
        }
      } catch {
        return setValidation('Enter a valid HTTP or HTTPS rules URL.');
      }
    }

    setValidation('');
    let id: string | undefined;
    const success = await action.run(async () => {
      id = await manageTournament(tournament ? 'edit' : 'create', tournament?.id, {
        name: name.trim(), description: description.trim(), prize_pool: prize.trim(), max_teams: maxTeams,
        registration_deadline: deadline.toISOString(), start_date: start.toISOString(),
        end_date: end?.toISOString() ?? null, rules_url: rulesUrl,
      });
    }, '');
    if (success && id) {
      const destination = {
        pathname: '/tournament-details' as const,
        params: { id, saved: tournament ? 'edited' : 'created' },
      };
      if (tournament) router.dismissTo(destination);
      else router.replace(destination);
    }
  }

  const fields = [
    { label: 'Tournament name', value: name, change: setName, limit: 100 },
    { label: 'Description', value: description, change: setDescription, limit: 2000, multiline: true },
    { label: 'Prize pool description', value: prize, change: setPrize, limit: 300, multiline: true },
    { label: 'Maximum teams', value: capacity, change: setCapacity, limit: 3, keyboard: 'number-pad' as const },
  ];

  return (
    <TeamPage title={tournament ? 'EDIT TOURNAMENT' : 'CREATE TOURNAMENT'} back>
      <View style={styles.card}>
        <Text style={styles.label}>Mobile Legends: Bang Bang · Free entry</Text>
        {fields.map((field) => (
          <View key={field.label} style={{ gap: 5 }}>
            <Text style={styles.label}>{field.label}</Text>
            <TextInput style={styles.input} accessibilityLabel={field.label} value={field.value}
              onChangeText={field.change} maxLength={field.limit} multiline={field.multiline}
              keyboardType={field.keyboard} editable={!action.busy} />
          </View>
        ))}
        <Text style={styles.description}>Dates and times use your device’s time zone.</Text>
        <TournamentDateField label="Registration deadline" value={deadline} onChange={setDeadline} disabled={action.busy} />
        <TournamentDateField label="Tournament start" value={start} onChange={setStart} disabled={action.busy} />
        <TournamentDateField label="Tournament end" value={end} onChange={setEnd} disabled={action.busy} optional />
        <Text style={styles.label}>Rules URL (optional)</Text>
        <TextInput accessibilityLabel="Rules URL" style={styles.input} placeholder="https://example.com/rules"
          placeholderTextColor={theme.colors.textMuted} keyboardType="url" autoCapitalize="none" autoCorrect={false}
          value={rules} onChangeText={setRules} editable={!action.busy} maxLength={500} />
        {(validation || action.error) ? <Text accessibilityLiveRegion="polite" style={styles.error}>{validation || action.error}</Text> : null}
        <TeamButton disabled={action.busy} onPress={() => void save()}>
          {action.busy ? 'Saving…' : tournament ? 'Save Changes' : 'Create Tournament'}
        </TeamButton>
      </View>
    </TeamPage>
  );
}
