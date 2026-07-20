import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { claimSeedFamily, createFamily, requestJoinByFamilyId, requestJoinByFid } from '../lib/api';
import LocationFields from '../components/LocationFields';

export default function FamilyOnboarding() {
  const { profile } = useAuth();
  const [searchParams] = useSearchParams();
  // Arriving via an invite link (/join?fid=XXXX) lands straight on the FID tab
  // with the code pre-filled.
  const invitedFid = (searchParams.get('fid') ?? '').toUpperCase();
  const [tab, setTab] = useState(invitedFid ? 'fid' : 'search');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (profile?.pendingRequest) {
    return (
      <div className="card">
        <h2>Request pending</h2>
        <p>
          Your request to join <strong>{profile.pendingRequest.familyName}</strong> is waiting on
          Head of Family approval. You'll get access to the family board as soon as it's approved.
        </p>
      </div>
    );
  }

  return (
    <div>
      <div className="tabs">
        <button className={`tab ${tab === 'search' ? 'active' : ''}`} onClick={() => setTab('search')}>
          Find my family
        </button>
        <button className={`tab ${tab === 'fid' ? 'active' : ''}`} onClick={() => setTab('fid')}>
          I have an FID code
        </button>
        <button className={`tab ${tab === 'create' ? 'active' : ''}`} onClick={() => setTab('create')}>
          Start a new family
        </button>
      </div>

      {error && <p className="error-text">{error}</p>}

      {tab === 'search' && <SearchPanel setBusy={setBusy} setError={setError} busy={busy} />}
      {tab === 'fid' && <FidPanel setBusy={setBusy} setError={setError} busy={busy} initialFid={invitedFid} />}
      {tab === 'create' && <CreatePanel setBusy={setBusy} setError={setError} busy={busy} />}
    </div>
  );
}

function SearchPanel({ setBusy, setError, busy }) {
  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [results, setResults] = useState(null);
  const [joiningId, setJoiningId] = useState(null);

  async function runSearch(e) {
    e.preventDefault();
    setError('');
    if (!name.trim()) {
      setError('Enter a family name to search.');
      return;
    }
    setBusy(true);
    try {
      const nameLower = name.trim().toLowerCase();
      const clauses = [
        where('nameLower', '>=', nameLower),
        where('nameLower', '<=', nameLower + ''),
      ];
      if (city.trim()) clauses.unshift(where('baseCityLower', '==', city.trim().toLowerCase()));
      const snap = await getDocs(query(collection(db, 'families_public'), ...clauses, limit(20)));
      setResults(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function join(familyId) {
    setError('');
    setJoiningId(familyId);
    try {
      await requestJoinByFamilyId({ familyId, message: '' });
    } catch (err) {
      setError(err.message);
    } finally {
      setJoiningId(null);
    }
  }

  async function claim(familyId) {
    setError('');
    setJoiningId(familyId);
    try {
      await claimSeedFamily({ familyId });
    } catch (err) {
      setError(err.message);
    } finally {
      setJoiningId(null);
    }
  }

  return (
    <div className="card">
      <form onSubmit={runSearch}>
        <div className="field">
          <label>Family name</label>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Wilson" />
        </div>
        <div className="field">
          <label>Origination / Base city (optional)</label>
          <input value={city} onChange={(e) => setCity(e.target.value)} placeholder="e.g. Buffalo" />
        </div>
        <button className="btn btn-primary" type="submit" disabled={busy}>
          Search
        </button>
      </form>

      {results && (
        <div style={{ marginTop: 16 }}>
          {results.length === 0 && <p className="muted">No families matched. Try starting one.</p>}
          {results.map((f) => {
            const unclaimed = f.isSeed && f.claimStatus === 'unclaimed';
            return (
              <div className="search-result" key={f.id}>
                <div>
                  <strong>{f.name}</strong>
                  {unclaimed && <span className="post-badge" style={{ marginLeft: 8 }}>Unclaimed record</span>}
                  <div className="muted">
                    {f.baseCity}{f.baseState ? `, ${f.baseState}` : ''}, {f.baseCountry}
                    {unclaimed
                      ? ' · from U.S. Census Bureau surname data — no Head of Family yet'
                      : ` · ${f.memberCount ?? 0} members`}
                  </div>
                </div>
                <button
                  className="btn btn-primary"
                  disabled={joiningId === f.id}
                  onClick={() => (unclaimed ? claim(f.id) : join(f.id))}
                >
                  {unclaimed ? 'Claim as Head of Family' : 'Request to join'}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function FidPanel({ setBusy, setError, busy, initialFid = '' }) {
  const [fid, setFid] = useState(initialFid);
  const [message, setMessage] = useState('');

  async function submit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await requestJoinByFid({ fid: fid.trim().toUpperCase(), message });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card">
      <form onSubmit={submit}>
        <div className="field">
          <label>Family FID code</label>
          <input
            value={fid}
            onChange={(e) => setFid(e.target.value)}
            placeholder="e.g. WLS7K2QM"
            required
          />
        </div>
        <div className="field">
          <label>Message to the Head of Family (optional)</label>
          <textarea rows={3} value={message} onChange={(e) => setMessage(e.target.value)} />
        </div>
        <button className="btn btn-primary" type="submit" disabled={busy}>
          Request to join
        </button>
      </form>
    </div>
  );
}

function CreatePanel({ setBusy, setError, busy }) {
  const [name, setName] = useState('');
  const [baseCity, setBaseCity] = useState('');
  const [baseState, setBaseState] = useState('');
  const [baseCountry, setBaseCountry] = useState('');
  const [fidType, setFidType] = useState('branch');
  const [canonicalAncestorName, setCanonicalAncestorName] = useState('');

  const isRoot = fidType === 'root';

  async function submit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await createFamily({
        name: name.trim(),
        baseCity: baseCity.trim(),
        baseState,
        baseCountry,
        fidType,
        ...(isRoot ? { canonicalAncestorName: canonicalAncestorName.trim() } : {}),
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card">
      <div style={{ display: 'flex', gap: 0, marginBottom: 16, borderRadius: 8, overflow: 'hidden', border: '1px solid var(--border-color, #2a3a2a)' }}>
        <button
          type="button"
          onClick={() => setFidType('branch')}
          style={{
            flex: 1, padding: '10px 0', fontWeight: 600, fontSize: 13, cursor: 'pointer',
            background: !isRoot ? 'var(--accent, #2f9e63)' : 'transparent',
            color: !isRoot ? '#fff' : 'inherit',
            border: 'none',
          }}
        >
          🌿 My family tree
        </button>
        <button
          type="button"
          onClick={() => setFidType('root')}
          style={{
            flex: 1, padding: '10px 0', fontWeight: 600, fontSize: 13, cursor: 'pointer',
            background: isRoot ? 'var(--accent, #2f9e63)' : 'transparent',
            color: isRoot ? '#fff' : 'inherit',
            border: 'none',
            borderLeft: '1px solid var(--border-color, #2a3a2a)',
          }}
        >
          👑 Ancestral lineage root
        </button>
      </div>

      {isRoot ? (
        <p className="muted" style={{ marginTop: 0 }}>
          A <strong>lineage root</strong> anchors your entire extended family to a known deceased
          ancestor. Branch families (cousins, descendants) can later trace their origin back to this
          root on the globe. You'll manage this tree as a Delegated Guardian — the living Matriarch
          (e.g. your eldest living elder) holds the nominal role.
        </p>
      ) : (
        <p className="muted" style={{ marginTop: 0 }}>
          You'll become the Head of Family and get a unique FID code to invite
          relatives.
        </p>
      )}

      <form onSubmit={submit}>
        <div className="field">
          <label>Family name</label>
          <input value={name} onChange={(e) => setName(e.target.value)} required />
        </div>

        {isRoot && (
          <div className="field">
            <label>Canonical ancestor name 👑</label>
            <input
              value={canonicalAncestorName}
              onChange={(e) => setCanonicalAncestorName(e.target.value)}
              placeholder="e.g. Ruth Haywood"
              required
            />
            <p className="muted" style={{ margin: '4px 0 0', fontSize: 12 }}>
              The oldest known deceased ancestor this lineage is anchored to.
            </p>
          </div>
        )}

        <LocationFields
          country={baseCountry}
          state={baseState}
          city={baseCity}
          onCountryChange={setBaseCountry}
          onStateChange={setBaseState}
          onCityChange={setBaseCity}
          required
        />
        <button className="btn btn-primary" type="submit" disabled={busy}>
          {isRoot ? 'Create lineage root' : 'Create family'}
        </button>
      </form>
    </div>
  );
}
