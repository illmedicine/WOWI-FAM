import { useEffect, useState } from 'react';
import { collection, doc, getDocs, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import {
  approveJoinRequest,
  getFamilyLineage,
  linkFamilyLineage,
  rejectJoinRequest,
  updateFamilySettings,
} from '../lib/api';
import FamilyInviteCard from '../components/FamilyInviteCard';

export default function FamilyAdmin() {
  const { profile } = useAuth();
  const familyId = profile.familyId;
  const [requests, setRequests] = useState([]);
  const [family, setFamily] = useState(null);
  const [busyUid, setBusyUid] = useState(null);
  const [savingSettings, setSavingSettings] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    // Single-field filter only — no orderBy — so this needs no composite index
    // and works the instant a request is written. Pending requests are always a
    // small list, so we sort them oldest-first in JS below.
    const q = query(
      collection(db, 'families', familyId, 'joinRequests'),
      where('status', '==', 'pending')
    );
    return onSnapshot(
      q,
      (snap) => {
        const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        rows.sort((a, b) => (a.createdAt?.toMillis?.() ?? 0) - (b.createdAt?.toMillis?.() ?? 0));
        setRequests(rows);
      },
      (err) => {
        // Surface query failures instead of silently showing an empty
        // "no pending requests" state forever.
        console.error('joinRequests listener error:', err);
        setError(`Could not load join requests: ${err.message}`);
      }
    );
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
      <h1>Family Admin</h1>
      <p className="muted">
        Review requests to join your family. Use your own judgement alongside the verification
        status shown below.
      </p>
      {error && <p className="error-text">{error}</p>}

      <FamilyInviteCard family={family} />

      {family && <DelegateGuardiansCard family={family} />}
      {family && family.fidType === 'branch' && (
        <LineageOriginCard familyId={familyId} family={family} onError={setError} />
      )}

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

// Shows the delegated guardians on a root-FID family, or notes that this family
// has no delegation configured. Delegates are set at creation time for now.
function DelegateGuardiansCard({ family }) {
  const delegates = family?.delegateAdminUids ?? [];
  const isRoot = family?.fidType === 'root';

  if (!isRoot && delegates.length === 0) return null;

  return (
    <div className="card">
      <h3 style={{ marginTop: 0 }}>
        {isRoot ? '👑 Lineage Root · Delegated Guardians' : '🛡️ Delegated Guardians'}
      </h3>
      {isRoot && family?.canonicalAncestorName && (
        <p className="muted" style={{ marginTop: 0 }}>
          This is the <strong>canonical lineage root</strong> anchored to{' '}
          <strong>{family.canonicalAncestorName}</strong>. Branch families can trace their origin
          back to this tree on the globe.
        </p>
      )}
      {delegates.length === 0 ? (
        <p className="muted">No delegated guardians set. Add them when creating a root FID.</p>
      ) : (
        <>
          <p className="muted">
            These members manage this tree on behalf of the living matriarch and have full admin
            rights without holding the Head of Family role.
          </p>
          <ul className="leaderboard-list">
            {delegates.map((uid) => (
              <li key={uid}>
                <span>🛡️ {uid}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

// Lets a branch family link its origin back to a node in a root-FID tree.
// The Head of Family searches for the root family by FID, then picks the origin node.
function LineageOriginCard({ familyId, family, onError }) {
  const [chain, setChain] = useState(null);
  const [rootFid, setRootFid] = useState('');
  const [rootFamily, setRootFamily] = useState(null);
  const [treeNodes, setTreeNodes] = useState([]);
  const [selectedNodeId, setSelectedNodeId] = useState('');
  const [busy, setBusy] = useState(false);
  const [lookupBusy, setLookupBusy] = useState(false);

  useEffect(() => {
    if (!family?.originFamilyId) return;
    getFamilyLineage({ familyId })
      .then((res) => setChain(res.data?.chain ?? []))
      .catch(() => {});
  }, [familyId, family?.originFamilyId]);

  async function lookupRoot(e) {
    e.preventDefault();
    const fid = rootFid.trim().toUpperCase();
    if (!fid) return;
    setLookupBusy(true);
    setRootFamily(null);
    setTreeNodes([]);
    setSelectedNodeId('');
    try {
      // Resolve FID → familyId via the public fids collection
      const fidSnap = await getDocs(
        query(collection(db, 'families_public'), where('fid', '==', fid))
      );
      if (fidSnap.empty) { onError('No family found for that FID.'); return; }
      const rootDoc = fidSnap.docs[0];
      const rootData = { id: rootDoc.id, ...rootDoc.data() };
      setRootFamily(rootData);

      const nodesSnap = await getDocs(collection(db, 'families', rootDoc.id, 'tree'));
      setTreeNodes(nodesSnap.docs.map((d) => ({ id: d.id, ...d.data() })));
    } catch (err) {
      onError(err.message);
    } finally {
      setLookupBusy(false);
    }
  }

  async function saveLink() {
    if (!rootFamily || !selectedNodeId) return;
    setBusy(true);
    try {
      await linkFamilyLineage({
        branchFamilyId: familyId,
        rootFamilyId: rootFamily.id,
        originNodeId: selectedNodeId,
      });
      const res = await getFamilyLineage({ familyId });
      setChain(res.data?.chain ?? []);
      setRootFamily(null);
      setTreeNodes([]);
      setRootFid('');
    } catch (err) {
      onError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card">
      <h3 style={{ marginTop: 0 }}>🌐 Lineage Origin</h3>

      {chain && chain.length > 1 ? (
        <>
          <p className="muted">Your family's lineage traces back through:</p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
            {chain.map((step, i) => (
              <span key={step.familyId} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span
                  style={{
                    padding: '3px 10px', borderRadius: 20, fontSize: 13, fontWeight: 600,
                    background: step.fidType === 'root' ? 'var(--accent, #2f9e63)' : 'var(--surface-2, #1a2a1a)',
                    color: step.fidType === 'root' ? '#fff' : 'inherit',
                  }}
                >
                  {step.fidType === 'root' ? '👑 ' : ''}{step.familyName ?? step.familyId}
                </span>
                {i < chain.length - 1 && <span className="muted">←</span>}
              </span>
            ))}
          </div>
        </>
      ) : family?.originFamilyId ? (
        <p className="muted">Loading lineage chain…</p>
      ) : (
        <>
          <p className="muted">
            Connect your family's origin to a <strong>root FID</strong> — this draws a lineage arc
            on the globe back to your oldest known ancestor's tree. Enter the root family's FID
            code, then pick the ancestor node you descend from.
          </p>
          <form onSubmit={lookupRoot} style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
            <input
              value={rootFid}
              onChange={(e) => setRootFid(e.target.value)}
              placeholder="Root family FID code"
              style={{ flex: 1 }}
            />
            <button className="btn btn-ghost" type="submit" disabled={lookupBusy}>
              {lookupBusy ? 'Looking up…' : 'Look up'}
            </button>
          </form>

          {rootFamily && (
            <>
              <p style={{ margin: '0 0 8px', fontWeight: 600 }}>
                {rootFamily.name} — {rootFamily.baseCity}, {rootFamily.baseState}
              </p>
              {treeNodes.length === 0 ? (
                <p className="muted">This family's tree has no nodes yet.</p>
              ) : (
                <div className="field" style={{ marginBottom: 12 }}>
                  <label>Select the ancestor you descend from</label>
                  <select
                    value={selectedNodeId}
                    onChange={(e) => setSelectedNodeId(e.target.value)}
                  >
                    <option value="">— pick an ancestor —</option>
                    {treeNodes.map((n) => (
                      <option key={n.id} value={n.id}>
                        {n.firstName} {n.lastName}
                        {n.isAncestralRoot ? ' 👑' : n.deceased ? ' 🕊️' : ''}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <button
                className="btn btn-primary"
                onClick={saveLink}
                disabled={busy || !selectedNodeId}
              >
                {busy ? 'Saving…' : 'Link lineage origin'}
              </button>
            </>
          )}
        </>
      )}
    </div>
  );
}
