// Enemy behaviour. Angles: 0 points right (+x). Flyers move relative to the screen, wall dwellers relative to the level.
import { clamp, lerp, sin, cos, abs, min, max, hypot, atan2, floor, PI, TAU, wrapA, approach, sat, smooth } from '../core/math.js';
import { BOSS, link } from './boss.js';
import { SEA, SEASTAT, linkSea } from './sea.js';
import { LEVI, LEVISTAT, linkLevi } from './levi.js';
const HW = 16, HH = 9;
//             hp  hit radius  score  extra
export const STAT = {
  wasp: { hp: 1, r: .58, score: 100 }, drone: { hp: 1, r: .55, score: 120 }, manta: { hp: 2, r: .68, score: 200 }, rock: { hp: 12, r: 1.25, score: 80, size: 1.5 }, pebble: { hp: 3, r: .62, score: 40, size: .8 },
  turret: { hp: 4, r: .7, score: 250, size: 1.0 }, crab: { hp: 6, r: .8, score: 350, size: 1.15 }, carrier: { hp: 3, r: .85, score: 200, size: 1.0 }, mine: { hp: 3, r: .62, score: 150, size: .9 }, larva: { hp: 1, r: .42, score: 60, size: .6 }, egg: { hp: 5, r: .75, score: 250, size: 1.1 },
  worm: { hp: 15, r: .82, score: 2000, size: 1.6 }, gunship: { hp: 44, r: 1.3, score: 2500, size: 2.4 }, zap: { hp: 9, r: .6, score: 400, size: 1.0 }, gate: { hp: 1e9, r: .1, score: 0 }, hub: { hp: 95, r: 1.35, score: 15000, size: 3.4 }, node: { hp: 11, r: .95, score: 800, size: 1.5 },
};
export function make(w, k, x, y, o) { const S = STAT[k]; const f = { id: w.nextId++, k, x, y, px: x, py: y, a: PI, pa: PI, t: 0, hp: S.hp, maxHp: S.hp, r: S.r, R: S.r, size: S.size || S.r, score: S.score, hits: [[0, 0, S.r, 0]], flash: 0, seed: w.rng(), y0: y, vx: 0, vy: 0, cd: 1, tell: 0 }; Object.assign(f, o); if (o && o.hp) f.maxHp = f.hp; if (w.ace && f.hp > 2 && f.hp < 1e6) f.hp = f.maxHp = f.hp * 1.25; w.foes.push(f); return f; }
// screen-space flight paths, travelled at constant speed
const RAW = {
  hook: [[18, 6.5], [9, 6.2], [1, 4.6], [-5, 1.5], [-5.5, -2.5], [-1, -4.8], [5, -4], [10, -1.5], [19, 0]],
  loop: [[18, 5.5], [8, 5], [1, 1.5], [-2, -2.8], [2.5, -5.2], [6, -2], [3.5, 2.5], [-3, 4.6], [-11, 5], [-19, 5.5]],
  snake: [[18, 0], [11, 5.4], [5, -5.2], [-1.5, 5.2], [-8, -5], [-19, 2]],
  back: [[-18, 6.8], [-9, 6.5], [0, 6], [7, 3.5], [8.5, 0], [6, -3], [-1, -3.8], [-10, -3.6], [-19, -3.5]],
  dive: [[13, 11], [11.5, 5], [8, 1], [2, -1.2], [-6, -2.2], [-19, -2.6]],
};
const PATHS = {}; for (const k in RAW) { const P = RAW[k], q = []; for (let i = 0; i < P.length - 1; i++) { const g = j => P[clamp(j, 0, P.length - 1)], [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)]; for (let s = 0; s < 14; s++) { const t = s / 14, t2 = t * t, t3 = t2 * t; q.push([0, 1].map(m => .5 * (2 * b[m] + (c[m] - a[m]) * t + (2 * a[m] - 5 * b[m] + 4 * c[m] - d[m]) * t2 + (3 * b[m] - a[m] - 3 * c[m] + d[m]) * t3))); } } q.push(P[P.length - 1]); const L = [0]; for (let i = 1; i < q.length; i++) L.push(L[i - 1] + hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1])); PATHS[k] = { q, L }; }
export function onPath(k, d) { const { q, L } = PATHS[k]; if (d >= L[L.length - 1]) return null; let a = 0, b = L.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (L[m] <= d) a = m; else b = m; } const f = (d - L[a]) / (L[b] - L[a]); return [lerp(q[a][0], q[b][0], f), lerp(q[a][1], q[b][1], f)]; }

export function spawnFoe(w, e) {
  const n = e.n || 1; for (let i = 0; i < n; i++) {
    const o = Object.assign({}, e.o || {}); if (e.item && (n === 1 || i === n - 1)) o.item = e.item; const x = w.camX + HW + 2.5, y = (e.y || 0) + (e.dy || 0) * i; o.wait = (e.wait || 0) + (e.gap || .28) * i; o.idx = i; if (o.wait > 0) o.ghost = true;
    if (e.at !== undefined) { const s = e.side === 't' ? 1 : -1, q = w.terrain.surface(e.at + (e.step || 0) * i, s, e.from || 0); if (!q) continue; Object.assign(o, { nx: q.nx, ny: q.ny, na: atan2(q.ny, q.nx), side: s, wait: 0, ghost: false }); const f = make(w, e.k, q.x, q.y, o); f.a = f.pa = f.na; FOES[e.k].init?.(w, f, e); } else { const f = make(w, e.k, x, y, o); FOES[e.k].init?.(w, f, e); }
  }
}
// common wait-before-entry handling; true while still hidden
const waiting = (w, f, dt) => { if (f.wait > 0) { f.wait -= dt; f.t = 0; f.x = w.camX + HW + 2.5; if (f.wait > 0) return true; f.ghost = false; f.px = f.x; } return false; };
const drop = (w, f) => { if (f.item) { w.items.push({ k: f.item, x: f.x, y: f.y, px: f.x, py: f.y, t: 0 }); w.ev('drop', f.x, f.y); } };

export const FOES = {
  // flutters in on a sine wave
  wasp: {
    init(w, f, e) { f.vs = e.vs ?? -6.4; f.amp = e.amp ?? 1.7; f.fq = e.fq ?? .42; f.ph = (e.ph ?? 0) + (e.dph ?? .55) * f.idx; f.shoot = e.shoot && f.idx % e.shoot === 0; f.y = f.y0 + f.amp * sin(f.ph); f.py = f.y; },
    update(w, f, dt) { if (waiting(w, f, dt)) return; f.x += (w.scrollV + f.vs) * dt; f.y = f.y0 + f.amp * sin(TAU * f.fq * f.t + f.ph); f.a = PI + clamp((f.y - f.py) * -9, -.6, .6); if (f.shoot && f.x - w.camX < 9.5) { f.shoot = false; if (w.canFire(f.x, f.y, 5)) w.bullet(f.x - .5, f.y, w.aim(f.x, f.y), 7.2); } }, onDeath: drop,
  },
  // flies a fixed curve
  drone: {
    init(w, f, e) { f.path = e.path; f.flip = e.flip ? -1 : 1; f.sp = e.sp ?? 9.5; f.shoot = e.shoot && f.idx % e.shoot === 0; f.sat = e.sat ?? .42; f.keep = true; const q = onPath(f.path, 0); f.x = f.px = w.camX + q[0]; f.y = f.py = q[1] * f.flip; },
    update(w, f, dt) { if (f.wait > 0) { f.wait -= dt; f.t = 0; f.ghost = f.wait > 0; } const q = onPath(f.path, f.t * f.sp); if (!q) { f.gone = true; return; } const ox = f.x - w.camX + w.scrollV * dt, oy = f.y; f.x = w.camX + q[0]; f.y = q[1] * f.flip; if (f.ghost) { f.px = f.x; f.py = f.y; return; } const vx = q[0] - ox, vy = f.y - oy; if (abs(vx) + abs(vy) > 1e-5) f.a = atan2(vy, vx); if (f.shoot && f.t * f.sp > f.sat * 40) { f.shoot = false; if (w.canFire(f.x, f.y, 5)) w.bullet(f.x, f.y, w.aim(f.x, f.y), 7.4); } }, onDeath: drop,
  },
  // banks towards the player, then commits
  manta: {
    init(w, f, e) { f.sp = e.sp ?? 9; f.hd = e.hd ?? PI; f.turn = e.turn ?? 1.5; if (e.from === 'back') { f.x = f.px = w.camX - HW - 2; f.hd = 0; f.keep = true; f.back = true; f.wait += 1.0; f.ghost = true; f.turn = e.turn ?? 1.05; f.sp = e.sp ?? 8.4; } if (e.from === 'top' || e.from === 'bot') { const s = e.from === 'top' ? 1 : -1; f.x = f.px = w.camX + (e.sx ?? 8); f.y = f.py = s * (HH + 1.5); f.hd = s > 0 ? -PI / 2 - .5 : PI / 2 + .5; } f.a = f.hd; },
    update(w, f, dt) { if (f.wait > 0) { if (f.back && !f.warned && f.wait < 1.05) { f.warned = true; w.ev('behind', 0, f.y); } f.wait -= dt; f.t = 0; f.x += w.scrollV * dt; f.ghost = f.wait > 0; if (f.ghost) return; } const live = f.t < (f.back ? .9 : 1.35); if (live && w.p.alive) f.hd += clamp(wrapA(w.aim(f.x, f.y) - f.hd), -f.turn * dt, f.turn * dt); const v = f.sp * (live ? .72 : 1.35); f.x += (cos(f.hd) * v + w.scrollV) * dt; f.y += sin(f.hd) * v * dt; f.a = f.hd; f.live = live; if (f.t > 6 || (f.back && f.x > w.camX + HW + 3)) f.gone = true; }, onDeath: drop,
  },
  rock: { init(w, f, e) { f.vs = e.vs ?? -1.6; f.vy = e.vy ?? 0; f.sp = (w.rng() - .5) * 1.2; f.big = 1; }, update(w, f, dt) { if (waiting(w, f, dt)) return; f.x += (w.scrollV + f.vs) * dt; f.y += f.vy * dt; f.a += f.sp * dt; }, onDeath(w, f) { for (let i = 0; i < 3; i++) { const a = f.seed * 6.28 + i * 2.1, g = make(w, 'pebble', f.x + cos(a) * .7, f.y + sin(a) * .7, { vs: f.vs + cos(a) * 1.7, vy: sin(a) * 1.7, sp: (w.rng() - .5) * 5, ice: f.ice }); g.harmless = false; } drop(w, f); } },
  pebble: { init(w, f, e) { f.vs = e.vs ?? -2; f.sp = 2; }, update(w, f, dt) { f.x += (w.scrollV + f.vs) * dt; f.y += f.vy * dt; f.a += f.sp * dt; } },
  // brings a power-up
  carrier: { init(w, f, e) { f.vs = e.vs ?? -2.9; f.amp = e.amp ?? 1.0; f.keep = false; }, update(w, f, dt) { if (waiting(w, f, dt)) return; f.x += (w.scrollV + f.vs * (f.x - w.camX > 11 ? 2 : 1)) * dt; f.y = f.y0 + f.amp * sin(f.t * 1.3); f.a = PI + cos(f.t * 1.3) * -.10; }, onDeath: drop },
  // fixed gun on a wall
  turret: {
    init(w, f, e) { f.per = e.per ?? 1.55; f.cd = e.cd ?? .7 + .5 * f.seed; f.ga = f.na; f.pga = f.ga; f.n = e.burst ?? 1; f.x += f.nx * .12; f.y += f.ny * .12; f.hits = [[.35, 0, .68, 0]]; f.R = 1.1; f.sp = e.sp ?? 7.6; },
    update(w, f, dt) { const want = f.na + clamp(wrapA(w.aim(f.x, f.y) - f.na), -1.32, 1.32); f.pga = f.ga; f.ga += clamp(wrapA(want - f.ga), -2.6 * dt, 2.6 * dt); const s = w.sx(f.x); if (s > HW - .6 || s < -HW + 1) { return; } f.cd -= dt * w.rate; f.tell = f.cd < .42 ? 1 - f.cd / .42 : 0; if (f.cd <= 0) { const mx = f.x + cos(f.na) * .4 + cos(f.ga) * 1.05, my = f.y + sin(f.na) * .4 + sin(f.ga) * 1.05; if (w.canFire(mx, my, 3.4)) { w.bullet(mx, my, f.ga, f.sp); w.ev('fire', mx, my, f.ga); } f.k2 = (f.k2 || 0) + 1; f.cd = f.k2 % f.n ? .17 : f.per; } }, onDeath: drop,
  },
  // walks along the wall and fires fans
  crab: {
    init(w, f, e) { f.dir = e.dir ?? -1; f.sp = e.sp ?? 1.5; f.cd = 1.3 + f.seed * .6; f.x += f.nx * .72; f.y += f.ny * .72; f.walk = 0; f.a = f.pa = f.na; f.tell = 0; },
    update(w, f, dt) { const T = w.terrain, d = T.dist(f.x, f.y), n = T.normal(f.x, f.y); f.na += clamp(wrapA(atan2(n[1], n[0]) - f.na), -5 * dt, 5 * dt); f.a = f.na; f.cd -= dt * w.rate; const go = f.cd > .75 || f.cd < .05; let tx = -n[1], ty = n[0]; if (tx * f.dir < 0) { tx = -tx; ty = -ty; } const v = go ? f.sp : 0; f.x += (tx * v + n[0] * (.72 - d) * 9) * dt; f.y += (ty * v + n[1] * (.72 - d) * 9) * dt; f.walk += v * dt; f.tell = f.cd < .5 ? 1 - f.cd / .5 : 0; if (f.cd <= 0) { f.cd = 2.0; if (w.canFire(f.x, f.y, 3.6)) { w.fan(f.x + n[0] * .5, f.y + n[1] * .5, w.aim(f.x, f.y), 3, .46, 7.0); w.ev('fire', f.x + n[0] * .6, f.y + n[1] * .6, f.na); } } }, onDeath: drop,
  },
  // drifts, arms when close, bursts into a ring
  mine: { init(w, f, e) { f.vs = e.vs ?? -1.0; f.arm = 0; f.anchor = e.anchor; }, update(w, f, dt) { if (waiting(w, f, dt)) return; f.x += (w.scrollV + f.vs) * dt; if (w.p.alive) f.y += clamp(w.p.y - f.y, -1, 1) * .8 * dt; f.a += dt * .6; const d = hypot(w.p.x - f.x, w.p.y - f.y); if (f.arm || (d < 3.6 && w.p.alive)) { f.arm += dt; f.tell = sat(f.arm / .55); if (f.arm > .55) { for (let i = 0; i < 10; i++) w.bullet(f.x, f.y, f.a + i * TAU / 10, 6.6); w.ev('boom', f.x, f.y, 1.1, 0, { k: 'mine' }); f.gone = true; } } }, onDeath: drop },
  larva: { init(w, f, e) { f.hd = e.hd ?? PI; }, update(w, f, dt) { if (f.hold > 0) { f.hold -= dt; } if (f.t < 3.2 && w.p.alive) f.hd += clamp(wrapA(w.aim(f.x, f.y) + sin(f.t * 5 + f.seed * 6) * .5 - f.hd), -2.3 * dt, 2.3 * dt); const v = 5.6 + min(f.t, 2) * .7; f.x += (cos(f.hd) * v + w.scrollV * .8) * dt; f.y += sin(f.hd) * v * dt; f.a = f.hd; if (f.t > 9) f.gone = true; } },
  egg: { init(w, f, e) { f.x += f.nx * .25; f.y += f.ny * .25; f.hits = [[.35, 0, .75, 0]]; f.R = 1.2; f.n = e.brood ?? 3; f.open = 0; f.cd = 0; }, update(w, f, dt) { const s = w.sx(f.x); if (f.open === 0 && s < 9.5 && abs(w.p.x - f.x) < 12) f.open = 1e-3; if (f.open > 0) { f.open = min(1, f.open + dt * 1.8); f.tell = f.n ? f.open : 0; if (f.open >= 1 && f.n > 0) { f.cd -= dt * w.rate; if (f.cd <= 0) { f.cd = .34; f.n--; make(w, 'larva', f.x + f.nx * .8, f.y + f.ny * .8, { hd: f.na + (w.rng() - .5) * .9, idx: 0 }); w.ev('hatch', f.x + f.nx * .7, f.y + f.ny * .7); } } } }, onDeath: drop },
  // only the head can be hurt
  worm: {
    init(w, f, e) { f.keep = true; f.a = 0; f.hd = f.na ?? PI; f.sp = e.sp ?? 6.1; f.n = e.len ?? 11; f.sx = f.x - w.camX; f.trail = []; for (let i = 0; i < 400; i++) f.trail.push(f.sx - cos(f.hd) * i * .06, f.y - sin(f.hd) * i * .06); f.life = e.life ?? 9.5; f.w0 = e.w0 ?? 0; f.seg = []; f.R = 12; f.a = f.pa = 0; w.ev('roar', f.x, f.y); },
    update(w, f, dt) {
      const out = f.t > f.life; const want = f.t < .55 ? f.hd : out ? (f.y > 0 ? PI * .75 : -PI * .75) : w.aim(f.x, f.y) + sin(f.t * 2.1 + f.w0) * 1.0; f.hd += clamp(wrapA(want - f.hd), -1.8 * dt, 1.8 * dt); const v = f.sp * (f.t < .5 ? 1.35 : 1); f.sx += cos(f.hd) * v * dt; f.y += sin(f.hd) * v * dt; f.x = w.camX + f.sx; const T = f.trail; if (hypot(f.sx - T[0], f.y - T[1]) > .06) { T.unshift(f.sx, f.y); T.length = 800; }
      const H = [[0, 0, .85, 0]]; f.seg.length = 0; for (let i = 1; i <= f.n; i++) { const j = min(i * 12, 398) * 2, x = w.camX + T[j], y = T[j + 1], j2 = max(j - 8, 0); f.seg.push([x, y, atan2(T[j2 + 1] - y, w.camX + T[j2] - x)]); H.push([x - f.x, y - f.y, .60 - .30 * (i / f.n) ** 2, 1]); } f.hits = H; if (out && (abs(f.y) > 12 || abs(f.sx) > 22) && f.t > f.life + 2.4) f.gone = true;
      f.cd -= dt * w.rate; if (f.cd <= 0 && f.t > 1.5 && !out) { f.cd = 1.5; if (w.canFire(f.x, f.y, 4)) { w.fan(f.x, f.y, w.aim(f.x, f.y), 3, .42, 7); w.ev('fire', f.x, f.y, f.hd); } }
    }, onDeath(w, f) { w.ev('chain', f.x, f.y, 0, 0, f.seg.map(s => s.slice())); drop(w, f); },
  },
  gunship: {
    init(w, f, e) { f.keep = true; f.home = e.hx ?? 10; f.stay = e.stay ?? 15; f.hits = [[-.3, 0, 1.15, 0], [.95, 0, .7, 0], [-.1, 1.35, .62, 0], [-.1, -1.35, .62, 0]]; f.R = 2.2; f.st = 0; f.cd = 1.6; f.y = f.y0; if (e.hp) f.hp = f.maxHp = e.hp; },
    update(w, f, dt) {
      if (waiting(w, f, dt)) return; const s = f.x - w.camX, leave = f.t > f.stay; const tx = leave ? 24 : f.home; f.vx += (clamp((tx - s) * 1.6, -7, 7) - f.vx) * min(1, dt * 3); f.x += (f.vx + w.scrollV) * dt; if (leave && s > 21) f.gone = true; const ty = clamp(w.p.y, -4.6, 4.6); f.vy += (clamp((ty - f.y) * 1.1, -2.5, 2.5) - f.vy) * min(1, dt * 2); f.y += f.vy * dt; f.a = PI - f.vy * .05;
      if (s < 12 && !leave) { f.cd -= dt * w.rate; f.tell = f.cd < .4 && f.sub === undefined ? 1 - f.cd / .4 : 0; if (f.cd <= 0) { if (f.st % 2 === 0) { w.fan(f.x - 1.4, f.y, w.aim(f.x, f.y), 5 + (f.sub ? 1 : 0), 1.05, 7.0); w.ev('fire', f.x - 1.5, f.y, PI); f.sub = (f.sub || 0) + 1; f.cd = .55; if (f.sub >= 2) { f.st++; f.sub = undefined; f.cd = 1.5; } } else { const o = (f.sub || 0) % 2 ? 1.35 : -1.35; w.bullet(f.x - .8, f.y + o, w.aim(f.x, f.y + o), 11, 'needle'); w.ev('fire', f.x - .9, f.y + o, PI); f.sub = (f.sub || 0) + 1; f.cd = .16; if (f.sub >= 6) { f.st++; f.sub = undefined; f.cd = 1.6; } } } }
    }, onDeath: drop,
  },
  // electric barrier between two wall nodes
  zap: {
    init(w, f, e) { const b = w.terrain.surface(f.x, -1, 0); f.y1 = f.y - .35; f.y2 = (b ? b.y : -9) + .35; f.y = (f.y1 + f.y2) / 2; const h = (f.y1 - f.y2) / 2; f.a = f.pa = 0; f.hits = [[0, h, .62, 0], [0, -h, .62, 0]]; f.R = h + 1; f.h = h; f.off = e.off ?? 0; f.pOn = e.on ?? 1.05; f.pOff = e.pOff ?? 1.65; f.on = false; },
    update(w, f, dt) { const T = f.pOn + f.pOff, q = (w.t + f.off) % T; const was = f.on; f.on = q > f.pOff; f.tell = q > f.pOff - .55 && !f.on ? (q - f.pOff + .55) / .55 : 0; if (f.on && !was && abs(w.sx(f.x)) < HW) w.ev('zap', f.x, f.y); const p = w.p; if (f.on && p.alive && p.y < f.y1 && p.y > f.y2 && p.x + 1.0 > f.x - .18 && p.x - .7 < f.x + .18) w.die('zap'); }, onDeath(w, f) { w.ev('boom', f.x, f.y1, 1, 0, { k: 'zap' }); w.ev('boom', f.x, f.y2, 1, 0, { k: 'zap' }); f.y = f.y1; drop(w, f); },
  },
  // pair of closing jaws; moving terrain rather than an enemy
  gate: {
    init(w, f, e) { f.keep = false; f.a = f.pa = 0; f.x = e.at; f.y = f.py = e.y || 0; f.ghost = true; f.noLock = true; f.off = e.off ?? 0; f.pO = e.open ?? 1.7; f.pC = e.shut ?? 1.0; f.gap = e.gap2 ?? 2.6; f.hx = e.hx ?? .8; f.org = e.org; f.box = [{ x: f.x, y: 20, hx: f.hx, hy: 6 }, { x: f.x, y: -20, hx: f.hx, hy: 6 }]; w.terrain.dyn.push(...f.box); f.o = 1; f.po = 1; },
    update(w, f, dt) { const T = f.pO + f.pC + 1.1, q = (w.t + f.off) % T; f.po = f.o; const o = q < f.pO ? 1 : q < f.pO + .55 ? 1 - (q - f.pO) / .55 : q < f.pO + .55 + f.pC ? 0 : (q - f.pO - .55 - f.pC) / .55; const e = o * o * (3 - 2 * o); if (f.o > .02 && e <= .02 && abs(w.sx(f.x)) < HW) w.ev('slam', f.x, f.y); f.o = e; f.tell = q > f.pO - .5 && q < f.pO + .55 ? 1 : 0; const g = f.gap * e; f.box[0].y = f.y + g + 6; f.box[1].y = f.y - g - 6; if (f.x < w.camX - HW - 3) { w.terrain.dyn = w.terrain.dyn.filter(b => !f.box.includes(b)); f.gone = true; } },
  },
  // mid-level guardian: a turning ring of gun nodes around a reactor hub
  hub: {
    init(w, f, e) { f.keep = true; f.mid = true; f.R0 = 5.35; f.rot = 0; f.w = .42; f.x = f.px = w.camX + HW + 9; f.y = 0; f.cd = 4.5; f.a = 0; f.nodes = []; f.R = 1.5; for (let i = 0; i < 8; i++) f.nodes.push(make(w, 'node', f.x, f.y, { hub: f, i, keep: true, cd: 3 + i * .36, wait: 0 })); w.ev('mid', f.x, f.y); },
    update(w, f, dt) { const t = f.t, live = f.nodes.filter(n => n.hp > 0).length, mad = live <= 4 ? 1 : 0; f.live = live; if (t > 85 && floor(t * .5) !== floor((t - dt) * .5)) { const n = f.nodes.find(q => q.hp > 0); if (n) w.kill(n, 'chain'); else w.hurt(f, 12, f.x, f.y, 'chain'); } // every so often the whole wheel rolls forward and crowds the player
      const cy = (t - 9) % 13, push = t > 9 ? smooth(0, 2.2, cy) * (1 - smooth(5.2, 8.0, cy)) : 0; if (t > 9 && cy < dt * 1.5) w.ev('roll', f.x, f.y); f.push = push; const tx = 5.7 + sin(max(0, t - 5) * .35) * 1.2 - push * 5.6, ty = sin(max(0, t - 5) * .5) * 1.6; const s = f.x - w.camX, k = min(1, dt * .8 * smooth(0, 1.5, t) * 1.4); f.x += w.scrollV * dt + (tx - s) * k; f.y += (ty - f.y) * k; f.w += ((mad ? .74 : .44) - f.w) * dt; f.rot += f.w * dt; f.a = f.rot * -1.6; f.mad = mad; f.cd -= dt * w.rate; f.tell = f.cd < .5 ? 1 - f.cd / .5 : 0; if (f.cd <= 0 && t > 5) { const n = mad ? 14 : 10; f.cc = (f.cc || 0) + 1; for (let i = 0; i < n; i++) w.bullet(f.x, f.y, f.cc * .37 + i * TAU / n, 5.4); w.ev('fire', f.x, f.y, 0, 1); f.cd = mad ? 1.8 : 2.5; } },
    onDeath(w, f) { for (const n of f.nodes) if (n.hp > 0) w.kill(n, 'chain'); w.hold = null; w.ev('midwin', f.x, f.y); for (const b of w.bul) { b.dead = true; w.ev('bfade', b.x, b.y); } },
  },
  node: {
    init() { }, update(w, f, dt) { const h = f.hub, a = h.rot + f.i * TAU / 8; f.x = h.x + cos(a) * h.R0; f.y = h.y + sin(a) * h.R0; f.a = a; if (f.t < .05) { f.px = f.x; f.py = f.y; f.pa = a; } const H = [[0, 0, .92, 0]]; if (h.hp > 0) for (const k of [.30, .5, .70]) { const b = k * TAU / 8, u = cos(b) * h.R0 - h.R0, v = sin(b) * h.R0; H.push([u, v, .42, 1]); } f.hits = H; f.R = 4.4; f.cd -= dt * w.rate; f.tell = f.cd < .4 ? 1 - f.cd / .4 : 0; if (f.cd <= 0) { f.cd = h.mad ? 1.7 : 2.4; const x = f.x + cos(a) * .9, y = f.y + sin(a) * .9; if (h.t > 4 && f.x < w.p.x + 12 && w.canFire(x, y, 3.2) && w.p.x < f.x + 1) { w.bullet(f.x, f.y, w.aim(f.x, f.y), 7.0); w.ev('fire', f.x, f.y, a); } } },
    onDeath(w, f) { w.ev('chain', f.x, f.y, 0, 0, [.3, .5, .7].map(k => [f.hub.x + cos(f.a + k * TAU / 8) * f.hub.R0, f.hub.y + sin(f.a + k * TAU / 8) * f.hub.R0, 0])); },
  },
  ...BOSS,
};
Object.assign(STAT, { boss: { hp: 430, r: 1.0, score: 60000, size: 6 }, pyre: { hp: 26, r: .8, score: 3000, size: 1.8 }, claw: { hp: 1e9, r: .5, score: 0 }, tail: { hp: 1e9, r: .5, score: 0 } });
link(make); Object.assign(FOES, SEA, LEVI); Object.assign(STAT, SEASTAT, LEVISTAT); linkSea({ make, onPath, waiting, drop }); linkLevi(make);
