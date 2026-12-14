import { useRef, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useLinkingStyles } from '@/components/clutch/linking-styles';
import { TeamButton } from '@/components/clutch/team-ui';
import { useAuth } from '@/context/auth-context';
import { useClutchTheme } from '@/context/theme-context';
import { authMessage, MIN_PASSWORD_LENGTH } from '@/lib/auth';

export default function ResetPasswordScreen() {
  const { finishPasswordReset, signOut } = useAuth();
  const { theme } = useClutchTheme();
  const styles = useLinkingStyles();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);

  async function submit(cancel = false) {
    if (submitting.current) return;
    if (!cancel && (password.length < MIN_PASSWORD_LENGTH || password !== confirmation)) {
      setError(password.length < MIN_PASSWORD_LENGTH
        ? `Use at least ${MIN_PASSWORD_LENGTH} characters.`
        : 'The new passwords do not match.');
      return;
    }

    submitting.current = true;
    setBusy(true);
    setError('');
    try {
      if (cancel) {
        await signOut();
      } else {
        const { error: resetError } = await finishPasswordReset(password);
        if (resetError) throw resetError;
        Alert.alert('Password Updated', 'Sign in with your new password.');
      }
    } catch (cause) {
      setError(cause instanceof Error ? authMessage(cause) : 'Please try again.');
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 24, flexGrow: 1, justifyContent: 'center' }}>
        <View style={styles.card}>
          <Text style={styles.title}>Reset Password</Text>
          <Text style={styles.description}>Choose a new password for your CLUTCH account.</Text>
          <TextInput
            accessibilityLabel="New password"
            placeholder="New password"
            placeholderTextColor={theme.colors.textMuted}
            style={styles.input}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoCapitalize="none"
            autoComplete="new-password"
            editable={!busy}
          />
          <TextInput
            accessibilityLabel="Confirm new password"
            placeholder="Confirm new password"
            placeholderTextColor={theme.colors.textMuted}
            style={styles.input}
            value={confirmation}
            onChangeText={setConfirmation}
            secureTextEntry
            autoCapitalize="none"
            autoComplete="new-password"
            editable={!busy}
            onSubmitEditing={() => void submit()}
          />
          {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
          {busy && <ActivityIndicator color={theme.colors.primaryDark} />}
          <TeamButton disabled={busy} onPress={() => void submit()}>Update Password</TeamButton>
          <TeamButton disabled={busy} onPress={() => void submit(true)}>Cancel and Sign Out</TeamButton>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
