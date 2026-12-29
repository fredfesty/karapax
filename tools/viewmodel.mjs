// Contact sheet of one or more models from several angles: node tools/viewmodel.mjs out.png ship wasp ...
import { open } from './shot.mjs';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
const [out, ...names] = process.argv.slice(2), g = await open({ query: 'test=1&q=high', w: 960, h: 540 }); const dir = dirname(out), files = [];
const V = [{ el: 1.5707 }, { el: .65, az: .9 }, { el: .5, az: -2.3 }]; await g.eval('KX.loadOnly()'); const MOOD = process.env.MOOD || 'trench'; const big = names.length === 1;
for (const n of names) { const f = n.split(':'); for (const [i, v] of V.entries()) { const r = await g.eval(`JSON.stringify(KX.view(${JSON.stringify({ name: f[0], zoom: +(f[1] || 1), mood: MOOD, ...v })}))`); if (!i) console.log(n, r); const p = join(dir, `_v_${f[0]}_${i}.png`); await g.shot(p); files.push(p); } }
if (g.logs.length) console.log(g.logs.slice(0, 12).join('\n')); g.close();
execFileSync('python', ['-c', `
import sys
from PIL import Image
fs=sys.argv[2:]; ims=[Image.open(f).convert('RGB') for f in fs]; n=3; w,h=ims[0].size; s=${big ? 0.62 : 0.5}; w2,h2=int(w*s),int(h*s)
rows=(len(ims)+n-1)//n; S=Image.new('RGB',(w2*n,h2*rows))
for i,im in enumerate(ims): S.paste(im.resize((w2,h2),Image.LANCZOS),((i%n)*w2,(i//n)*h2))
S.save(sys.argv[1])`, out, ...files]);
process.exit(0);
