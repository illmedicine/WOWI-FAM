import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { claimTreeEntity, getTreeClaimPreview } from '../lib/api';

// Landing page for a tree invite link (/claim?token=XXXX). Shows who the Matriarch
// invited, then lets the visitor sign in with Google and claim that slot — which
// also joins them to the family (the named invite is the authorization, so no
// separate approval step).
export default function ClaimEntity() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const { user, profile, loading, signIn } = useAuth();
  const navigate = useNavigate();

  const [preview, setPreview] = useState(null);
  const [error, setError] = useState('');
  const [claiming, setClaiming] = useState(false);
  const [autoTried, setAutoTried] = useState(false);

  useEffect(() => {
    if (!token) {
      setError('This invite link is missing its code.');
      return;
    }
    getTreeClaimPreview({ token })
      .then((res) => setPreview(res.data))
      .catch((err) => setError(err.message));
  }, [token]);

  async function claim() {
    setError('');
    setClaiming(true);
    try {
      await claimTreeEntity({ token });
      navigate('/board', { replace: true });
    } catch (err) {
      setError(err.message);
      setClaiming(false);
    }
  }

  // Once signed in (e.g. right after the Google popup), claim automatically so the
  // relative doesn't have to click twice.
  useEffect(() => {
    if (user && preview && !preview.alreadyClaimed && !claiming && !autoTried && !error) {
      setAutoTried(true);
      claim();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, preview]);

  if (error) {
    return (
      <div className="card" style={{ maxWidth: 520, margin: '40px auto', textAlign: 'center' }}>
        <h2>Invite problem</h2>
        <p className="error-text">{error}</p>
        <button className="btn btn-primary" onClick={() => navigate('/')}>
          Go home
        </button>
      </div>
    );
  }

  if (!preview) {
    return (
      <div className="page-loading">
        <div className="dna-spinner">{Array.from({ length: 12 }, (_, i) => <span key={i} />)}</div>
        <span>Opening your invitation…</span>
      </div>
    );
  }

  const fullName = `${preview.firstName} ${preview.lastName}`.trim();

  return (
    <div className="card" style={{ maxWidth: 520, margin: '40px auto', textAlign: 'center' }}>
      <div style={{ fontSize: 46 }}>🌳</div>
      <h2 style={{ marginBottom: 4 }}>You’re invited to the {preview.familyName} family</h2>
      <p className="muted" style={{ marginTop: 0 }}>
        Your Head of Family added a spot for <strong>{fullName || 'you'}</strong> on the family tree.
      </p>

      {preview.alreadyClaimed ? (
        <p className="muted">This spot has already been claimed. If that was you, just sign in.</p>
      ) : loading ? (
        <p className="muted">Checking your sign-in…</p>
      ) : !user ? (
        <>
          <p>Sign in with Google to claim your spot and join your family.</p>
          <button className="btn btn-primary" onClick={signIn}>
            Sign in with Google to claim
          </button>
        </>
      ) : (
        <>
          <p>{claiming ? 'Claiming your spot…' : 'Ready to join.'}</p>
          <button className="btn btn-primary" onClick={claim} disabled={claiming}>
            {claiming ? 'Joining…' : `Claim ${fullName || 'my spot'} & join`}
          </button>
        </>
      )}
    </div>
  );
}
