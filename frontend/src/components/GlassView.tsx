import React from 'react';
import { View, StyleSheet, ViewStyle, Platform, StyleProp } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../context/ThemeContext';

export interface GlassViewProps {
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  intensity?: number;
  borderRadius?: number;
  borderWidth?: number;
  borderColor?: string;
  backgroundColor?: string;
  elevation?: number;
  tint?: 'light' | 'dark' | 'default';
}

/**
 * GlassView - Hiệu ứng Kính Lỏng (Liquid Glass phong cách iOS 26/27+):
 * Nền trong trẻo độ mờ thấp, lớp ánh sáng khúc xạ chéo (TL->BR), vệt phản chiếu specular
 * ở cạnh trên và ánh viền đáy tinh tế — siêu mượt 60-120fps không dùng BlurView nặng GPU.
 */
export const GlassView: React.FC<GlassViewProps> = ({
  children,
  style,
  borderRadius = 26,
  borderWidth = 1.4,
  borderColor,
  backgroundColor,
  elevation = 4,
  tint,
}) => {
  const { isDark } = useTheme();
  const useDarkTone = tint === 'dark' || (tint !== 'light' && isDark);

  const finalBorderColor =
    borderColor ||
    (useDarkTone ? 'rgba(255, 255, 255, 0.26)' : 'rgba(255, 255, 255, 0.92)');

  const finalBg =
    backgroundColor ||
    (useDarkTone ? 'rgba(18, 27, 46, 0.56)' : 'rgba(255, 255, 255, 0.58)');

  const liquidSheenColors: [string, string, string] = useDarkTone
    ? ['rgba(255, 255, 255, 0.18)', 'rgba(148, 163, 184, 0.04)', 'rgba(96, 165, 250, 0.10)']
    : ['rgba(255, 255, 255, 0.78)', 'rgba(255, 255, 255, 0.18)', 'rgba(191, 219, 254, 0.20)'];

  const webGlassStyle =
    Platform.OS === 'web'
      ? ({
          backdropFilter: 'blur(24px) saturate(210%) brightness(1.04)',
          WebkitBackdropFilter: 'blur(24px) saturate(210%) brightness(1.04)',
        } as ViewStyle)
      : undefined;

  return (
    <View
      style={[
        styles.outerContainer,
        {
          borderRadius,
          borderWidth,
          borderColor: finalBorderColor,
          elevation,
          shadowColor: useDarkTone ? '#000000' : '#0F172A',
          shadowOpacity: useDarkTone ? 0.42 : 0.10,
        },
        webGlassStyle,
        style,
      ]}
    >
      {/* Lớp kính lỏng Liquid Glass + ánh sáng khúc xạ đa tầng */}
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          {
            borderRadius,
            overflow: 'hidden',
            backgroundColor: finalBg,
          },
        ]}
      >
        <LinearGradient
          colors={liquidSheenColors}
          locations={[0, 0.48, 1]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        {/* Vệt sáng phản chiếu cong phía trên kiểu kính lỏng */}
        <LinearGradient
          colors={
            useDarkTone
              ? ['rgba(255, 255, 255, 0.22)', 'rgba(255, 255, 255, 0)']
              : ['rgba(255, 255, 255, 0.88)', 'rgba(255, 255, 255, 0)']
          }
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          style={styles.topLiquidGloss}
        />
        {/* Đường viền phản xạ đáy tinh tế */}
        <View
          style={[
            styles.bottomRefractionRim,
            {
              backgroundColor: useDarkTone
                ? 'rgba(147, 197, 253, 0.16)'
                : 'rgba(255, 255, 255, 0.65)',
            },
          ]}
        />
      </View>

      {/* Nội dung bên trong thẻ kính */}
      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  outerContainer: {
    position: 'relative',
    backgroundColor: 'transparent',
    shadowOffset: { width: 0, height: 10 },
    shadowRadius: 24,
    overflow: 'hidden',
  },
  topLiquidGloss: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 18,
  },
  bottomRefractionRim: {
    position: 'absolute',
    bottom: 0,
    left: 16,
    right: 16,
    height: 1,
  },
});

export default GlassView;
