import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import { ClutchHeader } from '@/components/clutch/header';
import { GAME_DETAILS } from '@/constants/game-details';
import { ClutchTheme } from '@/constants/theme';
import { GAME_PRESETS, useAuth } from '@/context/auth-context';
import { useGameSelection } from '@/context/game-selection';

export default function HomeScreen() {
  const [search, setSearch] = useState('');
  const { user } = useAuth();
  const { activeGame, profiles } = useGameSelection();
  const profile = profiles.find((item) => item.game === activeGame);
  const demo = GAME_PRESETS[activeGame];
  const details = GAME_DETAILS[activeGame];

  const playerName = user?.name ? user.name.charAt(0).toUpperCase() + user.name.slice(1) : 'Player';

  const renderMatchCard = (match: (typeof demo.matches)[0], isSingle = false) => (
    <View
      key={match.id}
      style={[styles.matchCard, isSingle && styles.matchCardSingle]}>
      <View style={styles.matchCardTop}>
        <Text style={styles.heroName} numberOfLines={1}>
          {match.heroOrAgent}
        </Text>
        {match.isMvp && (
          <View style={styles.mvpBadge}>
            <Text style={styles.mvpText}>MVP</Text>
          </View>
        )}
      </View>

      <View
        style={[
          styles.resultBadge,
          match.result === 'DEFEAT' && styles.defeatBadge,
        ]}>
        <Text
          style={[
            styles.resultText,
            match.result === 'DEFEAT' && styles.defeatText,
          ]}>
          {match.result}
        </Text>
      </View>

      <View style={styles.kdaRow}>
        <Ionicons name="flash" size={13} color={ClutchTheme.colors.primaryDark} />
        <Text style={styles.kdaText}>{match.kda}</Text>
      </View>

      <View style={styles.cardBottomRow}>
        <Text style={styles.roleText}>{match.roleOrPosition}</Text>
        {match.statExtra && (
          <Text style={styles.extraStatText}>{match.statExtra}</Text>
        )}
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      <ClutchHeader
        title={playerName.toUpperCase()}
        showSearch={true}
        searchPlaceholder={`Search ${demo.title} ${details.characters.toLowerCase()}, teammates...`}
        searchValue={search}
        onSearchChange={setSearch}
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>
        {/* Game Account Link / Sync Bar */}
        <TouchableOpacity
          style={styles.linkedAccountBar}
          onPress={() => router.push('/connect-game')}
          disabled={!!profile}
          activeOpacity={0.8}>
          <View style={styles.linkedLeft}>
            <View style={styles.onlineDot} />
            <View style={styles.linkedInfo}>
              <Text style={styles.linkedTitle}>
                {demo.title} • <Text style={styles.linkedTag}>{profile?.id ?? details.short}</Text>
              </Text>
              <Text style={styles.linkedSubtitle}>
                {profile ? 'Manually linked · Game ownership unverified' : 'Choose a game or enter your player ID'}
              </Text>
            </View>
          </View>

          {!profile && (
            <View style={styles.linkGameBtn}>
              <Text style={styles.linkGameText}>Link game</Text>
              <Ionicons name="refresh" size={14} color={ClutchTheme.colors.primaryDark} />
            </View>
          )}
        </TouchableOpacity>

        {/* Game Banner */}
        <View style={styles.gameBanner}>
          <View style={styles.gameBadge}>
            <Text style={styles.gameBadgeDot}>●</Text>
            <Text style={styles.gameBadgeText}>DEMO GAME DATA</Text>
          </View>
          <Text style={styles.gameTitle}>{demo.title}</Text>
          <Text style={styles.gameSubtitle}>
            Rank: {demo.defaultRank} • Region: {demo.defaultRegion}{profile?.role ? ` • ${profile.role}` : ''}
          </Text>
        </View>

        {/* Recent Matches Section (Last 5 Matches Analyzed - 2-2-1 Layout) */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>LAST 5 MATCHES (DEMO)</Text>
          <View style={styles.sectionBadge}>
            <Text style={styles.sectionBadgeText}>
              {demo.matches.filter((m) => m.result === 'VICTORY').length}W -{' '}
              {demo.matches.filter((m) => m.result === 'DEFEAT').length}L
            </Text>
          </View>
        </View>

        <View style={styles.matchGrid}>
          {/* Row 1: matches 0 & 1 */}
          <View style={styles.matchRow}>
            {demo.matches[0] && renderMatchCard(demo.matches[0])}
            {demo.matches[1] && renderMatchCard(demo.matches[1])}
          </View>

          {/* Row 2: matches 2 & 3 */}
          {demo.matches.length > 2 && (
            <View style={styles.matchRow}>
              {demo.matches[2] && renderMatchCard(demo.matches[2])}
              {demo.matches[3] && renderMatchCard(demo.matches[3])}
            </View>
          )}

          {/* Row 3: 5th match (Centered) */}
          {demo.matches[4] && (
            <View style={styles.matchRowCentered}>
              {renderMatchCard(demo.matches[4], true)}
            </View>
          )}
        </View>

        {/* Overall Stats Card */}
        <View style={styles.statsCard}>
          <View style={styles.statsLeft}>
            <View style={styles.statRow}>
              <Text style={styles.statLabel}>Kill Avg:</Text>
              <Text style={styles.statValue}>{demo.stats.killAvg}</Text>
            </View>
            <View style={styles.statRow}>
              <Text style={styles.statLabel}>Death Avg:</Text>
              <Text style={styles.statValue}>{demo.stats.deathAvg}</Text>
            </View>
            <View style={styles.statRow}>
              <Text style={styles.statLabel}>Assist Avg:</Text>
              <Text style={styles.statValue}>{demo.stats.assistAvg}</Text>
            </View>
            <View style={styles.statRow}>
              <Text style={styles.statLabel}>{demo.stats.secondaryMetricLabel}:</Text>
              <Text style={styles.statValue}>{demo.stats.secondaryMetricValue}</Text>
            </View>
          </View>

          <View style={styles.statsDivider} />

          <View style={styles.statsRight}>
            <Text style={styles.overallStatsTitle}>OVERALL STATS</Text>
            <View style={styles.statHighlightBadge}>
              <Text style={styles.statHighlightValue}>{demo.stats.winRate}</Text>
              <Text style={styles.statHighlightLabel}>WIN RATE</Text>
            </View>
            <View style={styles.subStatsRow}>
              <View style={styles.miniStat}>
                <Text style={styles.miniStatNum}>{demo.stats.totalMatches}</Text>
                <Text style={styles.miniStatLabel}>Matches</Text>
              </View>
              <View style={styles.miniStat}>
                <Text style={styles.miniStatNum}>{demo.stats.mvpCount}</Text>
                <Text style={styles.miniStatLabel}>MVP</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Quick Action Buttons */}
        <View style={styles.actionButtonsContainer}>
          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => router.push('/teams')}
            activeOpacity={0.8}>
            <View style={styles.actionIconCircle}>
              <Ionicons name="people" size={20} color={ClutchTheme.colors.primaryDark} />
            </View>
            <Text style={styles.actionButtonText}>Find a team</Text>
            <Ionicons name="arrow-forward" size={16} color={ClutchTheme.colors.primaryDark} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => router.push('/find-coach')}
            activeOpacity={0.8}>
            <View style={styles.actionIconCircle}>
              <Ionicons name="school" size={20} color={ClutchTheme.colors.primaryDark} />
            </View>
            <Text style={styles.actionButtonText}>Find a coach</Text>
            <Ionicons name="arrow-forward" size={16} color={ClutchTheme.colors.primaryDark} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => router.push('/my-team')}
            activeOpacity={0.8}>
            <View style={styles.actionIconCircle}>
              <Ionicons name="shield-checkmark" size={20} color={ClutchTheme.colors.primaryDark} />
            </View>
            <Text style={styles.actionButtonText}>My team</Text>
            <Ionicons name="arrow-forward" size={16} color={ClutchTheme.colors.primaryDark} />
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: ClutchTheme.colors.background,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
  },
  linkedAccountBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: ClutchTheme.colors.white,
    borderRadius: ClutchTheme.radius.md,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderWidth: 1.5,
    borderColor: ClutchTheme.colors.cardBorder,
    marginBottom: 14,
    ...ClutchTheme.shadows.subtle,
  },
  linkedLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  linkedInfo: {
    flex: 1,
  },
  onlineDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: ClutchTheme.colors.success,
  },
  linkedTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: ClutchTheme.colors.text,
  },
  linkedTag: {
    color: ClutchTheme.colors.primaryDark,
  },
  linkedSubtitle: {
    fontSize: 10,
    color: ClutchTheme.colors.textMuted,
    fontWeight: '600',
    marginTop: 1,
  },
  linkGameBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: ClutchTheme.colors.primaryLight,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: ClutchTheme.radius.pill,
    borderWidth: 1,
    borderColor: ClutchTheme.colors.cardBorderLight,
  },
  linkGameText: {
    fontSize: 11,
    fontWeight: '800',
    color: ClutchTheme.colors.primaryDark,
  },
  gameBanner: {
    backgroundColor: ClutchTheme.colors.card,
    borderRadius: ClutchTheme.radius.lg,
    padding: 16,
    marginBottom: 20,
    borderWidth: 1.5,
    borderColor: ClutchTheme.colors.cardBorderLight,
    ...ClutchTheme.shadows.subtle,
  },
  gameBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  gameBadgeDot: {
    color: ClutchTheme.colors.success,
    fontSize: 12,
  },
  gameBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: ClutchTheme.colors.primaryDark,
    letterSpacing: 1,
  },
  gameTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: ClutchTheme.colors.text,
  },
  gameSubtitle: {
    fontSize: 13,
    color: ClutchTheme.colors.textSecondary,
    marginTop: 2,
    fontWeight: '600',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: ClutchTheme.colors.primaryDark,
    letterSpacing: 1,
  },
  sectionBadge: {
    backgroundColor: ClutchTheme.colors.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: ClutchTheme.radius.pill,
    borderWidth: 1,
    borderColor: ClutchTheme.colors.cardBorderLight,
  },
  sectionBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: ClutchTheme.colors.primaryDark,
  },
  matchGrid: {
    gap: 10,
    marginBottom: 20,
  },
  matchRow: {
    flexDirection: 'row',
    gap: 10,
  },
  matchRowCentered: {
    flexDirection: 'row',
    justifyContent: 'center',
  },
  matchCard: {
    flex: 1,
    backgroundColor: ClutchTheme.colors.white,
    borderRadius: ClutchTheme.radius.md,
    padding: 12,
    borderWidth: 1.5,
    borderColor: ClutchTheme.colors.cardBorder,
    ...ClutchTheme.shadows.retro,
  },
  matchCardSingle: {
    flex: 0,
    width: '48.5%',
  },
  matchCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  heroName: {
    fontSize: 15,
    fontWeight: '800',
    color: ClutchTheme.colors.text,
    flex: 1,
  },
  mvpBadge: {
    backgroundColor: ClutchTheme.colors.gold,
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 4,
    marginLeft: 4,
  },
  mvpText: {
    color: ClutchTheme.colors.white,
    fontSize: 9,
    fontWeight: '900',
  },
  resultBadge: {
    backgroundColor: '#E8F5E9',
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    marginBottom: 6,
  },
  defeatBadge: {
    backgroundColor: '#FEE2E2',
  },
  resultText: {
    color: ClutchTheme.colors.success,
    fontSize: 11,
    fontWeight: '800',
  },
  defeatText: {
    color: ClutchTheme.colors.danger,
  },
  kdaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 4,
  },
  kdaText: {
    fontSize: 13,
    fontWeight: '700',
    color: ClutchTheme.colors.text,
  },
  cardBottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  roleText: {
    fontSize: 11,
    fontWeight: '600',
    color: ClutchTheme.colors.textMuted,
  },
  extraStatText: {
    fontSize: 10,
    fontWeight: '700',
    color: ClutchTheme.colors.primaryDark,
  },
  statsCard: {
    flexDirection: 'row',
    backgroundColor: ClutchTheme.colors.white,
    borderRadius: ClutchTheme.radius.xl,
    padding: 18,
    borderWidth: 1.5,
    borderColor: ClutchTheme.colors.cardBorder,
    marginBottom: 24,
    ...ClutchTheme.shadows.retro,
  },
  statsLeft: {
    flex: 1,
    justifyContent: 'center',
    gap: 8,
  },
  statRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingRight: 12,
  },
  statLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: ClutchTheme.colors.textSecondary,
  },
  statValue: {
    fontSize: 14,
    fontWeight: '800',
    color: ClutchTheme.colors.text,
  },
  statsDivider: {
    width: 1.5,
    backgroundColor: ClutchTheme.colors.cardBorderLight,
    marginHorizontal: 8,
  },
  statsRight: {
    flex: 1.2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  overallStatsTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: ClutchTheme.colors.primaryDark,
    letterSpacing: 1,
    marginBottom: 6,
  },
  statHighlightBadge: {
    backgroundColor: ClutchTheme.colors.primaryLight,
    borderWidth: 1.5,
    borderColor: ClutchTheme.colors.cardBorder,
    borderRadius: ClutchTheme.radius.md,
    paddingVertical: 6,
    paddingHorizontal: 16,
    alignItems: 'center',
    marginBottom: 8,
  },
  statHighlightValue: {
    fontSize: 22,
    fontWeight: '900',
    color: ClutchTheme.colors.primaryDark,
  },
  statHighlightLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: ClutchTheme.colors.primaryDark,
    letterSpacing: 0.8,
  },
  subStatsRow: {
    flexDirection: 'row',
    gap: 16,
  },
  miniStat: {
    alignItems: 'center',
  },
  miniStatNum: {
    fontSize: 14,
    fontWeight: '800',
    color: ClutchTheme.colors.text,
  },
  miniStatLabel: {
    fontSize: 10,
    color: ClutchTheme.colors.textMuted,
    fontWeight: '600',
  },
  actionButtonsContainer: {
    gap: 12,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: ClutchTheme.colors.white,
    borderWidth: 1.5,
    borderColor: ClutchTheme.colors.cardBorder,
    borderRadius: ClutchTheme.radius.pill,
    paddingVertical: 14,
    paddingHorizontal: 20,
    ...ClutchTheme.shadows.retro,
  },
  actionIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: ClutchTheme.colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  actionButtonText: {
    flex: 1,
    fontSize: 16,
    fontWeight: '800',
    color: ClutchTheme.colors.text,
    letterSpacing: 0.5,
  },
});
