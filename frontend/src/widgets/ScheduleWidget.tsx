"use no memo";
import React from "react";
import { FlexWidget, TextWidget } from "react-native-android-widget";
import { ScheduleWidgetData } from "./widgetData";

export type { ScheduleWidgetData } from "./widgetData";

export function ScheduleWidget({
  data,
  isLoggedIn: sessionLoggedIn,
}: {
  data?: ScheduleWidgetData | null;
  isLoggedIn?: boolean;
}) {
  const isLoggedIn = sessionLoggedIn ?? Boolean(data?.isLoggedIn);
  const hasClass = Boolean(isLoggedIn && data?.hasClasses && data.subjectName);
  const remainingCount = Math.max(0, Number(data?.remainingCount) || 0);
  const isCurrent = data?.state === "current";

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
      clickActionData={{ uri: "myfirstapp://(main)/schedule" }}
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
          text={data?.dateStr || "LỊCH HỌC"}
          truncate="END"
          maxLines={1}
          style={{ color: "#475569", fontSize: 11, fontWeight: "bold" }}
        />
        {hasClass ? (
          <FlexWidget
            style={{
              backgroundColor: "#EFF6FF",
              borderRadius: 10,
              paddingHorizontal: 8,
              paddingVertical: 4,
            }}
          >
            <TextWidget
              text={`${remainingCount} tiết còn lại`}
              style={{ color: "#1D4ED8", fontSize: 10, fontWeight: "bold" }}
            />
          </FlexWidget>
        ) : null}
      </FlexWidget>

      {hasClass ? (
        <FlexWidget
          style={{
            width: "match_parent",
            backgroundColor: "#F8FAFC",
            borderRadius: 12,
            paddingHorizontal: 10,
            paddingVertical: 8,
            borderWidth: 1,
            borderColor: "#E2E8F0",
          }}
        >
          <FlexWidget
            style={{
              width: "match_parent",
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <FlexWidget style={{ flex: 1 }}>
              <TextWidget
                text={data?.subjectName || "Môn học"}
                truncate="END"
                maxLines={1}
                style={{ color: "#0F172A", fontSize: 14, fontWeight: "bold" }}
              />
            </FlexWidget>
            <TextWidget
              text={isCurrent ? "ĐANG HỌC" : "SẮP TỚI"}
              style={{
                color: isCurrent ? "#047857" : "#1D4ED8",
                fontSize: 8,
                fontWeight: "bold",
                marginLeft: 6,
              }}
            />
          </FlexWidget>

          <FlexWidget
            style={{
              width: "match_parent",
              flexDirection: "row",
              alignItems: "center",
              marginTop: 6,
            }}
          >
            <FlexWidget
              style={{
                backgroundColor: "#DBEAFE",
                borderRadius: 7,
                paddingHorizontal: 7,
                paddingVertical: 4,
                marginRight: 6,
              }}
            >
              <TextWidget
                text={data?.room || "Phòng học"}
                truncate="END"
                maxLines={1}
                style={{ color: "#1E40AF", fontSize: 10, fontWeight: "bold" }}
              />
            </FlexWidget>
            <FlexWidget style={{ flex: 1 }}>
              <TextWidget
                text={data?.timeText || data?.periodText || "Theo thời khóa biểu"}
                truncate="END"
                maxLines={1}
                style={{ color: "#334155", fontSize: 10, fontWeight: "600" }}
              />
            </FlexWidget>
          </FlexWidget>
          {data?.building ? (
            <TextWidget
              text={data.building}
              truncate="END"
              maxLines={1}
              style={{ color: "#64748B", fontSize: 9, marginTop: 4 }}
            />
          ) : null}
        </FlexWidget>
      ) : (
        <FlexWidget
          style={{
            width: "match_parent",
            backgroundColor: "#F8FAFC",
            borderRadius: 12,
            paddingHorizontal: 10,
            paddingVertical: 10,
            borderWidth: 1,
            borderColor: "#E2E8F0",
          }}
        >
          <TextWidget
            text={
              !isLoggedIn
                ? "Đăng nhập để đồng bộ lịch"
                : data
                ? "Không còn lịch học hôm nay"
                : "Lịch chưa đồng bộ"
            }
            truncate="END"
            maxLines={1}
            style={{ color: "#0F172A", fontSize: 13, fontWeight: "bold" }}
          />
          <TextWidget
            text="Chạm để xem lịch tuần"
            style={{ color: "#64748B", fontSize: 10, marginTop: 4 }}
          />
        </FlexWidget>
      )}

      {hasClass && data?.nextSubjectName ? (
        <FlexWidget
          style={{
            width: "match_parent",
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <FlexWidget style={{ flex: 1 }}>
            <TextWidget
              text={`Tiếp theo: ${data.nextSubjectName}`}
              truncate="END"
              maxLines={1}
              style={{ color: "#475569", fontSize: 9 }}
            />
          </FlexWidget>
          <TextWidget
            text={data.nextRoom || data.nextPeriod || ""}
            truncate="END"
            maxLines={1}
            style={{ color: "#64748B", fontSize: 9, marginLeft: 6 }}
          />
        </FlexWidget>
      ) : null}
    </FlexWidget>
  );
}
