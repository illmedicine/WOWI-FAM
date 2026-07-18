import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { db } from '../admin';
import { requireAuth } from '../util';
import { geocode } from '../geo/geocode';

// Geocoding stays server-side so it's computed consistently in one place
// (functions/src/geo/geocode.ts) rather than duplicated in the client. This is
// the *only* source of individual location data on the platform — a user
// setting their own location on their own account, nothing pulled from any
// public record. See claimSeedFamily.ts / createFamily.ts for the equivalent
// on the family side.
export const updateMyLocation = onCall(async (request) => {
  const uid = requireAuth(request);
  const city = String(request.data?.city ?? '').trim();
  const state = String(request.data?.state ?? '').trim();
  const country = String(request.data?.country ?? '').trim();

  if (!city || !state || !country) {
    throw new HttpsError('invalid-argument', 'city, state and country are required.');
  }

  const { lat, lng, precision } = geocode(city, state, country);

  await db.doc(`users/${uid}`).update({
    location: { city, state, country, lat, lng, precision },
  });

  return { ok: true };
});
