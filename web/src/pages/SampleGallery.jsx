import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { SAMPLE_FAMILY_TREES } from '../data/sampleFamilyTrees';
import SampleTreeViewer from '../components/SampleTreeViewer';
import TreeOfLifeView from '../components/TreeOfLifeView';

// Rotate the "featured" tree daily so the gallery feels alive on repeat visits.
function featuredIndex() {
  const dayOfYear = Math.floor(
    (Date.now() - new Date(new Date().getFullYear(), 0, 0)) / 86400000
  );
  return dayOfYear % SAMPLE_FAMILY_TREES.length;
}

export default function SampleGallery() {
  const [selectedId, setSelectedId] = useState(SAMPLE_FAMILY_TREES[featuredIndex()].id);
  const [view, setView] = useState('life');
  const selected = useMemo(
    () => SAMPLE_FAMILY_TREES.find((t) => t.id === selectedId) ?? SAMPLE_FAMILY_TREES[0],
    [selectedId]
  );

  const people = useMemo(
    () =>
      selected.members.map((m) => ({
        id: m.id,
        first: m.first,
        last: m.last,
        deceased: !!m.deceased,
        isMatriarchTrunk: !!m.trunk,
        claimedByUid: 'documented',
      })),
    [selected]
  );
  const links = useMemo(
    () => selected.edges.map(([source, target]) => ({ source, target })),
    [selected]
  );

  return (
    <div>
      <div className="doc-hero" style={{ paddingBottom: 4 }}>
        <div style={{ fontSize: 44 }}>🌳</div>
        <h1 style={{ marginBottom: 4 }}>Famous Family Trees</h1>
        <p className="doc-lede">
          Real, well-documented public families — shown exactly as they’d look on your own tree.
          This is the vision: deep generations, verified branches, a Radiant Signal.
        </p>
      </div>

      <div className="gallery-grid">
        {SAMPLE_FAMILY_TREES.map((t) => (
          <button
            key={t.id}
            className={`gallery-card ${t.id === selectedId ? 'gallery-card-active' : ''}`}
            onClick={() => setSelectedId(t.id)}
          >
            <span className="gallery-card-icon">{t.icon}</span>
            <span className="gallery-card-body">
              <span className="gallery-card-title">{t.title}</span>
              <span className="gallery-card-cat">{t.category}</span>
              <span className="gallery-card-count">{t.members.length} members</span>
            </span>
          </button>
        ))}
      </div>

      <div className="card" style={{ marginTop: 8 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
          <h2 style={{ margin: 0 }}>
            {selected.icon} {selected.title}
          </h2>
          <span className="post-badge">{selected.category}</span>
        </div>
        <p className="muted" style={{ marginTop: 6 }}>{selected.blurb}</p>
      </div>

      <div className="tol-view-toggle">
        <button className={view === 'life' ? 'active' : ''} onClick={() => setView('life')}>
          🌳 Tree of Life
        </button>
        <button className={view === 'chart' ? 'active' : ''} onClick={() => setView('chart')}>
          ▤ Chart
        </button>
      </div>

      {view === 'life' ? (
        <TreeOfLifeView key={selected.id} people={people} links={links} />
      ) : (
        <SampleTreeViewer key={selected.id} tree={selected} />
      )}

      <div className="card" style={{ textAlign: 'center', marginTop: 12 }}>
        <p style={{ margin: 0 }}>
          Want your family’s tree to look like this?{' '}
          <Link to="/tree">Start building yours →</Link>
        </p>
        <p className="muted" style={{ fontSize: 12, marginBottom: 0, marginTop: 6 }}>
          These reference trees use only widely and publicly documented relationships about public
          figures — never private records. Curated for accuracy; the roster keeps growing.
        </p>
      </div>
    </div>
  );
}
