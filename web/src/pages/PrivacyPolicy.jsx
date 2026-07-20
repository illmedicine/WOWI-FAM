import { Link } from 'react-router-dom';

export default function PrivacyPolicy() {
  return (
    <div className="doc-page">
      <div className="doc-hero">
        <div style={{ fontSize: 48 }}>🛡️</div>
        <h1>Trust Framework &amp; Privacy Standard</h1>
        <p className="doc-lede">
          Family trees hold data about both the living and the departed. We protect it with a model
          built on sovereignty and consent.
        </p>
      </div>

      <section>
        <h2>1. Data Minimization &amp; Zero-Inference Architecture</h2>
        <p>
          Traditional databases infer relationship structures to sell targeted advertising.{' '}
          <strong>WI-FAM does not.</strong> We do not sell, monetize, or package genetic, lineage,
          or demographic data. Your data exists solely to construct your private family network —
          nothing is inferred about you to be resold.
        </p>
      </section>

      <section>
        <h2>2. The Matriarchal Governance Model</h2>
        <p>
          <strong>Unclaimed sovereign entities.</strong> When a family architect (a Matriarch) maps
          an unclaimed node — an estimated age and a name — that data stays strictly localized to
          that one family tree. An unclaimed node cannot be searched globally until it is claimed.
        </p>
        <p>
          <strong>The right to claim.</strong> The moment a relative uses their unique invite link
          and authenticates, ownership of that node transfers entirely to that individual. They
          control their data, their privacy settings, and what the rest of the tree can see about
          them.
        </p>
      </section>

      <section>
        <h2>3. Cross-Referencing &amp; External-Platform Guardrails</h2>
        <p>
          Some families cross-reference public information to help older generations populate their
          history. Where that happens, WI-FAM holds to strict guardrails:
        </p>
        <ul className="doc-list">
          <li>
            <strong>Public data only.</strong> Only publicly available data, explicitly authorized
            by the user, is ever ingested — never anything private.
          </li>
          <li>
            <strong>No automated backdoor syncing.</strong> The platform never silently syncs or
            background-crawls private social networks. Any reference to an external source must be
            human-initiated, transparent, and explicitly mapped to the tree by a person.
          </li>
          <li>
            <strong>Decoupled authentication.</strong> Social sign-ins speed adoption, but WI-FAM
            keeps completely isolated databases — a breach on a legacy social network cannot
            compromise the structural integrity of your lineage.
          </li>
        </ul>
      </section>

      <section>
        <h2>4. Your controls</h2>
        <p>
          You sign in with Google; we store only what’s needed to build your family network —
          profile basics, the family you belong to, and what you choose to share (occupation,
          location, credentials, tree relationships). Public leaderboard sharing is{' '}
          <strong>off by default</strong> and only ever surfaces aggregate percentages a Matriarch
          opts into — never an individual’s private details.
        </p>
      </section>

      <p className="doc-signoff">
        This foundation ensures that as WI-FAM scales, it remains an uncompromised, secure network
        for generations. Read the philosophy behind it in{' '}
        <Link to="/manifesto">The Manifesto</Link>.
      </p>
    </div>
  );
}
