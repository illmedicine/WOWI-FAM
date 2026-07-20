import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { FieldValue } from 'firebase-admin/firestore';
import { db, auth } from '../admin';
import { addFamilyMembership, ensureUserDoc, requireAuth } from '../util';
import { NEO4J_SECRETS, linkMemberToFamily, linkSharesIdentity, upsertPersonNode } from '../graph/neo4j';

async function resolveToken(token: string) {
  const tokenSnap = await db.doc(`treeClaimTokens/${token}`).get();
  if (!tokenSnap.exists) return null;
  const { familyId, nodeId } = tokenSnap.data() as { familyId: string; nodeId: string };
  const [familySnap, nodeSnap] = await Promise.all([
    db.doc(`families/${familyId}`).get(),
    db.doc(`families/${familyId}/tree/${nodeId}`).get(),
  ]);
  if (!familySnap.exists || !nodeSnap.exists) return null;
  return { familyId, nodeId, family: familySnap.data()!, node: nodeSnap.data()! };
}

// Unauthenticated: lets the /claim landing page show "You've been invited to join
// the Wilson family as John Wilson" before the visitor signs in. Returns only
// display names, never anything sensitive.
export const getTreeClaimPreview = onCall(async (request) => {
  const token = String(request.data?.token ?? '').trim();
  if (!token) throw new HttpsError('invalid-argument', 'token is required.');

  const resolved = await resolveToken(token);
  if (!resolved) throw new HttpsError('not-found', 'This invite link is invalid or has expired.');

  return {
    familyName: resolved.family.name ?? 'this family',
    firstName: resolved.node.firstName ?? '',
    lastName: resolved.node.lastName ?? '',
    alreadyClaimed: resolved.node.claimedByUid != null,
  };
});

// The relative signs in with Google, then claims the entity the Matriarch created
// for them. Being sent the link by name IS the authorization, so this grants
// family membership directly — no separate Matriarch approval step. The token is
// single-use: it's consumed on success.
//
// Multi-family support: a person may claim nodes in more than one family tree
// (e.g. children of a blended family appearing in both parents' lineages). When
// the claimer already has a primary family, they are added as a secondary member
// of the new family rather than switching primaries. Their custom claims gain the
// new familyId in the familyIds[] array so Firestore rules allow them to read
// both trees.
export const claimTreeEntity = onCall({ secrets: NEO4J_SECRETS }, async (request) => {
  const uid = requireAuth(request);
  const token = String(request.data?.token ?? '').trim();
  if (!token) throw new HttpsError('invalid-argument', 'token is required.');

  const resolved = await resolveToken(token);
  if (!resolved) throw new HttpsError('not-found', 'This invite link is invalid or has expired.');

  const { familyId, nodeId, family, node } = resolved;

  if (node.claimedByUid) {
    throw new HttpsError('failed-precondition', 'This tree entity has already been claimed.');
  }

  const userData = await ensureUserDoc(uid, request);
  const hasPrimaryFamily = Boolean(userData?.familyId);
  const alreadyMember = userData?.familyId === familyId;
  // Shared node: the claimer already belongs to a DIFFERENT family — multi-membership.
  const isSecondaryMembership = hasPrimaryFamily && !alreadyMember;

  const nodeRef = db.doc(`families/${familyId}/tree/${nodeId}`);

  // Mark the tree node as claimed and record whether this is a shared (cross-family)
  // slot so the tree renderer can show the correct badge.
  await nodeRef.update({
    claimedByUid: uid,
    claimToken: FieldValue.delete(),
    claimedAt: FieldValue.serverTimestamp(),
    ...(isSecondaryMembership ? { isSharedNode: true } : {}),
  });
  await db.doc(`treeClaimTokens/${token}`).delete().catch(() => undefined);

  const displayName = userData?.displayName ?? node.firstName ?? 'New member';

  if (alreadyMember) {
    // Already the primary member of this family — nothing to change.
    return { familyId, alreadyMember: true, isSecondaryMembership: false };
  }

  await upsertPersonNode(uid, displayName);
  await linkMemberToFamily(uid, familyId, 'member');
  await db.doc(`families/${familyId}`).update({ memberCount: FieldValue.increment(1) });
  await db.doc(`families_public/${familyId}`).update({ memberCount: FieldValue.increment(1) });

  if (isSecondaryMembership) {
    // Add this family as a secondary membership without touching the primary.
    await addFamilyMembership(uid, {
      familyId,
      familyName: family.name ?? null,
      familyFid: family.fid ?? null,
      role: 'member',
      joinedAt: FieldValue.serverTimestamp(),
    });

    // In Neo4j, surface the shared-identity relationship between the person's
    // slot in this tree and their existing primary-family person node. Both
    // share the same uid, so the graph already unifies them — the relationship
    // is a query hint for the mesh visualisation layer.
    await linkSharesIdentity(uid, uid);
  } else {
    // First-ever family membership: set as primary.
    await auth.setCustomUserClaims(uid, { familyId, role: 'member', familyIds: [familyId] });
    await db.doc(`users/${uid}`).update({
      familyId,
      familyName: family.name ?? null,
      familyFid: family.fid ?? null,
      role: 'member',
      pendingRequest: null,
      familyMemberships: FieldValue.arrayUnion({
        familyId,
        familyName: family.name ?? null,
        familyFid: family.fid ?? null,
        role: 'member',
      }),
    });
  }

  return { familyId, alreadyMember: false, isSecondaryMembership };
});
