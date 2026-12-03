import React, { useEffect } from 'react';
import { LogBox, Platform, StatusBar as RNStatusBar } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as NavigationBar from 'expo-navigation-bar';
import { SafeAreaProvider, initialWindowMetrics } from 'react-native-safe-area-context';
import { ThemeProvider, useTheme } from '../src/context/ThemeContext';
import { initNotifications, addNotificationResponseListener, handleIncomingSosAlert } from '../src/services/notificationService';
import { initSocket, onNewSos, isSelfSentSos } from '../src/services/socketService';
import { syncAllWidgets } from '../src/services/widgetService';
import { SosAlertModal } from '../src/components/SosAlertModal';
import '../src/widgets/registerWidgets';

LogBox.ignoreLogs([
  '`expo-notifications` functionality is not fully supported in Expo Go',
  'expo-notifications: Android Push notifications',
]);

function RootStack() {
  const { colors, isDark } = useTheme();
  const router = useRouter();

  useEffect(() => {
    // 0. Cấu hình Toàn màn hình (Full Screen): Ẩn hoàn toàn thanh trạng thái & thanh điều hướng hệ thống
    if (Platform.OS === 'android') {
      RNStatusBar.setHidden(true, 'none');
      NavigationBar.setVisibilityAsync('hidden').catch(() => {});
    }

    // 1. Khởi tạo Notification channels & xin quyền thông báo
    initNotifications().catch((err) => console.warn('Lỗi init notifications:', err));

    // 2. Đồng bộ các Widget màn hình chính khi khởi động app
    syncAllWidgets().catch((err) => console.warn('Lỗi sync widgets:', err));

    // 2.5 Lắng nghe tín hiệu SOS khẩn cấp realtime toàn cầu (Root Level)
    initSocket();
    const sosUnsub = onNewSos(async (alertData) => {
      try {
        
        if (isSelfSentSos(alertData)) {
          return;
        }
        await handleIncomingSosAlert(alertData);
      } catch (err) {
        console.warn('Lỗi xử lý SOS realtime tại Root:', err);
      }
    });

    // 3. Lắng nghe sự kiện người dùng bấm vào thanh thông báo đẩy an toàn
    const responseSubscription = addNotificationResponseListener((screen: string) => {
      switch (screen) {
        case 'grades':
          router.push('/(main)/grades');
          break;
        case 'schedule':
          router.push('/(main)/schedule');
          break;
        case 'sos':
          router.push('/(main)/sos');
          break;
        case 'home':
        default:
          router.push('/(main)/home');
          break;
      }
    });

    return () => {
      if (sosUnsub && typeof sosUnsub === 'function') {
        try {
          sosUnsub();
        } catch {}
      }
      if (responseSubscription && typeof responseSubscription.remove === 'function') {
        try {
          responseSubscription.remove();
        } catch {}
      }
    };
  }, [router]);

  return (
    <>
      <StatusBar hidden={true} />
      <Stack
        screenOptions={{
          headerShown: false,
          animation: 'none',
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(main)" />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <ThemeProvider>
        <RootStack />
        <SosAlertModal />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}