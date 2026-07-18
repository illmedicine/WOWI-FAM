#!/usr/bin/env node
/**
 * Seeds `families` / `families_public` with unclaimed historical records built
 * from public-domain U.S. government data — not scraped from any genealogy
 * site's terms-of-service-protected database:
 *
 *   - Surnames + real population frequency/rank: U.S. Census Bureau,
 *     "Frequently Occurring Surnames from the 2010 Census"
 *     https://www.census.gov/topics/population/genealogy/data/2010_surnames.html
 *     (direct file: https://www2.census.gov/topics/genealogy/2010surnames/names.zip)
 *   - Cities/coordinates: real U.S. place names + coordinates (geographic fact,
 *     not a licensed dataset), see ../src/geo/us-cities.json
 *   - State weighting: real Vintage 2024 state population estimates, U.S. Census
 *     Bureau, see ../src/geo/us-state-population.json — states with more people
 *     get proportionally more seeded families, instead of uniform random pick.
 *
 * Each seeded family is created with isSeed:true, claimStatus:'unclaimed', and
 * no matriarchUid — nobody owns it yet. A real signed-in user can find it via
 * search and claim it as Matriarch (functions/src/families/claimSeedFamily.ts),
 * at which point it becomes an ordinary managed family. Seeded records are
 * excluded from the public leaderboard until claimed (see computeLeaderboard.ts).
 *
 * Usage:
 *   node scripts/seed-census-families.js /path/to/Names_2010Census.csv [count]
 *
 * The CSV is the file inside names.zip from the Census URL above (not checked
 * into this repo — download it fresh when re-seeding). Defaults to top 300
 * surnames by rank if [count] is omitted.
 *
 * Auth: reuses the local Firebase CLI's cached OAuth session (must be logged
 * in via `firebase login` already) rather than a service account key file.
 */
const fs = require('fs');
const path = require('path');
const os = require('os');

const PROJECT_ID = 'wifam-6179a';
const DEFAULT_COUNT = 300;

const usCities = require('../src/geo/us-cities.json'); // [city, state, lat, lng][]
const stateWeights = require('../src/geo/us-state-population.json');

// Group cities by state so we can: 1) pick a state weighted by real population,
// 2) pick a random city within that state.
const citiesByState = new Map();
for (const [city, state, lat, lng] of usCities) {
  if (!citiesByState.has(state)) citiesByState.set(state, []);
  citiesByState.get(state).push({ city, lat, lng });
}
const weightedStates = Object.entries(stateWeights).filter(([k]) => !k.startsWith('_'));
const totalPopulation = weightedStates.reduce((sum, [, pop]) => sum + pop, 0);

function pickWeightedLocation() {
  let r = Math.random() * totalPopulation;
  for (const [state, pop] of weightedStates) {
    r -= pop;
    if (r <= 0 && citiesByState.has(state)) {
      const cities = citiesByState.get(state);
      const pick = cities[Math.floor(Math.random() * cities.length)];
      return { city: pick.city, state, lat: pick.lat, lng: pick.lng };
    }
  }
  // Fallback (rounding edge case, or a heavily-weighted state with no city in
  // our curated list): just pick any city uniformly.
  const [city, state, lat, lng] = usCities[Math.floor(Math.random() * usCities.length)];
  return { city, state, lat, lng };
}

const ID_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
function randomDocId() {
  let out = '';
  for (let i = 0; i < 20; i++) out += ID_ALPHABET[Math.floor(Math.random() * ID_ALPHABET.length)];
  return out;
}

function titleCase(name) {
  return name
    .toLowerCase()
    .split(/(\s|-|')/)
    .map((part) => (/^[a-z]/.test(part) ? part[0].toUpperCase() + part.slice(1) : part))
    .join('');
}

function parseCensusCsv(filePath, count) {
  const raw = fs.readFileSync(filePath, 'utf8');
  const lines = raw.split('\n');
  const rows = [];
  for (let i = 1; i < lines.length && rows.length < count; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    const [name, rank] = line.split(',');
    if (!name || !/^[A-Z]+$/.test(name)) continue; // skip malformed/aggregate rows
    rows.push({ name: titleCase(name), rank: Number(rank) });
  }
  return rows;
}

function getAccessToken() {
  const configPath = path.join(os.homedir(), '.config', 'configstore', 'firebase-tools.json');
  const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  return config.tokens.access_token;
}

function toFirestoreValue(v) {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === 'string') return { stringValue: v };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') {
    return Number.isInteger(v)
      ? { integerValue: String(v) }
      : { doubleValue: v };
  }
  if (v instanceof Date) return { timestampValue: v.toISOString() };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(toFirestoreValue) } };
  if (typeof v === 'object') {
    const fields = {};
    for (const [k, val] of Object.entries(v)) fields[k] = toFirestoreValue(val);
    return { mapValue: { fields } };
  }
  throw new Error(`Unsupported value type for Firestore encoding: ${v}`);
}

function toWrite(collection, docId, data) {
  const fields = {};
  for (const [k, v] of Object.entries(data)) fields[k] = toFirestoreValue(v);
  return {
    update: {
      name: `projects/${PROJECT_ID}/databases/(default)/documents/${collection}/${docId}`,
      fields,
    },
  };
}

async function commitBatch(token, writes) {
  const res = await fetch(
    `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents:commit`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ writes }),
    }
  );
  if (!res.ok) {
    throw new Error(`Commit failed: ${res.status} ${await res.text()}`);
  }
}

async function main() {
  const csvPath = process.argv[2];
  const count = Number(process.argv[3]) || DEFAULT_COUNT;
  if (!csvPath) {
    console.error('Usage: node seed-census-families.js /path/to/Names_2010Census.csv [count]');
    process.exit(1);
  }

  const surnames = parseCensusCsv(csvPath, count);
  console.log(`Parsed ${surnames.length} surnames from Census data.`);

  const token = getAccessToken();
  const now = new Date();
  const writes = [];

  for (const { name, rank } of surnames) {
    const { city, state, lat, lng } = pickWeightedLocation();
    const docId = randomDocId();
    // Search does a prefix match on nameLower, so the surname must lead — a name
    // like "The Smith Family" would never match someone searching "Smith".
    const familyName = `${name} Family`;

    writes.push(
      toWrite('families', docId, {
        name: familyName,
        baseCity: city,
        baseState: state,
        baseCountry: 'United States',
        lat,
        lng,
        matriarchUid: null,
        memberCount: 0,
        countries: [],
        isSeed: true,
        claimStatus: 'unclaimed',
        seedSource: 'US Census Bureau — Frequently Occurring Surnames, 2010 Census',
        seedRank: rank,
        createdAt: now,
      })
    );
    writes.push(
      toWrite('families_public', docId, {
        name: familyName,
        nameLower: familyName.toLowerCase(),
        baseCity: city,
        baseCityLower: city.toLowerCase(),
        baseState: state,
        baseCountry: 'United States',
        lat,
        lng,
        memberCount: 0,
        countryCount: 0,
        isSeed: true,
        claimStatus: 'unclaimed',
        createdAt: now,
      })
    );
  }

  const CHUNK = 300; // writes per batch; stays under Firestore's 500 limit
  for (let i = 0; i < writes.length; i += CHUNK) {
    const chunk = writes.slice(i, i + CHUNK);
    await commitBatch(token, chunk);
    console.log(`Committed ${i + chunk.length}/${writes.length} writes.`);
  }

  console.log(`Done. Seeded ${surnames.length} unclaimed families.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
