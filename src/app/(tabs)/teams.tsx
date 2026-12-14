import type { AppTheme } from '@/constants/theme';
import { useClutchTheme, useThemeStyles } from '@/context/theme-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import {
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import { useLinkingStyles } from '@/components/clutch/linking-styles';
import { ClutchHeader } from '@/components/clutch/header';
import { allOptions, filter, FilterBar, gameFilterOptions } from '@/components/clutch/filter-bar';
import { GAME_DETAILS } from '@/constants/game-details';
import { useGameSelection } from '@/context/game-selection';
import { useLiveTeams } from '@/hooks/use-live-teams';
import { browseMlbbTeams } from '@/lib/mlbb-teams';

interface TeamItem {
  id: string;
  name: string;
  game: string;
  members: string;
  essentialRole: string;
  rating: number;
  description: string;
  tag: string;
  minimumRank?: string | null;
  minimumAge?: number;
}

const changes = [
  { table: 'teams', filter: 'game=eq.mlbb' },
  { table: 'team_members' },
] as const;

const GAME_TEAMS: Record<keyof typeof GAME_DETAILS, TeamItem[]> = {
  mlbb: [],
  lol: [
    { id: 'lol-rift', name: 'RIFT SENTINELS', game: 'LoL', members: '4/5', essentialRole: 'Jungle', rating: 5, minimumRank: 'Diamond', minimumAge: 18,
      description: 'Campus team practicing map control and objective setups.', tag: 'Competitive' },
    { id: 'lol-bot', name: 'BARON BRIGADE', game: 'LoL', members: '3/5', essentialRole: 'Bot / ADC, Support', rating: 4, minimumRank: 'Gold',
      description: 'Looking for a bot-lane duo for weekly scrims.', tag: 'New Squad' },
  ],
  valorant: [
    { id: 'val-guard', name: 'SPIKE GUARD', game: 'Valorant', members: '4/5', essentialRole: 'Controller', rating: 5, minimumRank: 'Ascendant', minimumAge: 18,
      description: 'Team practicing site executes and coordinated retakes.', tag: 'Competitive' },
    { id: 'val-retake', name: 'RETAKE CREW', game: 'Valorant', members: '3/5', essentialRole: 'Initiator, Sentinel', rating: 4, minimumRank: 'Platinum',
      description: 'Looking for players who can gather intel and hold sites.', tag: 'New Squad' },
  ],
};

export default function TeamsScreen() {
  const { theme } = useClutchTheme();
  const styles = useThemeStyles(createStyles);
  const linkingStyles = useLinkingStyles();
  const { activeGame: preferredGame } = useGameSelection();
  const [selectedGame, setSelectedGame] = useState<keyof typeof GAME_DETAILS>();
  const activeGame = selectedGame ?? preferredGame;
  const game = GAME_DETAILS[activeGame];
  const real = activeGame === 'mlbb';
  const liveTeams = useLiveTeams('discovery', browseMlbbTeams, changes, real);
  const [search, setSearch] = useState('');
  const [recruitment, setRecruitment] = useState('');
  const [selectedRole, setSelectedRole] = useState('');
  const [rank, setRank] = useState('');
  const [age, setAge] = useState('');
  const role = game.roles.includes(selectedRole) ? selectedRole : '';
  const rankOptions = allOptions(GAME_TEAMS[activeGame].flatMap((team) => team.minimumRank ? [team.minimumRank] : []));
  const selectedRank = rankOptions.some((option) => option.value === rank) ? rank : '';
  const filters = [
    filter('Game', activeGame, gameFilterOptions, setSelectedGame),
    real
      ? filter('Recruitment', recruitment, allOptions(['Recruiting only']), setRecruitment)
      : filter('Rank', selectedRank, rankOptions, setRank),
    filter('Role', role, allOptions(game.roles), setSelectedRole),
    ...(real ? [] : [filter('Age', age, allOptions(['18+', 'No minimum']), setAge)]),
  ];

  const query = search.trim().toLowerCase();
  const realTeams: TeamItem[] = (liveTeams.data ?? [])
    .filter((team) => !recruitment || (team.is_recruiting && (team.team_members[0]?.count ?? 0) < team.max_members))
    .map((team) => ({
      id: team.id, name: team.name, game: 'MLBB',
      members: `${team.team_members[0]?.count ?? 0}/${team.max_members}`,
      essentialRole: team.required_roles.join(', ') || 'Any role', rating: 0,
      description: team.description ?? '', tag: team.is_recruiting ? 'Recruiting' : 'Recruitment closed',
      minimumRank: team.minimum_rank,
    }));
  const filteredTeams = (real ? realTeams : GAME_TEAMS[activeGame]).filter((team) =>
    (!role || team.essentialRole === 'Any role' || team.essentialRole.split(', ').includes(role)) &&
    (real || ((!selectedRank || team.minimumRank === selectedRank) &&
      (!age || (team.minimumAge ? `${team.minimumAge}+` : 'No minimum') === age))) &&
    [team.name, team.essentialRole, team.description].some((value) => value.toLowerCase().includes(query)),
  );

  const handleJoinTeam = (team: TeamItem) => {
    if (real) {
      router.push({ pathname: '/team-details', params: { teamId: team.id } });
      return;
    }
    Alert.alert(
      'Apply to Team',
      `Would you like to send an application to join "${team.name}" as ${team.essentialRole}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Apply',
          onPress: () =>
            Alert.alert('Application Sent!', `Your application has been delivered to ${team.name}.`),
        },
      ]
    );
  };

  return (
    <View style={styles.container}>
      <ClutchHeader
        title="FIND A TEAM"
        showSearch={true}
        searchPlaceholder="Search team name or role..."
        searchValue={search}
        onSearchChange={setSearch}
      />

      <FilterBar filters={filters} />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={real ? <RefreshControl refreshing={liveTeams.loading} onRefresh={() => void liveTeams.refresh()} /> : undefined}>
        <View style={styles.listHeader}>
          <Text style={styles.recommendedTitle}>{game.short} {real ? 'Teams' : 'Demo Teams'} ({filteredTeams.length})</Text>
          <TouchableOpacity onPress={() => router.push('/my-team')}>
            <Text style={styles.myTeamLink}>My Team →</Text>
          </TouchableOpacity>
        </View>

        {real && !liveTeams.userId && <Text>Sign in to CLUTCH to find MLBB teams.</Text>}
        {real && !!liveTeams.error && <Text accessibilityRole="alert" style={linkingStyles.error}>{liveTeams.error}</Text>}
        {filteredTeams.length === 0 && (!real || (liveTeams.userId && !liveTeams.loading && !liveTeams.error)) &&
          <Text>{real ? 'No MLBB teams match your filters.' : 'No demo teams match your filters.'}</Text>}
        {filteredTeams.map((team) => (
          <View key={team.id} style={styles.teamCard}>
            <View style={styles.cardHeader}>
              <View style={styles.teamAvatar}>
                <Ionicons name="shield" size={24} color={theme.colors.primaryDark} />
              </View>
              <View style={styles.teamTitleBox}>
                <Text style={styles.teamName}>{team.name}</Text>
                <View style={styles.ratingRow}>
                  {Array.from({ length: team.rating }).map((_, i) => (
                    <Ionicons key={i} name="star" size={14} color={theme.colors.gold} />
                  ))}
                  <Text style={styles.tagText}>• {team.tag}</Text>
                </View>
              </View>
              <View style={styles.membersBadge}>
                <Ionicons name="people" size={12} color={theme.colors.primaryDark} />
                <Text style={styles.membersText}>{team.members}</Text>
              </View>
            </View>

            <View style={styles.infoBox}>
              <Text style={styles.infoLabel}>
                Game: <Text style={styles.infoValue}>{team.game}</Text>
              </Text>
              {(real || team.minimumRank) && (
                <Text style={styles.infoLabel}>
                  Minimum rank: <Text style={styles.infoValue}>{team.minimumRank || 'Any'}</Text>
                </Text>
              )}
              {!real && (
                <Text style={styles.infoLabel}>
                  Age: <Text style={styles.infoValue}>{team.minimumAge ? `${team.minimumAge}+` : 'No minimum'}</Text>
                </Text>
              )}
              <View style={styles.roleSection}>
                <Text style={styles.infoLabel}>Essential Roles:</Text>
                <View style={styles.roleBadge}>
                  <Text style={styles.roleBadgeText}>{team.essentialRole}</Text>
                </View>
              </View>
            </View>

            <Text style={styles.descriptionText} numberOfLines={2}>
              {team.description}
            </Text>

            <View style={styles.cardFooter}>
              <TouchableOpacity
                style={styles.joinButton}
                onPress={() => handleJoinTeam(team)}
                activeOpacity={0.8}>
                <Text style={styles.joinButtonText}>{real ? 'View Team' : 'Apply to Team'}</Text>
                <Ionicons name="arrow-forward" size={15} color={theme.colors.onAccent} />
              </TouchableOpacity>
            </View>
          </View>
        ))}
        {real && liveTeams.userId && (
          <TouchableOpacity
            style={[styles.joinButton, styles.createTeamButton]}
            onPress={() => router.push('/create-team')}>
            <Text style={styles.joinButtonText}>Create Team</Text>
          </TouchableOpacity>
        )}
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
  listHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  recommendedTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: theme.colors.text,
  },
  myTeamLink: {
    fontSize: 14,
    fontWeight: '800',
    color: theme.colors.primaryDark,
  },
  teamCard: {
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
    marginBottom: 12,
  },
  teamAvatar: {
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
  teamTitleBox: {
    flex: 1,
  },
  teamName: {
    fontSize: 17,
    fontWeight: '800',
    color: theme.colors.text,
    letterSpacing: 0.5,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    marginTop: 2,
  },
  tagText: {
    fontSize: 11,
    color: theme.colors.textMuted,
    fontWeight: '600',
    marginLeft: 4,
  },
  membersBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.primaryLight,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: theme.radius.pill,
    gap: 4,
  },
  membersText: {
    fontSize: 12,
    fontWeight: '800',
    color: theme.colors.primaryDark,
  },
  infoBox: {
    backgroundColor: theme.colors.backgroundAlt,
    borderRadius: theme.radius.md,
    padding: 10,
    gap: 6,
    marginBottom: 10,
  },
  infoLabel: {
    fontSize: 13,
    color: theme.colors.textSecondary,
    fontWeight: '600',
  },
  infoValue: {
    fontSize: 13,
    fontWeight: '800',
    color: theme.colors.text,
  },
  roleSection: {
    gap: 4,
  },
  roleBadge: {
    alignSelf: 'flex-start',
    maxWidth: '100%',
    backgroundColor: theme.colors.primaryLight,
    borderWidth: 1,
    borderColor: theme.colors.cardBorder,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  roleBadgeText: {
    fontSize: 11,
    lineHeight: 16,
    fontWeight: '800',
    color: theme.colors.primaryDark,
  },
  descriptionText: {
    fontSize: 13,
    color: theme.colors.textSecondary,
    lineHeight: 18,
    marginBottom: 14,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  joinButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.button,
    borderRadius: theme.radius.pill,
    paddingVertical: 10,
    paddingHorizontal: 18,
    gap: 6,
    ...theme.shadows.subtle,
  },
  joinButtonText: {
    color: theme.colors.onAccent,
    fontSize: 13,
    fontWeight: '800',
  },
  createTeamButton: {
    justifyContent: 'center',
    marginTop: 8,
  },
});
