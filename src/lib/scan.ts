/** 종이 스캔: 사진 속 종이 네 모서리를 찾고, 반듯한 직사각형으로 펴요. DOM 없이 돌아가는 순수 함수만 둬요. */
export type Pt = [number, number];
export type Quad = [Pt, Pt, Pt, Pt]; // 왼쪽 위, 오른쪽 위, 오른쪽 아래, 왼쪽 아래 (0~1 비율)
export type Rgba = { data: Uint8ClampedArray | Uint8Array; width: number; height: number };

export const defaultQuad = (): Quad => [[.08, .08], [.92, .08], [.92, .92], [.08, .92]];

const area = (q: Pt[]) => { let s = 0; for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length]; s += a[0] * b[1] - b[0] * a[1]; } return Math.abs(s) / 2; };
const cross = (o: Pt, a: Pt, b: Pt) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
function hull(pts: Pt[]): Pt[] {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]); if (p.length < 3) return p;
  const lo: Pt[] = [], up: Pt[] = [];
  for (const q of p) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  return [...lo.slice(0, -1), ...up.slice(0, -1)];
}
/** 모서리 넷을 왼쪽 위부터 시계 방향으로 맞춰요. */
export function orderQuad(pts: Pt[]): Quad {
  const s = pts.map(p => p[0] + p[1]), d = pts.map(p => p[0] - p[1]);
  const tl = pts[s.indexOf(Math.min(...s))], br = pts[s.indexOf(Math.max(...s))], tr = pts[d.indexOf(Math.max(...d))], bl = pts[d.indexOf(Math.min(...d))];
  const q: Quad = [tl, tr, br, bl];
  if (new Set(q).size === 4) return q;
  const cx = pts.reduce((a, p) => a + p[0], 0) / 4, cy = pts.reduce((a, p) => a + p[1], 0) / 4;
  const byAngle = [...pts].sort((a, b) => Math.atan2(a[1] - cy, a[0] - cx) - Math.atan2(b[1] - cy, b[0] - cx));
  const start = byAngle.reduce((bi, p, i) => p[0] + p[1] < byAngle[bi][0] + byAngle[bi][1] ? i : bi, 0);
  return [0, 1, 2, 3].map(i => byAngle[(start + i) % 4]) as Quad;
}
/** 볼록 껍질 안에서 넓이가 가장 큰 사각형을 골라요. */
function biggestQuad(h: Pt[]): Pt[] {
  if (h.length <= 4) return h;
  const n = h.length; let idx = [0, Math.floor(n / 4), Math.floor(n / 2), Math.floor(3 * n / 4)];
  const sx = h.map(p => p[0] + p[1]), dx = h.map(p => p[0] - p[1]);
  const pick = [sx.indexOf(Math.min(...sx)), dx.indexOf(Math.max(...dx)), sx.indexOf(Math.max(...sx)), dx.indexOf(Math.min(...dx))];
  if (new Set(pick).size === 4) idx = pick.sort((a, b) => a - b);
  let best = area(idx.map(i => h[i]));
  for (let round = 0; round < 8; round++) {
    let moved = false;
    for (let k = 0; k < 4; k++) for (let j = 0; j < n; j++) {
      if (idx.includes(j)) continue; const next = [...idx]; next[k] = j; next.sort((a, b) => a - b);
      const a = area(next.map(i => h[i])); if (a > best + 1e-9) { best = a; idx = next; moved = true; }
    }
    if (!moved) break;
  }
  return idx.map(i => h[i]);
}
/** 사진에서 종이를 찾아 네 모서리를 0~1 비율로 돌려줘요. 못 찾으면 null. */
export function detectPaper(img: Rgba): Quad | null {
  const { width: W, height: H, data } = img; const n = W * H; if (n < 64) return null;
  const g = new Float32Array(n);
  for (let i = 0; i < n; i++) g[i] = .299 * data[i * 4] + .587 * data[i * 4 + 1] + .114 * data[i * 4 + 2];
  // 3x3 흐리게
  const b = new Float32Array(n);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0, c = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < W && yy < H) { s += g[yy * W + xx]; c++; } } b[y * W + x] = s / c; }
  // Otsu 문턱값
  const hist = new Array(256).fill(0); for (let i = 0; i < n; i++) hist[Math.min(255, Math.round(b[i]))]++;
  let sum = 0; for (let i = 0; i < 256; i++) sum += i * hist[i];
  let wB = 0, sB = 0, best = -1, th = 128;
  for (let i = 0; i < 256; i++) { wB += hist[i]; if (!wB) continue; const wF = n - wB; if (!wF) break; sB += i * hist[i]; const mB = sB / wB, mF = (sum - sB) / wF; const v = wB * wF * (mB - mF) ** 2; if (v > best) { best = v; th = i; } }
  const bright = new Uint8Array(n); for (let i = 0; i < n; i++) bright[i] = b[i] > th ? 1 : 0;
  // 가운데 영역이 속한 쪽(밝음/어두움)을 종이로 보고, 가운데에서 이어진 덩어리를 찾아요
  let votes = 0; for (let y = Math.floor(H * .4); y < H * .6; y++) for (let x = Math.floor(W * .4); x < W * .6; x++) votes += bright[y * W + x] ? 1 : -1;
  const want = votes >= 0 ? 1 : 0;
  let seed = -1, bestD = Infinity;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (bright[y * W + x] === want) { const d = (x - W / 2) ** 2 + (y - H / 2) ** 2; if (d < bestD) { bestD = d; seed = y * W + x; } }
  if (seed < 0) return null;
  const seen = new Uint8Array(n), stack = [seed]; seen[seed] = 1; const edge: Pt[] = []; let count = 0;
  while (stack.length) {
    const i = stack.pop()!; count++; const x = i % W, y = (i - x) / W; let border = x === 0 || y === 0 || x === W - 1 || y === H - 1;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; const j = yy * W + xx; if (bright[j] !== want) { border = true; continue; } if (!seen[j]) { seen[j] = 1; stack.push(j); } }
    if (border) edge.push([x, y]);
  }
  const ratio = count / n; if (ratio < .12 || ratio > .97) return null;
  const quad = biggestQuad(hull(edge)); if (quad.length < 4) return null;
  const q = orderQuad(quad.map(([x, y]) => [x / (W - 1), y / (H - 1)] as Pt));
  if (area(q) < .1) return null;
  return q;
}
/** 단위 사각형을 사각형 q로 옮기는 호모그래피(3x3, 마지막 1). */
export function homography(q: Quad): number[] {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q;
  const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
  const den = dx1 * dy2 - dx2 * dy1 || 1e-9;
  const g = (dx3 * dy2 - dx2 * dy3) / den, h = (dx1 * dy3 - dx3 * dy1) / den;
  return [x1 - x0 + g * x1, x3 - x0 + h * x3, x0, y1 - y0 + g * y1, y3 - y0 + h * y3, y0, g, h, 1];
}
export const mapPoint = (m: number[], u: number, v: number): Pt => { const w = m[6] * u + m[7] * v + 1; return [(m[0] * u + m[1] * v + m[2]) / w, (m[3] * u + m[4] * v + m[5]) / w]; };
/** 사각형 q(0~1 비율) 안의 종이를 outW×outH 직사각형으로 펴고, 종이 바탕이 하얗게 보이도록 살짝 밝혀요. */
export function warpPaper(src: Rgba, q: Quad, outW: number, outH: number, clean = true): Uint8ClampedArray {
  const { width: W, height: H, data } = src; const out = new Uint8ClampedArray(outW * outH * 4);
  const m = homography(q.map(([x, y]) => [x * (W - 1), y * (H - 1)]) as Quad);
  for (let y = 0; y < outH; y++) { const v = outH > 1 ? y / (outH - 1) : 0; for (let x = 0; x < outW; x++) {
    const u = outW > 1 ? x / (outW - 1) : 0; let [sx, sy] = mapPoint(m, u, v); sx = Math.max(0, Math.min(W - 1, sx)); sy = Math.max(0, Math.min(H - 1, sy));
    const x0 = Math.floor(sx), y0 = Math.floor(sy), x1 = Math.min(W - 1, x0 + 1), y1 = Math.min(H - 1, y0 + 1), fx = sx - x0, fy = sy - y0; const o = (y * outW + x) * 4;
    for (let c = 0; c < 3; c++) { const a = data[(y0 * W + x0) * 4 + c], b = data[(y0 * W + x1) * 4 + c], d = data[(y1 * W + x0) * 4 + c], e = data[(y1 * W + x1) * 4 + c]; out[o + c] = (a * (1 - fx) + b * fx) * (1 - fy) + (d * (1 - fx) + e * fx) * fy; }
    out[o + 3] = 255;
  } }
  if (clean) cleanPaper(out);
  return out;
}
/** 밝은 종이색을 하얗게 맞추고 대비를 조금 올려요. */
export function cleanPaper(px: Uint8ClampedArray) {
  const n = px.length / 4; const hist = new Array(256).fill(0);
  for (let i = 0; i < n; i++) hist[Math.round(.299 * px[i * 4] + .587 * px[i * 4 + 1] + .114 * px[i * 4 + 2])]++;
  const at = (p: number) => { let c = 0; for (let i = 0; i < 256; i++) { c += hist[i]; if (c >= n * p) return i; } return 255; };
  const hi = Math.max(60, at(.9)), lo = Math.max(0, Math.min(at(.02), hi - 80));
  const wb = [0, 1, 2].map(c => { let s = 0, k = 0; for (let i = 0; i < n; i++) { const l = .299 * px[i * 4] + .587 * px[i * 4 + 1] + .114 * px[i * 4 + 2]; if (l >= hi - 8) { s += px[i * 4 + c]; k++; } } return k ? s / k : 255; });
  const avg = (wb[0] + wb[1] + wb[2]) / 3;
  for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) {
    const v = px[i * 4 + c] * (avg / (wb[c] || 1)); const t = Math.max(0, Math.min(1, (v - lo * .6) / (hi - lo * .6)));
    px[i * 4 + c] = Math.round(255 * Math.pow(t, 1.08) * .985 + 3);
  }
}
/** 3:4 페이지에 object-fit:cover로 깔린 w×h 이미지에서, 페이지 위 (px,py)(0~1)가 가리키는 이미지 속 위치(0~1). */
export function coverPoint(px: number, py: number, w: number, h: number, boxW = 3, boxH = 4): Pt {
  const s = Math.max(boxW / w, boxH / h);
  return [Math.max(0, Math.min(1, ((px - .5) * boxW / s + w / 2) / w)), Math.max(0, Math.min(1, ((py - .5) * boxH / s + h / 2) / h))];
}
/** 배경을 지운 이미지(alpha)에서 (u,v)를 누른 곳과 이어진 피사체만 남기는 마스크. 근처에 피사체가 없으면 null. */
export function subjectMask(alpha: ArrayLike<number>, W: number, H: number, u: number, v: number, reach = .12): Uint8Array | null {
  const on = (i: number) => alpha[i] > 40; const cx = Math.round(u * (W - 1)), cy = Math.round(v * (H - 1)); const r = Math.max(2, Math.round(reach * Math.max(W, H)));
  let seed = -1, best = Infinity;
  for (let y = Math.max(0, cy - r); y <= Math.min(H - 1, cy + r); y++) for (let x = Math.max(0, cx - r); x <= Math.min(W - 1, cx + r); x++) { const d = (x - cx) ** 2 + (y - cy) ** 2; if (d < best && d <= r * r && on(y * W + x)) { best = d; seed = y * W + x; } }
  if (seed < 0) return null;
  const mask = new Uint8Array(W * H), stack = [seed]; mask[seed] = 1;
  while (stack.length) { const i = stack.pop()!; const x = i % W, y = (i - x) / W;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; const j = yy * W + xx; if (!mask[j] && on(j)) { mask[j] = 1; stack.push(j); } } }
  return mask;
}
/** coverPoint의 반대: 이미지 속 위치(0~1)가 3:4 페이지 위 어디(0~1)인지. */
export function pagePoint(u: number, v: number, w: number, h: number, boxW = 3, boxH = 4): Pt {
  const s = Math.max(boxW / w, boxH / h);
  return [((u * w - w / 2) * s / boxW) + .5, ((v * h - h / 2) * s / boxH) + .5];
}
/** 마스크를 r픽셀만큼 넓혀요. */
export function dilate(mask: Uint8Array, W: number, H: number, r: number): Uint8Array {
  let cur = mask;
  for (let k = 0; k < r; k++) { const next = new Uint8Array(cur); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (cur[i]) continue; if ((x > 0 && cur[i - 1]) || (x < W - 1 && cur[i + 1]) || (y > 0 && cur[i - W]) || (y < H - 1 && cur[i + W])) next[i] = 1; } cur = next; }
  return cur;
}
/** 배경 제거를 기다리는 동안 보여줄 대략의 테두리. 종이색과 다른 부분 중 (u,v)와 이어진 덩어리를 찾아, 가운데에서 빛살을 쏴 만든 다각형(0~1)을 돌려줘요. */
export function roughOutline(img: Rgba, u: number, v: number, rays = 72): Pt[] | null {
  const { width: W, height: H, data } = img; const n = W * H; if (n < 64) return null;
  const ch = [0, 1, 2].map(c => { const h = new Array(256).fill(0); for (let i = 0; i < n; i++) h[data[i * 4 + c]]++; let k = 0; for (let i = 0; i < 256; i++) { k += h[i]; if (k >= n / 2) return i; } return 255; });
  const dist = new Float32Array(n); for (let i = 0; i < n; i++) dist[i] = Math.abs(data[i * 4] - ch[0]) + Math.abs(data[i * 4 + 1] - ch[1]) + Math.abs(data[i * 4 + 2] - ch[2]);
  let on = new Uint8Array(n); for (let i = 0; i < n; i++) on[i] = dist[i] > 60 ? 1 : 0;
  on = dilate(on, W, H, 2) as Uint8Array<ArrayBuffer>;
  const mask = subjectMask(on.map(x => x * 255), W, H, u, v, .1); if (!mask) return null;
  let cx = 0, cy = 0, cnt = 0; for (let i = 0; i < n; i++) if (mask[i]) { const x = i % W; cx += x; cy += (i - x) / W; cnt++; }
  if (cnt < 12 || cnt > n * .8) return null; cx /= cnt; cy /= cnt;
  const R = Math.hypot(W, H); const pts: Pt[] = [];
  for (let k = 0; k < rays; k++) { const a = k / rays * Math.PI * 2, dx = Math.cos(a), dy = Math.sin(a); let far = 0;
    for (let r = 0; r < R; r += .75) { const x = Math.round(cx + dx * r), y = Math.round(cy + dy * r); if (x < 0 || y < 0 || x >= W || y >= H) break; if (mask[y * W + x]) far = r; }
    pts.push([cx + dx * far, cy + dy * far]); }
  const smooth = pts.map((_, i) => { const a = pts[(i + rays - 1) % rays], b = pts[i], c = pts[(i + 1) % rays]; return [(a[0] + 2 * b[0] + c[0]) / 4 / (W - 1), (a[1] + 2 * b[1] + c[1]) / 4 / (H - 1)] as Pt; });
  return smooth;
}
