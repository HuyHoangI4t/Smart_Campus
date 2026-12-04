function stripVietnameseTones(str) {
  if (!str) return "";
  return String(str)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();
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

module.exports = {
  stripVietnameseTones,
  parseWeekdayFromQuery,
  extractQueryTokens,
  serializeArticleForChat,
};
