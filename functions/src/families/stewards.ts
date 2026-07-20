import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { FieldValue } from 'firebase-admin/firestore';
import { db, auth } from '../admin';
import { assertCanEditTree, ensureUserDoc, requireAuth, reserveEditorInviteToken } from '../util';
import { NEO4J_SECRETS, linkMemberToFamily, upsertPersonNode } from '../graph/neo4j';

// A Steward is a member granted tree-building rights: they can add/edit/arrange
// the family tree and invite more Stewards. The Head of Family keeps sole
// control of join approvals, settings, and revoking Stewards.

// Head of Family or an existing Steward mints a one-tap invite link that grants
// Steward rights to whoever accepts it.
export const createEditorInvite = onCall(async (request) => {
  const uid = requireAuth(request);
  const familyId = String(request.data?.familyId ?? '').trim();
  if (!familyId) throw new HttpsError('invalid-argument', 'familyId is required.');
  await assertCanEditTree(uid, familyId);
  const token = await reserveEditorInviteToken(familyId, uid);
  return { token };
});

// Unauthenticated preview for the /build landing page.
export const getEditorInvitePreview = onCall(async (request) => {
  const token = String(request.data?.token ?? '').trim();
  if (!token) throw new HttpsError('invalid-argument', 'token is required.');
  const snap = await db.doc(`editorInviteTokens/${token}`).get();
  if (!snap.exists) throw new HttpsError('not-found', 'This invite link is invalid or has expired.');
  const { familyId } = snap.data() as { familyId: string };
  const fam = await db.doc(`families/${familyId}`).get();
  return { familyName: fam.data()?.name ?? 'this family' };
});

// The invitee signs in with Google and accepts: they join the family (if not
// already in it) and gain Steward rights. Single-use token.
export const acceptEditorInvite = onCall({ secrets: NEO4J_SECRETS }, async (request) => {
  const uid = requireAuth(request);
  const token = String(request.data?.token ?? '').trim();
  if (!token) throw new HttpsError('invalid-argument', 'token is required.');

  const tokenSnap = await db.doc(`editorInviteTokens/${token}`).get();
  if (!tokenSnap.exists) throw new HttpsError('not-found', 'This invite link is invalid or has expired.');
  const { familyId } = tokenSnap.data() as { familyId: string };

  const familySnap = await db.doc(`families/${familyId}`).get();
  if (!familySnap.exists) throw new HttpsError('not-found', 'That family no longer exists.');
  const family = familySnap.data()!;

  const userData = await ensureUserDoc(uid, request);
  if (userData?.familyId && userData.familyId !== familyId) {
    throw new HttpsError('failed-precondition', 'You already belong to a different family.');
  }
  const alreadyMember = userData?.familyId === familyId;

  await db.doc(`families/${familyId}`).update({ editorUids: FieldValue.arrayUnion(uid) });

  const existing = (await auth.getUser(uid)).customClaims ?? {};
  const role = alreadyMember ? (existing.role ?? 'member') : 'member';
  // Claims must land before the profile write so the client's token-refresh picks
  // up treeEditor immediately (see createFamily.ts for the same ordering note).
  await auth.setCustomUserClaims(uid, { familyId, role, treeEditor: true });

  if (!alreadyMember) {
    await db.doc(`users/${uid}`).update({
      familyId,
      familyName: family.name ?? null,
      familyFid: family.fid ?? null,
      role: 'member',
      pendingRequest: null,
    });
    await db.doc(`families/${familyId}`).update({ memberCount: FieldValue.increment(1) });
    await db.doc(`families_public/${familyId}`).update({ memberCount: FieldValue.increment(1) });
    await upsertPersonNode(uid, userData?.displayName ?? 'New member');
    await linkMemberToFamily(uid, familyId, 'member');
  }

  await db.doc(`editorInviteTokens/${token}`).delete().catch(() => undefined);
  return { familyId, alreadyMember };
});

// Promote an existing member to Steward directly (no link).
export const grantTreeEditor = onCall(async (request) => {
  const uid = requireAuth(request);
  const familyId = String(request.data?.familyId ?? '');
  const targetUid = String(request.data?.targetUid ?? '');
  if (!familyId || !targetUid) {
    throw new HttpsError('invalid-argument', 'familyId and targetUid are required.');
  }
  await assertCanEditTree(uid, familyId);
  const target = await db.doc(`users/${targetUid}`).get();
  if (target.data()?.familyId !== familyId) {
    throw new HttpsError('failed-precondition', 'That person is not a member of your family.');
  }
  await db.doc(`families/${familyId}`).update({ editorUids: FieldValue.arrayUnion(targetUid) });
  const existing = (await auth.getUser(targetUid)).customClaims ?? {};
  await auth.setCustomUserClaims(targetUid, { ...existing, treeEditor: true });
  return { ok: true };
});

// Only the Head of Family can revoke Steward rights.
export const revokeTreeEditor = onCall(async (request) => {
  const uid = requireAuth(request);
  const familyId = String(request.data?.familyId ?? '');
  const targetUid = String(request.data?.targetUid ?? '');
  if (!familyId || !targetUid) {
    throw new HttpsError('invalid-argument', 'familyId and targetUid are required.');
  }
  const famSnap = await db.doc(`families/${familyId}`).get();
  if (!famSnap.exists) throw new HttpsError('not-found', 'Family not found.');
  const famData = famSnap.data()!;
  const headUid = famData.headUid ?? famData.matriarchUid;
  if (headUid !== uid) {
    throw new HttpsError('permission-denied', 'Only the Head of Family can revoke Stewards.');
  }
  await db.doc(`families/${familyId}`).update({ editorUids: FieldValue.arrayRemove(targetUid) });
  const existing = (await auth.getUser(targetUid)).customClaims ?? {};
  delete existing.treeEditor;
  await auth.setCustomUserClaims(targetUid, existing);
  return { ok: true };
});
