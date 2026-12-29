// Builders for dense mechanical surfaces. Everything is collected per material so the SDF stays fast.
import { Model, M, tint, box, cbox, cyl, cap, torus, sphere, ellipsoid, extrude, extrudeX, extrudeY, union, sunion, sub, move, rot, at, rep, polar, tube, hose, rng, lerp, clamp, shell, inter, grow, noise3, fbm, ridged, smooth, disp, poly2, catmull } from './_kit.mjs';
export * from './_kit.mjs';
export class Kit {
  constructor(m, seed) { this.m = m; this.r = rng(seed); this.g = new Map(); }
  add(mat, ...n) { let l = this.g.get(mat); if (!l) this.g.set(mat, l = []); l.push(...n.flat()); return this; }
  flush() { for (const [mat, l] of this.g) this.m.add(union(...l), mat); this.g.clear(); return this; }
}
export function split(x0, y0, x1, y1, mn, r, cb, d = 0) {
  const w = x1 - x0, h = y1 - y0; if ((w < mn * 2 && h < mn * 2) || (d > 2 && r() < 0.10)) return cb(x0, y0, x1, y1, w, h);
  if (h < mn * 2 || (w >= mn * 2 && w > h * (0.7 + 0.6 * r()))) { const m = lerp(x0, x1, 0.3 + 0.4 * r()); split(x0, y0, m, y1, mn, r, cb, d + 1); split(m, y0, x1, y1, mn, r, cb, d + 1); }
  else { const m = lerp(y0, y1, 0.3 + 0.4 * r()); split(x0, y0, x1, m, mn, r, cb, d + 1); split(x0, m, x1, y1, mn, r, cb, d + 1); }
}
// materials used on decks
export const D = {
  hull: { c: [0.17, 0.19, 0.225], m: 0.8, r: 0.44, l: 0, v: 0.14 }, hull2: { c: [0.105, 0.12, 0.145], m: 0.85, r: 0.4, l: 0, v: 0.14 }, pale: { c: [0.33, 0.35, 0.38], m: 0.55, r: 0.45, l: 0, v: 0.12 }, mech: { c: [0.10, 0.105, 0.12], m: 0.88, r: 0.46, l: 1, v: 0.16 }, pipe: { c: [0.20, 0.19, 0.18], m: 0.95, r: 0.34, l: 7, v: 0.16 }, brass: { c: [0.42, 0.27, 0.11], m: 1, r: 0.36, l: 5, v: 0.16 },
  dark: { c: [0.03, 0.032, 0.038], m: 0.6, r: 0.5, l: 1, v: 0.1 }, hazard: { c: [0.55, 0.30, 0.03], m: 0.2, r: 0.5, l: 5, v: 0.16 }, cyan: { c: [0.10, 0.75, 1.0], e: 2.0, r: 0.4, l: 7, v: 0 }, amber: { c: [1.0, 0.42, 0.08], e: 2.0, r: 0.4, l: 7, v: 0 }, amberB: { c: [1.0, 0.42, 0.08], e: 3.5, r: 0.4, l: 7, v: 0, k: 3 }, redB: { c: [1.0, 0.07, 0.04], e: 4, r: 0.4, l: 7, v: 0, k: 3 },
};
// fill a rectangle of the xy plane (surface at height z, facing +z) with plates, vents, pipes, hatches
export function deck(K, x0, y0, x1, y1, z, { mn = 0.55, hi = 0.28, lights = 0.05, mats = [D.hull, D.hull2, D.pale, D.mech], w = [5, 3, 1, 3], pipes = 0.16, glow = D.cyan, q = 1 } = {}) {
  const r = K.r, sum = w.reduce((a, b) => a + b), pick = () => { let t = r() * sum; for (let i = 0; i < w.length; i++) { t -= w[i]; if (t < 0) return mats[i]; } return mats[0]; };
  split(x0, y0, x1, y1, mn, r, (a, b, c, d, W, H) => {
    const g = 0.022 * q, cx = (a + c) / 2, cy = (b + d) / 2, hx = W / 2 - g, hy = H / 2 - g, t = r(), h = 0.05 + hi * r() * r() + 0.02; if (hx < 0.05 || hy < 0.05) return;
    if (t < pipes && Math.min(W, H) > 0.35) { // pipe bundle
      const al = W > H, n = Math.max(2, Math.floor((al ? H : W) / ((0.17 + 0.08 * r()) * q))), s = (al ? H : W) / n, R = s * 0.40; K.add(D.dark, box(cx, cy, z, hx, hy, 0.03));
      for (let i = 0; i < n; i++) { const o = (i + 0.5) * s; K.add(i % 3 === 1 ? D.brass : D.pipe, al ? cyl(cx, b + o, z + R * 0.7, 'x', R, hx, 0.02) : cyl(a + o, cy, z + R * 0.7, 'y', R, hy, 0.02)); }
      const cl = al ? box(cx + (r() - .5) * hx, cy, z + R * .8, .05, hy * .96, R * 1.0, .015) : box(cx, cy + (r() - .5) * hy, z + R * .8, hx * .96, .05, R * 1.0, .015); K.add(D.hull2, cl); return;
    }
    if (t < pipes + 0.10 && Math.min(W, H) > 0.5) { // round hatch or fan
      const R = Math.min(hx, hy) * 0.86; K.add(D.hull2, cbox(cx, cy, z + .03, hx, hy, .05, .03)); K.add(D.pipe, torus(cx, cy, z + .09, 'z', R * .86, R * .11)); if (r() < .55) { K.add(D.dark, cyl(cx, cy, z + .05, 'z', R * .75, .05)); K.add(D.hull, move(polar(rot(box(R * .4, 0, 0, R * .36, R * .11, .015, .008), 28, 0, 0), 7, 'z'), cx, cy, z + .12), cyl(cx, cy, z + .11, 'z', R * .18, .06, .03)); } else { K.add(D.hull, cyl(cx, cy, z + .07, 'z', R * .72, .07, .04)); K.add(D.pipe, move(polar(cyl(R * .52, 0, 0, 'z', R * .07, .03, .01), 8, 'z'), cx, cy, z + .145)); } return;
    }
    if (t < pipes + 0.20 && Math.min(W, H) > 0.45) { // louvred vent
      K.add(D.hull2, sub(cbox(cx, cy, z + h / 2, hx, hy, h / 2 + .02, .03), box(cx, cy, z + h, hx - .07, hy - .07, h * .8 + .02))); const al = W > H, L = (al ? hx : hy) - .09, n = Math.max(2, Math.round(L * 2 / (.21 * q))), sw = 2 * L / n; const sl = []; for (let i = 0; i < n; i++) { const o = -L + (i + .5) * sw; sl.push(al ? cbox(cx + o, cy, z + h * .55 + .02, sw * .29, hy - .07, h * .30 + .03, .02 * q) : cbox(cx, cy + o, z + h * .55 + .02, hx - .07, sw * .29, h * .30 + .03, .02 * q)); } K.add(D.pipe, sl); if (r() < .30 && Math.max(W, H) < 1.7) K.add(glow, box(cx, cy, z + .05, hx - .10, hy - .10, .02)); return;
    }
    const mat = pick(); K.add(mat, cbox(cx, cy, z + h / 2 - .02, hx, hy, h / 2 + .02, Math.min(.045, h * .6)));
    if (r() < .5 && Math.min(W, H) > .5) { // second layer
      const sx = hx * (.35 + .4 * r()), sy = hy * (.35 + .4 * r()), ox = (r() - .5) * (hx - sx), oy = (r() - .5) * (hy - sy), h2 = .04 + .16 * r() * hi / .28; K.add(pick(), cbox(cx + ox, cy + oy, z + h + h2 / 2 - .01, sx, sy, h2 / 2 + .01, .025)); if (r() < .4) K.add(D.pipe, cyl(cx + ox, cy + oy, z + h + h2, 'z', Math.min(sx, sy) * .4, .05, .015));
    }
    if (r() < lights) { const al = W > H; K.add(glow, al ? box(cx, cy + hy * .6, z + h + .02 * q, hx * .55, .052 * q, .06 * q) : box(cx + hx * .6, cy, z + h + .02 * q, .052 * q, hy * .55, .06 * q)); }
  });
}
// same on a vertical face: plane y = y0 facing -y, spanning x and z. Built flat, then stood up.
export function wallFace(K, x0, z0, x1, z1, y0, opt) { const T = new Kit(K.m, 1); T.r = K.r; deck(T, x0, z0, x1, z1, 0, opt); for (const [mat, l] of T.g) K.add(mat, l.map(n => at(n, 0, y0, 0, 90, 0, 0))); }
