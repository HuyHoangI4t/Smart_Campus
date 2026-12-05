"use no memo";
import React from "react";
import type { WidgetTaskHandlerProps } from "react-native-android-widget";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Location from "expo-location";
import { getApiBaseUrl } from "../services/get_IPv4";
import { GradesWidget } from "./GradesWidget";
import { ScheduleWidget } from "./ScheduleWidget";
import { SosWidget } from "./SosWidget";
import {
  buildGradesWidgetDataFromApi,
  buildScheduleWidgetData,
  extractTodayClassesFromApiResponse,
  GradesWidgetData,
  isGpsReadyLocation,
  ScheduleWidgetData,
  SosWidgetData,
} from "./widgetData";

const STORAGE_KEYS = {
  grades: "@widget_grades_data",
  schedule: "@widget_schedule_data",
  user: "@auth_user",
  token: "@auth_token",
  gps: "@last_known_gps",
};

const BG_FETCH_TIMEOUT_MS = 10000;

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

function readUserSession(value: unknown): { isLoggedIn: boolean; mssv: string; name: string } {
  if (!isRecord(value)) return { isLoggedIn: false, mssv: "", name: "" };
  const mssv = String(value.mssv || value.masv || "").trim();
  const isLoggedIn = Boolean(mssv && mssv !== "guest" && !mssv.includes("@"));
  return {
    isLoggedIn,
    mssv,
    name: String(value.ho_ten || value.fullName || "").trim(),
  };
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

async function fetchJsonInBackground(path: string, mssv: string, token: string | null): Promise<unknown | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), BG_FETCH_TIMEOUT_MS);
  try {
    const baseUrl = getApiBaseUrl();
    const headers: Record<string, string> = {
      Accept: "application/json",
      "x-mssv": mssv,
    };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    const response = await fetch(`${baseUrl}${path}`, {
      method: "GET",
      headers,
      signal: controller.signal,
    });
    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function refreshGradesInBackground(
  session: { mssv: string; name: string },
  token: string | null
): Promise<GradesWidgetData | null> {
  const apiPayload = await fetchJsonInBackground(
    `/student/grades/${encodeURIComponent(session.mssv)}`,
    session.mssv,
    token
  );
  const fresh = buildGradesWidgetDataFromApi(apiPayload, session);
  if (fresh) {
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.grades, JSON.stringify(fresh));
    } catch {}
  }
  return fresh;
}

async function refreshScheduleInBackground(
  session: { mssv: string },
  token: string | null
): Promise<ScheduleWidgetData | null> {
  const apiPayload = await fetchJsonInBackground(
    `/student/schedule/${encodeURIComponent(session.mssv)}`,
    session.mssv,
    token
  );
  if (!isRecord(apiPayload) || apiPayload.success === false || apiPayload.isGuest === true) {
    return null;
  }
  const todayClasses = extractTodayClassesFromApiResponse(apiPayload, new Date());
  const fresh: ScheduleWidgetData = {
    ...buildScheduleWidgetData(todayClasses, new Date()),
    isLoggedIn: true,
  };
  try {
    await AsyncStorage.setItem(STORAGE_KEYS.schedule, JSON.stringify(fresh));
  } catch {}
  return fresh;
}

async function refreshGpsInBackground(cachedGpsReady: boolean): Promise<boolean> {
  if (cachedGpsReady) return true;
  try {
    const perm = await Location.getForegroundPermissionsAsync();
    if (perm.status !== "granted") return false;
    const lastPos = await Location.getLastKnownPositionAsync({ maxAge: 5 * 60 * 1000 });
    if (lastPos?.coords) {
      const payload = {
        latitude: lastPos.coords.latitude,
        longitude: lastPos.coords.longitude,
        capturedAt: Date.now(),
      };
      await AsyncStorage.setItem(STORAGE_KEYS.gps, JSON.stringify(payload));
      return true;
    }
  } catch {}
  return false;
}

export async function widgetTaskHandler(props: WidgetTaskHandlerProps) {
  const { widgetInfo, renderWidget, widgetAction, clickAction } = props;
  if (widgetAction === "WIDGET_DELETED") return;

  const shouldLiveSync =
    widgetAction === "WIDGET_UPDATE" ||
    widgetAction === "WIDGET_ADDED" ||
    (widgetAction === "WIDGET_CLICK" && clickAction === "REFRESH_WIDGET");

  try {
    const [rawUser, rawToken, rawGps] = await Promise.all([
      readStorage(STORAGE_KEYS.user),
      readStorage(STORAGE_KEYS.token),
      readStorage(STORAGE_KEYS.gps),
    ]);
    const session = readUserSession(parseJson(rawUser, "phiên người dùng"));
    const cachedGpsReady = isGpsReadyLocation(parseJson(rawGps, "tọa độ GPS"));

    switch (widgetInfo.widgetName) {
      case "GradesWidget": {
        const rawData = await readStorage(STORAGE_KEYS.grades);
        const cachedData = session.isLoggedIn ? parseGrades(parseJson(rawData, "điểm số")) : null;
        renderWidget({
          light: <GradesWidget data={cachedData} isLoggedIn={session.isLoggedIn} theme="light" />,
          dark: <GradesWidget data={cachedData} isLoggedIn={session.isLoggedIn} theme="dark" />,
        });

        if (shouldLiveSync && session.isLoggedIn) {
          const freshData = await refreshGradesInBackground(session, rawToken);
          if (freshData) {
            renderWidget({
              light: <GradesWidget data={freshData} isLoggedIn={true} theme="light" />,
              dark: <GradesWidget data={freshData} isLoggedIn={true} theme="dark" />,
            });
          }
        }
        break;
      }
      case "ScheduleWidget": {
        const rawData = await readStorage(STORAGE_KEYS.schedule);
        const cachedData = session.isLoggedIn ? parseSchedule(parseJson(rawData, "lịch học")) : null;
        renderWidget({
          light: <ScheduleWidget data={cachedData} isLoggedIn={session.isLoggedIn} theme="light" />,
          dark: <ScheduleWidget data={cachedData} isLoggedIn={session.isLoggedIn} theme="dark" />,
        });

        if (shouldLiveSync && session.isLoggedIn) {
          const freshData = await refreshScheduleInBackground(session, rawToken);
          if (freshData) {
            renderWidget({
              light: <ScheduleWidget data={freshData} isLoggedIn={true} theme="light" />,
              dark: <ScheduleWidget data={freshData} isLoggedIn={true} theme="dark" />,
            });
          }
        }
        break;
      }
      case "SosWidget": {
        const initialSos: SosWidgetData = {
          isLoggedIn: session.isLoggedIn,
          gpsReady: cachedGpsReady,
        };
        renderWidget({
          light: <SosWidget data={initialSos} theme="light" />,
          dark: <SosWidget data={initialSos} theme="dark" />,
        });

        if (shouldLiveSync && !cachedGpsReady) {
          const gpsReady = await refreshGpsInBackground(cachedGpsReady);
          if (gpsReady) {
            const updatedSos: SosWidgetData = { isLoggedIn: session.isLoggedIn, gpsReady: true };
            renderWidget({
              light: <SosWidget data={updatedSos} theme="light" />,
              dark: <SosWidget data={updatedSos} theme="dark" />,
            });
          }
        }
        break;
      }
      default:
        break;
    }
  } catch (error) {
    console.error(`[Widget] Không thể render widget ${widgetInfo.widgetName}:`, error);
  }
}
