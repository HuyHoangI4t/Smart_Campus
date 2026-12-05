"use no memo";
import React from "react";
import { FlexWidget, TextWidget } from "react-native-android-widget";
import { SosWidgetData } from "./widgetData";
import { getWidgetPalette, WIDGET_OUTER_GUTTER, WidgetThemeMode } from "./widgetTheme";

export type { SosWidgetData } from "./widgetData";

/**
 * Widget SOS 1×1: nút bấm khẩn cấp gọn nhẹ, nhận diện tức thì,
 * hỗ trợ Sáng/Tối hệ thống và có khoảng đệm ngoài tránh đè cạnh widget lân cận.
 */
export function SosWidget({
  data,
  theme = "light",
}: {
  data?: SosWidgetData | null;
  theme?: WidgetThemeMode;
}) {
  const palette = getWidgetPalette(theme);
  const gpsReady = Boolean(data?.gpsReady);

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
          justifyContent: "center",
          alignItems: "center",
          backgroundGradient: {
            from: palette.sosFrom,
            to: palette.sosTo,
            orientation: "TL_BR",
          },
          borderRadius: 22,
          borderWidth: 1.5,
          borderColor: palette.sosBorder,
          padding: 4,
        }}
        clickAction="OPEN_URI"
        clickActionData={{ uri: "myfirstapp://(main)/sos?source=widget" }}
      >
        <TextWidget
          text="SOS"
          maxLines={1}
          style={{
            color: "#FFFFFF",
            fontSize: 17,
            fontWeight: "bold",
            letterSpacing: 1,
            textAlign: "center",
          }}
        />
        <FlexWidget
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: palette.sosBadgeBg,
            borderRadius: 8,
            paddingHorizontal: 5,
            paddingVertical: 1,
            marginTop: 2,
          }}
        >
          <FlexWidget
            style={{
              width: 5,
              height: 5,
              borderRadius: 3,
              backgroundColor: gpsReady ? palette.sosGpsDot : palette.sosSubText,
              marginRight: 3,
            }}
          />
          <TextWidget
            text={gpsReady ? "GPS" : "KHẨN"}
            maxLines={1}
            style={{
              color: gpsReady ? palette.sosGpsDot : palette.sosSubText,
              fontSize: 8,
              fontWeight: "bold",
            }}
          />
        </FlexWidget>
      </FlexWidget>
    </FlexWidget>
  );
}
