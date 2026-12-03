import type { Stroke } from '../types';

export type EraserSize = 'small' | 'medium' | 'large' | 'huge';
/** 지우개 반지름(종이 폭 기준 %). */
export const eraserSizes: { size: EraserSize; label: string; radius: number }[] = [
  { size: 'small', label: '작게', radius: 1 },
  { size: 'medium', label: '보통', radius: 2.5 },
  { size: 'large', label: '크게', radius: 5 },
  { size: 'huge', label: '아주 크게', radius: 9 },
];
export const eraserRadius = (size: EraserSize) => eraserSizes.find(s => s.size === size)!.radius;

const KEY = 'throit-eraser';
export function loadEraser(): EraserSize {
  try { const raw = localStorage.getItem(KEY); if (eraserSizes.some(s => s.size === raw)) return raw as EraserSize; } catch { /* 기본값 */ }
  return 'medium';
}
export function saveEraser(size: EraserSize) { try { localStorage.setItem(KEY, size); } catch { /* 무시 */ } }

// 종이는 가로:세로 = 3:4라서 세로 거리를 4/3배로 바꿔서 실제 모양대로 재요.
const RATIO = 4 / 3;
type P = [number, number];

function segDistance(p: P, a: P, b: P) {
  const ax = a[0], ay = a[1] * RATIO, bx = b[0], by = b[1] * RATIO, px = p[0], py = p[1] * RATIO;
  const dx = bx - ax, dy = by - ay, len = dx * dx + dy * dy;
  const t = len ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len)) : 0;
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/**
 * 지우개가 지나간 길(path)에 닿은 부분만 획에서 지워요.
 * 획 가운데가 지워지면 남은 앞뒤가 각각 따로 된 획이 돼요. 바뀌지 않은 획은 그대로 돌려줘요.
 */
export function eraseStrokes(strokes: Stroke[], path: P[], radius: number, newId: () => string = () => crypto.randomUUID()): Stroke[] {
  if (!path.length) return strokes;
  const line = path.length === 1 ? [path[0], path[0]] : path;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [x, y] of line) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
  const step = Math.max(0.15, Math.min(0.5, radius / 3));
  const out: Stroke[] = [];
  for (const s of strokes) {
    const reach = radius + s.size / 2;
    const xs = s.points.map(p => p[0]), ys = s.points.map(p => p[1]);
    const near = Math.min(...xs) <= maxX + reach && Math.max(...xs) >= minX - reach && Math.min(...ys) <= maxY + reach && Math.max(...ys) >= minY - reach;
    if (!near) { out.push(s); continue; }
    const hit = (p: P) => { for (let i = 1; i < line.length; i++) if (segDistance(p, line[i - 1], line[i]) <= reach) return true; return false; };
    // 점 사이가 멀면 중간 점을 채워 넣어서, 점과 점 사이를 지나가도 지워지게 해요
    const pts: P[] = [], ws: number[] = [];
    s.points.forEach((p, i) => {
      if (i > 0) {
        const a = s.points[i - 1], d = Math.hypot(p[0] - a[0], (p[1] - a[1]) * RATIO), n = Math.floor(d / step);
        for (let k = 1; k < n; k++) {
          const t = k / n;
          pts.push([+(a[0] + (p[0] - a[0]) * t).toFixed(2), +(a[1] + (p[1] - a[1]) * t).toFixed(2)]);
          if (s.widths) ws.push(+((s.widths[i - 1] ?? 1) + ((s.widths[i] ?? 1) - (s.widths[i - 1] ?? 1)) * t).toFixed(2));
        }
      }
      pts.push(p); if (s.widths) ws.push(s.widths[i] ?? 1);
    });
    const gone = pts.map(hit);
    if (!gone.some(Boolean)) { out.push(s); continue; }
    let start = -1;
    for (let i = 0; i <= pts.length; i++) {
      if (i < pts.length && !gone[i]) { if (start < 0) start = i; continue; }
      if (start >= 0 && i - start >= 2) out.push({ ...s, id: newId(), points: pts.slice(start, i), ...(s.widths ? { widths: ws.slice(start, i) } : {}) });
      start = -1;
    }
  }
  return out;
}
