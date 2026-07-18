import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { FieldValue } from 'firebase-admin/firestore';
import { db, auth } from '../admin';
import { ensureUserDoc, requireAuth, reserveFid } from '../util';
import { NEO4J_SECRETS, upsertFamilyNode, linkMemberToFamily } from '../graph/neo4j';

// Converts an unclaimed seed record (built from public-domain Census/SSA data —
// see functions/scripts/seed-census-families.js) into a real, managed family.
// The claimant becomes the founding Matriarch, same as createFamily, except the
// family document already exists and just needed an owner.
export const claimSeedFamily = onCall({ secrets: NEO4J_SECRETS }, async (request) => {
  const uid = requireAuth(request);
  const familyId = String(request.data?.familyId ?? '').trim();
  if (!familyId) throw new HttpsError('invalid-argument', 'familyId is required.');

  const userData = await ensureUserDoc(uid, request);
  if (userData?.familyId) {
    throw new HttpsError('failed-precondition', 'You already belong to a family.');
  }

  const familyRef = db.doc(`families/${familyId}`);
  const familySnap = await familyRef.get();
  if (!familySnap.exists) throw new HttpsError('not-found', 'Family not found.');
  const familyData = familySnap.data()!;
  if (!familyData.isSeed || familyData.claimStatus !== 'unclaimed') {
    throw new HttpsError('failed-precondition', 'This family has already been claimed.');
  }

  const fid = await reserveFid(familyId);

  await familyRef.update({
    matriarchUid: uid,
    memberCount: 1,
    countries: [familyData.baseCountry],
    claimStatus: 'claimed',
    fid,
    claimedAt: FieldValue.serverTimestamp(),
  });

  await db.doc(`families_public/${familyId}`).update({
    memberCount: 1,
    countryCount: 1,
    claimStatus: 'claimed',
  });

  // Claims land before the Firestore profile update — see createFamily.ts for why.
  await auth.setCustomUserClaims(uid, { familyId, role: 'matriarch' });

  await db.doc(`users/${uid}`).update({
    familyId,
    role: 'matriarch',
    pendingRequest: null,
  });

  await upsertFamilyNode(
    familyId,
    familyData.name,
    familyData.baseCity,
    familyData.baseState,
    familyData.baseCountry
  );
  await linkMemberToFamily(uid, familyId, 'matriarch');

  return { familyId, fid };
});
