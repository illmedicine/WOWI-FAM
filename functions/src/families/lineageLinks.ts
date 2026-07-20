import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { FieldValue } from 'firebase-admin/firestore';
import { db } from '../admin';
import { assertCanEditTree, requireAuth } from '../util';
import { NEO4J_SECRETS, linkFamilyBranchOf } from '../graph/neo4j';

// A lineage link connects a branch family's origin back to a specific node
// (typically a parent or ancestor) inside a root family's tree. This is how
// "Cousin Sarah's family" visually traces back to "Ruth Haywood (Haywood Root FID)"
// on the mega-tree globe without merging the two families.
//
// Who can call: the Head of Family or a Steward of the BRANCH family asserts that their
// family connects to the root. The root family doesn't need to approve (the link is
// directional — it's the branch claiming its origin, not the root adopting a branch).
export const linkFamilyLineage = onCall({ secrets: NEO4J_SECRETS }, async (request) => {
  const uid = requireAuth(request);
  const branchFamilyId = String(request.data?.branchFamilyId ?? '').trim();
  const rootFamilyId = String(request.data?.rootFamilyId ?? '').trim();
  const originNodeId = String(request.data?.originNodeId ?? '').trim();

  if (!branchFamilyId || !rootFamilyId || !originNodeId) {
    throw new HttpsError(
      'invalid-argument',
      'branchFamilyId, rootFamilyId, and originNodeId are required.'
    );
  }
  if (branchFamilyId === rootFamilyId) {
    throw new HttpsError('invalid-argument', 'A family cannot link to itself.');
  }

  // Caller must be able to edit the branch family (their own side of the link).
  await assertCanEditTree(uid, branchFamilyId);

  // Verify the root family and origin node both exist so we don't create dangling refs.
  const [rootSnap, nodeSnap] = await Promise.all([
    db.doc(`families/${rootFamilyId}`).get(),
    db.doc(`families/${rootFamilyId}/tree/${originNodeId}`).get(),
  ]);
  if (!rootSnap.exists) throw new HttpsError('not-found', 'Root family not found.');
  if (!nodeSnap.exists) throw new HttpsError('not-found', 'Origin node not found in root family tree.');

  const branchSnap = await db.doc(`families/${branchFamilyId}`).get();
  if (!branchSnap.exists) throw new HttpsError('not-found', 'Branch family not found.');

  const rootData = rootSnap.data()!;
  const branchData = branchSnap.data()!;

  // Prevent linking a root FID to another root FID — roots are terminal.
  if (rootData.fidType === 'branch' && branchData.fidType === 'root') {
    throw new HttpsError(
      'failed-precondition',
      'A root FID cannot declare origin in another family. Only branch FIDs link to roots.'
    );
  }

  const linkRef = db.collection('lineageLinks').doc();
  await linkRef.set({
    branchFamilyId,
    branchFamilyName: branchData.name ?? null,
    rootFamilyId,
    rootFamilyName: rootData.name ?? null,
    originNodeId,
    createdBy: uid,
    confirmedAt: FieldValue.serverTimestamp(),
  });

  // Stamp the branch family doc with its origin so the leaderboard and tree views
  // can show the connection without querying the lineageLinks collection.
  await db.doc(`families/${branchFamilyId}`).update({
    originFamilyId: rootFamilyId,
    originNodeId,
    originFamilyName: rootData.name ?? null,
  });

  // Mirror into Neo4j so the mesh graph can traverse lineage paths.
  await linkFamilyBranchOf(branchFamilyId, rootFamilyId);

  return { linkId: linkRef.id };
});

// Returns the full lineage chain for a family, walking up BRANCH_OF links until
// reaching a root FID (or the top of the known chain). Useful for the globe's
// "show my origins" feature.
export const getFamilyLineage = onCall(async (request) => {
  const familyId = String(request.data?.familyId ?? '').trim();
  if (!familyId) throw new HttpsError('invalid-argument', 'familyId is required.');

  const chain: Array<{ familyId: string; familyName: string | null; fidType: string; originNodeId: string | null }> = [];
  let currentId = familyId;
  const visited = new Set<string>();

  while (currentId && !visited.has(currentId)) {
    visited.add(currentId);
    const snap = await db.doc(`families/${currentId}`).get();
    if (!snap.exists) break;
    const data = snap.data()!;
    chain.push({
      familyId: currentId,
      familyName: data.name ?? null,
      fidType: data.fidType ?? 'branch',
      originNodeId: data.originNodeId ?? null,
    });
    if (!data.originFamilyId || data.fidType === 'root') break;
    currentId = data.originFamilyId;
  }

  return { chain };
});
