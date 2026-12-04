"use no memo";
import React from "react";
import { FlexWidget, TextWidget } from "react-native-android-widget";
import { getGradesWidgetDisplay, GradesWidgetData } from "./widgetData";

export type { GradesWidgetData } from "./widgetData";

export function GradesWidget({
  data,
  isLoggedIn: sessionLoggedIn,
}: {
  data?: GradesWidgetData | null;
  isLoggedIn?: boolean;
}) {
  const display = getGradesWidgetDisplay(data);
  const isLoggedIn = sessionLoggedIn ?? display.isLoggedIn;
  const hasData = Boolean(data);
  const recentText = !isLoggedIn
    ? "Đăng nhập để xem cập nhật"
    : hasData
    ? display.recentText
    : "Dữ liệu chưa đồng bộ";

  return (
    <FlexWidget
      style={{
        height: "match_parent",
        width: "match_parent",
        justifyContent: "space-between",
        backgroundColor: "#FFFFFF",
        borderRadius: 18,
        padding: 12,
        borderWidth: 1,
        borderColor: "#E2E8F0",
      }}
      clickAction="OPEN_URI"
      clickActionData={{ uri: "myfirstapp://(main)/grades" }}
    >
      <FlexWidget
        style={{
          width: "match_parent",
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <TextWidget
          text="TỔNG QUAN ĐIỂM"
          style={{ color: "#475569", fontSize: 10, fontWeight: "bold", letterSpacing: 0.3 }}
        />
        {data?.studentName ? (
          <FlexWidget style={{ flex: 1, alignItems: "flex-end", marginLeft: 8 }}>
            <TextWidget
              text={data.studentName}
              truncate="END"
              maxLines={1}
              style={{ color: "#64748B", fontSize: 9, textAlign: "right" }}
            />
          </FlexWidget>
        ) : null}
      </FlexWidget>

      <FlexWidget
        style={{
          width: "match_parent",
          flexDirection: "row",
          alignItems: "center",
          marginVertical: 4,
        }}
      >
        <FlexWidget
          style={{
            flex: 1,
            backgroundColor: "#F8FAFC",
            borderRadius: 12,
            paddingHorizontal: 10,
            paddingVertical: 6,
            marginRight: 8,
            borderWidth: 1,
            borderColor: "#E2E8F0",
          }}
        >
          <TextWidget
            text="GPA TÍCH LŨY"
            style={{ color: "#64748B", fontSize: 8, fontWeight: "bold" }}
          />
          <FlexWidget style={{ flexDirection: "row", alignItems: "flex-end", marginTop: 1 }}>
            <TextWidget
              text={isLoggedIn && hasData ? display.gpa4 : "--"}
              style={{ color: "#1D4ED8", fontSize: 26, fontWeight: "bold" }}
            />
            <TextWidget
              text="/4.0"
              style={{ color: "#64748B", fontSize: 9, marginLeft: 2, marginBottom: 3 }}
            />
          </FlexWidget>
          <TextWidget
            text={!isLoggedIn ? "Đăng nhập để xem" : hasData ? display.rank : "Chưa đồng bộ"}
            truncate="END"
            maxLines={1}
            style={{ color: isLoggedIn && hasData ? "#047857" : "#64748B", fontSize: 9, fontWeight: "bold" }}
          />
        </FlexWidget>

        <FlexWidget
          style={{
            flex: 1,
            backgroundColor: "#F8FAFC",
            borderRadius: 12,
            paddingHorizontal: 10,
            paddingVertical: 8,
            borderWidth: 1,
            borderColor: "#E2E8F0",
          }}
        >
          <TextWidget
            text="TÍN CHỈ TÍCH LŨY"
            style={{ color: "#64748B", fontSize: 8, fontWeight: "bold" }}
          />
          <TextWidget
            text={isLoggedIn && hasData ? `${display.credits}/${display.programCredits}` : "--"}
            style={{ color: "#0F172A", fontSize: 16, fontWeight: "bold", marginTop: 4 }}
          />
          <FlexWidget
            style={{
              width: "match_parent",
              height: 5,
              flexDirection: "row",
              backgroundColor: "#E2E8F0",
              borderRadius: 3,
              marginTop: 5,
            }}
          >
            <FlexWidget
              style={{
                flex: display.progress,
                height: 5,
                backgroundColor: "#10B981",
                borderRadius: 3,
              }}
            />
            <FlexWidget
              style={{ flex: 1 - display.progress, height: 5, backgroundColor: "#E2E8F0" }}
            />
          </FlexWidget>
        </FlexWidget>
      </FlexWidget>

      <FlexWidget
        style={{
          width: "match_parent",
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
          borderTopWidth: 1,
          borderColor: "#E2E8F0",
          paddingTop: 6,
        }}
      >
        <TextWidget
          text={`Hệ 10: ${isLoggedIn && hasData ? display.gpa10 : "--"}`}
          style={{ color: "#334155", fontSize: 9, fontWeight: "bold" }}
        />
        <FlexWidget style={{ flex: 1, alignItems: "flex-end", marginLeft: 8 }}>
          <TextWidget
            text={recentText}
            truncate="END"
            maxLines={1}
            style={{ color: "#64748B", fontSize: 9, textAlign: "right" }}
          />
        </FlexWidget>
      </FlexWidget>
    </FlexWidget>
  );
}
