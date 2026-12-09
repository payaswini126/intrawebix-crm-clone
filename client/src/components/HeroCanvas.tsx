import { useEffect, useRef } from 'react';
import { prefersReducedMotion } from '../motion';

/**
 * "Chat funnel" hero: chat bubbles stream in from seven channel orbs and drop into one shared inbox.
 * Cursor = magnet that pulls bubbles, drag = grab and fling a bubble, scroll = bubbles sort into pipeline lanes.
 */
const ORBS = [
  { icon: '💬', c: '#BDEFD5' }, { icon: '✈️', c: '#A9CBFA' }, { icon: '📸', c: '#F7A8D8' }, { icon: '⚡', c: '#C9C0F7' },
  { icon: '📞', c: '#DCC8F5' }, { icon: '✉️', c: '#F9D65C' }, { icon: '🌐', c: '#F8B4A8' },
];
const WORDS = ['price?', 'demo pls', '40 units', 'invoice', 'hi 👋', 'quote?', 'ship to Berlin?', 'call tmrw', '12 seats', 'signed ✍️'];
const LANES = ['#F9D65C', '#A9CBFA', '#9BE0B0'];

interface B { x: number; y: number; vx: number; vy: number; o: number; w: string; lane: number; held: boolean; life: number }

export function HeroCanvas({ onCoords }: { onCoords?: (x: number, y: number, p: number) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current!; const ctx = cv.getContext('2d')!;
    const reduce = prefersReducedMotion();
    let W = 0, H = 0, dpr = 1, raf = 0, t = 0;
    const mouse = { x: -999, y: -999, down: false };
    let held: B | null = null; let last = { x: 0, y: 0 };
    const bubbles: B[] = [];
    const resize = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      const r = cv.getBoundingClientRect(); W = r.width; H = r.height;
      cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const orbPos = (i: number) => {
      const a = Math.PI * (0.08 + (i / (ORBS.length - 1)) * 0.84);
      return { x: W / 2 - Math.cos(a) * W * 0.44, y: H * 0.14 + Math.sin(a) * H * 0.05 - (i % 2) * 18 };
    };
    const inbox = () => ({ x: W / 2, y: H * 0.9 });
    const spawn = () => {
      const o = Math.floor(Math.random() * ORBS.length); const p = orbPos(o);
      bubbles.push({ x: p.x, y: p.y, vx: (Math.random() - 0.5) * 2, vy: Math.random() * 1.5, o, w: WORDS[Math.floor(Math.random() * WORDS.length)], lane: Math.floor(Math.random() * 3), held: false, life: 0 });
      if (bubbles.length > 34) bubbles.shift();
    };
    for (let i = 0; i < 16; i++) { spawn(); const b = bubbles[i]; const f = (i / 16) * 0.9; b.x += (W / 2 - b.x) * f; b.y += (H * 0.9 - b.y) * f; b.vy = 1.5; b.life = 200; }
    const scrollP = () => Math.min(1, Math.max(0, window.scrollY / (H * 0.8)));
    const rr = (x: number, y: number, w: number, h: number, r: number) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); };
    const draw = () => {
      t++; const p = scrollP(); ctx.clearRect(0, 0, W, H);
      const ib = inbox();
      // lanes appear with scroll
      if (p > 0.02) {
        for (let l = 0; l < 3; l++) {
          const lx = W / 2 + (l - 1) * Math.min(220, W * 0.26);
          ctx.globalAlpha = p * 0.55; ctx.fillStyle = LANES[l];
          rr(lx - 70, H * 0.42, 140, H * 0.5, 28); ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
      // inbox tray
      ctx.fillStyle = '#17211F'; rr(ib.x - 120, ib.y - 26, 240, 64, 32); ctx.globalAlpha = 1 - p * 0.8; ctx.fill();
      ctx.fillStyle = '#FBF6EA'; ctx.font = '600 14px "JetBrains Mono", monospace'; ctx.textAlign = 'center';
      ctx.fillText('ONE INBOX', ib.x, ib.y + 10); ctx.globalAlpha = 1;
      // orbs
      ORBS.forEach((o, i) => {
        const q = orbPos(i); const bob = reduce ? 0 : Math.sin(t / 40 + i) * 5;
        ctx.fillStyle = o.c; ctx.beginPath(); ctx.arc(q.x, q.y + bob, 26, 0, Math.PI * 2); ctx.fill();
        ctx.lineWidth = 2; ctx.strokeStyle = '#17211F'; ctx.stroke();
        ctx.font = '22px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(o.icon, q.x, q.y + bob + 1);
      });
      if (!reduce && t % 26 === 0) spawn();
      for (const b of bubbles) {
        b.life++;
        if (!b.held) {
          const tx = p > 0.05 ? W / 2 + (b.lane - 1) * Math.min(220, W * 0.26) : ib.x;
          const ty = p > 0.05 ? H * 0.5 + ((bubbles.indexOf(b) % 8) * H * 0.05) : ib.y;
          const ddx = tx - b.x, ddy = ty - b.y, dd = Math.hypot(ddx, ddy) || 1; const sp = p > 0.05 ? Math.min(6, dd * 0.05) : 2.2; b.vx += ((ddx / dd) * sp - b.vx) * 0.05; b.vy += ((ddy / dd) * sp - b.vy) * 0.05;
          const dx = mouse.x - b.x, dy = mouse.y - b.y, d = Math.hypot(dx, dy);
          if (d < 160 && d > 1) { b.vx += (dx / d) * 0.35; b.vy += (dy / d) * 0.35; }
          b.x += b.vx; b.y += b.vy;
        }
        const w = ctx.measureText(b.w).width + 46; const o = ORBS[b.o];
        ctx.font = '600 13px "Bricolage Grotesque", system-ui'; ctx.textBaseline = 'middle';
        ctx.fillStyle = p > 0.05 ? LANES[b.lane] : o.c; ctx.strokeStyle = '#17211F'; ctx.lineWidth = 2;
        rr(b.x - w / 2, b.y - 15, w, 30, 15); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#17211F'; ctx.textAlign = 'left';
        ctx.fillText(`${o.icon} ${b.w}`, b.x - w / 2 + 12, b.y + 1);
        if (Math.hypot(b.x - ib.x, b.y - ib.y) < 40 && p < 0.05 && !b.held) { b.life = 0; const q = orbPos(b.o); b.x = q.x; b.y = q.y; b.vx = (Math.random() - 0.5) * 2; b.vy = 0; }
      }
      raf = requestAnimationFrame(draw);
    };
    const pos = (e: PointerEvent) => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const move = (e: PointerEvent) => {
      const q = pos(e); mouse.x = q.x; mouse.y = q.y;
      if (held) { held.vx = q.x - last.x; held.vy = q.y - last.y; held.x = q.x; held.y = q.y; }
      last = q; onCoords?.(Math.round(q.x), Math.round(q.y), scrollP());
    };
    const down = (e: PointerEvent) => {
      const q = pos(e); let best: B | null = null; let bd = 40;
      for (const b of bubbles) { const d = Math.hypot(b.x - q.x, b.y - q.y); if (d < bd) { bd = d; best = b; } }
      if (best) { held = best; best.held = true; cv.setPointerCapture(e.pointerId); }
    };
    const up = () => { if (held) { held.held = false; held = null; } };
    const leave = () => { mouse.x = -999; mouse.y = -999; };
    resize();
    window.addEventListener('resize', resize);
    cv.addEventListener('pointermove', move); cv.addEventListener('pointerdown', down);
    window.addEventListener('pointerup', up); cv.addEventListener('pointerleave', leave);
    if (reduce) { draw(); cancelAnimationFrame(raf); } else raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', resize); window.removeEventListener('pointerup', up); };
  }, [onCoords]);
  return <canvas ref={ref} className="hero__canvas" aria-hidden="true" />;
}
