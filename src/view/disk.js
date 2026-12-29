// The change of stage: a floppy disk slides in, the drive chatters, the raster bars dance.
import { text, width } from './font.js';
import { sin, cos, min, max, sat, floor, easeOut, easeInOut, lerp } from '../core/math.js';
let said = 0;
export function diskScreen(hud, t, p, A) {
  const { g, W, H, f } = hud, sm = max(1, Math.round(1.3 * f)), big = Math.round(3 * f); if (t < .05) said = 0; if (t > .9 && said < 1) { said = 1; A.sfx('floppy'); }
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H); const load = t > 1.5; if (load) { const n = 30, h = H / n; for (let i = 0; i < n; i++) { const a = Math.random(); g.fillStyle = `hsl(${178 + Math.random() * 50},${55 + a * 30}%,${7 + a * 22}%)`; g.fillRect(0, i * h, W, h * Math.random()); } g.fillStyle = 'rgba(0,0,0,.9)'; g.fillRect(W * .10, H * .10, W * .8, H * .8); }
  const k = easeInOut(sat((t - .35) / .9)), S = 92 * f, dx = W / 2 - S / 2, slot = H * .50, y = lerp(H * .16, slot - S * .10, k), bw = 250 * f;
  g.fillStyle = '#c9c0ae'; g.fillRect(W / 2 - bw / 2, slot, bw, 46 * f); g.fillStyle = '#e4dccb'; g.fillRect(W / 2 - bw / 2, slot, bw, 3 * f); g.fillStyle = '#8f8877'; g.fillRect(W / 2 - bw / 2, slot + 43 * f, bw, 3 * f); g.fillStyle = '#1a1814'; g.fillRect(W / 2 - S * .60, slot + 9 * f, S * 1.2, 5 * f); 
  g.save(); g.beginPath(); g.rect(0, 0, W, slot + 12 * f); g.clip(); // the disk disappears into the slot
  g.fillStyle = '#16405e'; g.fillRect(dx, y, S, S); g.fillStyle = '#1f5a80'; g.fillRect(dx + 2 * f, y + 2 * f, S - 4 * f, S - 4 * f); g.fillStyle = '#e8eef6'; g.fillRect(dx + S * .13, y + S * .06, S * .74, S * .50); g.fillStyle = '#2aa7c9'; g.fillRect(dx + S * .13, y + S * .06, S * .74, S * .10); text(g, 'KARAPAX', W / 2, y + S * .22, max(1, Math.round(.8 * f)), 'red', 1); text(g, 'DISK 2', W / 2, y + S * .38, max(1, Math.round(1.0 * f)), 'dim', 1); g.fillStyle = '#b9c3cf'; g.fillRect(dx + S * .24, y + S * .66, S * .52, S * .34); g.fillStyle = '#16405e'; g.fillRect(dx + S * .56, y + S * .71, S * .12, S * .25); g.restore();
  g.fillStyle = '#a9a18f'; g.fillRect(W / 2 + S * .30, slot + 22 * f, 22 * f, 9 * f); g.fillStyle = load && sin(t * 47) + sin(t * 31) > -.2 ? '#ffb02e' : '#4a3512'; g.fillRect(W / 2 - bw * .42, slot + 24 * f, 14 * f, 5 * f);
  if (!load) { if (sin(t * 9) > -.5) text(g, 'PLEASE INSERT DISK 2', W / 2, H * .72, big, 'cyan', 1); return; } text(g, 'LOADING BENTHOS', W / 2, H * .70, Math.round(2.2 * f), 'cyan', 1); const q = min(p, sat((t - 1.5) / 2.4)), w2 = W * .36; hud.panel(W / 2 - w2 / 2, H * .79, w2, 6 * f); g.fillStyle = '#6fe3ff'; g.fillRect(W / 2 - w2 / 2, H * .79, w2 * q, 6 * f);
}
