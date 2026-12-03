import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Modal,
  BackHandler,
  RefreshControl,
  Platform,
} from "react-native";
import { Feather, FontAwesome } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter, useFocusEffect } from "expo-router";
import { AppColors } from "../../../src/constants/appColors";
import { useTheme } from "../../../src/context/ThemeContext";
import { mainStyles as s } from "../../../src/constants/globalStyles";
import { NavHeader } from "../../../src/components/NavHeader";
import {
  apiSubmitFeedback,
  apiGetFeedbackConfig,
  apiGetMyFeedback,
  FeedbackHistoryItem,
} from "../../../src/services/api";
import { initSocket, onFeedbackStatusChanged } from "../../../src/services/socketService";

const DEFAULT_CATEGORIES = [
  "Cơ sở vật chất",
  "Chất lượng giảng dạy",
  "Căng tin & Dịch vụ",
  "An ninh & Gửi xe",
  "Thủ tục sinh viên",
  "Khác",
];

function getStatusBadge(status: string | undefined, isDark: boolean) {
  const sLower = (status || "").toLowerCase();
  if (sLower.includes("đã giải quyết") || sLower.includes("đã xử lý")) {
    return {
      label: status || "Đã giải quyết",
      bg: isDark ? "rgba(16, 185, 129, 0.18)" : "#DCFCE7",
      text: isDark ? "#34D399" : "#15803D",
      icon: "check-circle" as const,
    };
  }
  if (sLower.includes("đang xử lý")) {
    return {
      label: status || "Đang xử lý",
      bg: isDark ? "rgba(59, 130, 246, 0.18)" : "#DBEAFE",
      text: isDark ? "#60A5FA" : "#1D4ED8",
      icon: "loader" as const,
    };
  }
  return {
    label: status || "Chờ tiếp nhận",
    bg: isDark ? "rgba(245, 158, 11, 0.18)" : "#FEF3C7",
    text: isDark ? "#FBBF24" : "#B45309",
    icon: "clock" as const,
  };
}

function formatFeedbackDate(raw?: string): string {
  if (!raw) return "Vừa xong";
  const d = new Date(raw);
  if (isNaN(d.getTime())) return String(raw);
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, "0");
  const min = String(d.getMinutes()).padStart(2, "0");
  return `${dd}/${mm}/${yyyy} • ${hh}:${min}`;
}

function stripCategoryPrefix(rawTitle: string): string {
  return (rawTitle || "").replace(/^\[[^\]]+\]\s*/, "").trim() || rawTitle;
}

export default function FeedbackScreen() {
  const router = useRouter();
  const { colors, isDark } = useTheme();
  const [activeTab, setActiveTab] = useState<"compose" | "history">("compose");
  const [categories, setCategories] = useState(DEFAULT_CATEGORIES);
  const [category, setCategory] = useState("Cơ sở vật chất");
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [isGuest, setIsGuest] = useState(false);
  const [historyList, setHistoryList] = useState<FeedbackHistoryItem[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [refreshingHistory, setRefreshingHistory] = useState(false);

  const [popupState, setPopupState] = useState<{
    visible: boolean;
    type: "success" | "error";
    title: string;
    message: string;
  }>({
    visible: false,
    type: "success",
    title: "",
    message: "",
  });

  const loadHistory = useCallback(async (showSpinner = false) => {
    if (showSpinner) setLoadingHistory(true);
    try {
      const userStr = await AsyncStorage.getItem("@auth_user");
      let mssv = "";
      if (userStr) {
        const u = JSON.parse(userStr);
        mssv = u.mssv || u.masv || "";
      }
      const guest = !mssv || mssv === "guest";
      setIsGuest(guest);
      if (guest) {
        setHistoryList([]);
        return;
      }
      const res = await apiGetMyFeedback(mssv);
      if (res?.success && Array.isArray(res.feedbacks)) {
        setHistoryList(res.feedbacks);
      }
    } catch {
      // keep existing state
    } finally {
      setLoadingHistory(false);
      setRefreshingHistory(false);
    }
  }, []);

  useEffect(() => {
    apiGetFeedbackConfig()
      .then((res) => {
        if (res && res.success && Array.isArray(res.categories)) {
          setCategories(res.categories);
        }
      })
      .catch(() => {});

    initSocket();
    const unsubFeedback = onFeedbackStatusChanged(() => {
      loadHistory(false);
    });

    return () => {
      unsubFeedback();
    };
  }, [loadHistory]);

  const handleBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/(main)/home");
    }
  }, [router]);

  useFocusEffect(
    useCallback(() => {
      loadHistory(historyList.length === 0);
      const onBackPress = () => {
        handleBack();
        return true;
      };
      const sub = BackHandler.addEventListener("hardwareBackPress", onBackPress);
      return () => sub.remove();
    }, [handleBack, loadHistory, historyList.length])
  );

  const handleSubmit = async () => {
    if (!title.trim()) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
      setPopupState({
        visible: true,
        type: "error",
        title: "Thiếu thông tin",
        message: "Vui lòng nhập tiêu đề ý kiến đóng góp của bạn.",
      });
      return;
    }
    if (!content.trim()) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
      setPopupState({
        visible: true,
        type: "error",
        title: "Thiếu thông tin",
        message: "Vui lòng nhập nội dung chi tiết ý kiến phản hồi của bạn.",
      });
      return;
    }

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    setSubmitting(true);
    try {
      const res = await apiSubmitFeedback({
        title: title.trim(),
        content: content.trim(),
        category,
        rating,
      });

      if (res && res.success) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        setPopupState({
          visible: true,
          type: "success",
          title: "Gửi thành công!",
          message:
            res.message ||
            "Ý kiến phản ánh của bạn đã được gửi thành công đến ban quản lý nhà trường.",
        });
        setTitle("");
        setContent("");
        loadHistory(false);
      } else {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
        setPopupState({
          visible: true,
          type: "error",
          title: "Gửi thất bại",
          message:
            res?.message ||
            "Không thể gửi ý kiến lúc này. Vui lòng kiểm tra lại kết nối và thử lại sau.",
        });
      }
    } catch {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      setPopupState({
        visible: true,
        type: "error",
        title: "Gửi thất bại",
        message: "Đã xảy ra sự cố khi kết nối đến máy chủ. Vui lòng thử lại sau.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const webInputReset = Platform.OS === "web" ? ({ outlineStyle: "none" } as any) : null;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <NavHeader
        title="Góp ý & Phản ánh"
        subtitle="Ý kiến giúp nâng cao chất lượng nhà trường"
        showBack={true}
        onBack={handleBack}
      />

      {/* Thanh chuyển 2 tab: Gửi ý kiến | Lịch sử của tôi */}
      <View
        style={{
          paddingHorizontal: 20,
          paddingTop: 14,
          paddingBottom: 6,
          backgroundColor: colors.background,
        }}
      >
        <View
          style={{
            flexDirection: "row",
            backgroundColor: isDark ? "#0F172A" : "#E2E8F0",
            borderRadius: 14,
            padding: 4,
            gap: 4,
          }}
        >
          <TouchableOpacity
            onPress={() => setActiveTab("compose")}
            activeOpacity={0.85}
            accessibilityRole="button"
            style={{
              flex: 1,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
              paddingVertical: 10,
              borderRadius: 11,
              backgroundColor: activeTab === "compose" ? colors.cardBg : "transparent",
            }}
          >
            <Feather
              name="edit-3"
              size={14}
              color={
                activeTab === "compose"
                  ? isDark
                    ? colors.accentLight
                    : colors.primary
                  : colors.textSecondary
              }
            />
            <Text
              style={{
                fontSize: 13,
                fontWeight: activeTab === "compose" ? "800" : "600",
                color:
                  activeTab === "compose"
                    ? isDark
                      ? colors.accentLight
                      : colors.primary
                    : colors.textSecondary,
              }}
            >
              Gửi ý kiến
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => {
              setActiveTab("history");
              loadHistory(false);
            }}
            activeOpacity={0.85}
            accessibilityRole="button"
            style={{
              flex: 1,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
              paddingVertical: 10,
              borderRadius: 11,
              backgroundColor: activeTab === "history" ? colors.cardBg : "transparent",
            }}
          >
            <Feather
              name="clock"
              size={14}
              color={
                activeTab === "history"
                  ? isDark
                    ? colors.accentLight
                    : colors.primary
                  : colors.textSecondary
              }
            />
            <Text
              style={{
                fontSize: 13,
                fontWeight: activeTab === "history" ? "800" : "600",
                color:
                  activeTab === "history"
                    ? isDark
                      ? colors.accentLight
                      : colors.primary
                    : colors.textSecondary,
              }}
            >
              Lịch sử của tôi{historyList.length > 0 ? ` (${historyList.length})` : ""}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {activeTab === "compose" ? (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ padding: 20, paddingBottom: 110 }}
          keyboardShouldPersistTaps="handled"
        >
          {/* Danh mục */}
          <Text style={{ fontSize: 14, fontWeight: "800", color: colors.text, marginBottom: 8 }}>
            Lĩnh vực góp ý
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 18 }}>
            {categories.map((cat) => {
              const isSelected = cat === category;
              return (
                <TouchableOpacity
                  key={cat}
                  onPress={() => setCategory(cat)}
                  style={{
                    paddingVertical: 8,
                    paddingHorizontal: 14,
                    borderRadius: 20,
                    backgroundColor: isSelected ? colors.primary : isDark ? "#0F172A" : colors.muted,
                    borderWidth: 1,
                    borderColor: isSelected ? colors.primary : colors.cardBorder,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: "700",
                      color: isSelected ? "#FFFFFF" : colors.textSecondary,
                    }}
                  >
                    {cat}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Đánh giá sao */}
          <Text style={{ fontSize: 14, fontWeight: "800", color: colors.text, marginBottom: 8 }}>
            Mức độ hài lòng chung
          </Text>
          <View style={[s.row, { gap: 12, marginBottom: 20 }]}>
            {[1, 2, 3, 4, 5].map((star) => (
              <TouchableOpacity key={star} onPress={() => setRating(star)} activeOpacity={0.7}>
                <FontAwesome
                  name={star <= rating ? "star" : "star-o"}
                  size={28}
                  color={star <= rating ? "#F59E0B" : isDark ? "#475569" : "#CBD5E1"}
                />
              </TouchableOpacity>
            ))}
            <Text style={{ fontSize: 13, fontWeight: "700", color: colors.textSecondary, marginLeft: 8 }}>
              {rating === 5
                ? "Rất hài lòng"
                : rating === 4
                ? "Hài lòng"
                : rating === 3
                ? "Bình thường"
                : "Chưa hài lòng"}
            </Text>
          </View>

          {/* Tiêu đề */}
          <Text style={{ fontSize: 14, fontWeight: "800", color: colors.text, marginBottom: 6 }}>
            Tiêu đề góp ý <Text style={{ color: AppColors.danger }}>*</Text>
          </Text>
          <TextInput
            placeholder="Ví dụ: Máy chiếu phòng B201 bị mờ, đèn hành lang hỏng..."
            placeholderTextColor={colors.textMuted}
            value={title}
            onChangeText={setTitle}
            style={[
              {
                height: 48,
                borderRadius: 14,
                backgroundColor: isDark ? "#0F172A" : colors.cardBg,
                borderWidth: 1,
                borderColor: colors.cardBorder,
                paddingHorizontal: 14,
                fontSize: 14,
                color: colors.text,
                marginBottom: 16,
              },
              webInputReset,
            ]}
          />

          {/* Nội dung chi tiết */}
          <Text style={{ fontSize: 14, fontWeight: "800", color: colors.text, marginBottom: 6 }}>
            Nội dung chi tiết <Text style={{ color: AppColors.danger }}>*</Text>
          </Text>
          <TextInput
            placeholder="Mô tả cụ thể vấn đề hoặc đề xuất giải pháp của bạn..."
            placeholderTextColor={colors.textMuted}
            value={content}
            onChangeText={setContent}
            multiline
            numberOfLines={6}
            textAlignVertical="top"
            style={[
              {
                height: 140,
                borderRadius: 14,
                backgroundColor: isDark ? "#0F172A" : colors.cardBg,
                borderWidth: 1,
                borderColor: colors.cardBorder,
                padding: 14,
                fontSize: 14,
                color: colors.text,
                marginBottom: 24,
              },
              webInputReset,
            ]}
          />

          {/* Submit button */}
          <TouchableOpacity
            onPress={handleSubmit}
            disabled={submitting}
            activeOpacity={0.8}
            style={{
              height: 50,
              borderRadius: 14,
              backgroundColor: colors.primary,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              shadowColor: colors.primary,
              shadowOffset: { width: 0, height: 3 },
              shadowOpacity: 0.3,
              shadowRadius: 6,
              elevation: 4,
            }}
          >
            {submitting ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <>
                <Feather name="send" size={18} color="#FFFFFF" />
                <Text style={{ fontSize: 15, fontWeight: "800", color: "#FFFFFF" }}>
                  Gửi ý kiến phản hồi
                </Text>
              </>
            )}
          </TouchableOpacity>
        </ScrollView>
      ) : (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ padding: 20, paddingBottom: 110, gap: 12 }}
          refreshControl={
            <RefreshControl
              refreshing={refreshingHistory}
              onRefresh={() => {
                setRefreshingHistory(true);
                loadHistory(false);
              }}
              colors={[colors.primary]}
              tintColor={colors.primary}
            />
          }
        >
          {loadingHistory && historyList.length === 0 ? (
            <View style={{ paddingVertical: 50, alignItems: "center", gap: 10 }}>
              <ActivityIndicator color={colors.primary} />
              <Text style={{ fontSize: 13, color: colors.textSecondary }}>
                Đang tải lịch sử phản ánh...
              </Text>
            </View>
          ) : isGuest ? (
            <View
              style={{
                padding: 24,
                borderRadius: 20,
                backgroundColor: colors.cardBg,
                borderWidth: 1,
                borderColor: colors.cardBorder,
                alignItems: "center",
                gap: 10,
              }}
            >
              <Feather name="lock" size={32} color={colors.textMuted} />
              <Text style={{ fontSize: 15, fontWeight: "800", color: colors.text, textAlign: "center" }}>
                Đăng nhập để theo dõi lịch sử
              </Text>
              <Text
                style={{
                  fontSize: 13,
                  color: colors.textSecondary,
                  textAlign: "center",
                  lineHeight: 19,
                }}
              >
                Khách vẫn có thể gửi góp ý ẩn danh ở tab bên cạnh. Đăng nhập bằng tài khoản sinh viên để lưu và theo dõi tiến độ xử lý từng phản ánh.
              </Text>
            </View>
          ) : historyList.length === 0 ? (
            <View
              style={{
                padding: 28,
                borderRadius: 20,
                backgroundColor: colors.cardBg,
                borderWidth: 1,
                borderColor: colors.cardBorder,
                alignItems: "center",
                gap: 10,
              }}
            >
              <Feather name="inbox" size={36} color={colors.textMuted} />
              <Text style={{ fontSize: 15, fontWeight: "800", color: colors.text }}>
                Chưa có phản ánh nào
              </Text>
              <Text style={{ fontSize: 13, color: colors.textSecondary, textAlign: "center" }}>
                Các ý kiến bạn gửi tới nhà trường và trạng thái xử lý sẽ hiển thị tại đây.
              </Text>
              <TouchableOpacity
                onPress={() => setActiveTab("compose")}
                style={{
                  marginTop: 4,
                  paddingHorizontal: 16,
                  paddingVertical: 10,
                  borderRadius: 12,
                  backgroundColor: colors.primary,
                }}
              >
                <Text style={{ fontSize: 13, fontWeight: "700", color: "#FFFFFF" }}>
                  Viết góp ý đầu tiên
                </Text>
              </TouchableOpacity>
            </View>
          ) : (
            historyList.map((item) => {
              const badge = getStatusBadge(item.status, isDark);
              const starCount = Math.min(5, Math.max(1, Number(item.rating) || 5));
              return (
                <View
                  key={item.id}
                  style={{
                    backgroundColor: colors.cardBg,
                    borderRadius: 18,
                    padding: 16,
                    borderWidth: 1,
                    borderColor: colors.cardBorder,
                    gap: 8,
                  }}
                >
                  <View style={[s.row, s.between, { gap: 8 }]}>
                    <View
                      style={{
                        paddingHorizontal: 10,
                        paddingVertical: 4,
                        borderRadius: 10,
                        backgroundColor: isDark ? "rgba(59, 130, 246, 0.16)" : "#EFF6FF",
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 11,
                          fontWeight: "700",
                          color: isDark ? "#93C5FD" : colors.primary,
                        }}
                      >
                        {item.category || "Góp ý"}
                      </Text>
                    </View>

                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 5,
                        paddingHorizontal: 10,
                        paddingVertical: 4,
                        borderRadius: 999,
                        backgroundColor: badge.bg,
                      }}
                    >
                      <Feather name={badge.icon} size={11} color={badge.text} />
                      <Text style={{ fontSize: 11, fontWeight: "800", color: badge.text }}>
                        {badge.label}
                      </Text>
                    </View>
                  </View>

                  <Text style={{ fontSize: 15, fontWeight: "800", color: colors.text }}>
                    {stripCategoryPrefix(item.title)}
                  </Text>

                  <Text
                    style={{
                      fontSize: 13.5,
                      color: colors.textSecondary,
                      lineHeight: 20,
                    }}
                  >
                    {item.content}
                  </Text>

                  <View
                    style={[
                      s.row,
                      s.between,
                      {
                        paddingTop: 8,
                        marginTop: 2,
                        borderTopWidth: 1,
                        borderTopColor: colors.cardBorder,
                      },
                    ]}
                  >
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                      {[1, 2, 3, 4, 5].map((st) => (
                        <FontAwesome
                          key={st}
                          name={st <= starCount ? "star" : "star-o"}
                          size={13}
                          color={st <= starCount ? "#F59E0B" : isDark ? "#334155" : "#CBD5E1"}
                        />
                      ))}
                      <Text
                        style={{
                          fontSize: 11,
                          fontWeight: "800",
                          color: isDark ? "#FBBF24" : "#B45309",
                          marginLeft: 4,
                        }}
                      >
                        {starCount}/5
                      </Text>
                    </View>
                    <Text style={{ fontSize: 11.5, color: colors.textMuted, fontWeight: "600" }}>
                      {formatFeedbackDate(item.created_at)}
                    </Text>
                  </View>
                </View>
              );
            })
          )}
        </ScrollView>
      )}

      {/* ─── MODAL POPUP THÔNG BÁO KẾT QUẢ (THÀNH CÔNG / THẤT BẠI) ─── */}
      <Modal
        visible={popupState.visible}
        transparent
        animationType="fade"
        onRequestClose={() => setPopupState((prev) => ({ ...prev, visible: false }))}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: "rgba(15, 23, 42, 0.6)",
            justifyContent: "center",
            alignItems: "center",
            paddingHorizontal: 24,
          }}
        >
          <View
            style={{
              backgroundColor: colors.cardBg,
              borderRadius: 24,
              paddingVertical: 26,
              paddingHorizontal: 22,
              width: "100%",
              maxWidth: 340,
              alignItems: "center",
              borderWidth: isDark ? 1 : 0,
              borderColor: colors.cardBorder,
              shadowColor: "#000",
              shadowOffset: { width: 0, height: 10 },
              shadowOpacity: 0.15,
              shadowRadius: 20,
              elevation: 10,
            }}
          >
            {/* Icon biểu tượng */}
            <View
              style={{
                width: 64,
                height: 64,
                borderRadius: 32,
                backgroundColor:
                  popupState.type === "success"
                    ? isDark
                      ? "rgba(16, 185, 129, 0.18)"
                      : "#DCFCE7"
                    : isDark
                    ? "rgba(239, 68, 68, 0.18)"
                    : "#FEE2E2",
                alignItems: "center",
                justifyContent: "center",
                marginBottom: 16,
                borderWidth: 3,
                borderColor:
                  popupState.type === "success"
                    ? isDark
                      ? "rgba(16, 185, 129, 0.35)"
                      : "#BBF7D0"
                    : isDark
                    ? "rgba(239, 68, 68, 0.35)"
                    : "#FECACA",
              }}
            >
              <Feather
                name={popupState.type === "success" ? "check" : "alert-circle"}
                size={32}
                color={
                  popupState.type === "success"
                    ? isDark
                      ? "#34D399"
                      : "#16A34A"
                    : isDark
                    ? "#F87171"
                    : "#DC2626"
                }
              />
            </View>

            {/* Tiêu đề popup */}
            <Text
              style={{
                fontSize: 18,
                fontWeight: "800",
                color: colors.text,
                textAlign: "center",
                marginBottom: 8,
              }}
            >
              {popupState.title}
            </Text>

            {/* Nội dung thông báo */}
            <Text
              style={{
                fontSize: 13.5,
                color: colors.textSecondary,
                textAlign: "center",
                lineHeight: 20,
                marginBottom: 22,
              }}
            >
              {popupState.message}
            </Text>

            {/* Các nút bấm hành động */}
            {popupState.type === "success" ? (
              <View style={{ flexDirection: "row", gap: 10, width: "100%" }}>
                <TouchableOpacity
                  onPress={() => {
                    setPopupState((prev) => ({ ...prev, visible: false }));
                    if (!isGuest) {
                      setActiveTab("history");
                      loadHistory(false);
                    } else {
                      router.replace("/(main)/home");
                    }
                  }}
                  activeOpacity={0.8}
                  style={{
                    flex: 1,
                    height: 46,
                    borderRadius: 14,
                    backgroundColor: colors.primary,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Text style={{ fontSize: 14, fontWeight: "700", color: "#FFFFFF" }}>
                    {isGuest ? "Về trang chủ" : "Xem lịch sử"}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => setPopupState((prev) => ({ ...prev, visible: false }))}
                  activeOpacity={0.7}
                  style={{
                    paddingHorizontal: 16,
                    height: 46,
                    borderRadius: 14,
                    backgroundColor: isDark ? "#334155" : "#F1F5F9",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Text style={{ fontSize: 14, fontWeight: "700", color: isDark ? "#F8FAFC" : "#475569" }}>
                    Ở lại
                  </Text>
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity
                onPress={() => setPopupState((prev) => ({ ...prev, visible: false }))}
                activeOpacity={0.8}
                style={{
                  width: "100%",
                  height: 46,
                  borderRadius: 14,
                  backgroundColor: "#DC2626",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Text style={{ fontSize: 14, fontWeight: "700", color: "#FFFFFF" }}>
                  Đóng / Thử lại
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}
