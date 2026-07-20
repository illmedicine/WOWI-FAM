// The WI-FAM Signal — a functional measure of a family's dedication to keeping
// their lineage alive. It is NOT a judgement of a family's worth; it scores how
// robust the Lineage Mesh is, from three signals drawn straight off the tree:
//
//   • Generation Depth — how many generations the tree reaches through.
//   • Verification Rate — share of nodes claimed by living relatives (OAuth).
//   • Mesh Density      — lateral richness (cousins/aunts/uncles), not just a line.
//
// Pure + deterministic so it can run client-side on the tree the member already
// has loaded. No inference, no external lookups.

export const SIGNAL_TIERS = [
  { min: 0, key: 'faint', label: 'Faint Signal', color: '#6b7280' },
  { min: 20, key: 'weak', label: 'Weak Signal', color: '#f59e0b' },
  { min: 40, key: 'steady', label: 'Steady Signal', color: '#60a5fa' },
  { min: 60, key: 'strong', label: 'Strong Signal', color: '#4ade80' },
  { min: 80, key: 'radiant', label: 'Radiant Signal', color: '#a7f3d0' },
];

export function tierFor(score) {
  let tier = SIGNAL_TIERS[0];
  for (const t of SIGNAL_TIERS) if (score >= t.min) tier = t;
  return tier;
}

const clamp = (v, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, v));

// people: [{ id, deceased, claimedByUid, isMatriarchTrunk }]
// links:  [{ source, target }]
export function computeSignalStrength(people, links) {
  const total = people.length;
  if (total === 0) {
    return {
      score: 0,
      tier: SIGNAL_TIERS[0],
      depthLayers: 0,
      claimed: 0,
      total: 0,
      elders: 0,
      metrics: { depth: 0, verification: 0, density: 0 },
    };
  }

  const ids = new Set(people.map((p) => p.id));
  const validLinks = links.filter((l) => ids.has(l.source) && ids.has(l.target));

  const children = new Map();
  const indeg = new Map(people.map((p) => [p.id, 0]));
  for (const l of validLinks) {
    if (!children.has(l.source)) children.set(l.source, []);
    children.get(l.source).push(l.target);
    indeg.set(l.target, (indeg.get(l.target) ?? 0) + 1);
  }

  // Longest-path layering (cycle-safe).
  const layer = new Map(people.map((p) => [p.id, 0]));
  const indegW = new Map(indeg);
  const q = people.map((p) => p.id).filter((id) => (indeg.get(id) ?? 0) === 0);
  let guard = 0;
  const maxIter = total * 4 + 4;
  while (q.length && guard++ < maxIter) {
    const id = q.shift();
    for (const c of children.get(id) ?? []) {
      layer.set(c, Math.max(layer.get(c) ?? 0, (layer.get(id) ?? 0) + 1));
      indegW.set(c, (indegW.get(c) ?? 0) - 1);
      if ((indegW.get(c) ?? 0) === 0) q.push(c);
    }
  }

  const connected = new Set();
  validLinks.forEach((l) => {
    connected.add(l.source);
    connected.add(l.target);
  });
  const layers = connected.size
    ? Math.max(...[...connected].map((id) => layer.get(id) ?? 0)) + 1
    : 1;

  // Depth: a five-generation tree tops the scale.
  const depth = clamp(((layers - 1) / 4) * 100);

  // Verification: fraction of nodes claimed by a real signed-in relative.
  const claimed = people.filter((p) => p.claimedByUid).length;
  const verification = clamp((claimed / total) * 100);

  // Density: branching factor (avg children per parent) + generational breadth.
  const parentsWithChildren = children.size;
  const totalChildren = [...children.values()].reduce((a, b) => a + b.length, 0);
  const avgChildren = parentsWithChildren ? totalChildren / parentsWithChildren : 0;
  const branchScore = clamp(((avgChildren - 1) / 2) * 100); // linear(1)->0, 3 kids->100

  const widthByLayer = new Map();
  for (const id of connected) {
    const l = layer.get(id) ?? 0;
    widthByLayer.set(l, (widthByLayer.get(l) ?? 0) + 1);
  }
  const maxWidth = widthByLayer.size ? Math.max(...widthByLayer.values()) : 0;
  const widthScore = clamp(((maxWidth - 1) / 5) * 100); // 1 wide->0, 6 wide->100
  const density = clamp(branchScore * 0.5 + widthScore * 0.5);

  const elders = people.filter((p) => p.deceased).length;
  const score = Math.round(depth * 0.35 + verification * 0.35 + density * 0.3);

  return {
    score,
    tier: tierFor(score),
    depthLayers: layers,
    claimed,
    total,
    elders,
    metrics: {
      depth: Math.round(depth),
      verification: Math.round(verification),
      density: Math.round(density),
    },
  };
}
