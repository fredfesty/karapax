// Random button mashing through a whole stage, checking that nothing breaks. node tools/fuzz.mjs [runs] [stage] [first seed]
import { buildStage } from './play.mjs'; import { World, DT } from '../src/sim/world.js'; import { makeRng } from '../src/core/math.js'; import { Bot } from '../src/sim/bot.js';
const N = +(process.argv[2] || 40), L = buildStage(+(process.argv[3] || 1)), S0 = +(process.argv[4] || 1); let bad = 0, steps = 0, wins = 0, stuck = 0; const peak = { foes: 0, bul: 0, shots: 0, items: 0, dyn: 0 }, seen = {}; const T0 = Date.now();
for (let s = S0; s < S0 + N; s++) {
  const r = makeRng(s * 31), w = new World(L, { seed: s, cp: s % 5, lives: 3 + (s % 3) * 20, ace: s % 4 === 0 }), b = new Bot({ lag: .1, noise: .5, seed: s, style: s % 2 }), I = { x: 0, y: 0, fire: false, pod: false, rapid: false }; w.god = s % 3 === 0; let t = 0, still = 0, lastX = 0;
  try {
    while (t < 700) {
      const mix = s % 2 ? b.think(w) : I; if (r() < .03) { I.x = Math.round(r() * 2 - 1); I.y = Math.round(r() * 2 - 1); } if (r() < .02) I.fire = !I.fire; if (r() < .02) I.rapid = !I.rapid; I.pod = r() < .02; if (s % 2 && r() < .01) mix.pod = true; w.step(mix); t += DT; steps++; for (const e of w.events) seen[e.e] = (seen[e.e] || 0) + 1; w.events.length = 0;
      for (const k in peak) peak[k] = Math.max(peak[k], k === 'dyn' ? w.terrain.dyn.length : k === 'foes' ? w.foes.length : k === 'bul' ? w.bul.length : k === 'items' ? w.items.length : w.shots.length);
      if (steps % 16 === 0) { const chk = (o, n) => { for (const k of ['x', 'y', 'vx', 'vy', 'a', 'hp', 'r']) if (o[k] !== undefined && !Number.isFinite(o[k])) throw new Error(`${n} ${o.k || ''}.${k} = ${o[k]}`); }; chk(w.p, 'player'); chk(w.pod, 'pod'); for (const f of w.foes) chk(f, 'foe'); for (const q of w.bul) chk(q, 'bullet'); for (const q of w.shots) chk(q, 'shot'); if (!Number.isFinite(w.camX) || !Number.isFinite(w.score)) throw new Error('camX/score'); }
      if (Math.abs(w.camX - lastX) > .5) { lastX = w.camX; still = 0; } else still += DT; if (still > 260 && w.god) { stuck++; console.log('stuck run', s, 'at', w.camX.toFixed(0), 'foes', w.foes.map(f => f.k).join(',').slice(0, 80)); break; }
      if (w.over && !w.respawn()) break; if (w.won) { wins++; break; }
    }
  } catch (e) { bad++; console.log('run', s, 'at', w.camX.toFixed(1), e.stack.split('\n').slice(0, 3).join(' | ')); }
}
console.log(`${N} runs, ${(steps / 1e6).toFixed(1)}M steps in ${((Date.now() - T0) / 1000).toFixed(0)}s, errors ${bad}, stuck ${stuck}, wins ${wins}, peaks ${JSON.stringify(peak)}`); console.log('events', JSON.stringify(seen));
