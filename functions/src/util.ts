import { HttpsError } from 'firebase-functions/v2/https';
import type { CallableRequest } from 'firebase-functions/v2/https';
import { FieldValue } from 'firebase-admin/firestore';
import { db, auth } from './admin';

export type FidType = 'root' | 'branch';

export interface FamilyMembership {
  familyId: string;
  familyName: string | null;
  familyFid: string | null;
  role: 'head' | 'member';
  joinedAt: FirebaseFirestore.FieldValue;
}

const FID_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O/1/I to avoid confusion

export function generateFidCandidate(): string {
  let out = '';
  for (let i = 0; i < 8; i++) {
    out += FID_ALPHABET[Math.floor(Math.random() * FID_ALPHABET.length)];
  }
  return out;
}

export async function reserveFid(familyId: string): Promise<string> {
  for (let attempt = 0; attempt < 6; attempt++) {
    const candidate = generateFidCandidate();
    try {
      await db.doc(`fids/${candidate}`).create({ familyId });
      return candidate;
    } catch {
      // candidate already taken — loop and try another
    }
  }
  throw new HttpsError('resource-exhausted', 'Could not generate a unique FID, please retry.');
}

export function requireAuth(request: CallableRequest): string {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'You must be signed in.');
  }
  return request.auth.uid;
}

// Longer/higher-entropy than an FID because a tree claim token is an unguessable
// capability: whoever holds the link can claim that person's slot and join the
// family, so it must not be brute-forceable.
const TOKEN_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';

export function generateToken(length = 24): string {
  let out = '';
  for (let i = 0; i < length; i++) {
    out += TOKEN_ALPHABET[Math.floor(Math.random() * TOKEN_ALPHABET.length)];
  }
  return out;
}

// Global token → {familyId, nodeId} lookup so claimTreeEntity can resolve a link
// without knowing which family it belongs to. Written only from Cloud Functions;
// clients can neither read nor write treeClaimTokens (see firestore.rules).
export async function reserveClaimToken(familyId: string, nodeId: string): Promise<string> {
  for (let attempt = 0; attempt < 6; attempt++) {
    const candidate = generateToken();
    try {
      await db.doc(`treeClaimTokens/${candidate}`).create({ familyId, nodeId });
      return candidate;
    } catch {
      // candidate already taken — loop and try another
    }
  }
  throw new HttpsError('resource-exhausted', 'Could not generate a claim token, please retry.');
}

// Head-of-family gate: the Head (family creator/admin) OR any delegated admin may act.
// Reads headUid first, falls back to matriarchUid for docs created before the rename.
export async function assertFamilyHead(
  uid: string,
  familyId: string
): Promise<FirebaseFirestore.DocumentData> {
  const familySnap = await db.doc(`families/${familyId}`).get();
  if (!familySnap.exists) throw new HttpsError('not-found', 'Family not found.');
  const data = familySnap.data()!;
  const headUid = data.headUid ?? data.matriarchUid;
  const delegates: string[] = Array.isArray(data.delegateAdminUids) ? data.delegateAdminUids : [];
  if (headUid !== uid && !delegates.includes(uid)) {
    throw new HttpsError('permission-denied', 'Only the Head of Family or a Delegated Guardian can do that.');
  }
  return data;
}

// Tree-building gate: the Head of Family, any delegated admin, OR any granted
// Steward (families/{id}.editorUids) may build the family tree.
export async function assertCanEditTree(
  uid: string,
  familyId: string
): Promise<FirebaseFirestore.DocumentData> {
  const familySnap = await db.doc(`families/${familyId}`).get();
  if (!familySnap.exists) throw new HttpsError('not-found', 'Family not found.');
  const data = familySnap.data()!;
  const headUid = data.headUid ?? data.matriarchUid;
  const editors: string[] = Array.isArray(data.editorUids) ? data.editorUids : [];
  const delegates: string[] = Array.isArray(data.delegateAdminUids) ? data.delegateAdminUids : [];
  if (headUid !== uid && !editors.includes(uid) && !delegates.includes(uid)) {
    throw new HttpsError('permission-denied', 'Only the Head of Family, a Delegated Guardian, or a Steward can build this tree.');
  }
  return data;
}

// Adds a family membership entry to the user doc and updates custom claims to
// include the new familyId in the multi-membership familyIds[] array. The caller
// is responsible for any role/primary-family updates on the user doc itself.
export async function addFamilyMembership(
  uid: string,
  membership: FamilyMembership
): Promise<void> {
  const { familyId, familyName, familyFid, role } = membership;

  // Update user doc: push to familyMemberships array (dedup by familyId at read time)
  await db.doc(`users/${uid}`).update({
    familyMemberships: FieldValue.arrayUnion({ familyId, familyName, familyFid, role }),
  });

  // Extend custom claims with the new familyId while preserving existing primary
  const existing = (await auth.getUser(uid)).customClaims ?? {};
  const existingFamilyIds: string[] = Array.isArray(existing.familyIds)
    ? existing.familyIds
    : existing.familyId
      ? [existing.familyId]
      : [];
  await auth.setCustomUserClaims(uid, {
    ...existing,
    familyIds: [...new Set([...existingFamilyIds, familyId])],
  });
}

// Global token that grants Steward (tree-edit) rights when accepted.
export async function reserveEditorInviteToken(
  familyId: string,
  createdBy: string
): Promise<string> {
  for (let attempt = 0; attempt < 6; attempt++) {
    const candidate = generateToken();
    try {
      await db.doc(`editorInviteTokens/${candidate}`).create({ familyId, createdBy });
      return candidate;
    } catch {
      // taken — retry
    }
  }
  throw new HttpsError('resource-exhausted', 'Could not generate an invite token, please retry.');
}

// The onUserCreate auth trigger only fires for brand-new sign-ups — an account
// that already existed in Firebase Auth before onUserCreate was deployed (or
// that hit a transient failure) never gets a users/{uid} doc, and every
// function that later does `.update()` on it 404s. Callable functions that
// touch users/{uid} should read through this instead of `.get()`/`.update()`
// directly, so a missing profile self-heals instead of hard-failing.
export async function ensureUserDoc(
  uid: string,
  request: CallableRequest
): Promise<FirebaseFirestore.DocumentData> {
  const ref = db.doc(`users/${uid}`);
  const snap = await ref.get();
  if (snap.exists) return snap.data()!;

  const token = request.auth?.token;
  const defaults = {
    displayName: token?.name ?? token?.email?.split('@')[0] ?? 'New member',
    email: token?.email ?? null,
    photoURL: token?.picture ?? null,
    familyId: null,          // primaryFamilyId (kept as familyId for backwards compat)
    familyMemberships: [],   // [{ familyId, familyName, familyFid, role }]
    role: null,
    pendingRequest: null,
    bio: '',
    birthDate: null,
    occupation: '',
    location: null,
    siblingIds: [],
    parentIds: [],
    spouseIds: [],
    childrenIds: [],
    createdAt: FieldValue.serverTimestamp(),
  };
  await ref.set(defaults, { merge: true });
  return defaults;
}

export function lower(s: string): string {
  return s.trim().toLowerCase();
}
