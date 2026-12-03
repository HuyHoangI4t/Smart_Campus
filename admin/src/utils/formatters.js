/**
 * Tiện ích định dạng và bảo mật cho Admin Portal
 */

export const DEFAULT_USER_AVATAR =
  'https://cdn-icons-png.flaticon.com/512/3135/3135715.png';

export const DEFAULT_ADMIN_AVATAR =
  'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTffzZtOfmsnGMh1O97etZoJGLvIZTQLuEwcT7BwgtIRQ&s=10';

export function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export function formatDateTime(dateStr) {
  if (!dateStr) return '-';
  if (typeof dateStr === 'string' && /^\d{1,2}\/\d{1,2}\/\d{4}$/.test(dateStr.trim())) {
    return dateStr.trim();
  }
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return String(dateStr);
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    const hours = String(d.getHours()).padStart(2, '0');
    const minutes = String(d.getMinutes()).padStart(2, '0');
    return `${hours}:${minutes} ${day}/${month}/${year}`;
  } catch {
    return String(dateStr);
  }
}

export function formatCategory(cat) {
  if (!cat) return 'Góp ý chung';
  const map = {
    facility: 'Cơ sở vật chất',
    teaching: 'Chất lượng giảng dạy',
    academic: 'Chất lượng giảng dạy',
    canteen: 'Căng tin & Dịch vụ',
    security: 'An ninh & Gửi xe',
    parking: 'An ninh & Gửi xe',
    procedure: 'Thủ tục sinh viên',
    other: 'Khác',
  };
  return map[String(cat).toLowerCase()] || cat;
}

export function playAlertSound() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.setValueAtTime(440, ctx.currentTime + 0.15);
    osc.frequency.setValueAtTime(880, ctx.currentTime + 0.3);
    gain.gain.setValueAtTime(0.25, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.5);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.5);
  } catch {
    // Trình duyệt có thể chặn AudioContext nếu chưa có tương tác người dùng
  }
}

export function isSosResolved(alert) {
  return alert?.status === 'Đã xử lý' || alert?.status === 'Đã giải quyết';
}
