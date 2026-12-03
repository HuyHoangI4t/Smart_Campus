import React, { useMemo, useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  Modal,
  StyleSheet,
  Pressable,
  ScrollView,
  TextInput,
  Platform,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useTheme } from "../../../context/ThemeContext";
import {
  GPA_GOAL_PRESETS,
  GoalGradeInput,
  ImprovableCourse,
  analyzeCurrentTranscript,
  simulateGoalPlan,
} from "../utils/gpaGoalCalculator";

interface GpaGoalModalProps {
  visible: boolean;
  onClose: () => void;
  grades: GoalGradeInput[];
  targetGpa: number;
  remainingNewCredits: number;
  onChangeTargetGpa: (val: number) => void;
  onChangeRemainingNewCredits: (val: number) => void;
}

type GradeFilter = "FD" | "C" | "B" | "ALL";

export const GpaGoalModal: React.FC<GpaGoalModalProps> = React.memo(function GpaGoalModal({
  visible,
  onClose,
  grades,
  targetGpa,
  remainingNewCredits,
  onChangeTargetGpa,
  onChangeRemainingNewCredits,
}) {
  const { colors, isDark } = useTheme();
  const [selectedRetakeKeys, setSelectedRetakeKeys] = useState<Set<string>>(new Set());
  const [gradeFilter, setGradeFilter] = useState<GradeFilter>("FD");
  const [totalInput, setTotalInput] = useState<string>("130");

  const transcript = useMemo(() => analyzeCurrentTranscript(grades), [grades]);
  const wasVisibleRef = useRef(false);

  useEffect(() => {
    const justOpened = visible && !wasVisibleRef.current;
    wasVisibleRef.current = visible;
    if (!justOpened) return;

    const hasFD = transcript.improvableCourses.some((c) => c.gradeLetter === "F" || c.gradeLetter === "D");
    const hasC = transcript.improvableCourses.some((c) => c.gradeLetter === "C");
    setGradeFilter(hasFD ? "FD" : hasC ? "C" : "ALL");
    setTotalInput(String(transcript.accumulatedCredits + remainingNewCredits));
  }, [visible, transcript.improvableCourses, transcript.accumulatedCredits, remainingNewCredits]);

  const simulation = useMemo(
    () =>
      simulateGoalPlan({
        transcript,
        targetGpa,
        remainingNewCredits,
        selectedRetakeKeys,
      }),
    [transcript, targetGpa, remainingNewCredits, selectedRetakeKeys]
  );

  const filteredImprovable = useMemo(() => {
    return transcript.improvableCourses.filter((c) => {
      if (gradeFilter === "FD") return c.gradeLetter === "F" || c.gradeLetter === "D";
      if (gradeFilter === "C") return c.gradeLetter === "C";
      if (gradeFilter === "B") return c.gradeLetter === "B";
      return true;
    });
  }, [transcript.improvableCourses, gradeFilter]);

  const fdCount = useMemo(
    () => transcript.improvableCourses.filter((c) => c.gradeLetter === "F" || c.gradeLetter === "D").length,
    [transcript.improvableCourses]
  );
  const cCount = useMemo(
    () => transcript.improvableCourses.filter((c) => c.gradeLetter === "C").length,
    [transcript.improvableCourses]
  );
  const bCount = useMemo(
    () => transcript.improvableCourses.filter((c) => c.gradeLetter === "B").length,
    [transcript.improvableCourses]
  );

  const toggleRetakeCourse = (course: ImprovableCourse) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setSelectedRetakeKeys((prev) => {
      const next = new Set(prev);
      if (next.has(course.key)) next.delete(course.key);
      else next.add(course.key);
      return next;
    });
  };

  const applyOptimalSuggestion = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    setSelectedRetakeKeys(new Set(simulation.optimalRetakes.map((c) => c.key)));
  };

  const clearRetakes = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setSelectedRetakeKeys(new Set());
  };

  const adjustTarget = (delta: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const next = Math.min(4.0, Math.max(2.0, Math.round((targetGpa + delta) * 20) / 20));
    onChangeTargetGpa(Number(next.toFixed(2)));
  };

  const handleTotalCreditsChange = (text: string) => {
    const cleaned = text.replace(/[^0-9]/g, "");
    setTotalInput(cleaned);
    if (!cleaned) return;
    const parsed = Math.min(250, Math.max(0, parseInt(cleaned, 10)));
    const nextRemaining = Math.max(0, parsed - transcript.accumulatedCredits);
    onChangeRemainingNewCredits(nextRemaining);
  };

  const handleTotalCreditsBlur = () => {
    const parsed = parseInt(totalInput, 10);
    if (isNaN(parsed) || !totalInput) {
      setTotalInput(String(transcript.accumulatedCredits + remainingNewCredits));
      return;
    }
    const clampedTotal = Math.min(250, Math.max(transcript.accumulatedCredits, parsed));
    setTotalInput(String(clampedTotal));
    onChangeRemainingNewCredits(Math.max(0, clampedTotal - transcript.accumulatedCredits));
  };

  const bannerTheme = simulation.simulatedReached
    ? {
        bg: isDark ? "rgba(16, 185, 129, 0.14)" : "#ECFDF5",
        border: isDark ? "rgba(16, 185, 129, 0.35)" : "#A7F3D0",
        accent: isDark ? "#34D399" : "#059669",
        icon: "check-circle" as const,
      }
    : {
        bg: isDark ? "rgba(245, 158, 11, 0.14)" : "#FFFBEB",
        border: isDark ? "rgba(245, 158, 11, 0.35)" : "#FDE68A",
        accent: isDark ? "#FBBF24" : "#D97706",
        icon: "alert-triangle" as const,
      };

  const renderShortHint = () => {
    if (transcript.gradedCredits === 0 && remainingNewCredits === 0) {
      return "Tăng số tín chỉ còn lại để tính";
    }
    if (simulation.alreadyReached && simulation.selectedRetakeCount === 0) {
      return `Đã đạt ${simulation.targetLabel} • A full max ${simulation.maxGpaAllANewOnly.toFixed(2)}`;
    }
    if (simulation.canReachAllANewOnly && simulation.selectedRetakeCount === 0) {
      const parts: string[] = [];
      if (simulation.creditsANeeded > 0) parts.push(`${simulation.creditsANeeded} TC A`);
      if (simulation.creditsBNeeded > 0) parts.push(`${simulation.creditsBNeeded} TC B`);
      if (simulation.creditsCNeeded > 0) parts.push(`${simulation.creditsCNeeded} TC C`);
      return parts.length > 0
        ? `Tối thiểu: ${parts.join(" + ")}`
        : `Chỉ cần đạt hết ${remainingNewCredits} TC mới`;
    }
    if (simulation.selectedRetakeCount > 0) {
      return simulation.simulatedReached
        ? `A full + ${simulation.selectedRetakeCredits} TC cải thiện → Đạt!`
        : `Còn thiếu ${(targetGpa - simulation.simulatedGpa).toFixed(2)}đ GPA`;
    }
    if (simulation.canReachWithOptimalRetakes && simulation.optimalRetakes.length > 0) {
      return `A full chưa đủ • Cần nâng ${simulation.optimalRetakeCredits} TC (${simulation.optimalRetakes.length} môn) lên A`;
    }
    return `Chưa đạt mốc ${targetGpa.toFixed(2)}`;
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Đóng" />

        <View
          style={[
            styles.modalBox,
            {
              backgroundColor: colors.cardBg,
              borderColor: isDark ? "rgba(255,255,255,0.12)" : "#E2E8F0",
            },
          ]}
        >
          {/* Header */}
          <View style={styles.headerRow}>
            <View>
              <Text style={[styles.headerTitle, { color: colors.text }]}>Mục tiêu GPA</Text>
              <Text style={[styles.headerSub, { color: colors.textSecondary }]}>
                Hiện tại {transcript.currentGpa4.toFixed(2)} • {transcript.gradedCredits} TC tính GPA
              </Text>
            </View>

            <Pressable
              onPress={onClose}
              style={({ pressed }) => [
                styles.iconCloseBtn,
                { backgroundColor: isDark ? "#1E293B" : "#F1F5F9" },
                pressed && { opacity: 0.7 },
              ]}
              hitSlop={8}
            >
              <Feather name="x" size={18} color={colors.textSecondary} />
            </Pressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ maxHeight: 490 }}>
            {/* Kết quả chính */}
            <View style={[styles.resultBanner, { backgroundColor: bannerTheme.bg, borderColor: bannerTheme.border }]}>
              <View style={styles.resultTopRow}>
                <View>
                  <Text style={[styles.resultCaption, { color: bannerTheme.accent }]}>
                    {simulation.selectedRetakeCount > 0
                      ? `A FULL + ${simulation.selectedRetakeCount} MÔN NÂNG A`
                      : `NẾU A FULL (${remainingNewCredits} TC)`}
                  </Text>
                  <View style={{ flexDirection: "row", alignItems: "baseline", gap: 8, marginTop: 2 }}>
                    <Text style={[styles.resultBigNumber, { color: colors.text }]}>
                      {simulation.simulatedGpa.toFixed(2)}
                    </Text>
                    <View style={[styles.rankPill, { backgroundColor: `${simulation.simulatedRank.color}20`, borderColor: `${simulation.simulatedRank.color}45` }]}>
                      <Text style={[styles.rankPillText, { color: simulation.simulatedRank.color }]}>
                        {simulation.simulatedRank.label}
                      </Text>
                    </View>
                  </View>
                </View>

                <View style={[styles.statusBadge, { backgroundColor: `${bannerTheme.accent}18`, borderColor: bannerTheme.border }]}>
                  <Feather name={bannerTheme.icon} size={13} color={bannerTheme.accent} />
                  <Text style={[styles.statusBadgeText, { color: bannerTheme.accent }]}>
                    {simulation.simulatedReached ? `Đạt ${targetGpa.toFixed(2)}` : `Thiếu ${(targetGpa - simulation.simulatedGpa).toFixed(2)}`}
                  </Text>
                </View>
              </View>

              <Text style={[styles.verdictText, { color: colors.textSecondary }]}>
                {renderShortHint()}
              </Text>

              {!simulation.canReachAllANewOnly &&
                simulation.optimalRetakes.length > 0 &&
                simulation.selectedRetakeCount === 0 && (
                  <Pressable
                    onPress={applyOptimalSuggestion}
                    style={({ pressed }) => [
                      styles.autoSuggestBtn,
                      { backgroundColor: colors.primary },
                      pressed && { opacity: 0.85 },
                    ]}
                  >
                    <Feather name="zap" size={14} color="#FFFFFF" />
                    <Text style={styles.autoSuggestBtnText}>
                      Chọn {simulation.optimalRetakes.length} môn gợi ý → {simulation.gpaWithOptimalRetakes.toFixed(2)}
                    </Text>
                  </Pressable>
                )}
            </View>

            {/* Mục tiêu */}
            <View style={styles.sectionBlock}>
              <View style={styles.sectionHeaderRow}>
                <Text style={[styles.sectionLabel, { color: colors.text }]}>Mục tiêu</Text>
                <View style={styles.stepperGroup}>
                  <Pressable
                    onPress={() => adjustTarget(-0.05)}
                    style={[styles.stepBtn, { backgroundColor: isDark ? "#1E293B" : "#F1F5F9", borderColor: colors.cardBorder }]}
                  >
                    <Feather name="minus" size={14} color={colors.text} />
                  </Pressable>
                  <Text style={[styles.stepValue, { color: colors.primary }]}>{targetGpa.toFixed(2)}</Text>
                  <Pressable
                    onPress={() => adjustTarget(0.05)}
                    style={[styles.stepBtn, { backgroundColor: isDark ? "#1E293B" : "#F1F5F9", borderColor: colors.cardBorder }]}
                  >
                    <Feather name="plus" size={14} color={colors.text} />
                  </Pressable>
                </View>
              </View>

              <View style={styles.presetRow}>
                {GPA_GOAL_PRESETS.map((preset) => {
                  const active = Math.abs(targetGpa - preset.gpa) < 0.01;
                  return (
                    <Pressable
                      key={preset.id}
                      onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                        onChangeTargetGpa(preset.gpa);
                      }}
                      style={({ pressed }) => [
                        styles.presetChip,
                        {
                          backgroundColor: active ? preset.color : isDark ? "#0F172A" : "#F8FAFC",
                          borderColor: active ? preset.color : colors.cardBorder,
                        },
                        pressed && { opacity: 0.8 },
                      ]}
                    >
                      <Text style={[styles.presetChipText, { color: active ? "#FFFFFF" : colors.textSecondary }]}>
                        {preset.label} {preset.gpa.toFixed(1)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Tổng tín chỉ khóa */}
            <View style={styles.sectionBlock}>
              <View style={styles.sectionHeaderRow}>
                <View>
                  <Text style={[styles.sectionLabel, { color: colors.text }]}>Tổng tín chỉ</Text>
                  <Text style={{ fontSize: 11, color: colors.textMuted, marginTop: 2 }}>
                    Còn lại: {remainingNewCredits} TC
                  </Text>
                </View>

                <View
                  style={[
                    styles.inputBox,
                    {
                      backgroundColor: isDark ? "#0F172A" : "#F8FAFC",
                      borderColor: colors.cardBorder,
                    },
                  ]}
                >
                  <TextInput
                    value={totalInput}
                    onChangeText={handleTotalCreditsChange}
                    onBlur={handleTotalCreditsBlur}
                    keyboardType="number-pad"
                    maxLength={3}
                    placeholder="130"
                    placeholderTextColor={colors.textMuted}
                    style={[
                      styles.creditInput,
                      { color: isDark ? colors.accentLight : colors.primary },
                      Platform.OS === "web" ? ({ outlineStyle: "none" } as any) : null,
                    ]}
                    selectTextOnFocus
                    accessibilityLabel="Nhập tổng số tín chỉ khóa học"
                  />
                  <Text style={{ fontSize: 12, fontWeight: "700", color: colors.textMuted }}>TC</Text>
                </View>
              </View>
            </View>

            {/* Môn học lại / cải thiện */}
            {transcript.improvableCourses.length > 0 && (
              <View style={styles.sectionBlock}>
                <View style={styles.sectionHeaderRow}>
                  <Text style={[styles.sectionLabel, { color: colors.text }]}>
                    Thử nâng lên A
                  </Text>
                  {selectedRetakeKeys.size > 0 ? (
                    <Pressable onPress={clearRetakes} style={styles.clearLinkBtn} hitSlop={8}>
                      <Text style={{ fontSize: 12, fontWeight: "700", color: "#EF4444" }}>
                        Bỏ chọn ({selectedRetakeKeys.size})
                      </Text>
                    </Pressable>
                  ) : simulation.optimalRetakes.length > 0 ? (
                    <Pressable onPress={applyOptimalSuggestion} style={styles.clearLinkBtn} hitSlop={8}>
                      <Text style={{ fontSize: 12, fontWeight: "700", color: colors.primary }}>
                        Gợi ý
                      </Text>
                    </Pressable>
                  ) : null}
                </View>

                <View style={[styles.filterTabsRow, { marginTop: 8 }]}>
                  {[
                    { id: "FD" as const, label: `F/D (${fdCount})` },
                    { id: "C" as const, label: `C (${cCount})` },
                    { id: "B" as const, label: `B (${bCount})` },
                    { id: "ALL" as const, label: `Tất cả (${transcript.improvableCourses.length})` },
                  ].map((tab) => {
                    const active = gradeFilter === tab.id;
                    return (
                      <Pressable
                        key={tab.id}
                        onPress={() => setGradeFilter(tab.id)}
                        style={[
                          styles.filterTab,
                          {
                            backgroundColor: active ? colors.primary : isDark ? "#0F172A" : "#F1F5F9",
                            borderColor: active ? colors.primary : colors.cardBorder,
                          },
                        ]}
                      >
                        <Text style={{ fontSize: 11, fontWeight: "700", color: active ? "#FFFFFF" : colors.textSecondary }}>
                          {tab.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <View style={{ gap: 6, marginTop: 8 }}>
                  {filteredImprovable.length === 0 ? (
                    <Text style={{ fontSize: 12, color: colors.textMuted, paddingVertical: 10, textAlign: "center" }}>
                      Không có môn nào.
                    </Text>
                  ) : (
                    filteredImprovable.map((c) => {
                      const isChecked = selectedRetakeKeys.has(c.key);
                      const letterColor =
                        c.gradeLetter === "F"
                          ? "#EF4444"
                          : c.gradeLetter === "D"
                          ? "#D97706"
                          : c.gradeLetter === "C"
                          ? "#F59E0B"
                          : "#3B82F6";

                      return (
                        <Pressable
                          key={c.key}
                          onPress={() => toggleRetakeCourse(c)}
                          style={({ pressed }) => [
                            styles.coursePickRow,
                            {
                              backgroundColor: isChecked
                                ? isDark
                                  ? "rgba(16,185,129,0.12)"
                                  : "#ECFDF5"
                                : isDark
                                ? "#0F172A"
                                : "#F8FAFC",
                              borderColor: isChecked ? "#10B981" : colors.cardBorder,
                            },
                            pressed && { opacity: 0.8 },
                          ]}
                        >
                          <View
                            style={[
                              styles.checkbox,
                              {
                                backgroundColor: isChecked ? "#10B981" : "transparent",
                                borderColor: isChecked ? "#10B981" : colors.textMuted,
                              },
                            ]}
                          >
                            {isChecked && <Feather name="check" size={12} color="#FFFFFF" />}
                          </View>

                          <View style={{ flex: 1, paddingRight: 8 }}>
                            <Text style={{ fontSize: 12.5, fontWeight: "700", color: colors.text }} numberOfLines={1}>
                              {c.name}
                            </Text>
                            <Text style={{ fontSize: 11, color: colors.textMuted, marginTop: 1 }}>
                              {c.credits} TC •{" "}
                              <Text style={{ color: letterColor, fontWeight: "800" }}>
                                {c.gradeLetter} ({c.grade10.toFixed(1)})
                              </Text>
                            </Text>
                          </View>

                          <View style={[styles.gainBadge, { backgroundColor: isDark ? "rgba(16,185,129,0.18)" : "#D1FAE5" }]}>
                            <Text style={{ fontSize: 11, fontWeight: "800", color: isDark ? "#34D399" : "#047857" }}>
                              +{Number.isInteger(c.maxGainPoints) ? c.maxGainPoints.toFixed(0) : c.maxGainPoints.toFixed(1)}đ
                            </Text>
                          </View>
                        </Pressable>
                      );
                    })
                  )}
                </View>
              </View>
            )}
          </ScrollView>

          <Pressable
            onPress={onClose}
            style={({ pressed }) => [
              styles.closeButton,
              {
                backgroundColor: isDark ? "#1E293B" : "#F1F5F9",
                borderColor: isDark ? "#334155" : "#E2E8F0",
              },
              pressed && { opacity: 0.75 },
            ]}
          >
            <Text style={[styles.closeButtonText, { color: colors.text }]}>Đóng</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
});

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.65)",
    justifyContent: "center",
    alignItems: "center",
    padding: 16,
  },
  modalBox: {
    width: "100%",
    maxWidth: 430,
    borderRadius: 24,
    padding: 18,
    borderWidth: 1,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.28,
    shadowRadius: 20,
    elevation: 12,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: "900",
  },
  headerSub: {
    fontSize: 11.5,
    fontWeight: "600",
    marginTop: 2,
  },
  iconCloseBtn: {
    width: 34,
    height: 34,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  resultBanner: {
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 14,
  },
  resultTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 8,
  },
  resultCaption: {
    fontSize: 10.5,
    fontWeight: "800",
    letterSpacing: 0.4,
  },
  resultBigNumber: {
    fontSize: 28,
    fontWeight: "900",
    lineHeight: 34,
  },
  rankPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    borderWidth: 1,
  },
  rankPillText: {
    fontSize: 11,
    fontWeight: "800",
  },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    borderWidth: 1,
  },
  statusBadgeText: {
    fontSize: 11.5,
    fontWeight: "800",
  },
  verdictText: {
    fontSize: 12.5,
    fontWeight: "700",
    marginTop: 8,
  },
  autoSuggestBtn: {
    marginTop: 10,
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: 11,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  autoSuggestBtnText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "800",
  },
  sectionBlock: {
    marginBottom: 14,
  },
  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: "800",
  },
  stepperGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  stepBtn: {
    minWidth: 28,
    height: 28,
    paddingHorizontal: 6,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  stepValue: {
    fontSize: 13.5,
    fontWeight: "900",
    minWidth: 38,
    textAlign: "center",
  },
  presetRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 8,
  },
  presetChip: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  presetChipText: {
    fontSize: 11.5,
    fontWeight: "800",
  },
  inputBox: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    height: 40,
    borderRadius: 11,
    borderWidth: 1,
    gap: 6,
  },
  creditInput: {
    fontSize: 15,
    fontWeight: "900",
    minWidth: 42,
    textAlign: "right",
    paddingVertical: 0,
  },
  clearLinkBtn: {
    paddingVertical: 4,
    paddingHorizontal: 6,
  },
  filterTabsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  filterTab: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
  },
  coursePickRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  gainBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  closeButton: {
    width: "100%",
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 6,
    minHeight: 44,
  },
  closeButtonText: {
    fontSize: 14,
    fontWeight: "800",
  },
});
