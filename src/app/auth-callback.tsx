import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';

import { useLinkingStyles } from '@/components/clutch/linking-styles';
import { TeamButton } from '@/components/clutch/team-ui';
import { useAuth } from '@/context/auth-context';
import { useClutchTheme } from '@/context/theme-context';

export default function AuthCallbackScreen() {
  const { code, flow, error, error_code: errorCode } = useLocalSearchParams();
  const { consumeAuthCode, isAuthenticated, needsPasswordReset } = useAuth();
  const { theme } = useClutchTheme();
  const styles = useLinkingStyles();
  const [result, setResult] = useState<{ code: string; succeeded: boolean }>();
  const valid = !error && !errorCode && typeof code === 'string' && !!code
    && (flow === 'confirmation' || flow === 'recovery');

  useEffect(() => {
    if (!valid) return;
    let active = true;
    void consumeAuthCode(code, flow).then(({ error: callbackError }) => {
      if (active) setResult({ code, succeeded: !callbackError });
    });
    return () => { active = false; };
  }, [code, consumeAuthCode, flow, valid]);

  const failed = !valid || (result && result.code === code && !result.succeeded);
  if (!failed && result?.code === code && result.succeeded && isAuthenticated) {
    return <Redirect href={needsPasswordReset ? '/reset-password' : '/(tabs)'} />;
  }

  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: 24, backgroundColor: theme.colors.background }}>
      <View style={styles.card}>
        <Text style={styles.title}>{failed ? 'Email Link Unavailable' : 'Checking Your Email Link'}</Text>
        {failed ? (
          <>
            <Text style={styles.description}>
              This link may have expired or been opened on a different device. Return to CLUTCH to try again.
            </Text>
            <TeamButton onPress={() => router.replace(
              needsPasswordReset ? '/reset-password' : isAuthenticated ? '/(tabs)' : '/login'
            )}>Return to CLUTCH</TeamButton>
          </>
        ) : <ActivityIndicator color={theme.colors.primaryDark} />}
      </View>
    </View>
  );
}
