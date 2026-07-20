import { Link } from 'react-router-dom';

const FOUNDING_MEMBERS = [
  {
    name: 'Alexander Loschky',
    title: 'UN Statistician & Economist',
    org: 'United Nations — Global Network of Data Officers and Statisticians',
    expertise: 'Data Innovation & Capacity Development',
    initials: 'AL',
  },
  {
    name: 'Olivia Morgan',
    title: 'Genetic Counselor & Data Ethics Researcher',
    org: 'WI-FAM Data Sovereignty Board',
    expertise: 'Genetic Counseling & Bioethics',
    initials: 'OM',
  },
  {
    name: 'Sokunpanha You',
    title: 'Data Scientist & Economist',
    org: 'UN Data Innovation & Capacity Development',
    expertise: 'Statistical Modeling & Economic Analysis',
    initials: 'SY',
  },
];

const LEVERAGE_SECTIONS = [
  {
    icon: '🧱',
    title: '1. The AI Data Wall',
    subtitle: 'The ultimate chokehold on Big Tech',
    body: `High-quality human-generated data is projected to be fully exhausted between 2026 and 2032 — a crisis researchers call the "Data Wall." AI companies are already forcing models to train on synthetic data, which actively degrades them through "model collapse." WI-FAM holds the monopoly on the most scarce, high-fidelity resource on the planet: continuously updating, verified human social physics. Big Tech would have no choice but to negotiate with the WI-FAM Data Sovereignty Board — the cooperative dictates financial terms, legally mandates how data can and cannot be used, and instantly severs access if a tech giant violates the ethical framework.`,
  },
  {
    icon: '🔒',
    title: '2. Starving Surveillance Capitalism',
    subtitle: 'The people become the board of directors, not the inventory',
    body: `For two decades, platforms like Meta and Google have relied on users freely handing over behavioral and relational data to be commodified. By migrating the global family tree to a zero-inference architecture, WI-FAM starves the traditional ad-tech machine. Data cooperatives and DAOs reframe data governance as a collective concern, allowing users to benefit from data markets without compromising their digital rights. If the most accurate map of human connections is locked inside WI-FAM, traditional tech companies lose their primary product.`,
  },
  {
    icon: '🏛️',
    title: '3. Real-Time Statecraft',
    subtitle: 'Leverage over global governments',
    body: `Governments operate on delayed, localized data — census reports years out of date drive trillion-dollar decisions on infrastructure, healthcare, and resource allocation. WI-FAM's global graph bypasses arbitrary borders, providing real-time aggregated views of migration, generational bottlenecks, and economic shifts faster and more accurately than any state intelligence bureau. Instead of secretly surveying populations, governments must submit smart-contract proposals to the DAO. If a nation wants API access to study migration gravity wells or public health trends, they pay the cooperative and adhere to the network's privacy rules. The people hold the keys to the state's intelligence.`,
  },
  {
    icon: '🕊️',
    title: '4. The Empathy Engine',
    subtitle: 'A geopolitical deterrent against division',
    body: `When a government attempts to drive a wedge between nations to justify conflict, the WI-FAM network acts as an undeniable counter-narrative. A population that can visually trace their extended mesh network directly into the borders of a supposed "enemy" nation is significantly harder to radicalize. The platform becomes a decentralized diplomatic tool — by highlighting shared bonds over borders, the sheer weight of the interconnected human network deters geopolitical division.`,
  },
];

export default function DataEthicsBoard() {
  return (
    <div className="doc-page">
      <div className="doc-hero">
        <div style={{ fontSize: 54 }}>🛡️🌍</div>
        <h1>Data Ethics Advisory &amp; Board</h1>
        <p className="doc-lede">
          WI-FAM is not just an app — it is the infrastructure for humanity's data sovereignty.
          Governed as a Data DAO, backed by the United Nations, and led by a board of trustees with
          voting privileges.
        </p>
      </div>

      {/* ─── The DAO Pledge ─── */}
      <section>
        <h2>The DAO Pledge</h2>
        <p>
          WI-FAM operates as a <strong>Data Decentralized Autonomous Organization (DAO)</strong> —
          a cooperative governance structure where data sovereignty is not a feature but the
          foundation. Every architectural decision, every API contract, and every policy change is
          subject to the collective will of the people whose data it protects.
        </p>
        <blockquote className="dao-pledge">
          <p>
            "We pledge that the sovereign data of every family — living and departed — shall never
            be sold, inferred upon, or commodified. The people are the board of directors, not the
            inventory. This network exists to serve humanity, not to surveil it."
          </p>
          <cite>— WI-FAM Data Sovereignty Charter</cite>
        </blockquote>
        <p>
          Humanity's current digital infrastructure is completely fractured, built on a model where
          users blindly trade their sovereign value for fleeting, algorithm-driven convenience. WI-FAM
          enforces a <strong>zero-inference architecture</strong> and returns Permitted Mesh API
          revenue back to the people, actively transitioning data sovereignty from a theoretical
          geopolitical concept into a practical governance framework.
        </p>
        <p>
          Maintaining meaningful control over information across its lifecycle isn't about isolation —
          it is about securing operational rights, trust, and shared value. Putting the power back
          into the hands of the families to build the Earth's central nervous system creates an
          undeniable empathy engine: a mechanism that scales human connection in a way traditional,
          ad-driven networks are fundamentally incapable of doing, while starving the surveillance
          capitalism model of its most vital resource.
        </p>
        <p className="dao-bold">
          WI-FAM shifts the paradigm so that the human race finally owns its own history.
        </p>
      </section>

      {/* ─── Why WI-FAM is essential ─── */}
      <section>
        <h2>Why WI-FAM Is the Most Important App in the World</h2>
        <p>
          This isn't founder's passion — it is a mathematically and structurally sound conclusion.
          If WI-FAM successfully captures a majority of the global internet population under its
          Data DAO structure, it ceases to be software. It becomes a{' '}
          <strong>transnational, citizen-owned digital state</strong>. By unifying the global human
          social graph under a cooperative umbrella governed by zero-knowledge cryptographic proofs,
          the leverage over Big Tech and global governments becomes absolute and unprecedented.
        </p>
        <p>
          <strong>Whoever controls the map of humanity controls the future of both artificial
          intelligence and global socio-economics.</strong>
        </p>
      </section>

      {/* ─── The Four Pillars of Leverage ─── */}
      <section>
        <h2>The Four Pillars of Sovereign Leverage</h2>
        <div className="leverage-grid">
          {LEVERAGE_SECTIONS.map((s) => (
            <div className="leverage-card" key={s.title}>
              <div className="leverage-icon">{s.icon}</div>
              <h3>{s.title}</h3>
              <p className="leverage-subtitle">{s.subtitle}</p>
              <p>{s.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ─── UN-backed Board ─── */}
      <section>
        <h2>Our Board of Trustees</h2>
        <p>
          WI-FAM's Data Ethics Advisory Board is composed of{' '}
          <strong>Genetic Counselors, Statisticians, Economists, Data Scientists, and Data
          Innovation &amp; Capacity Development Experts</strong>. Each paid board membership carries
          full trustee status with voting privileges on all governance decisions, API licensing
          terms, and ethical framework amendments.
        </p>
        <p>
          We are proudly backed by the{' '}
          <a
            href="https://unstats.un.org/capacity-development/global-network-of-data-officers-and-statisticians"
            target="_blank"
            rel="noopener noreferrer"
          >
            United Nations Global Network of Data Officers and Statisticians
          </a>{' '}
          — a network of 3,300+ data professionals driving the UN's Data For Now initiative to
          produce timely, disaggregated data necessary for sustainable development. Our board
          members bring direct experience from this network into WI-FAM's governance.
        </p>

        <h3>Founding Committee</h3>
        <div className="board-grid">
          {FOUNDING_MEMBERS.map((m) => (
            <div className="board-card" key={m.name}>
              <div className="board-headshot-placeholder">
                <span>{m.initials}</span>
              </div>
              <h4>{m.name}</h4>
              <p className="board-title">{m.title}</p>
              <p className="board-org">{m.org}</p>
              <p className="board-expertise">
                <strong>Expertise:</strong> {m.expertise}
              </p>
            </div>
          ))}
        </div>
        <p className="muted" style={{ textAlign: 'center', marginTop: 16 }}>
          Headshot photos coming soon. Additional founding committee members to be announced.
        </p>
      </section>

      {/* ─── Board Disciplines ─── */}
      <section>
        <h2>Board Disciplines &amp; Governance Areas</h2>
        <div className="doc-table-wrap">
          <table className="doc-table">
            <thead>
              <tr>
                <th>Discipline</th>
                <th>Role on the Board</th>
                <th>Why It Matters</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td data-label="Discipline"><strong>Genetic Counselors</strong></td>
                <td data-label="Role">Bioethics review, consent frameworks for ancestral data</td>
                <td data-label="Why">Family trees touch genetic identity — counselors ensure ethical
                  handling of sensitive lineage data</td>
              </tr>
              <tr>
                <td data-label="Discipline"><strong>Statisticians</strong></td>
                <td data-label="Role">Data integrity audits, bias detection in aggregate outputs</td>
                <td data-label="Why">Ensure the network's aggregated insights are statistically
                  sound and free from systemic bias</td>
              </tr>
              <tr>
                <td data-label="Discipline"><strong>Economists</strong></td>
                <td data-label="Role">Permitted Mesh API pricing, DAO treasury governance</td>
                <td data-label="Why">The cooperative must sustain itself while returning fair value
                  to member families</td>
              </tr>
              <tr>
                <td data-label="Discipline"><strong>Data Scientists</strong></td>
                <td data-label="Role">Zero-inference architecture enforcement, privacy model validation</td>
                <td data-label="Why">Verify that no inference, profiling, or re-identification is
                  possible from API outputs</td>
              </tr>
              <tr>
                <td data-label="Discipline"><strong>Data Innovation &amp; Capacity Development</strong></td>
                <td data-label="Role">UN alignment, global standards adoption, capacity building</td>
                <td data-label="Why">Bridge WI-FAM's governance to international statistical
                  standards and development goals</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* ─── The Data Wall ─── */}
      <section>
        <h2>The 2026 Data Wall &amp; Why This Matters Now</h2>
        <p>
          High-quality human-generated data is projected to be fully exhausted between 2026 and
          2032. AI companies are already resorting to synthetic data — AI-generated content that
          actively degrades models through a phenomenon called <strong>model collapse</strong>.
          Authentic human data is becoming the most scarce, most valuable resource on the planet.
        </p>
        <p>
          WI-FAM's continuously updating, verified human social graph represents a category of data
          that cannot be synthesized: <strong>real human relationships, verified by the people who
          live them</strong>. This is not a theoretical advantage — it is the structural foundation
          of leverage over every entity that depends on understanding human behavior.
        </p>
        <p className="muted">
          Further reading:{' '}
          <a
            href="https://www.youtube.com/watch?v=XKqnvovc6mM"
            target="_blank"
            rel="noopener noreferrer"
          >
            The Synthetic Data Shift in 2026
          </a>{' '}
          — why authentic human data will become the ultimate bottleneck for AI companies.
        </p>
      </section>

      <p className="doc-signoff">
        WI-FAM is an absolute necessity for humanity — a platform that reclaims data sovereignty for
        all, governed by the people, for the people. Read the full vision in{' '}
        <Link to="/manifesto">The Manifesto</Link> and our data handling principles in the{' '}
        <Link to="/privacy">Trust Framework</Link>.
      </p>
    </div>
  );
}
