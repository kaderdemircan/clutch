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

import { linkingStyles } from '@/components/clutch/linking-styles';
import { ClutchHeader } from '@/components/clutch/header';
import { GAME_DETAILS } from '@/constants/game-details';
import { useGameSelection } from '@/context/game-selection';
import { useLiveTeams } from '@/hooks/use-live-teams';
import { browseMlbbTeams } from '@/lib/mlbb-teams';
import { ClutchTheme } from '@/constants/theme';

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
}

const changes = [
  { table: 'teams', filter: 'game=eq.mlbb' },
  { table: 'team_members' },
] as const;

const GAME_TEAMS: Record<keyof typeof GAME_DETAILS, TeamItem[]> = {
  mlbb: [],
  lol: [
    { id: 'lol-rift', name: 'RIFT SENTINELS', game: 'LoL', members: '4/5', essentialRole: 'Jungle', rating: 5,
      description: 'Campus team practicing map control and objective setups.', tag: 'Competitive' },
    { id: 'lol-bot', name: 'BARON BRIGADE', game: 'LoL', members: '3/5', essentialRole: 'Bot / ADC, Support', rating: 4,
      description: 'Looking for a bot-lane duo for weekly scrims.', tag: 'New Squad' },
  ],
  valorant: [
    { id: 'val-guard', name: 'SPIKE GUARD', game: 'Valorant', members: '4/5', essentialRole: 'Controller', rating: 5,
      description: 'Team practicing site executes and coordinated retakes.', tag: 'Competitive' },
    { id: 'val-retake', name: 'RETAKE CREW', game: 'Valorant', members: '3/5', essentialRole: 'Initiator, Sentinel', rating: 4,
      description: 'Looking for players who can gather intel and hold sites.', tag: 'New Squad' },
  ],
};

export default function TeamsScreen() {
  const { activeGame } = useGameSelection();
  const game = GAME_DETAILS[activeGame];
  const real = activeGame === 'mlbb';
  const liveTeams = useLiveTeams('discovery', browseMlbbTeams, changes, real);
  const [search, setSearch] = useState('');
  const [openOnly, setOpenOnly] = useState(false);
  const [activeFilter, setActiveFilter] = useState<string>('game');
  const [selectedRole, setSelectedRole] = useState<{ game: string; role: string }>();
  const role = selectedRole?.game === activeGame ? selectedRole.role : '';
  const filters = [
    { id: 'game', label: `Game: ${game.short}` },
    real ? { id: 'recruiting', label: openOnly ? 'Recruiting only' : 'All teams' } : { id: 'rank', label: `Rank: ${game.rank}` },
    { id: 'role', label: `Role: ${role || 'All'}` },
    ...(real ? [] : [{ id: 'age', label: 'Age: 18+' }]),
  ];

  const query = search.trim().toLowerCase();
  const realTeams: TeamItem[] = (liveTeams.data ?? [])
    .filter((team) => !openOnly || (team.is_recruiting && (team.team_members[0]?.count ?? 0) < team.max_members))
    .map((team) => ({
      id: team.id, name: team.name, game: 'MLBB',
      members: `${team.team_members[0]?.count ?? 0}/${team.max_members}`,
      essentialRole: team.required_roles.join(', ') || 'Any role', rating: 0,
      description: team.description ?? '', tag: team.is_recruiting ? 'Recruiting' : 'Recruitment closed',
      minimumRank: team.minimum_rank,
    }));
  const filteredTeams = (real ? realTeams : GAME_TEAMS[activeGame]).filter((team) =>
    (!role || team.essentialRole === 'Any role' || team.essentialRole.toLowerCase().includes(role.toLowerCase())) &&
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

      {/* Filter Row */}
      <View style={styles.filterSection}>
        <Text style={styles.filterTitle}>Filters</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterScroll}>
          {filters.map((filter) => {
            const isSelected = activeFilter === filter.id;
            return (
              <TouchableOpacity
                key={filter.id}
                style={[styles.filterChip, isSelected && styles.filterChipActive]}
                onPress={() => { setActiveFilter(filter.id); if (filter.id === 'recruiting') setOpenOnly((previous) => !previous); }}
                activeOpacity={0.7}>
                <Text
                  style={[styles.filterChipText, isSelected && styles.filterChipTextActive]}>
                  {filter.label}
                </Text>
                <Ionicons
                  name="chevron-down"
                  size={12}
                  color={
                    isSelected ? ClutchTheme.colors.white : ClutchTheme.colors.primaryDark
                  }
                />
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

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

        {real && liveTeams.userId && (
          <TouchableOpacity style={styles.joinButton} onPress={() => router.push('/create-team')}>
            <Text style={styles.joinButtonText}>Create Team</Text>
          </TouchableOpacity>
        )}
        {real && !liveTeams.userId && <Text>Sign in to CLUTCH to find MLBB teams.</Text>}
        {real && !!liveTeams.error && <Text accessibilityRole="alert" style={linkingStyles.error}>{liveTeams.error}</Text>}
        {activeFilter === 'role' && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={linkingStyles.choiceRow}>
            {['', ...game.roles].map((item) => (
              <TouchableOpacity key={item || 'all'} accessibilityRole="button" accessibilityState={{ selected: role === item }}
                style={[linkingStyles.choice, role === item && linkingStyles.choiceActive]}
                onPress={() => setSelectedRole({ game: activeGame, role: item })}>
                <Text style={linkingStyles.secondary}>{item || 'All roles'}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}
        {filteredTeams.length === 0 && (!real || (liveTeams.userId && !liveTeams.loading && !liveTeams.error)) &&
          <Text>{real ? 'No MLBB teams match your filters.' : 'No demo teams match your filters.'}</Text>}
        {filteredTeams.map((team) => (
          <View key={team.id} style={styles.teamCard}>
            <View style={styles.cardHeader}>
              <View style={styles.teamAvatar}>
                <Ionicons name="shield" size={24} color={ClutchTheme.colors.primaryDark} />
              </View>
              <View style={styles.teamTitleBox}>
                <Text style={styles.teamName}>{team.name}</Text>
                <View style={styles.ratingRow}>
                  {Array.from({ length: team.rating }).map((_, i) => (
                    <Ionicons key={i} name="star" size={14} color={ClutchTheme.colors.gold} />
                  ))}
                  <Text style={styles.tagText}>• {team.tag}</Text>
                </View>
              </View>
              <View style={styles.membersBadge}>
                <Ionicons name="people" size={12} color={ClutchTheme.colors.primaryDark} />
                <Text style={styles.membersText}>{team.members}</Text>
              </View>
            </View>

            <View style={styles.infoBox}>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Game:</Text>
                <Text style={styles.infoValue}>{team.game}</Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Essential Role:</Text>
                <View style={styles.roleBadge}>
                  <Text style={styles.roleBadgeText}>{team.essentialRole}</Text>
                </View>
              </View>
              {real && <Text style={styles.infoValue}>Minimum rank: {team.minimumRank || 'Any'}</Text>}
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
                <Ionicons name="arrow-forward" size={15} color={ClutchTheme.colors.white} />
              </TouchableOpacity>
            </View>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: ClutchTheme.colors.background,
  },
  filterSection: {
    backgroundColor: ClutchTheme.colors.card,
    paddingTop: 8,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: ClutchTheme.colors.cardBorderLight,
  },
  filterTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: ClutchTheme.colors.primaryDark,
    letterSpacing: 1,
    marginHorizontal: 16,
    marginBottom: 8,
  },
  filterScroll: {
    paddingHorizontal: 16,
    gap: 8,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: ClutchTheme.colors.white,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: ClutchTheme.radius.pill,
    borderWidth: 1.5,
    borderColor: ClutchTheme.colors.cardBorder,
    gap: 6,
    ...ClutchTheme.shadows.subtle,
  },
  filterChipActive: {
    backgroundColor: ClutchTheme.colors.primaryDark,
    borderColor: ClutchTheme.colors.primaryDark,
  },
  filterChipText: {
    fontSize: 13,
    fontWeight: '700',
    color: ClutchTheme.colors.text,
  },
  filterChipTextActive: {
    color: ClutchTheme.colors.white,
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
    color: ClutchTheme.colors.text,
  },
  myTeamLink: {
    fontSize: 14,
    fontWeight: '800',
    color: ClutchTheme.colors.primaryDark,
  },
  teamCard: {
    backgroundColor: ClutchTheme.colors.white,
    borderRadius: ClutchTheme.radius.xl,
    padding: 18,
    borderWidth: 1.5,
    borderColor: ClutchTheme.colors.cardBorder,
    marginBottom: 16,
    ...ClutchTheme.shadows.retro,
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
    backgroundColor: ClutchTheme.colors.primaryLight,
    borderWidth: 1.5,
    borderColor: ClutchTheme.colors.cardBorder,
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
    color: ClutchTheme.colors.text,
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
    color: ClutchTheme.colors.textMuted,
    fontWeight: '600',
    marginLeft: 4,
  },
  membersBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: ClutchTheme.colors.primaryLight,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: ClutchTheme.radius.pill,
    gap: 4,
  },
  membersText: {
    fontSize: 12,
    fontWeight: '800',
    color: ClutchTheme.colors.primaryDark,
  },
  infoBox: {
    backgroundColor: ClutchTheme.colors.backgroundAlt,
    borderRadius: ClutchTheme.radius.md,
    padding: 10,
    gap: 6,
    marginBottom: 10,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  infoLabel: {
    fontSize: 13,
    color: ClutchTheme.colors.textSecondary,
    fontWeight: '600',
  },
  infoValue: {
    fontSize: 13,
    fontWeight: '800',
    color: ClutchTheme.colors.text,
  },
  roleBadge: {
    backgroundColor: ClutchTheme.colors.primaryLight,
    borderWidth: 1,
    borderColor: ClutchTheme.colors.cardBorder,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  roleBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: ClutchTheme.colors.primaryDark,
  },
  descriptionText: {
    fontSize: 13,
    color: ClutchTheme.colors.textSecondary,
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
    backgroundColor: ClutchTheme.colors.primaryDark,
    borderRadius: ClutchTheme.radius.pill,
    paddingVertical: 10,
    paddingHorizontal: 18,
    gap: 6,
    ...ClutchTheme.shadows.subtle,
  },
  joinButtonText: {
    color: ClutchTheme.colors.white,
    fontSize: 13,
    fontWeight: '800',
  },
});
