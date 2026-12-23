import { RUBRIC, type RubricDomain } from '../scenario';
import type { Evaluation } from '../ai';
import { C } from '../theme';

const label = (s: number) => ['Not addressed', 'Minimal', 'Adequate', 'Thorough'][s] ?? '';
const tone = (s: number) => (s >= 3 ? C.good : s === 2 ? C.ink : s === 1 ? C.warn : C.bad);
const scoreColor = (pct: number) => (pct >= 80 ? C.good : pct >= 60 ? C.warn : C.bad);

// Same ring visualization as the Mdm Siti results dashboard (SitiDashboard.tsx), so both
// rosters show the score the same way instead of Scenario 1 showing only a number.
const ring = (pct: number, color: string, total: number) => {
  const r = 54, c = 2 * Math.PI * r;
  const dash = Math.max(0, Math.min(100, pct)) / 100 * c;
  return (
    <svg width={132} height={132} viewBox="0 0 132 132" role="img" aria-label={`Score ${pct}%`}>
      <circle cx={66} cy={66} r={r} fill="none" stroke={C.line} strokeWidth={12} />
      <circle cx={66} cy={66} r={r} fill="none" stroke={color} strokeWidth={12} strokeDasharray={`${dash} ${c - dash}`}
        strokeLinecap="round" transform="rotate(-90 66 66)" />
      <text x={66} y={60} textAnchor="middle" fontFamily={C.serif} fontSize={28} fill={C.ink}>{pct}%</text>
      <text x={66} y={80} textAnchor="middle" fontFamily={C.sans} fontSize={12} fill={C.muted}>of {total} domains</text>
    </svg>
  );
};

export const EvaluationView = ({ ev, onBack, rubric = RUBRIC, onContinue, continueLabel }: { ev: Evaluation; onBack: () => void; rubric?: RubricDomain[]; onContinue?: () => void; continueLabel?: string }) => {
  const w = (r: RubricDomain) => r.weight ?? 1;
  const total = rubric.reduce((a, r) => a + (Number(ev.domains.find(d => d.id === r.id)?.score) || 0) * w(r), 0);
  const max = rubric.reduce((a, r) => a + 3 * w(r), 0);
  const pct = max ? Math.round((total / max) * 100) : 0;
  const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
  return (
    <div>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: 16, justifyContent: 'space-between' }}>
        <h2 style={{ margin: 0, fontFamily: C.serif, fontSize: 24 }}>Rubric evaluation</h2>
        <button onClick={onBack} style={btnGhost}>Back to the conversation</button>
      </div>
      <section style={{ display: 'flex', flexWrap: 'wrap', gap: 28, alignItems: 'center', border: `1px solid ${C.line}`, borderRadius: 8, padding: 20, marginTop: 12 }}>
        <div>{ring(pct, scoreColor(pct), rubric.length)}</div>
        <div style={{ flex: '1 1 260px', minWidth: 0 }}>
          <p style={{ fontSize: 15, color: C.muted, margin: '0 0 8px' }}>{fmt(total)} / {fmt(max)} points</p>
          <p style={{ lineHeight: 1.6, margin: 0 }}>{ev.overall}</p>
        </div>
      </section>
      {ev.safety_flag && ev.safety_flag.toLowerCase() !== 'none' && (
        <div style={{ borderLeft: `4px solid ${C.bad}`, background: '#fbeeee', padding: '10px 14px', margin: '12px 0', maxWidth: 720 }}>
          <strong style={{ color: C.bad }}>Safety concern: </strong>{ev.safety_flag}
        </div>
      )}
      <div style={{ overflowX: 'auto', marginTop: 16 }}>
        <table style={{ borderCollapse: 'collapse', width: '100%', minWidth: 640, fontSize: 14 }}>
          <thead>
            <tr style={{ textAlign: 'left', borderBottom: `2px solid ${C.ink}` }}>
              <th style={th}>Domain</th><th style={th}>Score</th><th style={th}>Evidence</th><th style={th}>Feedback</th>
            </tr>
          </thead>
          <tbody>
            {rubric.map(r => {
              const d = ev.domains.find(x => x.id === r.id);
              const s = Number(d?.score ?? 0);
              return (
                <tr key={r.id} style={{ borderBottom: `1px solid ${C.line}`, verticalAlign: 'top' }}>
                  <td style={{ ...td, fontWeight: 600, width: 170 }}>{r.name}</td>
                  <td style={{ ...td, width: 110, color: tone(s), fontWeight: 600 }}>{s} / 3<div style={{ fontWeight: 400, fontSize: 12 }}>{label(s)}</div>{w(r) !== 1 && <div style={{ fontWeight: 400, fontSize: 12, color: C.muted }}>Weight {w(r)}x</div>}</td>
                  <td style={{ ...td, color: C.muted }}>{d?.evidence || 'Not addressed'}</td>
                  <td style={td}>{d?.feedback || 'No feedback recorded.'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 32, marginTop: 24 }}>
        <List title="Strengths" items={ev.strengths} />
        <List title="To work on" items={ev.improvements} />
      </div>
      {onContinue && (
        <div style={{ borderTop: `1px solid ${C.line}`, marginTop: 24, paddingTop: 16 }}>
          <button onClick={onContinue} style={{ background: C.accent, color: '#fff', border: 'none', padding: '10px 18px', borderRadius: 4, cursor: 'pointer', fontSize: 15 }}>
            {continueLabel || 'Continue to practice & assessment'}
          </button>
        </div>
      )}
    </div>
  );
};

const List = ({ title, items }: { title: string; items: string[] }) => (
  <div style={{ flex: '1 1 280px' }}>
    <h3 style={{ fontFamily: C.serif, fontSize: 18, margin: '0 0 8px' }}>{title}</h3>
    <ul style={{ margin: 0, paddingLeft: 20, lineHeight: 1.6 }}>{(items || []).map((t, i) => <li key={i}>{t}</li>)}</ul>
  </div>
);
const th: React.CSSProperties = { padding: '8px 10px' };
const td: React.CSSProperties = { padding: '10px', lineHeight: 1.5 };
export const btnGhost: React.CSSProperties = { background: 'transparent', border: `1px solid ${C.ink}`, color: C.ink, padding: '8px 14px', borderRadius: 4, cursor: 'pointer', fontSize: 14 };
