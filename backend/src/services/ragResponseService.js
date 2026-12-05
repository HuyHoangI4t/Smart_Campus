const {
  stripVietnameseTones,
  parseWeekdayFromQuery,
  extractQueryTokens,
  serializeArticleForChat,
} = require("./ragTextUtils");
const { PERIOD_SCHEDULE_INFO } = require("./ragConstants");

function generateFallbackJSON(query, vectorMatches, studentData, newsContext = null, appLiveContext = null) {
    const lq = (query || "").toLowerCase().trim();
    const normQ = stripVietnameseTones(lq);
    const isPersonal =
      normQ.includes("cua minh") ||
      normQ.includes("cua toi") ||
      normQ.includes("minh ") ||
      normQ.includes("toi ") ||
      normQ.includes("da gui") ||
      Boolean(studentData?.mssv);

    // 1. Chào hỏi / Xã giao
    if (lq === "chào" || lq === "chào bạn" || lq === "hello" || lq === "hi" || lq.includes("bạn là ai") || lq.includes("giúp được gì")) {
      return {
        intent: "CHITCHAT",
        reply: "Chào bạn! Mình là **TTN Smart Bot** — trợ lý AI của Smart Campus Đại học Tây Nguyên. Mình có thể giúp bạn tra cứu **lịch học, điểm GPA, bản đồ 3D chỉ đường, báo cứu hộ SOS** hoặc giải đáp **quy chế học vụ** nhé!",
        action: { type: "NONE", target_id: null },
        suggested_questions: ["Lịch học hôm nay của mình", "Điểm GPA của mình"],
      };
    }

    // 2. Hỏi về SOS của bản thân hoặc hotline khẩn cấp / Bảo vệ / Y tế / PCCC
    if (
      (normQ.includes("sos") || normQ.includes("cuu ho")) &&
      (normQ.includes("lich su") || normQ.includes("da gui") || normQ.includes("cua minh") || normQ.includes("xu ly"))
    ) {
      const sosList = studentData?.recentSosAlerts || [];
      if (sosList.length > 0) {
        const lines = sosList.map((s) => `- **${s.incidentType}** tại **${s.location}** → Trạng thái: **${s.status}**`);
        return {
          intent: "APP_FEATURE",
          reply: `🚨 **Tín hiệu SOS bạn đã gửi gần đây:**\n${lines.join("\n")}`,
          action: { type: "OPEN_SOS", target_id: null },
          suggested_questions: ["Hotline bảo vệ và y tế", "Gửi phản ánh mới"],
        };
      }
      return {
        intent: "APP_FEATURE",
        reply: studentData?.mssv
          ? "Hiện bạn **chưa gửi tín hiệu SOS nào** trên hệ thống. Khi gặp khẩn cấp, mở tab **SOS** để phát cảnh báo GPS hoặc gọi **0329106783**!"
          : "Vui lòng **đăng nhập tài khoản sinh viên** để xem lịch sử SOS của bạn. Khi khẩn cấp, vẫn có thể gọi trực tiếp **0329106783** nhé!",
        action: { type: "OPEN_SOS", target_id: null },
        suggested_questions: ["Hotline bảo vệ và y tế", "Mở cứu hộ SOS"],
      };
    }

    if (
      lq.includes("hotline") ||
      lq.includes("số điện thoại") ||
      lq.includes("sđt") ||
      lq.includes("sos") ||
      lq.includes("cứu hộ") ||
      lq.includes("bảo vệ") ||
      lq.includes("trạm y tế") ||
      lq.includes("cấp cứu") ||
      lq.includes("115") ||
      lq.includes("pccc") ||
      lq.includes("114") ||
      lq.includes("khẩn cấp")
    ) {
      return {
        intent: "APP_FEATURE",
        reply:
          "Danh bạ **Hotline Khẩn cấp SOS** của trường Đại học Tây Nguyên:\n" +
          "- **Bảo vệ & An ninh cơ sở**: **0329106783**\n" +
          "- **Trạm Y tế sinh viên**: **0978269097**\n" +
          "- **Cấp cứu 115**: **0326896303**\n" +
          "- **Cứu hỏa PCCC 114**: **0968372005**\n" +
          "Bạn có thể mở tab **SOS** để bấm nút phát báo động GPS trực tiếp tới bảo vệ!",
        action: { type: "OPEN_SOS", target_id: null },
        suggested_questions: ["Gọi bảo vệ trường", "Vị trí trạm y tế"],
      };
    }

    // 3. Hỏi về các tính năng tổng quan của ứng dụng
    if (
      lq.includes("tính năng") ||
      lq.includes("chức năng") ||
      lq.includes("app có gì") ||
      lq.includes("ứng dụng này") ||
      lq.includes("smart campus có gì") ||
      lq.includes("app làm được gì")
    ) {
      return {
        intent: "APP_FEATURE",
        reply:
          "Ứng dụng **Smart Campus Đại học Tây Nguyên** hỗ trợ các tiện ích toàn diện:\n" +
          "- **Lịch học**: Thời khóa biểu cá nhân theo ngày/tuần, tự thêm lịch riêng và dẫn đường tới phòng.\n" +
          "- **Điểm số**: Xem GPA hệ 4, hệ 10, xếp loại, công nợ học phí và bảng điểm chi tiết.\n" +
          "- **Bản đồ số 3D**: Định vị GPS, bản đồ vệ tinh và chỉ đường đi bộ tới từng giảng đường.\n" +
          "- **SOS Cứu hộ**: Báo động khẩn cấp 1-chạm gửi GPS và gọi 4 hotline bảo vệ, y tế.\n" +
          "- **Phản ánh**: Gửi góp ý kèm ảnh chụp thực tế và theo dõi tiến độ xử lý.\n" +
          "- **Android Widgets**: Đặt tiện ích Lịch học, Điểm GPA, SOS ngay ngoài màn hình chính.",
        action: { type: "NONE", target_id: null },
        suggested_questions: ["Xem lịch học của mình", "Mở bản đồ trường"],
      };
    }

    // 4. Hỏi về đổi mật khẩu / tài khoản
    if (lq.includes("đổi mật khẩu") || lq.includes("quên mật khẩu") || lq.includes("thay mật khẩu")) {
      return {
        intent: "APP_FEATURE",
        reply: "Để đổi mật khẩu, bạn vào tab **Hồ sơ** ở thanh điều hướng dưới cùng, sau đó chọn mục **Đổi mật khẩu tài khoản** (mật khẩu mới tối thiểu 6 ký tự).",
        action: { type: "OPEN_CHANGE_PASSWORD", target_id: null },
        suggested_questions: ["Xem hồ sơ sinh viên", "Cài đặt ứng dụng"],
      };
    }

    // 5. Hỏi về cài đặt, dark mode, giao diện tối, thông báo
    if (lq.includes("cài đặt") || lq.includes("dark mode") || lq.includes("chế độ tối") || lq.includes("giao diện tối") || lq.includes("bật thông báo")) {
      return {
        intent: "APP_FEATURE",
        reply: "Bạn có thể bật/tắt **Chế độ tối (Dark mode)**, âm thanh và thông báo đẩy tại tab **Hồ sơ** -> chọn mục **Cài đặt ứng dụng** nhé!",
        action: { type: "OPEN_SETTINGS", target_id: null },
        suggested_questions: ["Đổi mật khẩu", "Xem hồ sơ sinh viên"],
      };
    }

    // 6. Hỏi về Widget màn hình chính
    if (lq.includes("widget") || lq.includes("tiện ích màn hình")) {
      return {
        intent: "APP_FEATURE",
        reply:
          "Ứng dụng hỗ trợ 3 **Widget trên màn hình chính Android**:\n" +
          "- **ScheduleWidget**: Xem lịch học hôm nay ngoài màn hình chính.\n" +
          "- **GradesWidget**: Hiển thị điểm GPA và số tín chỉ tích lũy.\n" +
          "- **SosWidget**: Nút bấm báo động khẩn cấp 1-chạm.\n" +
          "*(Nhấn giữ màn hình chính điện thoại -> chọn Widgets -> Smart Campus để thêm)*.",
        action: { type: "NONE", target_id: null },
        suggested_questions: ["Xem lịch học hôm nay", "Xem điểm GPA"],
      };
    }

    // 7. Hỏi về Phản ánh / Góp ý / Khiếu nại của cá nhân hoặc hướng dẫn sử dụng
    if (normQ.includes("phan anh") || normQ.includes("gop y") || normQ.includes("khieu nai") || normQ.includes("bao hong")) {
      const feedbacks = studentData?.recentFeedbacks || [];
      if (
        feedbacks.length > 0 &&
        (normQ.includes("cua minh") || normQ.includes("cua toi") || normQ.includes("da gui") || normQ.includes("xu ly") || normQ.includes("trang thai") || normQ.includes("toi dau"))
      ) {
        const lines = feedbacks.slice(0, 4).map(
          (f) => `- **${f.title}** → **${f.status}**`
        );
        return {
          intent: "APP_FEATURE",
          reply: `📝 **Trạng thái các phản ánh bạn đã gửi:**\n${lines.join("\n")}`,
          action: { type: "OPEN_FEEDBACK", target_id: null },
          suggested_questions: ["Gửi phản ánh mới", "Thông báo sinh viên mới nhất"],
        };
      }
      if (feedbacks.length === 0 && (normQ.includes("cua minh") || normQ.includes("da gui") || normQ.includes("trang thai"))) {
        return {
          intent: "APP_FEATURE",
          reply: studentData?.mssv
            ? "Bạn **chưa gửi phản ánh nào** trên hệ thống. Bấm nút bên dưới để mở tab **Phản ánh** và gửi góp ý kèm ảnh nhé!"
            : "Vui lòng **đăng nhập** để xem danh sách phản ánh bạn đã gửi tại tab **Phản ánh**!",
          action: { type: "OPEN_FEEDBACK", target_id: null },
          suggested_questions: ["App có những tính năng gì?", "Hotline bảo vệ và y tế"],
        };
      }
      return {
        intent: "APP_FEATURE",
        reply: "Bạn có thể gửi ý kiến hoặc phản ánh cơ sở vật chất (kèm ảnh chụp) tại tab **Phản ánh**. Nhà trường sẽ tiếp nhận và cập nhật tiến độ xử lý trực tiếp trên ứng dụng.",
        action: { type: "OPEN_FEEDBACK", target_id: null },
        suggested_questions: ["Phản ánh của mình tới đâu rồi", "Hotline bảo vệ trường"],
      };
    }

    // 7.1. Hỏi thông tin Hồ sơ cá nhân (MSSV, Lớp, Khoa, Email, SĐT, Ảnh đại diện)
    if (
      normQ.includes("ho so") ||
      normQ.includes("thong tin ca nhan") ||
      normQ.includes("mssv") ||
      normQ.includes("ma sinh vien") ||
      normQ.includes("hoc lop nao") ||
      normQ.includes("lop cua") ||
      normQ.includes("khoa cua") ||
      normQ.includes("email cua") ||
      normQ.includes("sdt cua") ||
      normQ.includes("doi avatar") ||
      normQ.includes("anh dai dien") ||
      normQ.includes("dang xuat")
    ) {
      if (normQ.includes("avatar") || normQ.includes("anh dai dien") || normQ.includes("dang xuat")) {
        return {
          intent: "APP_FEATURE",
          reply: "Tại tab **Hồ sơ**, bạn có thể bấm vào ảnh đại diện để **đổi Avatar** (Camera/Thư viện/Avatar 3D), **Đổi mật khẩu**, bật **Dark mode** hoặc **Đăng xuất** ở cuối trang.",
          action: { type: "OPEN_PROFILE", target_id: null },
          suggested_questions: ["Thông tin hồ sơ của mình", "Cài đặt Dark mode"],
        };
      }
      if (studentData?.mssv) {
        return {
          intent: "APP_FEATURE",
          reply:
            `👤 **Hồ sơ sinh viên của bạn:**\n` +
            `- **Họ tên:** ${studentData.ho_ten || "Sinh viên"} (**${studentData.mssv}**)\n` +
            (studentData.lop || studentData.khoa ? `- **Lớp / Khoa:** ${studentData.lop || "—"} • ${studentData.khoa || "—"}\n` : "") +
            (studentData.email ? `- **Email:** ${studentData.email}\n` : "") +
            (studentData.so_dien_thoai ? `- **SĐT:** ${studentData.so_dien_thoai}` : ""),
          action: { type: "OPEN_PROFILE", target_id: null },
          suggested_questions: ["Đổi mật khẩu", "Điểm GPA của mình thế nào"],
        };
      }
      return {
        intent: "APP_FEATURE",
        reply: "Bạn đang dùng chế độ **Khách**. Vào tab **Hồ sơ** hoặc đăng nhập bằng tài khoản sinh viên TTN để xem đầy đủ MSSV, lớp, khoa, lịch học và bảng điểm nhé!",
        action: { type: "OPEN_PROFILE", target_id: null },
        suggested_questions: ["App có những tính năng gì?", "Tin tức mới nhất của trường"],
      };
    }

    // 7.2. Hỏi khung giờ tiết học ĐH Tây Nguyên
    if (
      normQ.includes("may gio") ||
      normQ.includes("khung gio") ||
      normQ.includes("gio vao hoc") ||
      /\btiet\s*\d{1,2}\b/.test(normQ)
    ) {
      return {
        intent: "PERSONAL_SCHEDULE",
        reply: PERIOD_SCHEDULE_INFO,
        action: { type: "OPEN_SCHEDULE", target_id: null },
        suggested_questions: ["Lịch học hôm nay của mình", "Lịch học tuần này"],
      };
    }

    // 7.3. Hỏi thông báo nội bộ từ Admin trong app
    if (normQ.includes("thong bao noi bo") || normQ.includes("thong bao app") || normQ.includes("thong bao admin")) {
      const notifs = appLiveContext?.appNotifications || [];
      if (notifs.length > 0) {
        const lines = notifs.slice(0, 3).map((n) => `- **${n.title}** (${n.date || "Mới"}) — ${n.sender || "Nhà trường"}`);
        return {
          intent: "NEWS_INFO",
          reply: `🔔 **Thông báo nội bộ mới nhất trên app:**\n${lines.join("\n")}`,
          action: { type: "OPEN_NEWS", target_id: null },
          suggested_questions: ["Tin tức mới nhất của trường", "Thông báo sinh viên mới nhất"],
        };
      }
    }

    // 8. Hỏi về Tin tức, Thông báo trường hoặc từ khóa khớp mạnh bài viết mới nhất
    const isPersonalAcademicQuery =
      normQ.includes("full a") ||
      normQ.includes("a full") ||
      normQ.includes("tin con lai") ||
      normQ.includes("tin chi") ||
      normQ.includes("duoc gioi") ||
      normQ.includes("len gioi") ||
      normQ.includes("xuat sac") ||
      normQ.includes("chi tiet diem") ||
      normQ.includes("diem hoc ky") ||
      normQ.includes("bang diem") ||
      normQ.includes("diem gpa") ||
      normQ.includes("muc tieu") ||
      normQ.includes("hoc phi") ||
      normQ.includes("lich hoc") ||
      normQ.includes("thoi khoa bieu");

    if (
      !isPersonalAcademicQuery &&
      (newsContext?.isNewsQuery || (!newsContext?.isOtherDomainQuestion && (newsContext?.bestKeywordScore || 0) >= 20)) &&
      newsContext?.featuredArticle
    ) {
      const featured = newsContext.featuredArticle;
      const serialized = serializeArticleForChat(featured);
      const isAnn = featured.type === "announcement";
      const header = isAnn ? "📢 **Thông báo mới nhất từ TTN:**" : "📰 **Tin tức mới nhất từ TTN:**";
      const summaryLine = featured.summary && featured.summary !== featured.title
        ? `\n${featured.summary.slice(0, 180)}${featured.summary.length > 180 ? "..." : ""}`
        : "";
      const attLine = serialized.attachments.length > 0
        ? `\n📎 Có **${serialized.attachments.length} tệp đính kèm** bên dưới.`
        : "";

      let extraList = "";
      if (newsContext.bestKeywordScore < 10 && Array.isArray(newsContext.topArticles) && newsContext.topArticles.length > 1) {
        const others = newsContext.topArticles
          .filter((a) => (a.guid || a.link) !== (featured.guid || featured.link))
          .slice(0, 2);
        if (others.length > 0) {
          extraList = "\n\n**Tin nổi bật khác:**\n" + others.map((o) => `- **${o.title}** (${o.date})`).join("\n");
        }
      }

      return {
        intent: "NEWS_INFO",
        reply: `${header}\n- **${featured.title}** (${featured.date})${summaryLine}${attLine}${extraList}`.trim(),
        article: serialized,
        action: { type: "OPEN_NEWS", target_id: featured.type || null },
        suggested_questions: isAnn
          ? ["Tin tức mới nhất của trường", "Lịch học hôm nay của mình"]
          : ["Thông báo sinh viên mới nhất", "Có học bổng nào mới?"],
      };
    }

    if (lq.includes("tin tức") || lq.includes("thông báo") || lq.includes("bài viết") || normQ.includes("tin tuc") || normQ.includes("thong bao")) {
      return {
        intent: "NEWS_INFO",
        reply: "Tin tức và thông báo mới nhất từ cổng trường ĐH Tây Nguyên được tổng hợp tại mục **Tin tức & Thông báo**. Hiện chưa có bài nào được đồng bộ vào bộ đệm, bạn có thể mở trang danh sách để tải trực tiếp nhé!",
        action: { type: "OPEN_NEWS", target_id: null },
        suggested_questions: ["Lịch học hôm nay của mình", "Điểm GPA của mình thế nào"],
      };
    }

    // 9. Hỏi lịch học cá nhân ngày mai
    if (lq.includes("mai") || lq.includes("ngày mai") || lq.includes("lịch mai")) {
      const tomorrowText = studentData?.tomorrowDayText || "Ngày mai";
      if (studentData && Array.isArray(studentData.tomorrowSchedule) && studentData.tomorrowSchedule.length > 0) {
        let reply = `Lịch học ${tomorrowText} của bạn (**${studentData.ho_ten || "Sinh viên"}**):\n`;
        studentData.tomorrowSchedule.forEach((s) => {
          reply += `- **${s.course || s.subject}**: Tiết **${s.time || "Theo ca"}** tại **${s.room || "Chưa xếp"}**${s.lecturer ? ` (GV: ${s.lecturer})` : ""}\n`;
        });
        const firstRoom = studentData.tomorrowSchedule[0]?.room || "";
        return {
          intent: "PERSONAL_SCHEDULE",
          reply: reply.trim(),
          action: {
            type: firstRoom ? "OPEN_MAP_3D" : "OPEN_SCHEDULE",
            target_id: firstRoom || null,
          },
          suggested_questions: ["Lịch học hôm nay", "Chỉ đường đến phòng học"],
        };
      }
      return {
        intent: "PERSONAL_SCHEDULE",
        reply: `${tomorrowText} bạn **không có tiết học nào**. Bạn có thể xem toàn bộ lịch tuần hoặc ôn tập tại **Thư viện** nhé!`,
        action: { type: "OPEN_SCHEDULE", target_id: null },
        suggested_questions: ["Lịch học hôm nay", "Lịch học tuần này"],
      };
    }

    // 10. Hỏi lịch học cá nhân hôm nay
    if (lq.includes("lịch học") || lq.includes("thời khóa biểu") || lq.includes("hôm nay có tiết") || lq.includes("tiết học") || lq.includes("hôm nay học gì")) {
      const todayText = studentData?.currentDayText || "Hôm nay";
      if (studentData && Array.isArray(studentData.todaySchedule) && studentData.todaySchedule.length > 0) {
        let reply = `Lịch học ${todayText} của bạn (**${studentData.ho_ten || studentData.name || "Sinh viên"}**):\n`;
        studentData.todaySchedule.forEach((s) => {
          reply += `- **${s.course || s.subject}**: Tiết **${s.time || "Theo ca"}** tại **${s.room || "Chưa xếp"}**${s.lecturer ? ` (GV: ${s.lecturer})` : ""}\n`;
        });
        const firstRoom = studentData.todaySchedule[0]?.room || "";
        return {
          intent: "PERSONAL_SCHEDULE",
          reply: reply.trim(),
          action: {
            type: firstRoom ? "OPEN_MAP_3D" : "OPEN_SCHEDULE",
            target_id: firstRoom || null,
          },
          suggested_questions: ["Chỉ đường đến phòng học", "Lịch học ngày mai"],
        };
      }
      return {
        intent: "PERSONAL_SCHEDULE",
        reply: `${todayText} bạn **không có tiết học nào**. Bạn có thể đến tự học tại **Trung tâm Thư viện** hoặc xem lịch các ngày khác nhé!`,
        action: { type: "OPEN_SCHEDULE", target_id: null },
        suggested_questions: ["Lịch học ngày mai", "Lịch học tuần này"],
      };
    }

    // 10.1. Hỏi lịch học theo thứ cụ thể (Thứ 2 .. Chủ nhật)
    const askedWeekday = parseWeekdayFromQuery(normQ);
    if (askedWeekday && !normQ.includes("hom nay") && !normQ.includes("ngay mai")) {
      const allSched = studentData?.allCourses || [];
      const dayClasses = allSched.filter((s) => {
        const t = stripVietnameseTones(s.thu || "").trim();
        return askedWeekday.keys.some((k) => (k.length === 1 ? t === k : t.includes(k)));
      });
      if (dayClasses.length > 0) {
        const lines = dayClasses.map(
          (s) => `- **${s.course || s.subject}**: Tiết **${s.time || "Theo ca"}** tại **${s.room || "Chưa xếp"}**${s.lecturer ? ` (GV: ${s.lecturer})` : ""}`
        );
        const firstRoom = dayClasses[0]?.room || "";
        return {
          intent: "PERSONAL_SCHEDULE",
          reply: `📅 **Lịch học ${askedWeekday.label} của bạn:**\n${lines.join("\n")}`,
          action: {
            type: firstRoom ? "OPEN_MAP_3D" : "OPEN_SCHEDULE",
            target_id: firstRoom || null,
          },
          suggested_questions: ["Lịch học tuần này", "Khung giờ các tiết học"],
        };
      }
      return {
        intent: "PERSONAL_SCHEDULE",
        reply: studentData?.mssv
          ? `${askedWeekday.label} bạn **không có tiết học nào** theo thời khóa biểu đã đồng bộ.`
          : "Vui lòng **đăng nhập** để xem lịch học từng thứ trong tuần tại tab **Lịch học** nhé!",
        action: { type: "OPEN_SCHEDULE", target_id: null },
        suggested_questions: ["Lịch học tuần này", "Lịch học hôm nay của mình"],
      };
    }

    // 10.1b. Hỏi lịch học tùy chỉnh / lịch thi / học bù / lịch online Google Meet
    if (normQ.includes("lich thi") || normQ.includes("hoc bu") || normQ.includes("lich tuy chinh") || normQ.includes("lich ca nhan") || normQ.includes("tu them")) {
      const customList = studentData?.customSchedules || [];
      if (customList.length > 0) {
        const lines = customList.slice(0, 4).map(
          (s) => `- **${s.course}** (${s.thu || s.ngay_hoc || ""} • Tiết **${s.time}** • Phòng **${s.room}**)`
        );
        return {
          intent: "PERSONAL_SCHEDULE",
          reply: `📝 **Lịch tùy chỉnh / học bù / thi của bạn:**\n${lines.join("\n")}`,
          action: { type: "OPEN_SCHEDULE", target_id: null },
          suggested_questions: ["Lịch học tuần này", "Mở lịch học"],
        };
      }
      return {
        intent: "PERSONAL_SCHEDULE",
        reply: "Bạn có thể tự **thêm lịch thi, lịch học bù hoặc lịch cá nhân** ngay tại tab **Lịch học** (nút **+** ở góc trên).",
        action: { type: "OPEN_SCHEDULE", target_id: null },
        suggested_questions: ["Lịch học hôm nay của mình", "Lịch học tuần này"],
      };
    }

    if (normQ.includes("hoc online") || normQ.includes("truc tuyen") || normQ.includes("link meet") || normQ.includes("google meet")) {
      const onlineList = studentData?.onlineCourses || [];
      if (onlineList.length > 0) {
        const lines = onlineList.map(
          (s) => `- **${s.course}** (${s.thu}, Tiết **${s.time}**): ${s.ghi_chu || s.room}`
        );
        return {
          intent: "PERSONAL_SCHEDULE",
          reply: `💻 **Các môn học Online / Google Meet của bạn:**\n${lines.join("\n")}`,
          action: { type: "OPEN_SCHEDULE", target_id: null },
          suggested_questions: ["Lịch học hôm nay của mình", "Lịch học tuần này"],
        };
      }
    }

    // 10.1c. Hỏi lịch học cả tuần / tuần này
    if (lq.includes("lịch tuần") || lq.includes("tuần này") || lq.includes("cả tuần")) {
      const weekly = studentData?.weeklySchedule;
      if (weekly && Object.keys(weekly).length > 0) {
        let reply = `📅 **Thời khóa biểu các ngày trong tuần của bạn:**\n`;
        for (const [day, list] of Object.entries(weekly)) {
          reply += `• **${day}**:\n  - ${list.join("\n  - ")}\n`;
        }
        return {
          intent: "PERSONAL_SCHEDULE",
          reply: reply.trim(),
          action: { type: "OPEN_SCHEDULE", target_id: null },
          suggested_questions: ["Lịch học hôm nay", "Lịch học ngày mai"],
        };
      }
      return {
        intent: "PERSONAL_SCHEDULE",
        reply: "Bạn có thể xem chi tiết thời khóa biểu toàn bộ các tuần tại tab **Lịch học** trên thanh điều hướng nhé!",
        action: { type: "OPEN_SCHEDULE", target_id: null },
        suggested_questions: ["Lịch học hôm nay", "Lịch học ngày mai"],
      };
    }

    // 10.15. Kiểm tra ĐIỂM CỦA MỘT MÔN CỤ THỂ hoặc TÌM MÔN TRONG TKB
    const asksCourseScore =
      normQ.includes("diem") ||
      normQ.includes("may phay") ||
      normQ.includes("qua mon") ||
      normQ.includes("ket qua mon") ||
      normQ.includes("dbp");

    if (asksCourseScore && Array.isArray(studentData?.courseGrades) && studentData.courseGrades.length > 0) {
      const gradeWords = extractQueryTokens(query).filter(
        (w) => !["diem", "mon", "hoc", "phan", "qua", "ket", "cua", "minh", "toi", "duoc", "may", "dbp", "thi", "thanh"].includes(w)
      );
      if (gradeWords.length > 0) {
        const matchedGrades = studentData.courseGrades
          .map((g) => {
            const nameNorm = stripVietnameseTones(g.course || "");
            const hits = gradeWords.filter((w) => nameNorm.includes(w)).length;
            return { g, hits, ratio: hits / gradeWords.length };
          })
          .filter((x) => x.hits >= 2 || (x.hits === 1 && x.ratio >= 0.5))
          .sort((a, b) => b.hits - a.hits);

        if (matchedGrades.length > 0) {
          const lines = matchedGrades.slice(0, 3).map(({ g }) => {
            const comp = [
              g.dbp !== null && g.dbp !== undefined ? `ĐBP ${g.dbp}` : null,
              g.thi1 !== null && g.thi1 !== undefined ? `Thi ${g.thi1}` : null,
            ]
              .filter(Boolean)
              .join(", ");
            const scoreStr =
              g.letter === "X"
                ? "Đang học (chưa có điểm)"
                : g.letter === "P"
                ? "Đạt (Môn điều kiện P)"
                : `**${g.score10 ?? "—"}** (**${g.letter}**)${comp ? ` [${comp}]` : ""}`;
            return `- **${g.course}** (${g.credits} TC): ${scoreStr}`;
          });
          return {
            intent: "PERSONAL_GRADE",
            reply: `📘 **Điểm học phần của bạn:**\n${lines.join("\n")}`,
            action: { type: "OPEN_GRADES", target_id: null },
            suggested_questions: ["Điểm GPA của mình thế nào", "Mục tiêu Giỏi A full đạt không?"],
          };
        }
      }
    }

    // Tìm cụ thể 1 môn học trong thời khóa biểu của sinh viên
    if (!asksCourseScore && Array.isArray(studentData?.allCourses) && studentData.allCourses.length > 0) {
      const courseMatches = studentData.allCourses
        .map((c) => {
          const nameNorm = stripVietnameseTones(c.course || c.subject || "");
          const words = extractQueryTokens(query).filter((w) => !["hoc", "mon", "tiet", "phong", "giang", "vien", "thu", "may", "lich", "o", "dau"].includes(w));
          const hits = words.filter((w) => nameNorm.includes(w)).length;
          return { c, hits, ratio: words.length > 0 ? hits / words.length : 0 };
        })
        .filter((x) => x.hits >= 2 || (x.hits === 1 && x.ratio >= 0.5))
        .sort((a, b) => b.hits - a.hits);

      if (courseMatches.length > 0) {
        const picked = courseMatches.slice(0, 3).map((m) => m.c);
        const lines = picked.map(
          (s) =>
            `- **${s.course || s.subject}**: **${s.thu || ""}** • Tiết **${s.time || "Theo ca"}** • Phòng **${s.room || "Chưa xếp"}**${s.lecturer ? ` (GV: ${s.lecturer})` : ""}`
        );
        const firstRoom = picked[0]?.room || "";
        return {
          intent: "PERSONAL_SCHEDULE",
          reply: `📚 **Thông tin học phần của bạn:**\n${lines.join("\n")}`,
          action: {
            type: firstRoom ? "OPEN_MAP_3D" : "OPEN_SCHEDULE",
            target_id: firstRoom || null,
          },
          suggested_questions: ["Lịch học hôm nay của mình", "Mở bản đồ 3D"],
        };
      }
    }

    // 10.16. Hỏi tình trạng Học phí / Môn đang học / Môn cao nhất - thấp nhất
    if (normQ.includes("hoc phi") && (isPersonal || normQ.includes("no") || normQ.includes("dong"))) {
      const unpaid = studentData?.unpaidCourses || [];
      const unpaidDetail =
        unpaid.length > 0
          ? `\nCác học phần chưa hoàn thành:\n${unpaid
              .slice(0, 5)
              .map((u) => `- **${u.course}**${u.semester ? ` (${u.semester})` : ""}: ${u.status}`)
              .join("\n")}`
          : "";
      return {
        intent: "PERSONAL_GRADE",
        reply: studentData?.mssv
          ? `💳 **Tình trạng học phí (${studentData.ho_ten || studentData.mssv}):** **${studentData.tuition || "Đã hoàn thành học phí"}**.${unpaidDetail}`
          : "Vui lòng **đăng nhập** và mở tab **Điểm** để kiểm tra tình trạng đóng học phí của bạn nhé!",
        action: { type: "OPEN_GRADES", target_id: null },
        suggested_questions: ["Xem chi tiết điểm học kỳ", "Mục tiêu Giỏi A full đạt không?"],
      };
    }

    // 10.17. Hỏi giả lập mục tiêu GPA / Full A các tín chỉ còn lại có được Giỏi / Xuất sắc không
    if (
      (normQ.includes("full a") ||
        normQ.includes("a full") ||
        normQ.includes("tin con lai") ||
        normQ.includes("tin chi con lai") ||
        normQ.includes("duoc gioi") ||
        normQ.includes("len gioi") ||
        normQ.includes("duoc xuat sac") ||
        normQ.includes("muc tieu gpa")) &&
      studentData?.gpaGoalAnalysis
    ) {
      const g = studentData.gpaGoalAnalysis;
      const cands = (studentData.improvementCandidates || []).slice(0, 4);
      const lines = [
        `🎯 **Phân tích mục tiêu GPA (${studentData.ho_ten || studentData.mssv}):**`,
        `- Hiện tại: **${Number(g.currentGpa4).toFixed(2)}/4.0** (**${g.accumulatedCredits} TC** tích lũy, **${g.inProgressCredits} TC** đang học).`,
        `- Nếu **Full A ${g.inProgressCredits} TC đang học kỳ này**: GPA tăng lên khoảng **${Number(g.fullAInProgressGpa4).toFixed(2)}/4.0**.`,
        `- Nếu **Full A toàn bộ ~${g.remainingProgramCredits} TC còn lại** (CTĐT ${g.programTotalCredits} TC): GPA tối đa đạt **${Number(g.fullARemainingProgramGpa4).toFixed(2)}/4.0** → ${
          g.canReachGoodWithNewOnly
            ? "**Đạt mức Giỏi (≥ 3.20)!**"
            : "**Chưa đủ mức Giỏi (3.20)** nếu chỉ học môn mới."
        }`,
      ];
      if (!g.canReachGoodWithNewOnly) {
        lines.push(
          `- 💡 **Cách để lên Giỏi (3.20):** Cần học cải thiện thêm khoảng **${g.minCreditsImproveFromD}–${g.minCreditsImproveFromC} TC** môn điểm thấp (F/D/C) lên **A**.`
        );
        if (cands.length > 0) {
          lines.push(
            `- 📌 **Ưu tiên cải thiện trước:** ${cands.map((c) => `**${c.course}** (${c.letter}, ${c.credits} TC)`).join("; ")}.`
          );
        }
      }
      return {
        intent: "PERSONAL_GRADE",
        reply: lines.join("\n"),
        action: { type: "OPEN_GRADES", target_id: null },
        suggested_questions: ["Xem chi tiết điểm học kỳ", "Môn điểm thấp nhất của mình"],
      };
    }

    // 10.18. Hỏi chi tiết điểm theo từng học kỳ
    if (
      (normQ.includes("chi tiet diem") || normQ.includes("diem hoc ky") || normQ.includes("bang diem chi tiet")) &&
      Array.isArray(studentData?.semesterBreakdown) &&
      studentData.semesterBreakdown.length > 0
    ) {
      const topSems = studentData.semesterBreakdown.slice(0, 3);
      const semLines = topSems.map((s) => {
        const courseSummary = s.courses
          .slice(0, 5)
          .map((c) => `${c.course} (**${c.letter}**${c.score10 !== null && c.score10 !== undefined ? ` - ${c.score10}` : ""})`)
          .join(", ");
        const extra = s.courses.length > 5 ? ` (+${s.courses.length - 5} môn)` : "";
        return `- **${s.semester}**${s.semesterGpa4 !== null ? ` (GPA kỳ: **${s.semesterGpa4}**)` : ""}: ${courseSummary}${extra}`;
      });
      return {
        intent: "PERSONAL_GRADE",
        reply:
          `📋 **Chi tiết điểm các học kỳ gần nhất (GPA tổng: ${studentData.gpaSummary?.gpa4 ?? "--"}/4.0 • ${studentData.gpaSummary?.totalCredits ?? 0} TC):**\n` +
          semLines.join("\n"),
        action: { type: "OPEN_GRADES", target_id: null },
        suggested_questions: ["Full A có được Giỏi không?", "Xem học phí chi tiết"],
      };
    }

    if (normQ.includes("dang hoc") || normQ.includes("chua co diem")) {
      const inProg = studentData?.inProgressCourses || [];
      if (inProg.length > 0) {
        const lines = inProg.slice(0, 6).map((c) => `- **${c.course}** (${c.credits} TC)`);
        return {
          intent: "PERSONAL_GRADE",
          reply: `📖 **Các học phần bạn đang học / chưa có điểm (${inProg.length} môn):**\n${lines.join("\n")}`,
          action: { type: "OPEN_GRADES", target_id: null },
          suggested_questions: ["Mục tiêu Giỏi A full đạt không?", "Lịch học tuần này"],
        };
      }
    }

    if ((normQ.includes("mon nao") || normQ.includes("diem cao nhat") || normQ.includes("diem thap nhat")) && studentData?.highestCourse) {
      return {
        intent: "PERSONAL_GRADE",
        reply:
          `🏆 Môn điểm cao nhất của bạn: **${studentData.highestCourse.course}** (**${studentData.highestCourse.score10}** - Điểm **${studentData.highestCourse.letter}**).\n` +
          (studentData.lowestCourse
            ? `📉 Môn thấp nhất hiện tại: **${studentData.lowestCourse.course}** (**${studentData.lowestCourse.score10}** - Điểm **${studentData.lowestCourse.letter}**).`
            : ""),
        action: { type: "OPEN_GRADES", target_id: null },
        suggested_questions: ["Mục tiêu Giỏi A full đạt không?", "Điểm GPA của mình thế nào"],
      };
    }

    // 10.2. Hỏi về phân tích học bổng và cải thiện điểm số cá nhân
    if (
      lq.includes("học bổng của mình") ||
      lq.includes("mình được học bổng không") ||
      lq.includes("cải thiện điểm") ||
      lq.includes("môn nợ") ||
      lq.includes("môn rớt") ||
      lq.includes("môn điểm f")
    ) {
      const gpa = studentData?.gpaSummary;
      const scholar = studentData?.scholarshipAnalysis;
      const fails = studentData?.failingCourses || [];

      if (gpa) {
        let reply = `🎓 **Phân tích kết quả & cơ hội học bổng (${studentData.ho_ten}):**\n`;
        reply += `- GPA hiện tại: **${gpa.gpa4}/4.0** (${gpa.gpa10}/10) | Xếp loại: **${gpa.rank}**\n`;
        if (scholar) {
          reply += `- Đánh giá: **${scholar.currentTier}**\n`;
          reply += `- Lời khuyên: ${scholar.advice}\n`;
        }
        if (fails.length > 0) {
          reply += `⚠️ Bạn đang có môn điểm F cần học lại: **${fails.map((f) => f.course).join(", ")}** (đạt học bổng bắt buộc không có môn điểm F).`;
        }
        return {
          intent: "PERSONAL_GRADE",
          reply: reply.trim(),
          action: { type: "OPEN_GRADES", target_id: null },
          suggested_questions: ["Xem bảng điểm cá nhân", "Quy chế học bổng"],
        };
      }
    }

    // 10. Hỏi điểm số cá nhân của bản thân
    if (
      (lq.includes("điểm") || lq.includes("gpa") || lq.includes("kết quả")) &&
      (lq.includes("của mình") || lq.includes("của tôi") || lq.includes("tôi được") || lq.includes("kết quả học tập") || lq.includes("phân tích"))
    ) {
      const gpa = studentData?.gpaSummary;
      if (gpa) {
        return {
          intent: "PERSONAL_GRADE",
          reply:
            `📊 **Kết quả học tập cá nhân (${studentData.ho_ten || "Sinh viên"}):**\n` +
            `- Điểm GPA: **${gpa.gpa4}/4.0** (${gpa.gpa10}/10)\n` +
            `- Xếp loại học lực: **${gpa.rank}**\n` +
            `- Tích lũy: **${gpa.totalCredits} tín chỉ**\n` +
            (gpa.passedCourses !== undefined ? `- Số môn đạt: **${gpa.passedCourses} môn**` : ""),
          action: { type: "OPEN_GRADES", target_id: null },
          suggested_questions: ["Cách cải thiện điểm", "Mức học bổng đạt được"],
        };
      }

      return {
        intent: "PERSONAL_GRADE",
        reply: "Để xem điểm GPA và bảng điểm chi tiết cá nhân, bạn vui lòng **đăng nhập tài khoản sinh viên** trên ứng dụng nhé!",
        action: { type: "OPEN_GRADES", target_id: null },
        suggested_questions: ["Cách đăng nhập", "Quy chế thang điểm 4"],
      };
    }

    // 11. Hỏi về Văn phòng Bộ môn / 7.4.25 / Nhà học số 9
    if (lq.includes("vp bộ môn") || lq.includes("văn phòng bộ môn") || lq.includes("7.4.25") || (lq.includes("bộ môn") && (lq.includes("cntt") || lq.includes("khtn")))) {
      return {
        intent: "CAMPUS_MAP",
        reply: "Vị trí **Văn phòng Bộ môn CNTT / KHTN & CN**:\n- Đặt tại **phòng 7.4.25** (Nhà học số 7, Tầng 4, Phòng 25). Đây là nơi sinh viên gặp giảng viên bộ môn để trao đổi đồ án, tiểu luận và chuyên môn.\n- Cơ sở giảng đường và 8 phòng máy thực hành của Khoa nằm ở **Nhà học số 9** bạn nhé!",
        action: { type: "OPEN_MAP_3D", target_id: "Nhà học số 7" },
        suggested_questions: ["Chỉ đường đến Nhà 7", "Chỉ đường đến Nhà 9"],
      };
    }

    if (lq.includes("khoa kh cn ở đâu") || lq.includes("khoa khtn ở đâu") || lq.includes("khoa cntt ở đâu") || lq.includes("nhà 9 ở đâu")) {
      return {
        intent: "CAMPUS_MAP",
        reply: "**Khoa Khoa học Tự nhiên và Công nghệ (CNTT)** đặt tại **Nhà học số 9**, gồm Văn phòng Khoa, khu giảng đường và 8 phòng máy tính thực hành (Tầng 2 & 3). Riêng Văn phòng Bộ môn đặt tại phòng **7.4.25 Nhà 7**.",
        action: { type: "OPEN_MAP_3D", target_id: "Nhà học số 9" },
        suggested_questions: ["Chỉ đường đến Nhà 9", "Văn phòng Bộ môn ở đâu"],
      };
    }

    // 11.1. Hỏi mục tiêu GPA / A full / Tốt nghiệp Giỏi (tính toán trực tiếp từ dữ liệu thật!)
    if (normQ.includes("muc tieu") || normQ.includes("a full") || normQ.includes("bang gioi") || normQ.includes("tot nghiep gioi") || normQ.includes("xuat sac")) {
      const gpa = studentData?.gpaSummary;
      const goalTargetGpa =
        normQ.includes("xuat sac") ? 3.6 : (studentData?.goalTarget?.targetGpa || (Number(gpa?.gpa4 || 0) >= 3.2 ? 3.6 : 3.2));
      const targetLabel = goalTargetGpa >= 3.6 ? "Xuất sắc" : goalTargetGpa >= 3.2 ? "Giỏi" : "Khá";

      if (gpa && Number(gpa.gradedCredits || 0) > 0) {
        const gradedC = Number(gpa.gradedCredits);
        const curGpa4 = Number(gpa.gpa4);
        const curPoints = curGpa4 * gradedC;
        const accC = Number(gpa.totalCredits || gradedC);
        const inProgC = Number(gpa.inProgressCredits || 0);
        const defaultTotal = Math.max(130, Math.ceil((accC + inProgC) / 5) * 5);
        const remainingNew =
          typeof studentData?.goalTarget?.remainingNewCredits === "number"
            ? studentData.goalTarget.remainingNewCredits
            : Math.max(inProgC, defaultTotal - accC);
        const maxAllA = (curPoints + remainingNew * 4.0) / Math.max(1, gradedC + remainingNew);
        const canReachAllA = maxAllA + 1e-9 >= goalTargetGpa;

        const statusMsg = curGpa4 >= goalTargetGpa
          ? `Bạn đã đạt mốc **${targetLabel} (${goalTargetGpa.toFixed(2)})** rồi (A full đạt tối đa **${maxAllA.toFixed(2)}**).`
          : canReachAllA
          ? `Nếu **A full ${remainingNew} TC mới**, GPA tối đa đạt **${maxAllA.toFixed(2)}** → **ĐẠT mục tiêu ${targetLabel} (${goalTargetGpa.toFixed(2)})**!`
          : `Với **${gradedC} TC đã tính GPA (${curGpa4.toFixed(2)})**, kể cả **A full ${remainingNew} TC mới** chỉ đạt tối đa **${maxAllA.toFixed(2)}** (chưa chạm **${goalTargetGpa.toFixed(2)}**) → cần học cải thiện thêm môn D/C/F!`;

        return {
          intent: "PERSONAL_GRADE",
          reply: `🎯 **Dự báo Mục tiêu ${targetLabel} (${goalTargetGpa.toFixed(2)}):**\n${statusMsg}\nMở tab **Điểm** và bấm thẻ **Mục tiêu** để chọn môn nâng lên A và nhập chính xác tổng tín chỉ khóa nhé!`,
          action: { type: "OPEN_GRADES", target_id: null },
          suggested_questions: ["Môn nào điểm thấp nhất?", "Điểm GPA của mình thế nào"],
        };
      }

      return {
        intent: "PERSONAL_GRADE",
        reply: `Hãy mở tab **Điểm** rồi bấm vào dòng **Mục tiêu ${targetLabel} (${goalTargetGpa.toFixed(2)})** ở thẻ tổng kết để mô phỏng **A full** và chọn môn học cải thiện nhé!`,
        action: { type: "OPEN_GRADES", target_id: null },
        suggested_questions: ["Điểm GPA của mình thế nào", "Quy chế thang điểm 4"],
      };
    }

    // 11.2. Tự động giải mã mã phòng học dạng X.Y.Z (VD: 9.2.1, 7.3.12)
    const roomCodeMatch = lq.match(/\b(\d{1,2})\.(\d{1,2})\.(\d{1,2})\b/);
    if (roomCodeMatch) {
      const [, building, floor, roomNum] = roomCodeMatch;
      const buildingTarget = `Nhà học số ${building}`;
      return {
        intent: "CAMPUS_MAP",
        reply: `Phòng **${roomCodeMatch[0]}** nằm tại **${buildingTarget}, Tầng ${floor}, Phòng ${roomNum}**. Bấm nút bên dưới để xem vị trí và dẫn đường 3D tới ${buildingTarget}!`,
        action: { type: "OPEN_MAP_3D", target_id: buildingTarget },
        suggested_questions: ["Mở bản đồ 3D", "Lịch học hôm nay của mình"],
      };
    }

    // 11.3. Tra cứu mọi địa điểm trên bản đồ từ bảng map_locations (Thư viện, KTX, Bệnh viện, Nhà 1..12, Căn tin...)
    if (
      Array.isArray(appLiveContext?.matchedLocations) &&
      appLiveContext.matchedLocations.length > 0 &&
      (normQ.includes("o dau") || normQ.includes("chi duong") || normQ.includes("tim duong") || normQ.includes("ban do") || normQ.includes("vi tri") || /\bnha\s*\d{1,2}\b/.test(normQ) || normQ.includes("ktx") || normQ.includes("thu vien") || normQ.includes("benh vien") || normQ.includes("can tin") || normQ.includes("hoi truong") || normQ.includes("san van dong") || normQ.includes("nha thi dau") || normQ.includes("hieu bo") || normQ.includes("dieu hanh"))
    ) {
      const loc = appLiveContext.matchedLocations[0];
      const details = [
        loc.building ? `Khu vực: **${loc.building}**` : null,
        loc.floor ? `Tầng: **${loc.floor}**` : null,
        loc.description || null,
      ]
        .filter(Boolean)
        .join(" • ");
      return {
        intent: "CAMPUS_MAP",
        reply: `📍 **${loc.name}**:\n${details || "Địa điểm nằm trong khuôn viên ĐH Tây Nguyên (567 Lê Duẩn)."} Bấm nút bên dưới để định vị GPS và chỉ đường đi bộ trên Bản đồ 3D!`,
        action: { type: "OPEN_MAP_3D", target_id: loc.name },
        suggested_questions: ["Mở bản đồ 3D", "Lịch học hôm nay của mình"],
      };
    }

    // 12. Hỏi quy chế học vụ: Điểm F, học lại, nợ môn
    if (lq.includes("điểm f") || lq.includes("học lại") || lq.includes("nợ môn") || lq.includes("trượt môn") || lq.includes("thi lại")) {
      return {
        intent: "GENERAL_INFO",
        reply: "Theo quy chế ĐH Tây Nguyên, điểm **F** (dưới 4.0 thang 10) là mức điểm **không đạt**:\n- Bạn bắt buộc phải **đăng ký học lại** học phần này ở các học kỳ tiếp theo.\n- Điểm học phần học lại mới sẽ thay thế điểm F để tính điểm trung bình tích lũy toàn khóa.",
        action: { type: "OPEN_GRADES", target_id: null },
        suggested_questions: ["Xem bảng điểm cá nhân", "Quy chế thang điểm 4"],
      };
    }

    // 13. Hỏi quy chế: Điểm P (GDTC, GDQP)
    if (lq.includes("điểm p") || lq.includes("môn tính điểm p") || lq.includes("gdtc") || lq.includes("gdqp")) {
      return {
        intent: "GENERAL_INFO",
        reply: "Điểm **P (Pass - Đạt)** tại ĐH Tây Nguyên áp dụng cho các học phần **Giáo dục thể chất (GDTC)** và **Giáo dục Quốc phòng - An ninh (GDQP-AN)**:\n- Được tính tích lũy tín chỉ tốt nghiệp nhưng **không tính vào điểm trung bình GPA**.",
        action: { type: "OPEN_GRADES", target_id: null },
        suggested_questions: ["Điểm F học lại thế nào", "Quy chế thang điểm 4"],
      };
    }

    // 14. Hỏi quy chế: Thang điểm 4 & Cách tính điểm GPA
    if (lq.includes("thang điểm 4") || lq.includes("thang điểm 10") || lq.includes("tính điểm gpa") || lq.includes("cách tính điểm")) {
      return {
        intent: "GENERAL_INFO",
        reply: "Quy đổi thang điểm tại ĐH Tây Nguyên (ĐBP 40%, Thi 60%):\n- **8.5 - 10.0**: Điểm A -> **4.0** (Xuất sắc/Giỏi)\n- **7.0 - 8.4**: Điểm B -> **3.0** (Khá)\n- **5.5 - 6.9**: Điểm C -> **2.0** (Trung bình)\n- **4.0 - 5.4**: Điểm D -> **1.0** (Trung bình yếu)\n- **Dưới 4.0**: Điểm F -> **0.0** (Không đạt, phải học lại).",
        action: { type: "OPEN_GRADES", target_id: null },
        suggested_questions: ["Xem điểm GPA của mình", "Điều kiện học bổng"],
      };
    }

    // 15. Hỏi quy chế: Học bổng khuyến khích
    if (lq.includes("học bổng") || lq.includes("tiêu chuẩn học bổng") || lq.includes("xét học bổng")) {
      return {
        intent: "GENERAL_INFO",
        reply: "Tiêu chuẩn xét cấp **Học bổng Khuyến khích học tập** tại ĐH Tây Nguyên:\n- Điều kiện: Đăng ký >= 14 tín chỉ trong kỳ, không có môn điểm F, Điểm rèn luyện >= 70 (Khá trở lên).\n- Mức học bổng: Xuất sắc (GPA >= 3.6 & ĐRL >= 90), Giỏi (GPA 3.2-3.59 & ĐRL >= 80), Khá (GPA 2.5-3.19 & ĐRL >= 70).",
        action: { type: "OPEN_GRADES", target_id: null },
        suggested_questions: ["Xem điểm GPA của mình", "Quy định cảnh báo học vụ"],
      };
    }

    // 16. Hỏi quy chế: Cảnh báo học vụ & Thôi học
    if (lq.includes("cảnh báo học vụ") || lq.includes("bị thôi học") || lq.includes("đuổi học")) {
      return {
        intent: "GENERAL_INFO",
        reply: "Quy định **Cảnh báo học vụ** tại ĐH Tây Nguyên:\n- Bị cảnh báo nếu GPA học kỳ < 1.00 (kỳ 1) hoặc < 1.20 (các kỳ sau); hoặc GPA tích lũy < 1.20 (năm 1), < 1.40 (năm 2), < 1.60 (năm 3).\n- Sinh viên bị cảnh báo học vụ **3 lần liên tiếp** sẽ bị buộc thôi học.",
        action: { type: "OPEN_GRADES", target_id: null },
        suggested_questions: ["Xem bảng điểm của mình", "Cách cải thiện điểm"],
      };
    }

    // 17. Tự sinh câu trả lời ngắn từ kết quả Vector Search nếu độ tương đồng cao
    if (Array.isArray(vectorMatches) && vectorMatches.length > 0 && vectorMatches[0].score >= 0.55) {
      const top = vectorMatches[0];
      const isAskingLocation = lq.includes("ở đâu") || lq.includes("chỉ đường") || lq.includes("vị trí") || lq.includes("tìm đường") || lq.includes("nhà") || lq.includes("phòng") || lq.includes("giảng đường") || lq.includes("bản đồ");

      // Nếu tài liệu là Map nhưng người dùng KHÔNG hỏi vị trí/địa điểm -> Bỏ qua, không gán CAMPUS_MAP
      if (top.category !== "map" || isAskingLocation) {
        const summaryLines = top.content
          .split("\n")
          .filter((line) => line.trim().length > 0)
          .slice(0, 4)
          .join("\n");

        return {
          intent: top.category === "map" ? "CAMPUS_MAP" : "GENERAL_INFO",
          reply: `**${top.title}:**\n${summaryLines}`,
          action: top.category === "map" ? { type: "OPEN_MAP_3D", target_id: top.title } : { type: "NONE", target_id: null },
          suggested_questions: ["Xem thêm chi tiết", "Hỏi câu khác"],
        };
      }
    }

    // 18. Mặc định ngắn gọn
    return {
      intent: "CHITCHAT",
      reply: "Mình là **TTN Smart Bot**. Bạn có thể hỏi mình về **lịch học, điểm GPA, chỉ đường 3D, báo cứu hộ SOS** hoặc **quy chế đào tạo** của Đại học Tây Nguyên nhé!",
      action: { type: "NONE", target_id: null },
      suggested_questions: ["Lịch học hôm nay của mình", "App có những tính năng gì?"],
    };
  }

  /**
   * Gắn card bài viết chuẩn (kèm link và file đính kèm) vào kết quả từ Gemini/Fallback
   */

function resolveArticleForReply(parsed, newsContext) {
    if (!newsContext || !Array.isArray(newsContext.allArticles) || newsContext.allArticles.length === 0) {
      return null;
    }

    // Chặn tuyệt đối việc gắn thẻ Tin tức lạc đề vào các câu trả lời cá nhân / bản đồ / tính năng app
    const nonNewsIntents = new Set([
      "PERSONAL_GRADE",
      "PERSONAL_SCHEDULE",
      "CAMPUS_MAP",
      "APP_FEATURE",
      "CHITCHAT",
    ]);
    if (
      parsed?.intent &&
      nonNewsIntents.has(parsed.intent) &&
      parsed?.action?.type !== "OPEN_NEWS"
    ) {
      return null;
    }

    if (parsed?.article_guid && typeof parsed.article_guid === "string") {
      const target = parsed.article_guid.trim().toLowerCase();
      const exact = newsContext.allArticles.find(
        (a) =>
          (a.guid && a.guid.toLowerCase() === target) ||
          (a.link && a.link.toLowerCase() === target) ||
          (a.id && String(a.id).toLowerCase() === target)
      );
      if (exact) return serializeArticleForChat(exact);
    }

    const shouldAttach =
      parsed?.intent === "NEWS_INFO" ||
      parsed?.action?.type === "OPEN_NEWS" ||
      newsContext.isNewsQuery ||
      (!newsContext.isOtherDomainQuestion && (newsContext.bestKeywordScore || 0) >= 20);

    if (!shouldAttach) return null;

    if (parsed?.reply) {
      const replyNorm = stripVietnameseTones(parsed.reply);
      const mentioned = newsContext.allArticles.find((a) => {
        const titleNorm = stripVietnameseTones(a.title || "");
        return titleNorm.length > 15 && replyNorm.includes(titleNorm.slice(0, 28));
      });
      if (mentioned) return serializeArticleForChat(mentioned);
    }

    return serializeArticleForChat(newsContext.featuredArticle);
  }

module.exports = {
  generateFallbackJSON,
  resolveArticleForReply,
};
