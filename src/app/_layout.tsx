import { ClutchThemeProvider, useClutchTheme } from '@/context/theme-context';
import { DarkTheme, DefaultTheme, ThemeProvider, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, View } from 'react-native';

import { AuthProvider, useAuth } from '@/context/auth-context';
import { PushProvider } from '@/context/push-context';
import { TeamNoticesProvider } from '@/context/team-notices';
import { GameSelectionProvider } from '@/context/game-selection';

function RouteProtection() {
  const { theme, ready } = useClutchTheme();
  const { isAuthenticated, isLoading, needsPasswordReset } = useAuth();

  if (isLoading || !ready) {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: 'center',
          alignItems: 'center',
          backgroundColor: theme.colors.background,
        }}>
        <ActivityIndicator size="large" color={theme.colors.primaryDark} />
      </View>
    );
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
      }}>
      <Stack.Protected guard={isAuthenticated && !needsPasswordReset}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="connect-game" options={{ headerShown: false }} />
        <Stack.Screen name="find-coach" options={{ headerShown: false }} />
        <Stack.Screen name="coach-approvals" options={{ headerShown: false }} />
        <Stack.Screen name="create-team" />
        <Stack.Screen name="tournament-details" />
        <Stack.Screen name="tournament-form" />
        <Stack.Screen name="team-details" />
        <Stack.Screen name="my-team" options={{ headerShown: false }} />
        <Stack.Screen name="notifications" options={{ headerShown: false }} />
        <Stack.Screen name="chat" />
        <Stack.Screen name="settings" options={{ headerShown: false }} />
        <Stack.Screen name="payments" />
        <Stack.Screen name="player-info" options={{ headerShown: false }} />
      </Stack.Protected>
      <Stack.Protected guard={!isAuthenticated && !needsPasswordReset}>
        <Stack.Screen name="login" />
      </Stack.Protected>
      <Stack.Protected guard={isAuthenticated && needsPasswordReset}>
        <Stack.Screen name="reset-password" />
      </Stack.Protected>
      <Stack.Screen name="auth-callback" />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <ClutchThemeProvider>
      <AuthProvider>
        <ThemedNavigation />
      </AuthProvider>
    </ClutchThemeProvider>
  );
}

function ThemedNavigation() {
  const { theme: { colors }, mode } = useClutchTheme();
  const base = mode === 'dark' ? DarkTheme : DefaultTheme;
  return (
    <ThemeProvider value={{ ...base, colors: {
      ...base.colors, primary: colors.primaryDark, background: colors.background,
      card: colors.navigation, text: colors.text, border: colors.divider, notification: colors.primary,
    } }}>
      <StatusBar style={colors.statusBar} />
      <GameSelectionProvider>
        <TeamNoticesProvider>
          <PushProvider>
            <RouteProtection />
          </PushProvider>
        </TeamNoticesProvider>
      </GameSelectionProvider>
    </ThemeProvider>
  );
}
