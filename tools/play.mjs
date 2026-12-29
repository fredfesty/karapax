// Headless playtests: node tools/play.mjs [runs] [lag] [noise] [--cp n] [--god] [--trace]
import { readdirSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decode } from './bake.mjs';
import { buildLevel } from '../src/sim/level.js';
import { buildSea } from '../src/sim/level2.js';
export const buildStage = n => n === 2 ? buildSea(slices()) : buildLevel(slices());
import { World, DT } from '../src/sim/world.js';
import { Bot } from '../src/sim/bot.js';
const C = join(dirname(fileURLToPath(import.meta.url)), '../assets/cache');
export function slices() { const S = {}; for (const f of readdirSync(C).filter(f => /^([woird]_|[ird]_pillar).*\.bin$/.test(f))) { const m = decode(readFileSync(join(C, f))); if (m.slice) S[m.name] = m.slice; } return S; }
export function run(level, { lag, noise, seed, cp = 0, lives = 99, god = false, maxT = 900, style = 0, onStep, ace = false, human = 0, thrust = 0 }) {
  const w = new World(level, { seed, cp, lives, ace, thrust }), b = new Bot(Object.assign({ lag, noise, seed: seed * 77 + 5, style }, human ? [null, { every: 10, focus: 9, blur: .15, look: .75 }, { every: 14, focus: 6, blur: .28, look: .65 }, { every: 18, focus: 4, blur: .4, look: .55 }][human] : {})); w.god = god; const deaths = []; let t = 0, bossAt = 0, midAt = 0, clear = 0; const items = {};
  while (t < maxT) { w.step(b.think(w)); t += DT; for (const e of w.events) { if (e.e === 'die') deaths.push({ x: +w.camX.toFixed(0), by: e.o, cp: w.cp }); if (e.e === 'bossin') bossAt = t; if (e.e === 'mid') midAt = t; if (e.e === 'midwin') items.mid = +(t - midAt).toFixed(0); if (e.e === 'item') items[e.o] = (items[e.o] || 0) + 1; } if (onStep) onStep(w); w.events.length = 0; if (w.over) { if (!w.respawn()) break; } if (w.won) { clear = t; break; } }
  return { deaths, clear, bossT: clear ? clear - bossAt : 0, t, score: w.score, items, w, godhits: w.stats.by || [] };
}
if (process.argv[1] && fileURLToPath(import.meta.url).toLowerCase() === process.argv[1].replace(/\//g, '\\').toLowerCase()) {
  const a = process.argv.slice(2), n = +(a[0] || 8), lag = +(a[1] || .18), noise = +(a[2] || .15), opt = k => { const i = a.indexOf('--' + k); return i < 0 ? undefined : a[i + 1] === undefined || a[i + 1].startsWith('--') ? true : +a[i + 1]; }; const level = buildStage(opt('stage') || 1), T0 = Date.now(); const by = {}, zone = {}; let cl = 0, D = 0, bt = 0;
  for (let i = 0; i < n; i++) { const r = run(level, { lag, noise, seed: i + 1, cp: opt('cp') || 0, god: !!opt('god'), style: opt('style') || 0, ace: !!opt('ace'), human: opt('human') || 0, thrust: opt('thrust') || 0 }); if (r.clear) { cl++; bt += r.bossT; } D += r.deaths.length; for (const d of r.deaths) { by[d.by] = (by[d.by] || 0) + 1; const z = Math.floor(d.x / 20) * 20; zone[z] = (zone[z] || 0) + 1; } if (a.includes('--trace')) console.log(i, r.clear ? 'CLEAR ' + r.clear.toFixed(0) + 's' : 'not cleared at ' + r.w.camX.toFixed(0), 'deaths', r.deaths.length, 'boss', r.bossT.toFixed(0), 'score', r.score, JSON.stringify(r.items), opt('god') ? r.godhits.map(h => h[0] + '@' + h[1]).join(' ') : r.deaths.map(d => d.by + '@' + d.x).join(' ')); }
  console.log(`${n} runs lag ${lag} noise ${noise}: cleared ${cl}, deaths/run ${(D / n).toFixed(1)}, boss ${(bt / Math.max(cl, 1)).toFixed(0)}s, ${((Date.now() - T0) / 1000).toFixed(1)}s`); console.log(' killers', JSON.stringify(Object.fromEntries(Object.entries(by).sort((a, b) => b[1] - a[1])))); console.log(' where  ', JSON.stringify(zone));
}
