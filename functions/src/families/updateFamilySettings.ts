import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { db } from '../admin';
import { requireAuth } from '../util';

// Family-level settings only the Head of Family can change. Starting with one:
// whether to include this family's occupation makeup in the public
// leaderboard's "Family Occupation Leaders" section. Off by default — a
// family's members' jobs stay private to the family unless the Head
// explicitly opts in.
export const updateFamilySettings = onCall(async (request) => {
  const uid = requireAuth(request);
  const familyId = String(request.data?.familyId ?? '').trim();
  if (!familyId) throw new HttpsError('invalid-argument', 'familyId is required.');

  const familyRef = db.doc(`families/${familyId}`);
  const familySnap = await familyRef.get();
  if (!familySnap.exists) throw new HttpsError('not-found', 'Family not found.');
  const famData = familySnap.data()!;
  const headUid = famData.headUid ?? famData.matriarchUid;
  if (headUid !== uid) {
    throw new HttpsError('permission-denied', 'Only the Head of Family can do that.');
  }

  const updates: Record<string, boolean> = {};
  if (typeof request.data?.shareOccupationStats === 'boolean') {
    updates.shareOccupationStats = request.data.shareOccupationStats;
  }
  if (typeof request.data?.shareCredentialStats === 'boolean') {
    updates.shareCredentialStats = request.data.shareCredentialStats;
  }
  if (Object.keys(updates).length > 0) {
    await familyRef.update(updates);
  }

  return { ok: true };
});
