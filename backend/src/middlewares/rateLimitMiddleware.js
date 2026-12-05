/**
 * Middleware giới hạn tần suất request (In-Memory Fixed/Sliding Window Rate Limiter).
 * Bảo vệ các endpoint đăng nhập, OTP, gửi phản ánh và SOS khỏi tấn công brute-force / spam.
 */

const MAX_BUCKETS = 5000;

function extractClientIp(req) {
  const forwarded = req.headers && req.headers['x-forwarded-for'];
  if (forwarded) {
    return String(forwarded).split(',')[0].trim().slice(0, 64);
  }
  return String(req.ip || req.socket?.remoteAddress || 'unknown').slice(0, 64);
}

function createRateLimiter({
  windowMs = 15 * 60 * 1000,
  max = 20,
  keyPrefix = 'rl',
  message = 'Bạn thao tác quá nhiều lần. Vui lòng thử lại sau ít phút.',
  keyGenerator = null,
} = {}) {
  const buckets = new Map();

  // Tự động dọn các bucket hết hạn để tránh rò rỉ bộ nhớ
  const cleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [k, entry] of buckets) {
      if (now > entry.resetAt) {
        buckets.delete(k);
      }
    }
  }, Math.min(windowMs, 5 * 60 * 1000));
  if (typeof cleanupTimer.unref === 'function') {
    cleanupTimer.unref();
  }

  const middleware = (req, res, next) => {
    const now = Date.now();
    const rawKey = typeof keyGenerator === 'function' ? keyGenerator(req) : extractClientIp(req);
    const key = `${keyPrefix}:${rawKey || 'unknown'}`;

    let entry = buckets.get(key);
    if (!entry || now > entry.resetAt) {
      if (buckets.size >= MAX_BUCKETS) {
        const firstKey = buckets.keys().next().value;
        if (firstKey !== undefined) buckets.delete(firstKey);
      }
      entry = { count: 0, resetAt: now + windowMs };
    }

    entry.count += 1;
    buckets.set(key, entry);

    const remaining = Math.max(0, max - entry.count);
    res.setHeader('X-RateLimit-Limit', String(max));
    res.setHeader('X-RateLimit-Remaining', String(remaining));

    if (entry.count > max) {
      const retryAfterSec = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      return res.status(429).json({
        success: false,
        message,
        retryAfterSeconds: retryAfterSec,
      });
    }

    return next();
  };

  middleware._reset = () => buckets.clear();
  return middleware;
}

module.exports = {
  createRateLimiter,
  extractClientIp,
};
