import * as Location from "expo-location";

/**
 * Hủy đăng ký watcher vị trí / la bàn an toàn trên cả Native lẫn Web.
 * Tránh lỗi `LocationEventEmitter.removeSubscription is not a function` trên Expo Web.
 */
export function safeRemoveLocationSubscription(
  sub: Location.LocationSubscription | null | undefined
): void {
  if (!sub) return;
  try {
    if (typeof sub.remove === "function") {
      sub.remove();
    }
  } catch {
    // Trên Expo Web, removeWatchAsync đã chạy trước khi EventEmitter nội bộ gọi removeSubscription.
  }
}
