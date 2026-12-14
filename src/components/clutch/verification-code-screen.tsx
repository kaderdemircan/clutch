import { useClutchTheme } from '@/context/theme-context';
import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Text, TextInput, TouchableOpacity, View } from 'react-native';

import { useLinkingStyles } from '@/components/clutch/linking-styles';

type Props = {
  gameName: string;
  icon: keyof typeof Ionicons.glyphMap;
  email: string;
  initialResendAt: number;
  onVerify: (code: string) => Promise<void>;
  onResend: () => Promise<number>;
  onChangeEmail: () => void;
  onBusy: (busy: boolean) => void;
};

export function VerificationCodeScreen({
  gameName, icon, email, initialResendAt, onVerify, onResend, onChangeEmail, onBusy,
}: Props) {
  const { theme } = useClutchTheme();
  const styles = useLinkingStyles();
  const [code, setCode] = useState('');
  const [resendAt, setResendAt] = useState(initialResendAt);
  const [seconds, setSeconds] = useState(() => Math.max(0, Math.ceil((initialResendAt - Date.now()) / 1000)));
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState<'verify' | 'resend'>();
  const busy = useRef(false);
  const [mailbox, domain] = email.split('@');
  useEffect(() => {
    const tick = () => setSeconds(Math.max(0, Math.ceil((resendAt - Date.now()) / 1000)));
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [resendAt]);

  async function submit(action: 'verify' | 'resend') {
    if (busy.current || (action === 'resend' && Date.now() < resendAt)) return;
    setError('');
    setStatus('');
    if (action === 'verify' && !/^\d{6}$/.test(code)) {
      setError('Enter the six-digit code from your email.');
      return;
    }
    busy.current = true;
    onBusy(true);
    setPending(action);
    try {
      if (action === 'verify') {
        await onVerify(code);
      } else {
        setResendAt(await onResend());
        setCode('');
        setStatus('A new code was sent.');
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Please try again.');
      if (cause instanceof Error && 'retryAfter' in cause && typeof cause.retryAfter === 'number' && cause.retryAfter > 0) {
        setResendAt(Date.now() + cause.retryAfter * 1000);
      }
    } finally {
      busy.current = false;
      setPending(undefined);
      onBusy(false);
    }
  }

  return (
    <View style={styles.card}>
      <View style={styles.gameHeading}>
        <Ionicons name={icon} size={24} color={theme.colors.primary} />
        <Text style={styles.label}>{gameName}</Text>
      </View>
      <Text style={styles.title}>Verify Your Email</Text>
      <Text style={styles.description}>Enter the six-digit code sent to {mailbox[0]}•••@{domain}. It expires in 10 minutes.</Text>
      <Text style={styles.label}>Verification code</Text>
      <View>
        <View style={styles.codeSlots} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {Array.from({ length: 6 }, (_, index) => (
            <View key={index} style={[styles.codeSlot, index === code.length && styles.codeSlotActive]}>
              <Text style={styles.codeDigit}>{code[index] ?? ''}</Text>
            </View>
          ))}
        </View>
        <TextInput
          accessibilityLabel="Verification code"
          style={styles.codeInput}
          value={code}
          onChangeText={(value) => setCode(value.replace(/\D/g, '').slice(0, 6))}
          keyboardType="number-pad"
          autoComplete="one-time-code"
          autoFocus
          editable={!pending}
        />
      </View>
      {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
      {!!status && <Text accessibilityLiveRegion="polite" style={styles.description}>{status}</Text>}
      <TouchableOpacity accessibilityRole="button" style={[styles.button, pending && styles.disabled]}
        disabled={!!pending} onPress={() => void submit('verify')}>
        {pending === 'verify' ? <ActivityIndicator color={theme.colors.onAccent} /> : <Text style={styles.buttonText}>Verify &amp; Connect</Text>}
      </TouchableOpacity>
      <TouchableOpacity accessibilityRole="button" disabled={!!pending || seconds > 0}
        style={(!!pending || seconds > 0) && styles.disabled} onPress={() => void submit('resend')}>
        <Text style={styles.secondary}>
          {pending === 'resend' ? 'Sending code…' : seconds > 0 ? `Resend available in ${seconds}s` : 'Resend Code'}
        </Text>
      </TouchableOpacity>
      <TouchableOpacity accessibilityRole="button" disabled={!!pending} onPress={onChangeEmail}>
        <Text style={styles.secondary}>Change Email</Text>
      </TouchableOpacity>
    </View>
  );
}
