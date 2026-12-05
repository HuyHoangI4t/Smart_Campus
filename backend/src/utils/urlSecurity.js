/**
 * Bộ lọc bảo vệ chống SSRF (Server-Side Request Forgery) cho các endpoint proxy/crawl từ cổng TTN.
 * Chỉ cho phép giao thức http/https trỏ tới tên miền hợp lệ của Trường Đại học Tây Nguyên (*.ttn.edu.vn).
 */

const ALLOWED_HOST_SUFFIXES = ['ttn.edu.vn'];

function isPrivateOrLocalHostname(hostname) {
  const h = hostname.toLowerCase();
  if (
    h === 'localhost' ||
    h === '::1' ||
    h === '[::1]' ||
    h.endsWith('.local') ||
    h.endsWith('.internal')
  ) {
    return true;
  }

  // IPv4 literal check (private, loopback, link-local, metadata 169.254.169.254)
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(h)) {
    const parts = h.split('.').map(Number);
    if (parts.some((p) => Number.isNaN(p) || p > 255)) return true;
    if (parts[0] === 10 || parts[0] === 127 || parts[0] === 0) return true;
    if (parts[0] === 169 && parts[1] === 254) return true;
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
    if (parts[0] === 192 && parts[1] === 168) return true;
    return true; // Chặn toàn bộ IP thô để tránh bypass DNS/allowlist
  }

  // IPv6 literal
  if (h.includes(':')) return true;
  return false;
}

function validateTtnUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') {
    return { valid: false, reason: 'URL trống hoặc không hợp lệ.' };
  }

  let trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: false, reason: 'URL trống.' };
  }

  // Cho phép đường dẫn tương đối thuộc website trường
  if (!/^https?:\/\//i.test(trimmed)) {
    if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed) || trimmed.startsWith('//')) {
      return { valid: false, reason: 'Giao thức URL không được phép.' };
    }
    trimmed = `https://www.ttn.edu.vn${trimmed.startsWith('/') ? '' : '/'}${trimmed}`;
  }

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, reason: 'Định dạng URL không hợp lệ.' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { valid: false, reason: 'Chỉ hỗ trợ giao thức HTTP/HTTPS.' };
  }

  if (parsed.username || parsed.password) {
    return { valid: false, reason: 'URL không được chứa thông tin xác thực.' };
  }

  if (parsed.port && parsed.port !== '80' && parsed.port !== '443') {
    return { valid: false, reason: 'Cổng kết nối không được phép.' };
  }

  const hostname = parsed.hostname.toLowerCase().replace(/\.+$/, '');
  if (!hostname || isPrivateOrLocalHostname(hostname)) {
    return { valid: false, reason: 'Tên miền nội bộ không được phép truy cập.' };
  }

  const isAllowedDomain = ALLOWED_HOST_SUFFIXES.some(
    (suffix) => hostname === suffix || hostname.endsWith(`.${suffix}`)
  );
  if (!isAllowedDomain) {
    return { valid: false, reason: 'Chỉ cho phép truy cập tài nguyên thuộc tên miền ttn.edu.vn.' };
  }

  return { valid: true, url: parsed.toString() };
}

module.exports = {
  validateTtnUrl,
  isPrivateOrLocalHostname,
};
