import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { View, StyleSheet, Platform } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { 
  supabase,
  initSqliteDb,
  syncRemoteToLocal,
  setupRealtimeSync,
  clearNotifications, 
  registerForPushNotificationsAsync,
  addNotificationReceivedListener,
  addNotificationResponseReceivedListener 
} from '@music-app/supabase';
import { useAuthStore } from '@music-app/store';
import * as Notifications from 'expo-notifications';
import { StatusBar } from 'expo-status-bar';
import '../global.css';

import { useColorScheme } from 'nativewind';
import { useThemeStore } from '@music-app/store';
import CameraOverlay from '../components/CameraOverlay';
import GlobalUploadProgress from '../components/ui/GlobalUploadProgress';

try {
  (StyleSheet as any).setFlag?.('darkMode', 'class');
} catch (e) {}

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const { colorScheme, setColorScheme } = useColorScheme();
  const themeMode = useThemeStore((state) => state.themeMode);
  const [appIsReady, setAppIsReady] = useState(false);
  const { setUser, setLoading } = useAuthStore();

  useEffect(() => {
    if (themeMode === 'auto') {
      setColorScheme('system');
    } else {
      setColorScheme(themeMode);
    }
  }, [themeMode, setColorScheme]);

  useEffect(() => {
    let authSubscription: { unsubscribe: () => void } | null = null;
    let realtimeUnsubscribe: (() => void) | null = null;

    async function prepare() {
      try {
        await initSqliteDb();

        realtimeUnsubscribe = setupRealtimeSync();

        const delayPromise = new Promise(resolve => setTimeout(resolve, 2500));

        const authPromise = new Promise<void>(async (resolve) => {
 
          const { data: { session } } = await supabase.auth.getSession();

          const mappedUser = session?.user ? { ...session.user, uid: session.user.id } : null;
          setUser(mappedUser as any);
          setLoading(false);

          if (session?.user?.id) {
            syncRemoteToLocal(session.user.id).catch((e) => console.error('Initial sync failed:', e));
          }

          const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, newSession) => {
            const newMappedUser = newSession?.user ? { ...newSession.user, uid: newSession.user.id } : null;
            setUser(newMappedUser as any);
            setLoading(false);
            if (newSession?.user?.id) {
              syncRemoteToLocal(newSession.user.id).catch((e) => console.error('Auth state sync failed:', e));
            }
          });

          authSubscription = subscription;
          resolve();
        });

        await Promise.all([authPromise, delayPromise]);
        setAppIsReady(true);
      } catch (e) {
        console.warn('Error during app layout prepare:', e);
        setAppIsReady(true);
      }
    }

    prepare();

    return () => {
      if (authSubscription) {
        authSubscription.unsubscribe();
      }
      if (realtimeUnsubscribe) {
        realtimeUnsubscribe();
      }
    };
  }, [setUser, setLoading]);

  useEffect(() => {
    if (appIsReady) {
      SplashScreen.hideAsync();
      clearNotifications();

      registerForPushNotificationsAsync().then(token => {
        if (token) {
          console.log('--- EXPO PUSH TOKEN ---');
          console.log(token);
          console.log('-----------------------');
        }
      });

      const notificationListener = addNotificationReceivedListener(notification => {
        console.log('Notification Received (Foreground):', notification);
      });

      const responseListener = addNotificationResponseReceivedListener(response => {
        console.log('Notification Response:', response);
        const url = response.notification.request.content.data?.url;
        if (url) {
          console.log('Deep Linking to:', url);
        }
      });

      return () => {
        notificationListener.remove();
        responseListener.remove();
      };
    }
  }, [appIsReady]);

  if (!appIsReady) {
    return null;
  }

  return (
    <SafeAreaProvider>
      <View style={styles.rootContainer}>
        <StatusBar style="light" />
        <View style={Platform.OS === 'web' ? styles.webWrapper : { flex: 1 }}>
          <Stack screenOptions={{ headerShown: false }}>
            <Stack.Screen name="index" />
            <Stack.Screen name="(auth)" />
            <Stack.Screen name="(tabs)" />
            <Stack.Screen 
              name="notation/add" 
              options={{ 
                presentation: 'modal',
                animation: 'slide_from_bottom',
              }} 
            />
            <Stack.Screen 
              name="modules/create" 
              options={{ 
                presentation: 'modal',
                animation: 'slide_from_bottom',
              }} 
            />
            <Stack.Screen name="modules/[id]" />
            <Stack.Screen 
              name="class/[assignmentId]" 
              options={{ 
                animation: 'slide_from_right',
              }} 
            />
          </Stack>
        </View>
        <CameraOverlay />
        <GlobalUploadProgress />
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  rootContainer: {
    flex: 1,
    backgroundColor: '#000',
  },
  webWrapper: {
    flex: 1,
    maxWidth: '100%',
    width: '100%',
    backgroundColor: '#000',
  }
});
