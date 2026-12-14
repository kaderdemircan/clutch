import { useClutchTheme } from '@/context/theme-context';
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { ActivityIndicator, Alert, Platform, Text, TextInput, TouchableOpacity, View } from 'react-native';

import { useLinkingStyles } from '@/components/clutch/linking-styles';
import { GAME_DETAILS, parseGameId } from '@/constants/game-details';
import type { SupportedGame } from '@/context/auth-context';
import { useGameSelection } from '@/context/game-selection';

async function openMobileLegends() {
  if (Platform.OS === 'web') {
    await Linking.openURL('https://www.mobilelegends.com/');
    return;
  }
  if (Platform.OS === 'android') {
    for (const gamePackage of ['com.mobile.legends', 'com.mobile.legends.usa']) {
      try {
        const { openApplication } = await import('expo-intent-launcher');
        openApplication(gamePackage);
        return;
      } catch {
        // Try the other official edition before offering the store.
      }
    }
  }

  const storeUrl = Platform.OS === 'android'
    ? 'https://play.google.com/store/apps/details?id=com.mobile.legends'
    : 'https://apps.apple.com/app/id1160056295';
  Alert.alert(
    'Open Mobile Legends',
    Platform.OS === 'ios'
      ? 'Switch to Mobile Legends from your home screen, or use Open on its App Store page if installed.'
      : 'If Mobile Legends is installed, open it from your home screen. You can also visit its official listing.',
    [
      { text: 'Cancel', style: 'cancel' },
      { text: 'View listing', onPress: () => {
        void Linking.openURL(storeUrl).catch(() =>
          Alert.alert('Could not open listing', 'Open Mobile Legends from your home screen or search for it in your app store.'),
        );
      } },
    ],
  );
}

export function GameLinkFlow({ game, gameName, onBusy }: {
  game: SupportedGame; gameName: string; onBusy: (busy: boolean) => void;
}) {
  const { theme } = useClutchTheme();
  const { profiles, loading, save } = useGameSelection();
  if (loading) return <ActivityIndicator color={theme.colors.primaryDark} />;
  const saved = profiles.find((profile) => profile.game === game);
  return <GameIdForm game={game} gameName={gameName} initialId={saved?.id ?? ''}
    initialRole={saved?.role} initialRank={saved?.rank} onBusy={onBusy} onSave={save} />;
}

function GameIdForm({ game, gameName, initialId, initialRole, initialRank, onBusy, onSave }: {
  game: SupportedGame; gameName: string; initialId: string; initialRole?: string; initialRank?: string;
  onBusy: (busy: boolean) => void;
  onSave: (profile: { game: SupportedGame; id: string; role?: string; rank?: string }) => Promise<void>;
}) {
  const { theme } = useClutchTheme();
  const styles = useLinkingStyles();
  const [id, setId] = useState(initialId);
  const [rank, setRank] = useState(initialRank ?? '');
  const [role, setRole] = useState(initialRole);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');
  const busy = useRef(false);
  const details = GAME_DETAILS[game];
  const label = game === 'mlbb' ? 'Player ID (Server ID)' : 'Riot ID';

  async function submit() {
    if (busy.current) return;
    const parsed = parseGameId(game, id);
    if (!parsed) {
      setError(`Enter ${label} in this format: ${details.placeholder}.`);
      return;
    }
    busy.current = true;
    onBusy(true);
    setWorking(true);
    setError('');
    try {
      await onSave({ game, id: parsed, role, rank: game === 'mlbb' ? rank.trim() || undefined : undefined });
      router.dismissTo('/(tabs)');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save your game profile. Please try again.');
    } finally {
      busy.current = false;
      setWorking(false);
      onBusy(false);
    }
  }

  return (
    <View style={styles.card}>
      <Text style={styles.title}>{gameName}</Text>
      <Text style={styles.description}>Enter your game ID to continue to the game dashboard.</Text>
      {game === 'mlbb' && (
        <TouchableOpacity accessibilityRole="button" style={styles.button} onPress={() => void openMobileLegends()}>
          <Text style={styles.buttonText}>Open Mobile Legends</Text>
        </TouchableOpacity>
      )}
      <Text style={styles.label}>{label}</Text>
      <TextInput accessibilityLabel={label} style={styles.input} value={id} onChangeText={setId}
        editable={!working} placeholder={details.placeholder} placeholderTextColor={theme.colors.textMuted}
        maxLength={40} autoCapitalize="none" autoCorrect={false} onSubmitEditing={() => void submit()} />
      {game === 'mlbb' && (
        <>
          <Text style={styles.label}>Rank (optional)</Text>
          <TextInput accessibilityLabel="Rank" style={styles.input} value={rank} onChangeText={setRank}
            editable={!working} maxLength={50} placeholder="e.g. Mythic" />
        </>
      )}
      <Text style={styles.label}>Preferred role (optional)</Text>
      <View style={styles.choiceRow}>
        {details.roles.map((item) => (
          <TouchableOpacity key={item} accessibilityRole="button" accessibilityState={{ selected: item === role }}
            disabled={working} style={[styles.choice, item === role && styles.choiceActive]} onPress={() => setRole(item === role ? undefined : item)}>
            <Text style={styles.secondary}>{item}</Text>
          </TouchableOpacity>
        ))}
      </View>
      {!!error && <Text style={styles.error} accessibilityRole="alert">{error}</Text>}
      <TouchableOpacity accessibilityRole="button" style={[styles.button, working && styles.disabled]}
        disabled={working} onPress={() => void submit()}>
        {working ? <ActivityIndicator color={theme.colors.onAccent} /> : <Text style={styles.buttonText}>Continue to {details.short}</Text>}
      </TouchableOpacity>
    </View>
  );
}
