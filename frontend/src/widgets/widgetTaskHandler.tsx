"use no memo";
import React from "react";
import type { WidgetTaskHandlerProps } from "react-native-android-widget";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { GradesWidget } from "./GradesWidget";
import { ScheduleWidget } from "./ScheduleWidget";
import { SosWidget } from "./SosWidget";
import {
  GradesWidgetData,
  isGpsReadyLocation,
  ScheduleWidgetData,
  SosWidgetData,
} from "./widgetData";

const STORAGE_KEYS = {
  grades: "@widget_grades_data",
  schedule: "@widget_schedule_data",
  user: "@auth_user",
  gps: "@last_known_gps",
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function readStorage(key: string): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(key);
  } catch (error) {
    console.warn(`[Widget] Không thể đọc AsyncStorage (${key}):`, error);
    return null;
  }
}

function parseJson(raw: string | null, label: string): unknown {
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch (error) {
    console.warn(`[Widget] Dữ liệu ${label} không hợp lệ:`, error);
    return null;
  }
}

function hasAuthenticatedUser(value: unknown): boolean {
  if (!isRecord(value)) return false;
  const mssv = String(value.mssv || value.masv || "").trim();
  return Boolean(mssv && mssv !== "guest" && !mssv.includes("@"));
}

function parseGrades(value: unknown): GradesWidgetData | null {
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
    isLoggedIn: true,
  };
}

function parseSchedule(value: unknown): ScheduleWidgetData | null {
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
    isLoggedIn: true,
  };
}

function parseGps(value: unknown): boolean {
  return isGpsReadyLocation(value);
}

export async function widgetTaskHandler(props: WidgetTaskHandlerProps) {
  const { widgetInfo, renderWidget, widgetAction } = props;
  if (widgetAction === "WIDGET_DELETED") return;

  try {
    const [rawUser, rawGps] = await Promise.all([
      readStorage(STORAGE_KEYS.user),
      readStorage(STORAGE_KEYS.gps),
    ]);
    const isLoggedIn = hasAuthenticatedUser(parseJson(rawUser, "phiên người dùng"));
    const sosData: SosWidgetData = {
      isLoggedIn,
      gpsReady: parseGps(parseJson(rawGps, "tọa độ GPS")),
    };

    switch (widgetInfo.widgetName) {
      case "GradesWidget": {
        const rawData = await readStorage(STORAGE_KEYS.grades);
        const data = isLoggedIn ? parseGrades(parseJson(rawData, "điểm số")) : null;
        renderWidget(<GradesWidget data={data} isLoggedIn={isLoggedIn} />);
        break;
      }
      case "ScheduleWidget": {
        const rawData = await readStorage(STORAGE_KEYS.schedule);
        const data = isLoggedIn ? parseSchedule(parseJson(rawData, "lịch học")) : null;
        renderWidget(<ScheduleWidget data={data} isLoggedIn={isLoggedIn} />);
        break;
      }
      case "SosWidget":
        renderWidget(<SosWidget data={sosData} />);
        break;
      default:
        break;
    }
  } catch (error) {
    console.error(`[Widget] Không thể render widget ${widgetInfo.widgetName}:`, error);
  }
}
