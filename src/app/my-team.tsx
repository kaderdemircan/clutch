import type { AppTheme } from '@/constants/theme';
import { useClutchTheme, useThemeStyles } from '@/context/theme-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import { MyMlbbTeams } from '@/components/clutch/my-mlbb-teams';
import { ClutchHeader } from '@/components/clutch/header';
import { GAME_DETAILS } from '@/constants/game-details';
import { useGameSelection } from '@/context/game-selection';

interface MemberItem {
  id: string;
  name: string;
  role: string;
  rank: string;
  isCaptain?: boolean;
  isCoach?: boolean;
}

const MLBB_ROSTER: MemberItem[] = [
  { id: '1', name: 'You (Kader)', role: 'EXP Lane', rank: 'Mythic Immortal', isCaptain: true },
  { id: '2', name: 'ShadowBlade', role: 'Jungler', rank: 'Mythic Glory' },
  { id: '3', name: 'Astraea', role: 'Mid Lane', rank: 'Mythic Glory' },
  { id: '4', name: 'Solaris', role: 'Gold Lane', rank: 'Mythic Immortal' },
  { id: '5', name: 'TitanGuard', role: 'Roamer', rank: 'Mythic' },
  { id: '6', name: 'Coach Sarah', role: 'Head Coach', rank: 'Master Analyst', isCoach: true },
];

export default function MyTeamScreen() {
  const { activeGame } = useGameSelection();
  return activeGame === 'mlbb' ? <MyMlbbTeams /> : <DemoTeam />;
}

function DemoTeam() {
  const { theme } = useClutchTheme();
  const styles = useThemeStyles(createStyles);
  const { activeGame, profiles } = useGameSelection();
  const game = GAME_DETAILS[activeGame];
  const role = profiles.find((profile) => profile.game === activeGame)?.role;
  const roster = (activeGame === 'mlbb' ? MLBB_ROSTER : Array.from({ length: 5 }, (_, index) => ({
    id: String(index + 1),
    name: index === 0 ? 'You' : `Demo teammate ${index}`,
    role: activeGame === 'valorant' && index === 4 ? 'Flex' : game.roles[index],
    rank: game.rank,
    isCaptain: index === 0,
    isCoach: false,
  }))).map((member, index) => index === 0 && role ? { ...member, role } : member);

  const handleLeaveTeam = () => {
    Alert.alert(
      'Leave Team',
      `Leave the ${game.team} demo roster?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Leave Team',
          style: 'destructive',
          onPress: () => {
            Alert.alert('Left Team', 'You have left the team.');
            router.back();
          },
        },
      ]
    );
  };

  return (
    <View style={styles.container}>
      <ClutchHeader
        title="MY TEAM"
        showBack={true}
        showSearch={false}
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>
        {/* Team Banner */}
        <View style={styles.teamBanner}>
          <View style={styles.teamLogoCircle}>
            <Ionicons name="shield" size={36} color={theme.colors.primaryDark} />
          </View>
          <Text style={styles.teamBannerTitle}>{game.team}</Text>
          <Text style={styles.teamBannerSubtitle}>{game.short} · Demo Squad · {game.region}</Text>
          <View style={styles.teamStatsRow}>
            <View style={styles.teamBadge}>
              <Text style={styles.teamBadgeText}>{roster.length}/{roster.length} Roster Full</Text>
            </View>
            <View style={[styles.teamBadge, { backgroundColor: theme.colors.successSurface }]}>
              <Text style={[styles.teamBadgeText, { color: theme.colors.success }]}>
                Rank #4 Regional
              </Text>
            </View>
          </View>
        </View>

        {/* Roster Title */}
        <Text style={styles.rosterSectionTitle}>TEAM ROSTER ({roster.length})</Text>

        {/* Member Cards */}
        <View style={styles.rosterContainer}>
          {roster.map((member) => (
            <View key={member.id} style={styles.memberCard}>
              <View style={[styles.memberAvatar, member.isCoach && styles.coachAvatar]}>
                <Ionicons
                  name={member.isCoach ? 'school' : 'person'}
                  size={20}
                  color={
                    member.isCoach ? theme.colors.gold : theme.colors.primaryDark
                  }
                />
              </View>

              <View style={styles.memberInfo}>
                <View style={styles.memberNameRow}>
                  <Text style={styles.memberName}>{member.name}</Text>
                  {member.isCaptain && (
                    <View style={styles.captainBadge}>
                      <Text style={styles.captainBadgeText}>CAPTAIN</Text>
                    </View>
                  )}
                  {member.isCoach && (
                    <View style={styles.coachBadge}>
                      <Text style={styles.coachBadgeText}>COACH</Text>
                    </View>
                  )}
                </View>
                <Text style={styles.memberRole}>
                  Role: <Text style={styles.memberRoleBold}>{member.role}</Text> • {member.rank}
                </Text>
              </View>

              <View style={styles.onlineDot} />
            </View>
          ))}
        </View>

        {/* Action Button: Leave Team */}
        <TouchableOpacity
          style={styles.leaveButton}
          onPress={handleLeaveTeam}
          activeOpacity={0.8}>
          <Text style={styles.leaveButtonText}>Leave from team →</Text>
        </TouchableOpacity>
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
    paddingBottom: 36,
  },
  teamBanner: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.xl,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: theme.colors.cardBorder,
    marginBottom: 20,
    ...theme.shadows.retro,
  },
  teamLogoCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: theme.colors.primaryLight,
    borderWidth: 2,
    borderColor: theme.colors.cardBorder,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
    ...theme.shadows.subtle,
  },
  teamBannerTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: theme.colors.text,
    letterSpacing: 1,
  },
  teamBannerSubtitle: {
    fontSize: 13,
    color: theme.colors.textSecondary,
    fontWeight: '600',
    marginTop: 2,
  },
  teamStatsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  teamBadge: {
    backgroundColor: theme.colors.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.colors.cardBorderLight,
  },
  teamBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: theme.colors.primaryDark,
  },
  rosterSectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: theme.colors.primaryDark,
    letterSpacing: 1,
    marginBottom: 12,
  },
  rosterContainer: {
    gap: 10,
    marginBottom: 24,
  },
  memberCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.lg,
    padding: 14,
    borderWidth: 1.5,
    borderColor: theme.colors.cardBorder,
    ...theme.shadows.subtle,
  },
  memberAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: theme.colors.primaryLight,
    borderWidth: 1.5,
    borderColor: theme.colors.cardBorder,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  coachAvatar: {
    backgroundColor: theme.colors.warningSurface,
    borderColor: theme.colors.gold,
  },
  memberInfo: {
    flex: 1,
  },
  memberNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 3,
  },
  memberName: {
    fontSize: 15,
    fontWeight: '800',
    color: theme.colors.text,
  },
  captainBadge: {
    backgroundColor: theme.colors.primaryLight,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: theme.colors.cardBorder,
  },
  captainBadgeText: {
    fontSize: 9,
    fontWeight: '900',
    color: theme.colors.primaryDark,
  },
  coachBadge: {
    backgroundColor: theme.colors.warningSurface,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: theme.colors.gold,
  },
  coachBadgeText: {
    fontSize: 9,
    fontWeight: '900',
    color: theme.colors.gold,
  },
  memberRole: {
    fontSize: 12,
    color: theme.colors.textSecondary,
    fontWeight: '500',
  },
  memberRoleBold: {
    fontWeight: '700',
    color: theme.colors.text,
  },
  onlineDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: theme.colors.success,
  },
  leaveButton: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.pill,
    borderWidth: 1.5,
    borderColor: theme.colors.cardBorder,
    paddingVertical: 14,
    alignItems: 'center',
    ...theme.shadows.retro,
  },
  leaveButtonText: {
    fontSize: 14,
    fontWeight: '800',
    color: theme.colors.primaryDark,
    letterSpacing: 0.5,
  },
});
