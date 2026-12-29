import { Model, M, D, Kit, tint, deck, wallFace, box, cbox, cyl, cap, torus, sphere, ellipsoid, extrudeX, extrudeY, extrude, union, sunion, sub, inter, move, rot, at, rep, polar, tube, hose, rng, lerp, clamp, shell, noise3, fbm, ridged, smooth, disp, grow, smax, smin, hash1, mirX } from './_greeble.mjs';
// Wall modules: the lip sits at y = 0 (corridor on the -y side), the mass runs to y = 9, depth goes down to z = -8.
const RES = 0.052, OPT = { res: RES, ao: 1.7, err: 0.3, maxLen: 18, slice: 0.1, tex: 0.42, lip: 1.4, aoKeep: 0.13, aoMin: 0.08 };
const LIP = [[1.2, 1.12], [.46, 1.06], [.12, .74], [0, .36], [0, -.34], [.16, -.72], [.62, -1.05], [1.2, -1.1]];
function mechBase(K, L, { ledges = true, seg = [1.75, 1.75], pad = .03, lipMat = D.pale } = {}) {
  const h = L / 2; K.add(D.hull2, box(0, 5.0, -.02, h, 4.2, 1.02)); K.add(D.mech, box(0, 5.2, -4.6, h, 4.0, 3.8));
  let x = -h; let i = 0; while (x < h - .01) { const w = Math.min(seg[i++ % seg.length], h - x); K.add(lipMat, extrudeX(LIP, x + pad, x + w - pad, { bevel: .06 })); x += w; }
  K.add(D.dark, extrudeX(LIP.map(([a, b]) => [a + .07, b * .93]), -h, h));
  if (ledges) { K.add(D.hull2, cbox(0, 1.5, -4.7, h, 1.7, .28, .08)); K.add(D.hull, cbox(0, 1.0, -7.7, h, 2.6, .35, .08)); }
}
const M7 = 7;
export const models = {
  // heavy armour plates with a running light
  w_plate: () => {
    const m = new Model('w_plate', OPT), K = new Kit(m, 11); mechBase(K, M7);
    deck(K, -3.5, 1.05, 3.5, 9.1, 1.0, { mn: .75, hi: .42, lights: .10, pipes: .10 }); wallFace(K, -3.5, -4.4, 3.5, -1.15, 1.18, { mn: .6, hi: .35, pipes: .3, lights: .12, glow: D.amber }); wallFace(K, -3.5, -7.4, 3.5, -5.0, 1.18, { mn: .7, hi: .4, pipes: .3 }); deck(K, -3.5, -.15, 3.5, 1.2, -4.45, { mn: .5, hi: .3, pipes: .3, lights: .2, glow: D.amber }); deck(K, -3.5, -1.55, 3.5, 1.2, -7.38, { mn: .55, hi: .35, pipes: .25 });
    K.add(D.cyan, box(0, .015, .06, 3.44, .03, .045)); K.add(D.hull, ...[-2.6, -.9, .9, 2.6].map(x => cbox(x, .30, 1.02, .34, .36, .16, .07))); K.flush(); m.cut(rep(box(0, .02, -.55, .16, .09, .05), 'x', .44, -7, 7), D.dark); return m;
  },
  // pipe run along the edge
  w_pipe: () => {
    const m = new Model('w_pipe', OPT), K = new Kit(m, 23); mechBase(K, M7, { lipMat: D.hull, seg: [1.2, 2.3, 1.5, 2] });
    deck(K, -3.5, 1.9, 3.5, 9.1, 1.0, { mn: .7, hi: .5, pipes: .26, lights: .08, glow: D.amber }); const p = (y, z, r, mat) => K.add(mat, cyl(0, y, z, 'x', r, 3.5)); p(.78, 1.22, .30, D.pipe); p(1.42, 1.16, .24, D.brass); p(.34, .98, .13, D.pipe);
    for (const x of [-2.9, -1.1, .75, 2.5]) { K.add(D.hull2, torus(x, .78, 1.22, 'x', .31, .055), torus(x + .13, .78, 1.22, 'x', .31, .055), torus(x + .3, 1.42, 1.16, 'x', .25, .045)); K.add(D.hull, cbox(x + .5, 1.05, 1.0, .10, .75, .30, .05)); }
    for (const x of [-2.2, -.25, 1.6]) K.add(D.pipe, tube([[x, .78, 1.22, .17], [x + .1, .15, .95, .17], [x + .12, .22, .1, .17], [x + .1, .55, -1.2, .17], [x, .8, -3.2, .17], [x, .9, -5.2, .17]], 6)); K.add(D.brass, tube([[2.9, 1.42, 1.1, .12], [3.0, .2, .8, .12], [3.0, .1, -.4, .12], [2.9, .6, -1.6, .12], [2.6, .8, -4.6, .12]], 6));
    wallFace(K, -3.5, -4.4, 3.5, -1.15, 1.18, { mn: .6, hi: .4, pipes: .4 }); wallFace(K, -3.5, -7.4, 3.5, -5.0, 1.18, { mn: .7, hi: .4, pipes: .3 }); deck(K, -3.5, -.15, 3.5, 1.2, -4.45, { mn: .5, hi: .4, pipes: .4 }); deck(K, -3.5, -1.55, 3.5, 1.2, -7.38, { mn: .55, hi: .4, pipes: .3, lights: .2, glow: D.amber });
    K.add(D.amberB, ...[-1.7, 1.1, 2.9].map(x => box(x, .02, .2, .09, .05, .09, .03))); K.flush(); return m;
  },
  // cooling stacks and glowing louvres
  w_vent: () => {
    const m = new Model('w_vent', OPT), K = new Kit(m, 37); mechBase(K, M7, { seg: [3.5], lipMat: D.hull }); deck(K, -3.5, 4.3, 3.5, 9.1, 1.0, { mn: .7, hi: .45, pipes: .2 });
    for (const x of [-1.75, 1.75]) { K.add(D.hull2, cyl(x, 2.75, .95, 'z', 1.52, .42, .1)); K.add(D.pale, move(torus(0, 0, 0, 'z', 1.34, .17), x, 2.75, 1.4)); K.add(D.dark, cyl(x, 2.75, 1.05, 'z', 1.25, .30)); K.add(D.hull, move(polar(rot(cbox(.72, 0, 0, .52, .20, .03, .02), 34, 0, 0), 9, 'z'), x, 2.75, 1.36), cyl(x, 2.75, 1.38, 'z', .30, .16, .08)); K.add(D.amber, torus(x, 2.75, 1.32, 'z', 1.0, .028)); K.add(D.pipe, move(polar(cyl(1.5, 0, 0, 'z', .07, .1, .02), 12, 'z'), x, 2.75, 1.36)); }
    const sl = []; for (let i = 0; i < 15; i++) sl.push(at(box(0, 0, 0, .05, .26, .34, .02), -3.08 + i * .44, .26, .02, 0, 24, 0)); K.add(D.pale, sl); K.add(D.amber, box(0, .32, 0, 3.3, .06, .26)); K.add(D.hull2, cbox(0, 1.2, 1.12, 3.5, .16, .16, .05));
    wallFace(K, -3.5, -4.4, 3.5, -1.15, 1.18, { mn: .7, hi: .4, pipes: .2, lights: .2, glow: D.amber }); wallFace(K, -3.5, -7.4, 3.5, -5.0, 1.18, { mn: .7, hi: .4 }); deck(K, -3.5, -.15, 3.5, 1.2, -4.45, { mn: .5, hi: .3 }); deck(K, -3.5, -1.55, 3.5, 1.2, -7.38, { mn: .55, hi: .35 }); K.flush(); return m;
  },
  // giant structural rib reaching down into the trench
  w_butt: () => {
    const m = new Model('w_butt', OPT), K = new Kit(m, 41); mechBase(K, M7, { seg: [2.2, 2.6, 2.2], lipMat: D.hull }); deck(K, -3.5, 1.05, -1.05, 9.1, 1.0, { mn: .65, hi: .4, lights: .1 }); deck(K, 1.05, 1.05, 3.5, 9.1, 1.0, { mn: .65, hi: .4, lights: .1 });
    const prof = [[9, 1.9], [1.3, 1.9], [.0, 1.5], [-.55, .75], [-.62, -.2], [-.35, -1.1], [.1, -2.2], [-.3, -4.2], [-1.4, -6.2], [-2.6, -8], [.6, -8], [.9, -5], [1.4, -2.6], [2, -.6], [9, -.4]]; K.add(D.pale, extrudeX(prof, -.92, -.30, { bevel: .1 }), extrudeX(prof, .30, .92, { bevel: .1 })); K.add(D.hull2, extrudeX(prof.map(([a, b]) => [a + .16, b - .12]), -.4, .4));
    for (let i = 0; i < 6; i++) K.add(D.pipe, cyl(0, 1.6 + i * 1.25, 1.86, 'z', .24, .10, .03), torus(0, 1.6 + i * 1.25, 1.93, 'z', .27, .045)); for (const [y, z] of [[-.5, .5], [-.5, -.6], [-.1, 1.42]]) K.add(D.brass, cyl(0, y + .1, z, 'x', .13, 1.02, .03)); K.add(D.redB, box(-.61, -.60, .1, .07, .04, .20, .02), box(.61, -.60, .1, .07, .04, .20, .02));
    wallFace(K, -3.5, -7.4, 3.5, -1.15, 1.18, { mn: .7, hi: .45, pipes: .25, lights: .1 }); deck(K, -3.5, -.15, 3.5, 1.2, -4.45, { mn: .5, hi: .3 }); deck(K, -3.5, -1.55, 3.5, 1.2, -7.38, { mn: .55, hi: .35, pipes: .3 }); K.flush(); return m;
  },
  // machine being digested by bone: the transition piece
  w_bone: () => {
    const m = new Model('w_bone', { ...OPT, wear: .3, dirt: .9 }), K = new Kit(m, 53); mechBase(K, M7, { seg: [1.4, 2.1], lipMat: D.hull2, ledges: false }); deck(K, -3.5, 2.6, 3.5, 9.1, .98, { mn: .7, hi: .45, pipes: .3 }); wallFace(K, -3.5, -7.8, 3.5, -1.15, 1.18, { mn: .7, hi: .5, pipes: .45 }); K.flush();
    const BO = { ...M.bone, c: [.50, .43, .33] }, r = rng(5), ribs = []; for (let i = 0; i < 6; i++) { const x = -3.0 + i * 1.2 + (r() - .5) * .25, s = .85 + .3 * r(); ribs.push(tube([[x + .25, 4.6 + r(), 1.25, .10 * s], [x + .12, 3.0, 1.75, .20 * s], [x, 1.35, 1.68, .27 * s], [x, .18, 1.08, .30 * s], [x + .04, -.22, .1, .27 * s], [x + .1, .05, -1.1, .24 * s], [x + .16, .55, -2.6, .21 * s], [x + .1, .35, -4.4, .17 * s], [x, -.7, -6.4, .11 * s]], 6)); }
    m.add(sunion(.12, ...ribs), BO, .10); m.add(union(hose([[-3.6, .75, 1.30, .22], [-1.8, .9, 1.42, .22], [0, .72, 1.32, .22], [1.8, .95, 1.44, .22], [3.6, .75, 1.30, .22]], 22, .03), hose([[-3.6, 1.9, 1.30, .28], [-1.2, 1.75, 1.34, .28], [1.2, 2.0, 1.36, .28], [3.6, 1.9, 1.30, .28]], 18, .035), hose([[-3.6, .42, -.8, .16], [-1.2, .5, -1.0, .16], [1.2, .38, -.8, .16], [3.6, .42, -.9, .16]], 26, .025)), M.hoseM); m.add(sunion(.2, ...Array.from({ length: 7 }, (_, i) => ellipsoid(-3 + i, 3.5 + .3 * Math.sin(i * 2), 1.35, .42, .5, .34))), BO, .15); return m;
  },
  // ribcage wall: flesh stretched over bone
  w_rib: () => {
    const m = new Model('w_rib', { ...OPT, wear: .35, dirt: 1.0, lip: 1.7, maxLen: 14 }); const FL = { ...M.flesh, c: [.30, .045, .07] }, BO = { ...M.bone, c: [.56, .46, .34] };
    const f = (x, y, z) => { const n = fbm(x * .55 + 3, y * .55, z * .5, 3), c = .10 + n * .55 + (z > .5 ? (z - .5) ** 2 * 1.3 : 0) + (z < -.5 ? smooth(-.5, -2.0, z) * .75 - smooth(-2.6, -8, z) * 2.4 : 0), top = 1.15 + .35 * fbm(x * .6, y * .6, 7, 3) + .18 * Math.sin(y * 2.2 + n * 5); return smax(c - y, z - top, .7); }; m.add(inter({ d: (x, y, z) => f(x, y, z) * .72, b: [-3.6, -3, -8, 3.6, 9.2, 2.2] }, box(0, 4.5, -3, 3.6, 4.7, 5)), FL);
    const r = rng(9), ribs = []; for (let i = 0; i < 5; i++) { const x = -2.85 + i * 1.42 + (r() - .5) * .2, s = .9 + .25 * r(); ribs.push(tube([[x + .5, 6.5, 1.30, .10 * s], [x + .3, 4.4, 1.62, .22 * s], [x + .1, 2.4, 1.78, .30 * s], [x, .9, 1.50, .33 * s], [x, .0, .72, .31 * s], [x + .02, -.18, -.2, .28 * s], [x + .06, .25, -1.5, .25 * s], [x + .1, .45, -3.2, .22 * s], [x + .06, -.35, -5.2, .18 * s], [x, -1.6, -7.4, .12 * s]], 6)); } m.add(sunion(.1, ...ribs), BO, .22);
    m.add(union(...[0, 1, 2].map(i => tube([[-3.7, 1.6 + i * 1.5, 1.32, .11], [-1.5, 1.9 + i * 1.4, 1.55, .13], [.6, 1.5 + i * 1.6, 1.40, .10], [3.7, 1.7 + i * 1.5, 1.38, .12]], 8))), { ...M.flesh, c: [.10, .02, .07], r: .18 }, .16); m.add(union(...[-2.1, -.7, .8, 2.2].map((x, i) => sphere(x, .30, -.05 + (i % 2) * .3, .10))), { c: [.35, 1, .55], e: 2.6, r: .3, l: 7, k: 5 }, .04); return m;
  },
  // clutches of glowing eggs
  w_egg: () => {
    const m = new Model('w_egg', { ...OPT, wear: .3, dirt: 1.0, lip: 1.7, maxLen: 14 }); const FL = { ...M.flesh, c: [.25, .04, .085] }; const f = (x, y, z) => { const n = fbm(x * .6 + 13, y * .6, z * .5, 3), c = .14 + n * .6 + (z > .5 ? (z - .5) ** 2 * 1.2 : 0) + (z < -.5 ? smooth(-.5, -2.0, z) * .7 - smooth(-2.6, -8, z) * 2.6 : 0), top = 1.05 + .4 * fbm(x * .7, y * .7, 3, 3); return smax(c - y, z - top, .7); }; m.add(inter({ d: (x, y, z) => f(x, y, z) * .72, b: [-3.6, -3, -8, 3.6, 9.2, 2.2] }, box(0, 4.5, -3, 3.6, 4.7, 5)), FL);
    const r = rng(31), E = [], S = []; for (let i = 0; i < 34; i++) { const a = r() * 6.28, d = Math.sqrt(r()), k = i % 3, cx = [-2.1, .5, 2.4][k], cy = [1.9, 1.2, 3.0][k], x = cx + Math.cos(a) * d * 1.15, y = cy + Math.sin(a) * d * .95, s = .20 + .17 * r(); E.push(ellipsoid(x, y, 1.18 + .16 * (1 - d) + .1 * r(), s, s, s * 1.35)); } m.add(sunion(.06, ...E), { c: [.50, .30, .10], e: .55, r: .16, l: 4, k: 1, v: .2 }, .16);
    for (let i = 0; i < 9; i++) { const x = -3.2 + i * .8; S.push(tube([[x, .4, 1.0, .12], [x + .1, -.02, .4, .11], [x + .2 * Math.sin(i), -.12, -.5, .09], [x + .1, .35, -1.6, .07], [x, .3, -3.2, .04]], 5)); } m.add(sunion(.1, ...S), { ...M.flesh, c: [.45, .13, .12] }, .2); return m;
  },
  // smooth muscle folds and vertebrae
  w_flesh: () => {
    const m = new Model('w_flesh', { ...OPT, wear: .3, dirt: 1.0, lip: 1.8, maxLen: 14 }); const f = (x, y, z) => { const n = fbm(x * .5 + 23, y * .5, z * .45, 3), fold = .22 * Math.sin(x * 3.3 + 2.2 * n + z * .8), c = .16 + n * .6 + fold * smooth(3, 0, y) + (z > .5 ? (z - .5) ** 2 * 1.2 : 0) + (z < -.5 ? smooth(-.5, -2.2, z) * .8 - smooth(-2.6, -8, z) * 2.6 : 0), top = 1.1 + .3 * fbm(x * .6, y * .6, 5, 3) + .12 * Math.sin(x * 3.3 + 2 * n); return smax(c - y, z - top, .7); }; m.add(inter({ d: (x, y, z) => f(x, y, z) * .62, b: [-3.6, -3, -8, 3.6, 9.2, 2.2] }, box(0, 4.5, -3, 3.6, 4.7, 5)), { ...M.flesh, c: [.33, .05, .06] });
    const V = []; for (let i = 0; i < 8; i++) { const x = -3.15 + i * .9, y = 2.35 + .22 * Math.sin(i * .9); V.push(ellipsoid(x, y, 1.45, .36, .46, .34), cap(x, y - .4, 1.5, x + .12, y - .95, 1.32, .13, .07), cap(x, y + .4, 1.5, x + .12, y + .95, 1.32, .13, .07), cap(x - .05, y, 1.7, x + .22, y, 1.98, .13, .06)); } m.add(sunion(.12, ...V), { ...M.bone, c: [.55, .45, .33] }, .15); m.add(union(...[4.3, 5.6].map((y, i) => hose([[-3.7, y, 1.35, .17], [-1.2, y + .3, 1.5, .17], [1.4, y - .25, 1.4, .17], [3.7, y, 1.38, .17]], 20, .025))), { ...M.chitin }, .08); return m;
  },
};
