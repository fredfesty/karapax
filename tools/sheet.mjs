// Contact sheets of a whole run: node tools/sheet.mjs outPrefix cp seconds step [w h cols rows]
import { open } from './shot.mjs'; import { execFileSync } from 'node:child_process'; import { rmSync } from 'node:fs';
const [out, cp, secs, step, w = 960, h = 540, cols = 3, rows = 4] = process.argv.slice(2), g = await open({ w: +w, h: +h, query: 'test=1&q=high' }), files = [], info = [];
if (process.env.STAGE === '2') await g.eval('KX.load2().then(()=>{KX.stage(1);return 1})'); await g.eval(`KX.start(${cp},{god:${process.env.GOD === '0' ? 'false' : 'true'},seed:${process.env.SEED || 3}});1`); let t = 0, i = 0; while (t < +secs) { const r = JSON.parse(await g.eval(`(()=>{KX.run(${step}-.4);KX.play(.4,60);return JSON.stringify(KX.info())})()`)); t += +step; const f = `${out}_f${i++}.jpg`; await g.shot(f); files.push(f); info.push(r.cam.toFixed(0)); if (await g.eval('KX.w.won')) break; }
if (g.logs.length) console.log([...new Set(g.logs)].slice(0, 6).join('\n')); g.close();
execFileSync('python', ['-c', `
import sys
from PIL import Image, ImageDraw
o=sys.argv[1]; c=int(sys.argv[2]); r=int(sys.argv[3]); inf=sys.argv[4].split(','); fs=sys.argv[5:]; n=c*r
for k in range(0,len(fs),n):
    ims=[Image.open(f).convert('RGB') for f in fs[k:k+n]]; w,h=ims[0].size; s=min(1.0,1920/(w*c)); a,b=int(w*s),int(h*s); S=Image.new('RGB',(a*c,b*((len(ims)+c-1)//c)))
    for i,im in enumerate(ims):
        im=im.resize((a,b),Image.LANCZOS); ImageDraw.Draw(im).text((a-60,b-16),'x '+inf[k+i],fill=(255,255,0)); S.paste(im,((i%c)*a,(i//c)*b))
    S.save(f'{o}_{k//n}.jpg',quality=88); print(f'{o}_{k//n}.jpg')`, out, String(cols), String(rows), info.join(','), ...files]).toString().split('\n').forEach(l => l && console.log(l)); for (const f of files) rmSync(f); setTimeout(() => process.exit(0), 500);
