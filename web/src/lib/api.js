import { httpsCallable } from 'firebase/functions';
import { functions } from './firebase';

// Thin wrappers around the callable Cloud Functions in functions/src.
// All membership-changing operations go through these so Firestore rules
// never have to trust the client with familyId/role writes directly.

export const createFamily = (data) => httpsCallable(functions, 'createFamily')(data);
// data: { name, baseCity, baseState, baseCountry }

export const claimSeedFamily = (data) => httpsCallable(functions, 'claimSeedFamily')(data);
// data: { familyId } — converts an unclaimed Census/SSA seed record into a real,
// Matriarch-owned family.

export const requestJoinByFid = (data) => httpsCallable(functions, 'requestJoinByFid')(data);
// data: { fid, message }

export const requestJoinByFamilyId = (data) =>
  httpsCallable(functions, 'requestJoinByFamilyId')(data);
// data: { familyId, message }

export const approveJoinRequest = (data) =>
  httpsCallable(functions, 'approveJoinRequest')(data);
// data: { familyId, requestUid }

export const rejectJoinRequest = (data) => httpsCallable(functions, 'rejectJoinRequest')(data);
// data: { familyId, requestUid }

export const addRelationship = (data) => httpsCallable(functions, 'addRelationship')(data);
// data: { otherUid, type: 'PARENT_OF'|'CHILD_OF'|'SIBLING_OF'|'MARRIED_TO' }

export const updateMyLocation = (data) => httpsCallable(functions, 'updateMyLocation')(data);
// data: { city, state, country } — geocoded server-side, self-only.

export const updateFamilySettings = (data) =>
  httpsCallable(functions, 'updateFamilySettings')(data);
// data: { familyId, shareOccupationStats } — Matriarch-only.
