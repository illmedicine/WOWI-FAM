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

export async function upsertFamilyNode(
  familyId: string,
  name: string,
  baseCity: string,
  baseState: string,
  baseCountry: string
) {
  await run(
    `MERGE (f:Family {familyId: $familyId})
     SET f.name = $name, f.baseCity = $baseCity, f.baseState = $baseState, f.baseCountry = $baseCountry`,
    { familyId, name, baseCity, baseState, baseCountry }
  );
}

export async function upsertPersonNode(uid: string, displayName: string) {
  await run(`MERGE (p:Person {uid: $uid}) SET p.displayName = $displayName`, { uid, displayName });
}

export async function linkMemberToFamily(uid: string, familyId: string, role: string) {
  await run(
    `MATCH (p:Person {uid: $uid}), (f:Family {familyId: $familyId})
     MERGE (p)-[r:MEMBER_OF]->(f)
     SET r.role = $role`,
    { uid, familyId, role }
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
