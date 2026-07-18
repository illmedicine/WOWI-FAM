import { lazy, Suspense } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

// Lazy-loaded so the three.js bundle only ever downloads for signed-out visitors
// on this page — a signed-in user going straight to /board never pays for it.
const MegaTreeGlobe = lazy(() => import('../components/MegaTreeGlobe'));

export default function Landing() {
  const { user, loading, signIn } = useAuth();

  // Preserve the query string so invite links (/join?fid=XXXX) survive the
  // sign-in round trip and still pre-fill the FID.
  if (!loading && user) return <Navigate to={`/join${window.location.search}`} replace />;

  return (
    <div className="hero hero-globe">
      <Suspense fallback={null}>
        <MegaTreeGlobe />
      </Suspense>
      <div className="hero-content">
        <h1>WOWI-FAM</h1>
        <p>
          World Wide Family — build your family's private tree, chat and celebrate together, and
          see how your family compares on the global leaderboard.
        </p>
        <button className="btn btn-primary" onClick={signIn} disabled={loading}>
          Sign in with Google to get started
        </button>
      </div>
    </div>
  );
}
