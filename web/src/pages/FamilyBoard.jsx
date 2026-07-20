import { lazy, Suspense, useEffect, useState } from 'react';
import {
  addDoc,
  arrayRemove,
  arrayUnion,
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { updateMyLocation } from '../lib/api';
import LocationFields from '../components/LocationFields';
import { OCCUPATION_CATEGORIES, occupationIcon, occupationLabel } from '../data/occupationCategories';
import {
  CREDENTIAL_CATEGORIES,
  credentialIcon,
  credentialLabel,
  credentialMeta,
} from '../data/credentialCategories';
import FamilyInsightsCard from '../components/FamilyInsightsCard';
import FamilyInviteCard from '../components/FamilyInviteCard';

// Lazy-loaded so the three.js bundle only downloads for users who actually view
// a footprint globe, not for every FamilyBoard visit (chat/posts don't need it).
const FamilyFootprintGlobe = lazy(() => import('../components/FamilyFootprintGlobe'));

const POST_TYPES = [
  { value: 'post', label: 'Update' },
  { value: 'event', label: 'Event / Reunion' },
  { value: 'birth', label: 'New birth' },
  { value: 'wedding', label: 'Wedding' },
];

export default function FamilyBoard() {
  const { profile, user } = useAuth();
  const familyId = profile.familyId;
  const [posts, setPosts] = useState([]);
  const [family, setFamily] = useState(null);
  const [members, setMembers] = useState([]);
  const [text, setText] = useState('');
  const [type, setType] = useState('post');
  const [eventDate, setEventDate] = useState('');
  const [posting, setPosting] = useState(false);

  useEffect(() => {
    const q = query(collection(db, 'families', familyId, 'posts'), orderBy('createdAt', 'desc'));
    return onSnapshot(q, (snap) => setPosts(snap.docs.map((d) => ({ id: d.id, ...d.data() }))));
  }, [familyId]);

  useEffect(() => {
    return onSnapshot(doc(db, 'families', familyId), (snap) => setFamily(snap.data()));
  }, [familyId]);

  useEffect(() => {
    const q = query(collection(db, 'users'), where('familyId', '==', familyId));
    return onSnapshot(q, (snap) => setMembers(snap.docs.map((d) => ({ uid: d.id, ...d.data() }))));
  }, [familyId]);

  async function submitPost(e) {
    e.preventDefault();
    if (!text.trim()) return;
    setPosting(true);
    try {
      await addDoc(collection(db, 'families', familyId, 'posts'), {
        authorUid: user.uid,
        authorName: profile.displayName,
        authorPhotoURL: profile.photoURL ?? null,
        text: text.trim(),
        type,
        eventDate: type === 'event' && eventDate ? eventDate : null,
        likeUids: [],
        commentCount: 0,
        createdAt: serverTimestamp(),
      });
      setText('');
      setEventDate('');
      setType('post');
    } finally {
      setPosting(false);
    }
  }

  return (
    <div>
      <FamilyInviteCard family={family} />
      <FamilyRosterCard family={family} members={members} />
      <FamilyFootprintCard familyId={familyId} profile={profile} family={family} members={members} />
      <FamilyMakeupCard familyId={familyId} profile={profile} user={user} members={members} />
      <FamilyCredentialsCard profile={profile} user={user} members={members} />
      <FamilyInsightsCard members={members} />

      <div className="card">
        <form onSubmit={submitPost}>
          <div className="field">
            <label>Share with the family</label>
            <textarea
              rows={3}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="What's new?"
            />
          </div>
          <div style={{ display: 'flex', gap: 12, alignItems: 'flex-end' }}>
            <div className="field" style={{ flex: 1, marginBottom: 0 }}>
              <label>Type</label>
              <select value={type} onChange={(e) => setType(e.target.value)}>
                {POST_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
            {type === 'event' && (
              <div className="field" style={{ flex: 1, marginBottom: 0 }}>
                <label>Event date</label>
                <input type="date" value={eventDate} onChange={(e) => setEventDate(e.target.value)} />
              </div>
            )}
            <button className="btn btn-primary" type="submit" disabled={posting}>
              Post
            </button>
          </div>
        </form>
      </div>

      {posts.map((post) => (
        <PostCard key={post.id} post={post} familyId={familyId} />
      ))}
    </div>
  );
}

// Plain roster of everyone in the family, by name — so a member who just joined
// shows up immediately even before they've set an occupation, location, or
// credential (which are the only ways members surfaced before this existed).
function FamilyRosterCard({ family, members }) {
  const sorted = [...members].sort((a, b) => {
    const aHead = a.role === 'head' || a.role === 'matriarch';
    const bHead = b.role === 'head' || b.role === 'matriarch';
    if (aHead !== bHead) return aHead ? -1 : 1;
    return (a.displayName ?? '').localeCompare(b.displayName ?? '');
  });

  return (
    <div className="card">
      <h3 style={{ marginTop: 0 }}>
        Family Members{members.length ? ` (${members.length})` : ''}
      </h3>
      {members.length === 0 ? (
        <p className="muted">Loading members…</p>
      ) : (
        <ul className="leaderboard-list">
          {sorted.map((m) => (
            <li key={m.uid ?? m.displayName}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                {m.photoURL ? (
                  <img className="avatar-sm" src={m.photoURL} alt="" />
                ) : (
                  <span
                    className="avatar-sm"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      background: 'var(--soil, #3a5)',
                      color: '#fff',
                      fontWeight: 700,
                      fontSize: 13,
                    }}
                  >
                    {(m.displayName ?? '?').charAt(0).toUpperCase()}
                  </span>
                )}
                <span>
                  {m.displayName ?? 'Member'}
                  {m.occupation ? ` · ${occupationLabel(m.occupation)}` : ''}
                </span>
              </span>
              {(m.role === 'head' || m.role === 'matriarch') && <span className="post-badge">Head of Family</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function FamilyFootprintCard({ familyId, profile, family, members }) {
  const [editingLocation, setEditingLocation] = useState(false);
  const [country, setCountry] = useState('');
  const [state, setState] = useState('');
  const [city, setCity] = useState('');
  const [saving, setSaving] = useState(false);

  async function saveLocation(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await updateMyLocation({ city, state, country });
      setEditingLocation(false);
    } finally {
      setSaving(false);
    }
  }

  if (!family) return null;

  const hub = family.lat != null ? { lat: family.lat, lng: family.lng, label: family.name } : null;
  const points = members
    .filter((m) => m.location?.lat != null)
    .map((m) => ({ lat: m.location.lat, lng: m.location.lng, label: m.displayName, weight: 3 }));

  return (
    <div className="card">
      <h3 style={{ marginTop: 0 }}>Family Footprint</h3>
      {hub ? (
        <>
          <Suspense fallback={<div className="page-loading" style={{ padding: 40 }}><div className="dna-spinner">{Array.from({ length: 12 }, (_, i) => <span key={i} />)}</div></div>}>
            <FamilyFootprintGlobe points={points} hub={hub} height={340} />
          </Suspense>
          <p className="globe-hint">🖱️ Drag to rotate · scroll to zoom · hover a marker for details</p>
          <p className="muted" style={{ marginTop: 8 }}>
            {points.length === 0
              ? 'No members have set their location yet — be the first.'
              : `${points.length} member${points.length === 1 ? '' : 's'} with a location set, rooted back to ${family.baseCity}.`}
          </p>
        </>
      ) : (
        <p className="muted">This family doesn't have a base location yet.</p>
      )}

      {!profile.location && !editingLocation && (
        <button className="btn btn-primary" onClick={() => setEditingLocation(true)}>
          Set your location
        </button>
      )}
      {profile.location && !editingLocation && (
        <p className="muted">
          Your location: {profile.location.city}, {profile.location.state}, {profile.location.country}{' '}
          <button className="btn btn-ghost" onClick={() => setEditingLocation(true)}>
            Update
          </button>
        </p>
      )}
      {editingLocation && (
        <form onSubmit={saveLocation}>
          <LocationFields
            country={country}
            state={state}
            city={city}
            onCountryChange={setCountry}
            onStateChange={setState}
            onCityChange={setCity}
            required
          />
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-primary" type="submit" disabled={saving}>
              Save
            </button>
            <button className="btn btn-ghost" type="button" onClick={() => setEditingLocation(false)}>
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

function FamilyMakeupCard({ profile, user, members }) {
  const [editingOccupation, setEditingOccupation] = useState(false);
  const [occupation, setOccupation] = useState(profile.occupation ?? '');
  const [saving, setSaving] = useState(false);

  async function saveOccupation(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await updateDoc(doc(db, 'users', user.uid), { occupation });
      setEditingOccupation(false);
    } finally {
      setSaving(false);
    }
  }

  const counts = new Map();
  for (const m of members) {
    if (!m.occupation) continue;
    counts.set(m.occupation, (counts.get(m.occupation) ?? 0) + 1);
  }
  const total = members.length;
  const breakdown = [...counts.entries()].sort((a, b) => b[1] - a[1]);

  return (
    <div className="card">
      <h3 style={{ marginTop: 0 }}>Family Makeup</h3>
      <p className="muted">
        A fun, private-to-your-family snapshot built from what members share about themselves —
        never shown outside this family unless your Head of Family opts in to the public leaderboard.
      </p>

      {breakdown.length === 0 ? (
        <p className="muted">No one has shared their occupation yet — be the first.</p>
      ) : (
        <ul className="leaderboard-list" style={{ marginBottom: 12 }}>
          {breakdown.map(([value, count]) => (
            <li key={value}>
              <span>
                {occupationIcon(value)} {occupationLabel(value)}
              </span>
              <span>
                {count} member{count === 1 ? '' : 's'} ({Math.round((count / total) * 100)}%)
              </span>
            </li>
          ))}
        </ul>
      )}

      {!editingOccupation && (
        <button className="btn btn-primary" onClick={() => setEditingOccupation(true)}>
          {profile.occupation ? 'Update your occupation' : 'Share your occupation'}
        </button>
      )}
      {editingOccupation && (
        <form onSubmit={saveOccupation}>
          <div className="field">
            <label>Your occupation</label>
            <select value={occupation} onChange={(e) => setOccupation(e.target.value)} required>
              <option value="">Select…</option>
              {OCCUPATION_CATEGORIES.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.icon} {o.label}
                </option>
              ))}
            </select>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-primary" type="submit" disabled={saving}>
              Save
            </button>
            <button className="btn btn-ghost" type="button" onClick={() => setEditingOccupation(false)}>
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

function FamilyCredentialsCard({ profile, user, members }) {
  const [adding, setAdding] = useState(false);
  const [credType, setCredType] = useState('');
  const [credState, setCredState] = useState('');
  const [saving, setSaving] = useState(false);

  const myCredentials = profile.credentials ?? [];

  async function addCredential(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const next = [...myCredentials, { type: credType, state: credState.trim() }];
      await updateDoc(doc(db, 'users', user.uid), { credentials: next });
      setCredType('');
      setCredState('');
      setAdding(false);
    } finally {
      setSaving(false);
    }
  }

  async function removeCredential(index) {
    const next = myCredentials.filter((_, i) => i !== index);
    await updateDoc(doc(db, 'users', user.uid), { credentials: next });
  }

  // Aggregate: how many members hold each credential type (a member counts once
  // per type even if they list it for multiple states).
  const holders = new Map();
  for (const m of members) {
    const types = new Set((m.credentials ?? []).map((c) => c.type));
    for (const t of types) holders.set(t, (holders.get(t) ?? 0) + 1);
  }
  const breakdown = [...holders.entries()].sort((a, b) => b[1] - a[1]);
  const total = members.length;

  const groups = [...new Set(CREDENTIAL_CATEGORIES.map((c) => c.group))];

  return (
    <div className="card">
      <h3 style={{ marginTop: 0 }}>Licenses, Degrees &amp; Credentials</h3>
      <p className="muted">
        Claimed by each member about themselves — and because professional licensing records are
        public by design, every license claim links to the official public registry where anyone
        can verify it. Private to your family unless your Head of Family opts in to the public
        leaderboard.
      </p>

      {breakdown.length === 0 ? (
        <p className="muted">No one has claimed a credential yet — be the first.</p>
      ) : (
        <ul className="leaderboard-list" style={{ marginBottom: 12 }}>
          {breakdown.map(([value, count]) => {
            const meta = credentialMeta(value);
            return (
              <li key={value}>
                <span>
                  {credentialIcon(value)} {credentialLabel(value)}
                  {meta?.verifyUrl && (
                    <>
                      {' '}
                      <a
                        href={meta.verifyUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ color: 'var(--water)', fontSize: 12 }}
                      >
                        verify ↗
                      </a>
                    </>
                  )}
                </span>
                <span>
                  {count} member{count === 1 ? '' : 's'} ({Math.round((count / total) * 100)}%)
                </span>
              </li>
            );
          })}
        </ul>
      )}

      {myCredentials.length > 0 && (
        <div style={{ marginBottom: 12 }}>
          <p className="muted" style={{ marginBottom: 6 }}>Your credentials:</p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {myCredentials.map((c, i) => (
              <span key={`${c.type}-${i}`} className="post-badge" style={{ textTransform: 'none', fontSize: 13 }}>
                {credentialIcon(c.type)} {credentialLabel(c.type)}
                {c.state ? ` · ${c.state}` : ''}{' '}
                <button
                  type="button"
                  onClick={() => removeCredential(i)}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'inherit', padding: 0 }}
                  aria-label="Remove credential"
                >
                  ✕
                </button>
              </span>
            ))}
          </div>
        </div>
      )}

      {!adding && (
        <button className="btn btn-primary" onClick={() => setAdding(true)}>
          Claim a credential
        </button>
      )}
      {adding && (
        <form onSubmit={addCredential}>
          <div className="field">
            <label>Credential</label>
            <select value={credType} onChange={(e) => setCredType(e.target.value)} required>
              <option value="">Select…</option>
              {groups.map((g) => (
                <optgroup key={g} label={g}>
                  {CREDENTIAL_CATEGORIES.filter((c) => c.group === g).map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.icon} {c.label}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Issuing state / jurisdiction (optional)</label>
            <input
              value={credState}
              onChange={(e) => setCredState(e.target.value)}
              placeholder="e.g. New York"
            />
          </div>
          {credType && credentialMeta(credType)?.verifyName && (
            <p className="muted" style={{ marginBottom: 8 }}>
              Anyone can verify this via {credentialMeta(credType).verifyName}
              {credentialMeta(credType).verifyUrl ? '' : '.'}
            </p>
          )}
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-primary" type="submit" disabled={saving}>
              Claim
            </button>
            <button className="btn btn-ghost" type="button" onClick={() => setAdding(false)}>
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

function PostCard({ post, familyId }) {
  const { user } = useAuth();
  const [comments, setComments] = useState([]);
  const [showComments, setShowComments] = useState(false);
  const [commentText, setCommentText] = useState('');
  const liked = post.likeUids?.includes(user.uid);

  useEffect(() => {
    if (!showComments) return undefined;
    const q = query(
      collection(db, 'families', familyId, 'posts', post.id, 'comments'),
      orderBy('createdAt', 'asc')
    );
    return onSnapshot(q, (snap) => setComments(snap.docs.map((d) => ({ id: d.id, ...d.data() }))));
  }, [showComments, familyId, post.id]);

  async function toggleLike() {
    const ref = doc(db, 'families', familyId, 'posts', post.id);
    await updateDoc(ref, { likeUids: liked ? arrayRemove(user.uid) : arrayUnion(user.uid) });
  }

  async function submitComment(e) {
    e.preventDefault();
    if (!commentText.trim()) return;
    await addDoc(collection(db, 'families', familyId, 'posts', post.id, 'comments'), {
      authorUid: user.uid,
      authorName: user.displayName,
      text: commentText.trim(),
      createdAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'families', familyId, 'posts', post.id), {
      commentCount: (post.commentCount ?? 0) + 1,
    });
    setCommentText('');
  }

  return (
    <div className="card post">
      <div className="post-header">
        {post.authorPhotoURL && <img className="avatar-sm" src={post.authorPhotoURL} alt="" />}
        <strong>{post.authorName}</strong>
        {post.type !== 'post' && <span className="post-badge">{post.type}</span>}
      </div>
      <p>{post.text}</p>
      {post.eventDate && <p className="muted">📅 {post.eventDate}</p>}
      <div className="post-actions">
        <button className={liked ? 'liked' : ''} onClick={toggleLike}>
          👍 Like ({post.likeUids?.length ?? 0})
        </button>
        <button onClick={() => setShowComments((s) => !s)}>
          💬 Comments ({post.commentCount ?? 0})
        </button>
      </div>
      {showComments && (
        <div style={{ marginTop: 8 }}>
          {comments.map((c) => (
            <div className="comment" key={c.id}>
              <strong>{c.authorName}: </strong>
              {c.text}
            </div>
          ))}
          <form onSubmit={submitComment} style={{ marginTop: 8, display: 'flex', gap: 8 }}>
            <input
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder="Write a comment…"
            />
            <button className="btn btn-primary" type="submit">
              Send
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
