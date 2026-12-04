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
