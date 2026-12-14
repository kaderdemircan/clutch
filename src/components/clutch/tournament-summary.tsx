import { Text, View } from 'react-native';

import { useLinkingStyles } from '@/components/clutch/linking-styles';
import { tournamentDate, tournamentStatus } from '@/lib/tournaments';
import type { MlbbTournament } from '@/types/database';

export function TournamentSummary({ tournament }: { tournament: MlbbTournament }) {
  const styles = useLinkingStyles();
  return (
    <View style={{ gap: 8 }}>
      <Text style={styles.title}>{tournament.name}</Text>
      <Text style={styles.label}>{tournamentStatus(tournament)}</Text>
      <Text style={styles.description}>Organized by {tournament.organizer}</Text>
      {!!tournament.description && <Text style={styles.description}>{tournament.description}</Text>}
      <Text style={styles.description}>Prize pool: {tournament.prize_pool || 'None listed'}</Text>
      <Text style={styles.description}>Registration deadline: {tournamentDate(tournament.registration_deadline)}</Text>
      <Text style={styles.description}>Starts: {tournamentDate(tournament.start_date)}</Text>
      {!!tournament.end_date && <Text style={styles.description}>Ends: {tournamentDate(tournament.end_date)}</Text>}
      <Text style={styles.label}>{tournament.registered_count} / {tournament.max_teams} teams registered</Text>
    </View>
  );
}
