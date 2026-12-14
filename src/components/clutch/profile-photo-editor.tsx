import type { AppTheme } from '@/constants/theme';
import { useClutchTheme, useThemeStyles } from '@/context/theme-context';
import { Ionicons } from '@expo/vector-icons';
import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { launchImageLibraryAsync } from 'expo-image-picker';
import { useRef, useState } from 'react';
import { ActivityIndicator, Modal, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { useLinkingStyles } from '@/components/clutch/linking-styles';
import { useAuth } from '@/context/auth-context';

async function preparePhoto(uri: string, width: number, height: number) {
  const editor = ImageManipulator.manipulate(uri);
  let image: Awaited<ReturnType<typeof editor.renderAsync>> | undefined;
  let savedUri: string | undefined;
  try {
    const size = Math.min(width, height);
    if (size > 0 && width !== height) {
      editor.crop({
        originX: Math.floor((width - size) / 2),
        originY: Math.floor((height - size) / 2),
        width: size,
        height: size,
      });
    }
    editor.resize({ width: Math.min(size || 512, 512) });
    image = await editor.renderAsync();
    savedUri = (await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 })).uri;
    return Platform.OS === 'web'
      ? await (await fetch(savedUri)).arrayBuffer()
      : await new File(savedUri).arrayBuffer();
  } finally {
    image?.release();
    editor.release();
    if (Platform.OS === 'web') {
      if (savedUri?.startsWith('blob:')) URL.revokeObjectURL(savedUri);
      if (uri.startsWith('blob:')) URL.revokeObjectURL(uri);
    }
  }
}

export function ProfilePhotoEditor() {
  const { theme } = useClutchTheme();
  const styles = useThemeStyles(createStyles);
  const linkingStyles = useLinkingStyles();
  const { session, user, updateAvatar } = useAuth();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef(false);

  if (!session || session.user.id !== user?.id) return null;

  async function changePhoto(remove: boolean) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError('');
    try {
      if (remove) {
        await updateAvatar(null);
      } else {
        const selection = await launchImageLibraryAsync({
          mediaTypes: ['images'],
          allowsEditing: true,
          aspect: [1, 1],
        });
        if (selection.canceled) return;

        const { uri, width, height } = selection.assets[0];
        await updateAvatar(await preparePhoto(uri, width, height));
      }
      setOpen(false);
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : '';
      setError(/bucket not found/i.test(message)
        ? 'Photo storage is not available yet.'
        : 'Could not update the profile photo. Please try again.');
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return (
    <>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel="Edit profile photo"
        hitSlop={8}
        onPress={() => { setError(''); setOpen(true); }}
        style={styles.camera}>
        <Ionicons name="camera" size={13} color={theme.colors.onAccent} />
      </TouchableOpacity>
      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => { if (!busy) setOpen(false); }}>
        <View style={styles.backdrop}>
          <View style={[linkingStyles.card, styles.dialog]} accessibilityViewIsModal>
            <Text accessibilityRole="header" style={linkingStyles.title}>Profile photo</Text>
            {!!error && <Text accessibilityRole="alert" style={linkingStyles.error}>{error}</Text>}
            {busy && <ActivityIndicator accessibilityLabel="Updating photo" color={theme.colors.primaryDark} />}
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityState={{ disabled: busy, busy }}
              disabled={busy}
              onPress={() => void changePhoto(false)}
              style={linkingStyles.button}>
              <Text style={linkingStyles.buttonText}>Choose from gallery</Text>
            </TouchableOpacity>
            {!!user.avatarUrl && (
              <TouchableOpacity
                accessibilityRole="button"
                disabled={busy}
                onPress={() => void changePhoto(true)}
                style={styles.action}>
                <Text style={linkingStyles.error}>Remove photo</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              accessibilityRole="button"
              disabled={busy}
              onPress={() => setOpen(false)}
              style={styles.action}>
              <Text style={linkingStyles.secondary}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </>
  );
}

const createStyles = (theme: AppTheme) => StyleSheet.create({
  camera: {
    position: 'absolute', right: -4, bottom: -4, width: 26, height: 26,
    borderRadius: 13, borderWidth: 2, borderColor: theme.colors.card,
    backgroundColor: theme.colors.button, alignItems: 'center', justifyContent: 'center',
  },
  backdrop: {
    flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20,
    backgroundColor: theme.colors.overlay,
  },
  dialog: { width: '100%', maxWidth: 400, backgroundColor: theme.colors.modal },
  action: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
