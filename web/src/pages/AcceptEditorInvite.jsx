import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { auth } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { acceptEditorInvite, getEditorInvitePreview } from '../lib/api';

// Landing for a Steward (co-builder) invite link (/build?token=XXXX). The invitee
// signs in with Google and gains rights to help build the family tree.
export default function AcceptEditorInvite() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const { user, loading, signIn } = useAuth();
  const navigate = useNavigate();

  const [preview, setPreview] = useState(null);
  const [error, setError] = useState('');
  const [accepting, setAccepting] = useState(false);
  const [autoTried, setAutoTried] = useState(false);

  useEffect(() => {
    if (!token) {
      setError('This invite link is missing its code.');
      return;
    }
    getEditorInvitePreview({ token })
      .then((res) => setPreview(res.data))
      .catch((err) => setError(err.message));
  }, [token]);

  async function accept() {
    setError('');
    setAccepting(true);
    try {
      await acceptEditorInvite({ token });
      // Force a token refresh so the new treeEditor claim reaches security rules.
      await auth.currentUser?.getIdToken(true);
      navigate('/tree', { replace: true });
    } catch (err) {
      setError(err.message);
      setAccepting(false);
    }
  }

  // Auto-accept right after sign-in so it's a single tap.
  useEffect(() => {
    if (user && preview && !accepting && !autoTried && !error) {
      setAutoTried(true);
      accept();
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

  return (
    <div className="card" style={{ maxWidth: 520, margin: '40px auto', textAlign: 'center' }}>
      <div style={{ fontSize: 46 }}>🛠️</div>
      <h2 style={{ marginBottom: 4 }}>Help build the {preview.familyName} family tree</h2>
      <p className="muted" style={{ marginTop: 0 }}>
        You’ve been invited as a <strong>Steward</strong> — you’ll be able to add relatives,
        arrange the tree, and invite more co-builders yourself.
      </p>
      {loading ? (
        <p className="muted">Checking your sign-in…</p>
      ) : !user ? (
        <>
          <p>Sign in with Google to accept and start building.</p>
          <button className="btn btn-primary" onClick={signIn}>
            Sign in with Google to accept
          </button>
        </>
      ) : (
        <>
          <p>{accepting ? 'Granting your building rights…' : 'Ready to build.'}</p>
          <button className="btn btn-primary" onClick={accept} disabled={accepting}>
            {accepting ? 'Joining…' : 'Accept & start building'}
          </button>
        </>
      )}
    </div>
  );
}
