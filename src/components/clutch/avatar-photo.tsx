import { Image } from 'expo-image';
import { useMemo } from 'react';
import { StyleSheet } from 'react-native';

import { useAuth } from '@/context/auth-context';
import { avatarRequestHeaders } from '@/lib/profile-avatar';

export function AvatarPhoto({ uri }: { uri?: string | null }) {
  const { session } = useAuth();
  const userId = session?.user.id;
  const accessToken = session?.access_token;
  const source = useMemo(() => uri ? {
    uri,
    headers: userId && accessToken ? avatarRequestHeaders(uri, userId, accessToken) : undefined,
  } : null, [uri, userId, accessToken]);
  if (!source) return null;

  return (
    <Image
      key={source.uri}
      source={source}
      cachePolicy="memory"
      contentFit="cover"
      style={styles.photo}
    />
  );
}

const styles = StyleSheet.create({
  photo: { ...StyleSheet.absoluteFill, borderRadius: 999 },
});
