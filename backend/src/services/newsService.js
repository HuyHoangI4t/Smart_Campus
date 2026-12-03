const axios = require('axios');
const https = require('https');
const cheerio = require('cheerio');
const db = require('../config/db');

const httpsAgent = new https.Agent({ rejectUnauthorized: false });

const TTN_BASE_URL = 'https://www.ttn.edu.vn';
const RSS_ANNOUNCEMENTS_URL = `${TTN_BASE_URL}/index.php/svthongbao?format=feed&type=rss`;
const RSS_NEWS_URL = `${TTN_BASE_URL}/index.php/mthongbao/tintuc?format=feed&type=rss`;
const HTML_ANNOUNCEMENTS_URLS = [
  `${TTN_BASE_URL}/index.php/svthongbao?limit=20`,
  `${TTN_BASE_URL}/index.php/mthongbao/thongbaosv?limit=20`
];
const HTML_NEWS_URLS = [
  `${TTN_BASE_URL}/index.php/mthongbao/tintuc?limit=20`
];

const MAX_HTML_ITEMS = 15;
const DETAIL_FETCH_CONCURRENCY = 5;
const REQUEST_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
  'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'vi-VN,vi;q=0.9,en;q=0.8'
};

function normalizeTtnUrl(rawUrl) {
  if (!rawUrl) return '';
  const cleaned = String(rawUrl).trim().split('#')[0];
  if (!cleaned) return '';
  if (/^https?:\/\//i.test(cleaned)) return cleaned;
  return `${TTN_BASE_URL}${cleaned.startsWith('/') ? '' : '/'}${cleaned}`;
}

function buildIsoDateAtNoonPlus7(year, month, day, tieBreaker = 0) {
  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  const secOffset = Math.max(0, Number(tieBreaker) || 0) % 3600;
  const mins = String(Math.floor(secOffset / 60)).padStart(2, '0');
  const secs = String(secOffset % 60).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  const mm = String(month).padStart(2, '0');
  return {
    dateStr: `${dd}/${mm}/${year}`,
    rawDate: `${year}-${mm}-${dd}T12:${mins}:${secs}+07:00`
  };
}

function parseVietnameseDate(text, tieBreaker = 0) {
  if (!text) return null;
  const str = String(text).replace(/\s+/g, ' ').trim();

  // Định dạng Joomla tiếng Việt: "Thứ ba, 01 Tháng 12 2026"
  const vnMatch = str.match(/(\d{1,2})\s+Th[áa]ng\s+(\d{1,2})\s+(\d{4})/i);
  if (vnMatch) {
    return buildIsoDateAtNoonPlus7(
      parseInt(vnMatch[3], 10),
      parseInt(vnMatch[2], 10),
      parseInt(vnMatch[1], 10),
      tieBreaker
    );
  }

  // Định dạng DD/MM/YYYY hoặc DD-MM-YYYY
  const dmyMatch = str.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (dmyMatch) {
    return buildIsoDateAtNoonPlus7(
      parseInt(dmyMatch[3], 10),
      parseInt(dmyMatch[2], 10),
      parseInt(dmyMatch[1], 10),
      tieBreaker
    );
  }

  return null;
}

function extractArticleIdFromUrl(articleUrl) {
  if (!articleUrl) return 0;
  const match = String(articleUrl).match(/\/(\d+)(?:-[^/?#]+)?(?:[/?#]|$)/);
  return match ? parseInt(match[1], 10) : 0;
}

function parseSlugDate(articleUrl) {
  if (!articleUrl) return null;
  const articleId = extractArticleIdFromUrl(articleUrl);
  // Định dạng slug đặc trưng của TTN: /7802-1101122602 => prefix(2) + DD(2) + MM(2) + YY(2) + seq(2)
  const match = String(articleUrl).match(/\/(\d+)-(?:\d{2})(\d{2})(\d{2})(\d{2})\d{2}(?:[/?#]|$)/);
  if (!match) return null;

  const id = parseInt(match[1], 10);
  const day = parseInt(match[2], 10);
  const month = parseInt(match[3], 10);
  const year = 2000 + parseInt(match[4], 10);
  return buildIsoDateAtNoonPlus7(year, month, day, id || articleId);
}

function formatRssDate(dateStr) {
  if (!dateStr) return 'Mới cập nhật';
  const vnParsed = parseVietnameseDate(dateStr);
  if (vnParsed) return vnParsed.dateStr;
  try {
    const d = new Date(dateStr);
    if (!isNaN(d.getTime())) {
      const day = String(d.getDate()).padStart(2, '0');
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const year = d.getFullYear();
      return `${day}/${month}/${year}`;
    }
  } catch (e) {
    // ignore
  }
  return dateStr;
}

function normalizeTitle(title) {
  if (!title) return '';
  return title
    .toLowerCase()
    .replace(/[“"”'’`]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeUrl(url) {
  if (!url) return '';
  return url
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/\/+$/, '')
    .trim();
}

function parseArticleTimestamp(item) {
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
  if (item.date && typeof item.date === 'string') {
    const dmy = item.date.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if (dmy) {
      return new Date(parseInt(dmy[3], 10), parseInt(dmy[2], 10) - 1, parseInt(dmy[1], 10)).getTime();
    }
    const t = new Date(item.date).getTime();
    if (!isNaN(t) && t > 0) return t;
  }
  return 0;
}

function sortByNewestDate(items) {
  if (!Array.isArray(items)) return [];
  return [...items].sort((a, b) => {
    const tA = parseArticleTimestamp(a);
    const tB = parseArticleTimestamp(b);
    return tB - tA;
  });
}

function deduplicateArticles(items) {
  const seenTitles = new Set();
  const seenUrls = new Set();
  const uniqueItems = [];

  for (const item of items) {
    if (!item) continue;
    const normTitle = normalizeTitle(item.title);
    const normUrl = normalizeUrl(item.link);

    if (normTitle && seenTitles.has(normTitle)) continue;
    if (normUrl && seenUrls.has(normUrl)) continue;

    if (normTitle) seenTitles.add(normTitle);
    if (normUrl) seenUrls.add(normUrl);
    uniqueItems.push(item);
  }

  return uniqueItems;
}

// ─── 1 & 2. FETCH LIVE ANNOUNCEMENTS & NEWS (RSS + HTML CATEGORY FALLBACK) ────
async function mapWithConcurrency(list, concurrency, mapper) {
  if (!Array.isArray(list) || list.length === 0) return [];
  const results = new Array(list.length);
  let cursor = 0;

  async function worker() {
    while (cursor < list.length) {
      const idx = cursor++;
      results[idx] = await mapper(list[idx], idx);
    }
  }

  const workerCount = Math.min(Math.max(1, concurrency), list.length);
  await Promise.all(Array.from({ length: workerCount }, worker));
  return results;
}

function extractFeedSummary(paragraphs, fallbackTitle, attachments = []) {
  const meaningful = (paragraphs || []).find(
    (p) =>
      p &&
      p.length > 15 &&
      !/^(thông báo|quyết định|kế hoạch)\s*:?$/i.test(p.trim())
  );
  const firstParagraph = meaningful || (paragraphs && paragraphs[0]) || '';
  if (firstParagraph) {
    return firstParagraph.length > 200
      ? firstParagraph.slice(0, 197) + '...'
      : firstParagraph;
  }
  if (attachments.length > 0) {
    return `${fallbackTitle} (Kèm ${attachments.length} tệp đính kèm)`;
  }
  return fallbackTitle;
}

function isValidRssXml(data) {
  if (typeof data !== 'string') return false;
  return /<(?:rss|feed|channel)\b/i.test(data) && /<(?:item|entry)\b/i.test(data);
}

function parseRssXmlItems(xmlData, config) {
  const items = [];
  const $ = cheerio.load(xmlData, { xmlMode: true });

  $('item').each((idx, el) => {
    const title = $(el).find('title').text().trim();
    const link = $(el).find('link').text().trim();
    const pubDate = $(el).find('pubDate').text().trim();
    const authorRaw = $(el).find('author').text().trim();
    const category = $(el).find('category').text().trim() || config.defaultCategory;
    const descHtml = $(el).find('description').text().trim();

    let authorName = '';
    const authorMatch = authorRaw.match(/\(([^)]+)\)/);
    if (authorMatch) {
      authorName = authorMatch[1].trim();
    }

    const $desc = cheerio.load(descHtml);
    let img = $desc('img').attr('src') || '';
    if (img) {
      img = normalizeTtnUrl(img);
    }
    $desc('img').remove();

    const attachments = [];
    $desc('a').each((i, aEl) => {
      const href = $desc(aEl).attr('href');
      let text = $desc(aEl).text().trim() || config.defaultAttachmentLabel;
      if (href) {
        const fullHref = normalizeTtnUrl(href);
        if (text.toUpperCase() === 'TẠI ĐÂY') {
          text = fullHref.toLowerCase().includes('.pdf')
            ? `Văn bản PDF đính kèm (${i + 1})`
            : `Liên kết chi tiết (${i + 1})`;
        }
        attachments.push({
          title: text,
          url: fullHref,
          isPdf: /\.pdf$/i.test(fullHref)
        });
      }
    });

    $desc('br').replaceWith('\n');
    $desc('p').each((i, pEl) => {
      $desc(pEl).append('\n\n');
    });
    $desc('div').each((i, dEl) => {
      $desc(dEl).append('\n');
    });

    const cleanContent = $desc
      .text()
      .replace(/\r\n/g, '\n')
      .replace(/[ \t]+/g, ' ')
      .replace(/\n +/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();

    const firstParagraph = cleanContent.split('\n\n')[0] || cleanContent;
    const cleanSummary = firstParagraph.length > 200
      ? firstParagraph.slice(0, 197) + '...'
      : firstParagraph;

    if (title) {
      const resolvedLink = link || config.fallbackLink;
      const slugDate = !pubDate ? parseSlugDate(resolvedLink) : null;
      items.push({
        id: `${config.idPrefix}-${idx + 1}`,
        guid: (resolvedLink || `${config.idPrefix}-${title.slice(0, 50)}`).slice(0, 255),
        type: config.type,
        source: 'Website TTN.edu.vn',
        sourceName: config.sourceName,
        badge: config.badge,
        badgeColor: config.badgeColor,
        title: title.slice(0, 500),
        summary: cleanSummary || title,
        content: cleanContent || title,
        date: pubDate ? formatRssDate(pubDate) : (slugDate?.dateStr || 'Mới cập nhật'),
        rawDate: pubDate || slugDate?.rawDate || '',
        imageUrl: img ? img.slice(0, 500) : undefined,
        link: resolvedLink.slice(0, 500),
        sender: authorName || config.defaultAuthor,
        author: authorName || config.defaultAuthor,
        category: category,
        attachments: attachments
      });
    }
  });

  return items;
}

function parseHtmlCategoryItems(htmlData, config) {
  const $ = cheerio.load(htmlData);
  const rows = $('table.category tbody tr');
  const candidates = [];

  if (rows.length > 0) {
    rows.each((_, tr) => {
      const linkEl = $(tr).find('td.list-title a').first().length
        ? $(tr).find('td.list-title a').first()
        : $(tr).find('a[href]').first();
      const title = linkEl.text().replace(/\s+/g, ' ').trim();
      const href = linkEl.attr('href') || '';
      if (title && href) {
        candidates.push({ title, link: normalizeTtnUrl(href) });
      }
    });
  } else {
    $('.blog .item a, .items-row a[href*="/index.php/"], .cat-list-row0 a, .cat-list-row1 a').each((_, aEl) => {
      const title = $(aEl).text().replace(/\s+/g, ' ').trim();
      const href = $(aEl).attr('href') || '';
      if (title.length > 10 && href && /\/\d+/.test(href)) {
        candidates.push({ title, link: normalizeTtnUrl(href) });
      }
    });
  }

  return deduplicateArticles(candidates)
    .slice(0, MAX_HTML_ITEMS)
    .map((entry, idx) => {
      const slugDate = parseSlugDate(entry.link);
      return {
        id: `${config.idPrefix}-${idx + 1}`,
        guid: entry.link.slice(0, 255),
        type: config.type,
        source: 'Website TTN.edu.vn',
        sourceName: config.sourceName,
        badge: config.badge,
        badgeColor: config.badgeColor,
        title: entry.title.slice(0, 500),
        summary: entry.title,
        content: entry.title,
        date: slugDate ? slugDate.dateStr : 'Mới cập nhật',
        rawDate: slugDate ? slugDate.rawDate : '',
        imageUrl: undefined,
        link: entry.link.slice(0, 500),
        sender: config.defaultAuthor,
        author: config.defaultAuthor,
        category: config.defaultCategory,
        attachments: [],
        _needsDetailEnrich: true
      };
    });
}

async function enrichItemsWithDetail(items) {
  return mapWithConcurrency(items, DETAIL_FETCH_CONCURRENCY, async (item) => {
    const needsEnrich = item._needsDetailEnrich || !item.imageUrl;
    if (!needsEnrich || !item.link || !item.link.startsWith('http')) {
      delete item._needsDetailEnrich;
      return item;
    }

    try {
      const detail = await fetchFullArticleDetail(item.link);
      if (detail) {
        if (!item.imageUrl && detail.images && detail.images.length > 0) {
          item.imageUrl = detail.images[0].slice(0, 500);
        }
        if (item._needsDetailEnrich) {
          if (detail.attachments && detail.attachments.length > 0) {
            item.attachments = detail.attachments;
          }
          if (detail.fullContent) {
            item.content = detail.fullContent;
          }
          item.summary = extractFeedSummary(detail.paragraphs, item.title, item.attachments);
          if (detail.publishedDate && detail.rawDate) {
            const slugDate = parseSlugDate(item.link);
            // Giữ tie-breaker theo article ID nếu cùng ngày để sắp xếp ổn định
            item.date = detail.publishedDate;
            item.rawDate =
              slugDate && slugDate.dateStr === detail.publishedDate
                ? slugDate.rawDate
                : detail.rawDate;
          }
          if (detail.author) {
            item.author = detail.author;
            item.sender = detail.author;
          }
        }
      }
    } catch (_) {
      // Giữ nguyên thông tin cơ bản nếu trang chi tiết lỗi tạm thời
    }

    delete item._needsDetailEnrich;
    return item;
  });
}

async function fetchSourceItems(config) {
  let lastError = null;
  let rssStatus = null;

  // 1. Thử lấy RSS trước (không throw 404 vì TTN có thể tắt endpoint ?format=feed)
  if (config.rssUrl) {
    try {
      const rssRes = await axios.get(config.rssUrl, {
        httpsAgent,
        timeout: 6000,
        validateStatus: () => true,
        headers: REQUEST_HEADERS
      });
      rssStatus = rssRes.status;
      if (rssRes.status === 200 && isValidRssXml(rssRes.data)) {
        const xmlItems = parseRssXmlItems(rssRes.data, config);
        if (xmlItems.length > 0) {
          const enriched = await enrichItemsWithDetail(xmlItems);
          return deduplicateArticles(enriched);
        }
      }
    } catch (err) {
      lastError = err;
    }
  }

  // 2. Fallback sang cào trực tiếp trang danh mục HTML chính thức của TTN
  for (const htmlUrl of config.htmlUrls) {
    try {
      const htmlRes = await axios.get(htmlUrl, {
        httpsAgent,
        timeout: 9000,
        headers: {
          ...REQUEST_HEADERS,
          Referer: `${TTN_BASE_URL}/`
        }
      });

      const htmlItems = parseHtmlCategoryItems(htmlRes.data, config);
      if (htmlItems.length > 0) {
        const enriched = await enrichItemsWithDetail(htmlItems);
        return deduplicateArticles(enriched);
      }
    } catch (err) {
      lastError = err;
    }
  }

  if (lastError || (rssStatus && rssStatus !== 200)) {
    const detail = lastError ? lastError.message : `RSS HTTP ${rssStatus}`;
    console.warn(`Lỗi lấy ${config.label}: ${detail}`);
  }
  return [];
}

const ANNOUNCEMENTS_SOURCE_CONFIG = {
  type: 'announcement',
  idPrefix: 'ann',
  label: 'RSS/HTML Thông báo',
  rssUrl: RSS_ANNOUNCEMENTS_URL,
  htmlUrls: HTML_ANNOUNCEMENTS_URLS,
  sourceName: 'Cổng Thông báo sinh viên TTN',
  badge: 'Thông báo SV',
  badgeColor: '#0F172A',
  defaultAuthor: 'Phòng Công tác Sinh viên',
  defaultCategory: 'Thông báo sinh viên',
  defaultAttachmentLabel: 'Tài liệu đính kèm',
  fallbackLink: 'https://www.ttn.edu.vn/index.php/svthongbao'
};

const NEWS_SOURCE_CONFIG = {
  type: 'news',
  idPrefix: 'news',
  label: 'RSS/HTML Tin tức',
  rssUrl: RSS_NEWS_URL,
  htmlUrls: HTML_NEWS_URLS,
  sourceName: 'Cổng Tin tức TTN.edu.vn',
  badge: 'Tin hoạt động',
  badgeColor: '#2563EB',
  defaultAuthor: 'Ban Biên tập TTN',
  defaultCategory: 'Tin tức',
  defaultAttachmentLabel: 'Liên kết chi tiết',
  fallbackLink: 'https://www.ttn.edu.vn/index.php/mthongbao/tintuc'
};

async function fetchAnnouncementsFromRss() {
  return fetchSourceItems(ANNOUNCEMENTS_SOURCE_CONFIG);
}

async function fetchNewsFromRss() {
  return fetchSourceItems(NEWS_SOURCE_CONFIG);
}

// ─── 3. LƯU BỘ ĐỆM VÀO MYSQL (news_cache) ───────────────────────────────────
async function saveItemsToDb(items) {
  if (!items || items.length === 0) return 0;
  let savedCount = 0;

  for (const item of items) {
    if (!item || !item.title) continue;
    const guid = item.guid || item.link || item.title;
    const type = item.type || 'news';
    const attachmentsJson = JSON.stringify(item.attachments || []);

    try {
      await db.query(
        `INSERT INTO news_cache 
         (guid, type, title, summary, content, link, pub_date, raw_date, author, category, image_url, badge, badge_color, source_name, attachments) 
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE 
           title = VALUES(title),
           summary = VALUES(summary),
           content = VALUES(content),
           pub_date = VALUES(pub_date),
           raw_date = VALUES(raw_date),
           author = VALUES(author),
           category = VALUES(category),
           image_url = VALUES(image_url),
           badge = VALUES(badge),
           badge_color = VALUES(badge_color),
           source_name = VALUES(source_name),
           attachments = VALUES(attachments),
           updated_at = NOW()`,
        [
          guid,
          type,
          item.title,
          item.summary || item.title,
          item.content || item.title,
          item.link || '',
          item.date || '',
          item.rawDate || '',
          item.author || item.sender || '',
          item.category || '',
          item.imageUrl || null,
          item.badge || (type === 'announcement' ? 'Thông báo SV' : 'Tin hoạt động'),
          item.badgeColor || (type === 'announcement' ? '#0F172A' : '#2563EB'),
          item.sourceName || 'Cổng thông tin TTN',
          attachmentsJson
        ]
      );
      savedCount++;
    } catch (err) {
      console.warn(`Lỗi lưu tin "${item.title.slice(0, 30)}":`, err.message);
    }
  }

  return savedCount;
}

// ─── 4. LẤY TỪ MYSQL (news_cache) KHI OFFLINE HOẶC RSS KHÔNG PHẢN HỒI ────────
async function getItemsFromDb(type, limit) {
  try {
    let sql = 'SELECT * FROM news_cache';
    const params = [];

    if (type && type !== 'all') {
      sql += ' WHERE type = ?';
      params.push(type);
    }

    sql += ' ORDER BY id DESC';

    if (limit) {
      sql += ' LIMIT ?';
      params.push(parseInt(limit, 10));
    }

    const [rows] = await db.query(sql, params);
    if (!rows || rows.length === 0) return [];

    return rows.map((r) => {
      let attachments = [];
      if (r.attachments) {
        try {
          attachments = typeof r.attachments === 'string' ? JSON.parse(r.attachments) : r.attachments;
        } catch (e) {
          attachments = [];
        }
      }

      return {
        id: `${r.type}-${r.id}`,
        guid: r.guid,
        type: r.type,
        source: 'Website TTN.edu.vn (Bản lưu DB)',
        sourceName: r.source_name || 'Cổng thông tin TTN',
        badge: r.badge || (r.type === 'announcement' ? 'Thông báo SV' : 'Tin hoạt động'),
        badgeColor: r.badge_color || (r.type === 'announcement' ? '#0F172A' : '#2563EB'),
        title: r.title,
        summary: r.summary || r.title,
        content: r.content || r.title,
        date: r.pub_date,
        rawDate: r.raw_date,
        imageUrl: r.image_url || undefined,
        link: r.link || 'https://www.ttn.edu.vn',
        sender: r.author || 'Đại học Tây Nguyên',
        author: r.author || 'Đại học Tây Nguyên',
        category: r.category || '',
        attachments: attachments,
        isDbCached: true
      };
    });
  } catch (err) {
    console.warn('Lỗi đọc news_cache từ MySQL:', err.message);
    return [];
  }
}

// ─── 5. MẪU DỰ PHÒNG CUỐI CÙNG ──────────────────────────────────────────────
const FALLBACK_ANNOUNCEMENTS = [];

const FALLBACK_NEWS = [];

// ─── 6. HÀM CHÍNH: LẤY DỮ LIỆU SIÊU TỐC (DB & IN-MEMORY CACHE TRƯỚC TIÊN) ──────
let announcementsMemCache = null;
let announcementsCacheTime = 0;
let newsMemCache = null;
let newsCacheTime = 0;
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 phút lưu RAM

async function getAnnouncementsWithFallback(forceRefresh = false) {
  const now = Date.now();
  // 1. Kiểm tra RAM cache (0.1ms)
  if (!forceRefresh && announcementsMemCache && (now - announcementsCacheTime < CACHE_TTL_MS)) {
    return sortByNewestDate(announcementsMemCache);
  }

  // 2. Đọc trực tiếp từ MySQL news_cache (1-2ms)
  if (!forceRefresh) {
    const cached = await getItemsFromDb('announcement', 50);
    if (cached && cached.length > 0) {
      const sorted = sortByNewestDate(cached);
      announcementsMemCache = sorted;
      announcementsCacheTime = now;
      return sorted;
    }
  }

  // 3. Chỉ cào Live RSS khi DB trống hoặc khi có yêu cầu reload (forceRefresh = true)
  const live = await fetchAnnouncementsFromRss();
  if (live.length > 0) {
    const sorted = sortByNewestDate(live);
    saveItemsToDb(sorted).catch(() => {});
    announcementsMemCache = sorted;
    announcementsCacheTime = now;
    return sorted;
  }

  const cachedFallback = await getItemsFromDb('announcement', 50);
  if (cachedFallback.length > 0) {
    const sorted = sortByNewestDate(cachedFallback);
    announcementsMemCache = sorted;
    announcementsCacheTime = now;
    return sorted;
  }

  return [];
}

async function getNewsWithFallback(forceRefresh = false) {
  const now = Date.now();
  // 1. Kiểm tra RAM cache (0.1ms)
  if (!forceRefresh && newsMemCache && (now - newsCacheTime < CACHE_TTL_MS)) {
    return sortByNewestDate(newsMemCache);
  }

  // 2. Đọc trực tiếp từ MySQL news_cache (1-2ms)
  if (!forceRefresh) {
    const cached = await getItemsFromDb('news', 50);
    if (cached && cached.length > 0) {
      const sorted = sortByNewestDate(cached);
      newsMemCache = sorted;
      newsCacheTime = now;
      return sorted;
    }
  }

  // 3. Chỉ cào Live RSS khi DB trống hoặc khi có yêu cầu reload (forceRefresh = true)
  const live = await fetchNewsFromRss();
  if (live.length > 0) {
    const sorted = sortByNewestDate(live);
    saveItemsToDb(sorted).catch(() => {});
    newsMemCache = sorted;
    newsCacheTime = now;
    return sorted;
  }

  const cachedFallback = await getItemsFromDb('news', 50);
  if (cachedFallback.length > 0) {
    const sorted = sortByNewestDate(cachedFallback);
    newsMemCache = sorted;
    newsCacheTime = now;
    return sorted;
  }

  return [];
}

// ─── 7. CÀO TOÀN VĂN VÀ DANH SÁCH ẢNH GỐC TỪ TRANG BÀI VIẾT TTN ──────────────
async function fetchFullArticleDetail(articleUrl) {
  if (!articleUrl || !articleUrl.startsWith('http')) return null;

  try {
    const res = await axios.get(articleUrl, {
      httpsAgent,
      timeout: 9000,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Referer': 'https://www.ttn.edu.vn/'
      }
    });

    const $ = cheerio.load(res.data);
    const container = $('.item-page').length ? $('.item-page') : $('article').length ? $('article') : $('.contentpaneopen');
    if (!container.length) return null;

    const articleId = extractArticleIdFromUrl(articleUrl);
    const rawCreateText = container.find('.create, .published, time, [itemprop="datePublished"]').first().text().trim()
      || container.find('time').first().attr('datetime')
      || '';
    const parsedCreateDate = parseVietnameseDate(rawCreateText, articleId);
    const rawAuthorText = container.find('.createdby, [itemprop="author"]').first().text()
      .replace(/^(?:được viết bởi|tác giả)\s*:?\s*/i, '')
      .replace(/\s+/g, ' ')
      .trim();

    const contentBlocks = [];
    const images = [];
    const paragraphs = [];
    const attachments = [];
    const seenAttUrls = new Set();

    // 1. Trích xuất danh sách file đính kèm từ com_attachments (bảng tệp đính kèm)
    container.find('.attachmentsContainer tr, .attachmentsList tr').each((i, tr) => {
      const linkEl = $(tr).find('a.at_url').length ? $(tr).find('a.at_url') : $(tr).find('a');
      let href = linkEl.attr('href');
      let title = linkEl.text().trim();
      const sizeText = $(tr).find('.at_file_size').text().trim();
      if (href) {
        if (!href.startsWith('http')) {
          href = `https://www.ttn.edu.vn${href.startsWith('/') ? '' : '/'}${href}`;
        }
        if (!seenAttUrls.has(href)) {
          seenAttUrls.add(href);
          attachments.push({
            title: title || `Tập tin đính kèm (${attachments.length + 1})`,
            url: href,
            size: sizeText || undefined,
            isPdf: /\.pdf$/i.test(href) || href.toLowerCase().includes('.pdf')
          });
        }
      }
    });

    // 2. Trích xuất các liên kết tải file khác trong bài viết (PDF, DOCX...)
    container.find('a').each((i, aEl) => {
      let href = $(aEl).attr('href') || '';
      let text = $(aEl).text().trim() || 'Tài liệu đính kèm';
      if (
        href &&
        (/\.pdf$/i.test(href) || /\.docx?$/i.test(href) || /\.xlsx?$/i.test(href) || href.includes('attachments/article'))
      ) {
        if (!href.startsWith('http')) {
          href = `https://www.ttn.edu.vn${href.startsWith('/') ? '' : '/'}${href}`;
        }
        if (!seenAttUrls.has(href)) {
          seenAttUrls.add(href);
          attachments.push({
            title: text.length > 3 ? text : `Văn bản đính kèm (${attachments.length + 1})`,
            url: href,
            isPdf: /\.pdf$/i.test(href) || href.toLowerCase().includes('.pdf')
          });
        }
      }
    });

    // 3. Duyệt qua tất cả các khối p, table, div trong container theo thứ tự xuất hiện
    container.find('p, table, div').each((i, el) => {
      const $el = $(el);
      // Bỏ qua các khối metadata bài viết và bảng file đính kèm
      if ($el.closest('.attachmentsContainer, .attachmentsList, .article-info, .page-header, .social2s_behavior, .s2s_options').length > 0) return;

      // Bỏ qua nếu là thẻ cha bọc các thẻ p, table, div khác để tránh lặp nội dung
      if ($el.children('p, table, div').length > 0) return;

      const imgs = $el.find('img');
      const text = $el.text().replace(/\s+/g, ' ').trim();

      if (imgs.length > 0) {
        imgs.each((j, imgEl) => {
          let src = $(imgEl).attr('src') || '';
          if (
            src &&
            !src.includes('mod_languages') &&
            !src.includes('Icon') &&
            !src.includes('cackhoa') &&
            !src.includes('slideshow') &&
            !src.includes('demo') &&
            !src.includes('banner') &&
            !src.includes('file_icons') &&
            !src.includes('com_attachments') &&
            !src.endsWith('.gif')
          ) {
            if (!src.startsWith('http')) {
              src = `https://www.ttn.edu.vn${src.startsWith('/') ? '' : '/'}${src}`;
            }
            if (!images.includes(src)) {
              images.push(src);
            }
            contentBlocks.push({
              type: 'image',
              url: src,
              caption: text || $(imgEl).attr('alt') || $(imgEl).attr('title') || ''
            });
          }
        });
      } else if (text && text.length > 3) {
        if (
          !text.toLowerCase().includes('joomla') &&
          !text.toLowerCase().includes('bản quyền') &&
          !text.toLowerCase().includes('cơ quan chủ quản') &&
          !text.toLowerCase().includes('s2sdefault') &&
          !text.toLowerCase().includes('có thông báo đính kèm')
        ) {
          paragraphs.push(text);
          // Nếu đoạn văn ngắn ngay sau ảnh thì gán làm chú thích của ảnh đó
          const lastBlock = contentBlocks[contentBlocks.length - 1];
          if (lastBlock && lastBlock.type === 'image') {
            if (!lastBlock.caption && text.length < 180) {
              lastBlock.caption = text;
              return;
            }
            if (lastBlock.caption && (text === lastBlock.caption || lastBlock.caption.includes(text) || text.includes(lastBlock.caption))) {
              return;
            }
          }
          contentBlocks.push({
            type: 'text',
            text: text
          });
        }
      }
    });

    return {
      url: articleUrl,
      images,
      paragraphs,
      contentBlocks,
      attachments,
      fullContent: paragraphs.join('\n\n'),
      publishedDate: parsedCreateDate ? parsedCreateDate.dateStr : undefined,
      rawDate: parsedCreateDate ? parsedCreateDate.rawDate : undefined,
      author: rawAuthorText || undefined
    };
  } catch (err) {
    console.warn('Lỗi cào chi tiết bài viết:', err.message);
    return null;
  }
}

module.exports = {
  fetchAnnouncementsFromRss,
  fetchNewsFromRss,
  saveItemsToDb,
  getItemsFromDb,
  getAnnouncementsWithFallback,
  getNewsWithFallback,
  fetchFullArticleDetail,
  deduplicateArticles,
  formatRssDate,
  parseArticleTimestamp,
  sortByNewestDate,
};
