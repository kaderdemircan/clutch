import Constants, { ExecutionEnvironment } from 'expo-constants';
import { randomUUID } from 'expo-crypto';
import * as Notifications from 'expo-notifications';
import { AndroidImportance, IosAuthorizationStatus } from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { getSupabase } from '@/lib/supabase';

export const supportsPush = (Platform.OS === 'android' || Platform.OS === 'ios')
  && Constants.executionEnvironment !== ExecutionEnvironment.StoreClient;
const storageKey = 'clutch.push.installation';
const projectId = Constants.easConfig?.projectId ?? Constants.expoConfig?.extra?.eas?.projectId;
let account: string | undefined;
let revision = 0;
let queue = Promise.resolve();
let installation: Promise<string> | undefined;

if (supportsPush) Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: !!account,
    shouldShowList: !!account,
    shouldPlaySound: !!account,
    shouldSetBadge: false,
  }),
});

export function setPushAccount(userId?: string) {
  if (account === userId) return;
  account = userId;
  revision += 1;
}

function installationId() {
  installation ??= (async () => {
    const saved = await SecureStore.getItemAsync(storageKey);
    if (saved) return saved;
    const id = randomUUID();
    await SecureStore.setItemAsync(storageKey, id);
    return id;
  })().catch((error) => {
    installation = undefined;
    throw error;
  });
  return installation;
}

function serialize(job: () => Promise<void>) {
  const task = queue.then(job);
  queue = task.catch(() => {});
  return task;
}

async function deviceRpc(action: 'register_clutch_push_device' | 'remove_clutch_push_device', args: object) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6500);
  try {
    const { error } = await getSupabase().rpc(action, args).abortSignal(controller.signal);
    if (error) throw new Error('Could not update this device. Check your connection and try again.');
  } finally {
    clearTimeout(timeout);
  }
}

export async function unlinkPushDevice(signingOut = false) {
  if (!supportsPush) return;
  revision += 1;
  if (signingOut) account = undefined;
  const id = await SecureStore.getItemAsync(storageKey);
  if (id) await serialize(() => deviceRpc('remove_clutch_push_device', { p_id: id }));
  Notifications.clearLastNotificationResponse();
  await Notifications.dismissAllNotificationsAsync().catch(() => {});
}

function authorized(status: Notifications.NotificationPermissionsStatus) {
  const ios = status.ios?.status;
  return status.granted || ios === IosAuthorizationStatus.PROVISIONAL
    || ios === IosAuthorizationStatus.EPHEMERAL;
}

export async function syncPushDevice(userId: string, ask = false, devicePushToken?: Notifications.DevicePushToken) {
  if (!supportsPush || account !== userId) return false;
  const version = revision;
  if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync('clutch-updates', {
    name: 'CLUTCH updates', importance: AndroidImportance.HIGH,
  });
  const current = await Notifications.getPermissionsAsync();
  const permission = !authorized(current) && ask && current.canAskAgain
    ? await Notifications.requestPermissionsAsync()
    : current;
  if (!authorized(permission)) {
    const id = await SecureStore.getItemAsync(storageKey);
    if (id && revision === version) await serialize(async () => {
      if (revision === version) await deviceRpc('remove_clutch_push_device', { p_id: id });
    });
    if (ask) throw new Error('Allow notifications for CLUTCH in your device settings.');
    return false;
  }

  if (!projectId) throw new Error('This build is missing the Expo project ID.');
  const id = await installationId();
  const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId, devicePushToken });
  let registered = false;
  await serialize(async () => {
    if (revision !== version || account !== userId) return;
    await deviceRpc('register_clutch_push_device', { p_id: id, p_token: token, p_platform: Platform.OS });
    registered = true;
  });
  return registered;
}

export function listenForPushToken(userId: string, onSync: (result: Promise<boolean>) => void) {
  return Notifications.addPushTokenListener((token) => onSync(syncPushDevice(userId, false, token)));
}

export function listenForPush(received: () => void, tapped: (noticeId: unknown) => void) {
  const handleTap = (response: Notifications.NotificationResponse) => {
    if (response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
    tapped(response.notification.request.content.data?.noticeId);
    Notifications.clearLastNotificationResponse();
  };
  const receiveSubscription = Notifications.addNotificationReceivedListener(received);
  const tapSubscription = Notifications.addNotificationResponseReceivedListener(handleTap);
  const response = Notifications.getLastNotificationResponse();
  if (response) handleTap(response);
  return () => {
    receiveSubscription.remove();
    tapSubscription.remove();
  };
}
