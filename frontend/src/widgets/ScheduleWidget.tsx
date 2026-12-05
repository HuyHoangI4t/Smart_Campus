"use no memo";
import React from "react";
import { FlexWidget, TextWidget } from "react-native-android-widget";
import { ScheduleWidgetData } from "./widgetData";
import { getWidgetPalette, WIDGET_OUTER_GUTTER, WidgetThemeMode } from "./widgetTheme";

export type { ScheduleWidgetData } from "./widgetData";

export function ScheduleWidget({
  data,
  isLoggedIn: sessionLoggedIn,
  theme = "light",
}: {
  data?: ScheduleWidgetData | null;
  isLoggedIn?: boolean;
  theme?: WidgetThemeMode;
}) {
  const palette = getWidgetPalette(theme);
  const isLoggedIn = sessionLoggedIn ?? Boolean(data?.isLoggedIn);
  const hasClass = Boolean(isLoggedIn && data?.hasClasses && data.subjectName);
  const remainingCount = Math.max(0, Number(data?.remainingCount) || 0);
  const isCurrent = data?.state === "current";
  const statusColor = isCurrent ? palette.success : palette.accent;
  const statusBg = isCurrent ? palette.successSoftBg : palette.accentSoftBg;
  const statusText = isCurrent ? palette.successSoftText : palette.accentSoftText;

  return (
    <FlexWidget
      style={{
        height: "match_parent",
        width: "match_parent",
        padding: WIDGET_OUTER_GUTTER,
      }}
    >
      <FlexWidget
        style={{
          height: "match_parent",
          width: "match_parent",
          justifyContent: "space-between",
          backgroundGradient: {
            from: palette.cardFrom,
            to: palette.cardTo,
            orientation: "TL_BR",
          },
          borderRadius: 26,
          padding: 13,
          borderWidth: 1.5,
          borderColor: palette.cardBorder,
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
          <FlexWidget style={{ flex: 1, flexDirection: "row", alignItems: "center" }}>
            <FlexWidget
              style={{
                width: 7,
                height: 7,
                borderRadius: 4,
                backgroundColor: hasClass ? statusColor : palette.accent,
                marginRight: 6,
              }}
            />
            <TextWidget
              text={data?.dateStr || "LỊCH HỌC"}
              truncate="END"
              maxLines={1}
              style={{ color: palette.textSecondary, fontSize: 11, fontWeight: "bold" }}
            />
          </FlexWidget>
          <FlexWidget style={{ flexDirection: "row", alignItems: "center", marginLeft: 6 }}>
            {hasClass ? (
              <FlexWidget
                style={{
                  backgroundColor: palette.accentSoftBg,
                  borderRadius: 10,
                  paddingHorizontal: 8,
                  paddingVertical: 3,
                  marginRight: 6,
                }}
              >
                <TextWidget
                  text={`${remainingCount} lớp còn lại`}
                  style={{ color: palette.accentSoftText, fontSize: 9, fontWeight: "bold" }}
                />
              </FlexWidget>
            ) : null}
            <FlexWidget
              style={{
                width: 22,
                height: 22,
                borderRadius: 11,
                backgroundColor: palette.surfaceBg,
                borderWidth: 1,
                borderColor: palette.surfaceBorder,
                justifyContent: "center",
                alignItems: "center",
              }}
              clickAction="REFRESH_WIDGET"
            >
              <TextWidget
                text="↻"
                style={{ color: palette.textSecondary, fontSize: 12, fontWeight: "bold", textAlign: "center" }}
              />
            </FlexWidget>
          </FlexWidget>
        </FlexWidget>

        {hasClass ? (
          <FlexWidget
            style={{
              width: "match_parent",
              flexDirection: "row",
              alignItems: "center",
              backgroundColor: palette.surfaceBg,
              borderRadius: 14,
              paddingHorizontal: 10,
              paddingVertical: 9,
              borderWidth: 1,
              borderColor: palette.surfaceBorder,
            }}
          >
            <FlexWidget
              style={{
                width: 4,
                height: "match_parent",
                borderRadius: 2,
                backgroundColor: statusColor,
                marginRight: 9,
              }}
            />
            <FlexWidget style={{ flex: 1 }}>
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
                    style={{ color: palette.textPrimary, fontSize: 14, fontWeight: "bold" }}
                  />
                </FlexWidget>
                <FlexWidget
                  style={{
                    backgroundColor: statusBg,
                    borderRadius: 6,
                    paddingHorizontal: 6,
                    paddingVertical: 2,
                    marginLeft: 6,
                  }}
                >
                  <TextWidget
                    text={isCurrent ? "ĐANG HỌC" : "SẮP TỚI"}
                    style={{
                      color: statusText,
                      fontSize: 8,
                      fontWeight: "bold",
                    }}
                  />
                </FlexWidget>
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
                    backgroundColor: palette.accentSoftBg,
                    borderRadius: 7,
                    paddingHorizontal: 7,
                    paddingVertical: 3,
                    marginRight: 7,
                  }}
                >
                  <TextWidget
                    text={data?.room || "Phòng học"}
                    truncate="END"
                    maxLines={1}
                    style={{ color: palette.accentSoftText, fontSize: 10, fontWeight: "bold" }}
                  />
                </FlexWidget>
                <FlexWidget style={{ flex: 1 }}>
                  <TextWidget
                    text={data?.timeText || data?.periodText || "Theo thời khóa biểu"}
                    truncate="END"
                    maxLines={1}
                    style={{ color: palette.textSecondary, fontSize: 10, fontWeight: "600" }}
                  />
                </FlexWidget>
              </FlexWidget>

              {data?.building ? (
                <TextWidget
                  text={data.building}
                  truncate="END"
                  maxLines={1}
                  style={{ color: palette.textMuted, fontSize: 9, marginTop: 4 }}
                />
              ) : null}
            </FlexWidget>
          </FlexWidget>
        ) : (
          <FlexWidget
            style={{
              width: "match_parent",
              backgroundColor: palette.surfaceBg,
              borderRadius: 14,
              paddingHorizontal: 12,
              paddingVertical: 11,
              borderWidth: 1,
              borderColor: palette.surfaceBorder,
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
              style={{ color: palette.textPrimary, fontSize: 13, fontWeight: "bold" }}
            />
            <TextWidget
              text="Chạm để xem thời khóa biểu tuần"
              style={{ color: palette.textMuted, fontSize: 10, marginTop: 3 }}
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
              borderTopWidth: 1,
              borderColor: palette.divider,
              paddingTop: 5,
            }}
          >
            <FlexWidget style={{ flex: 1 }}>
              <TextWidget
                text={`Tiếp theo: ${data.nextSubjectName}`}
                truncate="END"
                maxLines={1}
                style={{ color: palette.textSecondary, fontSize: 9 }}
              />
            </FlexWidget>
            <TextWidget
              text={data.nextRoom || data.nextPeriod || ""}
              truncate="END"
              maxLines={1}
              style={{ color: palette.textMuted, fontSize: 9, fontWeight: "bold", marginLeft: 6 }}
            />
          </FlexWidget>
        ) : null}
      </FlexWidget>
    </FlexWidget>
  );
}
