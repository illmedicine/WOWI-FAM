import { onSchedule } from 'firebase-functions/v2/scheduler';
import { onCall } from 'firebase-functions/v2/https';
import { requireAuth } from '../util';
import { computeLeaderboard } from './computeLeaderboard';

export const scheduledLeaderboardUpdate = onSchedule('every 6 hours', async () => {
  await computeLeaderboard();
});

// Manual trigger for testing in the emulator / right after seeding data, so the
// leaderboard doesn't sit empty for up to 6 hours during development.
export const refreshLeaderboardNow = onCall(async (request) => {
  requireAuth(request);
  await computeLeaderboard();
  return { ok: true };
});
