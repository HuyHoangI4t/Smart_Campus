import AsyncStorage from "@react-native-async-storage/async-storage";
import { buildScheduleWidgetData, GradesWidgetData } from "../widgets/widgetData";

const GRADES_WIDGET_KEY = "@widget_grades_data";
const SCHEDULE_WIDGET_KEY = "@widget_schedule_data";

export async function saveGradesForWidget(
  gpaSummary: {
    gpa4?: string | number;
    gpa10?: string | number;
    totalCredits?: number;
    programCredits?: number;
    rank?: string;
    rankColor?: string;
    recentCourse?: string;
    recentGrade?: string;
  } | null,
  studentInfo?: { name?: string; mssv?: string }
) {
  try {
    const payload: GradesWidgetData = {
      gpa4: gpaSummary?.gpa4 !== undefined && gpaSummary?.gpa4 !== null ? String(gpaSummary.gpa4) : "--",
      gpa10: gpaSummary?.gpa10 !== undefined && gpaSummary?.gpa10 !== null ? String(gpaSummary.gpa10) : "--",
      totalCredits: gpaSummary?.totalCredits !== undefined && gpaSummary?.totalCredits !== null ? Number(gpaSummary.totalCredits) : 0,
      programCredits: gpaSummary?.programCredits ?? 130,
      rank: gpaSummary?.rank || "Chưa có",
      rankColor: gpaSummary?.rankColor || "#10B981",
      studentName: studentInfo?.name || "Sinh viên",
      mssv: studentInfo?.mssv || "",
      recentCourse: gpaSummary?.recentCourse || "",
      recentGrade: gpaSummary?.recentGrade || "",
      isLoggedIn: Boolean(studentInfo?.mssv && studentInfo.mssv !== "guest"),
    };
    await AsyncStorage.setItem(GRADES_WIDGET_KEY, JSON.stringify(payload));
  } catch (error) {
    console.warn("Lỗi lưu dữ liệu widget điểm số:", error);
  }
}

export async function saveScheduleForWidget(todayClasses: unknown[] = []) {
  try {
    await AsyncStorage.setItem(SCHEDULE_WIDGET_KEY, JSON.stringify(buildScheduleWidgetData(todayClasses)));
  } catch (error) {
    console.warn("Lỗi lưu dữ liệu widget lịch học:", error);
  }
}

export async function syncAllWidgets() {}
