import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { FieldValue } from 'firebase-admin/firestore';
import { db, auth } from '../admin';
import { type FidType, ensureUserDoc, lower, requireAuth, reserveFid } from '../util';
import { NEO4J_SECRETS, upsertFamilyNode, linkMemberToFamily } from '../graph/neo4j';
import { geocode } from '../geo/geocode';

export const createFamily = onCall({ secrets: NEO4J_SECRETS }, async (request) => {
  const uid = requireAuth(request);
  const name = String(request.data?.name ?? '').trim();
  const baseCity = String(request.data?.baseCity ?? '').trim();
  const baseState = String(request.data?.baseState ?? '').trim();
  const baseCountry = String(request.data?.baseCountry ?? '').trim();

  // FID hierarchy fields
  // fidType 'root' = canonical deceased-ancestor lineage root (e.g. Ruth Haywood).
  // fidType 'branch' = a user's own family tree that may optionally link back to a root.
  const fidType: FidType = request.data?.fidType === 'root' ? 'root' : 'branch';

  // Root-only: name of the canonical deceased ancestor this FID is anchored to.
  const canonicalAncestorName = fidType === 'root'
    ? String(request.data?.canonicalAncestorName ?? '').trim()
    : null;

  // Root-only: the nominal living matriarch differs from the technical admin.
  // delegateAdminUids holds uids (like DeMarkus) who can perform all admin
  // operations on behalf of the living matriarch without holding that role.
  const rawDelegates: unknown = request.data?.delegateAdminUids;
  const delegateAdminUids: string[] =
    fidType === 'root' && Array.isArray(rawDelegates)
      ? rawDelegates.filter((v): v is string => typeof v === 'string')
      : [];

  if (!name || !baseCity || !baseState || !baseCountry) {
    throw new HttpsError(
      'invalid-argument',
      'name, baseCity, baseState and baseCountry are required.'
    );
  }
  if (fidType === 'root' && !canonicalAncestorName) {
    throw new HttpsError('invalid-argument', 'canonicalAncestorName is required for a root FID.');
  }

  const userData = await ensureUserDoc(uid, request);
  // For root FID creation, the caller may already belong to a branch family — that's
  // fine, they become a delegated admin of the root without changing their primary
  // family. For branch creation, the original single-family guard still applies.
  if (fidType === 'branch' && userData?.familyId) {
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
    fidType,
    canonicalAncestorName,
    matriarchUid: uid,
    delegateAdminUids,
    editorUids: [],
    memberCount: 1,
    countries: [baseCountry],
    isSeed: false,
    claimStatus: 'claimed',
    // Branch-only linkage fields (populated later via linkFamilyLineage callable)
    originFamilyId: null,
    originNodeId: null,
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
    fidType,
    isSeed: false,
    claimStatus: 'claimed',
    createdAt: FieldValue.serverTimestamp(),
  });

  const membership = { familyId, familyName: name, familyFid: fid, role: 'matriarch' as const };
  const existingFamilyIds: string[] = userData?.familyId ? [userData.familyId] : [];

  if (fidType === 'root') {
    // The caller is a delegated admin of the new root, not a primary member of it.
    // We extend their custom claims with the new familyId (multi-membership) without
    // changing their primary familyId or role.
    const existing = (await auth.getUser(uid)).customClaims ?? {};
    await auth.setCustomUserClaims(uid, {
      ...existing,
      familyIds: [...new Set([...existingFamilyIds, familyId])],
      isDelegate: true,
    });
    await db.doc(`users/${uid}`).update({
      familyMemberships: FieldValue.arrayUnion(membership),
    });
  } else {
    // Branch family: this becomes the caller's primary family (original behaviour).
    // Custom claims must land before the Firestore profile update so the client's
    // token-refresh picks up the new familyId/role immediately.
    await auth.setCustomUserClaims(uid, {
      familyId,
      role: 'matriarch',
      familyIds: [familyId],
    });
    await db.doc(`users/${uid}`).update({
      familyId,
      familyName: name,
      familyFid: fid,
      role: 'matriarch',
      pendingRequest: null,
      familyMemberships: FieldValue.arrayUnion(membership),
    });
  }

  await upsertFamilyNode(familyId, name, baseCity, baseState, baseCountry, fidType);
  await linkMemberToFamily(uid, familyId, fidType === 'root' ? 'delegate' : 'matriarch');

  return { familyId, fid, fidType };
});
