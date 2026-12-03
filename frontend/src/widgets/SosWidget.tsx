"use no memo";
import React from "react";
import { FlexWidget, TextWidget } from "react-native-android-widget";

export function SosWidget() {
  return (
    <FlexWidget
      style={{
        height: "match_parent",
        width: "match_parent",
        justifyContent: "space-between",
        alignItems: "center",
        backgroundColor: "#350707",
        borderRadius: 22,
        padding: 10,
        borderWidth: 1.5,
        borderColor: "#991B1B",
      }}
      clickAction="OPEN_URI"
      clickActionData={{ uri: "myfirstapp://(main)/sos" }}
    >
      {/* ─── 1. HEADER: CẢNH BÁO KHẨN CẤP ─── */}
      <FlexWidget
        style={{
          width: "match_parent",
          flexDirection: "row",
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <FlexWidget
          style={{
            width: 6,
            height: 6,
            borderRadius: 3,
            backgroundColor: "#EF4444",
            marginRight: 4,
          }}
        />
        <TextWidget
          text="CỨU HỘ TTN 24/7"
          style={{
            color: "#FCA5A5",
            fontSize: 8.5,
            fontWeight: "bold",
            letterSpacing: 0.5,
          }}
        />
      </FlexWidget>

      {/* ─── 2. BODY: NÚT TRÒN SOS NỔI BẬT ─── */}
      <FlexWidget
        style={{
          width: 58,
          height: 58,
          borderRadius: 29,
          backgroundColor: "#DC2626",
          justifyContent: "center",
          alignItems: "center",
          borderWidth: 2.5,
          borderColor: "#EF4444",
          marginVertical: 2,
        }}
      >
        <TextWidget
          text="SOS"
          style={{
            color: "#FFFFFF",
            fontSize: 20,
            fontWeight: "bold",
            letterSpacing: 1.5,
          }}
        />
      </FlexWidget>

      {/* ─── 3. FOOTER: HƯỚNG DẪN BẤM ─── */}
      <FlexWidget
        style={{
          width: "match_parent",
          backgroundColor: "#7F1D1D",
          borderRadius: 8,
          paddingVertical: 3.5,
          alignItems: "center",
          borderWidth: 0.5,
          borderColor: "#B91C1C",
        }}
      >
        <TextWidget
          text="Chạm gọi Cứu hộ"
          style={{
            color: "#FFFFFF",
            fontSize: 9.5,
            fontWeight: "bold",
          }}
        />
      </FlexWidget>
    </FlexWidget>
  );
}
