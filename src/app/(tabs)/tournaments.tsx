import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { useLinkingStyles } from '@/components/clutch/linking-styles';
import { TeamButton, TeamPage } from '@/components/clutch/team-ui';
import { TournamentSummary } from '@/components/clutch/tournament-summary';
import { useTournamentQuery } from '@/hooks/use-tournament-query';
import { readTournaments, tournamentStatus } from '@/lib/tournaments';

export default function TournamentsScreen() {
  const styles = useLinkingStyles();
  const query = useTournamentQuery(readTournaments);
  const [search, setSearch] = useState('');
  const keyword = search.trim().toLowerCase();
  const tournaments = query.data?.filter(({ name, organizer }) =>
    name.toLowerCase().includes(keyword) || organizer.toLowerCase().includes(keyword));

  return (
    <TeamPage title="TOURNAMENTS" search={search} setSearch={setSearch}
      loading={query.loading} error={query.error} refresh={query.refresh}
      searchPlaceholder="Search tournaments">
      <Text style={styles.label}>Mobile Legends: Bang Bang</Text>
      <TeamButton onPress={() => router.push('/tournament-form')}>CREATE TOURNAMENT</TeamButton>

      {!query.data && query.loading && <Text style={styles.description}>Loading tournaments…</Text>}
      {!!query.error && <TeamButton onPress={() => void query.refresh()}>Try Again</TeamButton>}
      {tournaments?.length === 0 && !query.loading && !query.error &&
        <Text style={styles.description}>{keyword ? 'No tournaments match your search.' : 'No MLBB tournaments yet.'}</Text>}

      {tournaments?.map((tournament) => (
        <View key={tournament.id} style={styles.card}>
          <TournamentSummary tournament={tournament} />
          <TeamButton onPress={() => router.push({ pathname: '/tournament-details', params: { id: tournament.id } })}>
            {tournamentStatus(tournament) === 'Registration open' ? 'Details & Registration' : 'View Tournament'}
          </TeamButton>
          {tournament.is_organizer && (
            <Text style={styles.description}>
              Your tournament
              {tournament.pending_count > 0
                ? ` · ${tournament.pending_count} pending join ${tournament.pending_count === 1 ? 'request' : 'requests'}`
                : ''}
            </Text>
          )}
        </View>
      ))}

      {!keyword && (
        <View style={[styles.card, { borderStyle: 'dashed' }]}>
          <Text style={styles.secondary}>DEMO / SAMPLE</Text>
          <Text style={styles.title}>MLBB Community Cup</Text>
          <Text style={styles.description}>Example of an eight-team Mobile Legends bracket. Registration is unavailable for this sample.</Text>
        </View>
      )}
    </TeamPage>
  );
}
