import { lazy, Suspense, useEffect, useState } from 'react';
import {
  collection,
  doc,
  getCountFromServer,
  getDocs,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { refreshLeaderboardNow } from '../lib/api';
import { FAMOUS_FAMILIES } from '../data/famousFamilies';
import { occupationIcon, occupationPlural } from '../data/occupationCategories';
import { credentialIcon, credentialPlural } from '../data/credentialCategories';

// Flavour tiers for a family's Prestige (RP) — purely cosmetic labels.
const PRESTIGE_TIERS = [
  { min: 2500, label: 'Legendary', icon: '✨' },
  { min: 1200, label: 'Flourishing', icon: '🌲' },
  { min: 600, label: 'Rooted', icon: '🌳' },
  { min: 200, label: 'Sapling', icon: '🌿' },
  { min: 0, label: 'Seedling', icon: '🌱' },
];
const prestigeTier = (rp) => PRESTIGE_TIERS.find((t) => rp >= t.min) ?? PRESTIGE_TIERS[4];
const MEDALS = ['🥇', '🥈', '🥉'];

// A quick-pick shortcut into the Census seed data — the top 10 most common
// U.S. surnames (2010 Census rank), so the 300 seeded records are one click
// away instead of requiring a visitor to already know a surname to search.
const QUICK_SURNAMES = [
  'Smith', 'Johnson', 'Williams', 'Brown', 'Jones',
  'Garcia', 'Miller', 'Davis', 'Rodriguez', 'Wilson',
];

const FamilyFootprintGlobe = lazy(() => import('../components/FamilyFootprintGlobe'));
const HistoricalFamilyModal = lazy(() => import('../components/HistoricalFamilyModal'));

const BOARDS = [
  { key: 'topBySize', title: 'Largest families', valueLabel: (v) => `${v.memberCount} members` },
  { key: 'topBySpread', title: 'Most spread out', valueLabel: (v) => `${v.countryCount} countries` },
  { key: 'topByEvents', title: 'Most active (events)', valueLabel: (v) => `${v.eventCount} events` },
  { key: 'oldestAvgAge', title: 'Oldest average age', valueLabel: (v) => `${v.avgAge} yrs avg` },
  { key: 'youngestAvgAge', title: 'Youngest average age', valueLabel: (v) => `${v.avgAge} yrs avg` },
];

const GlobeFallback = (
  <div className="page-loading" style={{ padding: 40 }}>
    <div className="dna-spinner">
      {Array.from({ length: 12 }, (_, i) => (
        <span key={i} />
      ))}
    </div>
  </div>
);

export default function Leaderboard() {
  const [data, setData] = useState(null);
  const [activeStory, setActiveStory] = useState(null);

  useEffect(() => onSnapshot(doc(db, 'leaderboard', 'global'), (snap) => setData(snap.data())), []);

  return (
    <div>
      <h1>Global Family Leaderboard</h1>

      <PrestigeBoard entries={data?.topByPrestige} updatedAt={data?.updatedAt} />

      <FamilyExplorer />

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Famous family legacies</h3>
        <p className="muted">
          A showcase of the same footprint-globe engine using well-documented public history —
          famous feuds, dynasties, and lineages — not private records.
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {FAMOUS_FAMILIES.map((story) => (
            <button
              key={story.id}
              className="btn btn-primary"
              onClick={() => setActiveStory(story)}
            >
              {story.icon} {story.title}
            </button>
          ))}
        </div>
      </div>
      {activeStory && (
        <Suspense fallback={null}>
          <HistoricalFamilyModal story={activeStory} onClose={() => setActiveStory(null)} />
        </Suspense>
      )}

      {!data ? (
        <div className="card">
          <p className="muted">
            Rankings haven't been computed yet — they update automatically on a schedule once
            real families are claimed or created. (300 unclaimed historical records exist and can
            be searched above, but only claimed families count toward rankings.)
          </p>
        </div>
      ) : (
        <>
          {data.updatedAt?.toDate && (
            <p className="muted">Last updated {data.updatedAt.toDate().toLocaleString()}</p>
          )}
          <div className="leaderboard-grid">
            {BOARDS.map(({ key, title, valueLabel }) => (
              <div className="card" key={key}>
                <h3>{title}</h3>
                <ul className="leaderboard-list">
                  {(data[key] ?? []).length === 0 && <li className="muted">No data yet</li>}
                  {(data[key] ?? []).map((entry) => (
                    <li key={entry.familyId}>
                      <span>{entry.name}</span>
                      <span>{valueLabel(entry)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          {data.credentialLeaders?.length > 0 && (
            <div className="card">
              <h3 style={{ marginTop: 0 }}>Family credential leaders</h3>
              <p className="muted">
                Licenses, degrees, and certifications claimed by members and aggregated per
                family — shown only for families whose Head of Family opted in. License claims link to
                official public registries where anyone can verify them.
              </p>
              <ul className="leaderboard-list">
                {data.credentialLeaders.map((entry) => (
                  <li key={entry.category}>
                    <span>
                      {credentialIcon(entry.category)} Most {credentialPlural(entry.category)}
                    </span>
                    <span>
                      {entry.familyName} — {entry.percent}%
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {data.occupationLeaders?.length > 0 && (
            <div className="card">
              <h3 style={{ marginTop: 0 }}>Family occupation leaders</h3>
              <p className="muted">
                Only families whose Head of Family opted in are shown here — a public percentage per
                category, never an individual member's identity.
              </p>
              <ul className="leaderboard-list">
                {data.occupationLeaders.map((entry) => (
                  <li key={entry.category}>
                    <span>
                      {occupationIcon(entry.category)} Most {occupationPlural(entry.category)}
                    </span>
                    <span>
                      {entry.familyName} — {entry.percent}%
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function PrestigeBoard({ entries, updatedAt }) {
  const { user } = useAuth();
  const [refreshing, setRefreshing] = useState(false);
  const [msg, setMsg] = useState('');

  async function refresh() {
    setRefreshing(true);
    setMsg('');
    try {
      await refreshLeaderboardNow();
      setMsg('Rankings recomputed.');
    } catch (err) {
      setMsg(err.message);
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <div className="card prestige-card">
      <div className="prestige-head">
        <div>
          <h2 style={{ margin: 0 }}>🏆 Family Prestige — RP Rankings</h2>
          <p className="muted" style={{ margin: '4px 0 0' }}>
            Prestige (RP) rewards families for building a deep, verified, well-connected tree.{' '}
            <strong>Verified members</strong> — relatives who signed in with Google and claimed
            their spot — are worth the most RP, and lift your family Signal. Add your family and get
            everyone verified to climb.
          </p>
        </div>
        {user && (
          <button className="btn btn-ghost" onClick={refresh} disabled={refreshing}>
            {refreshing ? 'Refreshing…' : '↻ Refresh'}
          </button>
        )}
      </div>
      {msg && <p className="muted" style={{ fontSize: 12 }}>{msg}</p>}
      {updatedAt?.toDate && (
        <p className="muted" style={{ fontSize: 12, marginTop: 0 }}>
          Live rankings · last recomputed {updatedAt.toDate().toLocaleString()}
        </p>
      )}

      {!entries || entries.length === 0 ? (
        <p className="muted">
          No families ranked yet.{' '}
          {user
            ? 'Hit Refresh once your tree has members and verified relatives.'
            : 'Sign in and build your tree to appear here.'}
        </p>
      ) : (
        <ol className="prestige-list">
          {entries.map((e, i) => {
            const tier = prestigeTier(e.rp);
            return (
              <li key={e.familyId} className={`prestige-row ${i < 3 ? 'prestige-top' : ''}`}>
                <span className="prestige-rank">{MEDALS[i] ?? `#${i + 1}`}</span>
                <span className="prestige-name">
                  <strong>{e.name}</strong>
                  <span className="muted prestige-sub">
                    {tier.icon} {tier.label} · {e.memberCount} member{e.memberCount === 1 ? '' : 's'} ·{' '}
                    {e.verified} verified · {e.depth} generation{e.depth === 1 ? '' : 's'}
                  </span>
                </span>
                <span className="prestige-rp">
                  {e.rp.toLocaleString()} <small>RP</small>
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}

function FamilyExplorer() {
  const [name, setName] = useState('');
  const [results, setResults] = useState(null);
  const [selected, setSelected] = useState(null);
  const [busy, setBusy] = useState(false);
  const [seedCount, setSeedCount] = useState(null);

  useEffect(() => {
    getCountFromServer(
      query(
        collection(db, 'families_public'),
        where('isSeed', '==', true),
        where('claimStatus', '==', 'unclaimed')
      )
    ).then((snap) => setSeedCount(snap.data().count));
  }, []);

  async function runSearch(searchName) {
    if (!searchName.trim()) return;
    setBusy(true);
    setSelected(null);
    try {
      const nameLower = searchName.trim().toLowerCase();
      const snap = await getDocs(
        query(
          collection(db, 'families_public'),
          where('nameLower', '>=', nameLower),
          where('nameLower', '<=', nameLower + ''),
          limit(10)
        )
      );
      setResults(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    } finally {
      setBusy(false);
    }
  }

  function search(e) {
    e.preventDefault();
    runSearch(name);
  }

  function quickPick(surname) {
    setName(surname);
    runSearch(surname);
  }

  // This page is public (no sign-in required), so it only ever shows each
  // family's own base location — a single aggregate point already exposed via
  // families_public. Individual members' locations are private to the family
  // (see FamilyBoard's footprint card) and are never queried here.
  const hub =
    selected?.lat != null ? { lat: selected.lat, lng: selected.lng, label: selected.name } : null;

  return (
    <div className="card">
      <h3 style={{ marginTop: 0 }}>Explore a family's footprint</h3>
      {seedCount !== null && (
        <p className="muted">
          <strong>{seedCount}</strong> unclaimed historical family records available — sourced from
          the U.S. Census Bureau's most common surnames (2010). Search any of them below, or claim
          one as Head of Family to make it real.
        </p>
      )}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
        {QUICK_SURNAMES.map((s) => (
          <button key={s} type="button" className="tab" onClick={() => quickPick(s)} disabled={busy}>
            {s}
          </button>
        ))}
      </div>
      <form onSubmit={search} style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}>
        <div className="field" style={{ flex: 1, marginBottom: 0 }}>
          <label>Family name</label>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Smith" />
        </div>
        <button className="btn btn-primary" type="submit" disabled={busy}>
          Search
        </button>
      </form>

      {results && !selected && (
        <div style={{ marginTop: 12 }}>
          {results.length === 0 && <p className="muted">No families matched.</p>}
          {results.map((f) => (
            <div className="search-result" key={f.id}>
              <div>
                <strong>{f.name}</strong>
                <div className="muted">
                  {f.baseCity}{f.baseState ? `, ${f.baseState}` : ''}, {f.baseCountry}
                  {f.isSeed && f.claimStatus === 'unclaimed' ? ' · unclaimed record' : ''}
                </div>
              </div>
              <button className="btn btn-ghost" onClick={() => setSelected(f)}>
                View footprint
              </button>
            </div>
          ))}
        </div>
      )}

      {selected && (
        <div style={{ marginTop: 12 }}>
          <button className="btn btn-ghost" onClick={() => setSelected(null)} style={{ marginBottom: 8 }}>
            ← Back to results
          </button>
          {hub ? (
            <Suspense fallback={GlobeFallback}>
              <FamilyFootprintGlobe points={[]} hub={hub} height={360} />
            </Suspense>
          ) : (
            <p className="muted">This family doesn't have location data yet.</p>
          )}
          {hub && <p className="globe-hint">🖱️ Drag to rotate · scroll to zoom · hover the marker for details</p>}
          <p className="muted" style={{ marginTop: 8 }}>
            <strong>{selected.name}</strong> · rooted at {selected.baseCity}, {selected.baseState},{' '}
            {selected.baseCountry}
            {selected.isSeed && selected.claimStatus === 'unclaimed' ? ' (unclaimed record)' : ''}.
            {selected.memberCount > 0 &&
              ` ${selected.memberCount} member${selected.memberCount === 1 ? '' : 's'} — individual member locations are private to the family.`}
          </p>
        </div>
      )}
    </div>
  );
}
