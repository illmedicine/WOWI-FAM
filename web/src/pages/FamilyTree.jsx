import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  Handle,
  Position,
  MarkerType,
  BaseEdge,
  getBezierPath,
  getNodesBounds,
  getViewportForBounds,
  useNodesState,
  useEdgesState,
  useReactFlow,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { toPng } from 'html-to-image';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { createTreeEntity, deleteTreeEntity, createEditorInvite, revokeTreeEditor } from '../lib/api';
import SignalStrengthCard from '../components/SignalStrengthCard';
import TreeBackdrop from '../components/TreeBackdrop';
import { computeLayout } from '../lib/treeLayout';

function initials(firstName, lastName) {
  return `${(firstName || '?').charAt(0)}${(lastName || '').charAt(0)}`.toUpperCase();
}

// A single person in the tree. Styling keys off role: the Matriarch is the trunk,
// deceased elders are the roots, everyone else is a branch/leaf. Claimed slots
// (a real signed-in relative) look "alive" and show their photo; unclaimed ones
// are dashed and carry a copy-invite action for the Matriarch.
//
// isAncestralRoot — canonical deceased ancestor anchoring a root FID (e.g. Ruth Haywood).
// isSharedNode    — this person exists in multiple family trees (blended family).
export function PersonNode({ data }) {
  const {
    firstName, lastName, ageEstimate, deceased,
    isMatriarchTrunk, isAncestralRoot, isSharedNode,
    claimedByUid, photoURL,
  } = data;
  const claimed = claimedByUid != null;

  const classes = ['tree-node'];
  if (isAncestralRoot) classes.push('tree-node-ancestral-root');
  else if (isMatriarchTrunk) classes.push('tree-node-trunk');
  else if (deceased) classes.push('tree-node-root');
  else classes.push('tree-node-branch');
  classes.push(claimed ? 'tree-node-claimed' : 'tree-node-unclaimed');

  const roleLabel = isAncestralRoot
    ? 'Lineage Root'
    : isMatriarchTrunk
      ? 'Matriarch'
      : deceased
        ? 'Elder'
        : claimed
          ? 'Member'
          : 'Invited';

  const avatarIcon = isAncestralRoot ? '👑' : isMatriarchTrunk ? '🌳' : deceased ? '🕊️' : null;

  return (
    <div className={classes.join(' ')}>
      {/* Handles are always rendered (never gated on editability) so React Flow
          measures their bounds and can anchor edges even in read-only trees;
          actual connect interactions are gated by the flow's nodesConnectable. */}
      <Handle type="target" position={Position.Top} />

      {isSharedNode && (
        <div className="tree-node-shared-badge" title="This person appears in multiple family trees">
          🔗
        </div>
      )}

      <div className="tree-node-avatar">
        {photoURL ? (
          <img src={photoURL} alt="" />
        ) : (
          <span>{avatarIcon ?? initials(firstName, lastName)}</span>
        )}
      </div>

      <div className="tree-node-role">{roleLabel}</div>
      <div className="tree-node-name">
        {firstName} {lastName}
      </div>
      <div className="tree-node-meta">
        {ageEstimate != null ? `~${ageEstimate} yrs` : 'age unknown'}
        {deceased ? ' · in memoriam' : ''}
      </div>

      {data.editable && (
        <div className="tree-node-actions">
          {!claimed && (
            <>
              <button
                type="button"
                className="tree-node-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  data.onCopyInvite(data.id);
                }}
                title="Copy this person's invite link"
              >
                🔗 Invite
              </button>
              <button
                type="button"
                className="tree-node-btn tree-node-btn-fb"
                onClick={(e) => {
                  e.stopPropagation();
                  data.onShareInvite(data.id, `${firstName} ${lastName}`);
                }}
                title="Share this invite to Facebook"
              >
                Share
              </button>
            </>
          )}
          <button
            type="button"
            className="tree-node-btn tree-node-btn-danger"
            onClick={(e) => {
              e.stopPropagation();
              data.onDelete(data.id, `${firstName} ${lastName}`);
            }}
            title="Remove from tree"
          >
            ✕
          </button>
        </div>
      )}

      <Handle type="source" position={Position.Bottom} />
    </div>
  );
}

// Organic connector: a bezier "branch" with a leaf-green → bark gradient.
export function BranchEdge({ id, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, markerEnd }) {
  const [path] = getBezierPath({
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
  });
  return (
    <BaseEdge
      id={id}
      path={path}
      markerEnd={markerEnd}
      style={{
        stroke: 'url(#branchGradient)',
        strokeWidth: 4,
        strokeLinecap: 'round',
        filter: 'drop-shadow(0 0 2px rgba(74,222,128,0.5))',
      }}
    />
  );
}

// Facebook's Share Dialog is the only supported path (apps can no longer post to
// a user's timeline programmatically). We open it pre-loaded with the invite URL;
// the person confirms the post themselves.
function openFacebookShare(url) {
  window.open(
    `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`,
    '_blank',
    'noopener,noreferrer,width=680,height=680'
  );
}

function TreeCanvas() {
  const { profile, user } = useAuth();
  const familyId = profile.familyId;
  const familyName = profile.familyName ?? 'our';
  const familyFid = profile.familyFid ?? null;

  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [banner, setBanner] = useState('');
  const [arranging, setArranging] = useState(false);
  const [family, setFamily] = useState(null);
  const [members, setMembers] = useState([]);

  const isOwner = profile.role === 'matriarch';
  // Edit rights = founding Matriarch, a Delegated Guardian, or a granted Steward.
  // delegateAdminUids are technical admins (e.g. DeMarkus for the Haywood Root FID)
  // who manage on behalf of the nominal living matriarch.
  const isMatriarch =
    isOwner ||
    (family?.editorUids ?? []).includes(user?.uid) ||
    (family?.delegateAdminUids ?? []).includes(user?.uid);

  const tokensRef = useRef(new Map());
  const memberMapRef = useRef(new Map());
  const { fitView, getNodes } = useReactFlow();

  useEffect(
    () => onSnapshot(doc(db, 'families', familyId), (snap) => setFamily(snap.data() ?? null)),
    [familyId]
  );

  const copyInvite = useCallback((nodeId) => {
    const token = tokensRef.current.get(nodeId);
    if (!token) {
      setBanner('This person has already claimed their spot — no invite needed.');
      return;
    }
    const link = `${window.location.origin}/claim?token=${token}`;
    navigator.clipboard?.writeText(link).then(
      () => setBanner(`Invite link copied — send it to your relative:  ${link}`),
      () => window.prompt('Copy this invite link:', link)
    );
  }, []);

  const removeNode = useCallback(
    async (nodeId, name) => {
      if (!window.confirm(`Remove ${name} from the tree? This can't be undone.`)) return;
      try {
        await deleteTreeEntity({ familyId, nodeId });
      } catch (err) {
        setBanner(err.message);
      }
    },
    [familyId]
  );

  // Share one unclaimed person's invite straight to Facebook (opens the Share
  // Dialog with their claim link; also copies a caption to paste).
  const shareEntityInvite = useCallback(
    (nodeId, name) => {
      const token = tokensRef.current.get(nodeId);
      if (!token) {
        setBanner('This person already claimed their spot — no invite to share.');
        return;
      }
      const link = `${window.location.origin}/claim?token=${token}`;
      const caption = `${name} — come claim your place on the ${familyName} family tree on WI-FAM. One tap with Google to join: ${link}`;
      navigator.clipboard?.writeText(caption).catch(() => {});
      openFacebookShare(link);
      setBanner('Opened Facebook with the invite link and copied a caption to paste.');
    },
    [familyName]
  );

  // Snapshot the whole tree (fit to all nodes) to a PNG data URL.
  const snapshotToPng = useCallback(async () => {
    const bounds = getNodesBounds(getNodes());
    const width = 1200;
    const height = 800;
    const vp = getViewportForBounds(bounds, width, height, 0.4, 2, 0.12);
    const viewportEl = document.querySelector('.tree-canvas .react-flow__viewport');
    return toPng(viewportEl, {
      backgroundColor: '#0b1710',
      width,
      height,
      cacheBust: true,
      style: {
        width: `${width}px`,
        height: `${height}px`,
        transform: `translate(${vp.x}px, ${vp.y}px) scale(${vp.zoom})`,
      },
    });
  }, [getNodes]);

  const saveSnapshot = useCallback(async () => {
    try {
      const dataUrl = await snapshotToPng();
      const a = document.createElement('a');
      a.download = `${(familyName || 'family').replace(/\s+/g, '-')}-tree.png`;
      a.href = dataUrl;
      a.click();
      setBanner('Saved a snapshot of your family tree — post it anywhere!');
    } catch {
      setBanner(
        'Could not capture the image (a member photo may be blocking it). Try again, or use Share to Facebook to send your invite link.'
      );
    }
  }, [snapshotToPng, familyName]);

  // The "make it go viral" button: save the tree image + copy a boast caption +
  // open Facebook's share dialog on the family join link. The person attaches the
  // saved image (one tap) and posts.
  const shareTreeToFacebook = useCallback(async () => {
    const link = familyFid ? `${window.location.origin}/join?fid=${familyFid}` : window.location.origin;
    const caption = `Look how our family is growing on WI-FAM 🌳 — ${nodes.length} on the tree and counting. Come find your branch (one-tap Google sign-in): ${link}`;
    try {
      await navigator.clipboard.writeText(caption);
    } catch {
      /* clipboard may be blocked; caption still shown in the banner below */
    }
    await saveSnapshot();
    openFacebookShare(link);
    setBanner(
      'Your tree image was saved and your invite caption copied. In the Facebook window: attach the saved image and post — your link is already in the caption.'
    );
  }, [familyFid, nodes.length, saveSnapshot]);

  // Real member photos for claimed slots.
  useEffect(() => {
    const qy = query(collection(db, 'users'), where('familyId', '==', familyId));
    return onSnapshot(qy, (snap) => {
      const m = new Map();
      snap.docs.forEach((d) => m.set(d.id, d.data().photoURL ?? null));
      memberMapRef.current = m;
      setMembers(snap.docs.map((d) => ({ uid: d.id, displayName: d.data().displayName ?? 'Member' })));
      // Refresh any already-rendered nodes' photos.
      setNodes((prev) =>
        prev.map((n) =>
          n.data.claimedByUid
            ? { ...n, data: { ...n.data, photoURL: m.get(n.data.claimedByUid) ?? null } }
            : n
        )
      );
    });
  }, [familyId, setNodes]);

  // Live subscription: Firestore is the source of truth for the tree.
  useEffect(() => {
    const unsubNodes = onSnapshot(collection(db, 'families', familyId, 'tree'), (snap) => {
      const tokens = new Map();
      const rf = snap.docs.map((d) => {
        const data = d.data();
        if (data.claimToken) tokens.set(d.id, data.claimToken);
        return {
          id: d.id,
          type: 'person',
          position: { x: data.x ?? 0, y: data.y ?? 0 },
          data: {
            id: d.id,
            firstName: data.firstName ?? '',
            lastName: data.lastName ?? '',
            ageEstimate: data.ageEstimate ?? null,
            deceased: !!data.deceased,
            isMatriarchTrunk: !!data.isMatriarchTrunk,
            isAncestralRoot: !!data.isAncestralRoot,
            isSharedNode: !!data.isSharedNode,
            claimedByUid: data.claimedByUid ?? null,
            photoURL: data.claimedByUid ? memberMapRef.current.get(data.claimedByUid) ?? null : null,
            editable: isMatriarch,
            onCopyInvite: copyInvite,
            onShareInvite: shareEntityInvite,
            onDelete: removeNode,
          },
          draggable: isMatriarch,
          connectable: isMatriarch,
        };
      });
      tokensRef.current = tokens;
      setNodes(rf);
      setLoading(false);
    });

    const unsubEdges = onSnapshot(collection(db, 'families', familyId, 'treeEdges'), (snap) => {
      setEdges(
        snap.docs.map((d) => ({
          id: d.id,
          source: d.data().source,
          target: d.data().target,
          type: 'branch',
          markerEnd: { type: MarkerType.ArrowClosed, color: '#2f9e63' },
        }))
      );
    });

    return () => {
      unsubNodes();
      unsubEdges();
    };
  }, [familyId, isMatriarch, copyInvite, shareEntityInvite, removeNode, setNodes, setEdges]);

  const onNodeDragStop = useCallback(
    async (_e, node) => {
      if (!isMatriarch) return;
      try {
        await updateDoc(doc(db, 'families', familyId, 'tree', node.id), {
          x: Math.round(node.position.x),
          y: Math.round(node.position.y),
        });
      } catch (err) {
        setBanner(err.message);
      }
    },
    [familyId, isMatriarch]
  );

  const onConnect = useCallback(
    async (conn) => {
      if (!isMatriarch || !conn.source || !conn.target || conn.source === conn.target) return;
      if (edges.some((e) => e.source === conn.source && e.target === conn.target)) return;
      try {
        await addDoc(collection(db, 'families', familyId, 'treeEdges'), {
          source: conn.source,
          target: conn.target,
        });
      } catch (err) {
        setBanner(err.message);
      }
    },
    [familyId, isMatriarch, edges]
  );

  const onEdgesDelete = useCallback(
    async (deleted) => {
      if (!isMatriarch) return;
      await Promise.all(
        deleted.map((e) => deleteDoc(doc(db, 'families', familyId, 'treeEdges', e.id)).catch(() => {}))
      );
    },
    [familyId, isMatriarch]
  );

  const autoArrange = useCallback(async () => {
    if (!isMatriarch || nodes.length === 0) return;
    setArranging(true);
    try {
      const pos = computeLayout(nodes, edges);
      const batch = writeBatch(db);
      for (const n of nodes) {
        const p = pos.get(n.id);
        if (!p) continue;
        batch.update(doc(db, 'families', familyId, 'tree', n.id), { x: p.x, y: p.y });
      }
      await batch.commit();
      setBanner('Tree arranged into generations. Nudge anyone by dragging.');
      setTimeout(() => fitView({ duration: 700, padding: 0.2 }), 350);
    } catch (err) {
      setBanner(err.message);
    } finally {
      setArranging(false);
    }
  }, [isMatriarch, nodes, edges, familyId, fitView]);

  const nodeTypes = useMemo(() => ({ person: PersonNode }), []);
  const edgeTypes = useMemo(() => ({ branch: BranchEdge }), []);

  if (loading) {
    return (
      <div className="page-loading" style={{ height: 300 }}>
        <div className="dna-spinner">{Array.from({ length: 12 }, (_, i) => <span key={i} />)}</div>
        <span>Loading your family tree…</span>
      </div>
    );
  }

  return (
    <div className="tree-page">
      {/* Gradient used by the branch connectors */}
      <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
        <defs>
          <linearGradient id="branchGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#4ade80" />
            <stop offset="100%" stopColor="#8a5a2b" />
          </linearGradient>
        </defs>
      </svg>

      <div className="tree-toolbar">
        <div>
          <h1 style={{ margin: 0 }}>Family Tree</h1>
          <p className="muted" style={{ margin: '4px 0 0' }}>
            {isMatriarch
              ? "Drag people to arrange them, or hit Auto-arrange. Drag from a parent's bottom dot to a child's top dot to connect them."
              : "Your family's tree, arranged by your Matriarch. Scroll to zoom, drag the canvas to pan."}
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <button className="btn btn-ghost" onClick={saveSnapshot} disabled={nodes.length === 0}>
            📸 Save image
          </button>
          <button className="btn btn-fb" onClick={shareTreeToFacebook} disabled={nodes.length === 0}>
            Share to Facebook
          </button>
          {isMatriarch && (
            <>
              <button
                className="btn btn-ghost"
                onClick={autoArrange}
                disabled={arranging || nodes.length === 0}
              >
                {arranging ? 'Arranging…' : '✨ Auto-arrange'}
              </button>
              <button className="btn btn-primary" onClick={() => setShowAdd(true)}>
                + Add person
              </button>
            </>
          )}
        </div>
      </div>

      {banner && (
        <div className="tree-banner" onClick={() => setBanner('')} title="Click to dismiss">
          {banner}
        </div>
      )}

      {showAdd && (
        <AddPersonForm
          familyId={familyId}
          family={family}
          onClose={() => setShowAdd(false)}
          onError={(m) => setBanner(m)}
        />
      )}

      <StewardsPanel
        familyId={familyId}
        family={family}
        members={members}
        isOwner={isOwner}
        canEdit={isMatriarch}
        onBanner={setBanner}
      />

      {nodes.length > 0 && (
        <SignalStrengthCard
          people={nodes.map((n) => ({
            id: n.id,
            deceased: n.data.deceased,
            claimedByUid: n.data.claimedByUid,
            isMatriarchTrunk: n.data.isMatriarchTrunk,
          }))}
          links={edges}
        />
      )}

      {nodes.length === 0 ? (
        <div className="card" style={{ textAlign: 'center' }}>
          <p className="muted">
            {isMatriarch
              ? 'Your tree is empty. Click "Add person" to plant the first family member — start with yourself as the trunk, then add elders as roots and relatives as branches.'
              : "Your Matriarch hasn't started the family tree yet."}
          </p>
        </div>
      ) : (
        <div className="tree-canvas">
          <TreeBackdrop />
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onNodeDragStop={onNodeDragStop}
            onConnect={onConnect}
            onEdgesDelete={onEdgesDelete}
            nodeTypes={nodeTypes}
            edgeTypes={edgeTypes}
            nodesDraggable={isMatriarch}
            nodesConnectable={isMatriarch}
            elementsSelectable={isMatriarch}
            fitView
            minZoom={0.2}
            proOptions={{ hideAttribution: true }}
          >
            <Background variant={BackgroundVariant.Dots} gap={22} size={1.5} />
            <MiniMap pannable zoomable />
            <Controls showInteractive={false} />
          </ReactFlow>
        </div>
      )}
    </div>
  );
}

// Delegated tree-editing: the Matriarch (or an existing Steward) invites trusted
// relatives to co-build the tree, and can see who currently holds those rights.
function StewardsPanel({ familyId, family, members, isOwner, canEdit, onBanner }) {
  const [link, setLink] = useState('');
  const [busy, setBusy] = useState(false);
  const editorUids = family?.editorUids ?? [];
  const nameFor = (uid) => members.find((m) => m.uid === uid)?.displayName ?? 'Member';

  async function generate() {
    setBusy(true);
    try {
      const res = await createEditorInvite({ familyId });
      const l = `${window.location.origin}/build?token=${res.data.token}`;
      setLink(l);
      try {
        await navigator.clipboard.writeText(l);
      } catch {
        /* clipboard blocked — the link is shown in the field below */
      }
      onBanner('Co-builder invite link created & copied — send it to your relative.');
    } catch (err) {
      onBanner(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function revoke(uid) {
    if (!window.confirm(`Remove ${nameFor(uid)}'s building rights?`)) return;
    try {
      await revokeTreeEditor({ familyId, targetUid: uid });
      onBanner('Steward rights revoked.');
    } catch (err) {
      onBanner(err.message);
    }
  }

  if (!canEdit) return null;

  return (
    <div className="card">
      <h3 style={{ marginTop: 0 }}>🛠️ Co-builders (Stewards)</h3>
      <p className="muted">
        Grant a trusted relative building rights so they can add and arrange the tree — and invite
        more co-builders themselves. You stay the founding Matriarch; only you can revoke.
      </p>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <button className="btn btn-primary" onClick={generate} disabled={busy}>
          {busy ? 'Creating…' : '+ Invite a co-builder'}
        </button>
        {link && (
          <input readOnly value={link} onFocus={(e) => e.target.select()} style={{ flex: 1, minWidth: 240 }} />
        )}
      </div>
      {editorUids.length > 0 && (
        <ul className="leaderboard-list" style={{ marginTop: 12 }}>
          {editorUids.map((uid) => (
            <li key={uid}>
              <span>🛠️ {nameFor(uid)} — Steward</span>
              {isOwner && (
                <button className="btn btn-ghost" onClick={() => revoke(uid)}>
                  Revoke
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function AddPersonForm({ familyId, family, onClose, onError }) {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [ageEstimate, setAgeEstimate] = useState('');
  const [deceased, setDeceased] = useState(false);
  const [isMatriarchTrunk, setIsMatriarchTrunk] = useState(false);
  const [isAncestralRoot, setIsAncestralRoot] = useState(false);
  const [saving, setSaving] = useState(false);

  const isRootFid = family?.fidType === 'root';

  async function submit(e) {
    e.preventDefault();
    if (!firstName.trim()) return;
    setSaving(true);
    try {
      await createTreeEntity({
        familyId,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        ageEstimate: ageEstimate === '' ? null : Number(ageEstimate),
        deceased,
        isMatriarchTrunk,
        isAncestralRoot,
        x: 120 + Math.round(Math.random() * 320),
        y: 120 + Math.round(Math.random() * 240),
      });
      onClose();
    } catch (err) {
      onError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="card tree-add-form">
      <h3 style={{ marginTop: 0 }}>Add a family member</h3>
      <form onSubmit={submit}>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <div className="field" style={{ flex: 1, minWidth: 160 }}>
            <label>First name *</label>
            <input value={firstName} onChange={(e) => setFirstName(e.target.value)} required />
          </div>
          <div className="field" style={{ flex: 1, minWidth: 160 }}>
            <label>Last name</label>
            <input value={lastName} onChange={(e) => setLastName(e.target.value)} />
          </div>
          <div className="field" style={{ width: 140 }}>
            <label>Age estimate</label>
            <input
              type="number"
              min="0"
              max="130"
              value={ageEstimate}
              onChange={(e) => setAgeEstimate(e.target.value)}
              placeholder="e.g. 72"
            />
          </div>
        </div>
        <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap', margin: '4px 0 12px' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
            <input
              type="checkbox"
              style={{ width: 'auto' }}
              checked={deceased}
              onChange={(e) => setDeceased(e.target.checked)}
            />
            Deceased elder (a root)
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
            <input
              type="checkbox"
              style={{ width: 'auto' }}
              checked={isMatriarchTrunk}
              onChange={(e) => setIsMatriarchTrunk(e.target.checked)}
            />
            This is the trunk (Matriarch)
          </label>
          {isRootFid && (
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
              <input
                type="checkbox"
                style={{ width: 'auto' }}
                checked={isAncestralRoot}
                onChange={(e) => setIsAncestralRoot(e.target.checked)}
              />
              👑 Canonical ancestor (lineage root)
            </label>
          )}
        </div>
        {isAncestralRoot && (
          <p className="muted" style={{ margin: '0 0 10px', fontSize: 13 }}>
            Marking this person as the canonical ancestor anchors your entire lineage to them on the
            globe. Only one node per tree should carry this flag.
          </p>
        )}
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn-primary" type="submit" disabled={saving}>
            {saving ? 'Adding…' : 'Add to tree'}
          </button>
          <button className="btn btn-ghost" type="button" onClick={onClose}>
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}

export default function FamilyTree() {
  return (
    <ReactFlowProvider>
      <TreeCanvas />
    </ReactFlowProvider>
  );
}
