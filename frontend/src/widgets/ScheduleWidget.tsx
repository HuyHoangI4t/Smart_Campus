"use no memo";
import React from "react";
import { FlexWidget, TextWidget } from "react-native-android-widget";

export interface ScheduleWidgetData {
  hasClasses?: boolean;
  subjectName?: string;
  courseName?: string;
  room?: string;
  periodText?: string;
  timeText?: string;
  lecturer?: string;
  dateStr?: string;
  remainingCount?: number;
  nextSubjectName?: string;
  nextRoom?: string;
  nextPeriod?: string;
  totalToday?: number;
}

export function ScheduleWidget({ data }: { data?: ScheduleWidgetData | null }) {
  const hasClasses = Boolean(data?.hasClasses && (data?.subjectName || data?.courseName));
  const subjectName = data?.subjectName || data?.courseName || "";
  const room = data?.room || "Phòng học";
  const periodText = data?.periodText || "Theo TKB";
  const lecturer = data?.lecturer ? ` • GV: ${data.lecturer}` : "";
  const dateStr = data?.dateStr || "HÔM NAY";
  const remainingCount = Number(data?.remainingCount) || 0;
  const isOnline = room.toLowerCase().includes("online") || room.toLowerCase().includes("meet") || room.toLowerCase().includes("zoom");

  return (
    <FlexWidget
      style={{
        height: "match_parent",
        width: "match_parent",
        justifyContent: "space-between",
        alignItems: "flex-start",
        backgroundColor: "#0B1120",
        borderRadius: 22,
        padding: 12,
        borderWidth: 1,
        borderColor: "#1E293B",
      }}
      clickAction="OPEN_URI"
      clickActionData={{ uri: "myfirstapp://(main)/schedule" }}
    >
      {/* ─── 1. HEADER: BRAND & NGÀY THÁNG ─── */}
      <FlexWidget
        style={{
          width: "match_parent",
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <FlexWidget style={{ flexDirection: "row", alignItems: "center" }}>
          <FlexWidget
            style={{
              width: 7,
              height: 7,
              borderRadius: 3.5,
              backgroundColor: hasClasses ? "#10B981" : "#60A5FA",
              marginRight: 6,
            }}
          />
          <TextWidget
            text={hasClasses ? "LỊCH HỌC HÔM NAY" : "THỜI KHÓA BIỂU"}
            style={{
              color: "#38BDF8",
              fontSize: 9.5,
              fontWeight: "bold",
              letterSpacing: 0.6,
            }}
          />
        </FlexWidget>

        {/* Date pill */}
        <FlexWidget
          style={{
            backgroundColor: "#1E293B",
            borderRadius: 6,
            paddingHorizontal: 8,
            paddingVertical: 2,
          }}
        >
          <TextWidget
            text={dateStr}
            style={{
              color: "#60A5FA",
              fontSize: 9.5,
              fontWeight: "bold",
            }}
          />
        </FlexWidget>
      </FlexWidget>

      {/* ─── 2. BODY: CA HỌC HIỆN TẠI HOẶC TRẠNG THÁI NGHỈ ─── */}
      {hasClasses ? (
        <FlexWidget
          style={{
            width: "match_parent",
            flexDirection: "column",
            backgroundColor: "#131D33",
            borderRadius: 12,
            paddingHorizontal: 10,
            paddingVertical: 7,
            marginVertical: 2,
            borderWidth: 1,
            borderColor: "#1E2E4E",
          }}
        >
          {/* Tên môn học */}
          <TextWidget
            text={subjectName}
            truncate="END"
            maxLines={1}
            style={{
              color: "#FFFFFF",
              fontSize: 14.5,
              fontWeight: "bold",
              marginBottom: 5,
            }}
          />

          {/* Hàng thông tin chi tiết: Phòng học + Tiết + Giảng viên */}
          <FlexWidget
            style={{
              flexDirection: "row",
              alignItems: "center",
            }}
          >
            {/* Badge Phòng học */}
            <FlexWidget
              style={{
                backgroundColor: isOnline ? "#064E3B" : "#1E3A8A",
                borderRadius: 5,
                paddingHorizontal: 6,
                paddingVertical: 2,
                marginRight: 6,
                borderWidth: 0.5,
                borderColor: isOnline ? "#059669" : "#3B82F6",
              }}
            >
              <TextWidget
                text={room}
                truncate="END"
                maxLines={1}
                style={{
                  color: isOnline ? "#6EE7B7" : "#93C5FD",
                  fontSize: 10,
                  fontWeight: "bold",
                }}
              />
            </FlexWidget>

            {/* Badge Tiết học */}
            <FlexWidget
              style={{
                backgroundColor: "#1E293B",
                borderRadius: 5,
                paddingHorizontal: 6,
                paddingVertical: 2,
                marginRight: 6,
              }}
            >
              <TextWidget
                text={periodText}
                style={{
                  color: "#F1F5F9",
                  fontSize: 10,
                  fontWeight: "bold",
                }}
              />
            </FlexWidget>

            {/* Giảng viên */}
            <TextWidget
              text={lecturer}
              truncate="END"
              maxLines={1}
              style={{
                color: "#94A3B8",
                fontSize: 9.5,
              }}
            />
          </FlexWidget>
        </FlexWidget>
      ) : (
        <FlexWidget
          style={{
            width: "match_parent",
            flexDirection: "column",
            justifyContent: "center",
            backgroundColor: "#131D33",
            borderRadius: 12,
            paddingHorizontal: 10,
            paddingVertical: 8,
            marginVertical: 2,
            borderWidth: 1,
            borderColor: "#1E2E4E",
          }}
        >
          <FlexWidget style={{ flexDirection: "row", alignItems: "center", marginBottom: 2 }}>
            <TextWidget
              text="✓ Hôm nay không có ca học"
              style={{
                color: "#34D399",
                fontSize: 13,
                fontWeight: "bold",
              }}
            />
          </FlexWidget>
          <TextWidget
            text="Chúc bạn một ngày học tập & làm việc hiệu quả!"
            style={{
              color: "#94A3B8",
              fontSize: 10,
            }}
          />
        </FlexWidget>
      )}

      {/* ─── 3. FOOTER: SỐ MÔN CÒN LẠI & CALL TO ACTION ─── */}
      <FlexWidget
        style={{
          width: "match_parent",
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
          backgroundColor: "#131D33",
          borderRadius: 10,
          paddingHorizontal: 10,
          paddingVertical: 5,
        }}
      >
        <TextWidget
          text={
            remainingCount > 0
              ? `+${remainingCount} môn khác trong ngày`
              : hasClasses
              ? "Ca học duy nhất hôm nay"
              : "Chạm để xem lịch tuần này"
          }
          style={{
            color: remainingCount > 0 ? "#FCD34D" : "#94A3B8",
            fontSize: 10,
            fontWeight: remainingCount > 0 ? "bold" : "normal",
          }}
        />

        <TextWidget
          text="Mở TKB »"
          style={{
            color: "#60A5FA",
            fontSize: 10,
            fontWeight: "bold",
          }}
        />
      </FlexWidget>
    </FlexWidget>
  );
}
