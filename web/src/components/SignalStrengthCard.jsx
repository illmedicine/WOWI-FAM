import { Link } from 'react-router-dom';
import { computeSignalStrength } from '../lib/signalStrength';

function SigBar({ label, value, color }) {
  return (
    <div className="sig-bar-row">
      <span className="sig-bar-label">{label}</span>
      <div className="sig-bar-track">
        <div className="sig-bar-fill" style={{ width: `${value}%`, background: color }} />
      </div>
      <span className="sig-bar-val">{value}</span>
    </div>
  );
}

// The family's live Signal Strength, read straight off the tree. Renders a
// pulsing "signal orb" whose glow intensity tracks the tier — the app behavior
// the manifesto calls for (a stronger signal illuminates more brightly).
export default function SignalStrengthCard({ people, links }) {
  const s = computeSignalStrength(people, links);
  const { tier } = s;

  return (
    <div className="card signal-card">
      <div className="signal-head">
        <div className={`signal-orb signal-${tier.key}`} style={{ '--sig': tier.color }}>
          <span>{s.score}</span>
        </div>
        <div>
          <h3 style={{ margin: 0 }}>{tier.label}</h3>
          <p className="muted" style={{ margin: '2px 0 0' }}>
            Your Lineage Mesh strength — {s.total} node{s.total === 1 ? '' : 's'},{' '}
            {s.claimed} verified, {s.depthLayers} generation{s.depthLayers === 1 ? '' : 's'} deep
            {s.elders ? `, ${s.elders} elder${s.elders === 1 ? '' : 's'} rooted` : ''}.
          </p>
        </div>
      </div>

      <div className="signal-bars">
        <SigBar label="Generation depth" value={s.metrics.depth} color={tier.color} />
        <SigBar label="Verification rate" value={s.metrics.verification} color={tier.color} />
        <SigBar label="Mesh density" value={s.metrics.density} color={tier.color} />
      </div>

      <p className="muted" style={{ marginBottom: 0, fontSize: 12 }}>
        Signal grows as you map deeper generations, relatives claim their nodes, and lateral
        branches — cousins, aunts, uncles — fill in the canopy.{' '}
        <Link to="/manifesto">Why this matters →</Link>
      </p>
    </div>
  );
}
