import { useMemo } from 'react';
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  ViewportPortal,
  useNodesState,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { PersonNode } from '../pages/FamilyTree';
import { computeLayout } from '../lib/treeLayout';
import SignalStrengthCard from './SignalStrengthCard';
import TreeBackdrop from './TreeBackdrop';

const NODE_W = 172;
const NODE_H = 140;

function buildGraph(tree) {
  const links = tree.edges.map(([source, target]) => ({ source, target }));
  const rfNodes = tree.members.map((m) => ({
    id: m.id,
    type: 'person',
    position: { x: 0, y: 0 },
    width: NODE_W,
    height: NODE_H,
    initialWidth: NODE_W,
    initialHeight: NODE_H,
    data: {
      id: m.id,
      firstName: m.first,
      lastName: m.last ?? '',
      ageEstimate: null,
      deceased: !!m.deceased,
      isMatriarchTrunk: !!m.trunk,
      claimedByUid: 'documented',
      photoURL: null,
      editable: false,
    },
    draggable: false,
    connectable: false,
  }));

  const pos = computeLayout(rfNodes, links);
  rfNodes.forEach((n) => {
    const p = pos.get(n.id);
    if (p) n.position = p;
  });

  // Draw connectors ourselves from the computed layout — a parent's bottom-centre
  // curving down to each child's top-centre. This doesn't rely on React Flow
  // measuring DOM handle positions, so these static reference trees always render
  // their branches regardless of environment.
  const segments = links
    .map((l, i) => {
      const s = pos.get(l.source);
      const t = pos.get(l.target);
      if (!s || !t) return null;
      const sx = s.x + NODE_W / 2;
      const sy = s.y + NODE_H;
      const tx = t.x + NODE_W / 2;
      const ty = t.y;
      const dy = Math.max(28, (ty - sy) / 2);
      return { id: `seg${i}`, d: `M ${sx},${sy} C ${sx},${sy + dy} ${tx},${ty - dy} ${tx},${ty}` };
    })
    .filter(Boolean);

  return { rfNodes, links, segments };
}

function BranchLayer({ segments }) {
  return (
    <ViewportPortal>
      <svg
        style={{ position: 'absolute', left: 0, top: 0, width: 1, height: 1, overflow: 'visible', pointerEvents: 'none' }}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="sampleBranchGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#4ade80" />
            <stop offset="100%" stopColor="#8a5a2b" />
          </linearGradient>
          <marker
            id="sampleBranchArrow"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 0 0 L 10 5 L 0 10 z" fill="#2f9e63" />
          </marker>
        </defs>
        {segments.map((seg) => (
          <path
            key={seg.id}
            d={seg.d}
            fill="none"
            stroke="url(#sampleBranchGradient)"
            strokeWidth={4}
            strokeLinecap="round"
            markerEnd="url(#sampleBranchArrow)"
          />
        ))}
      </svg>
    </ViewportPortal>
  );
}

function Canvas({ tree }) {
  const { rfNodes, links, segments } = useMemo(() => buildGraph(tree), [tree]);
  const [nodes, , onNodesChange] = useNodesState(rfNodes);

  const people = useMemo(
    () =>
      tree.members.map((m) => ({
        id: m.id,
        deceased: !!m.deceased,
        claimedByUid: 'documented',
        isMatriarchTrunk: !!m.trunk,
      })),
    [tree]
  );

  const nodeTypes = useMemo(() => ({ person: PersonNode }), []);

  return (
    <div>
      <SignalStrengthCard people={people} links={links} />

      <div className="tree-canvas">
        <TreeBackdrop />
        <ReactFlow
          nodes={nodes}
          edges={[]}
          onNodesChange={onNodesChange}
          nodeTypes={nodeTypes}
          nodesDraggable={false}
          nodesConnectable={false}
          elementsSelectable={false}
          fitView
          minZoom={0.15}
          proOptions={{ hideAttribution: true }}
        >
          <BranchLayer segments={segments} />
          <Background variant={BackgroundVariant.Dots} gap={22} size={1.5} />
          <MiniMap pannable zoomable />
          <Controls showInteractive={false} />
        </ReactFlow>
      </div>
    </div>
  );
}

// Renders one curated public family as a read-only tree — same PersonNode and
// layout engine as a real member's Family Tree, with self-drawn branch connectors.
export default function SampleTreeViewer({ tree }) {
  return (
    <ReactFlowProvider>
      <Canvas tree={tree} />
    </ReactFlowProvider>
  );
}
