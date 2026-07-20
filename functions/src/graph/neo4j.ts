import neo4j, { Driver } from 'neo4j-driver';
import { defineSecret } from 'firebase-functions/params';

// Credentials live in Google Secret Manager (set via `firebase functions:secrets:set`),
// never in local config or client code — the graph DB is a cloud-hosted Neo4j Aura
// instance, reachable only from deployed Cloud Functions.
export const NEO4J_URI = defineSecret('NEO4J_URI');
export const NEO4J_USERNAME = defineSecret('NEO4J_USERNAME');
export const NEO4J_PASSWORD = defineSecret('NEO4J_PASSWORD');

export const NEO4J_SECRETS = [NEO4J_URI, NEO4J_USERNAME, NEO4J_PASSWORD];

let driver: Driver | null = null;

function getDriver(): Driver {
  if (!driver) {
    driver = neo4j.driver(
      NEO4J_URI.value(),
      neo4j.auth.basic(NEO4J_USERNAME.value(), NEO4J_PASSWORD.value())
    );
  }
  return driver;
}

async function run(cypher: string, params: Record<string, unknown> = {}) {
  const session = getDriver().session();
  try {
    return await session.run(cypher, params);
  } finally {
    await session.close();
  }
}

// The graph is a secondary projection of data that already lives authoritatively
// in Firestore. Node/membership syncs run as a side-effect of a Firestore write
// that is the real operation — so if Neo4j is unreachable or misconfigured
// (paused Aura instance, rotated password, etc.) we log and carry on rather than
// 500-ing the whole callable and blocking family creation / approvals. A separate
// backfill can re-sync the graph once credentials are fixed.
async function bestEffortGraphSync(label: string, fn: () => Promise<unknown>) {
  try {
    await fn();
  } catch (err) {
    console.error(`[neo4j] ${label} sync failed (non-fatal, Firestore is source of truth):`, err);
  }
}

export async function upsertFamilyNode(
  familyId: string,
  name: string,
  baseCity: string,
  baseState: string,
  baseCountry: string,
  fidType: string = 'branch'
) {
  await bestEffortGraphSync('upsertFamilyNode', () =>
    run(
      `MERGE (f:Family {familyId: $familyId})
       SET f.name = $name, f.baseCity = $baseCity, f.baseState = $baseState,
           f.baseCountry = $baseCountry, f.fidType = $fidType`,
      { familyId, name, baseCity, baseState, baseCountry, fidType }
    )
  );
}

export async function upsertPersonNode(uid: string, displayName: string) {
  await bestEffortGraphSync('upsertPersonNode', () =>
    run(`MERGE (p:Person {uid: $uid}) SET p.displayName = $displayName`, { uid, displayName })
  );
}

export async function linkMemberToFamily(uid: string, familyId: string, role: string) {
  await bestEffortGraphSync('linkMemberToFamily', () =>
    run(
      `MATCH (p:Person {uid: $uid}), (f:Family {familyId: $familyId})
       MERGE (p)-[r:MEMBER_OF]->(f)
       SET r.role = $role`,
      { uid, familyId, role }
    )
  );
}

const RELATIONSHIP_TYPES = ['PARENT_OF', 'CHILD_OF', 'SIBLING_OF', 'MARRIED_TO'] as const;
export type RelationshipType = (typeof RELATIONSHIP_TYPES)[number];

export function isValidRelationshipType(type: string): type is RelationshipType {
  return (RELATIONSHIP_TYPES as readonly string[]).includes(type);
}

export async function linkRelationship(uidA: string, uidB: string, type: RelationshipType) {
  // Relationship type is validated against a fixed allowlist before this is called,
  // so it's safe to splice directly into the Cypher relationship pattern.
  await run(
    `MATCH (a:Person {uid: $uidA}), (b:Person {uid: $uidB})
     MERGE (a)-[:${type}]->(b)`,
    { uidA, uidB }
  );
}

// Records that a branch family's origin traces back to a root family. This is the
// graph projection of the Firestore lineageLinks collection. Direction is always
// branch → root so Cypher can traverse "up" the lineage with a single hop pattern.
export async function linkFamilyBranchOf(branchFamilyId: string, rootFamilyId: string) {
  await bestEffortGraphSync('linkFamilyBranchOf', () =>
    run(
      `MATCH (branch:Family {familyId: $branchFamilyId}), (root:Family {familyId: $rootFamilyId})
       MERGE (branch)-[:BRANCH_OF]->(root)`,
      { branchFamilyId, rootFamilyId }
    )
  );
}

// Marks that a person's claimed node in one family tree is the same real individual
// as a node in another tree (blended-family shared identity). Since both slots share
// the same uid, this is a self-loop on the Person node — it carries the two familyIds
// as properties so the visualisation layer can render the dual-context badge.
export async function linkSharesIdentity(uidA: string, uidB: string) {
  if (uidA === uidB) {
    // No-op: same uid means the graph already unifies the person; the relationship
    // is only meaningful cross-uid (future: if we ever allow non-auth placeholder merges).
    return;
  }
  await bestEffortGraphSync('linkSharesIdentity', () =>
    run(
      `MATCH (a:Person {uid: $uidA}), (b:Person {uid: $uidB})
       MERGE (a)-[:SHARES_IDENTITY]->(b)`,
      { uidA, uidB }
    )
  );
}

// Anchors a Family node to the Person node representing its canonical deceased
// ancestor (e.g. the Ruth Haywood node inside the Haywood root family).
export async function linkFamilyRootAncestor(familyId: string, ancestorUid: string) {
  await bestEffortGraphSync('linkFamilyRootAncestor', () =>
    run(
      `MATCH (f:Family {familyId: $familyId}), (p:Person {uid: $ancestorUid})
       MERGE (f)-[:HAS_ROOT_ANCESTOR]->(p)`,
      { familyId, ancestorUid }
    )
  );
}
