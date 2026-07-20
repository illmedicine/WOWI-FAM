import { httpsCallable } from 'firebase/functions';
import { functions } from './firebase';

// Thin wrappers around the callable Cloud Functions in functions/src.
// All membership-changing operations go through these so Firestore rules
// never have to trust the client with familyId/role writes directly.

export const createFamily = (data) => httpsCallable(functions, 'createFamily')(data);
// data: { name, baseCity, baseState, baseCountry }

export const claimSeedFamily = (data) => httpsCallable(functions, 'claimSeedFamily')(data);
// data: { familyId } — converts an unclaimed Census/SSA seed record into a real,
// Head of Family-owned family.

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

export const createTreeEntity = (data) => httpsCallable(functions, 'createTreeEntity')(data);
// data: { familyId, firstName, lastName, ageEstimate, deceased, isTrunk, x, y }
// Head-of-family only. Returns { nodeId, claimToken }.

export const deleteTreeEntity = (data) => httpsCallable(functions, 'deleteTreeEntity')(data);
// data: { familyId, nodeId } — Head of Family-only.

export const getTreeClaimPreview = (data) =>
  httpsCallable(functions, 'getTreeClaimPreview')(data);
// data: { token } — public; returns { familyName, firstName, lastName, alreadyClaimed }.

export const claimTreeEntity = (data) => httpsCallable(functions, 'claimTreeEntity')(data);
// data: { token } — signed-in relative claims their tree slot and joins the family.

// ---- Stewards (delegated tree-editing rights) ----
export const createEditorInvite = (data) =>
  httpsCallable(functions, 'createEditorInvite')(data);
// data: { familyId } — Head of Family/Steward mints a Steward invite token.

export const getEditorInvitePreview = (data) =>
  httpsCallable(functions, 'getEditorInvitePreview')(data);
// data: { token } — public; returns { familyName }.

export const acceptEditorInvite = (data) =>
  httpsCallable(functions, 'acceptEditorInvite')(data);
// data: { token } — signed-in user joins (if needed) and gains Steward rights.

export const grantTreeEditor = (data) => httpsCallable(functions, 'grantTreeEditor')(data);
// data: { familyId, targetUid } — promote an existing member to Steward.

export const revokeTreeEditor = (data) => httpsCallable(functions, 'revokeTreeEditor')(data);
// data: { familyId, targetUid } — founding Head of Family revokes Steward rights.

export const updateMyLocation = (data) => httpsCallable(functions, 'updateMyLocation')(data);
// data: { city, state, country } — geocoded server-side, self-only.

export const updateFamilySettings = (data) =>
  httpsCallable(functions, 'updateFamilySettings')(data);
// data: { familyId, shareOccupationStats } — Head of Family-only.

// ---- FID Lineage (branch ↔ root connections) ----
export const linkFamilyLineage = (data) =>
  httpsCallable(functions, 'linkFamilyLineage')(data);
// data: { branchFamilyId, rootFamilyId, originNodeId }
// Branch Head of Family/Steward traces their family's origin to a node in a root-FID tree.

export const getFamilyLineage = (data) =>
  httpsCallable(functions, 'getFamilyLineage')(data);
// data: { familyId } — returns { chain: [{ familyId, familyName, fidType, originNodeId }] }

export const refreshLeaderboardNow = () =>
  httpsCallable(functions, 'refreshLeaderboardNow')();
// Recomputes the global rankings (incl. Prestige/RP) on demand. Signed-in only.
