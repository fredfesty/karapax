// The Matriarch. Her armoured jaws only open to attack; the core behind them is the one place she can be hurt.
import { clamp, lerp, sin, cos, abs, min, max, hypot, atan2, floor, PI, TAU, wrapA, approach, sat, smooth, easeInOut } from '../core/math.js';
const HW = 16, HH = 9;
let make = null;
export const link = m => { make = m; };
// two-bone arm: returns the elbow for a shoulder, a wrist and bone lengths
export function elbow(sx, sy, wx, wy, a, b, side) { const dx = wx - sx, dy = wy - sy, d = clamp(hypot(dx, dy), .1, a + b - .01), k = (a * a - b * b + d * d) / (2 * d), h = Math.sqrt(max(0, a * a - k * k)), ux = dx / d, uy = dy / d; return [sx + ux * k - uy * h * side, sy + uy * k + ux * h * side]; }
const seq = { 1: ['spit', 'claw', 'fan', 'claw'], 2: ['spiral', 'claw', 'tail', 'brood', 'spit', 'claw2'], 3: ['beam', 'rings', 'claw2', 'spiral', 'tail'] };
export const BOSS = {
  boss: {
    init(w, f) {
      f.keep = true; w.boss = f; f.marks = [.64, .32]; f.x = f.px = w.camX + HW + 12; f.y = 0; f.a = f.pa = 0; f.open = 0; f.phase = 1; f.st = 'enter'; f.stT = 0; f.si = 0; f.R = 9; f.ghost = false; f.harmless = false; f.n = 0; f.jaw = 1; f.shake = 0; f.rage = 0;
      f.eyes = [1, -1].map(s => make(w, 'pyre', f.x, s * 3.4, { boss: f, side: s, keep: true, cd: 3 + s * .6 })); f.claws = [1, -1].map(s => make(w, 'claw', f.x, s * 5, { boss: f, side: s, keep: true, st: 'idle', stT: 0, noLock: true })); f.tail = make(w, 'tail', f.x, 0, { boss: f, keep: true, st: 'idle', stT: 0, noLock: true, ghost: true }); w.ev('bossin', f.x, f.y);
    },
    guard(w, f, d) { return f.st === 'enter' || f.st === 'dying' ? 0 : d; },
    update(w, f, dt) {
      f.stT += dt; const tx = f.st === 'enter' ? lerp(HW + 12, 10.2, easeInOut(sat(f.stT / 5))) : 10.2 + sin(f.t * .5) * .35 - f.rage * .8; f.x = w.camX + tx; f.y += (sin(f.t * .62) * 1.0 - f.y) * dt * 1.2; if (f.shake > 0) f.shake -= dt * 2;
      // hit shapes: core, jaws, skull and thorax
      const o = f.open, J = f.jaw; const H = [[-1.05, 0, .95, 0]]; if (J > 0) { for (const s of [1, -1]) { const q = (1 - o) * .55 + o * 1.85; H.push([-1.9 + o * .5, s * q, .85, 1], [-2.9 + o * .9, s * (q * .85 + .05), .55, 1], [-.9, s * (1.5 + o * .7), .9, 1]); } if (o < .3) H.push([-2.1, 0, .75, 1]); } H.push([.4, 0, 1.0, 1], [.9, 1.9, 1.2, 1], [.9, -1.9, 1.2, 1], [3.4, 0, 2.8, 1], [4.6, 2.2, 2.4, 1], [4.6, -2.2, 2.4, 1]); f.hits = H;
      if (f.st === 'dying') { f.dy = (f.dy || 0) + dt; f.open = 1; f.shake = 1; if (floor(f.dy * 9) !== floor((f.dy - dt) * 9)) w.ev('boom', f.x - 2 + w.rng() * 7, f.y + (w.rng() - .5) * 8, 1 + w.rng() * 1.6, 0, { k: 'bossbit' }); if (f.dy > 4.2) { f.dead = true; w.won = true; w.wonT = w.t; w.ev('bossend', f.x, f.y); w.addScore(f.score); } return; }
      const hpf = f.hp / f.maxHp, ph = hpf > .64 ? 1 : hpf > .32 ? 2 : 3; if (ph !== f.phase && f.st !== 'enter') { f.phase = ph; f.st = 'roar'; f.stT = 0; f.si = 0; f.shake = 1; w.ev('phase', f.x, f.y, ph); if (ph === 3) { f.jaw = 0; w.ev('jawoff', f.x - 2, f.y); } for (const b of w.bul) { b.dead = true; w.ev('bfade', b.x, b.y); } }
      f.rage += ((f.phase === 3 ? 1 : 0) - f.rage) * dt; const A = w.p.alive, mx = f.x - 1.6, my = f.y; const go = s => { f.st = s; f.stT = 0; f.n = 0; }, next = () => { const L = seq[f.phase]; go(L[f.si++ % L.length]); }; let want = f.phase === 3 ? 1 : 0; f.tell = 0;
      const beat = (from, per, cnt, fn) => { if (w.ace) { per /= 1.22; cnt = Math.ceil(cnt * 1.2); } if (f.stT > from && f.n < cnt && f.stT >= from + f.n * per) { if (A) fn(f.n); f.n++; } };
      switch (f.st) {
        case 'enter': want = f.stT > 3.4 && f.stT < 4.8 ? 1 : 0; if (f.stT > 3.5 && f.n === 0) { f.n = 1; w.ev('roar', f.x, f.y, 1); f.shake = 1; } if (f.stT > 5.4) next(); break;
        case 'roar': want = f.stT < 1.3 ? 1 : want; if (f.stT > 1.8) next(); break;
        case 'spit': want = 1; f.tell = f.stT < .8 ? f.stT / .8 : 0; beat(.85, .62, 4, i => { w.fan(mx, my, w.aim(mx, my), (i % 2 ? 4 : 5) + (f.phase > 1 ? 1 : 0), .98, 7.5); w.ev('fire', mx, my, PI, 1); }); if (f.stT > 3.6) next(); break;
        case 'fan': want = 1; f.tell = f.stT < .8 ? f.stT / .8 : 0; beat(.85, .13, 20, i => { w.bullet(mx, my, PI + sin(i * .55) * 1.05, 7.6); if (i % 3 === 0) w.ev('fire', mx, my, PI); }); if (f.stT > 4.1) next(); break;
        case 'spiral': want = 1; f.tell = f.stT < .8 ? f.stT / .8 : 0; beat(.9, .115, 28, i => { for (const s of [1, -1]) w.bullet(mx, my, PI + s * (((i * .19) % 2.6) - 1.3), 6.4); if (i % 4 === 0) w.ev('fire', mx, my, PI); }); if (f.stT > 4.6) next(); break;
        case 'rings': want = 1; f.tell = f.stT < .7 ? f.stT / .7 : 0; beat(.8, .95, 3, i => { const g = w.aim(mx, my) + (w.rng() - .5) * .5, n = 19; for (let k = 0; k < n; k++) { const a = PI + (k / (n - 1) - .5) * 3.0; if (abs(wrapA(a - g - .32 * (i % 2 ? 1 : -1))) > .17) w.bullet(mx, my, a, 6.0); } w.ev('fire', mx, my, PI, 1); }); if (f.stT > 4.0) next(); break;
        case 'brood': want = 1; f.tell = f.stT < .7 ? f.stT / .7 : 0; beat(.8, .32, 6, i => { make(w, 'larva', mx, my, { hd: PI + (i - 2.5) * .42, idx: 0 }); w.ev('hatch', mx, my); }); if (f.stT > 3.6) next(); break;
        case 'claw': if (f.n === 0) { f.n = 1; const c = f.claws[w.p.y > 0 ? 0 : 1]; if (c.st === 'idle') { c.st = 'raise'; c.stT = 0; c.ty = w.p.y; } } if (f.stT > 2.5) next(); break;
        case 'claw2': if (f.n < 2 && f.stT > f.n * .75) { const c = f.claws[(f.n + (w.p.y > 0 ? 0 : 1)) % 2]; f.n++; if (c.st === 'idle') { c.st = 'raise'; c.stT = 0; c.ty = clamp(w.p.y, c.side > 0 ? -2 : -7.5, c.side > 0 ? 7.5 : 2); } } if (f.stT > 3.1) next(); break;
        case 'tail': if (f.n === 0) { f.n = 1; f.tail.st = 'aim'; f.tail.stT = 0; f.tail.ty = w.p.y; f.tail.from = w.p.y > 0 ? 1 : -1; } if (f.stT > 3.0) next(); break;
        case 'beam': { want = 1; const T0 = 1.35; if (f.n === 0) { f.n = 1; f.ba = w.aim(mx, my); f.bs = w.p.y > f.y ? 1 : -1; w.ev('beamtell', mx, my); } if (f.stT < T0) { f.tell = f.stT / T0; f.aimA = f.ba - f.bs * .10; } else if (f.stT < T0 + 2.1) { if (f.n === 1) { f.n = 2; w.ev('beam', mx, my); } f.ba += f.bs * .20 * dt; f.aimA = f.ba - f.bs * .10; f.beam = 1; f.shake = max(f.shake, .4); const p = w.p, dx = cos(f.aimA), dy = sin(f.aimA), u = (p.x - mx) * dx + (p.y - my) * dy, v = abs(-(p.x - mx) * dy + (p.y - my) * dx); if (p.alive && u > 0 && v < .72) w.die('beam'); if (floor(f.stT * 5) !== floor((f.stT - dt) * 5) && A) { const a = f.aimA + (w.rng() < .5 ? 1 : -1) * (.45 + w.rng() * .8); w.bullet(mx, my, a, 6.2); } } if (f.stT > T0 + 2.1) f.beam = 0; if (f.stT > T0 + 2.8) next(); break; }
      } if (f.st !== 'beam') { f.beam = 0; }
      const po = f.open; f.open = approach(f.open, want, dt * (want ? 2.6 : 3.4)); if (po < .1 && f.open >= .1) w.ev('jawopen', mx, my); if (po > .1 && f.open <= .1) w.ev('jawshut', mx, my);
    },
    onDeath(w, f) { if (f.st === 'dying') return false; const p = w.p; if (!p.alive) { p.alive = true; p.x = p.px = w.camX - 9.5; p.y = p.py = 0; w.deadT = 0; w.over = false; } p.inv = 99; /* a last-second trade still counts as a win */ f.st = 'dying'; f.stT = 0; f.hp = 1; f.beam = 0; f.phase = 3; for (const q of [...f.eyes, ...f.claws, f.tail]) if (!q.dead) { q.dead = true; w.ev('boom', q.x, q.y, 1.6, 0, { k: q.k }); } for (const o of w.foes) if (o.k === 'larva' || o.k === 'mine') w.kill(o, 'chain'); for (const b of w.bul) { b.dead = true; w.ev('bfade', b.x, b.y); } w.freeze = .25; w.ev('bossdie', f.x, f.y); return false; },
  },
  // shoulder braziers that keep firing until destroyed
  pyre: { init() { }, update(w, f, dt) { const b = f.boss; f.x = b.x + .9; f.y = b.y + f.side * 3.55; f.a = PI; if (b.st === 'enter') { f.ghost = b.stT < 4; return; } f.ghost = false; f.cd -= dt * w.rate; f.tell = f.cd < .45 ? 1 - f.cd / .45 : 0; if (f.cd <= 0) { f.cd = b.phase === 1 ? 2.5 : 2.1; if (w.canFire(f.x, f.y, 4)) { w.fan(f.x - .6, f.y, w.aim(f.x, f.y), b.phase, .32, 7.8); w.ev('fire', f.x - .7, f.y, PI); } } } },
  // scythe arms: raise, hold (warning), slash across half of the arena
  claw: {
    init() { }, update(w, f, dt) {
      const b = f.boss, s = f.side; f.stT += dt; const sh = [b.x + 2.2, b.y + s * 4.3]; const rest = [b.x - 2.4 + sin(f.t * .9 + s) * .3, b.y + s * (6.2 + sin(f.t * 1.2 + s) * .25)]; let tx = rest[0], ty = rest[1], k = 4; f.tell = 0;
      if (f.st === 'raise') { tx = b.x - 1.2; ty = s * 7.7; k = 6; f.tell = sat(f.stT / .85); if (f.stT < .5) f.ty += clamp(w.p.y - f.ty, -3 * dt, 3 * dt); if (f.stT > .85) { f.st = 'slash'; f.stT = 0; f.fx = f.wx; f.fy = f.wy; w.ev('slash', f.wx, f.wy, s); } }
      else if (f.st === 'slash') { const u = sat(f.stT / .42), e = 1 - (1 - u) ** 2.2; const ex = w.camX - 8.5, ey = clamp(f.ty, -7.2, 7.2); f.wx = lerp(f.fx, ex, e); f.wy = lerp(f.fy, ey, Math.pow(u, .55)); if (f.stT > .62) { f.st = 'back'; f.stT = 0; } } else if (f.st === 'back') { k = 3.2; if (f.stT > 1.0) f.st = 'idle'; }
      if (f.wx === undefined) { f.wx = tx; f.wy = ty; } if (f.st !== 'slash') { f.wx += (tx - f.wx) * min(1, dt * k); f.wy += (ty - f.wy) * min(1, dt * k); } f.wx += w.scrollV * dt; f.x = f.wx; f.y = f.wy; f.a = f.pa = 0;
      const E = elbow(sh[0], sh[1], f.wx, f.wy, 9.5, 11.5, -s); f.sh = sh; f.el = E; const H = [[0, 0, .55, 1], [-.75, -s * .15, .38, 1], [.9, s * .1, .42, 1]]; for (let i = 1; i < 9; i++) { const q = i / 9; H.push([lerp(0, E[0] - f.x, q), lerp(0, E[1] - f.y, q), .36 + .14 * q, 1]); } f.hits = H; f.R = 16; f.ghost = b.st === 'enter' && b.stT < 3;
    },
  },
  // tail strike: a warning line, then the stinger lances along it
  tail: {
    init() { }, update(w, f, dt) { const b = f.boss; f.stT += dt; f.a = f.pa = 0; f.R = 40; const root = [b.x + 5, b.y]; if (f.st === 'idle') { f.ghost = true; f.ext = 0; f.x = root[0]; f.y = root[1]; return; } if (f.st === 'aim') { f.ghost = true; f.tell = sat(f.stT / 1.05); if (f.stT < .7) f.ty += clamp(w.p.y - f.ty, -4 * dt, 4 * dt); f.ext = 0; f.x = w.camX + HW; f.y = f.ty; if (f.stT > 1.05) { f.st = 'hit'; f.stT = 0; f.ghost = false; w.ev('lance', w.camX + HW, f.ty); } return; } f.tell = 0;
      if (f.st === 'hit') { f.ext = 1 - (1 - sat(f.stT / .22)) ** 2; if (f.stT > .75) { f.st = 'pull'; f.stT = 0; } } else if (f.st === 'pull') { f.ext = 1 - sat(f.stT / .5); if (f.stT > .5) { f.st = 'idle'; } } f.x = w.camX + lerp(HW + 3, -11.5, f.ext); f.y = f.ty; const H = [[0, 0, .42, 1]]; const n = 16, L = (w.camX + HW + 2 - f.x) / n; for (let i = 1; i <= n; i++) H.push([i * L, 0, .40, 1]); f.hits = H; },
  },
};
