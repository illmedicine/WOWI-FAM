import { FieldValue } from 'firebase-admin/firestore';
import { db } from '../admin';

const TOP_N = 10;

function ageFromBirthDate(birthDate: string): number | null {
  const dob = new Date(birthDate);
  if (Number.isNaN(dob.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - dob.getFullYear();
  const monthDiff = now.getMonth() - dob.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < dob.getDate())) age--;
  return age;
}

// Number of generations spanned by a family's tree edges (longest chain), used
// as a heavy Prestige input — deep lineage is the hardest thing to build.
function generationDepth(edges: { source: string; target: string }[]): number {
  if (!edges.length) return 0;
  const nodes = new Set<string>();
  const children = new Map<string, string[]>();
  const indeg = new Map<string, number>();
  for (const e of edges) {
    nodes.add(e.source);
    nodes.add(e.target);
  }
  for (const id of nodes) indeg.set(id, 0);
  for (const e of edges) {
    if (!children.has(e.source)) children.set(e.source, []);
    children.get(e.source)!.push(e.target);
    indeg.set(e.target, (indeg.get(e.target) ?? 0) + 1);
  }
  const layer = new Map<string, number>([...nodes].map((id) => [id, 0]));
  const work = new Map(indeg);
  const q = [...nodes].filter((id) => (indeg.get(id) ?? 0) === 0);
  let guard = 0;
  while (q.length && guard++ < nodes.size * 4 + 4) {
    const id = q.shift()!;
    for (const c of children.get(id) ?? []) {
      layer.set(c, Math.max(layer.get(c) ?? 0, (layer.get(id) ?? 0) + 1));
      work.set(c, (work.get(c) ?? 0) - 1);
      if ((work.get(c) ?? 0) === 0) q.push(c);
    }
  }
  return Math.max(0, ...[...layer.values()]) + 1;
}

// Deliberately run on a schedule rather than on every write — global leaderboard
// stats are cross-family aggregates, so recomputing them on each event/join would
// mean scanning every family's data on every single user action.
export async function computeLeaderboard() {
  const familiesSnap = await db.collection('families').get();
  const families = familiesSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  // Unclaimed Census/SSA seed records aren't real families yet — keep them out of
  // the public rankings so the leaderboard reflects actual platform activity.
  const rankedFamilies = families.filter((f: any) => !(f.isSeed && f.claimStatus === 'unclaimed'));

  const usersSnap = await db.collection('users').get();
  const ageByFamily = new Map<string, number[]>();
  for (const doc of usersSnap.docs) {
    const data = doc.data();
    if (!data.familyId || !data.birthDate) continue;
    const age = ageFromBirthDate(data.birthDate);
    if (age === null) continue;
    const list = ageByFamily.get(data.familyId) ?? [];
    list.push(age);
    ageByFamily.set(data.familyId, list);
  }

  const eventPostsSnap = await db.collectionGroup('posts').where('type', '==', 'event').get();
  const eventCountByFamily = new Map<string, number>();
  for (const doc of eventPostsSnap.docs) {
    const familyId = doc.ref.parent.parent?.id;
    if (!familyId) continue;
    eventCountByFamily.set(familyId, (eventCountByFamily.get(familyId) ?? 0) + 1);
  }

  // Occupation makeup — self-reported by each member, aggregated per family,
  // and only surfaced publicly for families whose Matriarch explicitly opted in
  // (families.shareOccupationStats === true). Off by default; see
  // updateFamilySettings.ts. A family also needs at least MIN_REPORTED members
  // with an occupation set before it can "lead" a category, so a 1-person
  // family can't claim "100% nurses".
  const MIN_REPORTED = 3;
  const occupationCountsByFamily = new Map<string, Map<string, number>>();
  const reportedCountByFamily = new Map<string, number>();
  for (const doc of usersSnap.docs) {
    const data = doc.data();
    if (!data.familyId || !data.occupation) continue;
    reportedCountByFamily.set(data.familyId, (reportedCountByFamily.get(data.familyId) ?? 0) + 1);
    const perFamily = occupationCountsByFamily.get(data.familyId) ?? new Map<string, number>();
    perFamily.set(data.occupation, (perFamily.get(data.occupation) ?? 0) + 1);
    occupationCountsByFamily.set(data.familyId, perFamily);
  }

  const optedInFamilies = new Set(
    rankedFamilies.filter((f: any) => f.shareOccupationStats === true).map((f: any) => f.id)
  );
  const familyNameById = new Map(rankedFamilies.map((f: any) => [f.id, f.name]));

  const occupationLeaders: {
    category: string;
    familyId: string;
    familyName: string;
    count: number;
    percent: number;
  }[] = [];
  const allCategories = new Set<string>();
  for (const perFamily of occupationCountsByFamily.values()) {
    for (const category of perFamily.keys()) allCategories.add(category);
  }
  for (const category of allCategories) {
    let best: { familyId: string; count: number; percent: number } | null = null;
    for (const familyId of optedInFamilies) {
      const reported = reportedCountByFamily.get(familyId) ?? 0;
      if (reported < MIN_REPORTED) continue;
      const count = occupationCountsByFamily.get(familyId)?.get(category) ?? 0;
      if (count === 0) continue;
      const percent = Math.round((count / reported) * 100);
      if (!best || percent > best.percent) best = { familyId, count, percent };
    }
    if (best) {
      occupationLeaders.push({
        category,
        familyId: best.familyId,
        familyName: familyNameById.get(best.familyId) ?? 'Unknown',
        count: best.count,
        percent: best.percent,
      });
    }
  }
  occupationLeaders.sort((a, b) => b.percent - a.percent);

  // Credentials (licenses/degrees/certifications) — same consent + threshold
  // model as occupations, but gated by its own Matriarch opt-in
  // (shareCredentialStats). A member counts once per credential type.
  const credentialCountsByFamily = new Map<string, Map<string, number>>();
  const credReportedByFamily = new Map<string, number>();
  for (const doc of usersSnap.docs) {
    const data = doc.data();
    const creds: { type?: string }[] = Array.isArray(data.credentials) ? data.credentials : [];
    if (!data.familyId || creds.length === 0) continue;
    credReportedByFamily.set(data.familyId, (credReportedByFamily.get(data.familyId) ?? 0) + 1);
    const perFamily = credentialCountsByFamily.get(data.familyId) ?? new Map<string, number>();
    for (const type of new Set(creds.map((c) => c.type).filter(Boolean) as string[])) {
      perFamily.set(type, (perFamily.get(type) ?? 0) + 1);
    }
    credentialCountsByFamily.set(data.familyId, perFamily);
  }

  const credOptedIn = new Set(
    rankedFamilies.filter((f: any) => f.shareCredentialStats === true).map((f: any) => f.id)
  );
  const credentialLeaders: {
    category: string;
    familyId: string;
    familyName: string;
    count: number;
    percent: number;
  }[] = [];
  const allCredTypes = new Set<string>();
  for (const perFamily of credentialCountsByFamily.values()) {
    for (const type of perFamily.keys()) allCredTypes.add(type);
  }
  for (const category of allCredTypes) {
    let best: { familyId: string; count: number; percent: number } | null = null;
    for (const familyId of credOptedIn) {
      const reported = credReportedByFamily.get(familyId) ?? 0;
      if (reported < MIN_REPORTED) continue;
      const count = credentialCountsByFamily.get(familyId)?.get(category) ?? 0;
      if (count === 0) continue;
      const percent = Math.round((count / reported) * 100);
      if (!best || percent > best.percent) best = { familyId, count, percent };
    }
    if (best) {
      credentialLeaders.push({
        category,
        familyId: best.familyId,
        familyName: familyNameById.get(best.familyId) ?? 'Unknown',
        count: best.count,
        percent: best.percent,
      });
    }
  }
  credentialLeaders.sort((a, b) => b.percent - a.percent);

  // ---- Prestige / RP ----
  // One competitive score that rewards a deep, verified, well-connected tree —
  // exactly the behaviour the platform wants to grow. Verified members (a real
  // person who signed in with Google and claimed their node) are weighted
  // heavily, so families are pulled to get everyone on and authenticated.
  const treeNodesSnap = await db.collectionGroup('tree').get();
  const treeStatsByFamily = new Map<string, { total: number; verified: number }>();
  for (const doc of treeNodesSnap.docs) {
    const familyId = doc.ref.parent.parent?.id;
    if (!familyId) continue;
    const cur = treeStatsByFamily.get(familyId) ?? { total: 0, verified: 0 };
    cur.total += 1;
    if (doc.data().claimedByUid) cur.verified += 1;
    treeStatsByFamily.set(familyId, cur);
  }

  const treeEdgesSnap = await db.collectionGroup('treeEdges').get();
  const treeEdgesByFamily = new Map<string, { source: string; target: string }[]>();
  for (const doc of treeEdgesSnap.docs) {
    const familyId = doc.ref.parent.parent?.id;
    if (!familyId) continue;
    const list = treeEdgesByFamily.get(familyId) ?? [];
    const d = doc.data();
    list.push({ source: d.source, target: d.target });
    treeEdgesByFamily.set(familyId, list);
  }

  const rpByFamily = new Map<string, number>();
  const prestige = rankedFamilies
    .map((f: any) => {
      const tree = treeStatsByFamily.get(f.id) ?? { total: 0, verified: 0 };
      const edges = treeEdgesByFamily.get(f.id) ?? [];
      const depth = generationDepth(edges);
      const parentsWithKids = new Set(edges.map((e) => e.source)).size;
      const avgKids = parentsWithKids ? edges.length / parentsWithKids : 0;
      const density = Math.round(Math.max(0, avgKids - 1) * 20);
      const memberCount = f.memberCount ?? 0;
      const countries = f.countries?.length ?? 0;
      const events = eventCountByFamily.get(f.id) ?? 0;
      const rp = Math.round(
        memberCount * 12 +
          countries * 30 +
          events * 18 +
          tree.total * 6 +
          tree.verified * 25 +
          depth * 45 +
          density
      );
      rpByFamily.set(f.id, rp);
      return {
        familyId: f.id,
        name: f.name,
        rp,
        memberCount,
        verified: tree.verified,
        treeSize: tree.total,
        depth,
      };
    })
    .sort((a, b) => b.rp - a.rp);
  const topByPrestige = prestige.slice(0, TOP_N);

  const topBySize = [...rankedFamilies]
    .sort((a: any, b: any) => (b.memberCount ?? 0) - (a.memberCount ?? 0))
    .slice(0, TOP_N)
    .map((f: any) => ({ familyId: f.id, name: f.name, memberCount: f.memberCount ?? 0 }));

  const topBySpread = [...rankedFamilies]
    .sort((a: any, b: any) => (b.countries?.length ?? 0) - (a.countries?.length ?? 0))
    .slice(0, TOP_N)
    .map((f: any) => ({ familyId: f.id, name: f.name, countryCount: f.countries?.length ?? 0 }));

  const topByEvents = [...rankedFamilies]
    .map((f: any) => ({ familyId: f.id, name: f.name, eventCount: eventCountByFamily.get(f.id) ?? 0 }))
    .sort((a, b) => b.eventCount - a.eventCount)
    .slice(0, TOP_N);

  const familyAvgAges = rankedFamilies
    .map((f: any) => {
      const ages = ageByFamily.get(f.id);
      if (!ages || ages.length === 0) return null;
      const avgAge = Math.round(ages.reduce((s, a) => s + a, 0) / ages.length);
      return { familyId: f.id, name: f.name, avgAge };
    })
    .filter((v): v is { familyId: string; name: string; avgAge: number } => v !== null);

  const oldestAvgAge = [...familyAvgAges].sort((a, b) => b.avgAge - a.avgAge).slice(0, TOP_N);
  const youngestAvgAge = [...familyAvgAges].sort((a, b) => a.avgAge - b.avgAge).slice(0, TOP_N);

  await db.doc('leaderboard/global').set({
    updatedAt: FieldValue.serverTimestamp(),
    topByPrestige,
    topBySize,
    topBySpread,
    topByEvents,
    oldestAvgAge,
    youngestAvgAge,
    occupationLeaders,
    credentialLeaders,
  });

  // Keep the public search/directory doc's countryCount in step with the
  // authoritative `families.countries` array computed here. Chunked to stay
  // under Firestore's 500-writes-per-batch limit as the family count grows.
  const CHUNK_SIZE = 400;
  const allFamilies = families as any[];
  for (let i = 0; i < allFamilies.length; i += CHUNK_SIZE) {
    const batch = db.batch();
    for (const f of allFamilies.slice(i, i + CHUNK_SIZE)) {
      batch.update(db.doc(`families_public/${f.id}`), {
        countryCount: f.countries?.length ?? 0,
        rp: rpByFamily.get(f.id) ?? 0,
      });
    }
    await batch.commit();
  }
}
