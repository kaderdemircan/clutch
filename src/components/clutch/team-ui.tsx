import { useClutchTheme } from '@/context/theme-context';
import { useState, useRef } from 'react';
import { ActivityIndicator, Platform, RefreshControl, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ClutchHeader } from '@/components/clutch/header';
import { useLinkingStyles } from '@/components/clutch/linking-styles';

export function TeamButton({ children, onPress, disabled, variant = 'primary' }: {
  children: string; onPress: () => void; disabled?: boolean; variant?: 'primary' | 'outline';
}) {
  const styles = useLinkingStyles();
  const outline = variant === 'outline';
  return (
    <TouchableOpacity accessibilityRole="button" accessibilityState={{ disabled }}
      style={[styles.button, outline && styles.buttonOutline, disabled && styles.disabled]}
      onPress={onPress} disabled={disabled}>
      <Text style={[styles.buttonText, outline && styles.buttonOutlineText]}>{children}</Text>
    </TouchableOpacity>
  );
}

export function RoleChoices({ options, selected, onChange }: {
  options: readonly string[]; selected: string[]; onChange: (role: string) => void;
}) {
  const styles = useLinkingStyles();
  return (
    <View style={styles.choiceRow}>
      {options.map((role) => (
        <TouchableOpacity key={role} accessibilityRole="button" accessibilityState={{ selected: selected.includes(role) }}
          style={[styles.choice, selected.includes(role) && styles.choiceActive]} onPress={() => onChange(role)}>
          <Text style={styles.secondary}>{role}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

export function TeamPage({ title, back, search, setSearch, searchPlaceholder = 'Search teams or roles', loading = false, error, refresh, children }: {
  title: string; back?: boolean; search?: string; setSearch?: (value: string) => void;
  searchPlaceholder?: string; loading?: boolean; error?: string; refresh?: () => Promise<void>; children: React.ReactNode;
}) {
  const { theme } = useClutchTheme();
  const styles = useLinkingStyles();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <ClutchHeader title={title} showBack={back} showSearch={!!setSearch}
        searchPlaceholder={searchPlaceholder} searchValue={search} onSearchChange={setSearch} />
      <ScrollView keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
        contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: Math.max(40, insets.bottom + 16) }}
        refreshControl={refresh ? <RefreshControl refreshing={loading} onRefresh={() => void refresh()} /> : undefined}>
        {!refresh && loading && <ActivityIndicator color={theme.colors.primaryDark} />}
        {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
        {children}
      </ScrollView>
    </View>
  );
}

export function useTeamMutation(refresh?: () => Promise<void>) {
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  async function run(action: () => Promise<unknown>, success: string) {
    if (lock.current) return false;
    lock.current = true;
    setBusy(true);
    setMessage('');
    setError('');
    try {
      await action();
      setMessage(success);
      await refresh?.();
      return true;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not complete the action. Try again.');
      return false;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return { run, busy, error, message };
}

export function TeamStatus({ status }: { status: string }) {
  const styles = useLinkingStyles();
  return <Text style={styles.label}>{status.charAt(0).toUpperCase() + status.slice(1)}</Text>;
}
