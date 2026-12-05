"use no memo";
import React from "react";
import { FlexWidget, TextWidget } from "react-native-android-widget";
import { getGradesWidgetDisplay, GradesWidgetData } from "./widgetData";
import { getWidgetPalette, WIDGET_OUTER_GUTTER, WidgetThemeMode } from "./widgetTheme";

export type { GradesWidgetData } from "./widgetData";

export function GradesWidget({
  data,
  isLoggedIn: sessionLoggedIn,
  theme = "light",
}: {
  data?: GradesWidgetData | null;
  isLoggedIn?: boolean;
  theme?: WidgetThemeMode;
}) {
  const palette = getWidgetPalette(theme);
  const display = getGradesWidgetDisplay(data);
  const isLoggedIn = sessionLoggedIn ?? display.isLoggedIn;
  const hasData = Boolean(data);
  const progressPercent = Math.round(display.progress * 100);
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
          <FlexWidget style={{ flexDirection: "row", alignItems: "center" }}>
            <FlexWidget
              style={{
                width: 7,
                height: 7,
                borderRadius: 4,
                backgroundColor: palette.accent,
                marginRight: 6,
              }}
            />
            <TextWidget
              text="ĐIỂM SỐ"
              style={{
                color: palette.textSecondary,
                fontSize: 10,
                fontWeight: "bold",
                letterSpacing: 0.5,
              }}
            />
          </FlexWidget>
          <FlexWidget style={{ flex: 1, flexDirection: "row", justifyContent: "flex-end", alignItems: "center", marginLeft: 8 }}>
            {data?.studentName ? (
              <FlexWidget style={{ flex: 1, alignItems: "flex-end", marginRight: 6 }}>
                <TextWidget
                  text={data.studentName}
                  truncate="END"
                  maxLines={1}
                  style={{ color: palette.textMuted, fontSize: 10, textAlign: "right" }}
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
              backgroundColor: palette.surfaceBg,
              borderRadius: 14,
              paddingHorizontal: 10,
              paddingVertical: 8,
              marginRight: 8,
              borderWidth: 1,
              borderColor: palette.surfaceBorder,
            }}
          >
            <TextWidget
              text="GPA HỆ 4"
              style={{ color: palette.textMuted, fontSize: 8, fontWeight: "bold", letterSpacing: 0.3 }}
            />
            <FlexWidget style={{ flexDirection: "row", alignItems: "flex-end", marginTop: 2 }}>
              <TextWidget
                text={isLoggedIn && hasData ? display.gpa4 : "--"}
                style={{ color: palette.accent, fontSize: 24, fontWeight: "bold" }}
              />
              <TextWidget
                text="/4.0"
                style={{ color: palette.textMuted, fontSize: 9, marginLeft: 2, marginBottom: 3 }}
              />
            </FlexWidget>
            <FlexWidget
              style={{
                backgroundColor: isLoggedIn && hasData ? palette.successSoftBg : palette.divider,
                borderRadius: 6,
                paddingHorizontal: 6,
                paddingVertical: 2,
                marginTop: 3,
              }}
            >
              <TextWidget
                text={!isLoggedIn ? "Chưa đăng nhập" : hasData ? display.rank : "Chưa đồng bộ"}
                truncate="END"
                maxLines={1}
                style={{
                  color: isLoggedIn && hasData ? palette.successSoftText : palette.textMuted,
                  fontSize: 8,
                  fontWeight: "bold",
                }}
              />
            </FlexWidget>
          </FlexWidget>

          <FlexWidget
            style={{
              flex: 1,
              backgroundColor: palette.surfaceBg,
              borderRadius: 14,
              paddingHorizontal: 10,
              paddingVertical: 8,
              borderWidth: 1,
              borderColor: palette.surfaceBorder,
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
              <TextWidget
                text="TÍN CHỈ"
                style={{ color: palette.textMuted, fontSize: 8, fontWeight: "bold", letterSpacing: 0.3 }}
              />
              {isLoggedIn && hasData ? (
                <TextWidget
                  text={`${progressPercent}%`}
                  style={{ color: palette.success, fontSize: 8, fontWeight: "bold" }}
                />
              ) : null}
            </FlexWidget>
            <TextWidget
              text={isLoggedIn && hasData ? `${display.credits}/${display.programCredits}` : "--"}
              style={{ color: palette.textPrimary, fontSize: 17, fontWeight: "bold", marginTop: 4 }}
            />
            <FlexWidget
              style={{
                width: "match_parent",
                height: 6,
                flexDirection: "row",
                backgroundColor: palette.trackBg,
                borderRadius: 3,
                marginTop: 7,
              }}
            >
              <FlexWidget
                style={{
                  flex: display.progress,
                  height: 6,
                  backgroundColor: palette.success,
                  borderRadius: 3,
                }}
              />
              <FlexWidget
                style={{ flex: 1 - display.progress, height: 6, backgroundColor: palette.trackBg }}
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
            borderColor: palette.divider,
            paddingTop: 6,
          }}
        >
          <TextWidget
            text={`Hệ 10: ${isLoggedIn && hasData ? display.gpa10 : "--"}`}
            style={{ color: palette.textSecondary, fontSize: 9, fontWeight: "bold" }}
          />
          <FlexWidget style={{ flex: 1, alignItems: "flex-end", marginLeft: 8 }}>
            <TextWidget
              text={recentText}
              truncate="END"
              maxLines={1}
              style={{ color: palette.textMuted, fontSize: 9, textAlign: "right" }}
            />
          </FlexWidget>
        </FlexWidget>
      </FlexWidget>
    </FlexWidget>
  );
}
