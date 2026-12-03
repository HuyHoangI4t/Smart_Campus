"use no memo";
import React from "react";
import { FlexWidget, TextWidget } from "react-native-android-widget";

export interface GradesWidgetData {
  gpa4?: string;
  gpa10?: string;
  totalCredits?: number;
  rank?: string;
  rankColor?: string;
  studentName?: string;
  mssv?: string;
  updatedAt?: string;
}

export function GradesWidget({ data }: { data?: GradesWidgetData | null }) {
  const gpa4 = data?.gpa4 ? String(data.gpa4) : "--";
  const gpa10 = data?.gpa10 ? String(data.gpa10) : "--";
  const credits = data?.totalCredits !== undefined && data?.totalCredits !== null ? Number(data.totalCredits) : 0;
  const rank = data?.rank || "Chưa xếp loại";
  const studentName = data?.studentName || "Sinh viên";
  const mssv = data?.mssv ? ` • ${data.mssv}` : "";

  // Màu sắc badge xếp loại học lực
  const isGood = rank.includes("Xuất sắc") || rank.includes("Giỏi");
  const isFair = rank.includes("Khá");
  const rankBg = isGood ? "#064E3B" : isFair ? "#451A03" : "#1E293B";
  const rankText = isGood ? "#6EE7B7" : isFair ? "#FCD34D" : "#94A3B8";
  const rankBorder = isGood ? "#059669" : isFair ? "#D97706" : "#334155";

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
      clickActionData={{ uri: "myfirstapp://(main)/grades" }}
    >
      {/* ─── 1. HEADER: BRAND & SINH VIÊN ─── */}
      <FlexWidget
        style={{
          width: "match_parent",
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        {/* Brand Smart Campus TTN */}
        <FlexWidget style={{ flexDirection: "row", alignItems: "center" }}>
          <FlexWidget
            style={{
              width: 7,
              height: 7,
              borderRadius: 3.5,
              backgroundColor: "#38BDF8",
              marginRight: 6,
            }}
          />
          <TextWidget
            text="KẾT QUẢ HỌC TẬP • TTN"
            style={{
              color: "#38BDF8",
              fontSize: 9.5,
              fontWeight: "bold",
              letterSpacing: 0.6,
            }}
          />
        </FlexWidget>

        {/* Tên & MSSV pill */}
        <FlexWidget
          style={{
            backgroundColor: "#1E293B",
            borderRadius: 6,
            paddingHorizontal: 6,
            paddingVertical: 2,
          }}
        >
          <TextWidget
            text={studentName + mssv}
            truncate="END"
            maxLines={1}
            style={{
              color: "#94A3B8",
              fontSize: 9,
              fontWeight: "600",
            }}
          />
        </FlexWidget>
      </FlexWidget>

      {/* ─── 2. BODY: 3 KHỐI CHỈ SỐ HỌC LỰC NỔI BẬT ─── */}
      <FlexWidget
        style={{
          width: "match_parent",
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
          marginVertical: 2,
        }}
      >
        {/* Cột 1: GPA HỆ 4 */}
        <FlexWidget
          style={{
            flex: 1,
            backgroundColor: "#131D33",
            borderRadius: 12,
            paddingVertical: 6,
            paddingHorizontal: 8,
            alignItems: "center",
            marginRight: 4,
            borderWidth: 1,
            borderColor: "#1E2E4E",
          }}
        >
          <TextWidget
            text="GPA HỆ 4"
            style={{
              color: "#FBBF24",
              fontSize: 8.5,
              fontWeight: "bold",
              letterSpacing: 0.4,
              marginBottom: 1,
            }}
          />
          <FlexWidget style={{ flexDirection: "row", alignItems: "flex-end" }}>
            <TextWidget
              text={gpa4}
              style={{
                color: "#FCD34D",
                fontSize: 22,
                fontWeight: "bold",
              }}
            />
            <TextWidget
              text="/4.0"
              style={{
                color: "#94A3B8",
                fontSize: 9,
                fontWeight: "500",
                marginLeft: 1,
                marginBottom: 2,
              }}
            />
          </FlexWidget>
        </FlexWidget>

        {/* Cột 2: THANG 10 */}
        <FlexWidget
          style={{
            flex: 1,
            backgroundColor: "#131D33",
            borderRadius: 12,
            paddingVertical: 6,
            paddingHorizontal: 8,
            alignItems: "center",
            marginRight: 4,
            borderWidth: 1,
            borderColor: "#1E2E4E",
          }}
        >
          <TextWidget
            text="THANG 10"
            style={{
              color: "#38BDF8",
              fontSize: 8.5,
              fontWeight: "bold",
              letterSpacing: 0.4,
              marginBottom: 1,
            }}
          />
          <FlexWidget style={{ flexDirection: "row", alignItems: "flex-end" }}>
            <TextWidget
              text={gpa10}
              style={{
                color: "#60A5FA",
                fontSize: 22,
                fontWeight: "bold",
              }}
            />
            <TextWidget
              text="/10"
              style={{
                color: "#94A3B8",
                fontSize: 9,
                fontWeight: "500",
                marginLeft: 1,
                marginBottom: 2,
              }}
            />
          </FlexWidget>
        </FlexWidget>

        {/* Cột 3: TÍN CHỈ TÍCH LŨY */}
        <FlexWidget
          style={{
            flex: 1,
            backgroundColor: "#131D33",
            borderRadius: 12,
            paddingVertical: 6,
            paddingHorizontal: 8,
            alignItems: "center",
            borderWidth: 1,
            borderColor: "#1E2E4E",
          }}
        >
          <TextWidget
            text="TÍCH LŨY"
            style={{
              color: "#34D399",
              fontSize: 8.5,
              fontWeight: "bold",
              letterSpacing: 0.4,
              marginBottom: 1,
            }}
          />
          <FlexWidget style={{ flexDirection: "row", alignItems: "flex-end" }}>
            <TextWidget
              text={String(credits)}
              style={{
                color: "#6EE7B7",
                fontSize: 22,
                fontWeight: "bold",
              }}
            />
            <TextWidget
              text=" tín"
              style={{
                color: "#94A3B8",
                fontSize: 9,
                fontWeight: "500",
                marginLeft: 1,
                marginBottom: 2,
              }}
            />
          </FlexWidget>
        </FlexWidget>
      </FlexWidget>

      {/* ─── 3. FOOTER: XẾP LOẠI HỌC LỰC & GỢI Ý MỞ APP ─── */}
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
        {/* Badge xếp loại */}
        <FlexWidget
          style={{
            backgroundColor: rankBg,
            borderRadius: 6,
            paddingHorizontal: 8,
            paddingVertical: 2,
            borderWidth: 1,
            borderColor: rankBorder,
          }}
        >
          <TextWidget
            text={`★ ${rank}`}
            style={{
              color: rankText,
              fontSize: 10,
              fontWeight: "bold",
            }}
          />
        </FlexWidget>

        {/* Call to action */}
        <TextWidget
          text="Chạm xem bảng điểm »"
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
