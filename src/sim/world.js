// The whole game rule set. Runs at a fixed 120 steps per second, knows nothing about graphics or sound,
// so bots can play it at full speed in Node.
import { makeRng, clamp, lerp, sin, cos, abs, min, max, hypot, atan2, floor, PI, TAU, wrapA, approach, sat } from '../core/math.js';
import { FOES, spawnFoe } from './foes.js';
import { gillHit } from './levi.js';
export const DT = 1 / 120, HW = 16, HH = 9;
// repeated failures at the same checkpoint earn better starting equipment (not in ACE mode)
export const assistFor = (fails, ace) => ace ? 0 : fails >= 6 ? 3 : fails >= 4 ? 2 : fails >= 2 ? 1 : 0;
export const POD_R = [0, 0.62, 0.74, 0.86];
// ship speed chosen by the player: v is where it starts, up is what each speed-up adds
export const THRUST = [{ name: 'SLOW', v: 8.6, up: 1.55 }, { name: 'NORMAL', v: 11, up: 1.5 }, { name: 'FAST', v: 13.4, up: 1.45 }];
export const shipSpeed = w => THRUST[w.thrust].v + THRUST[w.thrust].up * w.p.speed;
const segD = (px, py, x, y, dx, dy, L) => { const u = px - x, v = py - y, t = clamp(u * dx + v * dy, -L, L), a = u - dx * t, b = v - dy * t; return a * a + b * b; };

export class World {
  constructor(level, { seed = 1, cp = 0, lives = 3, score = 0, assist = 0, ace = false, gear = null, thrust = 0 } = {}) {
    this.level = level; this.terrain = level.terrain; this.rng = makeRng(seed); this.tick = 0; this.t = 0; this.ace = ace; this.rate = ace ? 1.45 : 1.28; this.score = score; this.lives = lives; this.cp = cp; this.assist = assist; this.events = []; this.stats = { shots: 0, kills: 0, deaths: 0 }; this.gear = gear; this.thrust = thrust;
    this.reset(cp);
  }
  reset(cp) {
    const c = this.level.checkpoints[cp]; this.cp = cp; this.camX = c.x; this.scrollV = 0; this.hold = null; this.foes = []; this.shots = []; this.bul = []; this.items = []; this.nextId = 1; this.over = false; this.won = false; this.deadT = 0; this.stT = 0; this.freeze = 0; this.boss = null; this.terrain.dyn = []; this.warn = 0; this.bossT = 0; this.pull = null;
    this.ei = this.level.events.findIndex(e => e.x >= c.x); if (this.ei < 0) this.ei = this.level.events.length;
    const p = this.p = { x: c.x - 9.5, y: c.y || 0, px: c.x - 9.5, py: c.y || 0, vx: 0, vy: 0, speed: 0, alive: true, inv: 2.2, charge: 0, held: false, cd: 0, missiles: 0, mcd: 0, bits: 0, recoil: 0 };
    this.pod = { have: false, lvl: 0, type: 0, st: 'none', side: 1, x: p.x - 10, y: p.y, px: p.x - 10, py: p.y, vx: 0, vy: 0, tick: 0, hitT: 0 }; this.bitP = [0, 1].map(i => ({ x: p.x, y: p.y, px: p.x, py: p.y, hitT: 0 }));
    const G = this.gear; this.gear = null; if (G) { p.speed = G.speed; p.missiles = G.missiles; p.bits = G.bits; if (G.have) { this.givePod(G.type, true); this.pod.lvl = G.lvl; } else if (c.gift) this.givePod(1, true); } else if (c.gift || this.assist > 0) { const g = Math.max(c.gift || 0, this.assist); if (g >= 1) { this.givePod(1, true); p.speed = 1; } if (g >= 2) { this.pod.lvl = 2; this.pod.type = 1; p.speed = 2; } if (g >= 3) { p.missiles = 1; p.bits = 1; } }
  }
  ev(e, x = 0, y = 0, a = 0, b = 0, o = null) { this.events.push({ e, x, y, a, b, o }); }
  // ------------------------------------------------------------ helpers used by foes
  sx(x) { return x - this.camX; }
  onScreen(o, m = 0) { return abs(o.x - this.camX) < HW + m && abs(o.y) < HH + m; }
  aim(x, y) { return atan2(this.p.y - y, this.p.x - x); }
  bullet(x, y, a, v, k = 'orb', o = null) { if (!this.p.alive && this.bul.length > 60) return; v *= this.level.bulletV * (this.ace ? 1.14 : 1); const b = { k, x, y, px: x, py: y, vx: cos(a) * v, vy: sin(a) * v, a, r: k === 'needle' ? 0.13 : k === 'big' ? 0.36 : 0.19, t: 0, seed: this.rng() }; if (o) Object.assign(b, o); this.bul.push(b); return b; }
  fan(x, y, a, n, spread, v, k) { for (let i = 0; i < n; i++) this.bullet(x, y, a + (n > 1 ? (i / (n - 1) - 0.5) * spread : 0), v, k); }
  canFire(x, y, d = 4) { return this.p.alive && hypot(this.p.x - x, this.p.y - y) > d && abs(x - this.camX) < HW - 0.4 && abs(y) < HH; }
  addScore(n) { if (this.ace) n = floor(n * 1.5); const a = floor(this.score / 50000); this.score += n; if (floor(this.score / 50000) > a && this.score < 400000) { this.lives++; this.ev('extend'); } }
  // ------------------------------------------------------------ main step
  step(I) {
    this.tick++; this.t += DT; this.stT += DT;
    const p = this.p; for (const l of [this.foes, this.shots, this.bul, this.items]) for (const o of l) { o.px = o.x; o.py = o.y; if (o.a !== undefined) o.pa = o.a; }
    p.px = p.x; p.py = p.y; this.pod.px = this.pod.x; this.pod.py = this.pod.y; for (const b of this.bitP) { b.px = b.x; b.py = b.y; }
    if (this.freeze > 0) { this.freeze -= DT; return; } // hit-stop: everything holds still for a moment
    // scrolling
    const L = this.level; let v = L.speedAt(this.camX); if (this.hold !== null) v = min(v, max(0, (this.hold - this.camX) * 1.2)); this.scrollV += (v - this.scrollV) * min(1, DT * 2.5); if (this.won) this.scrollV = max(this.scrollV, 0); const dx = this.scrollV * DT; this.camX += dx; p.x += dx;
    while (this.ei < L.events.length && L.events[this.ei].x <= this.camX) { const e = L.events[this.ei++]; if (e.hold !== undefined) this.hold = e.hold; if (e.cue) this.ev(e.cue, e.x, 0); if (e.k) spawnFoe(this, e); }
    for (let i = L.checkpoints.length - 1; i > this.cp; i--) if (this.camX >= L.checkpoints[i].x && p.alive) { this.cp = i; this.assist = 0; this.ev('checkpoint', this.camX, 0, i); break; }
    if (p.alive) this.stepPlayer(I); else { this.deadT += DT; if (this.deadT > 1.9 && !this.over) { this.over = true; } }
    this.stepPod(I); this.stepBits();
    for (const f of this.foes) { f.t += DT; if (f.flash > 0) f.flash -= DT * 7; FOES[f.k].update(this, f, DT); if (!f.keep && f.t > 1 && (f.x < this.camX - HW - (f.R + 3) || f.x > this.camX + HW + 30 || abs(f.y) > 17)) f.gone = true; }
    this.stepShots(); this.stepBullets(); this.stepItems(); if (p.alive) this.touch();
    if (this.foes.some(f => f.dead || f.gone)) this.foes = this.foes.filter(f => !(f.dead || f.gone));
  }
  stepPlayer(I) {
    const p = this.p, sp = shipSpeed(this), l = hypot(I.x, I.y), k = l > 1 ? 1 / l : 1, a = min(1, DT * 30); p.vx += (I.x * k * sp - p.vx) * a; p.vy += (I.y * k * sp - p.vy) * a; if (this.won) { p.vy = 0; p.vx = this.t - this.wonT > .7 ? min(p.vx + 26 * DT, 30) : 0; p.x += p.vx * DT; return; } // fly off after the victory
    p.x = clamp(p.x + p.vx * DT, this.camX - HW + 1.3, this.camX + HW - 1.4); p.y = clamp(p.y + p.vy * DT, -HH + 0.7, HH - 0.7); if (p.inv > 0) p.inv -= DT; p.cd -= DT; p.mcd -= DT; p.recoil = max(0, p.recoil - DT * 6);
    // fire: tap for shots, hold to charge, separate rapid button
    { const L = this.level, f = L.flow ? L.flow(p.x, p.y, this.t) : null, q = this.pull; if (f) { p.x += f[0] * DT; p.y += f[1] * DT; } if (q) { p.x += q.k * DT; p.y += clamp((q.y - p.y) * .35, -1.6, 1.6) * q.k * .25 * DT; } if (f || q) { p.x = clamp(p.x, this.camX - HW + 1.3, this.camX + HW - 1.4); p.y = clamp(p.y, -HH + .7, HH - .7); } } // currents
    if (I.fire && !p.held) { p.held = true; p.charge = 0; this.shoot(); } else if (I.fire && p.held) { p.charge += DT; if (p.charge > 0.30 && p.charge - DT <= 0.30) this.ev('charge', p.x, p.y); }
    if (!I.fire && p.held) { p.held = false; const c = sat((p.charge - 0.30) / 1.15); if (c > 0.12) this.wave(c); p.charge = 0; }
    if (I.rapid && !p.held && p.cd <= 0) this.shoot();
  }
  shoot() {
    const p = this.p, P = this.pod, dock = P.st === 'front' || P.st === 'rear'; if (p.cd > 0) return; this.stats.shots++; const L = P.type && P.lvl >= 2 && dock, d = P.st === 'rear' ? -1 : 1;
    if (L) { const x = P.x + d * 0.4, y = P.y, z = P.lvl - 2;
      if (P.type === 1) { p.cd = 0.135; this.shots.push({ k: 'helix', x, y, vx: d * 33, vy: 0, a: d > 0 ? 0 : PI, L: 2.05 + z * .15, r: 0.95 + z * 0.35, dmg: 1.35 + z * .65, pierce: true, life: 1.4, hit: new Map(), ph: this.tick * 0.35 }); this.ev('helix', x, y); }
      if (P.type === 2) { p.cd = 0.19; for (const s of [0, 1, -1]) { const a = (d > 0 ? 0 : PI) + s * PI / 4; this.shots.push({ k: 'rico', x, y, vx: cos(a) * 27, vy: sin(a) * 27, a, L: 0.75 + z * .25, r: 0.26 + z * .06, dmg: 1.6 + z * .8, pierce: false, life: 2.0, n: 6 }); } this.ev('rico', x, y); }
      if (P.type === 3) { p.cd = 0.21; for (const s of [1, -1]) this.shots.push({ k: 'crawl', x, y: y + s * .3, vx: d * 9, vy: s * 21, a: 0, side: s, dir: d, on: false, r: 0.5 + z * .16, L: 0, dmg: 2.4 + z * 1.0, pierce: true, life: 1.9, hit: new Map() }); this.ev('crawl', x, y); }
    } else { p.cd = 0.10; this.shots.push({ k: 'bolt', x: p.x + 1.5, y: p.y, vx: 46, vy: 0, a: 0, L: 0.5, r: 0.2, dmg: 1, life: 0.9 }); p.recoil = 1; this.ev('shot', p.x + 1.4, p.y); }
    if (P.st === 'free' || P.st === 'out') { const A = P.lvl >= 3 ? [0, .5, -.5, PI] : P.lvl === 2 ? [.28, -.28] : [0]; for (const a of A) this.shots.push({ k: 'pshot', x: P.x, y: P.y, vx: cos(a) * 34, vy: sin(a) * 34, a, L: 0.3, r: 0.18, dmg: 1, life: 1 }); }
    if (p.bits) for (let i = 0; i < p.bits; i++) { const b = this.bitP[i]; this.shots.push({ k: 'bshot', x: b.x + .4, y: b.y, vx: 40, vy: 0, a: 0, L: 0.3, r: 0.15, dmg: 0.5, life: 0.9 }); }
    if (p.missiles && p.mcd <= 0) { p.mcd = 0.95; for (const s of [1, -1]) this.shots.push({ k: 'missile', x: p.x - .2, y: p.y + s * .6, vx: 3 + this.scrollV, vy: s * 6.5, a: s * 0.9, L: 0.3, r: 0.25, dmg: 4, life: 2.6, sp: 6 }); this.ev('missile', p.x, p.y); }
  }
  wave(c) { const p = this.p, front = this.pod.st === 'front' ? 1.3 : 0; this.shots.push({ k: 'wave', x: p.x + 1.6 + front, y: p.y, vx: 38, vy: 0, a: 0, L: 1.0 + 2.0 * c, r: 0.34 + 0.72 * c, dmg: 3 + 23 * c * c, life: 1.3, c, pierce: true, hit: new Map() }); p.recoil = 2 + 2 * c; this.ev('wave', p.x + 1.4 + front, p.y, c); }
  // ------------------------------------------------------------ the pod
  givePod(type, now = false) {
    const P = this.pod; if (!P.have) { P.have = true; P.lvl = 1; P.type = type; P.st = now ? 'front' : 'in'; P.x = now ? this.p.x + 1.7 : this.camX - HW - 2; P.y = this.p.y; P.px = P.x; P.py = P.y; P.vx = 0; P.vy = 0; P.first = !now; this.ev('podnew', P.x, P.y); } else { P.lvl = min(3, P.lvl + 1); P.type = type; this.ev('podup', P.x, P.y, P.lvl); }
  }
  stepPod(I) {
    const P = this.pod, p = this.p; if (!P.have) return; P.tick++; P.x += this.scrollV * DT; const press = I.pod && !this.podHeld; this.podHeld = I.pod; const sx = P.x - this.camX;
    if (!p.alive) { if (P.st === 'front' || P.st === 'rear') P.st = 'free'; P.x -= DT * 1.5; return; }
    if (P.st === 'front' || P.st === 'rear') {
      P.side = P.st === 'front' ? 1 : -1; const ox = 1.72 + (P.lvl - 1) * .1, tx = p.x + P.side * ox; P.x = tx; P.y += (p.y - P.y) * min(1, DT * 45); if (press) { P.st = 'out'; P.vx = P.side * 27; P.vy = 0; this.ev('podgo', P.x, P.y); }
    } else if (P.st === 'out') { P.x += P.vx * DT; P.vx *= 1 - DT * 0.9; const w = this.terrain.dist(P.x + P.side * .5, P.y); if (abs(P.x - this.camX) > HW - 1.6 || w < 0.1 || abs(P.vx) < 9) { P.st = 'free'; P.hx = P.x - this.camX; this.ev('podstop', P.x, P.y); } if (press) this.recall(); }
    else if (P.st === 'free') { P.vy += (clamp((p.y - P.y) * 2.2, -4.2, 4.2) - P.vy) * min(1, DT * 5); P.y += P.vy * DT; const want = clamp(P.hx ?? sx, -HW + 1.4, HW - 1.6), n = this.terrain.dist(P.x, P.y); P.x += clamp((want - sx) * 2, -3, 3) * DT; if (n < POD_R[P.lvl] * .8) { const q = this.terrain.normal(P.x, P.y); P.x += q[0] * DT * 9; P.y += q[1] * DT * 9; if (P.x < this.camX - HW + 1) this.recall(); } if (press) this.recall(); }
    else if (P.st === 'in') { const dx = p.x + (P.first ? 2.6 : 0) - P.x, dy = p.y + (P.first && P.x < p.x + .6 ? (P.y >= p.y ? 1.9 : -1.9) : 0) - P.y, d = hypot(dx, dy) || 1, v = 25; P.vx += (dx / d * v - P.vx) * min(1, DT * 11); P.vy += (dy / d * v - P.vy) * min(1, DT * 11); P.x += P.vx * DT; P.y += P.vy * DT; if (P.first ? P.x > p.x + 1.1 && Math.abs(P.y - p.y) < 1.3 && d < 1.9 : d < 1.9) { P.st = P.first || P.x > p.x ? 'front' : 'rear'; P.first = false; P.side = P.st === 'front' ? 1 : -1; this.ev('dock', P.x, P.y, P.side); } }
    // contact damage
    P.hitT -= DT; if (P.hitT <= 0) { const R = POD_R[P.lvl]; let any = false; for (const f of this.foes) { if (f.ghost || f.hp <= 0) continue; const h = this.overlap(f, P.x, P.y, R); if (h) { if (h[3] === 1) { this.ev('spark', P.x, P.y, 0); } else this.hurt(f, 1.1 + .35 * P.lvl, P.x, P.y, 'pod'); any = true; } } if (any) P.hitT = 0.045; }
  }
  recall() { const P = this.pod; P.st = 'in'; P.vx = 0; P.vy = 0; this.ev('podback', P.x, P.y); }
  stepBits() { const p = this.p; for (let i = 0; i < 2; i++) { const b = this.bitP[i], s = i ? -1 : 1, a = this.t * 2.2; const tx = p.x - .25 + cos(a) * .25, ty = p.y + s * (1.62 + .12 * sin(a)); b.x = tx; b.y += (ty - b.y) * min(1, DT * 16); if (i < p.bits && p.alive) { b.hitT -= DT; if (b.hitT <= 0) for (const f of this.foes) { if (f.ghost) continue; const h = this.overlap(f, b.x, b.y, .42); if (h && h[3] !== 1) { this.hurt(f, 1, b.x, b.y, 'bit'); b.hitT = .07; } } } } }
  // ------------------------------------------------------------ hits
  // returns the struck hit circle [x, y, r, kind] in world space
  overlap(f, x, y, r) { const dx = x - f.x, dy = y - f.y, R = f.R + r; if (dx * dx + dy * dy > R * R) return null; const c = cos(f.a), s = sin(f.a); let best = null; for (const h of f.hits) { if (h[4]) continue; const hx = h[0] * c - h[1] * s, hy = h[0] * s + h[1] * c, q = h[2] + r; if ((dx - hx) ** 2 + (dy - hy) ** 2 < q * q) { if (h[3] !== 1) return h; best = h; } } return best; }
  // nearest struck circle along a capsule; vulnerable ones win ties
  capsule(f, s) { const L = s.L || 0, dx = cos(s.a), dy = sin(s.a), R = f.R + L + s.r + .4; if ((s.x - f.x) ** 2 + (s.y - f.y) ** 2 > R * R) return null; const c = cos(f.a), n = sin(f.a); let best = null, bd = 1e9; for (const h of f.hits) { if (h[4]) continue; const hx = f.x + h[0] * c - h[1] * n, hy = f.y + h[0] * n + h[1] * c, q = h[2] + s.r; if (segD(hx, hy, s.x, s.y, dx, dy, L) < q * q) { const d = ((hx - s.x) * dx + (hy - s.y) * dy) - h[2] + (h[3] === 1 ? .05 : 0); if (d < bd) { bd = d; best = h; } } } return best; }
  hurt(f, d, x, y, by, force = false) {
    const F = FOES[f.k]; if (f.hp <= 0 || f.dead) return 0; if (F.guard && !force) { d = F.guard(this, f, d, x, y, by); if (d <= 0) { this.ev('spark', x, y, 0); return 0; } } const h = f.hp; f.hp -= d; f.flash = 1; this.ev('hit', x, y, d, f.maxHp > 20 ? 1 : 0);
    if (f.k === 'lseg') gillHit(this, f, min(d, h)); if (f.hp <= 0) this.kill(f, by); else if (F.onHit) F.onHit(this, f, by); return min(d, h);
  }
  kill(f, by) { const F = FOES[f.k]; f.hp = 0; if (F.onDeath && F.onDeath(this, f, by) === false) return; f.dead = true; this.stats.kills++; this.addScore(f.score); this.ev('boom', f.x, f.y, f.size || f.R, f.score, { k: f.k, vx: f.x - f.px, vy: f.y - f.py, a: f.a }); if (f.size > 1.6) this.freeze = max(this.freeze, 0.05); }
  stepShots() {
    const T = this.terrain; for (const s of this.shots) {
      s.life -= DT; if (s.life <= 0) { s.dead = true; continue; } const sc = this.scrollV * DT;
      if (s.k === 'missile') { let best = null, bd = 260; for (const f of this.foes) { if (f.ghost || f.noLock || !this.onScreen(f, .5)) continue; const dx = f.x - s.x, dy = f.y - s.y, d = dx * dx + dy * dy + (dx < 0 ? 60 : 0); if (d < bd) { bd = d; best = f; } } s.sp = min(s.sp + DT * 34, 24); const h = atan2(s.vy, s.vx), want = best ? atan2(best.y - s.y, best.x - s.x) : 0, tr = s.life < 2.4 ? 7.5 : 2; const a = h + clamp(wrapA(want - h), -tr * DT, tr * DT); s.vx = cos(a) * s.sp; s.vy = sin(a) * s.sp; s.a = a; }
      if (s.k === 'crawl' && s.on) { // hug the wall
        const n = T.normal(s.x, s.y), d = T.dist(s.x, s.y); let tx = -n[1] * s.tw, ty = n[0] * s.tw; if (tx * s.dir < -.35 && s.life < 1.7) { s.dead = true; continue; } const sp = 17; s.vx = tx * sp + n[0] * (.28 - d) * 22; s.vy = ty * sp + n[1] * (.28 - d) * 22; s.a = atan2(ty, tx); if (d > 1.2) s.on = false;
      }
      s.x += s.vx * DT + sc; s.y += s.vy * DT; if (abs(s.x - this.camX) > HW + 1.5 || abs(s.y) > HH + 1.5) { s.dead = true; continue; }
      const front = s.k === 'helix' || s.k === 'wave' ? s.L : 0, d = T.dist(s.x + cos(s.a) * front * .6, s.y);
      if (s.k === 'rico') { const w = T.dist(s.x, s.y); if (w < .1) { const n = T.normal(s.x, s.y), dt = s.vx * n[0] + s.vy * n[1]; if (dt < 0) { s.vx -= 2 * dt * n[0]; s.vy -= 2 * dt * n[1]; s.a = atan2(s.vy, s.vx); s.x += n[0] * .1; s.y += n[1] * .1; this.ev('bounce', s.x, s.y); if (--s.n < 0) s.dead = true; } } }
      else if (s.k === 'crawl') { if (!s.on && d < .32) { s.on = true; const n = T.normal(s.x, s.y); s.tw = (-n[1]) * s.dir >= 0 ? 1 : -1; } else if (!s.on) { s.vx = s.dir * 9; if (abs(s.vy) < 18) s.vy = s.side * 21; } }
      else if (d < .05) { s.dead = true; this.ev(s.k === 'wave' ? 'waveend' : 'wall', s.x + front * .5, s.y, s.k === 'missile' ? 1 : 0, s.c || 0); continue; }
      for (const f of this.foes) {
        if (f.ghost || f.dead || s.dead) continue; const h = this.capsule(f, s); if (!h) continue; if (s.hit) { const l = s.hit.get(f.id); if (l !== undefined && this.t - l < (s.k === 'wave' ? .12 : .10)) continue; s.hit.set(f.id, this.t); }
        const ix = min(s.x + s.L, f.x + 9), iy = s.y; if (h[3] === 1) { this.ev('spark', clamp(f.x + (s.x < f.x ? -h[2] : h[2]) * .8 + h[0] * cos(f.a) - h[1] * sin(f.a), s.x - s.L - 1, s.x + s.L + 1), iy, 1); if (s.k === 'wave') { s.dmg -= 8; if (s.dmg <= 0) { s.dead = true; this.ev('waveend', s.x + s.L, s.y, 0, s.c); } } else if (s.k !== 'crawl') s.dead = true; continue; }
        const done = this.hurt(f, s.dmg, ix, iy, s.k); if (s.k === 'wave') { s.dmg -= done; if (s.dmg <= .5) { s.dead = true; this.ev('waveend', s.x + s.L, s.y, 0, s.c); } } else if (!s.pierce || f.maxHp > 12) { if (!(s.k === 'rico' && f.hp <= 0)) s.dead = true; } if (s.dead) this.ev('imp', ix, iy, s.k === 'missile' ? 1 : 0);
      }
    } this.shots = this.shots.filter(s => !s.dead);
  }
  stepBullets() {
    const p = this.p, P = this.pod, T = this.terrain; for (const b of this.bul) {
      b.t += DT; if (b.home) { const a = atan2(b.vy, b.vx), v = hypot(b.vx, b.vy), q = a + clamp(wrapA(this.aim(b.x, b.y) - a), -b.home * DT, b.home * DT); b.vx = cos(q) * v; b.vy = sin(q) * v; b.a = q; if (b.t > 3) b.home = 0; } if (b.acc) { const k = 1 + b.acc * DT; b.vx *= k; b.vy *= k; }
      b.x += b.vx * DT + this.scrollV * DT; b.y += b.vy * DT; if (abs(b.x - this.camX) > HW + 1 || abs(b.y) > HH + 1) { b.dead = true; continue; } if (!b.thru && b.t > .12 && T.dist(b.x, b.y) < 0.02) { b.dead = true; this.ev('bfade', b.x, b.y); continue; }
      if (P.have && P.st !== 'in') { const r = POD_R[P.lvl] + b.r + .08; if ((b.x - P.x) ** 2 + (b.y - P.y) ** 2 < r * r) { b.dead = true; this.addScore(10); this.ev('absorb', b.x, b.y); continue; } } for (let i = 0; i < p.bits; i++) { const q = this.bitP[i], r = .42 + b.r; if (p.alive && (b.x - q.x) ** 2 + (b.y - q.y) ** 2 < r * r) { b.dead = true; this.ev('absorb', b.x, b.y); } }
      if (!b.dead && p.alive && p.inv <= 0) { const r = .25 + b.r * .8, dx = b.x - p.x; if (dx * dx + (b.y - p.y) ** 2 < r * r || (dx - .55) ** 2 + (b.y - p.y) ** 2 < (.12 + b.r * .8) ** 2) { b.dead = true; this.die('bullet'); } }
    } this.bul = this.bul.filter(b => !b.dead);
  }
  stepItems() { const p = this.p; for (const i of this.items) { i.t += DT; i.x += this.scrollV * DT - (i.t < .5 ? -1.5 : 1.1) * DT; i.y += sin(i.t * 2.1) * .5 * DT; const w = this.terrain.dist(i.x, i.y); if (w < .8) { const n = this.terrain.normal(i.x, i.y); i.y += n[1] * 2.5 * DT; } i.y = clamp(i.y, -7.8, 7.8); if (i.x < this.camX - HW - 1.5) i.dead = true; const dx = p.x - i.x, dy = p.y - i.y, d = hypot(dx, dy); if (p.alive && d < 2.1) { i.x += dx / d * DT * 9; i.y += dy / d * DT * 9; } if (p.alive && d < 1.15) { i.dead = true; this.collect(i); } } this.items = this.items.filter(i => !i.dead); }
  collect(i) { const p = this.p; this.addScore(500); this.ev('item', i.x, i.y, this.pod.have ? 1 : 0, 0, i.k); if (i.k === 'S') p.speed = min(4, p.speed + 1); else if (i.k === 'M') { p.missiles = 1; } else if (i.k === 'O') p.bits = min(2, p.bits + 1); else this.givePod({ R: 1, B: 2, Y: 3 }[i.k]); }
  touch() {
    const p = this.p, T = this.terrain; if (T.dist(p.x + .85, p.y) < .12 || T.dist(p.x, p.y) < .30 || T.dist(p.x - .75, p.y) < .26) { if (p.inv <= 0) return this.die('wall'); }
    if (p.inv > 0) return; for (const f of this.foes) { if (f.ghost || f.harmless) continue; if (this.overlap(f, p.x + .1, p.y, .26) || this.overlap(f, p.x + .9, p.y, .08)) return this.die(f.k); }
  }
  die(by) { const p = this.p; if (!p.alive || p.inv > 0 || this.won) return; if (this.god) { p.inv = 1; this.ev('godhit', p.x, p.y); this.stats.deaths++; (this.stats.by = this.stats.by || []).push([by, +this.camX.toFixed(1), +this.t.toFixed(1)]); return; } p.alive = false; p.charge = 0; p.held = false; this.deadT = 0; this.stats.deaths++; this.lastDeath = { by, x: this.camX, sx: p.x - this.camX, y: p.y, t: this.t }; this.freeze = .09; this.ev('die', p.x, p.y, 0, 0, by); }
  // called by the shell once the death animation has played; false when no lives are left
  respawn() { if (this.lives <= 0) return false; this.lives--; const same = this.lastCp === this.cp; this.fails = same ? (this.fails || 0) + 1 : 1; this.lastCp = this.cp; this.assist = assistFor(this.fails, this.ace); const s = this.score; this.reset(this.cp); this.score = s; return true; }
}
