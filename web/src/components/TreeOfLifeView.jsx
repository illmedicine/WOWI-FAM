import { useMemo, useRef, useState } from 'react';
import { computeRadialLayout } from '../lib/radialLayout';
import TreeBackdrop from './TreeBackdrop';

const MIN_S = 0.35;
const MAX_S = 4;

function nodeStyle(node) {
  const p = node.person ?? {};
  if (node.kind === 'trunk') return { r: 30, cls: 'tol-node-trunk' };
  if (p.deceased || node.kind === 'root') return { r: node.kind === 'root' ? 19 : 16, cls: 'tol-node-root' };
  if (node.kind === 'leaf') return { r: 15, cls: 'tol-node-leaf' };
  return { r: 20, cls: 'tol-node-branch' };
}

export default function TreeOfLifeView({ people, links }) {
  const { nodes, branches, bounds } = useMemo(
    () => computeRadialLayout(people, links),
    [people, links]
  );

  const vbW = Math.max(1, bounds.maxX - bounds.minX);
  const vbH = Math.max(1, bounds.maxY - bounds.minY);
  const vbCx = bounds.minX + vbW / 2;
  const vbCy = bounds.minY + vbH / 2;

  const svgRef = useRef(null);
  const [view, setView] = useState({ s: 1, tx: 0, ty: 0 });
  const drag = useRef(null);

  const pxToVb = () => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return 1;
    // account for preserveAspectRatio "meet" letterboxing
    return Math.max(vbW / rect.width, vbH / rect.height);
  };

  const onWheel = (e) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
    setView((v) => {
      const s = Math.min(MAX_S, Math.max(MIN_S, v.s * factor));
      // keep the viewBox centre anchored while zooming
      const q = { x: (vbCx - v.tx) / v.s, y: (vbCy - v.ty) / v.s };
      return { s, tx: vbCx - s * q.x, ty: vbCy - s * q.y };
    });
  };

  const onPointerDown = (e) => {
    drag.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const onPointerMove = (e) => {
    if (!drag.current) return;
    const k = pxToVb();
    const dx = (e.clientX - drag.current.x) * k;
    const dy = (e.clientY - drag.current.y) * k;
    drag.current = { x: e.clientX, y: e.clientY };
    setView((v) => ({ ...v, tx: v.tx + dx, ty: v.ty + dy }));
  };
  const onPointerUp = () => {
    drag.current = null;
  };

  const zoom = (factor) =>
    setView((v) => {
      const s = Math.min(MAX_S, Math.max(MIN_S, v.s * factor));
      const q = { x: (vbCx - v.tx) / v.s, y: (vbCy - v.ty) / v.s };
      return { s, tx: vbCx - s * q.x, ty: vbCy - s * q.y };
    });
  const reset = () => setView({ s: 1, tx: 0, ty: 0 });

  return (
    <div className="tol-wrap">
      <TreeBackdrop />

      <div className="tol-legend">
        <span><i className="tol-dot tol-dot-trunk" /> Head of Family (trunk)</span>
        <span><i className="tol-dot tol-dot-leaf" /> Living branches &amp; leaves</span>
        <span><i className="tol-dot tol-dot-root" /> Elders (roots)</span>
      </div>

      <div className="tol-controls">
        <button onClick={() => zoom(1.2)} aria-label="Zoom in">+</button>
        <button onClick={() => zoom(1 / 1.2)} aria-label="Zoom out">−</button>
        <button onClick={reset} aria-label="Reset view">⤢</button>
      </div>

      <svg
        ref={svgRef}
        className="tol-svg"
        viewBox={`${bounds.minX} ${bounds.minY} ${vbW} ${vbH}`}
        preserveAspectRatio="xMidYMid meet"
        onWheel={onWheel}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerLeave={onPointerUp}
      >
        <defs>
          <linearGradient id="tolBranch" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor="#8a5a2b" />
            <stop offset="55%" stopColor="#2f9e63" />
            <stop offset="100%" stopColor="#4ade80" />
          </linearGradient>
          <linearGradient id="tolRoot" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#6b4522" />
            <stop offset="100%" stopColor="#2a1a0e" />
          </linearGradient>
          <radialGradient id="tolLeaf" cx="38%" cy="34%" r="70%">
            <stop offset="0%" stopColor="#bbf7d0" />
            <stop offset="60%" stopColor="#4ade80" />
            <stop offset="100%" stopColor="#2f9e63" />
          </radialGradient>
          <radialGradient id="tolTrunk" cx="38%" cy="34%" r="70%">
            <stop offset="0%" stopColor="#ffe9a8" />
            <stop offset="60%" stopColor="#ffb703" />
            <stop offset="100%" stopColor="#b9791a" />
          </radialGradient>
          <radialGradient id="tolRootNode" cx="38%" cy="34%" r="70%">
            <stop offset="0%" stopColor="#8a5a2b" />
            <stop offset="100%" stopColor="#241206" />
          </radialGradient>
          <filter id="tolGlow" x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="3.2" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        <g transform={`translate(${view.tx} ${view.ty}) scale(${view.s})`}>
          {/* trunk aura */}
          <circle cx="0" cy="0" r="70" className="tol-trunk-aura" />

          {/* roots first (behind), then branches */}
          {branches
            .filter((b) => b.kind === 'root')
            .map((b, i) => (
              <path
                key={`r${i}`}
                d={b.d}
                fill="none"
                stroke="url(#tolRoot)"
                strokeWidth={Math.max(2, 6 - b.gen * 1.1)}
                strokeLinecap="round"
                opacity="0.85"
              />
            ))}
          {branches
            .filter((b) => b.kind === 'branch')
            .map((b, i) => (
              <path
                key={`b${i}`}
                d={b.d}
                fill="none"
                stroke="url(#tolBranch)"
                strokeWidth={Math.max(2, 8 - b.gen * 1.25)}
                strokeLinecap="round"
                className="tol-branch"
              />
            ))}

          {/* nodes */}
          {nodes.map((n) => {
            const st = nodeStyle(n);
            const p = n.person ?? {};
            const name = `${p.first ?? ''} ${p.last ?? ''}`.trim() || 'Member';
            const fill =
              n.kind === 'trunk'
                ? 'url(#tolTrunk)'
                : p.deceased || n.kind === 'root'
                ? 'url(#tolRootNode)'
                : 'url(#tolLeaf)';
            return (
              <g key={n.id} transform={`translate(${n.x} ${n.y})`} className="tol-node">
                <title>{name}</title>
                <circle r={st.r} fill={fill} className={st.cls} filter="url(#tolGlow)" />
                <text
                  className={`tol-label ${n.kind === 'trunk' ? 'tol-label-trunk' : ''}`}
                  y={st.r + 15}
                  textAnchor="middle"
                >
                  {n.kind === 'trunk' ? name : p.first ?? name}
                </text>
                {n.kind === 'trunk' && (
                  <text className="tol-label-tag" y={st.r + 30} textAnchor="middle">
                    HEAD
                  </text>
                )}
              </g>
            );
          })}
        </g>
      </svg>

      <p className="tol-hint">🌳 Trunk = Head of Family · branches grow into living leaves · roots reach down to your elders. Scroll to zoom, drag to pan.</p>
    </div>
  );
}
