// Level collision field: a 2D signed distance grid assembled from the same cross-sections the scenery models were cut from.
import { floor, ceil, min, max, cos, sin, hypot, clamp } from '../core/math.js';
const G = 0.125, Y0 = -12, H = 193;
export class Terrain {
  constructor(x0, x1) { this.x0 = x0; this.w = ceil((x1 - x0) / G) + 1; this.d = new Float32Array(this.w * H).fill(3); this.dyn = []; }
  // p: { x, y, rot, s } placed piece, sl: slice of its model
  stamp(p, sl) {
    const s = p.s || 1, c = cos(p.rot || 0), n = sin(p.rot || 0), cx = [], cy = []; for (let i = 0; i < 4; i++) { const u = (sl.x0 + (i & 1 ? (sl.w - 1) * sl.r : 0)) * s, v = (sl.y0 + (i & 2 ? (sl.h - 1) * sl.r : 0)) * s; cx.push(p.x + u * c - v * n); cy.push(p.y + u * n + v * c); }
    const i0 = max(0, floor((min(...cx) - this.x0) / G)), i1 = min(this.w - 1, ceil((max(...cx) - this.x0) / G)), j0 = max(0, floor((min(...cy) - Y0) / G)), j1 = min(H - 1, ceil((max(...cy) - Y0) / G));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const X = this.x0 + i * G - p.x, Y = Y0 + j * G - p.y, u = ((X * c + Y * n) / s - sl.x0) / sl.r, v = ((-X * n + Y * c) / s - sl.y0) / sl.r, a = floor(u), b = floor(v); if (a < 0 || b < 0 || a >= sl.w - 1 || b >= sl.h - 1) continue;
      const fu = u - a, fv = v - b, q = b * sl.w + a, D = sl.d, d = ((D[q] * (1 - fu) + D[q + 1] * fu) * (1 - fv) + (D[q + sl.w] * (1 - fu) + D[q + sl.w + 1] * fu) * fv) / 40 * s, k = j * this.w + i; if (d < this.d[k]) this.d[k] = d;
    }
  }
  stat(x, y) {
    const u = (x - this.x0) / G, v = (y - Y0) / G, i = floor(u), j = floor(v); if (i < 0 || i >= this.w - 1) return 3; const jj = clamp(j, 0, H - 2), a = u - i, b = clamp(v - jj, 0, 1), k = jj * this.w + i, D = this.d;
    return (D[k] * (1 - a) + D[k + 1] * a) * (1 - b) + (D[k + this.w] * (1 - a) + D[k + this.w + 1] * a) * b;
  }
  dist(x, y) { let d = this.stat(x, y); for (const b of this.dyn) { const qx = Math.abs(x - b.x) - b.hx, qy = Math.abs(y - b.y) - b.hy, q = hypot(max(qx, 0), max(qy, 0)) + min(max(qx, qy), 0); if (q < d) d = q; } return d; }
  normal(x, y) { const e = 0.12, nx = this.dist(x + e, y) - this.dist(x - e, y), ny = this.dist(x, y + e) - this.dist(x, y - e), l = hypot(nx, ny); return l > 1e-5 ? [nx / l, ny / l] : [0, 0]; }
  // walk from y = 0 (or a given start) towards a side until the wall is reached
  surface(x, side, from = 0) { let y = from; for (let i = 0; i < 200; i++) { const d = this.dist(x, y); if (d < 0.02) break; y += side * max(d * 0.8, 0.02); if (Math.abs(y) > 11.5) return null; } const n = this.normal(x, y); return { x, y, nx: n[0], ny: n[1] }; }
}
