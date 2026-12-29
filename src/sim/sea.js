// Life under the ice: how everything in stage 2 behaves. Same conventions as foes.js.
import { clamp, lerp, sin, cos, abs, min, max, hypot, atan2, exp, PI, TAU, wrapA, approach, sat, smooth, easeOut } from '../core/math.js';
const HW = 16, HH = 9; let make, onPath, waiting, drop;
export const linkSea = o => { ({ make, onPath, waiting, drop } = o); };
export const SEASTAT = {
  dart: { hp: 1, r: .52, score: 110, size: .8 }, jelly: { hp: 5, r: .8, score: 300, size: 1.0 }, puffer: { hp: 9, r: .6, score: 450, size: 1.4 }, squid: { hp: 7, r: .7, score: 400, size: 1.1 }, ray: { hp: 5, r: .9, score: 450, size: 1.2 }, angler: { hp: 15, r: 1.0, score: 1000, size: 1.7 },
  urchin: { hp: 5, r: .7, score: 250, size: 1.0 }, clam: { hp: 8, r: .9, score: 500, size: 1.2 }, moray: { hp: 12, r: .75, score: 900, size: 1.4 }, vent: { hp: 1e9, r: .5, score: 0 }, nauti: { hp: 125, r: 1.4, score: 20000, size: 3.4 },
};
const seg2 = (px, py, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, t = sat(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy + 1e-9)); return hypot(px - ax - dx * t, py - ay - dy * t); };
export const SEA = {
  // small predators: stream past, follow a curve, or circle first and then dash one after the other
  dart: {
    init(w, f, e) {
      f.mode = e.mode || 'wave'; f.shoot = e.shoot && f.idx % e.shoot === 0; if (f.mode === 'wave') { f.vs = e.vs ?? -7.4; f.amp = e.amp ?? 1.6; f.fq = e.fq ?? .5; f.ph = (e.ph ?? 0) + (e.dph ?? .5) * f.idx; f.y = f.py = f.y0 + f.amp * sin(f.ph); }
      if (f.mode === 'path') { f.path = e.path; f.flip = e.flip ? -1 : 1; f.sp = e.sp ?? 10; f.sat = e.sat ?? .42; f.keep = true; const q = onPath(f.path, 0); f.x = f.px = w.camX + q[0]; f.y = f.py = q[1] * f.flip; } if (f.mode === 'swirl') { f.keep = true; f.cx = e.cx ?? 6; f.rad = e.rad ?? 3.1; f.n = e.n || 1; f.hold = (e.hold ?? 2.3) + f.idx * (e.every ?? .30); f.dir = e.flip ? -1 : 1; f.vx = -9; f.vy = 0; f.a = f.pa = PI; }
    },
    update(w, f, dt) {
      if (f.mode === 'path') { if (f.wait > 0) { f.wait -= dt; f.t = 0; f.ghost = f.wait > 0; } const q = onPath(f.path, f.t * f.sp); if (!q) { f.gone = true; return; } const ox = f.x - w.camX + w.scrollV * dt, oy = f.y; f.x = w.camX + q[0]; f.y = q[1] * f.flip; if (f.ghost) { f.px = f.x; f.py = f.y; return; } const vx = q[0] - ox, vy = f.y - oy; if (abs(vx) + abs(vy) > 1e-5) f.a = atan2(vy, vx); if (f.shoot && f.t * f.sp > f.sat * 40) { f.shoot = false; if (w.canFire(f.x, f.y, 5)) w.bullet(f.x, f.y, w.aim(f.x, f.y), 7.4); } return; }
      if (waiting(w, f, dt)) return; if (f.mode === 'wave') { f.x += (w.scrollV + f.vs) * dt; f.y = f.y0 + f.amp * sin(TAU * f.fq * f.t + f.ph); f.a = PI + clamp((f.y - f.py) * -9, -.7, .7); if (f.shoot && f.x - w.camX < 9.5) { f.shoot = false; if (w.canFire(f.x, f.y, 5)) w.bullet(f.x - .5, f.y, w.aim(f.x, f.y), 7.2); } return; }
      if (f.t < f.hold) { const a = f.t * 2.5 * f.dir + f.idx / f.n * TAU, tx = w.camX + f.cx + cos(a) * f.rad, ty = f.y0 + sin(a) * f.rad * .9, k = min(1, dt * 7); f.vx += (clamp((tx - f.x) * 5, -13, 13) - f.vx) * k; f.vy += (clamp((ty - f.y) * 5, -13, 13) - f.vy) * k; f.x += (f.vx + w.scrollV) * dt; f.y += f.vy * dt; f.a += clamp(wrapA(atan2(f.vy, f.vx) - f.a), -9 * dt, 9 * dt); f.hd = f.a; f.tt = .40; return; }
      let v = 14; if (f.tt > 0) { f.tt -= dt; f.tell = 1 - f.tt / .40; f.hd += clamp(wrapA(w.aim(f.x, f.y) - f.hd), -8 * dt, 8 * dt); v = -1.6; } else f.tell = 0; f.x += (cos(f.hd) * v + w.scrollV) * dt; f.y += sin(f.hd) * v * dt; f.a = f.hd; if (abs(f.x - w.camX) > HW + 3 || abs(f.y) > HH + 3) f.gone = true;
    }, onDeath: drop,
  },
  // neighbours in a group are joined by an arc that switches on and off; killing one breaks it
  jelly: {
    init(w, f, e) { f.vs = e.vs ?? -1.7; f.amp = e.amp ?? 1.1; f.fq = e.fq ?? .15; f.ph = e.ph ?? 0; f.off = e.off ?? 0; f.pOn = e.on ?? 1.05; f.pOff = e.pOff ?? 1.8; const q = w.foes[w.foes.length - 2]; if (f.idx > 0 && q && q.k === 'jelly' && !e.loose) f.link = q; f.on = false; f.a = f.pa = 0; },
    update(w, f, dt) {
      if (waiting(w, f, dt)) return; f.pulse = max(0, sin(f.t * 3.1)); f.x += (w.scrollV + f.vs * (.55 + .9 * f.pulse)) * dt; f.y = f.y0 + f.amp * sin(TAU * f.fq * f.t + f.ph); const L = f.link; if (!L || L.dead || L.gone || L.hp <= 0) { f.on = false; f.tell = 0; return; }
      const T = f.pOn + f.pOff, q = (w.t + f.off) % T, was = f.on; f.on = q > f.pOff; f.tell = !f.on && q > f.pOff - .55 ? (q - f.pOff + .55) / .55 : 0; if (f.on && !was && abs(w.sx(f.x)) < HW) w.ev('zap', f.x, (f.y + L.y) / 2); if (f.on && w.p.alive && min(seg2(w.p.x + .75, w.p.y, f.x, f.y, L.x, L.y), seg2(w.p.x - .3, w.p.y, f.x, f.y, L.x, L.y)) < .34) w.die('zap');
    }, onDeath: drop,
  },
  // swells with every hit and finally bursts into spines
  puffer: {
    init(w, f, e) { f.vs = e.vs ?? -2.1; f.amp = e.amp ?? .8; f.puff = 0; f.kb = 0; f.a = f.pa = PI; }, update(w, f, dt) { if (waiting(w, f, dt)) return; f.puff += (sat((1 - f.hp / f.maxHp) * 1.2) - f.puff) * min(1, dt * 9); f.kb *= exp(-dt * 3); f.x += (w.scrollV + f.vs * (1 - .5 * f.puff) + f.kb) * dt; if (w.p.alive) f.y0 += clamp(w.p.y - f.y0, -1, 1) * .55 * dt; f.y = f.y0 + f.amp * sin(f.t * 1.5 + f.seed * 6); const r = .58 + .90 * f.puff; f.hits = [[0, 0, r, 0]]; f.R = r; f.a = PI + .15 * sin(f.t * 1.5); },
    onHit(w, f) { f.kb = min(5, f.kb + 1.3); }, onDeath(w, f) { const n = 12; for (let i = 0; i < n; i++) w.bullet(f.x, f.y, f.seed + i / n * TAU, 6.4, 'needle'); w.ev('burst', f.x, f.y); drop(w, f); },
  },
  // moves in jets, fires a fan each time it slows down
  squid: {
    init(w, f, e) { f.keep = true; f.hx = e.hx ?? 8; f.stay = e.stay ?? 7; f.back = e.from === 'back'; f.cd = 0; f.sx = f.back ? -HW - 2 : HW + 2.5; f.vx = 0; f.vy = 0; f.n = 0; f.jet = 0; f.off = f.idx % 2 ? -2.3 : 2.3; f.x = f.px = w.camX + f.sx; f.a = f.pa = f.back ? 0 : PI; if (f.back) { f.wait += 1; f.ghost = true; } },
    update(w, f, dt) {
      if (f.wait > 0) { if (f.back && !f.warned && f.wait < 1.05) { f.warned = true; w.ev('behind', 0, f.y); } f.wait -= dt; f.t = 0; f.x = f.px = w.camX + f.sx; f.ghost = f.wait > 0; if (f.ghost) return; } const out = f.t > f.stay, tx = out ? f.sx + 3 : f.hx + sin(f.n * 2.1) * 2, ty = out ? f.y : f.back && f.sx < 1 ? (f.y0 > 0 ? 6.4 : -6.4) : clamp(w.p.y + f.off, -7, 7); if (out) { f.z = (f.z || 0) - 7 * dt; if (f.z < -1) { f.ghost = true; f.noLock = true; } if (f.z < -13) f.gone = true; } f.cd -= dt;
      if (f.cd <= 0) { f.n++; const a = atan2(ty - f.y, tx - f.sx), v = clamp(hypot(tx - f.sx, ty - f.y) * 2.5, 4, out || f.n < 3 ? 17 : 12); f.vx = cos(a) * v; f.vy = sin(a) * v; f.cd = .95; f.jet = 1; f.shot = f.n > 1 && !out; w.ev('ink', f.x, f.y, a); } const k = exp(-2.3 * dt); f.vx *= k; f.vy *= k; f.jet *= exp(-4 * dt); f.sx += f.vx * dt; f.y += f.vy * dt; const X = w.camX + f.sx, d = w.terrain.dist(X, f.y); if (d < .95) { const n = w.terrain.normal(X, f.y); f.sx += n[0] * (.95 - d) * 8 * dt; f.y += n[1] * (.95 - d) * 14 * dt; } f.x = w.camX + f.sx;
      f.tell = f.shot ? sat(1 - (f.cd - .42) / .45) : 0; if (f.shot && f.cd < .42) { f.shot = false; if (w.canFire(f.x, f.y, 4)) { w.fan(f.x, f.y, w.aim(f.x, f.y), 3, .5, 7.2); w.ev('fire', f.x, f.y, f.a); } } f.a += clamp(wrapA((out ? atan2(f.vy, f.vx) : w.aim(f.x, f.y)) - f.a), -5 * dt, 5 * dt); 
    }, onDeath(w, f) { w.ev('ink', f.x, f.y, 0, 1); drop(w, f); },
  },
  // comes up from the deep underneath the player
  ray: {
    init(w, f, e) { f.keep = true; f.ghost = true; f.noLock = true; f.T0 = e.rise ?? 1.6; f.sx = e.sx ?? 2; f.z = -11; f.y = f.py = f.y0; f.a = f.pa = PI; f.x = f.px = w.camX + f.sx; },
    update(w, f, dt) {
      if (f.wait > 0) { f.wait -= dt; f.t = 0; f.x = f.px = w.camX + f.sx; return; } const q = f.t / f.T0; if (q < 1) { if (q < .70 && w.p.alive) { f.sx += clamp(w.p.x - w.camX + .4 - f.sx, -7.5 * dt, 7.5 * dt); f.y += clamp(w.p.y - f.y, -5.5 * dt, 5.5 * dt); } f.sx = clamp(f.sx, -13, 13); f.z = lerp(-11, 0, q * q * (3 - 2 * q)); f.tell = q; f.a = PI + (1 - q) * 2.2; }
      else if (!f.up) { f.up = 1; f.ghost = false; f.noLock = false; f.z = 0; f.tell = 0; w.ev('surface', w.camX + f.sx, f.y); if (w.p.alive) for (let i = 0; i < 8; i++) w.bullet(w.camX + f.sx, f.y, (i + .5) * TAU / 8, 5.6); f.hd = PI + (f.y > 0 ? -1 : 1) * .32; } else { const v = min(11, 1.5 + (f.t - f.T0) * 8); f.sx += cos(f.hd) * v * dt; f.y += sin(f.hd) * v * dt; f.a += clamp(wrapA(f.hd - f.a), -4 * dt, 4 * dt); if (f.sx < -HW - 3 || abs(f.y) > HH + 3) f.gone = true; } f.x = w.camX + f.sx; const c = f.z > -.8 ? 0 : 1; f.hits = [[.1, 0, .72, 0, c], [-.05, .85, .5, 0, c], [-.05, -.85, .5, 0, c]]; f.R = 1.5;
    }, onDeath: drop,
  },
  // waits in the dark behind a tempting light
  angler: {
    init(w, f, e) { f.st = 'lure'; f.stT = 0; f.a = f.pa = PI; f.n = 0; f.open = 0; f.hits = [[.1, 0, .92, 0], [-.85, 0, .5, 0]]; f.R = 1.5; f.see = e.see ?? 7.4; f.vs = e.vs ?? 0; },
    update(w, f, dt) {
      if (waiting(w, f, dt)) return; f.stT += dt; const p = w.p, d = hypot(p.x - f.x, p.y - f.y), go = s => { f.st = s; f.stT = 0; }, sv = w.scrollV * dt; f.tell = 0; let want = 0;
      if (f.st === 'lure') { f.x += f.vs * dt; f.y = f.y0 + .35 * sin(f.t * 1.1); if (p.alive && w.sx(f.x) < 11.5 && d < f.see) { go('wake'); w.ev('wake', f.x, f.y); } } else if (f.st === 'wake') { want = 1; f.x += sv * .7; f.tell = sat(f.stT / .55); f.a += clamp(wrapA(w.aim(f.x, f.y) - f.a), -5 * dt, 5 * dt); if (f.stT > .58) { f.hd = f.a; go('lunge'); w.ev('lunge', f.x, f.y, f.hd); } }
      else if (f.st === 'lunge') { want = f.stT < .42 ? 1 : 0; const v = 17 * exp(-2.4 * f.stT); f.x += cos(f.hd) * v * dt + sv; f.y += sin(f.hd) * v * dt; if (f.stT > .8) { f.n++; go(f.n < 2 && p.alive ? 'rest' : 'leave'); } } else if (f.st === 'rest') { f.x += sv * .8; f.a += clamp(wrapA(w.aim(f.x, f.y) - f.a), -2.6 * dt, 2.6 * dt); if (f.stT > .75) go('wake'); } else { f.a += clamp(wrapA(PI - f.a), -2 * dt, 2 * dt); f.x += cos(f.a) * 4 * dt; f.y += sin(f.a) * 4 * dt; }
      f.y = clamp(f.y, -8, 8); f.open = approach(f.open, want, dt * 5);
    }, onDeath: drop,
  },
  // ---- on the walls
  urchin: {
    init(w, f, e) { f.x += f.nx * .30; f.y += f.ny * .30; f.per = e.per ?? 2.0; f.cd = e.cd ?? .5 + f.seed; f.hits = [[0, 0, .72, 0]]; f.R = .8; f.nn = e.nn ?? 5; f.k2 = 0; },
    update(w, f, dt) { const s = w.sx(f.x); if (s > HW - .8 || s < -HW + 1) return; f.cd -= dt * w.rate; f.tell = f.cd < .5 ? 1 - f.cd / .5 : 0; if (f.cd <= 0) { f.cd = f.per; f.k2++; if (w.canFire(f.x, f.y, 2.6)) { for (let i = 0; i < f.nn; i++) w.bullet(f.x + f.nx * .5, f.y + f.ny * .5, f.na + ((i + (f.k2 & 1 ? .5 : 0)) / (f.nn - .5) - .5) * 2.3, 6.2, 'needle'); w.ev('fire', f.x + f.nx * .7, f.y + f.ny * .7, f.na); } } }, onDeath: drop,
  },
  // only soft while it is open to spit a pearl
  clam: {
    init(w, f, e) { f.x += f.nx * .20; f.y += f.ny * .20; f.open = 0; f.cy = e.cy ?? f.seed * 1.2; f.shut = e.shut ?? 1.5; f.n = 0; f.R = 1.6; f.hits = [[.55, 0, .82, 0], [-.1, 0, .7, 0]]; }, guard(w, f, d) { return f.open > .35 ? d : 0; },
    update(w, f, dt) { const s = w.sx(f.x); if (s > HW - .5 || s < -HW + 1) { f.open = approach(f.open, 0, dt * 4); return; } f.cy += dt * w.rate; const q = f.cy % (f.shut + 2.0); f.tell = q > f.shut - .1 && q < f.shut + .55 ? sat((q - f.shut + .1) / .6) : 0; const o = q > f.shut && q < f.shut + 1.75 ? 1 : 0, was = f.open; f.open = approach(f.open, o, dt * (o ? 2.6 : 5)); if (was <= 0 && f.open > 0) w.ev('clam', f.x, f.y); if (was > .1 && f.open <= .1) w.ev('clamp', f.x, f.y); if (q > f.shut + .6 && q < f.shut + 1.7) { if (f.n === 0) { f.n = 1; if (w.canFire(f.x, f.y, 3)) { w.bullet(f.x + f.nx * 1.0, f.y + f.ny * 1.0, w.aim(f.x, f.y), 4.7, 'big', { home: .75 }); w.ev('fire', f.x + f.nx, f.y + f.ny, f.na, 1); } } } else f.n = 0; }, onDeath: drop,
  },
  // sits in a hole, takes aim, then shoots out across the corridor
  moray: {
    init(w, f, e) { f.bx = f.x; f.by = f.y; f.L = e.len ?? 7.6; f.len = 0; f.st = 'hide'; f.stT = 0; f.aimA = f.na; f.ghost = true; f.noLock = true; f.R = 10; f.a = f.pa = 0; f.cool = .15; f.see = e.see ?? 8.5; },
    update(w, f, dt) {
      f.stT += dt; const p = w.p, s = w.sx(f.bx), go = q => { f.st = q; f.stT = 0; }; f.tell = 0; if (f.st === 'hide') { f.len = 0; if (p.alive && s < 13.5 && s > -14 && abs(p.x - f.bx) < f.see && f.stT > f.cool) go('aim'); } else if (f.st === 'aim') { f.tell = sat(f.stT / .95); if (f.stT < .55) { const q = f.na + clamp(wrapA(atan2(p.y - f.by, p.x + 1.2 - f.bx) - f.na), -1.0, 1.0); f.aimA += clamp(wrapA(q - f.aimA), -7 * dt, 7 * dt); } if (f.stT > .95) { go('strike'); w.ev('lunge', f.bx, f.by, f.aimA); } } else if (f.st === 'strike') { f.len = f.L * easeOut(sat(f.stT / .22)); if (f.stT > .50) go('back'); } else { f.len = f.L * (1 - smooth(0, .6, f.stT)); if (f.stT > .65) { go('hide'); f.cool = 1.7; } }
      const c = cos(f.aimA), n = sin(f.aimA), bend = u => sin(u * PI) * .45 * sin(f.t * 5 + f.seed * 6); f.x = f.bx + c * f.len; f.y = f.by + n * f.len; f.ghost = f.len < .6; f.noLock = f.ghost; const H = [[0, 0, .74, 0]]; f.seg = []; for (let d = .95; d < f.len + .4; d += .92) { const u = 1 - d / (f.len + .4), b = bend(u), x = f.bx + c * (f.len - d) - n * b, y = f.by + n * (f.len - d) + c * b; f.seg.push([x, y]); if (d < f.len) H.push([x - f.x, y - f.y, .40, 1]); } f.hits = H;
    }, onDeath(w, f) { w.ev('chain', f.x, f.y, 0, 0, f.seg.map(q => [q[0], q[1], 0])); drop(w, f); },
  },
  // hot spring: a scalding plume that reaches part of the way across
  vent: {
    init(w, f, e) { f.ghost = true; f.noLock = true; f.reach = e.reach ?? 8.5; f.off = e.off ?? 0; f.pOn = e.on ?? 1.15; f.pOff = e.pOff ?? 1.9; f.len = 0; f.R = 2; f.x += f.nx * .3; f.y += f.ny * .3; },
    update(w, f, dt) { const T = f.pOn + f.pOff, q = (w.t + f.off) % T, was = f.on, p = w.p; f.on = q > f.pOff; f.tell = !f.on && q > f.pOff - .6 ? (q - f.pOff + .6) / .6 : 0; if (f.on && !was && abs(w.sx(f.x)) < HW) w.ev('steam', f.x, f.y, f.na); f.len = f.on ? f.reach * easeOut(sat((q - f.pOff) / .25)) : max(0, f.len - dt * 26); if (f.len > .6 && p.alive) { const dx = p.x + .2 - f.x, dy = p.y - f.y, u = dx * f.nx + dy * f.ny, v = abs(-dx * f.ny + dy * f.nx); if (u > -.3 && u < f.len && v < .60 + .070 * u) w.die('vent'); } },
  },
  // mid-level guardian: fires with its head out, then pulls in and bounces around the arena like a pinball
  nauti: {
    init(w, f) { f.keep = true; f.mid = true; f.sx = HW + 7; f.x = f.px = w.camX + f.sx; f.y = f.py = -1.5; f.st = 'in'; f.stT = 0; f.out = 0; f.spin = 0; f.rot = 0; f.prot = 0; f.a = f.pa = 0; f.n = 0; f.k2 = 0; f.R = 3.6; w.ev('mid', f.x, f.y); }, guard(w, f, d) { return f.st === 'in' ? 0 : d; },
    update(w, f, dt) {
      f.stT += dt; const p = w.p, mad = f.hp < f.maxHp * .45, home = 9.0, go = s => { f.st = s; f.stT = 0; f.n = 0; }, mx = f.x - 2.6, my = f.y + 1.93, beat = (from, per, cnt, fn) => { if (w.ace) per /= 1.2; if (f.stT > from && f.n < cnt && f.stT >= from + f.n * per) { if (p.alive) fn(f.n); f.n++; } }; f.mad = mad; f.tell = 0; if (f.st === 'gun') f.line = false; if (f.t > 95 && Math.floor(f.t * .5) !== Math.floor((f.t - dt) * .5)) w.hurt(f, 12, f.x - 2, my, 'chain');
      if (f.st === 'in') { f.sx += (home - f.sx) * min(1, dt * 1.4); f.out = approach(f.out, f.stT > 2.1 ? 1 : 0, dt * 1.6); if (f.stT > 3.3) go('gun'); }
      else if (f.st === 'gun') {
        f.out = approach(f.out, 1, dt * 2); f.sx += (home + sin(f.t * .7) * .6 - f.sx) * min(1, dt * 1.6); f.y += clamp((clamp(p.y * .75, -4.4, 4.4) - 1.93 - f.y) * 1.3, -2.8, 2.8) * dt; f.spin += (sin(f.t * 1.3) * .25 - f.spin) * dt * 4; const K = f.k2 % 3; if (f.stT < .7) f.tell = f.stT / .7;
        if (K === 0) beat(.75, .70, mad ? 5 : 4, i => { w.fan(mx, my, w.aim(mx, my), (i % 2 ? 4 : 5) + (mad ? 1 : 0), 1.05, 7.1); w.ev('fire', mx, my, PI, 1); }); if (K === 1) beat(.75, .085, mad ? 40 : 32, i => { w.bullet(mx, my, PI + sin(i * .23) * 1.25, 6.5); if (mad) w.bullet(mx, my, PI - sin(i * .23) * 1.25, 5.5); if (i % 4 === 0) w.ev('fire', mx, my, PI); });
        if (K === 2) { if (f.n === 0 && f.stT > .75) for (let i = 0; i < 6; i++) { const q = make(w, 'dart', mx, my, { idx: i, wait: 0 }); SEA.dart.init(w, q, { mode: 'swirl', n: 6, cx: 1.5, rad: 3.4, hold: 1.3, every: .34 }); q.y0 = clamp(f.y, -3, 3); q.vx = -8; q.vy = (i - 2.5) * 3; } beat(.75, .42, 6, i => { w.bullet(mx, my, w.aim(mx, my), 9.5, 'needle'); w.ev('fire', mx, my, PI); }); }
        if (f.stT > 4.1) { go('coil'); w.ev('coil', f.x, f.y); }
      } else if (f.st === 'coil') { f.out = approach(f.out, 0, dt * 3); f.spin += (15 * sat(f.stT) - f.spin) * dt * 5; f.tell = sat(f.stT / 1.05); f.sx += (home + 1.1 - f.sx) * dt * 2; if (f.stT < .75 || !f.vx) { const a = w.aim(f.x, f.y), v = mad ? 12.2 : 10.4; f.vx = cos(a) * v; f.vy = sin(a) * v; } f.line = f.stT > .3; if (f.stT > 1.2) { f.left = mad ? 5 : 3; f.hang = 0; go('roll'); w.ev('roll', f.x, f.y); } }
      else if (f.st === 'roll') {
        f.out = 0; f.spin = 15; f.line = f.hang > 0; if (f.hang > 0) f.hang -= dt; else { f.sx += f.vx * dt; f.y += f.vy * dt; } let hx = 0, hy = 0; if (abs(f.sx) > HW - 3 && f.sx * f.vx > 0) hx = f.sx > 0 ? -1 : 1; if (abs(f.y) > 5.6 && f.y * f.vy > 0) hy = f.y > 0 ? -1 : 1;
        if (hx || hy) { const v = hypot(f.vx, f.vy); if (hx) f.vx *= -1; if (hy) f.vy *= -1; const a = w.aim(f.x, f.y), q = hypot(p.x - f.x, p.y - f.y) > 9.5 ? .5 : 0; let ux = f.vx / v * (1 - q) + cos(a) * q, uy = f.vy / v * (1 - q) + sin(a) * q; f.hang = mad ? .20 : .28; if (hx && ux * hx < .3) ux = hx * .3; if (hy && uy * hy < .3) uy = hy * .3; const l = hypot(ux, uy); f.vx = ux / l * v; f.vy = uy / l * v; f.left--; w.ev('thud', f.x - hx * 2.8, f.y - hy * 2.8); const n = mad ? 9 : 7; for (let i = 0; i < n; i++) w.bullet(f.x - hx * 2, f.y - hy * 2, f.left * .4 + i * TAU / n, 5.0); } if (f.left <= 0 && f.sx > -4 || f.stT > 6) go('home');
      } else { f.line = false; f.spin += (0 - f.spin) * dt * 3; f.sx += clamp((home - f.sx) * 2.2, -11, 11) * dt; f.y += (-1.5 - f.y) * dt * 1.6; f.out = approach(f.out, f.stT > .9 ? 1 : 0, dt * 1.5); if (f.stT > 2.7) { f.k2++; go('gun'); } }
      f.prot = f.rot; f.rot += f.spin * dt; if (f.st !== 'coil' && f.st !== 'roll') f.rot += wrapA(-f.rot) * min(1, dt * 2.4); f.x = w.camX + f.sx; f.hits = [[0, 0, 2.5, 1]]; if (f.out > .3) f.hits.push([-1.3 - 1.25 * f.out, 1.93, .98, 0]);
    },
    onDeath(w, f) { w.hold = null; w.ev('midwin', f.x, f.y); for (const b of w.bul) { b.dead = true; w.ev('bfade', b.x, b.y); } for (const o of w.foes) if (o.k === 'dart') w.kill(o, 'chain'); },
  },
};
