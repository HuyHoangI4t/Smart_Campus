import { NextClassInfo } from "../types";

export function getPeriodMinutes(startPeriod: number, endPeriod: number) {
  const periodTimes: Record<number, { start: number; end: number }> = {
    1: { start: 6 * 60 + 45, end: 7 * 60 + 35 },
    2: { start: 7 * 60 + 40, end: 8 * 60 + 30 },
    3: { start: 8 * 60 + 45, end: 9 * 60 + 35 },
    4: { start: 9 * 60 + 40, end: 10 * 60 + 30 },
    5: { start: 10 * 60 + 35, end: 11 * 60 + 25 },
    6: { start: 11 * 60 + 30, end: 12 * 60 + 20 },
    7: { start: 13 * 60 + 45, end: 14 * 60 + 35 },
    8: { start: 14 * 60 + 40, end: 15 * 60 + 30 },
    9: { start: 15 * 60 + 45, end: 16 * 60 + 35 },
    10: { start: 16 * 60 + 40, end: 17 * 60 + 30 },
    11: { start: 17 * 60 + 45, end: 18 * 60 + 35 },
    12: { start: 18 * 60 + 40, end: 19 * 60 + 30 },
    13: { start: 19 * 60 + 35, end: 20 * 60 + 25 },
  };

  const start = periodTimes[startPeriod]?.start || 6 * 60 + 45;
  const end = periodTimes[endPeriod]?.end || (start + 90);
  return { startMinutes: start, endMinutes: end };
}

export function formatTimeRangeString(startMinutes: number, endMinutes: number): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  const sH = Math.floor(startMinutes / 60);
  const sM = startMinutes % 60;
  const eH = Math.floor(endMinutes / 60);
  const eM = endMinutes % 60;
  return `${pad(sH)}:${pad(sM)} – ${pad(eH)}:${pad(eM)}`;
}

export function parseClassTimeRange(timeStr: string): { startMinutes: number; endMinutes: number } {
  const timeMatch = (timeStr || "").match(/(\d{1,2})[:h](\d{2})\s*[-–—]\s*(\d{1,2})[:h](\d{2})/i);
  if (timeMatch) {
    const startH = parseInt(timeMatch[1], 10);
    const startM = parseInt(timeMatch[2], 10);
    const endH = parseInt(timeMatch[3], 10);
    const endM = parseInt(timeMatch[4], 10);
    return {
      startMinutes: startH * 60 + startM,
      endMinutes: endH * 60 + endM,
    };
  }

  const periodMatch = (timeStr || "").match(/(\d{1,2})\s*[-–—,]\s*(\d{1,2})/);
  if (periodMatch) {
    const startP = parseInt(periodMatch[1], 10);
    const endP = parseInt(periodMatch[2], 10);
    return getPeriodMinutes(startP, endP);
  }

  const singlePeriodMatch = (timeStr || "").match(/tiết\s*(\d{1,2})/i);
  if (singlePeriodMatch) {
    const p = parseInt(singlePeriodMatch[1], 10);
    return getPeriodMinutes(p, p);
  }

  if ((timeStr || "").toLowerCase().includes("chiều") || (timeStr || "").toLowerCase().includes("tối")) {
    return { startMinutes: 13 * 60 + 45, endMinutes: 17 * 60 + 30 };
  }
  return { startMinutes: 6 * 60 + 45, endMinutes: 11 * 60 + 25 };
}

export function getDayNameFromNum(num: number): string {
  switch (num) {
    case 1: return "Chủ Nhật";
    case 2: return "Thứ Hai";
    case 3: return "Thứ Ba";
    case 4: return "Thứ Tư";
    case 5: return "Thứ Năm";
    case 6: return "Thứ Sáu";
    case 7: return "Thứ Bảy";
    default: return "Thứ Hai";
  }
}

function buildNextClassInfo(
  c: any,
  dayText: string,
  status: 'IN_PROGRESS' | 'UPCOMING',
  statusLabel: string,
  statusBadgeColor: string
): NextClassInfo {
  const isOnline = Boolean(
    c.isOnline ||
    (c.room || "").toUpperCase().includes("ONLINE") ||
    (c.room || "").toUpperCase().includes("TRỰC TUYẾN") ||
    (c.direction?.buildingCode === "Online")
  );

  const combined = `${c.note || ""} ${c.ghi_chu || ""} ${c.room || ""}`.trim();
  const meetMatch = combined.match(/([a-z]{3}-[a-z]{4}-[a-z]{3})/i);
  const meetingCode = meetMatch ? meetMatch[1].toLowerCase() : undefined;
  let meetingUrl = c.direction?.meetingUrl;
  if (!meetingUrl) {
    if (meetingCode) {
      meetingUrl = `https://meet.google.com/${meetingCode}`;
    } else {
      const urlMatch = combined.match(/https?:\/\/[^\s]+/i);
      if (urlMatch) meetingUrl = urlMatch[0];
    }
  }

  const timeDetail = formatTimeRangeString(c.startMinutes, c.endMinutes);

  return {
    subject: c.subject,
    room: c.room,
    time: c.time,
    timeDetail,
    lecturer: c.lecturer,
    dayText,
    date: c.date,
    status,
    statusLabel,
    statusBadgeColor,
    isOnline,
    meetingUrl,
    meetingCode,
    note: c.note || c.ghi_chu,
  };
}

function parseScheduleDate(value: unknown): Date | null {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return new Date(value.getFullYear(), value.getMonth(), value.getDate());
  }
  if (typeof value !== "string") return null;

  const dmy = value.match(/(?:^|\D)(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\D|$)/);
  if (dmy) {
    return new Date(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1]));
  }
  const iso = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) {
    return new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
  }
  return null;
}

function getScheduleDate(schedule: any, dayNum: number, now: Date, endMinutes: number): Date | null {
  if (dayNum === 1 || dayNum === 7) return null;

  const date = parseScheduleDate(schedule.date || schedule.ngay_hoc);
  if (date) return date;

  const weekStart = parseScheduleDate(schedule.weekRange || schedule.week_range);
  if (weekStart) {
    const weekdayOffset = dayNum === 1 ? 6 : dayNum - 2;
    weekStart.setDate(weekStart.getDate() + weekdayOffset);
    return weekStart;
  }

  const targetJsDay = dayNum === 1 ? 0 : dayNum - 1;
  const daysUntilClass = (targetJsDay - now.getDay() + 7) % 7;
  const classDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + daysUntilClass);
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  if (daysUntilClass === 0 && nowMinutes > endMinutes) {
    classDate.setDate(classDate.getDate() + 7);
  }
  return classDate;
}

export function computeNextClass(rawSchedules: any[], now = new Date()): NextClassInfo | null {
  if (!rawSchedules || rawSchedules.length === 0) return null;

  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  const normalized = rawSchedules.map((item, idx) => {
    let dayNum = item.dayNum;
    if (!dayNum) {
      const lowerDay = (item.day || item.code || item.thu || "").toLowerCase();
      if (lowerDay.includes("thứ 3") || lowerDay.includes("thứ ba")) dayNum = 3;
      else if (lowerDay.includes("thứ 4") || lowerDay.includes("thứ tư")) dayNum = 4;
      else if (lowerDay.includes("thứ 5") || lowerDay.includes("thứ năm")) dayNum = 5;
      else if (lowerDay.includes("thứ 6") || lowerDay.includes("thứ sáu")) dayNum = 6;
      else if (lowerDay.includes("thứ 7") || lowerDay.includes("thứ bảy")) dayNum = 7;
      else if (lowerDay.includes("chủ nhật") || lowerDay.includes("cn")) dayNum = 1;
      else if (lowerDay.includes("thứ 2") || lowerDay.includes("thứ hai")) dayNum = 2;
      else dayNum = 2;
    }

    const timeStr = item.time || (item.tiet ? `Tiết ${item.tiet}` : "");
    const range = parseClassTimeRange(timeStr);

    const rawTiet = item.tiet || item.period || "";
    let periodText = "";
    if (rawTiet) {
      periodText = String(rawTiet).startsWith("Tiết") ? String(rawTiet) : `Tiết ${rawTiet}`;
    } else if (timeStr) {
      const match = timeStr.match(/tiết\s*([\d\s*–—-]+)/i);
      if (match) {
        periodText = `Tiết ${match[1].replace(/\s+/g, "")}`;
      } else {
        const rangeMatch = timeStr.match(/(\d+)\s*[-–—]\s*(\d+)/);
        if (rangeMatch) {
          periodText = `Tiết ${rangeMatch[1]}-${rangeMatch[2]}`;
        } else {
          periodText = timeStr.startsWith("Tiết") ? timeStr : `Tiết ${timeStr}`;
        }
      }
    } else {
      periodText = "Tiết 1-4";
    }

    return {
      id: item.id || idx,
      subject: item.course || item.subject || item.ten_hp || "Môn học",
      room: item.room || item.phong || "Khu giảng đường",
      time: periodText,
      period: periodText,
      dayNum,
      day: item.day || item.code || item.thu || `Thứ ${dayNum}`,
      date: item.date || item.ngay_hoc || undefined,
      startMinutes: range.startMinutes,
      endMinutes: range.endMinutes,
      lecturer: item.lecturer || item.giang_vien || "",
      note: item.note || item.ghi_chu || "",
      direction: item.direction,
      weekRange: item.weekRange || item.week_range,
    };
  });

  const nowDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const candidates = normalized
    .map((schedule) => ({
      schedule,
      classDate: getScheduleDate(schedule, schedule.dayNum, now, schedule.endMinutes),
    }))
    .filter((entry) => {
      if (!entry.classDate || entry.classDate.getDay() === 0 || entry.classDate.getDay() === 6) {
        return false;
      }
      if (entry.classDate < nowDate) return false;
      return entry.classDate.getTime() !== nowDate.getTime() || currentMinutes <= entry.schedule.endMinutes;
    })
    .sort((a, b) => {
      const dateDiff = a.classDate!.getTime() - b.classDate!.getTime();
      return dateDiff || a.schedule.startMinutes - b.schedule.startMinutes;
    });

  const next = candidates[0];
  if (!next) return null;

  const isToday = next.classDate!.getTime() === nowDate.getTime();
  const isInProgress =
    isToday &&
    currentMinutes >= next.schedule.startMinutes &&
    currentMinutes <= next.schedule.endMinutes;
  const classDayNum = next.classDate!.getDay() === 0 ? 1 : next.classDate!.getDay() + 1;
  const dayName = getDayNameFromNum(classDayNum);
  const pad = (value: number) => String(value).padStart(2, "0");
  const dayText = isToday
    ? "Hôm nay"
    : `${dayName}, ${pad(next.classDate!.getDate())}/${pad(next.classDate!.getMonth() + 1)}`;

  return buildNextClassInfo(
    next.schedule,
    dayText,
    isInProgress ? "IN_PROGRESS" : "UPCOMING",
    isInProgress ? "ĐANG HỌC" : "SẮP TỚI",
    isInProgress ? "#10B981" : "#3B82F6"
  );
}
