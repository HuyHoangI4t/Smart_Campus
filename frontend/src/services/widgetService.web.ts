import AsyncStorage from "@react-native-async-storage/async-storage";

const GRADES_WIDGET_KEY = "@widget_grades_data";
const SCHEDULE_WIDGET_KEY = "@widget_schedule_data";

export async function saveGradesForWidget(
  gpaSummary: any,
  studentInfo?: { name?: string; mssv?: string }
) {
  try {
    const payload = {
      gpa4: gpaSummary?.gpa4 !== undefined && gpaSummary?.gpa4 !== null ? String(gpaSummary.gpa4) : "--",
      gpa10: gpaSummary?.gpa10 !== undefined && gpaSummary?.gpa10 !== null ? String(gpaSummary.gpa10) : "--",
      totalCredits: gpaSummary?.totalCredits !== undefined && gpaSummary?.totalCredits !== null ? Number(gpaSummary.totalCredits) : 0,
      rank: gpaSummary?.rank || "Chưa có",
      rankColor: gpaSummary?.rankColor || "#10B981",
      studentName: studentInfo?.name || "Sinh viên",
      mssv: studentInfo?.mssv || "",
    };
    await AsyncStorage.setItem(GRADES_WIDGET_KEY, JSON.stringify(payload));
  } catch {}
}

export async function saveScheduleForWidget(todayClasses: any[] = []) {
  try {
    await AsyncStorage.setItem(SCHEDULE_WIDGET_KEY, JSON.stringify(todayClasses));
  } catch {}
}

export async function syncAllWidgets() {}
