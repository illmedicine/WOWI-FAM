import { HttpsError } from 'firebase-functions/v2/https';
import type { CallableRequest } from 'firebase-functions/v2/https';
import { FieldValue } from 'firebase-admin/firestore';
import { db } from './admin';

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
    familyId: null,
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
