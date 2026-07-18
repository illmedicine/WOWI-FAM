import { occupationIcon, occupationPlural } from '../data/occupationCategories';
import {
  BLS_NATIONAL_SHARE,
  NATIONAL_CREDENTIAL_RATE,
  CAREER_CLUSTERS,
} from '../data/blsOccupationShares';

// "AI Insights" for a family — honest implementation: deterministic pattern
// analysis over the family's own self-shared data, benchmarked against public
// U.S. Bureau of Labor Statistics workforce data. Private to the family (it
// renders from the same members list the board already has); nothing here is
// looked up about anyone externally.
const MIN_FOR_STRONG_CLAIMS = 3;

export function computeInsights(members) {
  const reporting = members.filter((m) => m.occupation);
  const total = reporting.length;
  const insights = [];
  if (total === 0) return { insights, total };

  const smallSample = total < MIN_FOR_STRONG_CLAIMS;

  // 1) National-average multipliers per occupation
  const counts = new Map();
  for (const m of reporting) counts.set(m.occupation, (counts.get(m.occupation) ?? 0) + 1);
  const comparisons = [];
  for (const [occ, count] of counts) {
    const national = BLS_NATIONAL_SHARE[occ];
    if (!national) continue;
    const familyPct = (count / total) * 100;
    const multiplier = familyPct / national;
    if (multiplier >= 2) {
      comparisons.push({ occ, count, familyPct: Math.round(familyPct), multiplier: Math.round(multiplier) });
    }
  }
  comparisons.sort((a, b) => b.multiplier - a.multiplier);
  for (const c of comparisons.slice(0, 4)) {
    insights.push({
      icon: occupationIcon(c.occ),
      text: `${c.familyPct}% of your family are ${occupationPlural(c.occ)} — roughly ${c.multiplier}× the share in the U.S. workforce (${BLS_NATIONAL_SHARE[c.occ]}%, BLS).`,
    });
  }

  // 2) Dominant career cluster + famous dynasty parallel
  let best = null;
  for (const cluster of CAREER_CLUSTERS) {
    const count = reporting.filter((m) => cluster.occupations.includes(m.occupation)).length;
    const pct = (count / total) * 100;
    if (pct >= 40 && count >= 2 && (!best || pct > best.pct)) best = { cluster, pct: Math.round(pct), count };
  }
  if (best) {
    insights.push({
      icon: best.cluster.icon,
      text: `Your family leans toward ${best.cluster.label} — ${best.pct}% of members who've shared work in this field.`,
    });
    if (best.cluster.dynasty) {
      insights.push({
        icon: '🌳',
        text: `Career dynasties like yours: ${best.cluster.dynasty}.`,
      });
    }
  }

  // 3) Credential density vs the national licensed/certified rate
  const credentialed = members.filter((m) => (m.credentials ?? []).length > 0).length;
  if (credentialed > 0 && members.length > 0) {
    const rate = Math.round((credentialed / members.length) * 100);
    if (rate > NATIONAL_CREDENTIAL_RATE) {
      insights.push({
        icon: '📜',
        text: `${rate}% of your family holds a license, degree, or certification — above the ~${NATIONAL_CREDENTIAL_RATE}% of U.S. workers with an active license or certification (BLS).`,
      });
    }
  }

  return { insights, total, smallSample };
}

export default function FamilyInsightsCard({ members }) {
  const { insights, total, smallSample } = computeInsights(members);

  return (
    <div className="card">
      <h3 style={{ marginTop: 0 }}>🧬 AI Family Insights</h3>
      <p className="muted">
        Pattern analysis over what your family has shared, benchmarked against public U.S. Bureau
        of Labor Statistics workforce data. Private to your family — computed from your own data,
        never from external lookups about anyone.
      </p>
      {total === 0 ? (
        <p className="muted">
          No insights yet — they unlock as members share their occupations and credentials.
        </p>
      ) : insights.length === 0 ? (
        <p className="muted">
          Nothing statistically distinctive yet — insights sharpen as more members share their
          occupations and credentials.
        </p>
      ) : (
        <>
          <ul className="leaderboard-list">
            {insights.map((ins, i) => (
              <li key={i}>
                <span>
                  {ins.icon} {ins.text}
                </span>
              </li>
            ))}
          </ul>
          {smallSample && (
            <p className="muted" style={{ marginTop: 8 }}>
              Small sample ({total} member{total === 1 ? '' : 's'} reporting) — these will get more
              meaningful as more of the family joins in.
            </p>
          )}
        </>
      )}
    </div>
  );
}
