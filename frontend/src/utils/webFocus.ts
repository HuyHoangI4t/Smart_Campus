import { Platform } from "react-native";

/**
 * Bỏ focus phần tử DOM đang giữ focus trước khi chuyển route/tab trên Web.
 * Ngăn cảnh báo `Blocked aria-hidden on an element because its descendant retained focus` của React Navigation Web.
 */
export function blurActiveElementOnWeb(): void {
  if (Platform.OS !== "web" || typeof document === "undefined") return;
  const active = document.activeElement;
  if (active && typeof (active as HTMLElement).blur === "function") {
    try {
      (active as HTMLElement).blur();
    } catch {
      // ignore
    }
  }
}
