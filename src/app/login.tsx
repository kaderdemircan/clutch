import type { AppTheme } from '@/constants/theme';
import { useClutchTheme, useThemeStyles } from '@/context/theme-context';
import { Ionicons } from '@expo/vector-icons';
import { type ComponentRef, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  type LayoutChangeEvent,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { type SupportedGame, useAuth } from '@/context/auth-context';
import { gameFilterOptions } from '@/components/clutch/filter-bar';
import { useLinkingStyles } from '@/components/clutch/linking-styles';
import { authMessage, isValidEmail, MIN_PASSWORD_LENGTH } from '@/lib/auth';

export default function LoginScreen() {
  const { theme } = useClutchTheme();
  const styles = useThemeStyles(createStyles);
  const linkingStyles = useLinkingStyles();
  const insets = useSafeAreaInsets();
  const { signIn, signUp, resetPassword } = useAuth();
  const scrollViewRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const scrollOffset = useRef(0);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [isRegister, setIsRegister] = useState(false);
  const [game, setGame] = useState<SupportedGame>();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ message: string; error: boolean }>();

  // Android can focus the input before the keyboard reduces the scroll viewport.
  const keepFocusedFieldVisible = (event: LayoutChangeEvent) => {
    const scrollView = scrollViewRef.current;
    const focusedInput = TextInput.State.currentlyFocusedInput();
    const content = scrollView?.getInnerViewRef();
    if (!Keyboard.isVisible() || !scrollView || !focusedInput || !content) return;

    const viewportHeight = event.nativeEvent.layout.height;
    focusedInput.measureLayout(content, (_x, y, _width, height) => {
      if (TextInput.State.currentlyFocusedInput() !== focusedInput || !Keyboard.isVisible()) return;

      const offset = y + height + 16 - viewportHeight;
      if (offset > scrollOffset.current) {
        scrollView.scrollTo({ y: offset, animated: true });
      }
    });
  };

  const submission = useRef(false);

  async function submit(action: () => Promise<void>) {
    if (submission.current) return;
    submission.current = true;
    setIsSubmitting(true);
    setFeedback(undefined);
    try {
      await action();
    } finally {
      submission.current = false;
      setIsSubmitting(false);
    }
  }

  const handleAuth = () => {
    if (submission.current) return;
    const address = email.trim();
    if (!isValidEmail(address)) {
      setFeedback({ error: true, message: 'Enter a valid email address.' });
      return;
    }
    if (!password || (isRegister && password.length < MIN_PASSWORD_LENGTH)) {
      setFeedback({ error: true, message: isRegister
        ? `Use at least ${MIN_PASSWORD_LENGTH} characters.` : 'Enter your password.' });
      return;
    }

    if (isRegister) {
      if (!game) {
        setFeedback({ error: true, message: 'Choose MLBB, LoL or Valorant to create your account.' });
        return;
      }
      void submit(async () => {
        const { error, needsEmailConfirmation } = await signUp(address, password, username.trim() || undefined, game);
        if (error) {
          setFeedback({ error: true, message: authMessage(error) });
        } else if (needsEmailConfirmation) {
          setIsRegister(false);
          setPassword('');
          setFeedback({ error: false, message: 'Check your inbox. If confirmation is needed, open the email link on this device to finish signing up.' });
        }
      });
    } else {
      void submit(async () => {
        const { error } = await signIn(address, password);
        if (error) setFeedback({ error: true, message: authMessage(error) });
      });
    }
  };

  const handleForgotPassword = () => {
    if (submission.current) return;
    const address = email.trim();
    if (!isValidEmail(address)) {
      setFeedback({ error: true, message: 'Enter your account email above, then tap Forgot password.' });
      return;
    }
    void submit(async () => {
      const { error } = await resetPassword(address);
      if (error) {
        setFeedback({ error: true, message: authMessage(error) });
      } else {
        setFeedback({ error: false, message: 'Check your inbox. If an account exists for this address, open the password reset link on this device.' });
      }
    });
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'android' ? 'padding' : undefined}
      style={styles.container}>
      <View style={[styles.innerContainer, { paddingTop: insets.top + 20 }]}>
        {/* Background Star Ornaments */}
        <View style={[styles.starOrnament, styles.starTopRight]}>
          <Ionicons name="sparkles" size={54} color="rgba(255, 92, 157, 0.25)" />
        </View>
        <View style={[styles.starOrnament, styles.starBottomLeft]}>
          <Ionicons name="sparkles" size={72} color="rgba(255, 92, 157, 0.2)" />
        </View>

        <ScrollView
          ref={scrollViewRef}
          automaticallyAdjustKeyboardInsets
          contentContainerStyle={styles.scrollContent}
          onLayout={Platform.OS === 'android' ? keepFocusedFieldVisible : undefined}
          onScroll={Platform.OS === 'android' ? (event) => {
            scrollOffset.current = event.nativeEvent.contentOffset.y;
          } : undefined}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          {/* Brand Header */}
          <View style={styles.brandContainer}>
            <View style={styles.logoBadge}>
              <Ionicons name="star" size={24} color={theme.colors.primaryDark} />
            </View>
            <Text style={styles.brandTitle}>CLUTCH</Text>
            <Text style={styles.welcomeSubtitle}>
              {isRegister ? 'Join the squad, player.' : 'Welcome, player.'}
            </Text>
            <Text style={styles.mottoText}>Analyze. Adapt. Dominate.</Text>
          </View>

          {/* Social Auth Buttons */}
          <View style={styles.socialButtonsContainer}>
            <TouchableOpacity
              style={styles.socialButton}
              accessibilityRole="button"
              accessibilityState={{ disabled: true }}
              disabled>
              <Ionicons name="logo-google" size={18} color="#EA4335" />
              <Text style={styles.socialButtonText}>Google · Coming Soon</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.socialButton}
              accessibilityRole="button"
              accessibilityState={{ disabled: true }}
              disabled>
              <Ionicons name="logo-discord" size={18} color="#5865F2" />
              <Text style={styles.socialButtonText}>Discord · Coming Soon</Text>
            </TouchableOpacity>
          </View>

          {/* Or Divider */}
          <View style={styles.dividerRow}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>or continue with email</Text>
            <View style={styles.dividerLine} />
          </View>

          {/* Form Inputs */}
          <View style={styles.formContainer}>
            {/* Optional Player Username (Only in Register mode) */}
            {isRegister && (
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Select a Game</Text>
                <View style={linkingStyles.choiceRow}>
                  {gameFilterOptions.map((option) => (
                    <TouchableOpacity key={option.value} accessibilityRole="button"
                      accessibilityState={{ selected: game === option.value }}
                      disabled={isSubmitting} onPress={() => setGame(option.value)}
                      style={[linkingStyles.choice, game === option.value && linkingStyles.choiceActive]}>
                      <Text style={linkingStyles.secondary}>{option.label}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <Text style={styles.inputLabel}>Player Tag / Username (Optional)</Text>
                <View style={styles.inputWrapper}>
                  <Ionicons
                    name="person-outline"
                    size={18}
                    color={theme.colors.textMuted}
                    style={styles.inputIcon}
                  />
                  <TextInput
                    style={styles.textInput}
                    placeholder="e.g. NeonClutch"
                    placeholderTextColor={theme.colors.textMuted}
                    value={username}
                    onChangeText={setUsername}
                    autoCapitalize="none"
                    editable={!isSubmitting}
                  />
                </View>
              </View>
            )}

            {/* Email Input */}
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Email</Text>
              <View style={styles.inputWrapper}>
                <Ionicons
                  name="mail-outline"
                  size={18}
                  color={theme.colors.textMuted}
                  style={styles.inputIcon}
                />
                <TextInput
                  style={styles.textInput}
                  placeholder="player@clutch.gg"
                  placeholderTextColor={theme.colors.textMuted}
                  value={email}
                  onChangeText={setEmail}
                  accessibilityLabel="Email"
                  autoComplete="email"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  editable={!isSubmitting}
                />
              </View>
            </View>

            {/* Password Input */}
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Password</Text>
              <View style={styles.inputWrapper}>
                <Ionicons
                  name="lock-closed-outline"
                  size={18}
                  color={theme.colors.textMuted}
                  style={styles.inputIcon}
                />
                <TextInput
                  style={styles.textInput}
                  accessibilityLabel="Password"
                  autoComplete={isRegister ? "new-password" : "current-password"}
                  placeholder={isRegister ? `Min. ${MIN_PASSWORD_LENGTH} characters` : "Enter your password"}
                  placeholderTextColor={theme.colors.textMuted}
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry
                  onSubmitEditing={handleAuth}
                  autoCapitalize="none"
                  editable={!isSubmitting}
                />
              </View>
            </View>

            {/* Forgot password */}
            {!isRegister && (
              <TouchableOpacity
                style={styles.forgotPassButton}
                onPress={handleForgotPassword}
                disabled={isSubmitting}
                activeOpacity={0.7}>
                <Text style={styles.forgotPassText}>Forgot password?</Text>
              </TouchableOpacity>
            )}

            {feedback && (
              <Text
                accessibilityRole={feedback.error ? 'alert' : undefined}
                accessibilityLiveRegion="polite"
                style={feedback.error ? linkingStyles.error : linkingStyles.description}>
                {feedback.message}
              </Text>
            )}

            {/* Action Button */}
            <TouchableOpacity
              style={[styles.loginButton, isSubmitting && styles.buttonDisabled]}
              onPress={handleAuth}
              activeOpacity={0.8}
              disabled={isSubmitting}>
              {isSubmitting ? (
                <ActivityIndicator color={theme.colors.onAccent} />
              ) : (
                <Text style={styles.loginButtonText}>
                  {isRegister ? 'CREATE ACCOUNT' : 'LOGIN'}
                </Text>
              )}
            </TouchableOpacity>

            {/* Toggle Register / Login */}
            <TouchableOpacity
              style={styles.toggleRegisterButton}
              onPress={() => {
                setIsRegister((prev) => !prev);
                setFeedback(undefined);
              }}
              disabled={isSubmitting}
              activeOpacity={0.7}>
              <Text style={styles.toggleRegisterText}>
                {isRegister ? (
                  <>
                    Already have an account? <Text style={styles.linkBold}>Login</Text>
                  </>
                ) : (
                  <>
                    Don&apos;t have an account? <Text style={styles.linkBold}>Register</Text>
                  </>
                )}
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}

const createStyles = (theme: AppTheme) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  innerContainer: {
    flex: 1,
  },
  starOrnament: {
    position: 'absolute',
    zIndex: 0,
  },
  starTopRight: {
    top: 40,
    right: 20,
  },
  starBottomLeft: {
    bottom: 60,
    left: -10,
  },
  scrollContent: {
    padding: 24,
    paddingBottom: 40,
    zIndex: 1,
  },
  brandContainer: {
    alignItems: 'center',
    marginBottom: 28,
  },
  logoBadge: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: theme.colors.primaryLight,
    borderWidth: 2,
    borderColor: theme.colors.cardBorder,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
    ...theme.shadows.retro,
  },
  brandTitle: {
    fontSize: 34,
    fontWeight: '900',
    color: theme.colors.primaryDark,
    letterSpacing: 2,
  },
  welcomeSubtitle: {
    fontSize: 18,
    fontWeight: '700',
    color: theme.colors.text,
    marginTop: 4,
  },
  mottoText: {
    fontSize: 13,
    fontWeight: '600',
    color: theme.colors.textMuted,
    marginTop: 2,
  },
  socialButtonsContainer: {
    gap: 12,
    marginBottom: 20,
  },
  socialButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.pill,
    borderWidth: 1.5,
    borderColor: theme.colors.cardBorder,
    paddingVertical: 12,
    gap: 10,
    ...theme.shadows.retro,
  },
  socialButtonText: {
    fontSize: 14,
    fontWeight: '800',
    color: theme.colors.text,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 14,
    gap: 10,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: theme.colors.divider,
  },
  dividerText: {
    fontSize: 12,
    color: theme.colors.textMuted,
    fontWeight: '600',
  },
  formContainer: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.xl,
    padding: 20,
    borderWidth: 1.5,
    borderColor: theme.colors.cardBorder,
    ...theme.shadows.retro,
  },
  inputGroup: {
    marginBottom: 14,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '800',
    color: theme.colors.text,
    marginBottom: 6,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.input,
    borderWidth: 1,
    borderColor: theme.colors.cardBorderLight,
    borderRadius: theme.radius.md,
    paddingHorizontal: 12,
    height: 46,
  },
  inputIcon: {
    marginRight: 8,
  },
  textInput: {
    flex: 1,
    fontSize: 14,
    color: theme.colors.text,
    fontWeight: '600',
  },
  forgotPassButton: {
    alignSelf: 'flex-start',
    marginBottom: 16,
  },
  forgotPassText: {
    fontSize: 13,
    fontWeight: '700',
    color: theme.colors.secondary,
  },
  loginButton: {
    backgroundColor: theme.colors.button,
    borderRadius: theme.radius.pill,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    ...theme.shadows.subtle,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  loginButtonText: {
    fontSize: 15,
    fontWeight: '900',
    color: theme.colors.onAccent,
    letterSpacing: 1,
  },
  toggleRegisterButton: {
    marginTop: 16,
    alignItems: 'center',
  },
  toggleRegisterText: {
    fontSize: 13,
    color: theme.colors.textSecondary,
    fontWeight: '500',
  },
  linkBold: {
    fontWeight: '800',
    color: theme.colors.secondary,
  },
});
