// Screenshots at chosen moments: node tools/cap.mjs outPrefix "js" "js" ... (each js runs before its screenshot). Env: W, H, Q
import { open } from './shot.mjs';
const [out, ...js] = process.argv.slice(2), g = await open({ w: +(process.env.W || 1920), h: +(process.env.H || 1080), query: 'test=1&q=' + (process.env.Q || 'ultra') });
if (process.env.STAGE === '2') await g.eval('KX.load2().then(()=>{KX.stage(1);return 1})');
for (let i = 0; i < js.length; i++) { try { const r = await g.eval(`(async()=>{${js[i]};return JSON.stringify(KX.info())})()`); console.log(i, r); await g.shot(`${out}${js.length > 1 ? '_' + i : ''}.jpg`); } catch (e) { console.log(i, 'FAILED', e.message.slice(0, 900)); } }
if (g.logs.length) console.log([...new Set(g.logs)].slice(0, 12).join('\n')); console.log('load ms', g.load); g.close(); setTimeout(() => process.exit(0), 600);
