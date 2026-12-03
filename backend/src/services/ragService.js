const axios = require("axios");
const db = require("../config/db");
const vectorDbService = require("./vectorDbService");
const gradeService = require("./gradeService");
const newsService = require("./newsService");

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

const PERIOD_SCHEDULE_INFO =
  "⏰ **Khung giờ các tiết học chuẩn tại ĐH Tây Nguyên:**\n" +
  "- **Buổi sáng:** Tiết 1 (**06:45–07:35**), Tiết 2 (**07:40–08:30**), Tiết 3 (**08:45–09:35**), Tiết 4 (**09:40–10:30**), Tiết 5 (**10:35–11:25**), Tiết 6 (**11:30–12:20**)\n" +
  "- **Buổi chiều:** Tiết 7 (**13:45–14:35**), Tiết 8 (**14:40–15:30**), Tiết 9 (**15:45–16:35**), Tiết 10 (**16:40–17:30**), Tiết 11 (**17:45–18:35**), Tiết 12 (**18:40–19:30**)";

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

function parseWeekdayFromQuery(normQ) {
  if (/\b(thu\s*2|thu\s*hai|t2)\b/.test(normQ)) return { label: "Thứ 2", keys: ["thu 2", "thu hai", "t2", "2"] };
  if (/\b(thu\s*3|thu\s*ba|t3)\b/.test(normQ)) return { label: "Thứ 3", keys: ["thu 3", "thu ba", "t3", "3"] };
  if (/\b(thu\s*4|thu\s*tu|t4)\b/.test(normQ)) return { label: "Thứ 4", keys: ["thu 4", "thu tu", "t4", "4"] };
  if (/\b(thu\s*5|thu\s*nam|t5)\b/.test(normQ)) return { label: "Thứ 5", keys: ["thu 5", "thu nam", "t5", "5"] };
  if (/\b(thu\s*6|thu\s*sau|t6)\b/.test(normQ)) return { label: "Thứ 6", keys: ["thu 6", "thu sau", "t6", "6"] };
  if (/\b(thu\s*7|thu\s*bay|t7)\b/.test(normQ)) return { label: "Thứ 7", keys: ["thu 7", "thu bay", "t7", "7"] };
  if (/\b(chu\s*nhat|cn)\b/.test(normQ)) return { label: "Chủ nhật", keys: ["chu nhat", "cn", "8", "1"] };
  return null;
}

const NEWS_STOP_WORDS = new Set([
  "tin", "tuc", "moi", "nhat", "thong", "bao", "truong", "dai", "hoc", "tay", "nguyen",
  "cho", "minh", "toi", "xem", "hoi", "ve", "co", "khong", "nao", "la", "gi", "cac",
  "nhung", "bai", "viet", "cua", "va", "o", "dau", "link", "file", "dinh", "kem", "tai",
  "tom", "tat", "noi", "dung", "chi", "tiet", "cap", "nhat", "hom", "nay", "gan", "day",
  "phong", "nha", "tang", "toa", "ban", "do", "vi", "tri", "duong", "diem", "gpa", "muc",
  "tieu", "lich", "tiet", "tkb", "sinh", "vien",
]);

function stripVietnameseTones(str) {
  if (!str) return "";
  return String(str)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();
}

function extractQueryTokens(query) {
  const clean = stripVietnameseTones(query)
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !NEWS_STOP_WORDS.has(w));
  return Array.from(new Set(clean));
}

function serializeArticleForChat(article) {
  if (!article) return null;
  return {
    id: article.id || article.guid || article.link,
    guid: article.guid || article.link,
    type: article.type === "announcement" ? "announcement" : "news",
    badge: article.badge || (article.type === "announcement" ? "Thông báo SV" : "Tin hoạt động"),
    title: article.title || "",
    summary: article.summary || article.title || "",
    content: article.content || article.summary || "",
    date: article.date || "Mới cập nhật",
    sender: article.sender || article.author || "Trường Đại học Tây Nguyên",
    author: article.author || article.sender || "Trường Đại học Tây Nguyên",
    category: article.category || "",
    sourceName: article.sourceName || "Website TTN.edu.vn",
    imageUrl: article.imageUrl || undefined,
    link: article.link || "https://www.ttn.edu.vn",
    attachments: Array.isArray(article.attachments) ? article.attachments.slice(0, 5) : [],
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
      norm.includes("muc tieu") ||
      norm.includes("a full") ||
      norm.includes("phan anh") ||
      norm.includes("gop y") ||
      norm.includes("ho so") ||
      norm.includes("mssv") ||
      norm.includes("may gio") ||
      norm.includes("duoc hoc bong") ||
      norm.includes("hoc bong cua") ||
      /\btiet\s*\d{1,2}\b/.test(norm) ||
      /\b(thu\s*[2-7]|chu\s*nhat)\b/.test(norm) ||
      (norm.includes("hoc phi") && (norm.includes("no") || norm.includes("cua minh") || norm.includes("cua toi") || norm.includes("dong"))) ||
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
2. **CỰC KỲ NGẮN GỌN & SÚC TÍCH**:
   - Độ dài: Tối đa 2 đến 4 câu hoặc 3 đến 4 gạch đầu dòng ngắn.
   - CẤM dài dòng, CẤM văn mẫu sáo rỗng, CẤM câu kết lan man ("Hy vọng thông tin này giúp ích cho bạn...").
   - In đậm (**text**) từ khóa chính: tên Tab, tiêu đề tin, số phòng, điểm số, thời gian, hotline.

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
  + GPA tổng quát -> \`gpaSummary\`; Điểm từng môn (ĐBP, Thi 1/2, HP, Chữ) -> quét \`courseGrades\`.
  + "môn đang học" -> \`inProgressCourses\`; "học bổng/cải thiện" -> \`scholarshipAnalysis\` & \`failingCourses\`; "học phí" -> \`tuition\`.
  + "mục tiêu giỏi/xuất sắc/A full" -> Dùng \`gpaSummary\` + \`gradeBreakdown\` + \`goalTarget\` để tính thực tế hoặc hướng dẫn vào Tab Điểm -> Mục tiêu GPA.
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

async function getStudentSummaryFromMySQL(mssv) {
  if (!mssv || mssv === "guest") return null;

  try {
    const summary = {
      mssv,
      ho_ten: "Sinh viên",
      email: "",
      so_dien_thoai: "",
      lop: "",
      khoa: "",
      role: "sinh_vien",
      currentDayText: "",
      tomorrowDayText: "",
      todaySchedule: [],
      tomorrowSchedule: [],
      weeklySchedule: {},
      customSchedules: [],
      onlineCourses: [],
      allCourses: [],
      gpaSummary: null,
      gradeBreakdown: null,
      courseGrades: [],
      inProgressCourses: [],
      failingCourses: [],
      highestCourse: null,
      lowestCourse: null,
      scholarshipAnalysis: null,
      tuition: "Chưa có dữ liệu học phí",
      recentFeedbacks: [],
      recentSosAlerts: [],
    };

    const [
      [users],
      [allSchedules],
      [grades],
      [feedbackRows],
      [sosRows],
    ] = await Promise.all([
      db.query(
        "SELECT mssv, ho_ten, email, so_dien_thoai, lop, khoa, role FROM users WHERE mssv = ? LIMIT 1",
        [mssv]
      ),
      db.query(
        "SELECT ten_hp as course, ma_hp as code, tiet as time, phong as room, giang_vien as lecturer, thu, hoc_ky, is_custom, loai_lich, ghi_chu, ngay_hoc, week_range FROM student_schedules WHERE mssv = ? ORDER BY id ASC",
        [mssv]
      ),
      db.query(
        "SELECT ten_hp, so_tin_chi, diem_dbp, diem_thi1, diem_thi2, diem_1, diem_2, diem_hp, diem_chu, hoc_ky, hoc_phi FROM student_grades WHERE mssv = ?",
        [mssv]
      ),
      db.query(
        "SELECT id, title, category, rating, status, created_at FROM feedback WHERE mssv = ? ORDER BY created_at DESC LIMIT 5",
        [mssv]
      ).catch(() => [[]]),
      db.query(
        "SELECT id, location, incident_type, status, created_at FROM sos_alerts WHERE mssv = ? ORDER BY created_at DESC LIMIT 3",
        [mssv]
      ).catch(() => [[]]),
    ]);

    if (users.length > 0) {
      summary.ho_ten = users[0].ho_ten || summary.ho_ten;
      summary.email = users[0].email || "";
      summary.so_dien_thoai = users[0].so_dien_thoai || "";
      summary.lop = users[0].lop || "";
      summary.khoa = users[0].khoa || "";
      summary.role = users[0].role || "sinh_vien";
    }

    if (Array.isArray(feedbackRows)) {
      summary.recentFeedbacks = feedbackRows.map((f) => ({
        id: f.id,
        title: f.title,
        category: f.category,
        rating: f.rating,
        status: f.status || "Chờ tiếp nhận",
      }));
    }

    if (Array.isArray(sosRows)) {
      summary.recentSosAlerts = sosRows.map((s) => ({
        id: s.id,
        location: s.location,
        incidentType: s.incident_type || "Khẩn cấp",
        status: s.status || "Đã tiếp nhận",
      }));
    }

    // Tính toán thứ hôm nay và thứ ngày mai theo giờ Việt Nam
    const now = new Date();
    const currentDayNum = now.getDay() + 1; // 1 là CN, 2 là Thứ 2, ..., 7 là Thứ 7
    const tomorrowDayNum = (currentDayNum % 7) + 1;

    const getThuName = (num) => (num === 1 ? "Chủ nhật" : `Thứ ${num}`);
    summary.currentDayText = getThuName(currentDayNum);
    summary.tomorrowDayText = getThuName(tomorrowDayNum);

    if (Array.isArray(allSchedules) && allSchedules.length > 0) {
      summary.allCourses = allSchedules;

      const normThu = (str) => stripVietnameseTones(str || "").trim();
      const todayKeywords = [
        normThu(summary.currentDayText),
        currentDayNum === 1 ? "chu nhat" : `thu ${currentDayNum}`,
        `t${currentDayNum}`,
      ];
      const tomorrowKeywords = [
        normThu(summary.tomorrowDayText),
        tomorrowDayNum === 1 ? "chu nhat" : `thu ${tomorrowDayNum}`,
        `t${tomorrowDayNum}`,
      ];

      summary.todaySchedule = allSchedules.filter((s) => {
        const t = normThu(s.thu);
        return todayKeywords.some((k) => t.includes(k));
      });

      summary.tomorrowSchedule = allSchedules.filter((s) => {
        const t = normThu(s.thu);
        return tomorrowKeywords.some((k) => t.includes(k));
      });

      summary.customSchedules = allSchedules.filter(
        (s) => Number(s.is_custom) === 1 || (s.loai_lich && s.loai_lich !== "chinh_khoa")
      );

      summary.onlineCourses = allSchedules.filter((s) => {
        const roomLow = (s.room || "").toLowerCase();
        const noteLow = (s.ghi_chu || "").toLowerCase();
        return roomLow.includes("online") || roomLow.includes("trực tuyến") || noteLow.includes("meet.google");
      });

      // Nhóm theo thứ trong tuần
      const weekly = {};
      allSchedules.forEach((s) => {
        const day = s.thu || "Khác";
        if (!weekly[day]) weekly[day] = [];
        weekly[day].push(`${s.course} (Tiết ${s.time}, Phòng ${s.room || "Chưa xếp"})`);
      });
      summary.weeklySchedule = weekly;
    }

    if (Array.isArray(grades) && grades.length > 0) {
      const processed = gradeService.processGradesPayload(grades);

      // Kiểm tra công nợ học phí thực tế từ cột hoc_phi
      const unpaidRows = grades.filter((g) => {
        const hp = stripVietnameseTones(g.hoc_phi || "");
        return hp.includes("chua") || hp.includes("no") || hp.includes("thieu");
      });
      const paidRows = grades.filter((g) => {
        const hp = stripVietnameseTones(g.hoc_phi || "");
        return hp.includes("da nop") || hp.includes("hoan thanh") || hp.includes("da dong");
      });
      if (unpaidRows.length > 0) {
        summary.tuition = `Còn nợ / chưa hoàn thành học phí (${unpaidRows.length} học phần)`;
      } else if (paidRows.length > 0) {
        summary.tuition = "Đã hoàn thành học phí";
      }

      if (processed && processed.data) {
        const counts = { A: 0, B: 0, C: 0, D: 0, F: 0, P: 0, X: 0 };
        processed.data.forEach((g) => {
          const l = (g.diem_chu || "X").toUpperCase();
          if (counts[l] !== undefined) counts[l]++;
        });
        summary.gradeBreakdown = {
          ...counts,
          gradedCredits: processed.summary?.gradedCredits || 0,
          accumulatedCredits: processed.summary?.accumulatedCredits || 0,
          inProgressCredits: processed.summary?.inProgressCredits || 0,
        };
        summary.courseGrades = processed.data.map((g) => ({
          course: g.ten_hp,
          credits: g.so_tin_chi,
          dbp: g.diem_dbp,
          thi1: g.diem_thi1,
          thi2: g.diem_thi2,
          score10: g.diem_hp,
          letter: g.diem_chu,
          semester: g.hoc_ky,
        }));
        summary.inProgressCourses = processed.data
          .filter((g) => g.diem_chu === "X")
          .map((g) => ({ course: g.ten_hp, credits: g.so_tin_chi, semester: g.hoc_ky }));

        const scoredOnly = processed.data.filter(
          (g) => g.diem_chu !== "X" && g.diem_chu !== "P" && g.diem_hp !== null && !isNaN(Number(g.diem_hp))
        );
        if (scoredOnly.length > 0) {
          scoredOnly.sort((a, b) => Number(b.diem_hp) - Number(a.diem_hp));
          summary.highestCourse = {
            course: scoredOnly[0].ten_hp,
            score10: scoredOnly[0].diem_hp,
            letter: scoredOnly[0].diem_chu,
          };
          const low = scoredOnly[scoredOnly.length - 1];
          summary.lowestCourse = {
            course: low.ten_hp,
            score10: low.diem_hp,
            letter: low.diem_chu,
          };
        }
      }

      if (processed && processed.summary && Number(processed.summary.gradedCredits) > 0) {
        const gpa4 = Number(processed.summary.gpa4) || 0;
        const gpa10 = Number(processed.summary.gpa10) || 0;

        summary.gpaSummary = {
          gpa10,
          gpa4,
          totalCredits: processed.summary.accumulatedCredits || processed.summary.totalCredits,
          gradedCredits: processed.summary.gradedCredits,
          inProgressCredits: processed.summary.inProgressCredits || 0,
          rank: processed.summary.academicRank?.label || "Khá",
          passedCourses: processed.summary.passedCourses,
          failedCourses: processed.summary.failedCourses,
        };

        // Lọc môn điểm F
        summary.failingCourses = (processed.data || [])
          .filter((g) => g.diem_chu === "F")
          .map((g) => ({ course: g.ten_hp, grade: g.diem_chu, score: g.diem_hp, credits: g.so_tin_chi }));

        // Phân tích học bổng khuyến khích
        let scholarshipTier = "Chưa đạt mức học bổng (cần GPA >= 2.50)";
        let advice = "";
        if (gpa4 >= 3.6) {
          scholarshipTier = "Xuất sắc (GPA >= 3.60, ĐRL >= 90)";
          advice = "Duy trì phong độ học tập hiện tại và tích cực tham gia hoạt động rèn luyện!";
        } else if (gpa4 >= 3.2) {
          scholarshipTier = "Giỏi (GPA >= 3.20, ĐRL >= 80)";
          const gap = (3.6 - gpa4).toFixed(2);
          advice = `Bạn chỉ cần tăng thêm ${gap} điểm GPA nữa là chạm mốc Học bổng Xuất sắc!`;
        } else if (gpa4 >= 2.5) {
          scholarshipTier = "Khá (GPA >= 2.50, ĐRL >= 70)";
          const gap = (3.2 - gpa4).toFixed(2);
          advice = `Cố gắng thêm ${gap} điểm GPA để đạt mức Học bổng Giỏi trong kỳ này!`;
        } else {
          const gap = (2.5 - gpa4).toFixed(2);
          advice = `Cần cải thiện ${gap} điểm GPA để đạt mức Học bổng Khá. Nên ưu tiên học lại các môn điểm F/D.`;
        }

        summary.scholarshipAnalysis = {
          currentTier: scholarshipTier,
          advice,
          hasFailedCourse: summary.failingCourses.length > 0,
        };
      }
    }

    return summary;
  } catch (err) {
    console.warn("⚠️ [getStudentSummaryFromMySQL Error]:", err.message);
    return null;
  }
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
  generateFallbackJSON(query, vectorMatches, studentData, newsContext = null, appLiveContext = null) {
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
    if (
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
      return {
        intent: "PERSONAL_GRADE",
        reply: studentData?.mssv
          ? `💳 **Tình trạng học phí (${studentData.ho_ten || studentData.mssv}):** **${studentData.tuition || "Đã hoàn thành học phí"}**. Bạn có thể kiểm tra chi tiết từng môn tại tab **Điểm**.`
          : "Vui lòng **đăng nhập** và mở tab **Điểm** để kiểm tra tình trạng đóng học phí của bạn nhé!",
        action: { type: "OPEN_GRADES", target_id: null },
        suggested_questions: ["Điểm GPA của mình thế nào", "Mục tiêu Giỏi A full đạt không?"],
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
  resolveArticleForReply(parsed, newsContext) {
    if (!newsContext || !Array.isArray(newsContext.allArticles) || newsContext.allArticles.length === 0) {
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
      const fastReply = this.generateFallbackJSON(userMessage, [], null, null, null);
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

    // 2. Tạo Prompt RAG chuẩn toàn diện (dữ liệu SV + tri thức + tin tức + thông báo nội bộ + bản đồ)
    const systemInstruction = buildUnifiedPrompt(
      studentData,
      ragContext,
      currentTime,
      newsContext.newsPromptContext,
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
                maxOutputTokens: 750,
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
              const matchedArticle = this.resolveArticleForReply(parsed, newsContext);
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
    const fallback = this.generateFallbackJSON(userMessage, vectorMatches, studentData, newsContext, appLiveContext);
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
