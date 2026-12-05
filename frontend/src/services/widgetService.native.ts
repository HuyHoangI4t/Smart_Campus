import React from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants, { ExecutionEnvironment } from "expo-constants";
import { GradesWidget, GradesWidgetData } from "../widgets/GradesWidget";
import { ScheduleWidget, ScheduleWidgetData } from "../widgets/ScheduleWidget";
import { SosWidget } from "../widgets/SosWidget";
import { buildScheduleWidgetData, isGpsReadyLocation, SosWidgetData } from "../widgets/widgetData";

const GRADES_WIDGET_KEY = "@widget_grades_data";
const SCHEDULE_WIDGET_KEY = "@widget_schedule_data";
const AUTH_USER_KEY = "@auth_user";
const LAST_GPS_KEY = "@last_known_gps";

const isExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

type WidgetRenderResult =
  | React.ReactElement
  | { light: React.ReactElement; dark: React.ReactElement };

let requestWidgetUpdate: ((options: {
  widgetName: string;
  renderWidget: () => WidgetRenderResult;
}) => Promise<void>) | null = null;
if (!isExpoGo) {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const pkg = require("react-native-android-widget");
    requestWidgetUpdate = pkg.requestWidgetUpdate;
  } catch (error) {
    console.warn("Không thể nạp Android widget runtime:", error);
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readSession(value: unknown) {
  if (!isRecord(value)) return { isLoggedIn: false, name: "", mssv: "" };
  const mssv = String(value.mssv || value.masv || "").trim();
  return {
    isLoggedIn: Boolean(mssv && mssv !== "guest" && !mssv.includes("@")),
    name: String(value.ho_ten || value.fullName || "").trim(),
    mssv,
  };
}

async function getSession() {
  const raw = await getStoredValue(AUTH_USER_KEY);
  if (!raw) return readSession(null);
  try {
    return readSession(JSON.parse(raw));
  } catch (error) {
    console.warn("Không thể đọc phiên đăng nhập để cập nhật widget:", error);
    return readSession(null);
  }
}

async function getStoredValue(key: string) {
  try {
    return await AsyncStorage.getItem(key);
  } catch (error) {
    console.warn(`Không thể đọc AsyncStorage cho widget (${key}):`, error);
    return null;
  }
}

async function getSosWidgetData(): Promise<SosWidgetData> {
  const [session, rawGps] = await Promise.all([
    getSession(),
    getStoredValue(LAST_GPS_KEY),
  ]);
  let gpsReady = false;
  if (rawGps) {
    try {
      const location: unknown = JSON.parse(rawGps);
      gpsReady = isGpsReadyLocation(location);
    } catch (error) {
      console.warn("Không thể đọc vị trí GPS đã lưu cho widget SOS:", error);
    }
  }
  return { gpsReady, isLoggedIn: session.isLoggedIn };
}

function parseGradesWidgetData(raw: string | null): GradesWidgetData | null {
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (!isRecord(value)) return null;
    return {
      gpa4: typeof value.gpa4 === "string" ? value.gpa4 : undefined,
      gpa10: typeof value.gpa10 === "string" ? value.gpa10 : undefined,
      totalCredits: Number.isFinite(Number(value.totalCredits)) ? Number(value.totalCredits) : 0,
      programCredits: Number.isFinite(Number(value.programCredits)) ? Number(value.programCredits) : undefined,
      rank: typeof value.rank === "string" ? value.rank : undefined,
      rankColor: typeof value.rankColor === "string" ? value.rankColor : undefined,
      studentName: typeof value.studentName === "string" ? value.studentName : undefined,
      mssv: typeof value.mssv === "string" ? value.mssv : undefined,
      recentCourse: typeof value.recentCourse === "string" ? value.recentCourse : undefined,
      recentGrade: typeof value.recentGrade === "string" ? value.recentGrade : undefined,
      isLoggedIn: value.isLoggedIn === true,
    };
  } catch (error) {
    console.warn("Không thể giải mã dữ liệu GradesWidget:", error);
    return null;
  }
}

function parseScheduleWidgetData(raw: string | null): ScheduleWidgetData | null {
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (!isRecord(value) || typeof value.hasClasses !== "boolean" || typeof value.dateStr !== "string") {
      return null;
    }
    return {
      hasClasses: value.hasClasses,
      subjectName: typeof value.subjectName === "string" ? value.subjectName : undefined,
      room: typeof value.room === "string" ? value.room : undefined,
      building: typeof value.building === "string" ? value.building : undefined,
      periodText: typeof value.periodText === "string" ? value.periodText : undefined,
      timeText: typeof value.timeText === "string" ? value.timeText : undefined,
      state: value.state === "current" || value.state === "upcoming" ? value.state : "empty",
      dateStr: value.dateStr,
      remainingCount: Number.isFinite(Number(value.remainingCount)) ? Number(value.remainingCount) : 0,
      nextSubjectName: typeof value.nextSubjectName === "string" ? value.nextSubjectName : undefined,
      nextRoom: typeof value.nextRoom === "string" ? value.nextRoom : undefined,
      nextPeriod: typeof value.nextPeriod === "string" ? value.nextPeriod : undefined,
      totalToday: Number.isFinite(Number(value.totalToday)) ? Number(value.totalToday) : 0,
      isLoggedIn: value.isLoggedIn === true,
    };
  } catch (error) {
    console.warn("Không thể giải mã dữ liệu ScheduleWidget:", error);
    return null;
  }
}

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
    const session = await getSession();
    const mssv = studentInfo?.mssv || session.mssv;
    const payload: GradesWidgetData = {
      gpa4: gpaSummary?.gpa4 !== undefined && gpaSummary.gpa4 !== null ? String(gpaSummary.gpa4) : "--",
      gpa10: gpaSummary?.gpa10 !== undefined && gpaSummary.gpa10 !== null ? String(gpaSummary.gpa10) : "--",
      totalCredits: Number(gpaSummary?.totalCredits || 0),
      programCredits: Number(gpaSummary?.programCredits || 130),
      rank: gpaSummary?.rank || "Chưa có",
      rankColor: gpaSummary?.rankColor || "#64748B",
      recentCourse: gpaSummary?.recentCourse || "",
      recentGrade: gpaSummary?.recentGrade || "",
      studentName: studentInfo?.name || session.name || "Sinh viên",
      mssv,
      isLoggedIn: Boolean(mssv && mssv !== "guest" && !mssv.includes("@")),
    };

    await AsyncStorage.setItem(GRADES_WIDGET_KEY, JSON.stringify(payload));
    if (requestWidgetUpdate) {
      await requestWidgetUpdate({
        widgetName: "GradesWidget",
        renderWidget: () => ({
          light: React.createElement(GradesWidget, { data: payload, theme: "light" }),
          dark: React.createElement(GradesWidget, { data: payload, theme: "dark" }),
        }),
      });
    }
  } catch (error) {
    console.warn("Lỗi cập nhật GradesWidget:", error);
  }
}

export async function saveScheduleForWidget(todayClasses: unknown[] = []) {
  try {
    const session = await getSession();
    const payload: ScheduleWidgetData = {
      ...buildScheduleWidgetData(todayClasses),
      isLoggedIn: session.isLoggedIn,
    };

    await AsyncStorage.setItem(SCHEDULE_WIDGET_KEY, JSON.stringify(payload));
    if (requestWidgetUpdate) {
      await requestWidgetUpdate({
        widgetName: "ScheduleWidget",
        renderWidget: () => ({
          light: React.createElement(ScheduleWidget, { data: payload, theme: "light" }),
          dark: React.createElement(ScheduleWidget, { data: payload, theme: "dark" }),
        }),
      });
    }
  } catch (error) {
    console.warn("Lỗi cập nhật ScheduleWidget:", error);
  }
}

export async function syncAllWidgets() {
  if (!requestWidgetUpdate) return;
  try {
    const [session, rawGrades, rawSchedule, sosData] = await Promise.all([
      getSession(),
      getStoredValue(GRADES_WIDGET_KEY),
      getStoredValue(SCHEDULE_WIDGET_KEY),
      getSosWidgetData(),
    ]);
    const gradesData = session.isLoggedIn ? parseGradesWidgetData(rawGrades) : null;
    const scheduleData = session.isLoggedIn ? parseScheduleWidgetData(rawSchedule) : null;

    await requestWidgetUpdate({
      widgetName: "GradesWidget",
      renderWidget: () => ({
        light: React.createElement(GradesWidget, { data: gradesData, isLoggedIn: session.isLoggedIn, theme: "light" }),
        dark: React.createElement(GradesWidget, { data: gradesData, isLoggedIn: session.isLoggedIn, theme: "dark" }),
      }),
    });
    await requestWidgetUpdate({
      widgetName: "ScheduleWidget",
      renderWidget: () => ({
        light: React.createElement(ScheduleWidget, { data: scheduleData, isLoggedIn: session.isLoggedIn, theme: "light" }),
        dark: React.createElement(ScheduleWidget, { data: scheduleData, isLoggedIn: session.isLoggedIn, theme: "dark" }),
      }),
    });
    await requestWidgetUpdate({
      widgetName: "SosWidget",
      renderWidget: () => ({
        light: React.createElement(SosWidget, { data: sosData, theme: "light" }),
        dark: React.createElement(SosWidget, { data: sosData, theme: "dark" }),
      }),
    });
  } catch (error) {
    console.warn("Lỗi đồng bộ widgets:", error);
  }
}
