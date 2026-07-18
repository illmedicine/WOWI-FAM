#!/usr/bin/env node
// One-off cleanup: deletes all isSeed:true docs from families and families_public,
// so seed data can be regenerated (e.g. after fixing the naming scheme).
const fs = require('fs');
const path = require('path');
const os = require('os');

const PROJECT_ID = 'wifam-6179a';

function getAccessToken() {
  const configPath = path.join(os.homedir(), '.config', 'configstore', 'firebase-tools.json');
  const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  return config.tokens.access_token;
}

async function queryIds(token, collection) {
  const res = await fetch(
    `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents:runQuery`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: collection }],
          where: {
            fieldFilter: {
              field: { fieldPath: 'isSeed' },
              op: 'EQUAL',
              value: { booleanValue: true },
            },
          },
        },
      }),
    }
  );
  const rows = await res.json();
  return rows.filter((r) => r.document).map((r) => r.document.name.split('/').pop());
}

async function deleteChunk(token, collection, ids) {
  const writes = ids.map((id) => ({
    delete: `projects/${PROJECT_ID}/databases/(default)/documents/${collection}/${id}`,
  }));
  const res = await fetch(
    `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents:commit`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ writes }),
    }
  );
  if (!res.ok) throw new Error(`Delete failed: ${res.status} ${await res.text()}`);
}

async function main() {
  const token = getAccessToken();
  for (const collection of ['families', 'families_public']) {
    const ids = await queryIds(token, collection);
    console.log(`${collection}: found ${ids.length} seed docs to delete.`);
    for (let i = 0; i < ids.length; i += 300) {
      const chunk = ids.slice(i, i + 300);
      await deleteChunk(token, collection, chunk);
      console.log(`  deleted ${i + chunk.length}/${ids.length}`);
    }
  }
  console.log('Done.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
