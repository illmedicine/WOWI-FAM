# WOWI-FAM

World Wide Family — a private, per-family social network (the "Walled Garden") plus a public
cross-family leaderboard, all backed by Firebase (Auth, Firestore, Storage, Cloud Functions,
Hosting) and a Neo4j Aura graph database for the family-tree relationship graph.

Everything runs in the cloud — there is no local backend. Any device that signs in with the
same Google account sees the same profile, family membership, and chat/board state, because
all of it lives in Firestore/Neo4j rather than on-device storage.

## Architecture

| Layer | Tech | Notes |
|---|---|---|
| Frontend | React + Vite, deployed to Firebase Hosting | `web/` |
| Auth | Firebase Auth, Google sign-in only | custom claims (`familyId`, `role`) drive security rules |
| App data | Firestore | profiles, family posts/comments/likes, group + DM chat, join requests, public leaderboard |
| Relationship graph | Neo4j Aura (managed cloud, not local) | `Person`/`Family` nodes, `MEMBER_OF`/`PARENT_OF`/`CHILD_OF`/`SIBLING_OF`/`MARRIED_TO` edges — reached only from Cloud Functions via Secret Manager credentials |
| Backend logic | Cloud Functions (2nd gen, TypeScript) | `functions/` |
| Media | Firebase Storage | family post photos/videos, avatars |

Full data model, rules, and function list are in `firestore.rules`, `storage.rules`, and
`functions/src/index.ts`.

## What's built in this prototype slice

- Google sign-in, cross-device profile bootstrap (`onUserCreate`)
- Create a family (generates a unique FID code) or search by name + base city, or join by FID.
  Country/state-province are cascading dropdowns sourced from a bundled `country-region-data`
  dataset (all 249 ISO countries + first-level subdivisions) so location data is always
  collected against a consistent, canonical list rather than free text; city stays a text field
  since a full global city dataset isn't practical to ship client-side.
- Matriarch approve/reject queue for join requests
- Walled Garden family board: posts (update/event/birth/wedding), comments, likes
- Real-time family group chat + 1:1 DMs
- Public global leaderboard (largest families, most spread out, most events, oldest/youngest
  average age), recomputed on a schedule rather than per-write
- Neo4j sync for family/person nodes and membership edges, plus an `addRelationship` callable
  for tree edges (not yet wired to a UI — no tree-builder page exists yet)
- Seeded "unclaimed" family records sourced from public-domain U.S. Census Bureau surname data
  (never from a genealogy site's terms-of-service-protected database — see
  `functions/scripts/seed-census-families.js`). Anyone can search and find one, then claim it as
  Matriarch (`claimSeedFamily`), turning a historical record into a real managed family. Unclaimed
  seed records are excluded from the public leaderboard.

**Not built yet** (called out in the original concept but out of scope for this slice):
- The "been verified" automated lineage/background check — approvals are currently Matriarch
  judgement only
- The AI genetics insights microservice
- A visual family-tree builder UI on top of the Neo4j graph
- Age verification (birthDate is currently self-reported)

## One-time manual setup

These steps need your own Google/Firebase/Neo4j accounts, so they aren't something that can be
scripted end-to-end — do them once before the app can go live:

1. **Create the Firebase project.** [console.firebase.google.com](https://console.firebase.google.com) →
   Add project → name it (e.g. `wowi-fam`). Update `.firebaserc` in this repo with the real
   project ID if it differs from `wowi-fam`.
2. **Enable Google sign-in.** In the Firebase console: Authentication → Sign-in method → enable
   **Google**.
3. **Create Firestore** (production mode, pick a region) and **Storage** from the Firebase
   console's Build menu.
4. **Register a Web App** (Project settings → General → Your apps → Web). Copy the config
   values into `web/.env` (copy `web/.env.example` first).
5. **Create a Neo4j Aura instance** at [console.neo4j.io](https://console.neo4j.io) (the free
   tier is enough to start). Note the connection URI, username, and password.
6. **Set the Neo4j secrets** for Cloud Functions (stored in Google Secret Manager, not in any
   file in this repo):
   ```
   firebase functions:secrets:set NEO4J_URI
   firebase functions:secrets:set NEO4J_USERNAME
   firebase functions:secrets:set NEO4J_PASSWORD
   ```
7. **Log in and select the project:**
   ```
   firebase login
   firebase use --add   # pick the project you created in step 1
   ```

## Local development (emulators)

```bash
cd functions && npm install && npm run build
cd ../web && npm install
firebase emulators:start
# in another terminal:
cd web && npm run dev
```

The emulator UI runs at http://localhost:4000. Google sign-in works against the Auth emulator
in this mode; Firestore/Storage/Functions all run locally too, so no cloud calls happen until
you deploy.

## Deploying

```bash
cd functions && npm run build
cd ..
firebase deploy
```

This deploys Hosting, Firestore rules/indexes, Storage rules, and all Cloud Functions together.
