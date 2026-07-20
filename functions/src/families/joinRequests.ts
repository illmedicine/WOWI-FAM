import { onCall, HttpsError } from 'firebase-functions/v2/https';
import type { CallableRequest } from 'firebase-functions/v2/https';
import { FieldValue } from 'firebase-admin/firestore';
import { db, auth } from '../admin';
import { ensureUserDoc, requireAuth } from '../util';
import { NEO4J_SECRETS, linkMemberToFamily } from '../graph/neo4j';

async function createJoinRequest(
  uid: string,
  familyId: string,
  message: string,
  request: CallableRequest
) {
  const [userData, familySnap] = await Promise.all([
    ensureUserDoc(uid, request),
    db.doc(`families/${familyId}`).get(),
  ]);

  if (!familySnap.exists) {
    throw new HttpsError('not-found', 'That family could not be found.');
  }
  if (userData?.familyId) {
    throw new HttpsError('failed-precondition', 'You already belong to a family.');
  }
  if (userData?.pendingRequest) {
    throw new HttpsError('failed-precondition', 'You already have a pending join request.');
  }

  const familyData = familySnap.data()!;
  if (familyData.isSeed && familyData.claimStatus === 'unclaimed') {
    throw new HttpsError(
      'failed-precondition',
      'This family is an unclaimed historical record with no Head of Family yet — claim it instead of requesting to join.'
    );
  }

  await db.doc(`families/${familyId}/joinRequests/${uid}`).set({
    uid,
    displayName: userData?.displayName ?? 'Unknown',
    email: userData?.email ?? null,
    photoURL: userData?.photoURL ?? null,
    message: message.slice(0, 500),
    status: 'pending',
    createdAt: FieldValue.serverTimestamp(),
  });

  await db.doc(`users/${uid}`).update({
    pendingRequest: {
      familyId,
      familyName: familyData.name,
      submittedAt: FieldValue.serverTimestamp(),
    },
  });

  return { familyId, familyName: familyData.name };
}

export const requestJoinByFid = onCall(async (request) => {
  const uid = requireAuth(request);
  const fid = String(request.data?.fid ?? '')
    .trim()
    .toUpperCase();
  const message = String(request.data?.message ?? '');
  if (!fid) throw new HttpsError('invalid-argument', 'fid is required.');

  const fidSnap = await db.doc(`fids/${fid}`).get();
  if (!fidSnap.exists) {
    throw new HttpsError('not-found', 'No family matches that FID code.');
  }
  const { familyId } = fidSnap.data()!;
  return createJoinRequest(uid, familyId, message, request);
});

export const requestJoinByFamilyId = onCall(async (request) => {
  const uid = requireAuth(request);
  const familyId = String(request.data?.familyId ?? '').trim();
  const message = String(request.data?.message ?? '');
  if (!familyId) throw new HttpsError('invalid-argument', 'familyId is required.');
  return createJoinRequest(uid, familyId, message, request);
});

async function assertIsFamilyHead(uid: string, familyId: string) {
  const familySnap = await db.doc(`families/${familyId}`).get();
  if (!familySnap.exists) throw new HttpsError('not-found', 'Family not found.');
  const data = familySnap.data()!;
  const headUid = data.headUid ?? data.matriarchUid;
  if (headUid !== uid) {
    throw new HttpsError('permission-denied', 'Only the Head of Family can do that.');
  }
  return data;
}

export const approveJoinRequest = onCall({ secrets: NEO4J_SECRETS }, async (request) => {
  const uid = requireAuth(request);
  const familyId = String(request.data?.familyId ?? '');
  const requestUid = String(request.data?.requestUid ?? '');
  if (!familyId || !requestUid) {
    throw new HttpsError('invalid-argument', 'familyId and requestUid are required.');
  }

  await assertIsFamilyHead(uid, familyId);

  const reqRef = db.doc(`families/${familyId}/joinRequests/${requestUid}`);
  const reqSnap = await reqRef.get();
  if (!reqSnap.exists || reqSnap.data()?.status !== 'pending') {
    throw new HttpsError('failed-precondition', 'That join request is no longer pending.');
  }

  const memberSnap = await db.doc(`users/${requestUid}`).get();
  const memberCountry = memberSnap.data()?.location?.country as string | undefined;

  const familySnap = await db.doc(`families/${familyId}`).get();
  const familyData = familySnap.data();

  await reqRef.update({ status: 'approved', decidedAt: FieldValue.serverTimestamp() });

  await db.doc(`families/${familyId}`).update({
    memberCount: FieldValue.increment(1),
    ...(memberCountry ? { countries: FieldValue.arrayUnion(memberCountry) } : {}),
  });

  await db.doc(`families_public/${familyId}`).update({
    memberCount: FieldValue.increment(1),
  });

  // Claims land before the Firestore profile update — see createFamily.ts for why.
  await auth.setCustomUserClaims(requestUid, { familyId, role: 'member' });

  await db.doc(`users/${requestUid}`).update({
    familyId,
    familyName: familyData?.name,
    familyFid: familyData?.fid,
    role: 'member',
    pendingRequest: null,
  });

  await linkMemberToFamily(requestUid, familyId, 'member');

  return { ok: true };
});

export const rejectJoinRequest = onCall(async (request) => {
  const uid = requireAuth(request);
  const familyId = String(request.data?.familyId ?? '');
  const requestUid = String(request.data?.requestUid ?? '');
  if (!familyId || !requestUid) {
    throw new HttpsError('invalid-argument', 'familyId and requestUid are required.');
  }

  await assertIsFamilyHead(uid, familyId);

  const reqRef = db.doc(`families/${familyId}/joinRequests/${requestUid}`);
  const reqSnap = await reqRef.get();
  if (!reqSnap.exists || reqSnap.data()?.status !== 'pending') {
    throw new HttpsError('failed-precondition', 'That join request is no longer pending.');
  }

  await reqRef.update({ status: 'rejected', decidedAt: FieldValue.serverTimestamp() });
  await db.doc(`users/${requestUid}`).update({ pendingRequest: null });

  return { ok: true };
});
