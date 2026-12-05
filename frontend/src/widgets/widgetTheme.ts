"use no memo";
import type { ColorProp } from "react-native-android-widget";

export type WidgetThemeMode = "light" | "dark";

export interface WidgetPalette {
  cardFrom: ColorProp;
  cardTo: ColorProp;
  cardBorder: ColorProp;
  surfaceBg: ColorProp;
  surfaceBorder: ColorProp;
  textPrimary: ColorProp;
  textSecondary: ColorProp;
  textMuted: ColorProp;
  divider: ColorProp;
  accent: ColorProp;
  accentSoftBg: ColorProp;
  accentSoftText: ColorProp;
  success: ColorProp;
  successSoftBg: ColorProp;
  successSoftText: ColorProp;
  trackBg: ColorProp;
  sosFrom: ColorProp;
  sosTo: ColorProp;
  sosBorder: ColorProp;
  sosBadgeBg: ColorProp;
  sosSubText: ColorProp;
  sosGpsDot: ColorProp;
}

/**
 * Khoảng đệm trong suốt bao quanh mọi widget Android.
 * Giúp các widget đặt cạnh nhau trên màn hình chính luôn có khe thoáng rõ ràng,
 * không bao giờ bị đè hoặc dính cạnh vào nhau.
 */
export const WIDGET_OUTER_GUTTER = 6;

/**
 * Bảng màu Kính Lỏng (Liquid Glass phong cách iOS 26/27+) chế độ Sáng:
 * Trong trẻo độ mờ thấp nhìn xuyên hình nền, khúc xạ sáng chéo TL->BR và viền pha lê sắc nét.
 */
const LIGHT_PALETTE: WidgetPalette = {
  cardFrom: "rgba(255, 255, 255, 0.74)",
  cardTo: "rgba(226, 238, 255, 0.56)",
  cardBorder: "rgba(255, 255, 255, 0.94)",
  surfaceBg: "rgba(255, 255, 255, 0.48)",
  surfaceBorder: "rgba(255, 255, 255, 0.82)",
  textPrimary: "#0F172A",
  textSecondary: "#1E293B",
  textMuted: "#475569",
  divider: "rgba(255, 255, 255, 0.55)",
  accent: "#1D4ED8",
  accentSoftBg: "rgba(37, 99, 235, 0.16)",
  accentSoftText: "#1E40AF",
  success: "#059669",
  successSoftBg: "rgba(5, 150, 105, 0.16)",
  successSoftText: "#047857",
  trackBg: "rgba(15, 23, 42, 0.14)",
  sosFrom: "rgba(248, 113, 113, 0.78)",
  sosTo: "rgba(185, 28, 28, 0.84)",
  sosBorder: "rgba(255, 255, 255, 0.76)",
  sosBadgeBg: "rgba(255, 255, 255, 0.26)",
  sosSubText: "#FFF1F2",
  sosGpsDot: "#A7F3D0",
};

/**
 * Bảng màu Kính Lỏng (Liquid Glass phong cách iOS 26/27+) chế độ Tối:
 * Kính pha lê tối bán trong suốt + viền specular trắng sáng rõ nét.
 */
const DARK_PALETTE: WidgetPalette = {
  cardFrom: "rgba(30, 41, 59, 0.68)",
  cardTo: "rgba(15, 23, 42, 0.54)",
  cardBorder: "rgba(255, 255, 255, 0.28)",
  surfaceBg: "rgba(255, 255, 255, 0.10)",
  surfaceBorder: "rgba(255, 255, 255, 0.18)",
  textPrimary: "#FFFFFF",
  textSecondary: "#E2E8F0",
  textMuted: "#CBD5E1",
  divider: "rgba(255, 255, 255, 0.16)",
  accent: "#60A5FA",
  accentSoftBg: "rgba(96, 165, 250, 0.24)",
  accentSoftText: "#BFDBFE",
  success: "#34D399",
  successSoftBg: "rgba(52, 211, 153, 0.22)",
  successSoftText: "#A7F3D0",
  trackBg: "rgba(255, 255, 255, 0.18)",
  sosFrom: "rgba(239, 68, 68, 0.76)",
  sosTo: "rgba(153, 27, 27, 0.82)",
  sosBorder: "rgba(255, 255, 255, 0.42)",
  sosBadgeBg: "rgba(255, 255, 255, 0.16)",
  sosSubText: "#FFE4E6",
  sosGpsDot: "#6EE7B7",
};

export function getWidgetPalette(theme: WidgetThemeMode = "light"): WidgetPalette {
  return theme === "dark" ? DARK_PALETTE : LIGHT_PALETTE;
}
