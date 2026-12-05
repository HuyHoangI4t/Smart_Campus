export interface GradesWidgetData {
  gpa4?: string;
  gpa10?: string;
  totalCredits?: number;
  programCredits?: number;
  rank?: string;
  rankColor?: string;
  studentName?: string;
  mssv?: string;
  recentCourse?: string;
  recentGrade?: string;
  isLoggedIn?: boolean;
}

export interface ScheduleWidgetData {
  hasClasses: boolean;
  subjectName?: string;
  room?: string;
  building?: string;
  periodText?: string;
  timeText?: string;
  state?: "current" | "upcoming" | "empty";
  dateStr: string;
  remainingCount: number;
  nextSubjectName?: string;
  nextRoom?: string;
  nextPeriod?: string;
  totalToday: number;
  isLoggedIn?: boolean;
}

export interface SosWidgetData {
  gpsReady: boolean;
  isLoggedIn: boolean;
}

export function isGpsReadyLocation(value: unknown, now = Date.now()): boolean {
  if (!isRecord(value)) return false;
  const latitude = Number(value.latitude);
  const longitude = Number(value.longitude);
  const capturedAt = Number(value.capturedAt);
  return (
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    Number.isFinite(capturedAt) &&
    now >= capturedAt &&
    now - capturedAt <= 5 * 60 * 1000
  );
}

interface NormalizedClass {
  subject: string;
  room: string;
  building: string;
  period: string;
  startMinute: number | null;
  endMinute: number | null;
  originalIndex: number;
}

const PERIOD_RANGES: Record<string, [number, number]> = {
  "1-2": [420, 520],
  "1-4": [420, 640],
  "3-4": [530, 640],
  "5-6": [650, 750],
  "7-8": [830, 930],
  "7-10": [830, 1050],
  "9-10": [940, 1050],
  "11-12": [1060, 1160],
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(value: unknown): string {
  return typeof value === "string" || typeof value === "number" ? String(value).trim() : "";
}

function readClassTime(raw: string): { startMinute: number | null; endMinute: number | null } {
  const explicitTime = raw.match(/(\d{1,2}):(\d{2})\s*[-–]\s*(\d{1,2}):(\d{2})/);
  if (explicitTime) {
    return {
      startMinute: Number(explicitTime[1]) * 60 + Number(explicitTime[2]),
      endMinute: Number(explicitTime[3]) * 60 + Number(explicitTime[4]),
    };
  }

  const period = raw.match(/(?:tiết\s*)?(\d{1,2})\s*[-–]\s*(\d{1,2})/i);
  const range = period ? PERIOD_RANGES[`${period[1]}-${period[2]}`] : undefined;
  return range
    ? { startMinute: range[0], endMinute: range[1] }
    : { startMinute: null, endMinute: null };
}

function normalizeClass(value: unknown, originalIndex: number): NormalizedClass | null {
  if (!isRecord(value)) return null;
  const subject =
    text(value.subjectName) ||
    text(value.courseName) ||
    text(value.course) ||
    text(value.ten_hoc_phan) ||
    text(value.ten_hp) ||
    text(value.subject);
  if (!subject) return null;

  const room = text(value.room) || text(value.phong) || "Phòng học";
  const direction = isRecord(value.direction) ? value.direction : {};
  const explicitBuilding = text(value.building) || text(direction.building);
  const roomBuilding = room.match(/^\s*(\d{1,2})[.-]/);
  const building = explicitBuilding || (roomBuilding ? `Nhà học số ${roomBuilding[1]}` : "");
  const period =
    text(value.periodText) ||
    text(value.time) ||
    text(value.period) ||
    text(value.tiet);
  const parsedTime = readClassTime(period);

  return {
    subject,
    room,
    building,
    period,
    startMinute: parsedTime.startMinute,
    endMinute: parsedTime.endMinute,
    originalIndex,
  };
}

function formatMinuteRange(startMinute: number | null, endMinute: number | null): string {
  if (startMinute === null || endMinute === null) return "";
  const format = (minute: number) =>
    `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;
  return `${format(startMinute)}–${format(endMinute)}`;
}

export function buildScheduleWidgetData(classes: unknown[] = [], now = new Date()): ScheduleWidgetData {
  const dayNames = ["CN", "Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7"];
  const dateStr = `${dayNames[now.getDay()]}, ${String(now.getDate()).padStart(2, "0")}/${String(
    now.getMonth() + 1
  ).padStart(2, "0")}`;
  const normalized = classes
    .map(normalizeClass)
    .filter((item): item is NormalizedClass => item !== null)
    .sort((a, b) => {
      if (a.startMinute === null && b.startMinute === null) return a.originalIndex - b.originalIndex;
      if (a.startMinute === null) return 1;
      if (b.startMinute === null) return -1;
      return a.startMinute - b.startMinute;
    });

  const currentMinute = now.getHours() * 60 + now.getMinutes();
  const currentIndex = normalized.findIndex(
    (item) =>
      item.startMinute !== null &&
      item.endMinute !== null &&
      item.startMinute <= currentMinute &&
      currentMinute < item.endMinute
  );
  const upcomingIndex = normalized.findIndex(
    (item) => item.startMinute === null || item.startMinute > currentMinute
  );
  const selectedIndex = currentIndex >= 0 ? currentIndex : upcomingIndex;
  const selected = selectedIndex >= 0 ? normalized[selectedIndex] : null;
  const next = selectedIndex >= 0 ? normalized[selectedIndex + 1] : null;

  return {
    hasClasses: selected !== null,
    subjectName: selected?.subject,
    room: selected?.room,
    building: selected?.building,
    periodText: selected?.period,
    timeText: selected ? formatMinuteRange(selected.startMinute, selected.endMinute) : "",
    state: selected ? (currentIndex >= 0 ? "current" : "upcoming") : "empty",
    dateStr,
    remainingCount: selectedIndex >= 0 ? normalized.length - selectedIndex : 0,
    nextSubjectName: next?.subject,
    nextRoom: next?.room,
    nextPeriod: next?.period,
    totalToday: normalized.length,
  };
}

export function getGradesWidgetDisplay(data?: GradesWidgetData | null) {
  const totalCredits = Number(data?.totalCredits);
  const credits = Number.isFinite(totalCredits) ? Math.max(0, totalCredits) : 0;
  const requestedProgramCredits = Number(data?.programCredits);
  const programCredits =
    Number.isFinite(requestedProgramCredits) && requestedProgramCredits > 0
      ? Math.max(credits, requestedProgramCredits)
      : Math.max(130, credits);
  const progress = programCredits > 0 ? Math.min(1, credits / programCredits) : 0;
  const recentCourse = text(data?.recentCourse);
  const recentGrade = text(data?.recentGrade);

  return {
    gpa4: data?.gpa4 ? String(data.gpa4) : "--",
    gpa10: data?.gpa10 ? String(data.gpa10) : "--",
    credits,
    programCredits,
    progress,
    rank: text(data?.rank) || "Chưa xếp loại",
    rankColor: text(data?.rankColor) || "#64748B",
    recentText: recentCourse
      ? `Mới cập nhật: ${recentCourse}${recentGrade ? ` • ${recentGrade}` : ""}`
      : "Chưa có điểm mới",
    isLoggedIn: Boolean(data?.isLoggedIn),
  };
}

export function getSosWidgetStatus(data?: Partial<SosWidgetData> | null) {
  if (!data?.isLoggedIn) {
    return {
      primary: "Cần đăng nhập trong ứng dụng",
      secondary: "Tín hiệu sẽ cần xác nhận trước khi gửi",
    };
  }
  return {
    primary: data.gpsReady ? "GPS gần đây đã sẵn sàng" : "GPS chưa đồng bộ",
    secondary: "Kết nối sẽ kiểm tra khi mở ứng dụng",
  };
}

function normalizeDayToken(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/\s+/g, " ")
    .trim();
}

function matchesTodayGroup(dayLabel: string, now: Date): boolean {
  const normalized = normalizeDayToken(dayLabel);
  const dd = String(now.getDate()).padStart(2, "0");
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const yyyy = String(now.getFullYear());
  if (normalized.includes(`${dd}/${mm}/${yyyy}`) || normalized.includes(`${dd}/${mm}`)) {
    return true;
  }

  const jsDay = now.getDay(); // 0 = CN, 1 = Thứ 2, ..., 6 = Thứ 7
  const dayAliases: Record<number, string[]> = {
    0: ["chu nhat", "cn"],
    1: ["thu 2", "thu hai", "t2"],
    2: ["thu 3", "thu ba", "t3"],
    3: ["thu 4", "thu tu", "t4"],
    4: ["thu 5", "thu nam", "t5"],
    5: ["thu 6", "thu sau", "t6"],
    6: ["thu 7", "thu bay", "t7"],
  };
  return (dayAliases[jsDay] || []).some((alias) => normalized.includes(alias));
}

/**
 * Bóc tách danh sách môn học của hôm nay từ payload API `/api/student/schedule/:mssv`.
 * Dùng cho widgetTaskHandler khi tự động đồng bộ ngầm mà không cần mở app.
 */
export function extractTodayClassesFromApiResponse(payload: unknown, now = new Date()): unknown[] {
  if (!isRecord(payload)) return [];

  let schedules: unknown[] = [];
  if (Array.isArray(payload.availableWeeks) && payload.availableWeeks.length > 0) {
    const currentWeek =
      payload.availableWeeks.find((w) => isRecord(w) && w.isCurrent === true) ||
      payload.availableWeeks[0];
    if (isRecord(currentWeek) && Array.isArray(currentWeek.schedules)) {
      schedules = currentWeek.schedules;
    }
  }
  if (schedules.length === 0 && Array.isArray(payload.schedules)) {
    schedules = payload.schedules;
  }

  const todayClasses: unknown[] = [];
  for (const group of schedules) {
    if (!isRecord(group)) continue;
    const dayLabel = text(group.day) || text(group.dayName) || text(group.thu) || text(group.date);
    if (Array.isArray(group.classes)) {
      if (dayLabel && matchesTodayGroup(dayLabel, now)) {
        todayClasses.push(...group.classes);
      }
      continue;
    }
    // Trường hợp mảng phẳng từng môn có trường thu / ngay_hoc
    const itemDay = text(group.ngay_hoc) || text(group.date) || text(group.thu) || text(group.day);
    if (itemDay && matchesTodayGroup(itemDay, now)) {
      todayClasses.push(group);
    }
  }

  return todayClasses;
}

function getRankFromGpa4(gpa4: number): { label: string; color: string } {
  if (gpa4 >= 3.6) return { label: "Xuất sắc", color: "#10B981" };
  if (gpa4 >= 3.2) return { label: "Giỏi", color: "#3B82F6" };
  if (gpa4 >= 2.5) return { label: "Khá", color: "#F59E0B" };
  if (gpa4 >= 2.0) return { label: "Trung bình", color: "#6B7280" };
  return { label: "Yếu", color: "#EF4444" };
}

/**
 * Chuẩn hóa payload API `/api/student/grades/:mssv` thành GradesWidgetData.
 * Không chèn dữ liệu mẫu (Zero Mock Data).
 */
export function buildGradesWidgetDataFromApi(
  payload: unknown,
  fallbackUser?: { name?: string; mssv?: string }
): GradesWidgetData | null {
  if (!isRecord(payload) || payload.success === false || payload.isGuest === true) {
    return null;
  }

  const summary = isRecord(payload.summary) ? payload.summary : {};
  const rawGpa4 =
    summary.gpa4 ?? payload.gpa4 ?? summary.gpa_4 ?? payload.gpa_4 ?? summary.gpa;
  const rawGpa10 =
    summary.gpa10 ?? payload.gpa10 ?? summary.gpa_10 ?? payload.gpa_10;
  const rawCredits =
    summary.totalCredits ??
    summary.total_credits ??
    payload.totalCredits ??
    payload.total_credits ??
    0;

  const gpa4Num = Number(rawGpa4);
  const gpa10Num = Number(rawGpa10);
  const hasGpa = Number.isFinite(gpa4Num) && gpa4Num > 0;
  const gradesList = Array.isArray(payload.grades)
    ? payload.grades
    : Array.isArray(payload.data)
    ? payload.data
    : [];

  if (!hasGpa && gradesList.length === 0) {
    return null;
  }

  let recentCourse = "";
  let recentGrade = "";
  for (let i = gradesList.length - 1; i >= 0; i--) {
    const item = gradesList[i];
    if (!isRecord(item)) continue;
    const name = text(item.ten_hp) || text(item.courseName) || text(item.ten_hoc_phan);
    const letter = text(item.diem_chu) || text(item.gradeLetter);
    if (name && letter && letter.toUpperCase() !== "X") {
      recentCourse = name;
      recentGrade = letter.toUpperCase();
      break;
    }
  }

  const rankObj = hasGpa ? getRankFromGpa4(gpa4Num) : { label: "Chưa xếp loại", color: "#64748B" };
  return {
    gpa4: hasGpa ? gpa4Num.toFixed(2) : "--",
    gpa10: Number.isFinite(gpa10Num) && gpa10Num > 0 ? gpa10Num.toFixed(2) : "--",
    totalCredits: Number.isFinite(Number(rawCredits)) ? Math.max(0, Number(rawCredits)) : 0,
    programCredits: 130,
    rank: text(summary.rank) || text(payload.rank) || rankObj.label,
    rankColor: rankObj.color,
    studentName: text(payload.ho_ten) || fallbackUser?.name || "Sinh viên",
    mssv: text(payload.mssv) || fallbackUser?.mssv || "",
    recentCourse,
    recentGrade,
    isLoggedIn: true,
  };
}
