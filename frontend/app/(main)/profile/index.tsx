import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Alert,
  Image,
  RefreshControl,
  BackHandler,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import * as ImagePicker from "expo-image-picker";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useTheme } from "../../../src/context/ThemeContext";
import { mainStyles as s } from "../../../src/constants/globalStyles";
import { NavHeader } from "../../../src/components/NavHeader";
import { setTabBarVisible, useTabBarScrollHandler, notifyAuthChanged } from "../../../src/components/MainTabs";
import { ProfileSkeleton } from "../../../src/components/Skeleton";
import { requestPhotoLibraryPermission, requestCameraPermission } from "../../../src/services/permissionService";
import { apiGetProfile, apiUpdateProfile, apiLogout, clearAuthAndCache } from "../../../src/services/api";
import { ProfileModals, type ProfileEditForm } from "../../../src/features/profile/ProfileModals";

interface UserProfile {
  mssv: string;
  ho_ten: string;
  email: string;
  so_dien_thoai: string;
  lop: string;
  khoa: string;
  avatar?: string;
}
export default function ProfileScreen() {
  const router = useRouter();
  const { colors, isDark } = useTheme();
  const { onScroll: onTabBarScroll, bottomPadding } = useTabBarScrollHandler();
  const [profile, setProfile] = useState<UserProfile>({
    mssv: "",
    ho_ten: "Đang tải...",
    email: "",
    so_dien_thoai: "",
    lop: "",
    khoa: "",
    avatar: "https://cdn-icons-png.flaticon.com/512/3135/3135715.png",
  });
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [avatarModalVisible, setAvatarModalVisible] = useState(false);
  const [customAvatarUrl, setCustomAvatarUrl] = useState("");
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const [editForm, setEditForm] = useState<ProfileEditForm>({
    ho_ten: "",
    email: "",
    so_dien_thoai: "",
    lop: "",
    khoa: "",
    avatar: "",
  });
  const [saving, setSaving] = useState(false);
  const [logoutModalVisible, setLogoutModalVisible] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  // Ẩn thanh điều hướng dưới cùng (Bottom Nav) khi mở bất kỳ modal nào trong Profile
  useEffect(() => {
    const isModalOpen = editModalVisible || avatarModalVisible || logoutModalVisible;
    if (isModalOpen) {
      setTabBarVisible(false);
    } else {
      setTabBarVisible(true);
    }
  }, [editModalVisible, avatarModalVisible, logoutModalVisible]);

  const loadProfile = async (forceRefresh = false) => {
    try {
      const userStr = await AsyncStorage.getItem("@auth_user");
      let localUser: any = {};
      if (userStr) {
        localUser = JSON.parse(userStr);
        setProfile({
          mssv: localUser.mssv || "",
          ho_ten: localUser.ho_ten || "Sinh viên",
          email: localUser.email || "",
          so_dien_thoai: localUser.so_dien_thoai || localUser.phone || "",
          lop: localUser.lop || "K23",
          khoa: (localUser.khoa || "Công nghệ Thông tin").replace(/\s*&\s*/g, " & "),
          avatar: localUser.avatar || "https://cdn-icons-png.flaticon.com/512/3135/3135715.png",
        });
      }

      const mssv = localUser.mssv || localUser.masv;
      if (mssv && mssv !== "guest") {
        const res = await apiGetProfile(mssv, forceRefresh);
        if (res && res.success && res.student) {
          const remote = res.student;
          const merged: UserProfile = {
            mssv: remote.mssv || mssv,
            ho_ten: (() => {
            const validRemoteName = remote.ho_ten || remote.fullName;
            const validLocalName = localUser.ho_ten || localUser.fullName;
            if (validRemoteName && !validRemoteName.startsWith("Sinh viên ") && validRemoteName !== "Sinh viên") {
              return validRemoteName;
            }
            if (validLocalName && !validLocalName.startsWith("Sinh viên ") && validLocalName !== "Sinh viên") {
              return validLocalName;
            }
            return validRemoteName || validLocalName || "Sinh viên";
          })(),
            email: remote.email || localUser.email || "",
            so_dien_thoai: remote.so_dien_thoai || remote.phone || localUser.so_dien_thoai || "",
            lop: remote.lop || localUser.lop || "K23",
            khoa: (remote.khoa || localUser.khoa || "Công nghệ Thông tin").replace(/\s*&\s*/g, " & "),
            avatar: remote.avatar || localUser.avatar || "https://cdn-icons-png.flaticon.com/512/3135/3135715.png",
          };
          setProfile(merged);
          await AsyncStorage.setItem("@auth_user", JSON.stringify({ ...localUser, ...merged }));
        }
      }
    } catch {
      // Keep cached
    } finally {
      setLoadingProfile(false);
    }
  };

  useEffect(() => {
    loadProfile();
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadProfile(true);
    setRefreshing(false);
  };

  const isGuest = !profile.mssv || profile.mssv.toLowerCase().includes("guest") || profile.mssv === "CHUA_DANG_NHAP";

  const openEditModal = () => {
    if (isGuest) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
      Alert.alert(
        "Vui lòng đăng nhập để tiếp tục",
        "Tính năng chỉnh sửa hồ sơ chỉ dành riêng cho tài khoản sinh viên. Bạn có muốn đăng nhập không?",
        [
          { text: "Để sau", style: "cancel" },
          { text: "Đăng nhập", onPress: () => router.replace("/(auth)") },
        ]
      );
      return;
    }
    const cleanField = (val?: string) => {
      if (!val || val.trim() === "Chưa cập nhật" || val.trim().toLowerCase() === "chưa cập nhật") return "";
      return val.trim();
    };
    setEditForm({
      ho_ten: cleanField(profile.ho_ten),
      email: cleanField(profile.email),
      so_dien_thoai: cleanField(profile.so_dien_thoai),
      lop: cleanField(profile.lop),
      khoa: cleanField(profile.khoa),
      avatar: profile.avatar || "",
    });
    setEditModalVisible(true);
  };

  const [returnToEditModal, setReturnToEditModal] = useState(false);

  const openAvatarModal = () => {
    if (isGuest) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
      Alert.alert(
        "Vui lòng đăng nhập để tiếp tục",
        "Vui lòng đăng nhập tài khoản sinh viên để đổi ảnh đại diện cá nhân.",
        [
          { text: "Để sau", style: "cancel" },
          { text: "Đăng nhập", onPress: () => router.replace("/(auth)") },
        ]
      );
      return;
    }
    setAvatarModalVisible(true);
  };

  const openAvatarModalFromEdit = () => {
    setReturnToEditModal(true);
    setEditModalVisible(false);
    setTimeout(() => {
      setAvatarModalVisible(true);
    }, 200);
  };

  const closeAvatarModal = useCallback(() => {
    setAvatarModalVisible(false);
    if (returnToEditModal) {
      setReturnToEditModal(false);
      setTimeout(() => {
        setEditModalVisible(true);
      }, 200);
    }
  }, [returnToEditModal]);

  const applyAvatar = async (newAvatarUri: string) => {
    if (!newAvatarUri) return;
    setUploadingAvatar(true);
    try {
      // 1. Cập nhật state UI và lưu cục bộ AsyncStorage ngay lập tức
      const updated = {
        ...profile,
        avatar: newAvatarUri,
      };
      setProfile(updated);
      setEditForm((f) => ({ ...f, avatar: newAvatarUri }));
      await AsyncStorage.setItem("@auth_user", JSON.stringify(updated));

      // 2. Đồng bộ hóa lên máy chủ nếu là tài khoản sinh viên đã xác thực
      const isGuest = !profile.mssv || profile.mssv.toLowerCase().includes("guest") || profile.mssv === "CHUA_DANG_NHAP";
      if (!isGuest) {
        try {
          const res = await apiUpdateProfile({
            ...profile,
            fullName: profile.ho_ten,
            phone: profile.so_dien_thoai,
            avatar: newAvatarUri,
          });
          if (res && !res.success) {
            console.warn("[Profile] Cảnh báo lưu ảnh máy chủ:", res.message);
          }
        } catch (serverErr) {
          console.warn("[Profile] Không thể đồng bộ ảnh lên máy chủ, đã lưu cục bộ:", serverErr);
        }
      }

      Alert.alert("Thành công", "Đã cập nhật ảnh đại diện mới.");
      closeAvatarModal();
    } catch {
      Alert.alert("Lỗi", "Có lỗi xảy ra khi lưu ảnh đại diện.");
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handlePickFromLibrary = async () => {
    try {
      const hasPermission = await requestPhotoLibraryPermission();
      if (!hasPermission) return;

      let result: ImagePicker.ImagePickerResult;
      try {
        result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ImagePicker.MediaTypeOptions.Images,
          allowsEditing: true,
          aspect: [1, 1],
          quality: 0.4,
          base64: true,
        });
      } catch {
        // Dự phòng cho một số thiết bị Android không hỗ trợ crop intent gốc
        result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ImagePicker.MediaTypeOptions.Images,
          allowsEditing: false,
          quality: 0.4,
          base64: true,
        });
      }

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        const avatarData = asset.base64 ? `data:image/jpeg;base64,${asset.base64}` : asset.uri;
        await applyAvatar(avatarData);
      }
    } catch (err: any) {
      Alert.alert("Lỗi", "Không thể chọn ảnh: " + (err.message || ""));
    }
  };

  const handlePickFromCamera = async () => {
    try {
      const hasPermission = await requestCameraPermission();
      if (!hasPermission) return;

      let result: ImagePicker.ImagePickerResult;
      try {
        result = await ImagePicker.launchCameraAsync({
          allowsEditing: true,
          aspect: [1, 1],
          quality: 0.4,
          base64: true,
        });
      } catch {
        result = await ImagePicker.launchCameraAsync({
          allowsEditing: false,
          quality: 0.4,
          base64: true,
        });
      }

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        const avatarData = asset.base64 ? `data:image/jpeg;base64,${asset.base64}` : asset.uri;
        await applyAvatar(avatarData);
      }
    } catch (err: any) {
      Alert.alert("Lỗi", "Không thể chụp ảnh: " + (err.message || ""));
    }
  };

  const handleApplyCustomUrl = async () => {
    if (!customAvatarUrl.trim()) {
      Alert.alert("Thông báo", "Vui lòng nhập đường link ảnh.");
      return;
    }
    await applyAvatar(customAvatarUrl.trim());
    setCustomAvatarUrl("");
  };

  const handleSaveProfile = async () => {
    if (!editForm.ho_ten.trim()) {
      Alert.alert("Thông báo", "Họ tên không được để trống.");
      return;
    }

    setSaving(true);
    try {
      const res = await apiUpdateProfile({
        ...editForm,
        fullName: editForm.ho_ten,
        phone: editForm.so_dien_thoai,
      });
      if (res && res.success) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        const updated = {
          ...profile,
          ...editForm,
          fullName: editForm.ho_ten,
          phone: editForm.so_dien_thoai,
        };
        setProfile(updated);
        await AsyncStorage.setItem("@auth_user", JSON.stringify(updated));
        Alert.alert("Thành công", "Đã cập nhật thông tin cá nhân lên hệ thống.");
        setEditModalVisible(false);
      } else {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
        Alert.alert("Lỗi", res?.message || "Không thể cập nhật hồ sơ vào lúc này.");
      }
    } catch {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      Alert.alert("Lỗi", "Có lỗi xảy ra khi kết nối máy chủ.");
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setLogoutModalVisible(true);
  };

  const confirmLogout = async () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
    setLoggingOut(true);
    try {
      await apiLogout();
    } catch (err) {
      console.error("Lỗi apiLogout:", err);
    } finally {
      await clearAuthAndCache();
      notifyAuthChanged();
      setLoggingOut(false);
      setLogoutModalVisible(false);
      router.replace("/(auth)");
    }
  };

  const cancelLogout = useCallback(() => {
    if (!loggingOut) {
      setLogoutModalVisible(false);
    }
  }, [loggingOut]);

  // Xử lý nút Back vật lý / cử chỉ vuốt cạnh khi modal đang mở để không bị văng về Home
  useEffect(() => {
    const onBackPress = () => {
      if (avatarModalVisible) {
        if (!uploadingAvatar) closeAvatarModal();
        return true;
      }
      if (editModalVisible) {
        if (!saving) setEditModalVisible(false);
        return true;
      }
      if (logoutModalVisible) {
        if (!loggingOut) cancelLogout();
        return true;
      }
      return false;
    };

    const backSubscription = BackHandler.addEventListener("hardwareBackPress", onBackPress);
    return () => backSubscription.remove();
  }, [avatarModalVisible, editModalVisible, logoutModalVisible, uploadingAvatar, saving, loggingOut, returnToEditModal, cancelLogout, closeAvatarModal]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <StatusBar hidden={true} />
      
      <NavHeader
        title={isGuest ? "Tài khoản khách" : "Hồ sơ sinh viên"}
        subtitle={isGuest ? "Chế độ trải nghiệm khách" : "Thông tin cá nhân & Tài khoản"}
        rightElement={
          <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
            <TouchableOpacity
              onPress={() => router.push("/(main)/profile/settings")}
              accessibilityRole="button"
              accessibilityLabel="Mở cài đặt ứng dụng"
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Feather name="settings" size={19} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        }
      />

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 20, paddingBottom: bottomPadding }}
        onScroll={onTabBarScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.primary]} tintColor={colors.primary} />}
      >
        {(loadingProfile && !profile.mssv) || refreshing ? (
          <ProfileSkeleton isGuest={isGuest} />
        ) : (
          <>
            {/* Avatar & Header Card */}
            <View
          style={{
            padding: 24,
            borderRadius: 24,
            backgroundColor: colors.cardBg,
            alignItems: "center",
            borderWidth: 1,
            borderColor: colors.cardBorder,
            marginBottom: 20,
            shadowColor: "#000",
            shadowOffset: { width: 0, height: 2 },
            shadowOpacity: isDark ? 0.2 : 0.06,
            shadowRadius: 6,
            elevation: 3,
          }}
        >
          {isGuest ? (
            <>
              <View
                style={{
                  width: 90,
                  height: 90,
                  borderRadius: 45,
                  backgroundColor: isDark ? "rgba(99, 102, 241, 0.2)" : "#EEF2FF",
                  alignItems: "center",
                  justifyContent: "center",
                  borderWidth: 3,
                  borderColor: isDark ? colors.cardBorder : "#EEF2FF",
                  marginBottom: 12,
                }}
              >
                <Feather name="user" size={42} color={colors.primary} />
              </View>
              <Text style={{ fontSize: 20, fontWeight: "900", color: colors.text, textAlign: "center" }}>
                Khách tham quan
              </Text>
              <Text style={{ fontSize: 13, color: colors.textSecondary, fontWeight: "600", marginTop: 4 }}>
                Chế độ trải nghiệm ứng dụng
              </Text>
              <View
                style={{
                  marginTop: 10,
                  paddingHorizontal: 12,
                  paddingVertical: 4,
                  borderRadius: 12,
                  backgroundColor: isDark ? "#1E293B" : "#F1F5F9",
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 5,
                }}
              >
                <Feather name="shield" size={12} color={colors.primary} />
                <Text style={{ fontSize: 11, fontWeight: "700", color: colors.textSecondary }}>Đang dùng quyền khách</Text>
              </View>
            </>
          ) : (
            <>
              {/* Avatar Container với Badge Camera */}
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={openAvatarModal}
                style={{ position: "relative", marginBottom: 12 }}
              >
                {profile.avatar ? (
                  <Image
                    source={{ uri: profile.avatar }}
                    style={{
                      width: 90,
                      height: 90,
                      borderRadius: 45,
                      backgroundColor: isDark ? "#1E293B" : "#E2E8F0",
                      borderWidth: 3,
                      borderColor: isDark ? colors.cardBorder : "#EEF2FF",
                    }}
                  />
                ) : (
                  <View
                    style={{
                      width: 90,
                      height: 90,
                      borderRadius: 45,
                      backgroundColor: colors.primary,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Text style={{ fontSize: 36, fontWeight: "900", color: "#FFFFFF" }}>
                      {profile.ho_ten ? profile.ho_ten.charAt(0).toUpperCase() : "S"}
                    </Text>
                  </View>
                )}

                {/* Nút biểu tượng máy ảnh để thay đổi */}
                <View
                  style={{
                    position: "absolute",
                    bottom: 0,
                    right: 0,
                    width: 30,
                    height: 30,
                    borderRadius: 15,
                    backgroundColor: colors.primary,
                    alignItems: "center",
                    justifyContent: "center",
                    borderWidth: 2.5,
                    borderColor: isDark ? colors.cardBg : "#FFFFFF",
                    shadowColor: "#000",
                    shadowOffset: { width: 0, height: 2 },
                    shadowOpacity: 0.2,
                    shadowRadius: 3,
                    elevation: 4,
                  }}
                >
                  <Feather name="camera" size={13} color="#FFFFFF" />
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={openAvatarModal}
                activeOpacity={0.7}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 4,
                  paddingHorizontal: 12,
                  paddingVertical: 4,
                  borderRadius: 12,
                  backgroundColor: isDark ? "rgba(99, 102, 241, 0.2)" : "#EEF2FF",
                  marginBottom: 10,
                }}
              >
                <Feather name="image" size={12} color={colors.primary} />
                <Text style={{ fontSize: 11, fontWeight: "700", color: colors.primary }}>
                  Đổi ảnh đại diện
                </Text>
              </TouchableOpacity>

              <Text style={{ fontSize: 20, fontWeight: "900", color: colors.text, textAlign: "center" }}>
                {profile.ho_ten}
              </Text>
              <Text style={{ fontSize: 13, color: colors.primary, fontWeight: "700", marginTop: 4 }}>
                MSSV: {profile.mssv || "Chưa có"}
              </Text>
              <View
                style={{
                  marginTop: 10,
                  paddingHorizontal: 12,
                  paddingVertical: 4,
                  borderRadius: 12,
                  backgroundColor: isDark ? "rgba(16, 185, 129, 0.18)" : "#ECFDF5",
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 5,
                }}
              >
                <Feather name="check-circle" size={12} color={isDark ? "#34D399" : "#059669"} />
                <Text style={{ fontSize: 11, fontWeight: "700", color: isDark ? "#34D399" : "#059669" }}>Đang theo học chính quy</Text>
              </View>
            </>
          )}
        </View>

        {/* Thông tin chi tiết (Chỉ sinh viên) */}
        {!isGuest && (
          <>
            <Text style={{ fontSize: 15, fontWeight: "800", color: colors.text, marginBottom: 12 }}>
              Thông tin học tập & liên hệ
            </Text>

            <View
              style={{
                padding: 16,
                borderRadius: 20,
                backgroundColor: colors.cardBg,
                borderWidth: 1,
                borderColor: colors.cardBorder,
                gap: 14,
                marginBottom: 24,
              }}
            >
              <View style={[s.row, s.between]}>
                <View style={[s.row, { gap: 10 }]}>
                  <Feather name="book" size={16} color={colors.primary} />
                  <Text style={{ fontSize: 13, color: colors.textSecondary, fontWeight: "600" }}>Khoa đào tạo</Text>
                </View>
                <Text style={{ fontSize: 13, fontWeight: "700", color: colors.text }}>{profile.khoa || "Chưa cập nhật"}</Text>
              </View>

              <View style={{ height: 1, backgroundColor: colors.cardBorder }} />

              <View style={[s.row, s.between]}>
                <View style={[s.row, { gap: 10 }]}>
                  <Feather name="users" size={16} color={colors.primary} />
                  <Text style={{ fontSize: 13, color: colors.textSecondary, fontWeight: "600" }}>Lớp sinh hoạt</Text>
                </View>
                <Text style={{ fontSize: 13, fontWeight: "700", color: colors.text }}>{profile.lop || "Chưa cập nhật"}</Text>
              </View>

              <View style={{ height: 1, backgroundColor: colors.cardBorder }} />

              <View style={[s.row, s.between]}>
                <View style={[s.row, { gap: 10 }]}>
                  <Feather name="mail" size={16} color={colors.primary} />
                  <Text style={{ fontSize: 13, color: colors.textSecondary, fontWeight: "600" }}>Email trường</Text>
                </View>
                <Text style={{ fontSize: 13, fontWeight: "700", color: colors.text }}>{profile.email || "Chưa cập nhật"}</Text>
              </View>

              <View style={{ height: 1, backgroundColor: colors.cardBorder }} />

              <View style={[s.row, s.between]}>
                <View style={[s.row, { gap: 10 }]}>
                  <Feather name="phone" size={16} color={colors.primary} />
                  <Text style={{ fontSize: 13, color: colors.textSecondary, fontWeight: "600" }}>Số điện thoại</Text>
                </View>
                <Text style={{ fontSize: 13, fontWeight: "700", color: colors.text }}>{profile.so_dien_thoai || "Chưa cập nhật"}</Text>
              </View>
            </View>
          </>
        )}

        {/* Cài đặt & Tiện ích
        <Text style={{ fontSize: 15, fontWeight: "800", color: colors.text, marginBottom: 12 }}>
          Cài đặt & Tiện ích
        </Text>

        <View style={{ gap: 10, marginBottom: 24 }}>
          <TouchableOpacity
            onPress={() => router.push("/(main)/profile/settings")}
            activeOpacity={0.7}
            style={{
              padding: 16,
              borderRadius: 16,
              backgroundColor: colors.cardBg,
              borderWidth: 1,
              borderColor: colors.cardBorder,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <View style={[s.row, { gap: 12 }]}>
              <View
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 10,
                  backgroundColor: isDark ? "rgba(99, 102, 241, 0.2)" : "#EEF2FF",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Feather name="sliders" size={18} color={colors.primary} />
              </View>
              <View>
                <Text style={{ fontSize: 14, fontWeight: "700", color: colors.text }}>
                  Cài đặt ứng dụng
                </Text>
                <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 2 }}>
                  Đổi theme, thông báo, bản đồ, rung...
                </Text>
              </View>
            </View>
            <View style={[s.row, { gap: 6 }]}>
              <Text style={{ fontSize: 12, color: colors.primary, fontWeight: "700" }}>
                {themeMode === "dark" ? "Tối" : themeMode === "light" ? "Sáng" : "Tự động"}
              </Text>
              <Feather name="chevron-right" size={18} color={colors.textMuted} />
            </View>
          </TouchableOpacity>
        </View> */}

        {/* Thiết lập & Bảo mật (Chỉ sinh viên) */}
        {!isGuest && (
          <>
            <Text style={{ fontSize: 15, fontWeight: "800", color: colors.text, marginBottom: 12 }}>
              Bảo mật tài khoản
            </Text>

            <View style={{ gap: 10, marginBottom: 24 }}>
              <TouchableOpacity
                onPress={() => router.push("/(main)/profile/change_password")}
                activeOpacity={0.7}
                style={{
                  padding: 16,
                  borderRadius: 16,
                  backgroundColor: colors.cardBg,
                  borderWidth: 1,
                  borderColor: colors.cardBorder,
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <View style={[s.row, { gap: 12 }]}>
                  <Feather name="lock" size={18} color={colors.primary} />
                  <Text style={{ fontSize: 14, fontWeight: "700", color: colors.text }}>Đổi mật khẩu tài khoản</Text>
                </View>
                <Feather name="chevron-right" size={18} color={colors.textMuted} />
              </TouchableOpacity>

              <TouchableOpacity
                onPress={openEditModal}
                activeOpacity={0.7}
                style={{
                  padding: 16,
                  borderRadius: 16,
                  backgroundColor: colors.cardBg,
                  borderWidth: 1,
                  borderColor: colors.cardBorder,
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <View style={[s.row, { gap: 12 }]}>
                  <Feather name="user-check" size={18} color={colors.primary} />
                  <Text style={{ fontSize: 14, fontWeight: "700", color: colors.text }}>Chỉnh sửa hồ sơ cá nhân</Text>
                </View>
                <Feather name="chevron-right" size={18} color={colors.textMuted} />
              </TouchableOpacity>
            </View>
          </>
        )}

        {/* Nút đăng xuất */}
        <TouchableOpacity
          onPress={handleLogout}
          activeOpacity={0.8}
          style={{
            height: 48,
            borderRadius: 14,
            backgroundColor: isDark ? "rgba(239, 68, 68, 0.15)" : "#FEF2F2",
            borderWidth: 1,
            borderColor: isDark ? "rgba(239, 68, 68, 0.3)" : "#FECACA",
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
          }}
        >
          <Feather name="log-out" size={18} color={isDark ? "#F87171" : "#DC2626"} />
          <Text style={{ fontSize: 14, fontWeight: "800", color: isDark ? "#F87171" : "#DC2626" }}>
            Đăng xuất
          </Text>
        </TouchableOpacity>
        </>
        )}
      </ScrollView>

      <ProfileModals
        colors={colors}
        isDark={isDark}
        currentAvatar={profile.avatar}
        editModalVisible={editModalVisible}
        setEditModalVisible={setEditModalVisible}
        saving={saving}
        editForm={editForm}
        setEditForm={setEditForm}
        openAvatarModalFromEdit={openAvatarModalFromEdit}
        handleSaveProfile={handleSaveProfile}
        logoutModalVisible={logoutModalVisible}
        loggingOut={loggingOut}
        cancelLogout={cancelLogout}
        confirmLogout={confirmLogout}
        avatarModalVisible={avatarModalVisible}
        uploadingAvatar={uploadingAvatar}
        closeAvatarModal={closeAvatarModal}
        handlePickFromLibrary={handlePickFromLibrary}
        handlePickFromCamera={handlePickFromCamera}
        applyAvatar={applyAvatar}
        customAvatarUrl={customAvatarUrl}
        setCustomAvatarUrl={setCustomAvatarUrl}
        handleApplyCustomUrl={handleApplyCustomUrl}
      />
    </View>
  );
}