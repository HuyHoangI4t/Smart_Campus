import React, { useState, useCallback, useRef, useEffect } from "react";
import {
  View,
  Text,
  ScrollView,
  RefreshControl,
  StatusBar,
  Platform,
  Alert,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useRouter, useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useTabBarScrollHandler } from "../../../src/components/MainTabs";
import { useTheme } from "../../../src/context/ThemeContext";
import { HomeSkeleton } from "../../../src/components/Skeleton";
import { getHeaderTopPadding } from "../../../src/utils/safeArea";
import {
  apiGetSchedule,
  apiGetDashboard,
  apiGetNews,
  apiGetGrades,
  apiGetProfile,
  readLocalCache,
  NewsOrAnnouncementItem,
  getNewsImageUrl,
} from "../../../src/services/api";
import { saveGradesForWidget, saveScheduleForWidget } from "../../../src/services/widgetService";

import {
  StudentInfo,
  NextClassInfo,
  GpaSummary,
  NotificationAlertItem,
  parseGpaSummary,
  computeNextClass,
  HomeHeader,
  HomeNextClassCard,
  HomeGpaCard,
  HomeQuickActions,
  DEFAULT_QUICK_ACTIONS,
  GUEST_QUICK_ACTIONS,
  HomeAlertsSection,
  HomeAnnouncementsSection,
  HomeNewsSection,
  HomeNoticeModal,
} from "../../../src/features/home";
import {
  initSocket,
  onSosStatusChanged,
  onFeedbackStatusChanged,
  onNotificationsChanged,
  isSocketConnected,
} from "../../../src/services/socketService";

export default function HomeScreen() {
  const { colors, isDark } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { onScroll: onTabBarScroll, bottomPadding } = useTabBarScrollHandler();
  const topPadding = getHeaderTopPadding(insets.top, 14);

  const [student, setStudent] = useState<StudentInfo>({
    ho_ten: "Đang tải...",
    mssv: "",
  });
  const [nextClass, setNextClass] = useState<NextClassInfo | null>(null);
  const [gpaSummary, setGpaSummary] = useState<GpaSummary | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [isInitialLoading, setIsInitialLoading] = useState(true);

  // 3 Thông báo (từ RSS thongbaosv) & 3 Tin tức (từ RSS tintuc)
  const [latestAnnouncements, setLatestAnnouncements] = useState<NewsOrAnnouncementItem[]>([]);
  const [latestNews, setLatestNews] = useState<NewsOrAnnouncementItem[]>([]);
  const [isOfflineData, setIsOfflineData] = useState(false);
  const [cachedAt, setCachedAt] = useState<string | null>(null);

  // Thông báo & Cảnh báo từ nhà trường
  const [notificationAlerts, setNotificationAlerts] = useState<NotificationAlertItem[]>([]);
  const [selectedAlertForModal, setSelectedAlertForModal] = useState<NotificationAlertItem | null>(null);
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(true);
  const dismissedAlertIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    AsyncStorage.getItem("@dismissed_home_alerts").then((stored) => {
      if (stored) {
        try {
          const list: string[] = JSON.parse(stored);
          dismissedAlertIdsRef.current = new Set(list.map(String));
        } catch {}
      }
    });
  }, []);

  const handleDismissAlert = useCallback(async (alertId: string | number) => {
    const idStr = String(alertId);
    dismissedAlertIdsRef.current.add(idStr);
    setNotificationAlerts((prev) => prev.filter((item) => String(item.id) !== idStr));
    try {
      const stored = await AsyncStorage.getItem("@dismissed_home_alerts");
      const list: string[] = stored ? JSON.parse(stored) : [];
      if (!list.includes(idStr)) {
        list.push(idStr);
        await AsyncStorage.setItem("@dismissed_home_alerts", JSON.stringify(list));
      }
    } catch (e) {
      console.warn("Lỗi lưu trạng thái xoá thông báo:", e);
    }
  }, []);

  const handleDismissAllAlerts = useCallback(async () => {
    const allIds = notificationAlerts.map((item) => String(item.id));
    allIds.forEach((id) => dismissedAlertIdsRef.current.add(id));
    setNotificationAlerts([]);
    try {
      const stored = await AsyncStorage.getItem("@dismissed_home_alerts");
      const list: string[] = stored ? JSON.parse(stored) : [];
      const updated = Array.from(new Set([...list, ...allIds]));
      await AsyncStorage.setItem("@dismissed_home_alerts", JSON.stringify(updated));
    } catch (e) {
      console.warn("Lỗi lưu trạng thái xoá tất cả thông báo:", e);
    }
  }, [notificationAlerts]);

  // Chuyển ngày tháng thành timestamp mili-giây để sắp xếp
  const parseArticleTimestamp = (item: any): number => {
    if (!item) return 0;
    if (item.rawDate) {
      const t = new Date(item.rawDate).getTime();
      if (!isNaN(t) && t > 0) return t;
    }
    if (item.pubDate) {
      const t = new Date(item.pubDate).getTime();
      if (!isNaN(t) && t > 0) return t;
    }
    if (item.pub_date) {
      const t = new Date(item.pub_date).getTime();
      if (!isNaN(t) && t > 0) return t;
    }
    if (item.date && typeof item.date === "string") {
      const dmy = item.date.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
      if (dmy) {
        return new Date(parseInt(dmy[3], 10), parseInt(dmy[2], 10) - 1, parseInt(dmy[1], 10)).getTime();
      }
      const t = new Date(item.date).getTime();
      if (!isNaN(t) && t > 0) return t;
    }
    return 0;
  };

  // Sắp xếp bài viết ngày mới nhất lên đầu tiên
  const sortByNewestDate = (items: NewsOrAnnouncementItem[]): NewsOrAnnouncementItem[] => {
    return [...items].sort((a, b) => {
      const tA = parseArticleTimestamp(a);
      const tB = parseArticleTimestamp(b);
      return tB - tA;
    });
  };

  // Hàm lọc bài viết trùng tiêu đề hoặc trùng link URL
  const deduplicateArticles = (items: NewsOrAnnouncementItem[]) => {
    const seenTitles = new Set<string>();
    const seenUrls = new Set<string>();
    const uniqueItems: NewsOrAnnouncementItem[] = [];

    for (const item of items) {
      if (!item) continue;
      const normTitle = (item.title || "")
        .toLowerCase()
        .replace(/[“"”'’`]/g, "")
        .replace(/\s+/g, " ")
        .trim();
      const normUrl = (item.link || "")
        .toLowerCase()
        .replace(/^https?:\/\//, "")
        .replace(/\/+$/, "")
        .trim();

      if (normTitle && seenTitles.has(normTitle)) continue;
      if (normUrl && seenUrls.has(normUrl)) continue;

      if (normTitle) seenTitles.add(normTitle);
      if (normUrl) seenUrls.add(normUrl);
      uniqueItems.push(item);
    }
    return sortByNewestDate(uniqueItems);
  };

  const applyData = (dashRes: any, scheduleRes: any, newsRes: any, isRealAccount = true) => {
    // 1. Dashboard & Thông báo/Cảnh báo
    if (dashRes && dashRes.success) {
      if (dashRes.student && isRealAccount) {
        setStudent((prev) => {
          const remoteName = dashRes.student.ho_ten || dashRes.student.fullName;
          const isGenericRemote = !remoteName || remoteName === "Sinh viên" || remoteName === "Khách tham quan" || remoteName.startsWith("Sinh viên ");
          const hasSpecificPrev = prev.ho_ten && prev.ho_ten !== "Đang tải..." && prev.ho_ten !== "Sinh viên" && !prev.ho_ten.startsWith("Sinh viên ");
          return {
            ...prev,
            ...dashRes.student,
            ho_ten: isGenericRemote ? (hasSpecificPrev ? prev.ho_ten : (remoteName || prev.ho_ten)) : remoteName,
            mssv: dashRes.student.mssv && dashRes.student.mssv !== "Anonymous" && dashRes.student.mssv !== "guest" ? dashRes.student.mssv : prev.mssv,
          };
        });
      }
      let rawAlerts: NotificationAlertItem[] = [];
      if (Array.isArray(dashRes.notificationAlerts)) {
        rawAlerts = dashRes.notificationAlerts;
      } else if (Array.isArray(dashRes.alerts)) {
        rawAlerts = dashRes.alerts;
      }
      const filtered = rawAlerts.filter(
        (item) => !dismissedAlertIdsRef.current.has(String(item.id))
      );
      setNotificationAlerts(filtered);
    } else {
      setNotificationAlerts([]);
    }

    // 2. Lịch học
    if (scheduleRes && scheduleRes.success) {
      let rawScheduleList: any[] = [];
      if (Array.isArray(scheduleRes.schedules) && scheduleRes.schedules.length > 0) {
        rawScheduleList = scheduleRes.schedules;
      } else if (scheduleRes.tables && scheduleRes.tables.length > 0) {
        const rows = scheduleRes.tables[0]?.rows || [];
        if (rows.length > 1) {
          rows.slice(1).forEach((r: string[], idx: number) => {
            if (r.length >= 4) {
              rawScheduleList.push({
                id: `sc-${idx}`,
                course: r[1] || r[2] || "Môn học",
                day: r[0] || "",
                time: r[2] ? `Tiết ${r[2]}` : (r[3] || "Ca học tiêu chuẩn"),
                room: r[3] || r[4] || "Khu giảng đường",
                lecturer: r[4] || r[5] || "Giảng viên",
              });
            }
          });
        }
      }

      // Nếu tuần hiện tại không còn môn học nào nhưng có tuần tới trong availableWeeks, lấy lịch tuần tới
      if (rawScheduleList.length === 0 && Array.isArray(scheduleRes.availableWeeks)) {
        const curIdx = scheduleRes.currentWeekIndex ?? 0;
        const nextWeek = scheduleRes.availableWeeks.find((w: any) => w.index > curIdx && Array.isArray(w.schedules) && w.schedules.length > 0);
        if (nextWeek && Array.isArray(nextWeek.schedules)) {
          rawScheduleList = nextWeek.schedules;
        }
      }

      let targetNextClass: NextClassInfo | null = null;
      if (rawScheduleList.length > 0) {
        targetNextClass = computeNextClass(rawScheduleList);
      }

      if (targetNextClass) {
        setNextClass(targetNextClass);
      } else if (scheduleRes.nextClass) {
        const rawT = scheduleRes.nextClass.time || "";
        const periodStr = rawT.startsWith("Tiết") ? rawT : (rawT ? `Tiết ${rawT}` : "Tiết 1-4");
        setNextClass({
          subject: scheduleRes.nextClass.subject || "Môn học",
          room: scheduleRes.nextClass.room || "Khu giảng đường",
          time: periodStr,
          lecturer: scheduleRes.nextClass.lecturer,
          dayText: scheduleRes.nextClass.dayText || "Ngày mai",
          status: scheduleRes.nextClass.status || "NEXT_DAY",
          statusLabel: scheduleRes.nextClass.statusLabel || "NGÀY MAI",
          statusBadgeColor:
            scheduleRes.nextClass.status === "IN_PROGRESS"
              ? "#10B981"
              : scheduleRes.nextClass.status === "UPCOMING_TODAY"
                ? "#3B82F6"
                : "#A855F7",
          isOnline: Boolean(
            scheduleRes.nextClass.isOnline ||
            scheduleRes.nextClass.direction?.isOnline ||
            (scheduleRes.nextClass.room || "").toUpperCase().includes("ONLINE")
          ),
          meetingUrl: scheduleRes.nextClass.direction?.meetingUrl,
          meetingCode: scheduleRes.nextClass.direction?.meetingCode,
          note: scheduleRes.nextClass.note,
        });
      } else {
        // Nếu không có môn học nào hoặc lịch đã bị xóa, dọn sạch trạng thái
        setNextClass(null);
      }

      // Tự động đồng bộ Widget Lịch học hôm nay
      if (Array.isArray(scheduleRes.todaySchedule)) {
        saveScheduleForWidget(scheduleRes.todaySchedule).catch(() => {});
      } else if (targetNextClass) {
        saveScheduleForWidget([targetNextClass]).catch(() => {});
      } else {
        saveScheduleForWidget([]).catch(() => {});
      }
    } else {
      setNextClass(null);
    }

    // 3. Thông báo & Tin tức
    if (newsRes && newsRes.success) {
      let rawAnnouncements: NewsOrAnnouncementItem[] = [];
      if (Array.isArray(newsRes.announcements) && newsRes.announcements.length > 0) {
        rawAnnouncements = newsRes.announcements;
      } else if (Array.isArray(newsRes.data)) {
        rawAnnouncements = newsRes.data.filter((i: any) => i.type === "announcement");
      } else if (Array.isArray(newsRes.latestAnnouncements) && newsRes.latestAnnouncements.length > 0) {
        rawAnnouncements = newsRes.latestAnnouncements;
      }
      const cleanAnn = rawAnnouncements.filter((i: any) => !i.isFallback && !i.badge?.toLowerCase().includes("mẫu") && !i.title?.includes("[Dữ liệu mẫu]"));
      setLatestAnnouncements(sortByNewestDate(deduplicateArticles(cleanAnn)).slice(0, 3));

      let rawNews: NewsOrAnnouncementItem[] = [];
      if (Array.isArray(newsRes.news) && newsRes.news.length > 0) {
        rawNews = newsRes.news;
      } else if (Array.isArray(newsRes.data)) {
        rawNews = newsRes.data.filter((i: any) => i.type === "news");
      } else if (Array.isArray(newsRes.latestNews) && newsRes.latestNews.length > 0) {
        rawNews = newsRes.latestNews;
      }
      const cleanNews = rawNews.filter((i: any) => !i.isFallback && !i.badge?.toLowerCase().includes("mẫu") && !i.title?.includes("[Dữ liệu mẫu]"));
      setLatestNews(sortByNewestDate(deduplicateArticles(cleanNews)).slice(0, 3));
    }

    const offline = Boolean(scheduleRes?.isOfflineCache || newsRes?.isOfflineCache || dashRes?.isOfflineCache);
    setIsOfflineData(offline);
    if (offline) {
      setCachedAt(scheduleRes?.cachedAt || newsRes?.cachedAt || dashRes?.cachedAt || null);
    }
  };

  const loadData = async () => {
    try {
      const userStr = await AsyncStorage.getItem("@auth_user");
      let currentUser: any = {};
      if (userStr) {
        currentUser = JSON.parse(userStr);
        setStudent({
          mssv: currentUser.mssv || "",
          ho_ten:
            currentUser.ho_ten ||
            "Sinh viên",
          email: currentUser.email,
          lop: currentUser.lop,
          khoa: currentUser.khoa,
          avatar: currentUser.avatar,
        });
      }

      const mssv = currentUser.mssv || currentUser.masv;
      const isRealAccount = Boolean(mssv && mssv !== "guest");
      setIsLoggedIn(isRealAccount);
      const scheduleCacheKey = `@offline_schedule_${mssv || 'current'}`;
      const gradesCacheKey = `@offline_grades_${isRealAccount ? mssv : 'current'}`;

      // BƯỚC 1: Đọc tức thì từ Cache
      const [cachedDash, cachedSchedule, cachedNews, cachedGrades] = await Promise.all([
        readLocalCache(`@offline_dashboard_${mssv || 'current'}`),
        readLocalCache(scheduleCacheKey),
        readLocalCache('@offline_news_all'),
        readLocalCache<any>(gradesCacheKey),
      ]);
      if (cachedGrades?.data) {
        if (cachedGrades.data.summary && cachedGrades.data.summary.gpa4 !== undefined) {
          setGpaSummary({
            gpa4: String(cachedGrades.data.summary.gpa4 || "0.00"),
            gpa10: String(cachedGrades.data.summary.gpa10 || "0.00"),
            totalCredits: Number(cachedGrades.data.summary.accumulatedCredits ?? cachedGrades.data.summary.totalCredits ?? 0),
            rank: cachedGrades.data.summary.academicRank?.label || "Chưa có",
            rankColor: cachedGrades.data.summary.academicRank?.color || "#6B7280",
          });
        } else {
          const rawGrades = Array.isArray(cachedGrades.data.data)
            ? cachedGrades.data.data
            : Array.isArray(cachedGrades.data)
            ? cachedGrades.data
            : [];
          const parsedSummary = parseGpaSummary(rawGrades);
          if (parsedSummary) {
            setGpaSummary(parsedSummary);
          }
        }
      }
      if (cachedDash?.data || cachedSchedule?.data || cachedNews?.data) {
        applyData(cachedDash?.data, cachedSchedule?.data, cachedNews?.data, isRealAccount);
        setIsInitialLoading(false);
      }

      // BƯỚC 2: Đồng bộ song song cả 5 API từ server (bao gồm Profile chính thức)
      const [dashRes, scheduleRes, newsRes, gradesRes, profileRes] = await Promise.all([
        apiGetDashboard(isRealAccount ? mssv : undefined, true),
        apiGetSchedule(isRealAccount ? mssv : undefined, true),
        apiGetNews(),
        apiGetGrades(isRealAccount ? mssv : undefined, true),
        isRealAccount && mssv ? apiGetProfile(mssv, true) : Promise.resolve(null),
      ]);
      applyData(dashRes, scheduleRes, newsRes, isRealAccount);

      // Ưu tiên nạp họ tên chính thức từ Profile hoặc Bảng điểm của trường:
      const officialName =
        profileRes?.student?.ho_ten && profileRes.student.ho_ten !== "Sinh viên" && !profileRes.student.ho_ten.startsWith("Sinh viên ")
          ? profileRes.student.ho_ten
          : gradesRes?.success && gradesRes.ho_ten && gradesRes.ho_ten !== "Sinh viên" && !gradesRes.ho_ten.startsWith("Sinh viên ")
            ? gradesRes.ho_ten
            : null;

      if (officialName) {
        setStudent((prev) => ({ ...prev, ho_ten: officialName, fullName: officialName }));
        AsyncStorage.getItem("@auth_user").then((stored) => {
          if (stored) {
            try {
              const u = JSON.parse(stored);
              AsyncStorage.setItem("@auth_user", JSON.stringify({ ...u, ho_ten: officialName, fullName: officialName }));
            } catch {}
          }
        });
      }
      if (gradesRes?.success) {
        let calculatedSummary: GpaSummary | null = null;
        if (gradesRes.summary && gradesRes.summary.gpa4 !== undefined) {
          calculatedSummary = {
            gpa4: String(gradesRes.summary.gpa4 || "0.00"),
            gpa10: String(gradesRes.summary.gpa10 || "0.00"),
            totalCredits: Number(gradesRes.summary.accumulatedCredits ?? gradesRes.summary.totalCredits ?? 0),
            rank: gradesRes.summary.academicRank?.label || "Chưa có",
            rankColor: gradesRes.summary.academicRank?.color || "#6B7280",
          };
          setGpaSummary(calculatedSummary);
        } else if (Array.isArray(gradesRes.data) && gradesRes.data.length > 0) {
          const parsedSummary = parseGpaSummary(gradesRes.data);
          if (parsedSummary) {
            calculatedSummary = parsedSummary;
            setGpaSummary(parsedSummary);
          }
        } else if (isRealAccount) {
          calculatedSummary = {
            gpa4: "0.00",
            gpa10: "0.00",
            totalCredits: 0,
            rank: "Chưa có",
            rankColor: "#6B7280",
          };
          setGpaSummary(calculatedSummary);
        }

        if (calculatedSummary && isRealAccount) {
          saveGradesForWidget(calculatedSummary, { name: officialName || student.ho_ten, mssv }).catch(() => {});
        }
      }
    } catch {
      setIsOfflineData(true);
    } finally {
      setIsInitialLoading(false);
    }
  };

  // Lắng nghe sự kiện Realtime qua Socket.IO từ trường & Polling dự phòng
  useEffect(() => {
    initSocket();

    const unsubSos = onSosStatusChanged((data) => {
      console.log("⚡ [Realtime Home] Nhận sự kiện SOS cập nhật:", data);
      const isResolved =
        data.status === "Đã xử lý" ||
        data.status === "Đã giải quyết" ||
        data.status?.toLowerCase().includes("đã xử lý");

      // Bỏ qua lọc xoá nếu sự cố đã được xử lý an toàn để sinh viên luôn nhận được cập nhật
      if (isResolved) {
        dismissedAlertIdsRef.current.delete(String(data.id));
        dismissedAlertIdsRef.current.delete(`sos-${data.id}`);
      }

      setNotificationAlerts((prev) => {
        const found = prev.some((a) => a.type === "sos" || String(a.id) === `sos-${data.id}`);
        if (!found) {
          loadData();
          return prev;
        }
        return prev.map((alert) => {
          if (alert.type === "sos" || String(alert.id) === `sos-${data.id}`) {
            return {
              ...alert,
              status: data.status,
              variant: isResolved ? "success" : "warning",
              icon: isResolved ? "check" : "alert-triangle",
              title: isResolved
                ? "Tín hiệu SOS: Đã được xử lý an toàn"
                : `Tín hiệu SOS: ${data.status || "Đang hỗ trợ"}`,
            };
          }
          return alert;
        });
      });

      setSelectedAlertForModal((curr) => {
        if (curr && (curr.type === "sos" || String(curr.id) === `sos-${data.id}`)) {
          return {
            ...curr,
            status: data.status,
            variant: isResolved ? "success" : "warning",
            icon: isResolved ? "check" : "alert-triangle",
            title: isResolved
              ? "Tín hiệu SOS: Đã được xử lý an toàn"
              : `Tín hiệu SOS: ${data.status || "Đang hỗ trợ"}`,
          };
        }
        return curr;
      });

      loadData();
    });

    const unsubFeedback = onFeedbackStatusChanged((data) => {
      console.log("⚡ [Realtime Home] Nhận sự kiện Phản hồi cập nhật:", data);
      const isResolved =
        data.status === "Đã giải quyết" || data.status?.toLowerCase().includes("đã giải quyết");

      if (isResolved) {
        dismissedAlertIdsRef.current.delete(String(data.id));
        dismissedAlertIdsRef.current.delete(`fb-${data.id}`);
      }

      setNotificationAlerts((prev) =>
        prev.map((alert) => {
          if (alert.type === "feedback" || String(alert.id) === `fb-${data.id}`) {
            return {
              ...alert,
              status: data.status,
              variant: isResolved ? "success" : "warning",
              icon: isResolved ? "check" : "alert-triangle",
              title: isResolved
                ? "Phản hồi CSVC đã được giải quyết"
                : `Phản hồi: ${data.status || "Đang xử lý"}`,
            };
          }
          return alert;
        })
      );

      setSelectedAlertForModal((curr) => {
        if (curr && (curr.type === "feedback" || String(curr.id) === `fb-${data.id}`)) {
          return {
            ...curr,
            status: data.status,
            variant: isResolved ? "success" : "warning",
            icon: isResolved ? "check" : "alert-triangle",
            title: isResolved
              ? "Phản hồi CSVC đã được giải quyết"
              : `Phản hồi: ${data.status || "Đang xử lý"}`,
          };
        }
        return curr;
      });

      loadData();
    });

    const unsubNotif = onNotificationsChanged(() => {
      console.log("⚡ [Realtime Home] Có thông báo mới từ trường, đang cập nhật...");
      loadData();
    });

    // Polling dự phòng mỗi 60 giây khi kết nối socket bị ngắt
    const pollInterval = setInterval(() => {
      if (!isSocketConnected()) {
        loadData();
      }
    }, 60000);

    return () => {
      unsubSos();
      unsubFeedback();
      unsubNotif();
      clearInterval(pollInterval);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const onNavigate = (screen: string) => {
    if (screen === "schedule" && !isLoggedIn) {
      Alert.alert(
        "Vui lòng đăng nhập để tiếp tục",
        "Tính năng Thời khóa biểu chỉ dành riêng cho sinh viên Đại học Tây Nguyên. Bạn có muốn đăng nhập không?",
        [
          { text: "Để sau", style: "cancel" },
          { text: "Đăng nhập", onPress: () => router.replace("/(auth)") },
        ]
      );
      return;
    }
    if (screen === "grades" && !isLoggedIn) {
      Alert.alert(
        "Vui lòng đăng nhập để tiếp tục",
        "Tính năng Kết quả học tập chỉ dành riêng cho sinh viên Đại học Tây Nguyên. Bạn có muốn đăng nhập không?",
        [
          { text: "Để sau", style: "cancel" },
          { text: "Đăng nhập", onPress: () => router.replace("/(auth)") },
        ]
      );
      return;
    }
    if (screen === "chat") router.push("/(main)/chat" as any);
    else if (screen === "home") router.push("/(main)/home");
    else if (screen === "all_articles" || screen === "home/all_articles") router.push("/(main)/home/all_articles");
    else router.push(`/(main)/${screen}` as any);
  };

  const handleOpenMapDirections = () => {
    if (!isLoggedIn) {
      Alert.alert(
        "Vui lòng đăng nhập để tiếp tục",
        "Tính năng Thời khóa biểu chỉ dành riêng cho sinh viên Đại học Tây Nguyên. Bạn có muốn đăng nhập không?",
        [
          { text: "Để sau", style: "cancel" },
          { text: "Đăng nhập", onPress: () => router.replace("/(auth)") },
        ]
      );
      return;
    }
    const rawRoom = nextClass?.room || "";
    router.push({
      pathname: "/(main)/map",
      params: {
        room: rawRoom,
        subject: nextClass?.subject || "",
        t: Date.now().toString(),
      },
    });
  };

  const openDetail = (item: NewsOrAnnouncementItem, idx = 0) => {
    const finalImgUrl = item.imageUrl ? getNewsImageUrl(item.imageUrl, idx) : "";
    router.push({
      pathname: "/(main)/home/home_detail",
      params: {
        id: String(item.id || ""),
        title: item.title,
        summary: item.summary || "",
        date: item.date || "",
        sender: item.sender || "Trường Đại học Tây Nguyên",
        author: item.author || item.sender || "Phòng Công tác Sinh viên",
        category: item.category || (item.type === "news" ? "Tin hoạt động" : "Thông báo sinh viên"),
        content: item.content || item.summary || "",
        source:
          item.sourceName ||
          (item.type === "news"
            ? "Cổng Tin tức TTN.edu.vn"
            : "Cổng Thông báo sinh viên TTN.edu.vn"),
        badge: item.badge || (item.type === "news" ? "Tin hoạt động" : "Thông báo SV"),
        link: item.link || "",
        type: item.type || "announcement",
        imageUrl: finalImgUrl,
        isFallback: item.isFallback ? "true" : "false",
        attachments: item.attachments && item.attachments.length > 0 ? JSON.stringify(item.attachments) : "",
      },
    });
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <StatusBar hidden={true} />

      {/* ─── CUỘN NỘI DUNG TOÀN MÀN HÌNH (BAO GỒM HEADER) ─── */}
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: bottomPadding }}
        showsVerticalScrollIndicator={false}
        onScroll={onTabBarScroll}
        scrollEventThrottle={16}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#FFFFFF"
            colors={[colors.primary]}
            progressViewOffset={topPadding}
          />
        }
      >
        {/* ─── 1. HEADER NAVY BLUE (Nằm đầu ScrollView để cuộn mượt không che khuất card) ─── */}
        <HomeHeader
          student={student}
          topPadding={topPadding}
          onNavigate={onNavigate}
        />

        {/* ─── 2. NỘI DUNG TRANG CHỦ BÊN DƯỚI HEADER ─── */}
        {(isInitialLoading && latestNews.length === 0) || refreshing ? (
          <View style={{ paddingHorizontal: 16, paddingTop: 14 }}>
            <HomeSkeleton isLoggedIn={isLoggedIn} />
          </View>
        ) : (
          <View style={{ paddingHorizontal: 16, paddingTop: 14 }}>
            {isOfflineData && (
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  backgroundColor: isDark ? "rgba(245, 158, 11, 0.15)" : "#FEF3C7",
                  borderWidth: 1,
                  borderColor: isDark ? "rgba(245, 158, 11, 0.35)" : "#FDE68A",
                  paddingVertical: 8,
                  paddingHorizontal: 12,
                  borderRadius: 12,
                  marginBottom: 16,
                }}
              >
                <Feather name="wifi-off" size={15} color={isDark ? "#FBBF24" : "#D97706"} style={{ marginRight: 8 }} />
                <Text style={{ fontSize: 12, color: isDark ? "#FDE68A" : "#92400E", fontWeight: "600", flex: 1 }}>
                  Đang xem dữ liệu ngoại tuyến {cachedAt ? `(lưu lúc ${cachedAt})` : ""} • Vuốt xuống để làm mới
                </Text>
              </View>
            )}

            {/* 3. LỚP HỌC TIẾP THEO HOẶC ĐANG DIỄN RA (ẨN HOÀN TOÀN KHI LÀ KHÁCH) */}
            {isLoggedIn && (
              <HomeNextClassCard
                nextClass={nextClass}
                onPress={() => router.push("/(main)/schedule")}
                onDirection={handleOpenMapDirections}
                onViewAll={() => router.push("/(main)/schedule")}
              />
            )}

            {/* 4. TỔNG KẾT GPA HỆ 4 & HỆ 10 (ẨN HOÀN TOÀN KHI LÀ KHÁCH) */}
            {isLoggedIn && (
              <HomeGpaCard
                gpaSummary={gpaSummary}
                onPress={() => router.push("/(main)/grades")}
              />
            )}

            {/* 5. TÁC VỤ NHANH */}
            <HomeQuickActions
              onNavigate={onNavigate}
              actions={isLoggedIn ? DEFAULT_QUICK_ACTIONS : GUEST_QUICK_ACTIONS}
            />

            {/* 6. THÔNG BÁO & CẢNH BÁO */}
            <HomeAlertsSection
              isLoggedIn={isLoggedIn}
              notificationAlerts={notificationAlerts}
              onSelectAlert={setSelectedAlertForModal}
              onDismissAlert={handleDismissAlert}
              onDismissAll={handleDismissAllAlerts}
            />

            {/* 7. THÔNG BÁO SINH VIÊN (RSS THONGBAOSV) */}
            <HomeAnnouncementsSection
              isLoggedIn={isLoggedIn}
              announcements={latestAnnouncements}
              onViewAll={() => router.push({ pathname: "/(main)/home/all_articles", params: { tab: "announcement" } })}
              onOpenDetail={openDetail}
            />

            {/* 8. TIN TỨC & HOẠT ĐỘNG (RSS TINTUC CÓ ẢNH) */}
            <HomeNewsSection
              isLoggedIn={isLoggedIn}
              news={latestNews}
              onViewAll={() => router.push({ pathname: "/(main)/home/all_articles", params: { tab: "news" } })}
              onOpenDetail={openDetail}
            />
          </View>
        )}
      </ScrollView>

      {/* ─── 9. MODAL CHI TIẾT THÔNG BÁO / PHẢN HỒI / CẢNH BÁO ─── */}
      <HomeNoticeModal
        alert={selectedAlertForModal}
        onClose={() => setSelectedAlertForModal(null)}
        onNavigate={onNavigate}
        onDismiss={handleDismissAlert}
      />

    </View>
  );
}

