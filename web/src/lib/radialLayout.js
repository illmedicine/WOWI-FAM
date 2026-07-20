// Radial "Tree of Life" layout: the Head of Family is the trunk at the centre, their
// descendants fan UPWARD/outward as branches and leaves, and her ancestors
// (roots — typically the deceased elders) fan DOWNWARD. Pure geometry so it can
// render as static, organic SVG.

const RING = 165; // radius added per descendant generation
const ROOT_RING = 145; // radius per ancestor generation

const DESC_START = 165; // degrees; canopy spans the top
const DESC_SPAN = -150; // sweep clockwise across the top
const ROOT_START = 195; // roots span the bottom
const ROOT_SPAN = 150;

const toXY = (deg, r) => {
  const a = (deg * Math.PI) / 180;
  return { x: r * Math.cos(a), y: -r * Math.sin(a) };
};

function buildAdjacency(people, links) {
  const byId = new Map(people.map((p) => [p.id, p]));
  const children = new Map();
  const parents = new Map();
  for (const l of links) {
    if (!byId.has(l.source) || !byId.has(l.target)) continue;
    if (!children.has(l.source)) children.set(l.source, []);
    children.get(l.source).push(l.target);
    if (!parents.has(l.target)) parents.set(l.target, []);
    parents.get(l.target).push(l.source);
  }
  return { byId, children, parents };
}

function countDescendants(id, children, seen = new Set()) {
  if (seen.has(id)) return 0;
  seen.add(id);
  let n = 0;
  for (const c of children.get(id) ?? []) n += 1 + countDescendants(c, children, seen);
  return n;
}

// BFS a directed tree from `start`, taking each node's first-seen parent so no
// node is placed twice. `blocked` excludes nodes already placed elsewhere.
function spanTree(start, adjacency, blocked) {
  const treeChildren = new Map();
  const gen = new Map([[start, 0]]);
  const visited = new Set([start]);
  const queue = [start];
  while (queue.length) {
    const id = queue.shift();
    for (const nxt of adjacency.get(id) ?? []) {
      if (visited.has(nxt) || blocked.has(nxt)) continue;
      visited.add(nxt);
      gen.set(nxt, gen.get(id) + 1);
      if (!treeChildren.has(id)) treeChildren.set(id, []);
      treeChildren.get(id).push(nxt);
      queue.push(nxt);
    }
  }
  return { treeChildren, gen, visited };
}

// Assign an angle to every node: leaves are spread evenly across the arc in DFS
// order, each internal node sits at the mean of its children.
function assignAngles(root, treeChildren, arcStart, arcSpan) {
  const leaves = [];
  (function collect(id) {
    const kids = treeChildren.get(id) ?? [];
    if (!kids.length) leaves.push(id);
    else kids.forEach(collect);
  })(root);

  const angle = new Map();
  const L = Math.max(1, leaves.length);
  leaves.forEach((id, i) => angle.set(id, arcStart + ((i + 0.5) / L) * arcSpan));

  (function post(id) {
    const kids = treeChildren.get(id) ?? [];
    if (!kids.length) return angle.get(id);
    const mean = kids.map(post).reduce((a, b) => a + b, 0) / kids.length;
    angle.set(id, mean);
    return mean;
  })(root);

  return angle;
}

export function computeRadialLayout(people, links) {
  if (!people.length) return { nodes: [], branches: [], bounds: { minX: 0, minY: 0, maxX: 0, maxY: 0 } };

  const { children, parents } = buildAdjacency(people, links);

  // Trunk = the Head of Family, else whoever has the most descendants, else the first.
  let trunkId = people.find((p) => p.isTrunk)?.id;
  if (!trunkId) {
    trunkId = [...people]
      .map((p) => [p.id, countDescendants(p.id, children)])
      .sort((a, b) => b[1] - a[1])[0][0];
  }

  const desc = spanTree(trunkId, children, new Set());
  const roots = spanTree(trunkId, parents, desc.visited);

  const descAngle = assignAngles(trunkId, desc.treeChildren, DESC_START, DESC_SPAN);
  const rootAngle = assignAngles(trunkId, roots.treeChildren, ROOT_START, ROOT_SPAN);

  // Any node connected to neither side (islands) — drape them along an outer ring.
  const placed = new Set([...desc.visited, ...roots.visited]);
  const orphans = people.filter((p) => !placed.has(p.id));
  const maxDescGen = Math.max(0, ...[...desc.gen.values()]);

  const geo = new Map(); // id -> { angle, radius }
  geo.set(trunkId, { angle: 90, radius: 0 });

  for (const [id, g] of desc.gen) {
    if (id === trunkId) continue;
    geo.set(id, { angle: descAngle.get(id), radius: g * RING });
  }
  for (const [id, g] of roots.gen) {
    if (id === trunkId) continue;
    geo.set(id, { angle: rootAngle.get(id), radius: g * ROOT_RING });
  }
  // Siblings, spouses and in-laws aren't on a direct ancestor/descendant chain.
  // Nestle each next to a relative that IS placed (same generation-ish), so they
  // read as branches near the trunk rather than drifting off on their own.
  const orphanRing = 1.5 * RING;
  orphans.forEach((p, i) => {
    // try to sit beside a placed neighbour (via any edge)
    let anchorAngle = null;
    for (const l of links) {
      const other = l.source === p.id ? l.target : l.target === p.id ? l.source : null;
      if (other && geo.has(other)) {
        anchorAngle = geo.get(other).angle + (i % 2 ? 10 : -10);
        break;
      }
    }
    const a = anchorAngle ?? DESC_START + ((i + 0.5) / Math.max(1, orphans.length)) * DESC_SPAN;
    geo.set(p.id, { angle: a, radius: orphanRing + (i % 3) * 34 });
  });

  const byId = new Map(people.map((p) => [p.id, p]));
  const nodes = people.map((p) => {
    const g = geo.get(p.id) ?? { angle: 90, radius: (maxDescGen + 1) * RING };
    const { x, y } = toXY(g.angle, g.radius);
    let kind = 'branch';
    if (p.id === trunkId) kind = 'trunk';
    else if (roots.visited.has(p.id)) kind = 'root';
    else if (!(desc.treeChildren.get(p.id)?.length)) kind = 'leaf';
    return { id: p.id, x, y, kind, gen: roots.visited.has(p.id) ? roots.gen.get(p.id) : desc.gen.get(p.id) ?? maxDescGen + 1, person: byId.get(p.id) };
  });

  // Branch/root strokes as organic beziers bowed along the radial direction.
  const branches = [];
  const addSeg = (parentId, childId, kind) => {
    const gp = geo.get(parentId);
    const gc = geo.get(childId);
    if (!gp || !gc) return;
    const p = toXY(gp.angle, gp.radius);
    const c = toXY(gc.angle, gc.radius);
    const rMid = (gp.radius + gc.radius) / 2;
    const c1 = toXY(gp.angle, rMid);
    const c2 = toXY(gc.angle, rMid);
    branches.push({
      d: `M ${p.x.toFixed(1)},${p.y.toFixed(1)} C ${c1.x.toFixed(1)},${c1.y.toFixed(1)} ${c2.x.toFixed(1)},${c2.y.toFixed(1)} ${c.x.toFixed(1)},${c.y.toFixed(1)}`,
      kind,
      gen: Math.min(gp.radius, gc.radius) / RING,
    });
  };
  // Draw every real relationship (not just the spanning tree) so siblings,
  // spouses and in-laws are all visibly connected. A link is a "root" strand if
  // it touches an elder (deceased) node, otherwise a living "branch".
  for (const l of links) {
    if (!geo.has(l.source) || !geo.has(l.target)) continue;
    const elder = byId.get(l.source)?.deceased || byId.get(l.target)?.deceased;
    addSeg(l.source, l.target, elder ? 'root' : 'branch');
  }

  const xs = nodes.map((n) => n.x);
  const ys = nodes.map((n) => n.y);
  const pad = 90;
  const bounds = {
    minX: Math.min(0, ...xs) - pad,
    minY: Math.min(0, ...ys) - pad,
    maxX: Math.max(0, ...xs) + pad,
    maxY: Math.max(0, ...ys) + pad,
  };

  return { nodes, branches, bounds, trunkId };
}
