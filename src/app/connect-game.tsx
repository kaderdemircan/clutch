import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GameLinkFlow } from '@/components/clutch/game-link-flow';
import { ClutchTheme } from '@/constants/theme';
import { isSupportedGame, type SupportedGame } from '../../supabase/functions/_shared/game-draft';

interface GameOption {
  id: SupportedGame;
  title: string;
  badge: string;
  subtitle: string;
  icon: keyof typeof Ionicons.glyphMap;
}

const GAMES: GameOption[] = [
  {
    id: 'mlbb',
    title: 'Mobile Legends: Bang Bang',
    badge: 'MLBB',
    subtitle: 'Player ID (Server ID)',
    icon: 'shield-half',
  },
  {
    id: 'lol',
    title: 'League of Legends',
    badge: 'LoL',
    subtitle: 'Riot ID / GameName#Tag',
    icon: 'trophy',
  },
  {
    id: 'valorant',
    title: 'Valorant',
    badge: 'VALO',
    subtitle: 'Riot ID / GameName#Tag',
    icon: 'locate',
  },
];

export default function ConnectGameScreen() {
  const insets = useSafeAreaInsets();
  const { game } = useLocalSearchParams<{ game?: string }>();
  const [step, setStep] = useState<1 | 2>(isSupportedGame(game) ? 2 : 1);
  const [selectedGame, setSelectedGame] = useState<SupportedGame>(isSupportedGame(game) ? game : 'mlbb');
  const [busy, setBusy] = useState(false);
  const activeGame = GAMES.find((option) => option.id === selectedGame)!;

  const handleSelectGame = (gameId: SupportedGame) => {
    setSelectedGame(gameId);
    setStep(2);
  };

  const handleBack = () => {
    if (isSupportedGame(game) && router.canGoBack()) router.back();
    else setStep(1);
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.container}>
      <View style={[styles.innerContainer, { paddingTop: Math.max(insets.top, 16) }]}>
        {/* Top Navigation */}
        <View style={styles.topNav}>
          {step === 2 ? (
            <TouchableOpacity
              style={styles.backButton}
              onPress={handleBack}
              disabled={busy}
              activeOpacity={0.7}>
              <Ionicons name="arrow-back" size={20} color={ClutchTheme.colors.primaryDark} />
              <Text style={styles.backButtonText}>Back</Text>
            </TouchableOpacity>
          ) : (
            <View style={{ width: 60 }} />
          )}

          <Text style={styles.navTitle}>LINK GAME</Text>

          <TouchableOpacity onPress={() => router.replace('/(tabs)')} disabled={busy} activeOpacity={0.7}>
            <Text style={styles.skipButtonText}>Skip</Text>
          </TouchableOpacity>
        </View>

        {/* Step Progress Bar */}
        <View style={styles.progressBarRow}>
          {[1, 2].map((s) => (
            <View
              key={s}
              style={[
                styles.progressSegment,
                step >= s && styles.progressSegmentActive,
              ]}
            />
          ))}
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled">
          {/* STEP 1: SELECT GAME */}
          {step === 1 && (
            <View style={styles.stepSection}>
              <View style={styles.headerTextBox}>
                <Text style={styles.stepSubtitle}>STEP 1 OF 2</Text>
                <Text style={styles.stepTitle}>Select a Game</Text>
                <Text style={styles.stepDescription}>
                  Choose a game to continue.
                </Text>
              </View>

              <View style={styles.gamesList}>
                {GAMES.map((game) => (
                  <TouchableOpacity
                    key={game.id}
                    style={[
                      styles.gameCard,
                      selectedGame === game.id && styles.gameCardSelected,
                    ]}
                    onPress={() => handleSelectGame(game.id)}
                    activeOpacity={0.8}>
                    <View style={styles.gameIconBox}>
                      <Ionicons
                        name={game.icon}
                        size={28}
                        color={ClutchTheme.colors.primaryDark}
                      />
                    </View>

                    <View style={styles.gameInfo}>
                      <View style={styles.gameTitleRow}>
                        <Text style={styles.gameCardTitle}>{game.title}</Text>
                        <View style={styles.gameBadge}>
                          <Text style={styles.gameBadgeText}>{game.badge}</Text>
                        </View>
                      </View>
                      <Text style={styles.gameCardSubtitle}>{game.subtitle}</Text>
                    </View>

                    <Ionicons
                      name="chevron-forward"
                      size={20}
                      color={
                        selectedGame === game.id
                          ? ClutchTheme.colors.primaryDark
                          : ClutchTheme.colors.textMuted
                      }
                    />
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}

          {step !== 1 && (
            <GameLinkFlow key={selectedGame} game={selectedGame} gameName={activeGame.title}
              onBusy={setBusy} />
          )}
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: ClutchTheme.colors.background,
  },
  innerContainer: {
    flex: 1,
  },
  topNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  backButtonText: {
    fontSize: 14,
    fontWeight: '800',
    color: ClutchTheme.colors.primaryDark,
  },
  navTitle: {
    fontSize: 14,
    fontWeight: '900',
    color: ClutchTheme.colors.text,
    letterSpacing: 1.2,
  },
  skipButtonText: {
    fontSize: 14,
    fontWeight: '800',
    color: ClutchTheme.colors.textMuted,
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  progressBarRow: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    gap: 8,
    marginBottom: 16,
  },
  progressSegment: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    backgroundColor: ClutchTheme.colors.cardBorderLight,
  },
  progressSegmentActive: {
    backgroundColor: ClutchTheme.colors.primaryDark,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 40,
  },
  stepSection: {
    gap: 16,
  },
  headerTextBox: {
    marginBottom: 8,
  },
  activeGamePill: {
    alignSelf: 'flex-start',
    backgroundColor: ClutchTheme.colors.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: ClutchTheme.radius.pill,
    borderWidth: 1,
    borderColor: ClutchTheme.colors.cardBorderLight,
    marginBottom: 8,
  },
  activeGamePillText: {
    fontSize: 11,
    fontWeight: '800',
    color: ClutchTheme.colors.primaryDark,
  },
  stepSubtitle: {
    fontSize: 11,
    fontWeight: '800',
    color: ClutchTheme.colors.primaryDark,
    letterSpacing: 1,
    marginBottom: 4,
  },
  stepTitle: {
    fontSize: 24,
    fontWeight: '900',
    color: ClutchTheme.colors.text,
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  stepDescription: {
    fontSize: 13,
    color: ClutchTheme.colors.textSecondary,
    lineHeight: 19,
  },
  boldEmail: {
    fontWeight: '800',
    color: ClutchTheme.colors.text,
  },
  gamesList: {
    gap: 14,
    marginTop: 8,
  },
  gameCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: ClutchTheme.colors.white,
    borderRadius: ClutchTheme.radius.xl,
    padding: 18,
    borderWidth: 1.5,
    borderColor: ClutchTheme.colors.cardBorder,
    gap: 14,
    ...ClutchTheme.shadows.retro,
  },
  gameCardSelected: {
    borderColor: ClutchTheme.colors.primaryDark,
    backgroundColor: ClutchTheme.colors.primaryLight,
  },
  gameIconBox: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: ClutchTheme.colors.primaryLight,
    borderWidth: 1.5,
    borderColor: ClutchTheme.colors.cardBorder,
    justifyContent: 'center',
    alignItems: 'center',
  },
  gameInfo: {
    flex: 1,
  },
  gameTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  gameCardTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: ClutchTheme.colors.text,
  },
  gameBadge: {
    backgroundColor: ClutchTheme.colors.primaryDark,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  gameBadgeText: {
    color: ClutchTheme.colors.white,
    fontSize: 9,
    fontWeight: '900',
  },
  gameCardSubtitle: {
    fontSize: 12,
    color: ClutchTheme.colors.textMuted,
    lineHeight: 16,
  },
  formCard: {
    backgroundColor: ClutchTheme.colors.white,
    borderRadius: ClutchTheme.radius.xl,
    padding: 20,
    borderWidth: 1.5,
    borderColor: ClutchTheme.colors.cardBorder,
    gap: 16,
    ...ClutchTheme.shadows.retro,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '800',
    color: ClutchTheme.colors.text,
  },
  securityBox: {
    flexDirection: 'row',
    backgroundColor: '#F0FDF4',
    padding: 10,
    borderRadius: ClutchTheme.radius.md,
    gap: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  securityText: {
    flex: 1,
    fontSize: 11,
    color: '#166534',
    lineHeight: 15,
    fontWeight: '600',
  },
  actionButton: {
    backgroundColor: ClutchTheme.colors.primaryDark,
    borderRadius: ClutchTheme.radius.pill,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 6,
    ...ClutchTheme.shadows.subtle,
  },
  actionButtonText: {
    fontSize: 15,
    fontWeight: '900',
    color: ClutchTheme.colors.white,
    letterSpacing: 0.5,
  },
  otpWrapper: {
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
  },
  otpInput: {
    width: '80%',
    height: 56,
    backgroundColor: ClutchTheme.colors.backgroundAlt,
    borderRadius: ClutchTheme.radius.md,
    borderWidth: 1.5,
    borderColor: ClutchTheme.colors.cardBorder,
    fontSize: 26,
    fontWeight: '900',
    textAlign: 'center',
    letterSpacing: 10,
    color: ClutchTheme.colors.text,
  },
  otpHint: {
    fontSize: 11,
    color: ClutchTheme.colors.textMuted,
    fontStyle: 'italic',
  },
  resendButton: {
    alignItems: 'center',
  },
  resendText: {
    fontSize: 13,
    fontWeight: '700',
    color: ClutchTheme.colors.secondary,
  },
  syncingContainer: {
    paddingTop: 40,
    alignItems: 'center',
  },
  syncCard: {
    width: '100%',
    backgroundColor: ClutchTheme.colors.white,
    borderRadius: ClutchTheme.radius.xl,
    padding: 28,
    borderWidth: 1.5,
    borderColor: ClutchTheme.colors.cardBorder,
    alignItems: 'center',
    gap: 14,
    ...ClutchTheme.shadows.retro,
  },
  syncIconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: ClutchTheme.colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 6,
  },
  syncTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: ClutchTheme.colors.text,
  },
  syncStatusText: {
    fontSize: 13,
    color: ClutchTheme.colors.textSecondary,
    textAlign: 'center',
    fontWeight: '600',
    minHeight: 36,
  },
  syncProgressBarTrack: {
    width: '100%',
    height: 8,
    backgroundColor: ClutchTheme.colors.backgroundAlt,
    borderRadius: 4,
    overflow: 'hidden',
  },
  syncProgressBarFill: {
    height: '100%',
    backgroundColor: ClutchTheme.colors.primaryDark,
    borderRadius: 4,
  },
  syncDetailsBox: {
    width: '100%',
    backgroundColor: ClutchTheme.colors.backgroundAlt,
    borderRadius: ClutchTheme.radius.md,
    padding: 12,
    gap: 8,
    marginTop: 8,
  },
  syncDetailItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  syncDetailLabel: {
    fontSize: 12,
    color: ClutchTheme.colors.textMuted,
    fontWeight: '600',
  },
  syncDetailValue: {
    fontSize: 12,
    color: ClutchTheme.colors.text,
    fontWeight: '800',
  },
});
