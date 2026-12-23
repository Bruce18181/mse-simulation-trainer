// Visual results dashboard shown immediately after a Mdm Siti practice or formal-assessment
// submission, before the detailed item-by-item report. Gives the nurse (and, for formal
// attempts, the preceptor) a fast read of the score against the 85% passing criterion, the
// weakest areas, and what to do next, including the capped-reattempt policy.
import { useEffect, useState } from 'react';
import type { SitiCase } from '../siti';
import type { Assessment } from '../sitiAi';
import { sitiRecommend, type Recommendations } from '../sitiAi';
import { errText } from '../ai';
import { C } from '../theme';
import { btnGhost } from './EvaluationView';
import type { Mode } from './SitiScenario';

export const PASS_PCT = 85;
export const MAX_ATTEMPTS = 3;

interface Props {
  a: Assessment | null;
  siti: SitiCase;
  mseText: string;
  mode: Mode;
  priorAttempts: number; // completed attempts before this one, for this participant/mode/scenario
  onViewDetails: () => void;
  onRestart: () => void; // start a new attempt (only offered within the cap)
  onGoToSelfLearning: () => void;
}

const ring = (pct: number, color: string, total: number) => {
  const r = 54, c = 2 * Math.PI * r;
  const dash = Math.max(0, Math.min(100, pct)) / 100 * c;
  return (
    <svg width={132} height={132} viewBox="0 0 132 132" role="img" aria-label={`Score ${pct}%`}>
      <circle cx={66} cy={66} r={r} fill="none" stroke={C.line} strokeWidth={12} />
      <circle cx={66} cy={66} r={r} fill="none" stroke={color} strokeWidth={12} strokeDasharray={`${dash} ${c - dash}`}
        strokeLinecap="round" transform="rotate(-90 66 66)" />
      <text x={66} y={60} textAnchor="middle" fontFamily={C.serif} fontSize={28} fill={C.ink}>{pct}%</text>
      <text x={66} y={80} textAnchor="middle" fontFamily={C.sans} fontSize={12} fill={C.muted}>of {total} items</text>
    </svg>
  );
};

const statusWeight = { complete: 1, partial: 0.5, not_demonstrated: 0 } as const;
const levelTone: Record<string, string> = { '1': C.warn, '2': C.ink, '3': C.good, not_assessable: C.muted };
const levelLabel: Record<string, string> = { '1': 'Developing', '2': 'Competent', '3': 'Exemplary', not_assessable: 'Not assessable' };

export const SitiDashboard = ({ a, siti, mseText, mode, priorAttempts, onViewDetails, onRestart, onGoToSelfLearning }: Props) => {
  const [rec, setRec] = useState<Recommendations | null>(null);
  const [recErr, setRecErr] = useState('');
  const [recBusy, setRecBusy] = useState(false);
  const checklist = siti.checklist, mseKey = siti.mseKey;

  const items = checklist.map(c => ({ c, r: a?.items.find(i => i.item_id === c.id) }));
  const earned = items.reduce((sum, { r }) => sum + statusWeight[r?.observed_status || 'not_demonstrated'], 0);
  const pct = Math.round((earned / checklist.length) * 100);
  const passed = pct >= PASS_PCT;

  const missingCritical = items.filter(({ c, r }) => c.critical && r?.observed_status !== 'complete').map(({ c }) => c);
  const confrontational = (a?.communication || []).filter(f => f.classification === 'confrontational');
  const needsReview = missingCritical.length > 0 || confrontational.length > 0 || items.some(({ r }) => r?.reviewer_required) || (a?.safety_flags || []).length > 0;

  const weakDomains = mseKey.map(k => ({ k, d: a?.domains.find(x => x.domain_id === k.id) }))
    .filter(({ d }) => !d || d.level === 'not_assessable' || d.level === '1')
    .slice(0, 5);

  const attemptsUsed = priorAttempts + 1; // this submission counts as one
  const attemptsLeft = Math.max(0, MAX_ATTEMPTS - attemptsUsed);
  const overCap = attemptsUsed >= MAX_ATTEMPTS;

  useEffect(() => {
    if (!a) return;
    let cancelled = false;
    setRecBusy(true); setRecErr('');
    sitiRecommend(siti, a, mseText).then(r => { if (!cancelled) setRec(r); }).catch(e => { if (!cancelled) setRecErr(errText(e)); }).finally(() => { if (!cancelled) setRecBusy(false); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const scoreColor = passed ? C.good : pct >= 60 ? C.warn : C.bad;
  const topFollowUps = rec ? [...rec.recommendations].sort((x, y) => {
    const order = { high: 0, medium: 1, low: 2 } as const;
    return (order[x.priority] ?? 1) - (order[y.priority] ?? 1);
  }).slice(0, 3) : [];

  return (
    <div>
      <div style={{ fontSize: 13, color: C.muted }}>{mode === 'formal' ? 'Formal assessment' : 'Practice'} result</div>
      <h2 style={{ margin: '4px 0 18px', fontFamily: C.serif, fontSize: 26 }}>Results dashboard</h2>

      {!a ? (
        <p style={{ color: C.muted, maxWidth: 640, lineHeight: 1.6 }}>No conversation was recorded, so a score could not be generated. Start the interview and submit again.</p>
      ) : (
      <>
      <section style={{ display: 'flex', flexWrap: 'wrap', gap: 28, alignItems: 'center', border: `1px solid ${C.line}`, borderRadius: 8, padding: 20 }}>
        <div>{ring(pct, scoreColor, checklist.length)}</div>
        <div style={{ flex: '1 1 260px', minWidth: 0 }}>
          <div style={{ display: 'inline-block', fontSize: 13, fontWeight: 700, color: '#fff', background: passed ? C.good : C.bad, borderRadius: 999, padding: '4px 12px', marginBottom: 8 }}>
            {passed ? 'Pass' : 'Below passing criteria'}
          </div>
          <div style={{ fontSize: 14, color: C.muted, lineHeight: 1.6 }}>
            Passing criteria: {PASS_PCT}% and above on the {checklist.length}-item mark scheme.{' '}
            {mseText.trim() ? '' : 'No MSE documentation was submitted, which limits what can be scored. '}
          </div>
          {needsReview && (
            <div style={{ marginTop: 8, fontSize: 13, color: C.bad, fontWeight: 600 }}>
              Human review required before any pass is confirmed{missingCritical.length > 0 ? ' - a critical safety item was not fully demonstrated.' : '.'}
            </div>
          )}
          {a.summary && <p style={{ margin: '10px 0 0', fontSize: 14, lineHeight: 1.6, color: C.ink }}>{a.summary}</p>}
        </div>
      </section>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24, marginTop: 20 }}>
        <section style={{ flex: '1 1 300px', minWidth: 0 }}>
          <h3 style={{ fontFamily: C.serif, fontSize: 17, margin: '0 0 8px' }}>Areas for improvement</h3>
          {weakDomains.length === 0 && missingCritical.length === 0 ? (
            <p style={{ color: C.muted, fontSize: 14 }}>No significant gaps identified across the MSE domains.</p>
          ) : (
            <ul style={{ margin: 0, paddingLeft: 18, lineHeight: 1.6, fontSize: 14 }}>
              {missingCritical.map(c => (
                <li key={c.id} style={{ color: C.bad }}>Critical safety: item {c.id} - {c.text}</li>
              ))}
              {weakDomains.map(({ k, d }) => (
                <li key={k.id}>{k.name}: <span style={{ color: levelTone[d?.level || 'not_assessable'], fontWeight: 600 }}>{levelLabel[d?.level || 'not_assessable']}</span></li>
              ))}
            </ul>
          )}
        </section>

        <section style={{ flex: '1 1 300px', minWidth: 0 }}>
          <h3 style={{ fontFamily: C.serif, fontSize: 17, margin: '0 0 8px' }}>Suggested follow-ups</h3>
          {recBusy && <p style={{ color: C.muted, fontSize: 14 }}>Drafting suggestions…</p>}
          {recErr && !recBusy && <p style={{ color: C.bad, fontSize: 14 }}>{recErr}</p>}
          {!recBusy && !recErr && topFollowUps.length === 0 && <p style={{ color: C.muted, fontSize: 14 }}>No follow-ups generated.</p>}
          {topFollowUps.length > 0 && (
            <ol style={{ margin: 0, paddingLeft: 18, lineHeight: 1.6, fontSize: 14 }}>
              {topFollowUps.map((r, i) => <li key={i}><strong>{r.title}</strong> - {r.action}</li>)}
            </ol>
          )}
          {rec?.next_session_focus && <p style={{ fontSize: 13, color: C.muted, marginTop: 8 }}>Focus for next session: {rec.next_session_focus}</p>}
        </section>
      </div>

      <section style={{ borderTop: `1px solid ${C.line}`, marginTop: 22, paddingTop: 16 }}>
        <h3 style={{ fontFamily: C.serif, fontSize: 17, margin: '0 0 8px' }}>Attempts</h3>
        <p style={{ fontSize: 14, color: C.muted, margin: '0 0 12px', lineHeight: 1.6 }}>
          Attempt {attemptsUsed} of {MAX_ATTEMPTS}{!overCap && attemptsLeft > 0 ? ` - ${attemptsLeft} reattempt${attemptsLeft === 1 ? '' : 's'} remaining.` : '.'}
        </p>
        {!overCap ? (
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button onClick={onRestart} style={{ background: C.accent, color: '#fff', border: 'none', padding: '10px 18px', borderRadius: 4, cursor: 'pointer', fontSize: 15 }}>
              {passed ? 'Try again for practice' : 'Reattempt'}
            </button>
            <button onClick={onViewDetails} style={btnGhost}>View detailed report</button>
          </div>
        ) : (
          <>
            <div style={{ borderLeft: `4px solid ${C.warn}`, background: '#fbf3e4', padding: '10px 14px', marginBottom: 12, maxWidth: 680, lineHeight: 1.6, fontSize: 14 }}>
              You have used all {MAX_ATTEMPTS} attempts for this {mode === 'formal' ? 'formal assessment' : 'practice scenario'}. Before attempting again, go back to the self-learning modules for the domains above and do more practice.
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button onClick={onGoToSelfLearning} style={{ background: C.accent, color: '#fff', border: 'none', padding: '10px 18px', borderRadius: 4, cursor: 'pointer', fontSize: 15 }}>Go to self-learning</button>
              <button onClick={onViewDetails} style={btnGhost}>View detailed report</button>
            </div>
          </>
        )}
      </section>
      </>
      )}
    </div>
  );
};
