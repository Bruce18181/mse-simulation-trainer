import { downloadFile } from '../downloadFile';
import type { SitiCase } from '../siti';
import type { Assessment, SitiMsg, SitiState } from '../sitiAi';
import { transcriptText } from '../sitiAi';
import { C } from '../theme';
import { btnGhost } from './EvaluationView';
import type { Mode } from './SitiScenario';
import { useState } from 'react';
import { SitiRecommendations } from './SitiRecommendations';
import type { Recommendations } from '../sitiAi';

interface Props {
  report: { a: Assessment | null; mseText: string; startedAt: string; at: string };
  msgs: SitiMsg[]; state: SitiState; mode: Mode; siti: SitiCase;
  onBack: () => void; onRestart: () => void;
  people?: { learner: string; preceptor: string };
}
const statusLabel = { complete: 'Complete', partial: 'Partial', not_demonstrated: 'Not demonstrated' } as const;
const statusTone = { complete: C.good, partial: C.warn, not_demonstrated: C.bad } as const;
const levelLabel: Record<string, string> = { '1': '1 Developing', '2': '2 Competent', '3': '3 Exemplary', not_assessable: 'Not assessable' };
const h3: React.CSSProperties = { fontFamily: C.serif, fontSize: 19, margin: '24px 0 8px' };
const th: React.CSSProperties = { padding: '8px 10px', textAlign: 'left' };
const td: React.CSSProperties = { padding: '9px 10px', lineHeight: 1.5, verticalAlign: 'top' };

export const SitiReport = ({ report, msgs, state, mode, siti, onBack, onRestart, people }: Props) => {
  const versions = siti.version;
  const CHECKLIST = siti.checklist, MSE_KEY = siti.mseKey;
  const [signoff, setSignoff] = useState<{ decision: '' | 'competent' | 'not_yet_competent' | 'reassess'; comment: string; at?: string }>({ decision: '', comment: '' });
  const { a, mseText } = report;
  const [recs, setRecs] = useState<Recommendations | null>(null);
  const noMse = !mseText.trim();
  const items = CHECKLIST.map(c => ({ c, r: a?.items.find(i => i.item_id === c.id) }));
  const counts = { complete: 0, partial: 0, not_demonstrated: 0 };
  items.forEach(({ r }) => { counts[r?.observed_status || 'not_demonstrated']++; });
  // Deterministic policy: missing critical safety items force human review regardless of score
  const missingCritical = items.filter(({ c, r }) => c.critical && r?.observed_status !== 'complete').map(({ c }) => `Item ${c.id}: ${c.text}`);
  const confrontational = (a?.communication || []).filter(f => f.classification === 'confrontational');
  const needsReview = missingCritical.length > 0 || confrontational.length > 0 || items.some(({ r }) => r?.reviewer_required) || (a?.safety_flags || []).length > 0;

  const exportJson = async () => {
    const rec = { versions, model: 'anthropic.claude-sonnet-4-6', mode, session_started: report.startedAt, assessed_at: report.at,
      transcript: msgs, session_state: state, mse_submission: mseText || null, assessment: a, recommendations: recs, learner: people?.learner, preceptor: people?.preceptor, preceptor_signoff: mode === 'formal' ? (signoff.at ? signoff : null) : 'not applicable (practice)', policy: { missing_critical_safety: missingCritical, human_review_required: needsReview } };
    await downloadFile(`siti-assessment-${report.at.slice(0, 16).replace(/[:T]/g, '-')}.json`, new Blob([JSON.stringify(rec, null, 2)], { type: 'application/json' }));
  };
  const exportTranscript = async () => downloadFile('siti-transcript.txt', new Blob([transcriptText(siti, msgs) + '\n\nMSE SUBMISSION\n' + (mseText || '(none)')], { type: 'text/plain' }));

  return (
    <div>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: 12, justifyContent: 'space-between' }}>
        <h2 style={{ margin: 0, fontFamily: C.serif, fontSize: 24 }}>Proposed assessment for educator review</h2>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button onClick={onBack} style={btnGhost}>Back to the interview</button>
          <button onClick={exportJson} style={btnGhost}>Download record (JSON)</button>
          <button onClick={exportTranscript} style={btnGhost}>Download transcript</button>
          <button onClick={onRestart} style={btnGhost}>{mode === 'formal' ? 'New formal attempt' : 'Restart'}</button>
        </div>
      </div>

      {needsReview && (
        <div style={{ borderLeft: `4px solid ${C.bad}`, background: '#fbeeee', padding: '10px 14px', margin: '14px 0', maxWidth: 860, lineHeight: 1.55 }}>
          <strong style={{ color: C.bad }}>Human review required.</strong> No pass is awarded automatically.
          <ul style={{ margin: '6px 0 0', paddingLeft: 20 }}>
            {missingCritical.map(m => <li key={m}>Critical safety item not fully demonstrated: {m}</li>)}
            {confrontational.map((f, i) => <li key={i}>Confrontational communication: "{f.nurse_quote}"</li>)}
            {(a?.safety_flags || []).map((f, i) => <li key={`s${i}`}>{f}</li>)}
            {items.some(({ r }) => r?.reviewer_required) && <li>One or more checklist items are ambiguous and need reviewer judgement.</li>}
          </ul>
        </div>
      )}
      {a?.summary && <p style={{ lineHeight: 1.6, maxWidth: 860 }}>{a.summary}</p>}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 32, margin: '10px 0', fontSize: 15 }}>
        <Stat label="Checklist complete" value={`${counts.complete} / ${CHECKLIST.length}`} />
        <Stat label="Partial" value={String(counts.partial)} />
        <Stat label="Not demonstrated" value={String(counts.not_demonstrated)} />
        <Stat label="Final rapport" value={state.rapport} />
      </div>

      {a && <SitiRecommendations siti={siti} a={a} mse={mseText} onLoaded={setRecs} />}

      {mode === 'formal' && (
        <section style={{ maxWidth: 860, borderTop: `2px solid ${C.ink}`, marginTop: 24, paddingTop: 12 }}>
          <h3 style={{ ...h3, marginTop: 0 }}>Preceptor sign-off</h3>
          <p style={{ margin: '0 0 10px', lineHeight: 1.6, fontSize: 14 }}>Nurse: <strong>{people?.learner || 'Not recorded'}</strong> · Preceptor: <strong>{people?.preceptor || 'Not recorded'}</strong>. The AI proposal above is advisory; the competency decision is the preceptor's.</p>
          {signoff.at ? (
            <p style={{ margin: 0, lineHeight: 1.6 }}><strong>{signoff.decision.replace(/_/g, ' ')}</strong> · signed {new Date(signoff.at).toLocaleString()}{signoff.comment && <><br />{signoff.comment}</>}
              <br /><button onClick={() => setSignoff({ ...signoff, at: undefined })} style={{ ...btnGhost, marginTop: 8 }}>Undo sign-off</button></p>
          ) : (<>
            <div role="radiogroup" aria-label="Decision" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {([['competent', 'Competent'], ['not_yet_competent', 'Not yet competent'], ['reassess', 'Reassessment required']] as const).map(([v, l]) => (
                <button key={v} role="radio" aria-checked={signoff.decision === v} onClick={() => setSignoff({ ...signoff, decision: v })}
                  style={{ ...btnGhost, borderColor: signoff.decision === v ? C.accent : C.line, fontWeight: signoff.decision === v ? 600 : 400 }}>{l}</button>))}
            </div>
            <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginTop: 10 }}>Preceptor comment
              <textarea rows={3} value={signoff.comment} onChange={e => setSignoff({ ...signoff, comment: e.target.value })} style={{ display: 'block', width: '100%', boxSizing: 'border-box', marginTop: 4, padding: 8, fontSize: 14, fontWeight: 400, fontFamily: C.sans, border: `1px solid ${C.muted}`, borderRadius: 4 }} /></label>
            <button disabled={!signoff.decision || (needsReview && !signoff.comment.trim())} onClick={() => setSignoff({ ...signoff, at: new Date().toISOString() })}
              style={{ ...btnGhost, marginTop: 8, opacity: !signoff.decision || (needsReview && !signoff.comment.trim()) ? 0.5 : 1 }}>Sign off</button>
            {needsReview && <div style={{ fontSize: 13, color: C.muted, marginTop: 4 }}>A comment is required because human review was flagged.</div>}
          </>)}
        </section>
      )}

      <h3 style={h3}>MSE domain quality</h3>
      {noMse
        ? <p style={{ color: C.muted }}>No MSE was submitted. All domains are not assessable and no score has been generated.</p>
        : <Table head={['Domain', 'Level', 'Interpretation', 'Evidence', 'Missing evidence and next step']}>
            {MSE_KEY.map(k => {
              const d = a?.domains.find(x => x.domain_id === k.id);
              const lv = d?.level || 'not_assessable';
              return (
                <tr key={k.id} style={{ borderBottom: `1px solid ${C.line}` }}>
                  <td style={{ ...td, fontWeight: 600, width: 150 }}>{k.name}</td>
                  <td style={{ ...td, width: 110, fontWeight: 600, color: lv === '3' ? C.good : lv === '1' ? C.warn : lv === '2' ? C.ink : C.muted }}>{levelLabel[lv]}</td>
                  <td style={{ ...td, width: 110, color: d?.interpretation_accuracy === 'inaccurate' ? C.bad : C.ink }}>{(d?.interpretation_accuracy || 'not_documented').replace(/_/g, ' ')}</td>
                  <td style={{ ...td, color: C.muted }}>{d?.evidence || 'No evidence found'}
                    {mode === 'practice' && <div style={{ marginTop: 4, color: C.ink, fontSize: 13 }}>Reference: {k.reference}{lv !== 'not_assessable' && lv !== '3' && <div style={{ marginTop: 4, color: C.muted }}>To reach level {Number(lv) + 1}: {(lv === '1' ? k.l2 : k.l3).split('\n')[0]}</div>}</div>}</td>
                  <td style={td}>{d?.missing_evidence}{d?.improvement && <div style={{ marginTop: 4 }}>{d.improvement}</div>}</td>
                </tr>
              );
            })}
          </Table>}

      <h3 style={h3}>28-item mark scheme</h3>
      <Table head={['Item', 'Status', 'Evidence quote', 'Rationale']}>
        {items.map(({ c, r }) => {
          const s = r?.observed_status || 'not_demonstrated';
          return (
            <tr key={c.id} style={{ borderBottom: `1px solid ${C.line}` }}>
              <td style={{ ...td, width: 230 }}><strong>{c.id}.</strong> {c.text}<div style={{ fontSize: 12, color: C.muted }}>{c.group}</div>{c.critical && <div style={{ fontSize: 12, color: C.bad }}>Critical safety</div>}</td>
              <td style={{ ...td, width: 130, color: statusTone[s], fontWeight: 600 }}>{statusLabel[s]}
                <div style={{ fontWeight: 400, fontSize: 12, color: C.muted }}>Confidence {r?.confidence || 'low'}{r?.reviewer_required ? ' · review' : ''}</div></td>
              <td style={{ ...td, color: C.muted }}>{r?.nurse_quote ? `"${r.nurse_quote}"` : 'No quote'}{r?.patient_quote && <div>Patient: "{r.patient_quote}"</div>}</td>
              <td style={td}>{r?.rationale || 'Not assessed by the extractor.'}</td>
            </tr>
          );
        })}
      </Table>

      <h3 style={h3}>Communication</h3>
      {(a?.communication || []).length === 0 ? <p style={{ color: C.muted }}>No communication examples were classified.</p> :
        <Table head={['Classification', 'Nurse said', 'Comment']}>
          {a!.communication.map((f, i) => (
            <tr key={i} style={{ borderBottom: `1px solid ${C.line}` }}>
              <td style={{ ...td, width: 150, fontWeight: 600, color: f.classification === 'therapeutic' ? C.good : f.classification === 'confrontational' ? C.bad : C.warn }}>{f.classification.replace('_', ' ')}</td>
              <td style={{ ...td, color: C.muted }}>"{f.nurse_quote}"</td>
              <td style={td}>{f.comment}</td>
            </tr>
          ))}
        </Table>}

      {state.unanswered.length > 0 && (<><h3 style={h3}>Unanswered topics logged for educator review</h3>
        <p style={{ margin: 0, lineHeight: 1.6 }}>{state.unanswered.join(', ')}</p></>)}

      <p style={{ fontSize: 13, color: C.muted, marginTop: 24, lineHeight: 1.6 }}>
        {Object.values(versions).join(' · ')} · Mode: {mode} · Started {new Date(report.startedAt).toLocaleString()} · Assessed {new Date(report.at).toLocaleString()}
      </p>
    </div>
  );
};

const Stat = ({ label, value }: { label: string; value: string }) => (
  <div><div style={{ fontSize: 13, color: C.muted }}>{label}</div><div style={{ fontFamily: C.serif, fontSize: 26 }}>{value}</div></div>
);
const Table = ({ head, children }: { head: string[]; children: React.ReactNode }) => (
  <div style={{ overflowX: 'auto' }}>
    <table style={{ borderCollapse: 'collapse', width: '100%', minWidth: 680, fontSize: 14 }}>
      <thead><tr style={{ borderBottom: `2px solid ${C.ink}` }}>{head.map(h => <th key={h} style={th}>{h}</th>)}</tr></thead>
      <tbody>{children}</tbody>
    </table>
  </div>
);
