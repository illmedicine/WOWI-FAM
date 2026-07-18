import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { db } from '../admin';
import { requireAuth } from '../util';
import { NEO4J_SECRETS, isValidRelationshipType, linkRelationship } from '../graph/neo4j';

// Records a family-tree edge in Neo4j (the graph of record for relationship
// queries like "3rd cousins in the Base City"). Not yet wired to a page in this
// first prototype slice — the walled-garden board/chat/leaderboard came first —
// but the backend capability exists so a tree-builder UI can call it directly.
export const addRelationship = onCall({ secrets: NEO4J_SECRETS }, async (request) => {
  const uid = requireAuth(request);
  const otherUid = String(request.data?.otherUid ?? '');
  const type = String(request.data?.type ?? '');

  if (!otherUid || !isValidRelationshipType(type)) {
    throw new HttpsError(
      'invalid-argument',
      'otherUid and a valid type (PARENT_OF, CHILD_OF, SIBLING_OF, MARRIED_TO) are required.'
    );
  }

  const [meSnap, otherSnap] = await Promise.all([
    db.doc(`users/${uid}`).get(),
    db.doc(`users/${otherUid}`).get(),
  ]);
  const myFamilyId = meSnap.data()?.familyId;
  if (!myFamilyId || otherSnap.data()?.familyId !== myFamilyId) {
    throw new HttpsError(
      'failed-precondition',
      'Both people must belong to the same family to link a relationship.'
    );
  }

  await linkRelationship(uid, otherUid, type);
  return { ok: true };
});
