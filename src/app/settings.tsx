import type { AppTheme } from '@/constants/theme';
import { type ThemePreference, useClutchTheme, useThemeStyles } from '@/context/theme-context';
import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import { useLinkingStyles } from '@/components/clutch/linking-styles';
import { TeamButton } from '@/components/clutch/team-ui';
import { ClutchHeader } from '@/components/clutch/header';
import { usePushSettings } from '@/context/push-context';
import { useAuth } from '@/context/auth-context';

export default function SettingsScreen() {
  const { theme, mode, preference, setPreference } = useClutchTheme();
  const styles = useThemeStyles(createStyles);
  const linkingStyles = useLinkingStyles();
  const { signOut } = useAuth();
  const [showLogout, setShowLogout] = useState(false);
  const [logoutPending, setLogoutPending] = useState(false);
  const [logoutError, setLogoutError] = useState('');
  const push = usePushSettings();
  function changeTheme(value: ThemePreference) {
    void setPreference(value).catch(() => {
      Alert.alert('Theme Preference', 'Your theme changed, but the preference could not be saved. Try again.');
    });
  }

  async function handleLogout() {
    if (logoutPending) return;
    setLogoutPending(true);
    setLogoutError('');
    try {
      await signOut();
      setShowLogout(false);
    } catch {
      setLogoutError('Could not log out. Please try again.');
    } finally {
      setLogoutPending(false);
    }
  }

  function closeLogout() {
    if (logoutPending) return;
    setLogoutError('');
    setShowLogout(false);
  }

  return (
    <View style={styles.container}>
      <ClutchHeader
        title="SETTINGS"
        showBack={true}
        showSearch={false}
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>
        <View style={styles.settingsCard}>
          {/* Language */}
          <TouchableOpacity
            style={styles.settingRow}
            onPress={() => Alert.alert('Language', 'Default app language is English (EN).')}
            activeOpacity={0.7}>
            <View style={styles.iconCircle}>
              <Ionicons name="globe-outline" size={20} color={theme.colors.primaryDark} />
            </View>
            <View style={styles.settingTextBox}>
              <Text style={styles.settingTitle}>Language</Text>
              <Text style={styles.settingDesc}>English (US)</Text>
            </View>
            <View style={styles.langPill}>
              <Text style={styles.langPillText}>EN</Text>
            </View>
          </TouchableOpacity>

          <View style={styles.settingRow}>
            <View style={styles.iconCircle}>
              <Ionicons name="notifications-outline" size={20} color={theme.colors.primaryDark} />
            </View>
            <View style={styles.settingTextBox}>
              <Text style={styles.settingTitle}>Push Notifications</Text>
              <Text style={styles.settingDesc}>{push.supported ? 'Device alerts across your signed-in devices' : 'Available in installed mobile builds'}</Text>
            </View>
            <Switch accessibilityLabel="Push Notifications"
              value={!!push.preferences?.enabled}
              disabled={!push.supported || !push.preferences || push.busy}
              onValueChange={(value) => void push.change('enabled', value)}
              trackColor={{ false: theme.colors.switchTrack, true: theme.colors.primaryDark }}
              thumbColor={theme.colors.onAccent} />
          </View>
          {!!push.preferences?.enabled && (
            <View style={{ padding: 12, gap: 8 }}>
              {!push.deviceReady && <TeamButton disabled={push.busy}
                onPress={() => void push.change('enabled', true)}>Enable on This Device</TeamButton>}
              {([
                ['teams', 'Team activity'], ['messages', 'Messages'],
                ['tournaments', 'Tournament updates'], ['coaching', 'Coaching updates'],
              ] as const).map(([key, label]) => (
                <View key={key} style={styles.settingRow}>
                  <Text style={styles.settingTitle}>{label}</Text>
                  <Switch accessibilityLabel={label} value={!!push.preferences?.[key]} disabled={push.busy}
                    onValueChange={(value) => void push.change(key, value)}
                    trackColor={{ false: theme.colors.switchTrack, true: theme.colors.primaryDark }}
                    thumbColor={theme.colors.onAccent} />
                </View>
              ))}
            </View>
          )}
          {!!push.error && <Text accessibilityRole="alert" style={linkingStyles.error}>{push.error}</Text>}
          {!!push.error && !push.preferences && <TeamButton disabled={push.busy} onPress={() => void push.retry()}>Retry Push Settings</TeamButton>}

          {/* Dark Mode */}
          <View style={styles.settingRow}>
            <View style={styles.iconCircle}>
              <Ionicons name="moon-outline" size={20} color={theme.colors.primaryDark} />
            </View>
            <View style={styles.settingTextBox}>
              <Text style={styles.settingTitle}>Dark Mode</Text>
              <Text style={styles.settingDesc}>{preference === 'system' ? 'Following your device appearance' : 'Custom app appearance'}</Text>
            </View>
            <Switch
              accessibilityLabel="Dark Mode"
              value={mode === 'dark'}
              onValueChange={(enabled) => changeTheme(enabled ? 'dark' : 'light')}
              trackColor={{
                false: theme.colors.switchTrack,
                true: theme.colors.primaryDark,
              }}
              thumbColor={theme.colors.onAccent}
            />
          </View>

          <View style={styles.settingRow}>
            <View style={styles.iconCircle}>
              <Ionicons name="phone-portrait-outline" size={20} color={theme.colors.primaryDark} />
            </View>
            <View style={styles.settingTextBox}>
              <Text style={styles.settingTitle}>Use System Theme</Text>
              <Text style={styles.settingDesc}>Match your device appearance</Text>
            </View>
            <Switch
              accessibilityLabel="Use System Theme"
              value={preference === 'system'}
              onValueChange={(enabled) => changeTheme(enabled ? 'system' : mode)}
              trackColor={{ false: theme.colors.switchTrack, true: theme.colors.button }}
              thumbColor={theme.colors.onAccent}
            />
          </View>

          {/* Privacy */}
          <TouchableOpacity
            style={styles.settingRow}
            onPress={() => Alert.alert('Privacy', 'Your match records and stats are protected under Clutch Privacy Policy.')}
            activeOpacity={0.7}>
            <View style={styles.iconCircle}>
              <Ionicons name="lock-closed-outline" size={20} color={theme.colors.primaryDark} />
            </View>
            <View style={styles.settingTextBox}>
              <Text style={styles.settingTitle}>Privacy & Security</Text>
              <Text style={styles.settingDesc}>Profile visibility & squad permissions</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={theme.colors.textMuted} />
          </TouchableOpacity>

          {/* Terms of Service */}
          <TouchableOpacity
            style={styles.settingRow}
            onPress={() => Alert.alert('Terms of Service', 'Clutch Esports Platform Rules and fair-play guidelines.')}
            activeOpacity={0.7}>
            <View style={styles.iconCircle}>
              <Ionicons name="document-text-outline" size={20} color={theme.colors.primaryDark} />
            </View>
            <View style={styles.settingTextBox}>
              <Text style={styles.settingTitle}>Terms of Service</Text>
              <Text style={styles.settingDesc}>Tournament rules & community conduct</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={theme.colors.textMuted} />
          </TouchableOpacity>

          {/* Help & Support */}
          <TouchableOpacity
            style={[styles.settingRow, styles.settingRowLast]}
            onPress={() => Alert.alert('Help & Support', 'Contact us via Discord or support ticket at support@clutch.gg.')}
            activeOpacity={0.7}>
            <View style={styles.iconCircle}>
              <Ionicons name="help-circle-outline" size={20} color={theme.colors.primaryDark} />
            </View>
            <View style={styles.settingTextBox}>
              <Text style={styles.settingTitle}>Help & Support</Text>
              <Text style={styles.settingDesc}>FAQ, bug reports, and contact team</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={theme.colors.textMuted} />
          </TouchableOpacity>
        </View>

        {/* Log out Button */}
        <TouchableOpacity
          style={styles.logoutButton}
          accessibilityRole="button"
          onPress={() => setShowLogout(true)}
          activeOpacity={0.8}>
          <Ionicons name="log-out-outline" size={18} color={theme.colors.danger} />
          <Text style={styles.logoutButtonText}>Log out →</Text>
        </TouchableOpacity>
      </ScrollView>
      <Modal transparent visible={showLogout} animationType="fade" onRequestClose={closeLogout}>
        <View style={{
          flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, backgroundColor: theme.colors.overlay,
        }}>
          <View accessibilityViewIsModal style={[linkingStyles.card, {
            backgroundColor: theme.colors.modal, width: '100%', maxWidth: 400,
          }]}>
            <Text style={linkingStyles.title}>Log Out</Text>
            <Text style={linkingStyles.description}>Are you sure you want to log out of CLUTCH?</Text>
            {!!logoutError && <Text accessibilityRole="alert" style={linkingStyles.error}>{logoutError}</Text>}
            {logoutPending && <ActivityIndicator color={theme.colors.primaryDark} />}
            <TeamButton disabled={logoutPending} onPress={() => void handleLogout()}>Log Out</TeamButton>
            <TeamButton disabled={logoutPending} onPress={closeLogout}>Cancel</TeamButton>
          </View>
        </View>
      </Modal>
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
  settingsCard: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.xl,
    borderWidth: 1.5,
    borderColor: theme.colors.cardBorder,
    overflow: 'hidden',
    marginBottom: 20,
    ...theme.shadows.retro,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.cardBorderLight,
  },
  settingRowLast: {
    borderBottomWidth: 0,
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: theme.colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  settingTextBox: {
    flex: 1,
  },
  settingTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: theme.colors.text,
  },
  settingDesc: {
    fontSize: 12,
    color: theme.colors.textMuted,
    marginTop: 2,
  },
  langPill: {
    backgroundColor: theme.colors.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.colors.cardBorder,
  },
  langPillText: {
    fontSize: 11,
    fontWeight: '800',
    color: theme.colors.primaryDark,
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.pill,
    borderWidth: 1.5,
    borderColor: theme.colors.danger,
    paddingVertical: 14,
    gap: 8,
    ...theme.shadows.retro,
  },
  logoutButtonText: {
    fontSize: 14,
    fontWeight: '800',
    color: theme.colors.danger,
    letterSpacing: 0.5,
  },
});
