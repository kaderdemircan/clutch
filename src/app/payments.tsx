import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { ClutchHeader } from '@/components/clutch/header';
import { linkingStyles } from '@/components/clutch/linking-styles';
import { ClutchTheme } from '@/constants/theme';

export default function PaymentsScreen() {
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
          <Ionicons name="card-outline" size={26} color={ClutchTheme.colors.primaryDark} />
          <Text accessibilityRole="header" style={linkingStyles.title}>Payments &amp; Subscriptions</Text>
          <Text style={linkingStyles.description}>
            Payments and subscriptions are currently unavailable in CLUTCH.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: ClutchTheme.colors.background },
  content: { padding: 16, paddingBottom: 32 },
});
