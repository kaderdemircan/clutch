import type { AppTheme } from '@/constants/theme';
import { useClutchTheme, useThemeStyles } from '@/context/theme-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { ClutchHeader } from '@/components/clutch/header';
import { useLinkingStyles } from '@/components/clutch/linking-styles';

export default function PaymentsScreen() {
  const { theme } = useClutchTheme();
  const styles = useThemeStyles(createStyles);
  const linkingStyles = useLinkingStyles();
  return (
    <View style={styles.container}>
      <ClutchHeader
        title="PAYMENTS"
        showBack
        onBack={() => router.canGoBack() ? router.back() : router.replace('/(tabs)/profile')}
        showSearch={false}
      />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={linkingStyles.card}>
          <Ionicons name="card-outline" size={26} color={theme.colors.primaryDark} />
          <Text accessibilityRole="header" style={linkingStyles.title}>Payments &amp; Subscriptions</Text>
          <Text style={linkingStyles.description}>
            Payments and subscriptions are currently unavailable in CLUTCH.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const createStyles = (theme: AppTheme) => StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },
  content: { padding: 16, paddingBottom: 32 },
});
