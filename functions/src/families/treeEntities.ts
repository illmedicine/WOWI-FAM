import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { FieldValue } from 'firebase-admin/firestore';
import { db } from '../admin';
import { assertCanEditTree, requireAuth, reserveClaimToken } from '../util';

// Matriarch creates a family-tree "entity" — a placeholder person (first/last
// name + rough age) that exists in the tree before that relative has an account.
// Each entity gets an unguessable claim token so the Matriarch can send an invite
// link; the relative later claims the slot (see claimTreeEntity.ts). Node creation
// goes through this callable (rather than a direct Firestore write) so the token
// and its global lookup entry are always created together and stay consistent.
export const createTreeEntity = onCall(async (request) => {
  const uid = requireAuth(request);
  const familyId = String(request.data?.familyId ?? '').trim();
  const firstName = String(request.data?.firstName ?? '').trim();
  const lastName = String(request.data?.lastName ?? '').trim();
  const deceased = Boolean(request.data?.deceased);
  const isMatriarchTrunk = Boolean(request.data?.isMatriarchTrunk);
  const x = Number(request.data?.x ?? 0);
  const y = Number(request.data?.y ?? 0);

  if (!familyId || !firstName) {
    throw new HttpsError('invalid-argument', 'familyId and firstName are required.');
  }

  await assertCanEditTree(uid, familyId);

  // isAncestralRoot marks the deceased canonical root ancestor of a root FID family
  // (e.g. Ruth Haywood in the Haywood Root FID). Only one node per root-FID tree
  // should carry this flag; it anchors the lineage on the globe visualisation.
  const isAncestralRoot = Boolean(request.data?.isAncestralRoot);

  const ageRaw = request.data?.ageEstimate;
  const ageNum = ageRaw === '' || ageRaw === null || ageRaw === undefined ? NaN : Number(ageRaw);
  const ageEstimate = Number.isFinite(ageNum) ? ageNum : null;

  const nodeRef = db.collection(`families/${familyId}/tree`).doc();
  const nodeId = nodeRef.id;
  const claimToken = await reserveClaimToken(familyId, nodeId);

  await nodeRef.set({
    firstName,
    lastName,
    ageEstimate,
    deceased,
    isMatriarchTrunk,
    isAncestralRoot,
    isSharedNode: false,  // set to true by claimTreeEntity when claimed cross-family
    claimedByUid: null,
    claimToken,
    x: Number.isFinite(x) ? x : 0,
    y: Number.isFinite(y) ? y : 0,
    createdBy: uid,
    createdAt: FieldValue.serverTimestamp(),
  });

  return { nodeId, claimToken };
});

// Deletes a tree entity plus any edges touching it and its global claim-token
// entry, so no orphaned tokens or dangling connectors are left behind.
export const deleteTreeEntity = onCall(async (request) => {
  const uid = requireAuth(request);
  const familyId = String(request.data?.familyId ?? '').trim();
  const nodeId = String(request.data?.nodeId ?? '').trim();
  if (!familyId || !nodeId) {
    throw new HttpsError('invalid-argument', 'familyId and nodeId are required.');
  }

  await assertCanEditTree(uid, familyId);

  const nodeRef = db.doc(`families/${familyId}/tree/${nodeId}`);
  const nodeSnap = await nodeRef.get();
  if (!nodeSnap.exists) {
    throw new HttpsError('not-found', 'That tree entity no longer exists.');
  }

  const token = nodeSnap.data()?.claimToken as string | undefined;

  const edgesSnap = await db.collection(`families/${familyId}/treeEdges`).get();
  const batch = db.batch();
  for (const edge of edgesSnap.docs) {
    const e = edge.data();
    if (e.source === nodeId || e.target === nodeId) batch.delete(edge.ref);
  }
  batch.delete(nodeRef);
  await batch.commit();

  if (token) {
    await db.doc(`treeClaimTokens/${token}`).delete().catch(() => undefined);
  }

  return { ok: true };
});
