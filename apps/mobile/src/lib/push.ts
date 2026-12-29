import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { api } from './api';

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldPlaySound: true, shouldSetBadge: true, shouldShowBanner: true, shouldShowList: true }),
  });
}

/** Asks once for permission and tells the server where to send pushes. The in-app list works without it. */
export async function registerPush() {
  if (Platform.OS === 'web') return;
  const projectId = Constants.expoConfig?.extra?.eas?.projectId as string | undefined;
  if (!projectId) return;
  try {
    // Android shows the question only after a channel exists.
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', { name: 'Sportex', importance: Notifications.AndroidImportance.DEFAULT });
    }
    const { granted } = await Notifications.requestPermissionsAsync();
    if (!granted) return;
    const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
    await api.post('/notifications/push-token', { token: data, platform: Platform.OS });
  } catch {
    // Push is an extra. Everything also arrives in the notifications list.
  }
}

/** Calls back with the address inside a push that the member tapped. */
export function onPushTap(open: (link: string) => void) {
  if (Platform.OS === 'web') return () => {};
  const read = (r: Notifications.NotificationResponse | null) => {
    const link = r?.notification.request.content.data?.deepLink;
    if (typeof link === 'string' && link.startsWith('/')) open(link);
  };
  const sub = Notifications.addNotificationResponseReceivedListener(read);
  read(Notifications.getLastNotificationResponse());
  return () => sub.remove();
}
