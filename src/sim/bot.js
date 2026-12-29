// Plays the game. Looks ahead along a handful of straight moves and takes the safest useful one.
// `lag` delays what it sees and `noise` blurs it, to stand in for a human player. Also drives the attract mode.
import { clamp, abs, min, max, hypot, sin, cos, PI } from '../core/math.js';
import { DT, HW, HH } from './world.js';
const DIRS = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [.7, .7], [.7, -.7], [-.7, .7], [-.7, -.7], [0, .4], [0, -.4]];
export class Bot {
  constructor({ lag = 0.18, noise = 0.15, every = 5, look = 0.85, seed = 5, style = 0, focus = 0, blur = 0 } = {}) { Object.assign(this, { lag, noise, every, look, style, focus, blur }); this.q = []; this.I = { x: 0, y: 0, fire: false, pod: false, rapid: true }; this.n = 0; this.s = seed; this.dir = 0; }
  r() { this.s = (this.s * 16807) % 2147483647; return this.s / 2147483647; }
  see(w) { // snapshot of everything dangerous: x, y, vx, vy, r (screen space)
    const H = [], sv = w.scrollV; for (const b of w.bul) H.push([b.x - w.camX, b.y, b.vx, b.vy, b.r + .12, 0]);
    for (const f of w.foes) { if (f.harmless) continue; if (f.k === 'gate') { const T = f.pO + f.pC + 1.1, q = (w.t + f.off) % T; if (q > f.pO - .40 && q < T - .30) for (let y = -8; y < 8; y += .9) for (const k of [-.7, 0, .7]) H.push([f.x + k - w.camX, y, -sv, 0, .55, 1]); continue; } if (f.k === 'manta' && f.back && f.wait > 0 && f.wait < 1) { for (let x = -16; x < 2; x += 1) H.push([x, f.y + (w.p.y - f.y) * clamp((x + 16) / 16, 0, 1) * .5, 0, 0, .7, 1]); continue; } if (f.k === 'zap') { const T = f.pOn + f.pOff, q = (w.t + f.off) % T; if (q > f.pOff - .5) for (let y = f.y2; y < f.y1; y += .8) H.push([f.x - w.camX, y, -sv, 0, .5, 1]); continue; } if (f.k === 'tail' && f.st === 'aim') { for (let x = -12; x < 16; x += .9) H.push([x, f.ty, 0, 0, .7, 1]); continue; } if (f.k === 'claw' && f.st === 'raise') { for (let x = -9; x < 8; x += 1) H.push([x, f.ty + (x + 8) * .12 * f.side, 0, 0, .8, 1]); } if (f.k === 'boss' && f.st === 'beam' && f.aimA !== undefined && f.stT < 3.4) { for (const z of [0, .07, .15, .24]) { const A = f.aimA + (f.bs || 1) * z; for (let u = 1; u < 28; u += 1.1) H.push([f.x - 1.6 - w.camX + cos(A) * u, f.y + sin(A) * u, 0, 0, 1.0, 1]); } } if (f.ghost) continue; const vx = (f.x - f.px) / DT - sv, vy = (f.y - f.py) / DT, c = cos(f.a), s = sin(f.a); for (const h of f.hits) H.push([f.x + h[0] * c - h[1] * s - w.camX, f.y + h[0] * s + h[1] * c, vx, vy, h[2] + .15, 0]); if (f.k === 'mine' && f.arm > .2) H.push([f.x - w.camX, f.y, 0, 0, 2.4, 1]); }
    return H;
  }
  think(w) {
    const I = this.I; if (this.n++ % this.every) { I.pod = false; return I; } this.q.push([w.t, this.see(w)]); while (this.q.length > 2 && this.q[1][0] <= w.t - this.lag) this.q.shift(); let [ts, H] = this.q[0]; const age = w.t - ts, p = w.p;
    if (this.focus) { // people only follow the few threats that look closest, and misjudge where they are
      const X = p.x - w.camX, Y = p.y; H = H.map(h => { const dx = h[0] - X, dy = h[1] - Y, cl = -(dx * h[2] + dy * h[3]) / (hypot(dx, dy) + .1); return [hypot(dx, dy) - clamp(cl, -2, 12) * .45, h]; }).sort((a, b) => a[0] - b[0]).slice(0, this.focus).map(q => { const h = q[1].slice(); h[0] += (this.r() - .5) * 2 * this.blur; h[1] += (this.r() - .5) * 2 * this.blur; return h; }); }
    const sx = p.x - w.camX, sp = 8.6 + 1.55 * p.speed, T = w.terrain, P = w.pod;
    // where would we like to be?
    let ty = 0, tx = -8.5, tw = .05, best = 1e9, boss = w.boss, open = false; for (const f of w.foes) { if (f.ghost || f.noLock || f.hp > 1e6 || f.k === 'boss') continue; const dx = f.x - p.x; if (dx < 1.5 || f.x - w.camX > 15.5) continue; const d = dx * .35 + abs(f.y - p.y); if (d < best) { best = d; ty = f.y; tw = .10; } } if (boss && boss.st !== 'dying') { open = boss.open > .5; if (open || best > 1e8) { ty = boss.y; tw = open ? .16 : .05; } tx = -7.5; } const hub = w.foes.find(f => f.k === 'hub'); if (hub) { tx = -9; if (best > 9) { ty = hub.y; tw = .08; } }
    for (const i of w.items) { const d = hypot(i.x - p.x, i.y - p.y); if (d < 11) { tx = i.x - w.camX; ty = i.y; tw = .55; } } if (!hub && !boss) { const a = T.dist(p.x + 6, p.y) < .9 || T.dist(p.x + 4, p.y) < .9 || T.dist(p.x + 8, p.y) < .6; if (a) { let by = p.y, bd = -1e9; for (let y = -8; y <= 8; y += .5) { let m = 9; for (let d = 1; d <= 9; d += 1) m = min(m, T.dist(p.x + d, y)); const q = min(m, 1.6) * 6 - abs(y - p.y); if (q > bd) { bd = q; by = y; } } ty = by; tw = .5; tx = -9; } }
    // timed barriers: wait short of them, dash through when the window is long enough
    for (const f of w.foes) { if (f.k !== 'zap' && f.k !== 'gate') continue; const dx = f.x - p.x, wd = f.k === 'gate' ? 2.3 : 1.2; if (dx < -wd || dx > 9) continue; const T = f.k === 'zap' ? f.pOn + f.pOff : f.pO + f.pC + 1.1, q = (w.t + f.off) % T, left = f.k === 'zap' ? (q < f.pOff ? f.pOff - q : 0) : (q < f.pO ? f.pO + .2 - q : q > T - .15 ? f.pO : 0), need = (dx + wd) / (sp + 0) + .12; if (left > need || dx < .3) { tx = f.x - w.camX + 4; tw = Math.max(tw, .3); if (f.k === 'gate') { ty = f.y; tw = .6; } } else { tx = f.x - w.camX - wd - 1.4; if (f.k === 'gate') { ty = f.y; tw = .4; } } this.push = 1; break; }
    let bi = 0, bc = 1e9; const N = 11, gx = this.push ? 5 : 1; this.push = 0; for (let k = 0; k < DIRS.length; k++) {
      const [ux, uy] = DIRS[k]; let c = 0; for (let s = 1; s <= N; s++) {
        const t = this.look * s / N, mt = min(t, .45), x = clamp(sx + ux * sp * mt, -HW + 1.3, HW - 1.4), y = clamp(p.y + uy * sp * mt, -HH + .7, HH - .7), k2 = 1.25 - t; const wx = x + w.camX + w.scrollV * t, d = min(T.dist(wx + .8, y), T.dist(wx, y), T.dist(wx - .7, y)); if (d < .42) c += (s <= 5 ? 400 : 120) * k2 * (1 + (.42 - d) * 2); else if (d < .9) c += (.9 - d) * 6 * k2;
        for (const h of H) { const hx = h[0] + h[2] * (h[5] ? 0 : age + t), hy = h[1] + h[3] * (h[5] ? 0 : age + t), dx = hx - x - .15, dy = hy - y, r = h[4] + .32, q = dx * dx + dy * dy; if (q > 9) continue; const e = Math.sqrt(q) - r; if (e < .05) c += 300 * k2 * (s < 7 ? 1.4 : 1); else if (e < .8) c += (.8 - e) * 22 * k2; }
      } const ex = clamp(sx + ux * sp * .3, -14, 13), ey = p.y + uy * sp * .3; c += abs(ey - ty) * tw * 20 + abs(ex - tx) * .5 * gx + (ex > -1 && tw < .5 && gx === 1 ? (ex + 1) * 2.5 : 0) + this.r() * this.noise * 14 + (k === this.dir ? -1.2 : 0); if (c < bc) { bc = c; bi = k; }
    }
    this.dir = bi; I.x = DIRS[bi][0]; I.y = DIRS[bi][1];
    // trigger discipline: rapid fire, or hold a charge while there is nothing to hit
    const tough = (boss && !open && !w.foes.some(f => f.k === 'pyre' && abs(f.y - p.y) < 2.5)); if (tough) { I.fire = true; I.rapid = false; } else { I.fire = false; I.rapid = true; }
    I.pod = false; if (P.have && this.style === 1) { const far = (boss && boss.st !== 'enter') || hub; if (far && (P.st === 'front') && w.t % 9 < .1) I.pod = true; if (!far && P.st === 'free') I.pod = true; } return I;
  }
}
