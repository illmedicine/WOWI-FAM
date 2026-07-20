import { useEffect, useRef } from 'react';

// Deterministic PRNG so the tree shape is stable across frames/resizes
function makePrng(seed) {
  let s = seed >>> 0;
  return () => {
    s = Math.imul(s ^ (s >>> 15), s | 1);
    s ^= s + Math.imul(s ^ (s >>> 7), s | 61);
    return ((s ^ (s >>> 14)) >>> 0) / 0x100000000;
  };
}

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

// Soft foliage puff sprite (offscreen, pre-rendered once per shade)
function makePuffSprite(hex) {
  const size = 96;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const [r, gr, b] = hexToRgb(hex);
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, `rgba(${r},${gr},${b},0.95)`);
  grad.addColorStop(0.55, `rgba(${r},${gr},${b},0.55)`);
  grad.addColorStop(1, `rgba(${r},${gr},${b},0)`);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

// Foliage shades, dark (inner/under) to light (sun-lit top edge)
const SHADES = ['#0b2a15', '#123a1e', '#1a5029', '#236636', '#2e7d43', '#3b9a54', '#4fb868', '#74d98a'];

const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (x) => { const c = clamp01(x); return c * c * (3 - 2 * c); };
const lerp = (a, b, f) => a + (b - a) * f;

export default function DnaTreeAnimation() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    const sprites = SHADES.map(makePuffSprite);
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let raf = 0;
    let W = 0, H = 0, S = 1;

    // Layout anchors (recomputed on resize)
    let CX = 0, CANOPY = null, TRUNK = null, GLOBE = null;
    let stars = [], puffs = [], branches = [], roots = [], continents = [], flies = [];

    const startTime = performance.now();

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = canvas.offsetWidth;
      H = canvas.offsetHeight;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      S = Math.max(0.55, Math.min(W, H) / 820);
      rebuild();
    }

    function rebuild() {
      const r = makePrng(0x51f7a3);
      CX = W / 2;

      CANOPY = {
        cx: CX,
        cy: H * 0.30,
        rx: Math.min(W * 0.33, H * 0.50),
        ry: H * 0.195,
        ph1: r() * Math.PI * 2,
        ph2: r() * Math.PI * 2,
      };

      GLOBE = { x: CX, y: H * 0.96, r: Math.min(W, H) * 0.185 };

      TRUNK = {
        baseY: GLOBE.y - GLOBE.r * 0.92,
        topY: H * 0.47,
        ampBase: 27 * S,
        ampTop: 11 * S,
        turns: 4.2,
        N: 140,
      };

      // Stars
      stars = Array.from({ length: 90 }, () => ({
        x: r() * W,
        y: r() * H * 0.8,
        rad: 0.3 + r() * 1.1,
        a: 0.05 + r() * 0.22,
        ph: r() * Math.PI * 2,
      }));

      // ── Canopy foliage puffs ──────────────────────────────────
      puffs = [];
      const wob = (th) =>
        1 + 0.10 * Math.sin(th * 3 + CANOPY.ph1) + 0.07 * Math.sin(th * 7 + CANOPY.ph2);
      const count = Math.max(450, Math.min(1000, Math.round((W * H) / 1700)));

      for (let i = 0; i < count; i++) {
        const th = r() * Math.PI * 2;
        const rad = Math.sqrt(r());
        const w = wob(th);
        const px = CANOPY.cx + Math.cos(th) * rad * CANOPY.rx * w;
        const sinTh = Math.sin(th);
        // Flatten the underside so it reads as a tree crown, not a ball
        const py = CANOPY.cy + sinTh * rad * CANOPY.ry * w * (sinTh > 0 ? 0.82 : 1.06);

        // Light from above: top + outer puffs get lighter shades
        const light = clamp01(0.52 - (py - CANOPY.cy) / (2 * CANOPY.ry) + rad * 0.22 + (r() - 0.5) * 0.28);
        let idx = Math.min(SHADES.length - 1, Math.floor(light * 7.2));
        if (r() < 0.04 && light > 0.55) idx = SHADES.length - 1;

        puffs.push({
          x: px,
          y: py,
          size: (20 + r() * 32) * (0.8 + light * 0.4) * S,
          idx,
          light,
          // grow outward-upward from the canopy underside
          delay: Math.hypot((px - CX) / CANOPY.rx, (py - (CANOPY.cy + CANOPY.ry)) / (CANOPY.ry * 2)) * 1.6 + r() * 0.5,
          wph: r() * Math.PI * 2,
          cycle: 14 + r() * 18,
          cph: r() * 30,
        });
      }
      puffs.sort((a, b) => a.light - b.light); // dark first = painted depth

      // ── Branch skeleton (trunk top up into canopy) ────────────
      branches = [];
      const addLimb = (x, y, ang, len, wid, depth) => {
        const ex = x + Math.sin(ang) * len;
        const ey = y - Math.cos(ang) * len;
        const mx = x + Math.sin(ang + (r() - 0.5) * 0.5) * len * 0.5;
        const my = y - Math.cos(ang) * len * 0.5;
        branches.push({ x, y, mx, my, ex, ey, wid, delay: depth * 0.45 + r() * 0.2 });
        if (depth < 2) {
          const kids = 2;
          for (let k = 0; k < kids; k++) {
            const ca = ang + (k - 0.5) * (0.55 + r() * 0.2);
            addLimb(ex, ey, ca, len * (0.6 + r() * 0.15), wid * 0.55, depth + 1);
          }
        }
      };
      const reach = (TRUNK.topY - CANOPY.cy) * 0.62;
      for (let k = 0; k < 6; k++) {
        const a = -0.95 + (k * 1.9) / 5 + (r() - 0.5) * 0.15;
        addLimb(CX, TRUNK.topY + 6 * S, a, reach * (0.75 + r() * 0.35), 9 * S, 0);
      }

      // ── Roots hugging the globe ───────────────────────────────
      roots = [];
      for (let k = 0; k < 7; k++) {
        const a = -1.05 + (k * 2.1) / 6 + (r() - 0.5) * 0.12;
        roots.push({
          sx: CX + (r() - 0.5) * 14 * S,
          ex: GLOBE.x + Math.sin(a) * GLOBE.r * 0.97,
          ey: GLOBE.y - Math.cos(a) * GLOBE.r * 0.97,
          bulge: Math.sin(a) * GLOBE.r * 0.55,
          green: k % 2 === 0,
          w: (2.2 + r() * 2.2) * S,
        });
      }

      // ── Continent patches on the globe ────────────────────────
      continents = [];
      for (let k = 0; k < 16; k++) {
        const a = (r() - 0.5) * 2.4;
        const rr = Math.sqrt(r()) * 0.82;
        continents.push({
          x: GLOBE.x + Math.sin(a) * rr * GLOBE.r,
          y: GLOBE.y - Math.cos(a) * rr * GLOBE.r * (0.4 + r() * 0.6),
          r: GLOBE.r * (0.10 + r() * 0.16),
          a2: 0.35 + r() * 0.3,
        });
      }

      // ── Fireflies (subtle, gold, trunk area only) ─────────────
      flies = Array.from({ length: 8 }, () => ({
        x: CX + (r() - 0.5) * TRUNK.ampBase * 5,
        y: TRUNK.topY + r() * (TRUNK.baseY - TRUNK.topY),
        vy: 6 + r() * 12,
        ph: r() * Math.PI * 2,
        drift: r() * Math.PI * 2,
      }));
    }

    // ── Helix geometry for a frame ──────────────────────────────
    function helixPoints(t) {
      const { baseY, topY, ampBase, ampTop, turns, N } = TRUNK;
      const rot = t * 0.35;
      const A = [], B = [];
      for (let i = 0; i <= N; i++) {
        const f = i / N;
        const y = lerp(baseY, topY, f);
        const amp = lerp(ampBase, ampTop, f);
        const ang = f * turns * Math.PI * 2 + rot;
        A.push({ x: CX + Math.cos(ang) * amp, y, z: Math.sin(ang) });
        B.push({ x: CX + Math.cos(ang + Math.PI) * amp, y, z: Math.sin(ang + Math.PI) });
      }
      return { A, B };
    }

    function strandPass(pts, maxI, back, colBack, colFront, glow) {
      const { N } = TRUNK;
      for (let i = 0; i < maxI; i++) {
        const p = pts[i], q = pts[i + 1];
        const z = (p.z + q.z) / 2;
        if (back !== z < 0) continue;
        const f = i / N;
        const depth = (z + 1) / 2;
        const lw = lerp(8, 3.5, f) * S;
        ctx.save();
        if (back) {
          ctx.globalAlpha = 0.4;
          ctx.strokeStyle = colBack;
          ctx.lineWidth = lw * 0.72;
        } else {
          ctx.globalAlpha = 0.75 + depth * 0.25;
          ctx.strokeStyle = colFront;
          ctx.lineWidth = lw * (0.85 + depth * 0.35);
          ctx.shadowColor = glow;
          ctx.shadowBlur = 6 + depth * 8;
        }
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(q.x, q.y);
        ctx.stroke();
        ctx.restore();
      }
    }

    // ── Main draw ───────────────────────────────────────────────
    function draw(t) {
      // Background
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#020806');
      bg.addColorStop(0.55, '#041209');
      bg.addColorStop(1, '#02100a');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Faint teal aura behind the canopy
      const aura = ctx.createRadialGradient(CANOPY.cx, CANOPY.cy, 0, CANOPY.cx, CANOPY.cy, CANOPY.rx * 1.5);
      aura.addColorStop(0, 'rgba(30,120,80,0.10)');
      aura.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = aura;
      ctx.fillRect(0, 0, W, H);

      // Stars
      stars.forEach((s) => {
        ctx.globalAlpha = s.a * (0.6 + 0.4 * Math.sin(t * 0.8 + s.ph));
        ctx.fillStyle = '#bfe8d4';
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.rad, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1;

      // ── Earth ──
      const { x: gx, y: gy, r: gr } = GLOBE;
      ctx.save();
      ctx.beginPath();
      ctx.arc(gx, gy, gr, 0, Math.PI * 2);
      ctx.clip();
      const sph = ctx.createRadialGradient(gx - gr * 0.2, gy - gr * 0.5, gr * 0.1, gx, gy, gr * 1.25);
      sph.addColorStop(0, '#3f89b8');
      sph.addColorStop(0.35, '#1d5a86');
      sph.addColorStop(0.7, '#0d2f4e');
      sph.addColorStop(1, '#061627');
      ctx.fillStyle = sph;
      ctx.fillRect(gx - gr, gy - gr, gr * 2, gr * 2);
      continents.forEach((c) => {
        ctx.globalAlpha = c.a2;
        ctx.fillStyle = '#2a7a4a';
        ctx.beginPath();
        ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
        ctx.arc(c.x + c.r * 0.7, c.y + c.r * 0.25, c.r * 0.65, 0, Math.PI * 2);
        ctx.arc(c.x - c.r * 0.6, c.y + c.r * 0.35, c.r * 0.5, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
      // Atmosphere rim
      ctx.save();
      ctx.strokeStyle = 'rgba(130,205,255,0.35)';
      ctx.lineWidth = 2 * S;
      ctx.shadowColor = '#6fc8ff';
      ctx.shadowBlur = 20;
      ctx.beginPath();
      ctx.arc(gx, gy, gr, Math.PI * 1.05, Math.PI * 1.95);
      ctx.stroke();
      ctx.restore();

      const gRoots = smooth((t - 0.3) / 1.2);
      const gHelix = smooth(t / 2.2);
      const gBranch = smooth((t - 1.1) / 1.4);

      // ── Roots over globe ──
      if (gRoots > 0) {
        roots.forEach((rt) => {
          ctx.save();
          ctx.globalAlpha = 0.8 * gRoots;
          ctx.strokeStyle = rt.green ? '#1d7a48' : '#8a6a28';
          ctx.lineWidth = rt.w;
          ctx.lineCap = 'round';
          const ex = lerp(rt.sx, rt.ex, gRoots);
          const ey = lerp(TRUNK.baseY, rt.ey, gRoots);
          ctx.beginPath();
          ctx.moveTo(rt.sx, TRUNK.baseY + 2);
          ctx.quadraticCurveTo(rt.sx + rt.bulge, (TRUNK.baseY + rt.ey) / 2, ex, ey);
          ctx.stroke();
          ctx.restore();
        });
      }

      // ── DNA helix trunk ──
      const { A, B } = helixPoints(t);
      const maxI = Math.max(1, Math.floor(TRUNK.N * gHelix));

      strandPass(A, maxI, true, '#17603a', '', '');
      strandPass(B, maxI, true, '#7a5518', '', '');

      // Rungs
      for (let i = 6; i < maxI; i += 10) {
        const p = A[i], q = B[i];
        const depth = (Math.abs(p.z) + 1) / 2;
        ctx.save();
        ctx.globalAlpha = 0.15 + 0.4 * depth;
        ctx.strokeStyle = 'rgba(230,255,240,0.9)';
        ctx.lineWidth = 1.8 * S;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(q.x, q.y);
        ctx.stroke();
        if (p.z > 0) {
          ctx.fillStyle = '#9fe8bd';
          ctx.beginPath();
          ctx.arc(p.x, p.y, 2.2 * S, 0, Math.PI * 2);
          ctx.fill();
        }
        if (q.z > 0) {
          ctx.fillStyle = '#f0d489';
          ctx.beginPath();
          ctx.arc(q.x, q.y, 2.2 * S, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      strandPass(A, maxI, false, '', '#2fae66', '#46d485');
      strandPass(B, maxI, false, '', '#cf9a3a', '#ffce6b');

      // ── Branches into canopy ──
      if (gBranch > 0) {
        branches.forEach((b) => {
          const gl = smooth((t - 1.1 - b.delay) / 0.9);
          if (gl <= 0) return;
          const ex = lerp(b.x, b.ex, gl);
          const ey = lerp(b.y, b.ey, gl);
          ctx.save();
          const grad = ctx.createLinearGradient(b.x, b.y, ex, ey);
          grad.addColorStop(0, '#59452a');
          grad.addColorStop(1, '#356b3a');
          ctx.strokeStyle = grad;
          ctx.lineWidth = Math.max(1, b.wid * (0.6 + 0.4 * gl));
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(b.x, b.y);
          ctx.quadraticCurveTo(b.mx, b.my, ex, ey);
          ctx.stroke();
          ctx.restore();
        });
      }

      // ── Canopy foliage ──
      const breathe = 1 + 0.008 * Math.sin(t * 0.35);
      puffs.forEach((p) => {
        const ga = smooth((t - 2.0 - p.delay) / 0.9);
        if (ga <= 0) return;
        // slow evolution: puffs gently wax and wane forever
        const evo = 0.75 + 0.25 * Math.sin((Math.PI * 2 * (t + p.cph)) / p.cycle);
        const sway = Math.sin(t * 0.5 + p.wph) * 2.6 * S;
        const bob = Math.cos(t * 0.4 + p.wph) * 1.4 * S;
        const sz = p.size * (0.6 + 0.4 * ga) * breathe;
        ctx.globalAlpha = 0.85 * ga * evo;
        ctx.drawImage(sprites[p.idx], p.x + sway - sz / 2, p.y + bob - sz / 2, sz, sz);
      });
      ctx.globalAlpha = 1;

      // Sun-kiss glow on canopy top
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const kiss = ctx.createRadialGradient(
        CANOPY.cx, CANOPY.cy - CANOPY.ry * 0.5, 0,
        CANOPY.cx, CANOPY.cy - CANOPY.ry * 0.5, CANOPY.rx,
      );
      kiss.addColorStop(0, 'rgba(140,230,160,0.06)');
      kiss.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = kiss;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();

      // ── Fireflies (subtle) ──
      flies.forEach((fl) => {
        fl.y -= fl.vy / 60;
        if (fl.y < TRUNK.topY - 20) fl.y = TRUNK.baseY;
        const fx = fl.x + Math.sin(t * 0.7 + fl.drift) * 10 * S;
        ctx.save();
        ctx.globalAlpha = 0.18 + 0.2 * (0.5 + 0.5 * Math.sin(t * 2.2 + fl.ph));
        ctx.fillStyle = '#ffd98c';
        ctx.shadowColor = '#ffd98c';
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(fx, fl.y, 1.5 * S, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      // Vignette
      const vig = ctx.createRadialGradient(CX, H * 0.45, Math.min(W, H) * 0.35, CX, H * 0.45, Math.max(W, H) * 0.8);
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, 'rgba(0,0,0,0.42)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, W, H);
    }

    function frame() {
      const t = (performance.now() - startTime) / 1000;
      draw(t);
      raf = requestAnimationFrame(frame);
    }

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    if (reduceMotion) {
      draw(30); // fully-grown static frame
    } else {
      frame();
    }

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        display: 'block',
        pointerEvents: 'none',
      }}
    />
  );
}
