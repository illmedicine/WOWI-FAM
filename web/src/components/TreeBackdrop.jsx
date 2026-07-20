// Decorative, non-interactive backdrop for the family tree canvas: a faint
// mesh-node network + two slow DNA double-helices, giving the "living digital
// lineage mesh" feel. Pure SVG + CSS animation (no per-frame JS) so it stays
// cheap even as a family's tree grows large. Sits behind the React Flow layer.

// Deterministic pseudo-random so the mesh is stable across renders.
function mulberry32(seed) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const W = 1000;
const H = 700;

const rand = mulberry32(1337);
const MESH_POINTS = Array.from({ length: 30 }, () => ({
  x: Math.round(rand() * W),
  y: Math.round(rand() * H),
  r: 1 + rand() * 2,
}));

// Connect each point to its two nearest neighbours for a constellation mesh.
const MESH_LINES = [];
MESH_POINTS.forEach((p, i) => {
  const others = MESH_POINTS.map((q, j) => ({ j, d: (q.x - p.x) ** 2 + (q.y - p.y) ** 2 }))
    .filter((o) => o.j !== i)
    .sort((a, b) => a.d - b.d)
    .slice(0, 2);
  others.forEach((o) => {
    if (o.j > i) MESH_LINES.push({ a: p, b: MESH_POINTS[o.j] });
  });
});

function helixPath(cx, amp, periods, phase) {
  const steps = 64;
  let d = '';
  for (let i = 0; i <= steps; i++) {
    const y = (i / steps) * H;
    const x = cx + amp * Math.sin((i / steps) * periods * 2 * Math.PI + phase);
    d += `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)},${y.toFixed(1)} `;
  }
  return d;
}

function helixRungs(cx, amp, periods, phase) {
  const rungs = [];
  const steps = 32;
  for (let i = 2; i <= steps - 2; i += 2) {
    const y = (i / steps) * H;
    const x1 = cx + amp * Math.sin((i / steps) * periods * 2 * Math.PI + phase);
    const x2 = cx + amp * Math.sin((i / steps) * periods * 2 * Math.PI + phase + Math.PI);
    rungs.push({ x1, x2, y });
  }
  return rungs;
}

function Helix({ cx, className }) {
  const amp = 26;
  const periods = 5;
  return (
    <g className={className}>
      <path d={helixPath(cx, amp, periods, 0)} className="helix-strand" />
      <path d={helixPath(cx, amp, periods, Math.PI)} className="helix-strand" />
      {helixRungs(cx, amp, periods, 0).map((r, i) => (
        <line key={i} x1={r.x1} y1={r.y} x2={r.x2} y2={r.y} className="helix-rung" />
      ))}
    </g>
  );
}

export default function TreeBackdrop() {
  return (
    <div className="tree-backdrop" aria-hidden="true">
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice">
        {/* canopy glow up top, roots warmth at the bottom */}
        <defs>
          <radialGradient id="canopyGlow" cx="50%" cy="8%" r="60%">
            <stop offset="0%" stopColor="rgba(74,222,128,0.16)" />
            <stop offset="100%" stopColor="transparent" />
          </radialGradient>
          <radialGradient id="rootGlow" cx="50%" cy="100%" r="55%">
            <stop offset="0%" stopColor="rgba(138,90,43,0.16)" />
            <stop offset="100%" stopColor="transparent" />
          </radialGradient>
        </defs>
        <rect x="0" y="0" width={W} height={H} fill="url(#canopyGlow)" />
        <rect x="0" y="0" width={W} height={H} fill="url(#rootGlow)" />

        {/* mesh network */}
        <g className="mesh-net">
          {MESH_LINES.map((l, i) => (
            <line key={i} x1={l.a.x} y1={l.a.y} x2={l.b.x} y2={l.b.y} className="mesh-line" />
          ))}
          {MESH_POINTS.map((p, i) => (
            <circle key={i} cx={p.x} cy={p.y} r={p.r} className="mesh-dot" />
          ))}
        </g>

        {/* twin helices at the margins so they frame rather than obscure */}
        <Helix cx={70} className="helix helix-left" />
        <Helix cx={W - 70} className="helix helix-right" />
      </svg>
    </div>
  );
}
