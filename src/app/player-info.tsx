import type { AppTheme } from '@/constants/theme';
import { useClutchTheme, useThemeStyles } from '@/context/theme-context';
import { useRef, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import { ClutchHeader } from '@/components/clutch/header';
import { AvatarPhoto } from '@/components/clutch/avatar-photo';
import { useLinkingStyles } from '@/components/clutch/linking-styles';
import { GAME_DETAILS } from '@/constants/game-details';
import { GAME_PRESETS, useAuth } from '@/context/auth-context';
import { useGameSelection } from '@/context/game-selection';
import { isSupportedGame, type SupportedGame } from '../../supabase/functions/_shared/game-draft';

export default function PlayerInfoScreen() {
  const { theme } = useClutchTheme();
  const styles = useThemeStyles(createStyles);
  const linkingStyles = useLinkingStyles();
  const { user } = useAuth();
  const { profiles, loading, activeGame, select, disconnect: removeProfile } = useGameSelection();
  const { game } = useLocalSearchParams<{ game?: string }>();
  const selectedGame = isSupportedGame(game) ? game : activeGame;
  const profile = profiles.find((item) => item.game === selectedGame);
  const demo = GAME_PRESETS[selectedGame];
  const details = GAME_DETAILS[selectedGame];
  const [disconnecting, setDisconnecting] = useState(false);
  const [disconnectError, setDisconnectError] = useState('');
  const busy = useRef(false);

  async function switchGame(next: SupportedGame) {
    setDisconnectError('');
    try {
      await select(next);
      router.setParams({ game: next });
    } catch {
      setDisconnectError('Could not switch games. Try again.');
    }
  }

  async function disconnect(gameToDisconnect: SupportedGame) {
    if (busy.current) return;
    busy.current = true;
    setDisconnectError('');
    setDisconnecting(true);
    try {
      await removeProfile(gameToDisconnect);
      router.setParams({ game: gameToDisconnect });
    } catch (cause) {
      setDisconnectError(cause instanceof Error ? cause.message : 'Could not disconnect the game profile.');
    } finally {
      busy.current = false;
      setDisconnecting(false);
    }
  }

  const openGameForm = (gameToEdit: SupportedGame) =>
    router.push({ pathname: '/connect-game', params: { game: gameToEdit } });
  const displayName = user?.name ? user.name.charAt(0).toUpperCase() + user.name.slice(1) : 'Kader';

  return (
    <View style={styles.container}>
      <ClutchHeader
        title="INFORMATION"
        showBack={true}
        onBack={() => router.canGoBack() ? router.back() : router.replace('/(tabs)')}
        showSearch={false}
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>
        {/* Main Information Card */}
        <View style={styles.infoCard}>
          <View style={styles.cardTop}>
            <View style={styles.avatarLarge}>
              <Text style={styles.avatarLargeInitial}>
                {displayName.charAt(0)}
              </Text>
              <AvatarPhoto uri={user?.avatarUrl} />
            </View>
            <View style={styles.titleBox}>
              <Text style={styles.brandTitle}>CLUTCH PLAYER · DEMO STATS</Text>
              <Text style={styles.playerName}>{displayName}</Text>

            </View>
          </View>

          <View style={styles.divider} />

          {/* Details Grid */}
          <View style={styles.dataList}>
            <View style={styles.dataRow}>
              <Text style={styles.dataLabel}>Game:</Text>
              <Text style={styles.dataValue}>{demo.title}</Text>
            </View>

            <View style={styles.dataRow}>
              <Text style={styles.dataLabel}>Rank:</Text>
              <View style={styles.rankPill}>
                <Ionicons name="sparkles" size={13} color={theme.colors.primaryDark} />
                <Text style={styles.rankPillText}>{demo.defaultRank}</Text>
              </View>
            </View>

            <View style={styles.dataRow}>
              <Text style={styles.dataLabel}>Main Role:</Text>
              <Text style={styles.dataValueBold}>{profile?.role ?? details.roles[0]}</Text>
            </View>

            <View style={styles.dataRow}>
              <Text style={styles.dataLabel}>Matches:</Text>
              <Text style={styles.dataValue}>{selectedGame === 'mlbb' ? 438 : demo.stats.totalMatches} Played</Text>
            </View>

            <View style={styles.dataRow}>
              <Text style={styles.dataLabel}>Win Rate:</Text>
              <Text style={[styles.dataValueBold, { color: theme.colors.primaryDark }]}>
                {selectedGame === 'mlbb' ? '61.4%' : demo.stats.winRate}
              </Text>
            </View>

            <View style={styles.dataRow}>
              <Text style={styles.dataLabel}>MVP Awards:</Text>
              <Text style={[styles.dataValueBold, { color: theme.colors.gold }]}>
                {selectedGame === 'mlbb' ? 92 : demo.stats.mvpCount} Times
              </Text>
            </View>

            <View style={styles.dataRow}>
              <Text style={styles.dataLabel}>Current Team:</Text>
              <TouchableOpacity onPress={() => router.push('/my-team')}>
                <Text style={styles.teamLink}>{selectedGame === 'mlbb' ? 'View MLBB teams' : details.team} →</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Favorite Heroes */}
          <View style={styles.heroesContainer}>
            <Text style={styles.heroesHeader}>Favorite {details.characters}</Text>
            <View style={styles.heroesGrid}>
              {(selectedGame === 'mlbb' ? [
                { name: 'Benedetta', wr: '68%', matches: '184 M' },
                { name: 'Chou', wr: '62%', matches: '120 M' },
                { name: 'Paquito', wr: '59%', matches: '86 M' },
              ] : demo.favoriteCharacters.map((name) => ({ name, wr: 'Demo', matches: '' }))).map((hero) => (
                <View key={hero.name} style={styles.heroCard}>
                  <Ionicons name="shield" size={18} color={theme.colors.primaryDark} />
                  <Text style={styles.heroName}>{hero.name}</Text>
                  <Text style={styles.heroStats}>
                    {hero.matches ? `${hero.wr} • ${hero.matches}` : hero.wr}
                  </Text>
                </View>
              ))}
            </View>
          </View>

          {/* Action Buttons */}
          <View style={styles.buttonRow}>
            <TouchableOpacity
              style={styles.viewTeamButton}
              onPress={() => router.push('/my-team')}
              activeOpacity={0.8}>
              <Text style={styles.viewTeamButtonText}>View team →</Text>
            </TouchableOpacity>

          </View>
        </View>

        <View style={[linkingStyles.card, styles.gameProfilesCard]}>
          <Text style={linkingStyles.title}>Game Profiles</Text>
          {profiles.length > 0 && (
            <View style={styles.gameTabs}>
              {profiles.map(({ game: connectedGame }) => (
                <TouchableOpacity key={connectedGame} accessibilityRole="button"
                  accessibilityState={{ selected: selectedGame === connectedGame }} disabled={disconnecting}
                  onPress={() => void switchGame(connectedGame)}
                  style={[styles.gameTab, selectedGame === connectedGame && styles.gameTabActive]}>
                  <Text style={linkingStyles.secondary}>{GAME_PRESETS[connectedGame].title}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
          {loading ? <ActivityIndicator color={theme.colors.primaryDark} /> : profile ? (
            <>
              <Text style={linkingStyles.description}>Manually linked · Game ownership unverified</Text>
              <View style={styles.dataRow}>
                <Text style={styles.dataLabel}>Player ID</Text>
                <Text selectable style={[styles.dataValue, styles.profileValue]}>{profile.id}</Text>
              </View>
              {profile.role && (
                <View style={styles.dataRow}>
                  <Text style={styles.dataLabel}>Preferred role</Text>
                  <Text style={[styles.dataValue, styles.profileValue]}>{profile.role}</Text>
                </View>
              )}
              {profile.rank && (
                <View style={styles.dataRow}>
                  <Text style={styles.dataLabel}>Rank</Text>
                  <Text style={[styles.dataValue, styles.profileValue]}>{profile.rank}</Text>
                </View>
              )}
              <TouchableOpacity accessibilityRole="button" disabled={disconnecting} style={linkingStyles.button} onPress={() => openGameForm(profile.game)}>
                <Text style={linkingStyles.buttonText}>Edit game profile</Text>
              </TouchableOpacity>
              <TouchableOpacity
                accessibilityRole="button"
                disabled={disconnecting}
                style={styles.profileAction}
                onPress={() => Alert.alert('Disconnect game profile?', 'This removes the saved game profile from CLUTCH.', [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Disconnect', style: 'destructive', onPress: () => void disconnect(profile.game) },
                ])}>
                <Text style={linkingStyles.error}>{disconnecting ? 'Disconnecting…' : 'Disconnect profile'}</Text>
              </TouchableOpacity>
            </>
          ) : (
            <Text style={linkingStyles.description}>
              {`${demo.title} · No local profile`}
            </Text>
          )}
          {!!disconnectError && <Text accessibilityRole="alert" style={linkingStyles.error}>{disconnectError}</Text>}
          {!loading && (
            <TouchableOpacity accessibilityRole="button" disabled={disconnecting}
              onPress={() => router.push('/connect-game')}
              style={profile ? [linkingStyles.choice, styles.profileAction] : linkingStyles.button}>
              <Text style={profile ? linkingStyles.secondary : linkingStyles.buttonText}>Add Game Profile</Text>
            </TouchableOpacity>
          )}
        </View>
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
  gameTabs: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  gameTab: {
    paddingHorizontal: 10, paddingVertical: 8, borderRadius: theme.radius.pill,
    borderWidth: 1, borderColor: theme.colors.cardBorder,
  },
  gameTabActive: { backgroundColor: theme.colors.primaryLight },
  gameProfilesCard: { marginTop: 16 },
  profileAction: { minHeight: 46, alignItems: 'center', justifyContent: 'center' },
  profileValue: { flexShrink: 1, marginLeft: 12, textAlign: 'right' },
  infoCard: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.xl,
    padding: 20,
    borderWidth: 1.5,
    borderColor: theme.colors.cardBorder,
    ...theme.shadows.retro,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarLarge: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: theme.colors.primaryLight,
    borderWidth: 2,
    borderColor: theme.colors.cardBorder,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
    ...theme.shadows.subtle,
  },
  avatarLargeInitial: {
    fontSize: 30,
    fontWeight: '900',
    color: theme.colors.primaryDark,
  },
  titleBox: {
    flex: 1,
  },
  brandTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: theme.colors.primaryDark,
    letterSpacing: 1.2,
  },
  playerName: {
    fontSize: 22,
    fontWeight: '900',
    color: theme.colors.text,
  },
  verifiedText: {
    fontSize: 11,
    color: theme.colors.success,
    fontWeight: '700',
  },
  divider: {
    height: 1.5,
    backgroundColor: theme.colors.cardBorderLight,
    marginVertical: 16,
  },
  dataList: {
    gap: 12,
  },
  dataRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  dataLabel: {
    fontSize: 13,
    color: theme.colors.textSecondary,
    fontWeight: '600',
  },
  dataValue: {
    fontSize: 14,
    fontWeight: '700',
    color: theme.colors.text,
  },
  dataValueBold: {
    fontSize: 14,
    fontWeight: '800',
    color: theme.colors.text,
  },
  rankPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.colors.cardBorder,
    gap: 4,
  },
  rankPillText: {
    fontSize: 12,
    fontWeight: '800',
    color: theme.colors.primaryDark,
  },
  teamLink: {
    fontSize: 13,
    fontWeight: '800',
    color: theme.colors.primaryDark,
  },
  heroesContainer: {
    marginTop: 20,
  },
  heroesHeader: {
    fontSize: 13,
    fontWeight: '800',
    color: theme.colors.primaryDark,
    letterSpacing: 0.8,
    marginBottom: 10,
  },
  heroesGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  heroCard: {
    flex: 1,
    backgroundColor: theme.colors.backgroundAlt,
    borderRadius: theme.radius.md,
    padding: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: theme.colors.cardBorderLight,
  },
  heroName: {
    fontSize: 12,
    fontWeight: '800',
    color: theme.colors.text,
    marginTop: 4,
  },
  heroStats: {
    fontSize: 10,
    color: theme.colors.textMuted,
    fontWeight: '600',
    marginTop: 2,
  },
  buttonRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 24,
  },
  viewTeamButton: {
    backgroundColor: theme.colors.backgroundAlt,
    borderWidth: 1.5,
    borderColor: theme.colors.cardBorder,
    borderRadius: theme.radius.pill,
    paddingVertical: 10,
    paddingHorizontal: 18,
  },
  viewTeamButtonText: {
    fontSize: 13,
    fontWeight: '800',
    color: theme.colors.text,
  },
});
