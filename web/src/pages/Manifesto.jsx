import { Link } from 'react-router-dom';

const SIGNAL_ROWS = [
  {
    metric: 'Generation Depth',
    weak: 'Single or shallow dual-generation mapping (just parents and children).',
    strong: 'Multi-generational depth tracking back through deceased elders and historical roots.',
  },
  {
    metric: 'Entity Status',
    weak: 'A high ratio of unclaimed, ghost entities that haven’t been verified.',
    strong: 'High verification rate with living relatives actively claiming their nodes via Google OAuth.',
  },
  {
    metric: 'Mesh Density',
    weak: 'Linear paths with missing lateral branches (missing aunts, uncles, or cousins).',
    strong: 'A dense, fully articulated canopy showing complex lateral cousin and extended relative nodes.',
  },
  {
    metric: 'Application Behavior',
    weak: 'Subtle, baseline visual aura on the interactive mesh dashboard.',
    strong: 'A vibrant, pulsing node cluster that illuminates the global interconnectivity map.',
  },
];

export default function Manifesto() {
  return (
    <div className="doc-page">
      <div className="doc-hero">
        <div style={{ fontSize: 54 }}>🌳</div>
        <h1>The WI-FAM Manifesto</h1>
        <p className="doc-lede">
          We are all branches of the same tree, rooted in the same Earth.
        </p>
      </div>

      <section>
        <h2>Purpose &amp; Intention</h2>
        <p>
          In a fractured digital landscape, WI-FAM is not another passive social-media scrolling
          loop. It is a live <strong>Lineage Mesh Network</strong> designed to combat generational
          fragmentation, preserve ancestral legacy, and visually map the interconnected human web.
        </p>
        <p>
          Traditional platforms focus on temporary updates; WI-FAM focuses on permanent roots. By
          giving matriarchs and family historians dynamic, interactive visual tooling, we transform
          cold data into a living, breathing digital ecosystem — turning scattered, isolated family
          data into an interconnected mesh.
        </p>
      </section>

      <section>
        <h2>The WI-FAM Signal</h2>
        <p>
          To encourage active preservation and cross-generational mapping, WI-FAM treats family
          networks like physical mesh nodes — the more robust the connections, the clearer the
          signal. <strong>Signal Strength is not a judgement of a family’s worth</strong>, but a
          functional measure of their collective dedication to keeping their history alive. A
          stronger signal increases the discoverability of distant, long-lost branches seeking to
          reconnect.
        </p>

        <div className="doc-table-wrap">
          <table className="doc-table">
            <thead>
              <tr>
                <th>Metric</th>
                <th>Weak Signal</th>
                <th>Strong Signal</th>
              </tr>
            </thead>
            <tbody>
              {SIGNAL_ROWS.map((r) => (
                <tr key={r.metric}>
                  <td data-label="Metric"><strong>{r.metric}</strong></td>
                  <td data-label="Weak Signal">{r.weak}</td>
                  <td data-label="Strong Signal">{r.strong}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="muted">
          Your family’s live Signal Strength meter is on your{' '}
          <Link to="/tree">Family Tree</Link>, computed the moment the tree loads.
        </p>
      </section>

      <section>
        <h2>Our promise</h2>
        <p>
          WI-FAM does not sell, monetize, or package genetic, lineage, or demographic data. Your
          data exists solely to construct your private family network. How we hold that trust is
          spelled out in the <Link to="/privacy">Trust Framework &amp; Privacy Standard</Link>.
        </p>
      </section>

      <section>
        <h2>The horizon: humanity’s nervous system</h2>
        <p>
          At full adoption — every family a living node — WI-FAM stops being an ancestry app and
          becomes the most complete topological map of humanity ever drawn. Add the extended and
          chosen-family layers (friends, mentors, adoptive and found families) and it maps not just
          genetics but human social physics:
        </p>
        <ul className="doc-list">
          <li>
            <strong>The end of “six degrees.”</strong> A live “Humanity Hops” index would likely
            prove we’re far closer than six introductions apart — tangibly showing we are one family.
          </li>
          <li>
            <strong>Migration in real time.</strong> Watch branches flow into “gravity wells” — a
            single town in Nigeria fanning out to London, Toronto, and Atlanta across three
            generations, live instead of a delayed census.
          </li>
          <li>
            <strong>Found family vs. biological.</strong> Overlay the chosen-family mesh on the
            blood tree and redefine, visually, what “family” actually means.
          </li>
          <li>
            <strong>Resilience &amp; bottlenecks.</strong> See sprawling networks funnel down to a
            single surviving matriarch after war or pandemic, then bloom again — a living monument
            to human survival.
          </li>
          <li>
            <strong>An empathy engine.</strong> When the “enemy” across a border turns out to be
            your third cousin’s spouse, abstraction becomes kin — data that de-escalates
            “us vs. them.”
          </li>
        </ul>
        <p>
          At that scale, WI-FAM becomes the first true nervous system of the human race — built one
          consenting, sovereign family at a time.
        </p>
      </section>

      <p className="doc-signoff">
        An Illy Robotic Instruments platform — a systems-engineering approach to keeping families
        connected for generations to come.
      </p>
    </div>
  );
}
