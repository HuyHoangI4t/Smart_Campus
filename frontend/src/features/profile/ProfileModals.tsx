import React from "react";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import type { ThemeColors } from "../../context/ThemeContext";
import { mainStyles as s } from "../../constants/globalStyles";

export interface ProfileEditForm {
  ho_ten: string;
  email: string;
  so_dien_thoai: string;
  lop: string;
  khoa: string;
  avatar: string;
}

interface ProfileModalsProps {
  colors: ThemeColors;
  isDark: boolean;
  currentAvatar?: string;
  editModalVisible: boolean;
  setEditModalVisible: React.Dispatch<React.SetStateAction<boolean>>;
  saving: boolean;
  editForm: ProfileEditForm;
  setEditForm: React.Dispatch<React.SetStateAction<ProfileEditForm>>;
  openAvatarModalFromEdit: () => void;
  handleSaveProfile: () => void;
  logoutModalVisible: boolean;
  loggingOut: boolean;
  cancelLogout: () => void;
  confirmLogout: () => void;
  avatarModalVisible: boolean;
  uploadingAvatar: boolean;
  closeAvatarModal: () => void;
  handlePickFromLibrary: () => void;
  handlePickFromCamera: () => void;
  applyAvatar: (uri: string) => void;
  customAvatarUrl: string;
  setCustomAvatarUrl: React.Dispatch<React.SetStateAction<string>>;
  handleApplyCustomUrl: () => void;
}

const PRESET_AVATARS = [
  { id: "1", label: "Sinh viên Nam 1", uri: "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=250&q=80" },
  { id: "2", label: "Sinh viên Nữ 1", uri: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=250&q=80" },
  { id: "3", label: "Sinh viên Nam 2", uri: "https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?auto=format&fit=crop&w=250&q=80" },
  { id: "4", label: "Sinh viên Nữ 2", uri: "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&w=250&q=80" },
  { id: "5", label: "Avatar 3D Nam", uri: "https://cdn-icons-png.flaticon.com/512/3135/3135715.png" },
  { id: "6", label: "Avatar 3D Nữ", uri: "https://cdn-icons-png.flaticon.com/512/3135/3135789.png" },
];

export function ProfileModals({
  colors,
  isDark,
  currentAvatar,
  editModalVisible,
  setEditModalVisible,
  saving,
  editForm,
  setEditForm,
  openAvatarModalFromEdit,
  handleSaveProfile,
  logoutModalVisible,
  loggingOut,
  cancelLogout,
  confirmLogout,
  avatarModalVisible,
  uploadingAvatar,
  closeAvatarModal,
  handlePickFromLibrary,
  handlePickFromCamera,
  applyAvatar,
  customAvatarUrl,
  setCustomAvatarUrl,
  handleApplyCustomUrl,
}: ProfileModalsProps) {
  return (
    <>
      {/* Edit Profile Modal */}
      <Modal
        visible={editModalVisible}
        transparent={true}
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => {
          if (!saving) setEditModalVisible(false);
        }}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={{
            flex: 1,
            backgroundColor: "rgba(15, 23, 42, 0.55)",
            justifyContent: "flex-end",
          }}
        >
          <TouchableOpacity
            activeOpacity={1}
            onPress={() => {
              if (!saving) setEditModalVisible(false);
            }}
            style={{ flex: 1 }}
          />
          <View
            style={{
              backgroundColor: colors.cardBg,
              borderTopLeftRadius: 24,
              borderTopRightRadius: 24,
              padding: 24,
              maxHeight: "85%",
            }}
          >
            <View style={[s.row, s.between, { marginBottom: 20 }]}>
              <Text style={{ fontSize: 18, fontWeight: "900", color: colors.text }}>Cập nhật hồ sơ</Text>
              <TouchableOpacity onPress={() => {
                if (!saving) setEditModalVisible(false);
              }}>
                <Feather name="x" size={22} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              <View style={{ alignItems: "center", marginBottom: 16 }}>
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={openAvatarModalFromEdit}
                  style={{ position: "relative" }}
                >
                  {editForm.avatar ? (
                    <Image
                      source={{ uri: editForm.avatar }}
                      style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: isDark ? "#1E293B" : "#E2E8F0" }}
                    />
                  ) : (
                    <View
                      style={{
                        width: 72,
                        height: 72,
                        borderRadius: 36,
                        backgroundColor: colors.primary,
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <Feather name="user" size={32} color="#FFFFFF" />
                    </View>
                  )}
                  <View
                    style={{
                      position: "absolute",
                      bottom: 0,
                      right: 0,
                      width: 24,
                      height: 24,
                      borderRadius: 12,
                      backgroundColor: colors.primary,
                      alignItems: "center",
                      justifyContent: "center",
                      borderWidth: 2,
                      borderColor: isDark ? colors.cardBg : "#FFFFFF",
                    }}
                  >
                    <Feather name="camera" size={11} color="#FFFFFF" />
                  </View>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={openAvatarModalFromEdit}
                  style={{ marginTop: 6 }}
                >
                  <Text style={{ fontSize: 12, fontWeight: "700", color: colors.primary }}>
                    Thay đổi ảnh đại diện
                  </Text>
                </TouchableOpacity>
              </View>

              <Text style={{ fontSize: 12, fontWeight: "700", color: colors.textSecondary, marginBottom: 4 }}>Họ và tên</Text>
              <TextInput
                value={editForm.ho_ten}
                onChangeText={(t) => setEditForm((f) => ({ ...f, ho_ten: t }))}
                style={[
                  {
                    height: 44,
                    borderRadius: 12,
                    borderWidth: 1,
                    borderColor: colors.cardBorder,
                    paddingHorizontal: 12,
                    fontSize: 14,
                    marginBottom: 12,
                    color: colors.text,
                    backgroundColor: isDark ? "#0F172A" : colors.cardBg,
                  },
                  Platform.OS === "web" ? ({ outlineStyle: "none" } as any) : null,
                ]}
              />

              <Text style={{ fontSize: 12, fontWeight: "700", color: colors.textSecondary, marginBottom: 4 }}>Email</Text>
              <TextInput
                value={editForm.email}
                onChangeText={(t) => setEditForm((f) => ({ ...f, email: t }))}
                keyboardType="email-address"
                style={[
                  {
                    height: 44,
                    borderRadius: 12,
                    borderWidth: 1,
                    borderColor: colors.cardBorder,
                    paddingHorizontal: 12,
                    fontSize: 14,
                    marginBottom: 12,
                    color: colors.text,
                    backgroundColor: isDark ? "#0F172A" : colors.cardBg,
                  },
                  Platform.OS === "web" ? ({ outlineStyle: "none" } as any) : null,
                ]}
              />

              <Text style={{ fontSize: 12, fontWeight: "700", color: colors.textSecondary, marginBottom: 4 }}>Số điện thoại</Text>
              <TextInput
                value={editForm.so_dien_thoai}
                onChangeText={(t) => setEditForm((f) => ({ ...f, so_dien_thoai: t }))}
                placeholder="Nhập số điện thoại (ví dụ: 0912345678)"
                placeholderTextColor={colors.textMuted}
                keyboardType="phone-pad"
                style={[
                  {
                    height: 44,
                    borderRadius: 12,
                    borderWidth: 1,
                    borderColor: colors.cardBorder,
                    paddingHorizontal: 12,
                    fontSize: 14,
                    marginBottom: 12,
                    color: colors.text,
                    backgroundColor: isDark ? "#0F172A" : colors.cardBg,
                  },
                  Platform.OS === "web" ? ({ outlineStyle: "none" } as any) : null,
                ]}
              />

              <Text style={{ fontSize: 12, fontWeight: "700", color: colors.textSecondary, marginBottom: 4 }}>Lớp sinh hoạt</Text>
              <TextInput
                value={editForm.lop}
                onChangeText={(t) => setEditForm((f) => ({ ...f, lop: t }))}
                placeholder="Ví dụ: Kỹ thuật phần mềm K23"
                placeholderTextColor={colors.textMuted}
                style={[
                  {
                    height: 44,
                    borderRadius: 12,
                    borderWidth: 1,
                    borderColor: colors.cardBorder,
                    paddingHorizontal: 12,
                    fontSize: 14,
                    marginBottom: 12,
                    color: colors.text,
                    backgroundColor: isDark ? "#0F172A" : colors.cardBg,
                  },
                  Platform.OS === "web" ? ({ outlineStyle: "none" } as any) : null,
                ]}
              />

              <Text style={{ fontSize: 12, fontWeight: "700", color: colors.textSecondary, marginBottom: 4 }}>Khoa</Text>
              <TextInput
                value={editForm.khoa}
                onChangeText={(t) => setEditForm((f) => ({ ...f, khoa: t }))}
                placeholder="Ví dụ: Công nghệ Thông tin"
                placeholderTextColor={colors.textMuted}
                style={{
                  height: 44,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: colors.cardBorder,
                  paddingHorizontal: 12,
                  fontSize: 14,
                  marginBottom: 20,
                  color: colors.text,
                  backgroundColor: isDark ? "#0F172A" : colors.cardBg,
                }}
              />

              <TouchableOpacity
                onPress={handleSaveProfile}
                disabled={saving}
                style={{
                  height: 48,
                  borderRadius: 14,
                  backgroundColor: colors.primary,
                  alignItems: "center",
                  justifyContent: "center",
                  marginBottom: 10,
                }}
              >
                {saving ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={{ fontSize: 15, fontWeight: "800", color: "#FFFFFF" }}>Lưu thay đổi</Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Modal Popup Xác nhận Đăng xuất */}
      <Modal
        visible={logoutModalVisible}
        transparent={true}
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => {
          if (!loggingOut) cancelLogout();
        }}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: "rgba(15, 23, 42, 0.55)",
            justifyContent: "center",
            alignItems: "center",
            padding: 24,
          }}
        >
          <TouchableOpacity activeOpacity={1} onPress={cancelLogout} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} />
          <View
            style={{
              width: "100%",
              maxWidth: 340,
              backgroundColor: colors.cardBg,
              borderRadius: 24,
              padding: 24,
              alignItems: "center",
              borderWidth: isDark ? 1 : 0,
              borderColor: colors.cardBorder,
              shadowColor: "#000",
              shadowOffset: { width: 0, height: 4 },
              shadowOpacity: 0.15,
              shadowRadius: 12,
              elevation: 8,
            }}
          >
            <View
              style={{
                width: 56,
                height: 56,
                borderRadius: 28,
                backgroundColor: isDark ? "rgba(239, 68, 68, 0.18)" : "#FEF2F2",
                alignItems: "center",
                justifyContent: "center",
                marginBottom: 16,
              }}
            >
              <Feather name="log-out" size={26} color="#DC2626" />
            </View>

            <Text
              style={{
                fontSize: 18,
                fontWeight: "900",
                color: colors.text,
                marginBottom: 8,
                textAlign: "center",
              }}
            >
              Đăng xuất
            </Text>

            <Text
              style={{
                fontSize: 14,
                color: colors.textSecondary,
                textAlign: "center",
                lineHeight: 20,
                marginBottom: 24,
              }}
            >
              Bạn có chắc chắn muốn đăng xuất tài khoản khỏi thiết bị này?
            </Text>

            <View style={{ flexDirection: "row", gap: 12, width: "100%" }}>
              <TouchableOpacity
                onPress={cancelLogout}
                disabled={loggingOut}
                activeOpacity={0.7}
                style={{
                  flex: 1,
                  height: 46,
                  borderRadius: 12,
                  backgroundColor: isDark ? "#334155" : "#F1F5F9",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Text style={{ fontSize: 14, fontWeight: "700", color: isDark ? "#F8FAFC" : colors.textSecondary }}>
                  Hủy
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={confirmLogout}
                disabled={loggingOut}
                activeOpacity={0.8}
                style={{
                  flex: 1,
                  height: 46,
                  borderRadius: 12,
                  backgroundColor: "#DC2626",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {loggingOut ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={{ fontSize: 14, fontWeight: "800", color: "#FFFFFF" }}>
                    Xác nhận
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal Thay đổi ảnh đại diện */}
      <Modal
        visible={avatarModalVisible}
        transparent={true}
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => {
          if (!uploadingAvatar) closeAvatarModal();
        }}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: "rgba(15, 23, 42, 0.55)",
            justifyContent: "flex-end",
          }}
        >
          <TouchableOpacity
            activeOpacity={1}
            onPress={() => {
              if (!uploadingAvatar) closeAvatarModal();
            }}
            style={{ flex: 1 }}
          />
          <View
            style={{
              backgroundColor: colors.cardBg,
              borderTopLeftRadius: 24,
              borderTopRightRadius: 24,
              padding: 24,
              maxHeight: "85%",
            }}
          >
            <View style={[s.row, s.between, { marginBottom: 18 }]}>
              <View>
                <Text style={{ fontSize: 18, fontWeight: "900", color: colors.text }}>
                  Chọn ảnh đại diện
                </Text>
                <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 2 }}>
                  Tải ảnh từ máy, chụp ảnh mới hoặc chọn avatar mẫu
                </Text>
              </View>
              <TouchableOpacity onPress={closeAvatarModal}>
                <Feather name="x" size={22} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {uploadingAvatar && (
                <View
                  style={{
                    padding: 14,
                    backgroundColor: isDark ? "rgba(99, 102, 241, 0.2)" : "#EEF2FF",
                    borderRadius: 12,
                    alignItems: "center",
                    marginBottom: 16,
                  }}
                >
                  <ActivityIndicator size="small" color={colors.primary} />
                  <Text style={{ fontSize: 13, fontWeight: "700", color: colors.primary, marginTop: 6 }}>
                    Đang lưu ảnh đại diện...
                  </Text>
                </View>
              )}

              <View style={{ flexDirection: "row", gap: 12, marginBottom: 20 }}>
                <TouchableOpacity
                  onPress={handlePickFromLibrary}
                  disabled={uploadingAvatar}
                  activeOpacity={0.8}
                  style={{
                    flex: 1,
                    padding: 16,
                    borderRadius: 16,
                    backgroundColor: isDark ? "rgba(99, 102, 241, 0.15)" : "#EEF2FF",
                    borderWidth: 1.5,
                    borderColor: isDark ? "rgba(99, 102, 241, 0.3)" : "#C7D2FE",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 8,
                  }}
                >
                  <View
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: 22,
                      backgroundColor: isDark ? "#0F172A" : "#FFFFFF",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Feather name="image" size={22} color={colors.primary} />
                  </View>
                  <Text style={{ fontSize: 13, fontWeight: "800", color: colors.primary }}>
                    Thư viện ảnh
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={handlePickFromCamera}
                  disabled={uploadingAvatar}
                  activeOpacity={0.8}
                  style={{
                    flex: 1,
                    padding: 16,
                    borderRadius: 16,
                    backgroundColor: isDark ? "rgba(16, 185, 129, 0.15)" : "#ECFDF5",
                    borderWidth: 1.5,
                    borderColor: isDark ? "rgba(16, 185, 129, 0.3)" : "#A7F3D0",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 8,
                  }}
                >
                  <View
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: 22,
                      backgroundColor: isDark ? "#0F172A" : "#FFFFFF",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Feather name="camera" size={22} color={isDark ? "#34D399" : "#059669"} />
                  </View>
                  <Text style={{ fontSize: 13, fontWeight: "800", color: isDark ? "#34D399" : "#059669" }}>
                    Chụp ảnh mới
                  </Text>
                </TouchableOpacity>
              </View>

              <Text style={{ fontSize: 13, fontWeight: "800", color: colors.text, marginBottom: 10 }}>
                Hoặc chọn mẫu sinh viên có sẵn
              </Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12, marginBottom: 20 }}>
                {PRESET_AVATARS.map((item) => (
                  <TouchableOpacity
                    key={item.id}
                    onPress={() => applyAvatar(item.uri)}
                    disabled={uploadingAvatar}
                    activeOpacity={0.7}
                    style={{
                      width: "30%",
                      alignItems: "center",
                      padding: 8,
                      borderRadius: 14,
                      backgroundColor: currentAvatar === item.uri
                        ? (isDark ? "rgba(99, 102, 241, 0.25)" : "#EEF2FF")
                        : (isDark ? "#0F172A" : colors.muted),
                      borderWidth: currentAvatar === item.uri ? 2 : 1,
                      borderColor: currentAvatar === item.uri ? colors.primary : (isDark ? colors.cardBorder : "transparent"),
                    }}
                  >
                    <Image
                      source={{ uri: item.uri }}
                      style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: isDark ? "#334155" : "#CBD5E1" }}
                    />
                    <Text
                      style={{
                        fontSize: 11,
                        fontWeight: "600",
                        color: colors.textSecondary,
                        marginTop: 6,
                        textAlign: "center",
                      }}
                    >
                      {item.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={{ fontSize: 13, fontWeight: "800", color: colors.text, marginBottom: 8 }}>
                Hoặc dán đường dẫn ảnh (URL)
              </Text>
              <View style={{ flexDirection: "row", gap: 8, marginBottom: 24 }}>
                <TextInput
                  placeholder="https://example.com/avatar.jpg"
                  placeholderTextColor={colors.textMuted}
                  value={customAvatarUrl}
                  onChangeText={setCustomAvatarUrl}
                  style={{
                    flex: 1,
                    height: 44,
                    borderRadius: 12,
                    borderWidth: 1,
                    borderColor: colors.cardBorder,
                    paddingHorizontal: 12,
                    fontSize: 13,
                    color: colors.text,
                    backgroundColor: isDark ? "#0F172A" : colors.muted,
                  }}
                />
                <TouchableOpacity
                  onPress={handleApplyCustomUrl}
                  disabled={uploadingAvatar}
                  activeOpacity={0.8}
                  style={{
                    height: 44,
                    paddingHorizontal: 16,
                    borderRadius: 12,
                    backgroundColor: colors.primary,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Text style={{ fontSize: 13, fontWeight: "800", color: "#FFFFFF" }}>Áp dụng</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
}
