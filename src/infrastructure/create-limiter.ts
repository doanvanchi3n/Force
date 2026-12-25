// shortcut: cap toàn tiến trình dev dùng 2 bộ đếm; thay bằng policy/store dùng chung trước pilot.
export function fixedWindowLimiter(limit = 120, windowMs = 60_000) {
  let start = 0;
  let count = 0;
  return {
    take(now = Date.now()): number | null {
      if (now >= start + windowMs || now < start) { start = now; count = 0; }
      if (count >= limit) return Math.max(1, Math.ceil((start + windowMs - now) / 1_000));
      count++;
      return null;
    },
  };
}
export const createLimiter = fixedWindowLimiter();
export const ownerLimiter = fixedWindowLimiter(30);
export const btcLimiter = fixedWindowLimiter(30);
export const aiSummaryLimiter = fixedWindowLimiter(30);
export const aiChatLimiter = fixedWindowLimiter(20);
