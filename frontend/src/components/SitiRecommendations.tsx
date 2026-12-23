import { useEffect, useRef, useState } from 'react';
import { sitiRecommend, type Assessment, type Recommendations } from '../sitiAi';
import { errText } from '../ai';
import { C } from '../theme';
import { btnGhost } from './EvaluationView';
import type { SitiCase } from '../siti';

const tone = { high: C.bad, medium: C.warn, low: C.good } as const;
const label = { high: 'High priority', medium: 'Medium priority', low: 'Consolidate' } as const;
const order = { high: 0, medium: 1, low: 2 } as const;

export const SitiRecommendations = ({ siti, a, mse, onLoaded }: { siti: SitiCase; a: Assessment; mse: string; onLoaded?: (r: Recommendations) => void }) => {
  const [rec, setRec] = useState<Recommendations | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const started = useRef(false);

  const load = async () => {
    setBusy(true); setErr('');
    try { const r = await sitiRecommend(siti, a, mse); setRec(r); onLoaded?.(r); }
    catch (e) { setErr(errText(e)); }
    finally { setBusy(false); }
  };
  useEffect(() => { if (!started.current) { started.current = true; load(); } }, []);

  return (
    <section style={{ maxWidth: 860 }}>
      <h3 style={{ fontFamily: C.serif, fontSize: 19, margin: '24px 0 8px' }}>Recommendations</h3>
      {busy && <p style={{ color: C.muted }}>Drafting recommendations from the assessment and rubric…</p>}
      {err && !busy && (
        <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          <span style={{ color: C.bad }}>{err}</span>
          <button onClick={load} style={btnGhost}>Try again</button>
        </div>
      )}
      {rec && !busy && (
        <>
          {rec.next_session_focus && <p style={{ lineHeight: 1.6, margin: '0 0 12px' }}><strong>Focus for next session:</strong> {rec.next_session_focus}</p>}
          <ol style={{ listStyle: 'none', padding: 0, margin: 0 }}>
            {[...rec.recommendations].sort((x, y) => (order[x.priority] ?? 1) - (order[y.priority] ?? 1)).map((r, i) => (
              <li key={i} style={{ borderTop: `1px solid ${C.line}`, padding: '12px 0', lineHeight: 1.55 }}>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'baseline' }}>
                  <strong style={{ fontSize: 15 }}>{i + 1}. {r.title}</strong>
                  <span style={{ fontSize: 12, fontWeight: 600, color: tone[r.priority] || C.ink }}>{label[r.priority] || r.priority}</span>
                </div>
                {r.linked_to && <div style={{ fontSize: 13, color: C.muted }}>{r.linked_to}</div>}
                <div style={{ marginTop: 4 }}>{r.why}</div>
                <div style={{ marginTop: 4 }}><strong>Next step:</strong> {r.action}</div>
                {r.try_saying && <div style={{ marginTop: 4, color: C.muted }}>Try saying: "{r.try_saying}"</div>}
              </li>
            ))}
          </ol>
          <button onClick={load} style={{ ...btnGhost, marginTop: 8 }}>Regenerate</button>
        </>
      )}
    </section>
  );
};
