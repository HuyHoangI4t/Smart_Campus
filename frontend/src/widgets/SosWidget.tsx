"use no memo";
import React from "react";
import { FlexWidget, TextWidget } from "react-native-android-widget";
import { getSosWidgetStatus, SosWidgetData } from "./widgetData";

export type { SosWidgetData } from "./widgetData";

export function SosWidget({ data }: { data?: SosWidgetData | null }) {
  const status = getSosWidgetStatus(data);

  return (
    <FlexWidget
      style={{
        height: "match_parent",
        width: "match_parent",
        justifyContent: "space-between",
        backgroundColor: "#FFFFFF",
        borderRadius: 18,
        padding: 10,
        borderWidth: 1.5,
        borderColor: "#FECACA",
      }}
      clickAction="OPEN_URI"
      clickActionData={{ uri: "myfirstapp://(main)/sos?source=widget" }}
    >
      <TextWidget
        text="HỖ TRỢ KHẨN CẤP"
        style={{ color: "#991B1B", fontSize: 9, fontWeight: "bold", letterSpacing: 0.3 }}
      />

      <FlexWidget
        style={{
          width: "match_parent",
          height: 40,
          justifyContent: "center",
          alignItems: "center",
          backgroundColor: "#DC2626",
          borderRadius: 12,
          paddingHorizontal: 8,
          paddingVertical: 8,
        }}
      >
        <TextWidget
          text="GỬI TÍN HIỆU SOS"
          style={{ color: "#FFFFFF", fontSize: 11, fontWeight: "bold", textAlign: "center" }}
        />
      </FlexWidget>

      <FlexWidget style={{ width: "match_parent" }}>
        <TextWidget
          text={status.primary}
          truncate="END"
          maxLines={1}
          style={{ color: data?.gpsReady ? "#047857" : "#64748B", fontSize: 9, fontWeight: "bold" }}
        />
        <TextWidget
          text={status.secondary}
          truncate="END"
          maxLines={1}
          style={{ color: "#64748B", fontSize: 8, marginTop: 2 }}
        />
      </FlexWidget>
    </FlexWidget>
  );
}
