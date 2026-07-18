import { useEffect, useState } from 'react';
import { collection, doc, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { approveJoinRequest, rejectJoinRequest, updateFamilySettings } from '../lib/api';
import FamilyInviteCard from '../components/FamilyInviteCard';

export default function MatriarchAdmin() {
  const { profile } = useAuth();
  const familyId = profile.familyId;
  const [requests, setRequests] = useState([]);
  const [family, setFamily] = useState(null);
  const [busyUid, setBusyUid] = useState(null);
  const [savingSettings, setSavingSettings] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const q = query(
      collection(db, 'families', familyId, 'joinRequests'),
      where('status', '==', 'pending'),
      orderBy('createdAt', 'asc')
    );
    return onSnapshot(q, (snap) => setRequests(snap.docs.map((d) => ({ id: d.id, ...d.data() }))));
  }, [familyId]);

  useEffect(() => {
    return onSnapshot(doc(db, 'families', familyId), (snap) => setFamily(snap.data()));
  }, [familyId]);

  async function toggleSetting(key, checked) {
    setSavingSettings(true);
    try {
      await updateFamilySettings({ familyId, [key]: checked });
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingSettings(false);
    }
  }

  async function act(fn, requestUid) {
    setError('');
    setBusyUid(requestUid);
    try {
      await fn({ familyId, requestUid });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyUid(null);
    }
  }

  return (
    <div>
      <h1>Matriarch Admin</h1>
      <p className="muted">
        Review requests to join your family. Use your own judgement alongside the verification
        status shown below.
      </p>
      {error && <p className="error-text">{error}</p>}

      <FamilyInviteCard family={family} />

      {family && (
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Public leaderboard settings</h3>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
            <input
              type="checkbox"
              style={{ width: 'auto' }}
              checked={!!family.shareOccupationStats}
              onChange={(e) => toggleSetting('shareOccupationStats', e.target.checked)}
              disabled={savingSettings}
            />
            Share our family's occupation makeup on the public leaderboard
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600, marginTop: 10 }}>
            <input
              type="checkbox"
              style={{ width: 'auto' }}
              checked={!!family.shareCredentialStats}
              onChange={(e) => toggleSetting('shareCredentialStats', e.target.checked)}
              disabled={savingSettings}
            />
            Share our family's licenses, degrees &amp; credentials on the public leaderboard
          </label>
          <p className="muted" style={{ marginTop: 6 }}>
            Both off by default. Members' details stay private to the family unless you turn
            these on — if you do, your family can appear as a "leader" for a category (e.g.
            "Most Registered Nurses") only where a public percentage, not any individual, is
            shown.
          </p>
        </div>
      )}
      {requests.length === 0 && (
        <div className="card">
          <p className="muted">No pending requests right now.</p>
        </div>
      )}
      {requests.map((r) => (
        <div className="card" key={r.id}>
          <div className="post-header">
            <strong>{r.displayName}</strong>
            <span className="muted">{r.email}</span>
          </div>
          {r.message && <p>&ldquo;{r.message}&rdquo;</p>}
          <p className="muted">
            Requested {r.createdAt?.toDate ? r.createdAt.toDate().toLocaleString() : '...'}
          </p>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              className="btn btn-primary"
              disabled={busyUid === r.id}
              onClick={() => act(approveJoinRequest, r.id)}
            >
              Approve
            </button>
            <button
              className="btn btn-danger"
              disabled={busyUid === r.id}
              onClick={() => act(rejectJoinRequest, r.id)}
            >
              Reject
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
