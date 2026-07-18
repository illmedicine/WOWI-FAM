import * as functionsV1 from 'firebase-functions/v1';
import { FieldValue } from 'firebase-admin/firestore';
import { db } from '../admin';
import { NEO4J_SECRETS, upsertPersonNode } from '../graph/neo4j';

// Bootstraps the Firestore profile the moment a user first signs in with Google.
// Runs once per account regardless of which device/browser they signed in from,
// so every device converges on the same cloud-stored profile from the start.
export const onUserCreate = functionsV1
  .runWith({ secrets: NEO4J_SECRETS })
  .auth.user()
  .onCreate(async (user) => {
    await db.doc(`users/${user.uid}`).set({
      displayName: user.displayName ?? user.email?.split('@')[0] ?? 'New member',
      email: user.email ?? null,
      photoURL: user.photoURL ?? null,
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
    });

    await upsertPersonNode(user.uid, user.displayName ?? 'New member');
  });
