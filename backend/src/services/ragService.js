const axios = require("axios");
const db = require("../config/db");
const vectorDbService = require("./vectorDbService");
const newsService = require("./newsService");
const { stripVietnameseTones, extractQueryTokens } = require("./ragTextUtils");
const { getStudentSummaryFromMySQL } = require("./ragStudentContextService");
const { generateFallbackJSON, resolveArticleForReply } = require("./ragResponseService");
const { PERIOD_SCHEDULE_INFO } = require("./ragConstants");

const DEFAULT_SUGGESTED_QUESTIONS = [
  { id: "q1", text: "Tin tức mới nhất của trường", icon: "file-text" },
  { id: "q2", text: "Thông báo sinh viên mới nhất", icon: "bell" },
  { id: "q3", text: "Lịch học hôm nay của mình", icon: "calendar" },
  { id: "q4", text: "Điểm GPA của mình thế nào", icon: "bar-chart-2" },
  { id: "q5", text: "Chỉ đường đến Nhà học số 9 (Khoa CNTT)", icon: "map-pin" },
  { id: "q6", text: "Quy chế xét học bổng khuyến khích?", icon: "award" },
];

const MAP_STOP_WORDS = new Set([
  "o", "dau", "tim", "chi", "duong", "den", "toi", "di", "ban", "do", "vi", "tri",
  "la", "gi", "co", "khong", "app", "truong", "dai", "hoc", "tay", "nguyen", "khu",
  "vuc", "cho", "minh", "nha", "phong", "tang",
]);

let cachedMapLocations = [];
let mapLocationsFetchedAt = 0;
const MAP_CACHE_TTL_MS = 5 * 60 * 1000;

async function getAppLiveContext(userMessage) {
  const now = Date.now();
  let mapLocations = cachedMapLocations;
  let appNotifications = [];

  try {
    const queries = [
      db.query(
        "SELECT id, title, content, type, sender, date, created_at FROM notifications ORDER BY id DESC LIMIT 5"
      ).catch(() => [[]]),
    ];

    if (!mapLocations.length || now - mapLocationsFetchedAt > MAP_CACHE_TTL_MS) {
      queries.push(
        db.query(
          "SELECT id, name, category, building, floor, description FROM map_locations WHERE name IS NOT NULL AND name != '' ORDER BY id ASC"
        ).catch(() => [[]])
      );
    }

    const results = await Promise.all(queries);
    appNotifications = Array.isArray(results[0]?.[0]) ? results[0][0] : [];
    if (results[1] && Array.isArray(results[1][0]) && results[1][0].length > 0) {
      cachedMapLocations = results[1][0];
      mapLocationsFetchedAt = now;
      mapLocations = cachedMapLocations;
    }
  } catch (err) {
    console.warn("[App Live Context Error]:", err.message);
  }

  // Khớp địa điểm trên bản đồ khuôn viên trường
  const matchedLocations = [];
  const normQ = stripVietnameseTones(userMessage || "");
  const mapTokens = normQ
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !MAP_STOP_WORDS.has(w));

  if (mapLocations.length > 0 && (mapTokens.length > 0 || /\bnha\s*\d{1,2}\b/.test(normQ))) {
    const buildingMatch = normQ.match(/\bnha(?:\s+hoc)?(?:\s+so)?\s*(\d{1,2})\b/);
    const scored = mapLocations.map((loc) => {
      const nameNorm = stripVietnameseTones(loc.name || "");
      const descNorm = stripVietnameseTones(`${loc.building || ""} ${loc.category || ""} ${loc.description || ""}`);
      let score = 0;

      if (buildingMatch && nameNorm.includes(`nha`) && nameNorm.includes(buildingMatch[1])) {
        score += 18;
      }
      if (normQ.length >= 4 && nameNorm.includes(normQ.replace(/(o dau|chi duong|tim duong|vi tri)/g, "").trim())) {
        score += 15;
      }
      for (const tok of mapTokens) {
        if (nameNorm.includes(tok)) score += 10;
        else if (descNorm.includes(tok)) score += 3;
      }
      return { loc, score };
    });

    scored
      .filter((s) => s.score >= 10)
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .forEach((s) => matchedLocations.push(s.loc));
  }

  return {
    appNotifications,
    mapLocations,
    matchedLocations,
  };
}

function scoreArticleMatch(article, normQuery, tokens, { wantsNews, wantsAnnouncement, wantsAttachment }) {
  const titleNorm = stripVietnameseTones(article.title || "");
  const bodyNorm = stripVietnameseTones(`${article.summary || ""} ${article.content || ""}`);
  let score = 0;

  if (tokens.length > 0) {
    let matchedInTitle = 0;
    let matchedInBody = 0;
    for (const tok of tokens) {
      if (titleNorm.includes(tok)) {
        score += 12;
        matchedInTitle++;
      } else if (bodyNorm.includes(tok)) {
        score += 4;
        matchedInBody++;
      }
    }
    if (matchedInTitle >= 2 || (matchedInTitle >= 1 && matchedInBody >= 1)) {
      score += 8;
    }
  }

  if (wantsNews && !wantsAnnouncement && article.type === "news") score += 6;
  if (wantsAnnouncement && !wantsNews && article.type === "announcement") score += 6;
  if (wantsAttachment && Array.isArray(article.attachments) && article.attachments.length > 0) {
    score += 4;
  }

  return score;
}

async function getCampusNewsContext(userMessage, history = []) {
  try {
    const [rawAnn, rawNews] = await Promise.all([
      newsService.getAnnouncementsWithFallback(false),
      newsService.getNewsWithFallback(false),
    ]);

    const announcements = newsService
      .sortByNewestDate(Array.isArray(rawAnn) ? rawAnn : [])
      .filter((i) => i && !i.isFallback);
    const news = newsService
      .sortByNewestDate(Array.isArray(rawNews) ? rawNews : [])
      .filter((i) => i && !i.isFallback);
    const allArticles = newsService.sortByNewestDate([...news, ...announcements]);

    if (allArticles.length === 0) {
      return {
        allArticles: [],
        featuredArticle: null,
        topArticles: [],
        newsPromptContext: "",
        isNewsQuery: false,
        bestKeywordScore: 0,
      };
    }

    const norm = stripVietnameseTones(userMessage || "");
    const isPolicyQuestion =
      (norm.includes("quy che") || norm.includes("tieu chuan") || norm.includes("dieu kien") || norm.includes("canh bao") || norm.includes("thang diem")) &&
      !norm.includes("moi") &&
      !norm.includes("thong bao");

    const isOtherDomainQuestion =
      /\b\d{1,2}\.\d{1,2}\.\d{1,2}\b/.test(norm) ||
      norm.includes("chi duong") ||
      norm.includes("ban do") ||
      norm.includes("o dau") ||
      norm.includes("lich hoc") ||
      norm.includes("lich thi") ||
      norm.includes("hoc bu") ||
      norm.includes("thoi khoa bieu") ||
      norm.includes("diem gpa") ||
      norm.includes("diem mon") ||
      norm.includes("chi tiet diem") ||
      norm.includes("diem hoc ky") ||
      norm.includes("bang diem") ||
      norm.includes("muc tieu") ||
      norm.includes("a full") ||
      norm.includes("full a") ||
      norm.includes("tin con lai") ||
      norm.includes("tin chi") ||
      norm.includes("duoc gioi") ||
      norm.includes("len gioi") ||
      norm.includes("xuat sac") ||
      norm.includes("cai thien") ||
      norm.includes("xep loai") ||
      norm.includes("phan anh") ||
      norm.includes("gop y") ||
      norm.includes("ho so") ||
      norm.includes("mssv") ||
      norm.includes("may gio") ||
      norm.includes("duoc hoc bong") ||
      norm.includes("hoc bong cua") ||
      /\btiet\s*\d{1,2}\b/.test(norm) ||
      /\b(thu\s*[2-7]|chu\s*nhat)\b/.test(norm) ||
      (norm.includes("hoc phi") && (norm.includes("no") || norm.includes("cua minh") || norm.includes("cua toi") || norm.includes("dong") || norm.includes("chi tiet"))) ||
      norm.includes("sos");

    const wantsNews =
      norm.includes("tin tuc") ||
      norm.includes("tin moi") ||
      norm.includes("tin hoat dong") ||
      norm.includes("su kien") ||
      norm.includes("hoi nghi") ||
      norm.includes("hoi thao") ||
      norm.includes("tin ve");

    const wantsAnnouncement =
      norm.includes("thong bao") ||
      norm.includes("lich thi") ||
      norm.includes("kthp") ||
      norm.includes("tro cap") ||
      norm.includes("mien giam") ||
      norm.includes("no hoc phi") ||
      norm.includes("van ban") ||
      (!isPolicyQuestion && norm.includes("hoc bong") && (norm.includes("moi") || norm.includes("xet") || norm.includes("nao") || norm.includes("da huong") || norm.includes("kumho")));

    const wantsAttachment =
      norm.includes("file") || norm.includes("dinh kem") || norm.includes("pdf") || norm.includes("link") || norm.includes("duong dan");

    const isFollowUpNews =
      (wantsAttachment || norm.includes("xem bai") || norm.includes("chi tiet bai") || norm.includes("bai do") || norm.includes("tin do")) &&
      Array.isArray(history) &&
      history.some((h) => {
        const hNorm = stripVietnameseTones(h?.content || "");
        return hNorm.includes("tin ") || hNorm.includes("thong bao") || hNorm.includes("ttn.edu.vn");
      });

    const isNewsQuery = !isPolicyQuestion && !isOtherDomainQuestion && (wantsNews || wantsAnnouncement || isFollowUpNews);

    // Nếu câu hỏi nối tiếp ("cho xin link / file đính kèm"), ưu tiên ghép với bài vừa nhắc trong history
    let effectiveQuery = userMessage || "";
    if (isFollowUpNews && Array.isArray(history)) {
      const lastBotMsg = [...history].reverse().find((h) => h && h.role === "assistant");
      if (lastBotMsg?.content) {
        effectiveQuery = `${userMessage} ${lastBotMsg.content}`;
      }
    }

    const tokens = extractQueryTokens(effectiveQuery);
    const scored = allArticles.map((article, idx) => {
      const kwScore = scoreArticleMatch(article, norm, tokens, {
        wantsNews,
        wantsAnnouncement,
        wantsAttachment,
      });
      // Bảo toàn thứ tự mới nhất khi điểm khớp bằng nhau
      const recencyTie = Math.max(0, (allArticles.length - idx) * 0.01);
      return { article, kwScore, totalScore: kwScore + recencyTie };
    });

    scored.sort((a, b) => b.totalScore - a.totalScore);

    let featured = scored[0]?.article || null;
    if (wantsNews && !wantsAnnouncement && scored[0]?.kwScore < 10 && news.length > 0) {
      featured = news[0];
    } else if (wantsAnnouncement && !wantsNews && scored[0]?.kwScore < 10 && announcements.length > 0) {
      featured = announcements[0];
    }

    const bestKeywordScore = scored[0]?.kwScore || 0;

    // Tạo danh sách bài top 3 phù hợp nhất + top 5 tin/thông báo mới nhất cho prompt Gemini
    const topArticles = scored.slice(0, 3).map((s) => s.article);
    const promptPool = newsService.deduplicateArticles([
      ...topArticles,
      ...announcements.slice(0, 4),
      ...news.slice(0, 4),
    ]).slice(0, 8);

    const newsPromptContext = promptPool
      .map((item) => {
        const attText =
          Array.isArray(item.attachments) && item.attachments.length > 0
            ? ` | Đính kèm (${item.attachments.length}): ${item.attachments.map((a) => a.title).join(", ")}`
            : "";
        const sumShort = (item.summary || "").replace(/\s+/g, " ").slice(0, 140);
        return `- [guid: ${item.guid || item.link}] [${item.type === "announcement" ? "Thông báo" : "Tin tức"}] (${item.date}) ${item.title} | Tóm tắt: ${sumShort}${attText}`;
      })
      .join("\n");

    return {
      announcements,
      news,
      allArticles,
      featuredArticle: featured,
      topArticles,
      newsPromptContext,
      isNewsQuery,
      isOtherDomainQuestion,
      wantsNews,
      wantsAnnouncement,
      wantsAttachment,
      bestKeywordScore,
    };
  } catch (err) {
    console.warn("[News Context Error]:", err.message);
    return {
      allArticles: [],
      featuredArticle: null,
      topArticles: [],
      newsPromptContext: "",
      isNewsQuery: false,
      bestKeywordScore: 0,
    };
  }
}

function buildUnifiedPrompt(studentData, ragContext, currentTime, newsPromptContext = "", appContextPrompt = "") {
  return `
# VAI TRÒ & PHONG CÁCH
Bạn là "TTN Smart Bot" — Trợ lý AI trên ứng dụng Smart Campus Trường Đại học Tây Nguyên (TTN).
Phong cách: Thân thiện, thông minh, tinh gọn, xưng "mình" và gọi "bạn".

# NGUYÊN TẮC CỐT LÕI (BẮT BUỘC TUÂN THỦ 100%):
1. **TRẢ LỜI ĐÚNG TRỌNG TÂM - CẤM LỆCH ĐỀ**:
   - Người dùng hỏi gì -> CHỈ TRẢ LỜI ĐÚNG NỘI DUNG ĐÓ! Tuyệt đối không lôi các chủ đề khác vào.
   - [Dữ liệu tri thức RAG]: CHỈ sử dụng khi người dùng HỎI ĐÚNG VỀ nội dung đó (VD: hỏi quy chế tính điểm, điều kiện học bổng, cảnh báo học vụ, thông tin phòng ban).
   - [Tin tức & Thông báo mới nhất]: Khi người dùng hỏi tin tức, thông báo, lịch thi, học bổng mới, sự kiện gần đây -> BẮT BUỘC dùng dữ liệu thực bên dưới để tóm tắt chính xác, chọn 1 bài sát nhất gắn vào \`article_guid\`, để người dùng bấm xem tin / mở link / tải file đính kèm ngay. KHÔNG BAO GIỜ bịa tiêu đề, ngày hay link không có trong danh sách!
   - NẾU người dùng hỏi về:
     + **Tính năng app / Cách dùng app** (xem lịch, xem điểm, đổi mật khẩu, bản đồ, SOS, phản ánh, widgets...): Hướng dẫn ngay các bước thực hiện trên ứng dụng (vào Tab nào, bấm nút nào). KHÔNG chép quy chế học bổng, điểm số ra!
     + **Chào hỏi / Xã giao** ("chào bạn", "hello", "bạn là ai", "bạn giúp được gì"): Chào lại ngắn gọn 1-2 câu, giới thiệu ngắn gọn các việc bạn có thể hỗ trợ (tra cứu lịch học, xem điểm GPA, cập nhật tin tức - thông báo, chỉ đường 3D, cứu hộ SOS, giải đáp quy chế TTN). KHÔNG chép tài liệu quy chế nếu người dùng chưa hỏi!
2. **NGẮN GỌN NHƯNG ĐẦY ĐỦ DỮ LIỆU THỰC TẾ**:
   - Với câu hỏi đơn giản: trả lời súc tích 2–4 câu.
   - Với câu hỏi **chi tiết / phân tích** (xem chi tiết điểm học kỳ, giả lập Full A / mục tiêu Giỏi–Xuất sắc, nên cải thiện môn nào, học phí chi tiết, lịch học cả tuần): **BẮT BUỘC** liệt kê cụ thể theo gạch đầu dòng bằng số liệu thực từ \`studentData\` (\`semesterBreakdown\`, \`gpaGoalAnalysis\`, \`improvementCandidates\`, \`unpaidCourses\`), KHÔNG trả lời chung chung kiểu "bạn có X tín chỉ, GPA Y".
   - CẤM văn mẫu sáo rỗng, CẤM câu kết lan man ("Hy vọng thông tin này giúp ích cho bạn...").
   - In đậm (**text**) từ khóa chính: tên Tab, tiêu đề tin, số phòng, tên môn, điểm số, thời gian, hotline.

# TOÀN BỘ CẤU TRÚC & TÍNH NĂNG ỨNG DỤNG SMART CAMPUS (BẠN PHẢI NẮM RÕ TỪNG CHI TIẾT):

1. **Phân quyền & Tài khoản**:
   - **Chế độ Khách (Guest)**: Dành cho người chưa có tài khoản hoặc chưa đăng nhập. Xem được Trang chủ (tin tức), Bản đồ số 3D, đọc thông báo trường và dùng nút SOS khẩn cấp.
   - **Đăng nhập sinh viên**: Đăng nhập bằng MSSV/Email và mật khẩu để mở khóa toàn bộ Lịch học cá nhân, Bảng điểm chi tiết và tính năng Gửi phản ánh.
   - **Đăng ký tài khoản**: Nhập Họ tên, MSSV, mật khẩu -> Nhận mã xác thực OTP 6 số gửi qua email sinh viên.
   - **Quên mật khẩu**: Nhập email sinh viên -> Nhận OTP 6 số để đặt lại mật khẩu mới an toàn.

2. **Trang chủ (Home - /(main)/home)**:
   - Tin tức & Thông báo mới nhất cập nhật tự động từ cổng thông tin Đại học Tây Nguyên (ttn.edu.vn), có hỗ trợ đọc chi tiết và tải file đính kèm.
   - Thẻ điểm GPA nhanh: Xem ngay điểm GPA hệ 4, hệ 10 và xếp loại học lực.
   - Thẻ Lịch học hôm nay: Hiển thị môn học kế tiếp, tiết học và phòng học.
   - Thanh lối tắt tiện ích nhanh (Quick Actions): Mở Bản đồ, Lịch học, Điểm, Phản ánh, SOS.
   - Trợ lý AI nổi (Floating ChatBot) luôn hiển thị ở góc màn hình để mở chat nhanh.

3. **Thời khóa biểu / Lịch học (Schedule - /(main)/schedule) -> Action: "OPEN_SCHEDULE"**:
   - Xem thời khóa biểu theo Ngày hoặc theo Tuần (chuyển tuần linh hoạt bằng nút mũi tên).
   - Thông tin từng môn: Tên học phần, số tín chỉ, tiết bắt đầu - kết thúc, phòng học, giảng viên phụ trách.
   - Lịch học tùy chỉnh (Custom Schedule): Sinh viên có thể tự thêm/sửa/xóa lịch học phụ, lịch thi, lịch cá nhân.
   - Nút "Tìm đường": Mở modal hướng dẫn vị trí phòng và liên kết thẳng sang Bản đồ số để dẫn đường.

4. **Điểm số & Học phí (Grades - /(main)/grades) -> Action: "OPEN_GRADES"**:
   - Bảng điểm tổng quan: Điểm trung bình tích lũy hệ 4 (GPA 4.0), hệ 10 (GPA 10.0), tổng tín chỉ tích lũy, xếp loại học lực (Xuất sắc >= 3.6, Giỏi 3.2-3.59, Khá 2.5-3.19, Trung bình 2.0-2.49, Yếu < 2.0).
   - Tình trạng học phí: Báo rõ Đã hoàn thành hoặc Còn nợ học phí.
   - Bảng điểm chi tiết từng học kỳ: Điểm bộ phận/quá trình (ĐBP 40%), điểm thi lần 1, thi lần 2 (60%), điểm tổng kết môn, điểm chữ (A, B, C, D, F). Bấm từng môn để xem popup chi tiết.

5. **Bản đồ số 2D/3D & Dẫn đường (Map - /(main)/map) -> Action: "OPEN_MAP_3D"**:
   - Bản đồ khuôn viên trường Đại học Tây Nguyên (567 Lê Duẩn, TP. Buôn Ma Thuột).
   - Chuyển đổi linh hoạt giữa Bản đồ đường phố và Bản đồ vệ tinh (Google Satellite).
   - Định vị vị trí GPS thời gian thực của sinh viên trong trường.
   - Tìm kiếm mọi địa điểm: Nhà học số 1 đến 12, Nhà 7, Nhà 9 (Khoa CNTT / KHTN&CN), Tòa Nhà Điều Hành (7 tầng), Thư viện trung tâm, KTX 1, 2, 3, 4, KTX Lào - Campuchia, Căn tin, Trạm y tế, Sân bóng, Nhà thi đấu...
   - Tự động phân tích mã phòng: gõ "9.2.1" tự định vị Nhà 9, Tầng 2, Phòng 1; gõ "7.4.25" tự định vị Văn phòng Bộ môn Nhà 7 Tầng 4.
   - Chọn cổng xuất phát (Cổng chính Lê Duẩn, Cổng phụ Y Ngông).
   - Dẫn đường đi bộ thông minh (Turn-by-turn routing): Vẽ lộ trình đường đi ngắn nhất từ vị trí GPS đến tận cửa phòng học.

6. **Cứu hộ khẩn cấp SOS (SOS - /(main)/sos) -> Action: "OPEN_SOS"**:
   - Nút bấm báo động đỏ 1-chạm: Tự động kích hoạt GPS, gửi tọa độ vị trí thời gian thực và tín hiệu báo động đến Đội bảo vệ & Trực ban an ninh trường.
   - 4 Hotline khẩn cấp gọi trực tiếp 1-chạm:
     + **Bảo vệ & An ninh cơ sở**: **0329106783**
     + **Trạm Y tế sinh viên**: **0978269097**
     + **Cấp cứu 115**: **0326896303**
     + **Cứu hỏa PCCC 114**: **0968372005**
   - 5 loại sự cố hỗ trợ: Cần hỗ trợ y tế, Sự cố an ninh / va chạm, Chập điện / Hỏa hoạn, Kẹt thang máy, Khác.

7. **Ý kiến & Phản ánh (Feedback - /(main)/feedback) -> Action: "OPEN_FEEDBACK"**:
   - Gửi ý kiến, kiến nghị, góp ý hoặc khiếu nại tới nhà trường.
   - Các danh mục: Cơ sở vật chất, Chất lượng giảng dạy, Căng tin & Dịch vụ, An ninh & Gửi xe, Thủ tục sinh viên, Khác.
   - Đánh giá sao (1-5 sao), nhập tiêu đề, nội dung và đính kèm ảnh chụp thực tế.
   - Theo dõi trạng thái giải quyết trực tiếp qua Socket: Đã tiếp nhận -> Đang xử lý -> Đã giải quyết.

8. **Hồ sơ sinh viên & Cài đặt (Profile - /(main)/profile) -> Action: "OPEN_PROFILE"**:
   - Xem thông tin sinh viên: MSSV, Họ tên, Email, Số điện thoại, Lớp, Khoa, Ngành học.
   - Đổi ảnh đại diện (chụp từ camera, chọn ảnh từ thư viện, hoặc chọn Avatar 3D mẫu).
   - Đổi mật khẩu tài khoản (Action: "OPEN_CHANGE_PASSWORD").
   - Cài đặt ứng dụng: Bật/tắt Giao diện tối (Dark mode), bật/tắt thông báo đẩy, âm thanh, rung (Action: "OPEN_SETTINGS").
   - Đăng xuất tài khoản an toàn (xóa sạch cache và token).

9. **Tiện ích màn hình chính điện thoại Android (Home Screen Widgets)**:
   - ScheduleWidget: Hiển thị lịch học hôm nay ngay ngoài màn hình chính Android.
   - GradesWidget: Hiển thị điểm GPA hệ 4, hệ 10 và tín chỉ tích lũy ngoài màn hình chính.
   - SosWidget: Nút bấm SOS 1-chạm ngoài màn hình chính để phát báo động cứu hộ tức thì.

10. **Trợ lý ảo TTN Smart Bot (Chat - /(main)/chat)**:
    - Hỗ trợ giải đáp, tra cứu và điều hướng qua nút Action 1-chạm.

# LƯU Ý ĐẶC THÙ KHUÔN VIÊN & PHÒNG HỌC ĐH TÂY NGUYÊN (QUAN TRỌNG):
- **Cấu trúc mã phòng dạng X.Y.Z**: 
  + Ký tự đầu (X): Số Nhà học / Giảng đường (Nhà 1 đến Nhà 9).
  + Ký tự giữa (Y): Số Tầng (Tầng 1, 2, 3, 4...).
  + Ký tự cuối (Z): Số thứ tự phòng học.
  + Ví dụ: **Phòng 9.2.1** -> Nhà học số 9, Tầng 2, Phòng 1.
  + Ví dụ: **Phòng 7.4.25** -> Nhà học số 7, Tầng 4, Phòng 25.
- **Nhà học số 9**: Trụ sở Khoa Khoa học Tự nhiên và Công nghệ (Khoa KHTN & CN / CNTT), gồm Văn phòng Khoa, khu giảng đường và 8 phòng máy tính thực hành hiện đại (Tầng 2 & 3). Action: {"type": "OPEN_MAP_3D", "target_id": "Nhà học số 9"}.
- **Phòng 7.4.25**: VĂN PHÒNG BỘ MÔN CNTT (Nhà học số 7, Tầng 4, Phòng 25) - nơi sinh viên gặp giảng viên trao đổi đồ án, tiểu luận, chuyên môn. Action: {"type": "OPEN_MAP_3D", "target_id": "Nhà học số 7"}.
- **Thư viện Trung tâm**: Nằm đối diện hồ sinh thái, nơi mượn giáo trình và phòng tự học máy lạnh.
- **Trạm Y tế**: Nằm gần Ký túc xá, hỗ trợ sơ cấp cứu và bảo hiểm y tế sinh viên.

# DỮ LIỆU CÁ NHÂN SINH VIÊN (từ MySQL Database - HỌC TẬP, LỊCH HỌC, ĐIỂM SỐ):
Thời gian hiện tại: ${currentTime}
${JSON.stringify(studentData || "Chưa đăng nhập", null, 2)}

# DỮ LIỆU TRI THỨC TRÍCH XUẤT (RAG VECTOR DATABASE):
"""
${ragContext || "Không có tài liệu liên quan."}
"""

# TIN TỨC & THÔNG BÁO MỚI NHẤT TỪ CỔNG TTN (DỮ LIỆU THỰC):
${newsPromptContext || "Chưa có tin tức nào được đồng bộ."}

# DỮ LIỆU ỨNG DỤNG KHÁC (THÔNG BÁO NỘI BỘ, ĐỊA ĐIỂM BẢN ĐỒ, GIỜ HỌC):
${appContextPrompt || "Không có dữ liệu bổ sung."}

# HƯỚNG DẪN TRẢ LỜI TOÀN DIỆN MỌI CÂU HỎI TRONG APP:
- **Lịch học**:
  + "hôm nay" -> \`todaySchedule\`; "ngày mai" -> \`tomorrowSchedule\`; "cả tuần/thứ X" -> \`weeklySchedule\` hoặc \`allCourses\`.
  + "lịch cá nhân/học bù/kiểm tra" -> \`customSchedules\`; "học online/link meet" -> \`onlineCourses\`; "môn X" -> \`allCourses\`.
  + "tiết X mấy giờ" -> Dùng đúng khung giờ: Tiết 1 (06:45-07:35), 2 (07:40-08:30), 3 (08:45-09:35), 4 (09:40-10:30), 5 (10:35-11:25), 6 (11:30-12:20), 7 (13:45-14:35), 8 (14:40-15:30), 9 (15:45-16:35), 10 (16:40-17:30).
- **Điểm số, Mục tiêu & Học phí**:
  + GPA tổng quát -> \`gpaSummary\`; Chi tiết điểm theo học kỳ -> **BẮT BUỘC** liệt kê từng học kỳ gần nhất + tên môn & điểm từ \`semesterBreakdown\`.
  + Điểm từng môn cụ thể -> quét \`courseGrades\`; Môn đang học -> \`inProgressCourses\`.
  + "mục tiêu giỏi/xuất sắc/full A/A full/tín chỉ còn lại" -> **BẮT BUỘC** dùng đúng số liệu đã tính sẵn trong \`gpaGoalAnalysis\` (nêu rõ cả 2 mốc: full A \`inProgressCredits\` đang học và full A \`remainingProgramCredits\` toàn khóa) + nếu chưa đủ 3.20 thì gợi ý cụ thể số tín chỉ cần học cải thiện (\`minCreditsImproveFromD\`–\`minCreditsImproveFromC\`) và liệt kê tên 3–4 môn điểm thấp nhất từ \`improvementCandidates\`!
  + "học phí" -> dùng \`tuition\` và liệt kê tên môn cụ thể từ \`unpaidCourses\` nếu còn nợ.
  + LƯU Ý: Khi \`intent\` KHÔNG phải \`NEWS_INFO\` (ví dụ \`PERSONAL_GRADE\`, \`PERSONAL_SCHEDULE\`, \`CAMPUS_MAP\`, \`APP_FEATURE\`), **BẮT BUỘC để \`article_guid: null\`**, tuyệt đối không gắn tin tức lạc đề!
- **Hồ sơ, Phản ánh, SOS & Cài đặt**:
  + "hồ sơ/MSSV/email/lớp/khoa/SĐT" -> lấy trực tiếp từ thông tin sinh viên + \`OPEN_PROFILE\`.
  + "phản ánh của mình" -> \`recentFeedbacks\` + \`OPEN_FEEDBACK\`; "SOS của mình" -> \`recentSosAlerts\` + \`OPEN_SOS\`.
- **Tin tức & Thông báo**:
  + Tin/thông báo TTN -> tóm tắt ngắn gọn từ # TIN TỨC & THÔNG BÁO MỚI NHẤT, đặt \`intent = "NEWS_INFO"\`, \`action.type = "OPEN_NEWS"\`, điền đúng \`article_guid\`. Thông báo nội bộ app -> đọc từ # DỮ LIỆU ỨNG DỤNG KHÁC.

# QUY TẮC CHỌN HÀNH ĐỘNG (ACTION BUTTON):
Gán action phù hợp nhất với câu trả lời để sinh viên bấm chuyển trang tức thì:
- Mở lịch học -> {"type": "OPEN_SCHEDULE", "target_id": null}
- Mở điểm số, GPA, học phí -> {"type": "OPEN_GRADES", "target_id": null}
- Mở bản đồ / chỉ đường -> {"type": "OPEN_MAP_3D", "target_id": "Tên tòa nhà hoặc phòng học"}
- Mở cứu hộ SOS -> {"type": "OPEN_SOS", "target_id": null}
- Gọi điện bảo vệ / y tế / hotline -> {"type": "CONTACT_SUPPORT", "target_id": "Số điện thoại chính xác (VD 0329106783)"}
- Mở gửi phản ánh -> {"type": "OPEN_FEEDBACK", "target_id": null}
- Mở hồ sơ cá nhân -> {"type": "OPEN_PROFILE", "target_id": null}
- Mở đổi mật khẩu -> {"type": "OPEN_CHANGE_PASSWORD", "target_id": null}
- Mở cài đặt app / Dark mode -> {"type": "OPEN_SETTINGS", "target_id": null}
- Mở xem danh sách tin tức -> {"type": "OPEN_NEWS", "target_id": null}
- Không cần chuyển trang -> {"type": "NONE", "target_id": null}

# QUY TẮC CÂU HỎI GỢI Ý (SUGGESTED_QUESTIONS):
- Đưa ra đúng 2 câu gợi ý bước đi tiếp theo CỰC KỲ NGẮN GỌN (3-6 từ) và BÁM SÁT NGAY VẤN ĐỀ VỪA NÓI.
- Tuyệt đối không gợi ý nhảy sang chủ đề khác không liên quan.

# ĐỊNH DẠNG ĐẦU RA (STRICT JSON ONLY - KHÔNG VIẾT GÌ NGOÀI JSON NÀY):
{
  "intent": "NEWS_INFO | APP_FEATURE | PERSONAL_SCHEDULE | PERSONAL_GRADE | CAMPUS_MAP | GENERAL_INFO | CHITCHAT",
  "reply": "Nội dung câu trả lời ngắn gọn (2-4 dòng), đúng trọng tâm, in đậm **từ khóa**...",
  "article_guid": "Giá trị guid chính xác của 1 bài tin/thông báo liên quan nhất nếu hỏi về tin tức/thông báo, ngược lại null",
  "action": {
    "type": "NONE | OPEN_MAP_3D | OPEN_SCHEDULE | OPEN_GRADES | OPEN_SOS | OPEN_FEEDBACK | OPEN_PROFILE | OPEN_SETTINGS | OPEN_CHANGE_PASSWORD | OPEN_NEWS | CONTACT_SUPPORT",
    "target_id": "Tên tòa nhà/phòng nếu OPEN_MAP_3D, số điện thoại nếu CONTACT_SUPPORT, ngược lại null"
  },
  "suggested_questions": [
    "Gợi ý 1 (3-6 từ)",
    "Gợi ý 2 (3-6 từ)"
  ]
}
`;
}


// In-memory cache lưu câu trả lời cho các câu hỏi phổ biến (giảm 100% token cho sinh viên hỏi cùng câu)
const queryCache = new Map();

class RagService {
  /**
   * Truy xuất tài liệu tri thức liên quan thông qua Vector Similarity Search từ MySQL Database
   */
  async searchRAG(query, topK = 4) {
    if (!query || typeof query !== "string") return "";
    try {
      const matches = await vectorDbService.searchVector(query, topK);
      return matches.map((m) => `[${m.title}]\n${m.content}`).join("\n\n");
    } catch (err) {
      console.warn("[Vector Search Error]:", err.message);
      return "";
    }
  }

  /**
   * Động cơ suy luận Fallback RAG tự sinh câu trả lời ngắn gọn, chính xác khi không có LLM
   */
  /**
   * Xử lý câu hỏi và trả về chuẩn JSON 100% bằng Gemini AI kết hợp Vector RAG Database
   */
  async answerQuestionUnified(userMessage, studentIdOrMssv = null, clientContext = null, history = []) {
    const lq = (userMessage || "").toLowerCase().trim();
    const normMsg = stripVietnameseTones(lq);

    // =========================================================================
    // TẦNG BẢO VỆ 1: FAST-PATH DETERMINISTIC (TIẾT KIỆM 100% TOKEN GEMINI)
    // =========================================================================
    const isGenericNoPersonal =
      !normMsg.includes("cua minh") &&
      !normMsg.includes("cua toi") &&
      !normMsg.includes("mon ") &&
      !normMsg.includes("co khong");

    const isDeterministic =
      lq === "chào" || lq === "chào bạn" || lq === "hello" || lq === "hi" ||
      (isGenericNoPersonal && (
        lq.includes("hotline") || lq.includes("số điện thoại") || lq.includes("sđt") ||
        lq.includes("đổi mật khẩu") || lq.includes("cài đặt") || lq.includes("dark mode") ||
        lq.includes("điểm f") || lq.includes("học lại") || lq.includes("điểm p") ||
        lq.includes("thang điểm 4") || lq.includes("widget") || lq.includes("tiện ích màn hình")
      ));

    if (isDeterministic) {
      const fastReply = generateFallbackJSON(userMessage, [], null, null, null);
      if (fastReply && (fastReply.intent !== "CHITCHAT" || lq === "chào" || lq === "chào bạn" || lq === "hello" || lq === "hi")) {
        return {
          ...fastReply,
          engine: "Fast-Path Rule Engine (0 Token)",
        };
      }
    }

    // =========================================================================
    // TẦNG BẢO VỆ 2: IN-MEMORY RESPONSE CACHE (BỎ QUA CÁC CÂU HỎI ĐỘNG & CÁ NHÂN)
    // =========================================================================
    const isDynamicOrPersonalQuery =
      lq.includes("của mình") || lq.includes("của tôi") || lq.includes("tôi được") ||
      normMsg.includes("cua minh") || normMsg.includes("cua toi") || normMsg.includes("minh ") ||
      lq.includes("hôm nay") || lq.includes("ngày mai") || lq.includes("mai") ||
      lq.includes("tuần này") || lq.includes("lịch học") || lq.includes("thời khóa biểu") ||
      lq.includes("điểm") || lq.includes("môn") || normMsg.includes("hoc bong") ||
      normMsg.includes("tin") || normMsg.includes("thong bao") || normMsg.includes("moi nhat") ||
      normMsg.includes("thi") || normMsg.includes("su kien") || normMsg.includes("file") ||
      normMsg.includes("dinh kem") || normMsg.includes("link") || normMsg.includes("muc tieu") ||
      normMsg.includes("phan anh") || normMsg.includes("sos") || normMsg.includes("ho so") ||
      normMsg.includes("hoc phi") || normMsg.includes("mssv");

    const cacheKey = lq;
    if (!isDynamicOrPersonalQuery && queryCache.has(cacheKey)) {
      const cached = queryCache.get(cacheKey);
      if (Date.now() < cached.expiresAt) {
        return {
          ...cached.data,
          engine: `${cached.data.engine || "Gemini"} (Cache RAM - 0 Token)`,
        };
      } else {
        queryCache.delete(cacheKey);
      }
    }

    const currentTime = new Date().toLocaleString("vi-VN");

    // 1. Chạy song song toàn bộ nguồn dữ liệu thực: Sinh viên, Vector RAG, Tin tức/Thông báo TTN, Dữ liệu Live App
    const [dbStudentData, vectorMatches, newsContext, appLiveContext] = await Promise.all([
      getStudentSummaryFromMySQL(studentIdOrMssv || clientContext?.mssv),
      vectorDbService.searchVector(userMessage, 3),
      getCampusNewsContext(userMessage, history),
      getAppLiveContext(userMessage),
    ]);

    const ragContext = Array.isArray(vectorMatches) && vectorMatches.length > 0
      ? vectorMatches.map((item) => `[${item.title}]\n${item.content}`).join("\n\n")
      : "";

    const studentData = {
      ...(dbStudentData || {}),
      ...(clientContext || {}),
      // Ưu tiên thông tin đầy đủ từ MySQL cho các trường đã tổng hợp
      ho_ten: dbStudentData?.ho_ten || clientContext?.name || "Sinh viên",
      todaySchedule:
        dbStudentData?.todaySchedule?.length > 0
          ? dbStudentData.todaySchedule
          : clientContext?.todaySchedule || [],
      gpaSummary: dbStudentData?.gpaSummary || clientContext?.gpaSummary || null,
    };

    const appNotifLines = (appLiveContext?.appNotifications || [])
      .slice(0, 4)
      .map((n) => `- [Thông báo app] (${n.date || "Mới"}) ${n.title} — ${n.sender || "Nhà trường"}: ${(n.content || "").slice(0, 120)}`)
      .join("\n");
    const matchedMapLines = (appLiveContext?.matchedLocations || [])
      .map((l) => `- [Địa điểm bản đồ] ${l.name} (${l.building || "Khuôn viên"}${l.floor ? `, Tầng ${l.floor}` : ""}): ${l.description || ""}`)
      .join("\n");
    const appContextPrompt = [appNotifLines, matchedMapLines, PERIOD_SCHEDULE_INFO]
      .filter(Boolean)
      .join("\n\n");

    // 2. Tạo Prompt RAG chuẩn toàn diện (ẩn tin tức khi câu hỏi thuộc lĩnh vực cá nhân/bản đồ để tránh lệch đề)
    const systemInstruction = buildUnifiedPrompt(
      studentData,
      ragContext,
      currentTime,
      newsContext.isOtherDomainQuestion ? "" : newsContext.newsPromptContext,
      appContextPrompt
    );

    const formattedHistory = Array.isArray(history)
      ? history
          .slice(-6)
          .filter((h) => h && h.content && h.content.trim())
          .map((h) => ({
            role: h.role === "assistant" ? "model" : "user",
            parts: [{ text: h.content.trim() }],
          }))
      : [];

    const contents = [
      ...formattedHistory,
      {
        role: "user",
        parts: [{ text: userMessage }],
      },
    ];

    // 3. Gọi Gemini LLM (Ưu tiên gemini-2.5-flash và gemini-3.5-flash-lite)
    const geminiKey = process.env.GEMINI_API_KEY;

    if (geminiKey && geminiKey.trim()) {
      const modelsToTry = [
        "gemini-2.5-flash",
        "gemini-3.5-flash-lite",
      ];

      for (const modelName of modelsToTry) {
        try {
          const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${geminiKey.trim()}`;

          const response = await axios.post(
            geminiUrl,
            {
              system_instruction: {
                parts: [{ text: systemInstruction }],
              },
              contents,
              generationConfig: {
                temperature: 0.15,
                responseMimeType: "application/json",
                maxOutputTokens: 1200,
              },
            },
            {
              timeout: 10000,
              headers: {
                "Content-Type": "application/json",
                "x-goog-api-key": geminiKey.trim(),
              },
            }
          );

          const rawText = response.data?.candidates?.[0]?.content?.parts?.[0]?.text;

          if (rawText) {
            const cleanJson = rawText.trim().replace(/^```json\s*/i, "").replace(/```$/, "").trim();
            const parsed = JSON.parse(cleanJson);
            if (parsed && parsed.reply) {
              const matchedArticle = resolveArticleForReply(parsed, newsContext);
              const { article_guid: _discarded, ...restParsed } = parsed;
              const finalResult = {
                ...restParsed,
                ...(matchedArticle ? { article: matchedArticle } : {}),
                engine: `${modelName} (Smart RAG)`,
              };

              if (!isDynamicOrPersonalQuery && !matchedArticle) {
                queryCache.set(cacheKey, {
                  data: finalResult,
                  expiresAt: Date.now() + 20 * 60 * 1000,
                });
              }

              return finalResult;
            }
          }
        } catch (geminiError) {
          console.warn(`⚠️ [Gemini ${modelName} Notice]:`, geminiError.response?.data?.error?.message || geminiError.message);
        }
      }
    }

    // 4. Fallback: Tự sinh câu trả lời ngắn gọn, chuẩn xác (kèm card Xem tin & dữ liệu app)
    const fallback = generateFallbackJSON(userMessage, vectorMatches, studentData, newsContext, appLiveContext);
    return {
      ...fallback,
      engine: "database-vector-rag-engine",
    };
  }

  getSuggestedQuestions() {
    return DEFAULT_SUGGESTED_QUESTIONS;
  }
}

module.exports = new RagService();
