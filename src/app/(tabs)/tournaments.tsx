import type { AppTheme } from '@/constants/theme';
import { useClutchTheme, useThemeStyles } from '@/context/theme-context';
import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import { ClutchHeader } from '@/components/clutch/header';
import { allOptions, filter, FilterBar, gameFilterOptions } from '@/components/clutch/filter-bar';
import { GAME_DETAILS } from '@/constants/game-details';
import { useGameSelection } from '@/context/game-selection';

interface TournamentItem {
  id: string;
  title: string;
  game: string;
  minimumRank: string;
  region: string;
  owner: string;
  fee: string;
  prize: string;
  rating: number;
  slots: string;
  startDate: string;
}

const MLBB_TOURNAMENTS: TournamentItem[] = [
  {
    id: '1',
    title: 'MLBB Championship S5',
    game: 'Mobile Legends',
    minimumRank: 'Mythic',
    region: 'Global',
    owner: 'Clutch Esports',
    fee: 'Free',
    prize: '$1,500 + Trophy',
    rating: 5,
    slots: '14/16 Teams',
    startDate: 'This Weekend • 19:00',
  },
  {
    id: '2',
    title: 'Community Brawl Clash',
    game: 'Mobile Legends',
    minimumRank: 'Any',
    region: 'Türkiye',
    owner: 'ProArena Global',
    fee: 'Free',
    prize: '5,000 Diamonds',
    rating: 5,
    slots: '28/32 Teams',
    startDate: 'Tomorrow • 20:30',
  },
  {
    id: '3',
    title: 'Mythic All-Stars Invitational',
    game: 'Mobile Legends',
    minimumRank: 'Mythic',
    region: 'Türkiye',
    owner: 'Apex League',
    fee: 'Free',
    prize: '$3,000 Cash Pool',
    rating: 5,
    slots: '8/8 (Waitlist)',
    startDate: 'Next Friday',
  },
];

const GAME_TOURNAMENTS = {
  mlbb: MLBB_TOURNAMENTS,
  lol: [
    { id: 'lol-cup', title: 'Summoner’s Rift Campus Cup', game: 'League of Legends', owner: 'CLUTCH Demo',
      minimumRank: 'Any', region: 'EU West',
      fee: 'Free', prize: 'Demo Trophy', rating: 5, slots: '5v5 · 8 Teams', startDate: 'Saturday · 19:00' },
    { id: 'lol-clash', title: 'Rift 5v5 Invitational', game: 'League of Legends', owner: 'CLUTCH Demo',
      minimumRank: 'Diamond', region: 'Türkiye',
      fee: 'Free', prize: 'Demo Medal', rating: 4, slots: '5v5 · 16 Teams', startDate: 'Sunday · 18:00' },
  ],
  valorant: [
    { id: 'val-cup', title: 'Spike Rush Campus Cup', game: 'Valorant', owner: 'CLUTCH Demo',
      minimumRank: 'Any', region: 'Europe',
      fee: 'Free', prize: 'Demo Trophy', rating: 5, slots: '5v5 · 8 Teams', startDate: 'Saturday · 20:00' },
    { id: 'val-premier', title: 'Tactical 5v5 Invitational', game: 'Valorant', owner: 'CLUTCH Demo',
      minimumRank: 'Ascendant', region: 'Türkiye',
      fee: 'Free', prize: 'Demo Medal', rating: 4, slots: '5v5 · 16 Teams', startDate: 'Sunday · 20:30' },
  ],
} satisfies Record<keyof typeof GAME_DETAILS, TournamentItem[]>;

export default function TournamentsScreen() {
  const { theme } = useClutchTheme();
  const styles = useThemeStyles(createStyles);
  const { activeGame: preferredGame } = useGameSelection();
  const [selectedGame, setSelectedGame] = useState<keyof typeof GAME_DETAILS>();
  const activeGame = selectedGame ?? preferredGame;
  const game = GAME_DETAILS[activeGame];
  const [search, setSearch] = useState('');
  const [rank, setRank] = useState('');
  const [fee, setFee] = useState('');
  const [region, setRegion] = useState('');
  const tournaments = GAME_TOURNAMENTS[activeGame];
  const rankOptions = allOptions(tournaments.map((item) => item.minimumRank));
  const regionOptions = allOptions(tournaments.map((item) => item.region));
  const selectedRank = rankOptions.some((option) => option.value === rank) ? rank : '';
  const selectedRegion = regionOptions.some((option) => option.value === region) ? region : '';
  const filters = [
    filter('Game', activeGame, gameFilterOptions, setSelectedGame),
    filter('Rank', selectedRank, rankOptions, setRank),
    filter('Entry', fee, allOptions(['Free', 'Paid']), setFee),
    filter('Region', selectedRegion, regionOptions, setRegion),
  ];

  const query = search.trim().toLowerCase();
  const filteredTournaments = tournaments.filter((item) =>
    (!selectedRank || item.minimumRank === selectedRank) &&
    (!fee || (item.fee.startsWith('Free') ? 'Free' : 'Paid') === fee) &&
    (!selectedRegion || item.region === selectedRegion) &&
    item.title.toLowerCase().includes(query),
  );

  const handleJoinTournament = (t: TournamentItem) => {
    Alert.alert(
      'Register Team',
      `Would you like to register your team for "${t.title}"?\n\nEntry Fee: ${t.fee}\nPrize: ${t.prize}`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Register',
          onPress: () =>
            Alert.alert(
              'Demo Registration',
              `Demo registration for ${t.title} confirmed.`
            ),
        },
      ]
    );
  };

  return (
    <View style={styles.container}>
      <ClutchHeader
        title="TOURNAMENTS"
        showSearch={true}
        searchPlaceholder="Search tournaments..."
        searchValue={search}
        onSearchChange={setSearch}
      />

      <FilterBar filters={filters} />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>
        <Text style={styles.recommendedTitle}>
          {game.short} Demo Tournaments ({filteredTournaments.length})
        </Text>
        {!filteredTournaments.length && <Text>No tournaments match your filters.</Text>}

        {filteredTournaments.map((item) => (
          <View key={item.id} style={styles.tourneyCard}>
            <View style={styles.cardHeader}>
              <View style={styles.trophyAvatar}>
                <Ionicons name="trophy" size={24} color={theme.colors.gold} />
              </View>
              <View style={styles.titleBox}>
                <Text style={styles.tourneyTitle}>{item.title}</Text>
                <View style={styles.ratingRow}>
                  {Array.from({ length: item.rating }).map((_, i) => (
                    <Ionicons key={i} name="star" size={13} color={theme.colors.gold} />
                  ))}
                  <Text style={styles.ownerText}>• Organized by {item.owner}</Text>
                </View>
              </View>
            </View>

            <View style={styles.detailsGrid}>
              <View style={styles.detailItem}>
                <Text style={styles.detailLabel}>Game</Text>
                <Text style={styles.detailValue}>{item.game}</Text>
              </View>
              <View style={styles.detailItem}>
                <Text style={styles.detailLabel}>Entry Fee</Text>
                <Text style={[styles.detailValue, { color: theme.colors.success }]}>
                  {item.fee}
                </Text>
              </View>
              <View style={styles.detailItem}>
                <Text style={styles.detailLabel}>Prize Pool</Text>
                <Text style={[styles.detailValue, { color: theme.colors.primaryDark }]}>
                  {item.prize}
                </Text>
              </View>
              <View style={styles.detailItem}>
                <Text style={styles.detailLabel}>Slots Filled</Text>
                <Text style={styles.detailValue}>{item.slots}</Text>
              </View>
              <View style={styles.detailItem}>
                <Text style={styles.detailLabel}>Minimum Rank</Text>
                <Text style={styles.detailValue}>{item.minimumRank}</Text>
              </View>
              <View style={styles.detailItem}>
                <Text style={styles.detailLabel}>Region</Text>
                <Text style={styles.detailValue}>{item.region}</Text>
              </View>
            </View>

            <View style={styles.cardFooter}>
              <View style={styles.dateBox}>
                <Ionicons name="calendar-outline" size={14} color={theme.colors.textMuted} />
                <Text style={styles.dateText}>{item.startDate}</Text>
              </View>
              <TouchableOpacity
                style={styles.joinButton}
                onPress={() => handleJoinTournament(item)}
                activeOpacity={0.8}>
                <Text style={styles.joinButtonText}>Join →</Text>
              </TouchableOpacity>
            </View>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const createStyles = (theme: AppTheme) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
  },
  recommendedTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: theme.colors.text,
    marginBottom: 14,
  },
  tourneyCard: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.xl,
    padding: 18,
    borderWidth: 1.5,
    borderColor: theme.colors.cardBorder,
    marginBottom: 16,
    ...theme.shadows.retro,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  trophyAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: theme.colors.primaryLight,
    borderWidth: 1.5,
    borderColor: theme.colors.cardBorder,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  titleBox: {
    flex: 1,
  },
  tourneyTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: theme.colors.text,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    marginTop: 3,
  },
  ownerText: {
    fontSize: 11,
    color: theme.colors.textMuted,
    fontWeight: '600',
    marginLeft: 4,
  },
  detailsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    backgroundColor: theme.colors.backgroundAlt,
    borderRadius: theme.radius.md,
    padding: 12,
    gap: 12,
    marginBottom: 14,
  },
  detailItem: {
    width: '46%',
  },
  detailLabel: {
    fontSize: 11,
    color: theme.colors.textSecondary,
    fontWeight: '600',
    marginBottom: 2,
  },
  detailValue: {
    fontSize: 13,
    fontWeight: '800',
    color: theme.colors.text,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dateBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dateText: {
    fontSize: 12,
    color: theme.colors.textSecondary,
    fontWeight: '600',
  },
  joinButton: {
    backgroundColor: theme.colors.button,
    borderRadius: theme.radius.pill,
    paddingVertical: 10,
    paddingHorizontal: 22,
    ...theme.shadows.subtle,
  },
  joinButtonText: {
    color: theme.colors.onAccent,
    fontSize: 13,
    fontWeight: '800',
  },
});
