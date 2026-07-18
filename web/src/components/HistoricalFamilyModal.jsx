import FamilyFootprintGlobe from './FamilyFootprintGlobe';

// Generic viewer for any entry in ../data/famousFamilies.js — well-documented
// public family histories, not private records. See that file for the
// public-figure-vs-private-individual reasoning.
export default function HistoricalFamilyModal({ story, onClose }) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="card modal-panel" onClick={(e) => e.stopPropagation()}>
        <button className="btn btn-ghost modal-close" onClick={onClose}>
          Close ✕
        </button>
        <h2>
          {story.icon} {story.title}
        </h2>
        {story.paragraphs.map((p, i) => (
          <p className="muted" key={i}>
            {p}
          </p>
        ))}
        {story.legend && (
          <div style={{ display: 'flex', gap: 16, marginBottom: 8, fontSize: 13, flexWrap: 'wrap' }}>
            {story.legend.map((l) => (
              <span key={l.label}>
                <span style={{ color: l.color }}>●</span> {l.label}
              </span>
            ))}
          </div>
        )}
        <FamilyFootprintGlobe points={story.points} hub={story.hub} height={380} />
        <p className="globe-hint">🖱️ Drag to rotate · scroll to zoom · hover a marker for details</p>
        <ul className="leaderboard-list" style={{ marginTop: 12 }}>
          {story.points.map((p) => (
            <li key={p.label}>
              <span>{p.label}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
