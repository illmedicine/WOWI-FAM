import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import DnaTreeAnimation from '../components/DnaTreeAnimation';

const FEATURES = [
  {
    icon: '🌳',
    title: 'Build your living family tree',
    text: 'Drag-and-drop every relative — from newborns to the elders who’ve passed — then watch it bloom into a radial Tree of Life.',
    to: '/gallery',
    cta: 'See famous family trees →',
  },
  {
    icon: '🔗',
    title: 'Invite & verify relatives',
    text: 'Send each person a link. They sign in with Google, claim their spot, and become a verified member — no data entry by you.',
  },
  {
    icon: '📡',
    title: 'Grow your family Signal',
    text: 'A live score of how deep, verified, and connected your lineage is. The stronger the signal, the easier long-lost branches find you.',
    to: '/manifesto',
    cta: 'Read the manifesto →',
  },
  {
    icon: '🏆',
    title: 'Climb the global leaderboard',
    text: 'Families compete on Prestige (RP). Verified members and deep generations rank you up the real-time board.',
    to: '/leaderboard',
    cta: 'View the leaderboard →',
  },
  {
    icon: '🛡️',
    title: 'You own your lineage',
    text: 'A Lineage Mesh Network by Illy Robotic Instruments. We never sell your data — your family is its sovereign owner.',
    to: '/privacy',
    cta: 'Our privacy standard →',
  },
  {
    icon: '🌍',
    title: 'Reconnect across the world',
    text: 'Map your family’s footprint across cities and countries, and find branches you never knew existed.',
  },
];

export default function Landing() {
  const { user, loading, signIn } = useAuth();

  // Preserve the query string so invite links (/join?fid=XXXX) survive the
  // sign-in round trip and still pre-fill the FID.
  if (!loading && user) return <Navigate to={`/join${window.location.search}`} replace />;

  return (
    <div>
      <div className="hero hero-globe">
        <DnaTreeAnimation />

        <div className="hero-hud hero-hud-left" aria-hidden="true">
          <div className="hud-panel">
            <div className="hud-title">WI-FAM Signal</div>
            <div className="signal-meter">
              {Array.from({ length: 16 }).map((_, i) => (
                <span
                  key={i}
                  className={i < 11 ? 'on' : ''}
                  style={{ animationDelay: `${i * 0.08}s` }}
                />
              ))}
            </div>
          </div>
        </div>

        <div className="hero-hud hero-hud-right" aria-hidden="true">
          <div className="hud-panel">
            <div className="hud-title">Lineage growth</div>
            <div className="hud-bars">
              {[30, 52, 40, 68, 55, 80, 62, 90, 74, 96].map((h, i) => (
                <span key={i} style={{ height: `${h}%` }} />
              ))}
            </div>
          </div>
          <div className="hud-panel">
            <div className="hud-title">Verified members</div>
            <div className="hud-ring">
              <svg viewBox="0 0 80 80">
                <circle cx="40" cy="40" r="32" className="hud-ring-track" />
                <circle cx="40" cy="40" r="32" className="hud-ring-fill" />
              </svg>
              <span className="hud-ring-label">50%</span>
            </div>
          </div>
        </div>

        <div className="hero-content">
          <h1 className="hero-wordmark">WI<span>-FAM</span></h1>
          <p className="hero-tagline">We are all branches of the same tree, rooted in the same Earth.</p>
          <p>
            A living <strong>Lineage Mesh Network</strong> — not another scrolling loop. Build your
            family’s private tree, strengthen your Signal across the generations, and reconnect
            long-lost branches.
          </p>
          <button className="btn btn-primary" onClick={signIn} disabled={loading}>
            Sign in with Google to get started
          </button>
          <p className="hero-drag-hint">Your family's living DNA tree — ever growing, ever evolving</p>
        </div>
      </div>

      <section className="landing-info">
        <h2>What is WI-FAM?</h2>
        <p className="landing-info-lede">
          Not another social feed — a permanent, private, living map of your family across
          generations, owned by you.
        </p>

        <div className="feature-grid">
          {FEATURES.map((f) => (
            <div className="feature-card" key={f.title}>
              <div className="feature-icon">{f.icon}</div>
              <h3>{f.title}</h3>
              <p>{f.text}</p>
              {f.to && (
                <Link className="feature-link" to={f.to}>
                  {f.cta}
                </Link>
              )}
            </div>
          ))}
        </div>

        <div className="landing-cta">
          <button className="btn btn-primary" onClick={signIn} disabled={loading}>
            Start your family tree — sign in with Google
          </button>
        </div>
      </section>
    </div>
  );
}
