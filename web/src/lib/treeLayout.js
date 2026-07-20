const H_SPACING = 210;
const V_SPACING = 155;

// Tidy hierarchical layout from parent→child connectors: parents above children,
// each generation on its own row, siblings centered under their parents. Nodes
// with no connections drop to a row at the bottom. Returns id -> {x, y}.
// Shared by the live Family Tree (Auto-arrange) and the sample-tree gallery.
export function computeLayout(nodes, edges, opts = {}) {
  const h = opts.hSpacing ?? H_SPACING;
  const v = opts.vSpacing ?? V_SPACING;
  const ids = nodes.map((n) => n.id);
  const idset = new Set(ids);
  const children = new Map();
  const parents = new Map();
  const indeg = new Map(ids.map((id) => [id, 0]));

  for (const e of edges) {
    if (!idset.has(e.source) || !idset.has(e.target)) continue;
    if (!children.has(e.source)) children.set(e.source, []);
    children.get(e.source).push(e.target);
    if (!parents.has(e.target)) parents.set(e.target, []);
    parents.get(e.target).push(e.source);
    indeg.set(e.target, (indeg.get(e.target) ?? 0) + 1);
  }

  const layer = new Map(ids.map((id) => [id, 0]));
  const indegWork = new Map(indeg);
  const q = ids.filter((id) => (indeg.get(id) ?? 0) === 0);
  let guard = 0;
  const maxIter = ids.length * 4 + 4;
  while (q.length && guard++ < maxIter) {
    const id = q.shift();
    for (const c of children.get(id) ?? []) {
      layer.set(c, Math.max(layer.get(c) ?? 0, (layer.get(id) ?? 0) + 1));
      indegWork.set(c, (indegWork.get(c) ?? 0) - 1);
      if ((indegWork.get(c) ?? 0) === 0) q.push(c);
    }
  }

  const connected = new Set();
  for (const e of edges) {
    connected.add(e.source);
    connected.add(e.target);
  }
  const maxLayer = Math.max(0, ...ids.map((id) => layer.get(id) ?? 0));
  const loose = ids.filter((id) => !connected.has(id));

  const byLayer = new Map();
  for (const id of ids) {
    if (!connected.has(id)) continue;
    const l = layer.get(id) ?? 0;
    if (!byLayer.has(l)) byLayer.set(l, []);
    byLayer.get(l).push(id);
  }
  if (loose.length) byLayer.set(maxLayer + 1, loose);

  const pos = new Map();
  const meanParentX = (id) => {
    const ps = parents.get(id) ?? [];
    const xs = ps.map((p) => pos.get(p)?.x).filter((x) => x != null);
    if (!xs.length) return 0;
    return xs.reduce((a, b) => a + b, 0) / xs.length;
  };

  for (const l of [...byLayer.keys()].sort((a, b) => a - b)) {
    const row = byLayer.get(l).slice().sort((a, b) => meanParentX(a) - meanParentX(b));
    const width = (row.length - 1) * h;
    row.forEach((id, i) => {
      pos.set(id, { x: Math.round(i * h - width / 2), y: l * v });
    });
  }
  return pos;
}
