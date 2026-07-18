import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { FieldValue } from 'firebase-admin/firestore';
import { db, auth } from '../admin';
import { ensureUserDoc, lower, requireAuth, reserveFid } from '../util';
import { NEO4J_SECRETS, upsertFamilyNode, linkMemberToFamily } from '../graph/neo4j';
import { geocode } from '../geo/geocode';

export const createFamily = onCall({ secrets: NEO4J_SECRETS }, async (request) => {
  const uid = requireAuth(request);
  const name = String(request.data?.name ?? '').trim();
  const baseCity = String(request.data?.baseCity ?? '').trim();
  const baseState = String(request.data?.baseState ?? '').trim();
  const baseCountry = String(request.data?.baseCountry ?? '').trim();

  if (!name || !baseCity || !baseState || !baseCountry) {
    throw new HttpsError(
      'invalid-argument',
      'name, baseCity, baseState and baseCountry are required.'
    );
  }

  const userData = await ensureUserDoc(uid, request);
  if (userData?.familyId) {
    throw new HttpsError('failed-precondition', 'You already belong to a family.');
  }

  const familyRef = db.collection('families').doc();
  const familyId = familyRef.id;
  const fid = await reserveFid(familyId);
  const { lat, lng } = geocode(baseCity, baseState, baseCountry);

  await familyRef.set({
    name,
    baseCity,
    baseState,
    baseCountry,
    lat,
    lng,
    fid,
    matriarchUid: uid,
    memberCount: 1,
    countries: [baseCountry],
    isSeed: false,
    claimStatus: 'claimed',
    createdAt: FieldValue.serverTimestamp(),
  });

  await db.doc(`families_public/${familyId}`).set({
    name,
    nameLower: lower(name),
    baseCity,
    baseCityLower: lower(baseCity),
    baseState,
    baseCountry,
    lat,
    lng,
    memberCount: 1,
    countryCount: 1,
    isSeed: false,
    claimStatus: 'claimed',
    createdAt: FieldValue.serverTimestamp(),
  });

  // Custom claims must land before the Firestore profile update so the client's
  // token-refresh (triggered by its users/{uid} listener) picks up the new
  // familyId/role immediately instead of racing an unset claim.
  await auth.setCustomUserClaims(uid, { familyId, role: 'matriarch' });

  await db.doc(`users/${uid}`).update({
    familyId,
    role: 'matriarch',
    pendingRequest: null,
  });

  await upsertFamilyNode(familyId, name, baseCity, baseState, baseCountry);
  await linkMemberToFamily(uid, familyId, 'matriarch');

  return { familyId, fid };
});
