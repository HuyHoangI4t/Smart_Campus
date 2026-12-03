import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  Image,
  Animated,
  Easing,
  ActivityIndicator,
  StyleSheet,
  StatusBar,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';

const PROGRESS_TRACK_WIDTH = 176;
const PROGRESS_BEAM_WIDTH = 68;

export default function Index() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [loadingText, setLoadingText] = useState('Đang khởi tạo hệ thống...');

  // Entrance & exit animations
  const screenFade = useRef(new Animated.Value(1)).current;
  const logoScale = useRef(new Animated.Value(0.88)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const contentTranslateY = useRef(new Animated.Value(12)).current;
  const contentOpacity = useRef(new Animated.Value(0)).current;

  // Ambient loop animations (ripple halo + indeterminate shimmer beam)
  const rippleProgress = useRef(new Animated.Value(0)).current;
  const shimmerProgress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(logoOpacity, {
        toValue: 1,
        duration: 460,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.spring(logoScale, {
        toValue: 1,
        friction: 7,
        tension: 48,
        useNativeDriver: true,
      }),
      Animated.timing(contentOpacity, {
        toValue: 1,
        duration: 520,
        delay: 140,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(contentTranslateY, {
        toValue: 0,
        duration: 520,
        delay: 140,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();

    const rippleLoop = Animated.loop(
      Animated.timing(rippleProgress, {
        toValue: 1,
        duration: 2400,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      })
    );
    rippleLoop.start();

    const shimmerLoop = Animated.loop(
      Animated.timing(shimmerProgress, {
        toValue: 1,
        duration: 1250,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: true,
      })
    );
    shimmerLoop.start();

    const statusTimer = setTimeout(() => {
      setLoadingText('Đang kiểm tra phiên đăng nhập...');
    }, 450);

    let isMounted = true;
    const checkAuthSession = async () => {
      const startTime = Date.now();
      let targetRoute: '/(main)/home' | '/(auth)' = '/(auth)';

      try {
        const [token, userStr] = await Promise.all([
          AsyncStorage.getItem('@auth_token'),
          AsyncStorage.getItem('@auth_user'),
        ]);

        if (userStr) {
          const user = JSON.parse(userStr);
          if ((user?.mssv && user.mssv !== 'guest') || token) {
            targetRoute = '/(main)/home';
          }
        }
      } catch (err) {
        console.warn('Lỗi kiểm tra phiên làm việc:', err);
      }

      const elapsed = Date.now() - startTime;
      const minDisplayMs = 950;
      if (elapsed < minDisplayMs) {
        await new Promise((r) => setTimeout(r, minDisplayMs - elapsed));
      }

      if (!isMounted) return;

      Animated.timing(screenFade, {
        toValue: 0,
        duration: 180,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }).start(() => {
        if (isMounted) {
          router.replace(targetRoute);
        }
      });
    };

    checkAuthSession();

    return () => {
      isMounted = false;
      rippleLoop.stop();
      shimmerLoop.stop();
      clearTimeout(statusTimer);
    };
  }, [
    contentOpacity,
    contentTranslateY,
    logoOpacity,
    logoScale,
    rippleProgress,
    router,
    screenFade,
    shimmerProgress,
  ]);

  const rippleScale = rippleProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.48],
  });
  const rippleOpacity = rippleProgress.interpolate({
    inputRange: [0, 0.25, 1],
    outputRange: [0, 0.36, 0],
  });
  const shimmerTranslateX = shimmerProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [-PROGRESS_BEAM_WIDTH, PROGRESS_TRACK_WIDTH],
  });

  return (
    <Animated.View style={[styles.container, { opacity: screenFade }]}>
      <StatusBar hidden={true} />

      {/* Ảnh khuôn viên ĐH Tây Nguyên mờ nhẹ tạo chiều sâu thực tế */}
      <Image
        source={require('../assets/images/images.jpg')}
        style={styles.backdropImage}
        resizeMode="cover"
      />

      {/* Lớp phủ chuyển sắc Deep Sapphire hiện đại */}
      <LinearGradient
        colors={[
          'rgba(6, 13, 34, 0.90)',
          'rgba(13, 31, 82, 0.80)',
          'rgba(10, 22, 58, 0.94)',
          '#050B1D',
        ]}
        locations={[0, 0.36, 0.72, 1]}
        style={StyleSheet.absoluteFillObject}
      />

      {/* Điểm nhấn ánh sáng tinh tế ở phần đỉnh */}
      <LinearGradient
        colors={['rgba(59, 130, 246, 0.22)', 'rgba(59, 130, 246, 0)']}
        style={styles.topAtmosphere}
      />

      {/* Khối trung tâm: Huy hiệu tròn + Tên thương hiệu */}
      <View style={styles.centerSection}>
        <View style={styles.emblemStage}>
          <View style={styles.outerStaticOrbit} />

          <Animated.View
            style={[
              styles.rippleRing,
              {
                opacity: rippleOpacity,
                transform: [{ scale: rippleScale }],
              },
            ]}
          />

          <Animated.View
            style={[
              styles.glassMedallion,
              {
                opacity: logoOpacity,
                transform: [{ scale: logoScale }],
              },
            ]}
          >
            <View style={styles.logoMask}>
              <Image
                source={require('../assets/images/favicon.png')}
                style={styles.logoImage}
                resizeMode="cover"
              />
            </View>
          </Animated.View>
        </View>

        <Animated.View
          style={[
            styles.brandBlock,
            {
              opacity: contentOpacity,
              transform: [{ translateY: contentTranslateY }],
            },
          ]}
        >
          <View style={styles.universityPill}>
            <View style={styles.goldDot} />
            <Text style={styles.schoolTitle}>ĐẠI HỌC TÂY NGUYÊN</Text>
          </View>

          <Text style={styles.appTitle}>SMART CAMPUS</Text>

          <LinearGradient
            colors={['#60A5FA', '#FBBF24']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.accentBar}
          />

          <Text style={styles.tagline}>
            Cổng thông tin &amp; Tiện ích Sinh viên
          </Text>
        </Animated.View>
      </View>

      {/* Khối tải trạng thái tinh giản phía dưới */}
      <Animated.View
        style={[
          styles.bottomDock,
          {
            paddingBottom: Math.max(insets.bottom, 20) + 14,
            opacity: contentOpacity,
          },
        ]}
      >
        <View style={styles.progressTrack}>
          <Animated.View
            style={[
              styles.progressBeamWrap,
              { transform: [{ translateX: shimmerTranslateX }] },
            ]}
          >
            <LinearGradient
              colors={[
                'rgba(96, 165, 250, 0)',
                '#60A5FA',
                '#E0F2FE',
                'rgba(96, 165, 250, 0)',
              ]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.progressBeam}
            />
          </Animated.View>
        </View>

        <View style={styles.statusRow}>
          <ActivityIndicator
            size="small"
            color="#93C5FD"
            style={styles.spinner}
          />
          <Text style={styles.statusText}>{loadingText}</Text>
        </View>

        <Text style={styles.versionText}>
          Tay Nguyen University • v1.0.0
        </Text>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#08112B',
    justifyContent: 'center',
    alignItems: 'center',
  },
  backdropImage: {
    ...StyleSheet.absoluteFillObject,
    opacity: 0.22,
  },
  topAtmosphere: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '42%',
  },
  centerSection: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    marginTop: -28,
  },
  emblemStage: {
    width: 148,
    height: 148,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 22,
  },
  outerStaticOrbit: {
    position: 'absolute',
    width: 144,
    height: 144,
    borderRadius: 72,
    borderWidth: 1,
    borderColor: 'rgba(147, 197, 253, 0.14)',
  },
  rippleRing: {
    position: 'absolute',
    width: 112,
    height: 112,
    borderRadius: 56,
    borderWidth: 1.5,
    borderColor: 'rgba(96, 165, 250, 0.7)',
  },
  glassMedallion: {
    width: 112,
    height: 112,
    borderRadius: 56,
    padding: 5,
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
    borderWidth: 1,
    borderColor: 'rgba(191, 219, 254, 0.34)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#020617',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.45,
    shadowRadius: 24,
    elevation: 14,
  },
  logoMask: {
    width: 100,
    height: 100,
    borderRadius: 50,
    overflow: 'hidden',
    backgroundColor: '#0F4C92',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoImage: {
    width: '104%',
    height: '104%',
  },
  brandBlock: {
    alignItems: 'center',
  },
  universityPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 13,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.20)',
    marginBottom: 14,
  },
  goldDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#FBBF24',
  },
  schoolTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: '#E2E8F0',
    letterSpacing: 1.8,
  },
  appTitle: {
    fontSize: 30,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 2.2,
    textAlign: 'center',
  },
  accentBar: {
    width: 44,
    height: 3,
    borderRadius: 2,
    marginTop: 12,
    marginBottom: 11,
  },
  tagline: {
    fontSize: 13.5,
    fontWeight: '500',
    color: 'rgba(203, 213, 225, 0.88)',
    letterSpacing: 0.3,
    textAlign: 'center',
  },
  bottomDock: {
    position: 'absolute',
    bottom: 0,
    left: 24,
    right: 24,
    alignItems: 'center',
  },
  progressTrack: {
    width: PROGRESS_TRACK_WIDTH,
    height: 3,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    overflow: 'hidden',
    marginBottom: 14,
  },
  progressBeamWrap: {
    width: PROGRESS_BEAM_WIDTH,
    height: '100%',
  },
  progressBeam: {
    width: '100%',
    height: '100%',
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 18,
  },
  spinner: {
    marginRight: 6,
    transform: [{ scale: 0.78 }],
  },
  statusText: {
    fontSize: 12.5,
    fontWeight: '500',
    color: 'rgba(226, 232, 240, 0.86)',
    letterSpacing: 0.2,
  },
  versionText: {
    fontSize: 11,
    fontWeight: '500',
    color: 'rgba(148, 163, 184, 0.62)',
    letterSpacing: 0.6,
  },
});
