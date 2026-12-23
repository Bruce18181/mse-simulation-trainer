import { MSE_KEY } from '../siti';
import { C } from '../theme';
import { SCENARIOS } from '../scenarios';

export type Dest = 'learn' | 'practice' | 'formal' | 'performance' | 'history' | 'siti' | `scenario:${string}`;

const ico = { width: 30, height: 30, viewBox: '0 0 24 24', fill: 'none', stroke: C.accent, strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };
const Book = () => <svg {...ico}><path d="M2 5c3-1 6-1 10 1v14c-4-2-7-2-10-1z" /><path d="M22 5c-3-1-6-1-10 1v14c4-2 7-2 10-1z" /></svg>;
const Chat = () => <svg {...ico}><path d="M3 4h11v8H7l-4 3z" /><path d="M10 15h7l4 3V8h-3" /></svg>;
const Clip = () => <svg {...ico}><rect x="5" y="4" width="14" height="17" rx="2" /><rect x="9" y="2.5" width="6" height="3" rx="1" /><path d="m9 13 2 2 4-4" /></svg>;
const Bars = () => <svg {...ico}><path d="M6 20v-6M12 20V6M18 20v-9" strokeWidth="3.4" /></svg>;
const Clock = () => <svg {...ico}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 3" /></svg>;
const Folder = () => <svg {...ico}><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /></svg>;

const steps = (): number => {
  try {
    const p = JSON.parse(localStorage.getItem('mse-self-learning-v1') || '{}');
    return Object.values(p).reduce((s: number, v: any) => s + (v?.read ? 1 : 0) + (v?.level != null ? 1 : 0) + (v?.applied ? 1 : 0), 0) as number;
  } catch { return 0; }
};

const items: { id: Dest; title: string; text: string; cta: string; Icon: () => JSX.Element; primary: boolean }[] = [
  { id: 'learn', title: 'Self-learning', text: 'MSE concepts, examples and guided lessons', cta: 'Explore', Icon: Book, primary: true },
  { id: 'practice', title: 'AI patient practice', text: 'Coached interview with Mdm Siti, the main practice scenario', cta: 'Practise', Icon: Chat, primary: true },
  { id: 'formal', title: 'Competency assessment', text: 'Formal interview with an unseen assessment patient and structured MSE submission, with preceptor sign-off', cta: 'Begin', Icon: Clip, primary: false },
  { id: 'performance', title: 'My performance', text: 'Topic confidence, quiz scores and learning gaps', cta: 'Review', Icon: Bars, primary: false },
  { id: 'history', title: 'My history', text: 'Every quiz, practice session and formal assessment you have completed', cta: 'View history', Icon: Clock, primary: false },
];

export const Home = ({ go }: { go: (d: Dest) => void }) => {
  const done = steps(); const total = MSE_KEY.length * 3;
  const modules = Math.floor(done / 3);
  return (
    <div style={{ maxWidth: 900 }}>
      <h1 style={{ fontFamily: C.serif, fontSize: 'clamp(26px, 4vw, 34px)', margin: '6px 0 6px', fontWeight: 600 }}>Your MSE learning journey</h1>
      <p style={{ margin: '0 0 18px', color: C.muted, fontSize: 16, lineHeight: 1.6 }}>Learn, practise with simulated psychiatric patients, and prepare for competency assessment.</p>

      <div style={{ marginBottom: 26 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginBottom: 4 }}>
          <Folder />
          <h2 style={{ fontFamily: C.serif, fontSize: 24, margin: 0, fontWeight: 600 }}>Scenarios</h2>
        </div>
        <p style={{ margin: '4px 0 16px', color: C.muted, fontSize: 15, lineHeight: 1.6, maxWidth: 760 }}>
          Mdm Siti is the main scenario for MSE practice and competency assessment, with {SCENARIOS.length} further
          AI standardised-patient cases for extra practice, spanning adult, child, older-adult and forensic
          presentations. Each case ends with an evaluation of your interview and documentation.
        </p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))', gap: 12 }}>
          <div style={{ border: `1px solid ${C.accent}`, borderRadius: 10, padding: '14px 16px', background: '#fff', display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
              <div style={{ fontSize: 15, fontWeight: 600 }}>Mdm Siti, 30</div>
              <span style={{ fontSize: 11, fontWeight: 600, color: '#fff', background: C.accent, borderRadius: 999, padding: '2px 8px' }}>Main scenario</span>
            </div>
            <div style={{ fontSize: 13, color: C.muted, lineHeight: 1.5, flex: 1 }}>Inpatient ward admission assessment for an acute schizophrenia relapse, one of several standardised-patient cases available for coached practice. Formal competency assessment uses separate patients that do not appear in practice.</div>
            <button onClick={() => go('siti')} style={{ alignSelf: 'flex-start', marginTop: 4, background: 'none', border: 'none', padding: 0, color: C.accent, textDecoration: 'underline', cursor: 'pointer', fontSize: 14 }}>
              Open scenario
            </button>
          </div>
          {SCENARIOS.map(s => (
            <div key={s.id} style={{ border: `1px solid ${C.line}`, borderRadius: 10, padding: '14px 16px', background: '#fff', display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ fontSize: 15, fontWeight: 600 }}>{s.patient.split(',')[0]}, {s.age}</div>
              <div style={{ fontSize: 13, color: C.muted, lineHeight: 1.5, flex: 1 }}>{s.summary}</div>
              <button onClick={() => go(`scenario:${s.id}`)} style={{ alignSelf: 'flex-start', marginTop: 4, background: 'none', border: 'none', padding: 0, color: C.accent, textDecoration: 'underline', cursor: 'pointer', fontSize: 14 }}>
                Open scenario
              </button>
            </div>
          ))}
        </div>
      </div>

      <div style={{ borderTop: `1px solid ${C.line}`, borderBottom: `1px solid ${C.line}`, padding: '12px 0', marginBottom: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, color: C.muted, gap: 10, flexWrap: 'wrap' }}>
          <span>Learning progress</span><span>{modules} of {MSE_KEY.length} modules · {done} of {total} steps</span>
        </div>
        <div style={{ height: 8, background: C.line, borderRadius: 4, marginTop: 8 }}>
          <div style={{ height: 8, width: `${(done / total) * 100}%`, background: C.accent, borderRadius: 4 }} />
        </div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 240px), 1fr))', gap: 14 }}>
        {items.map(({ id, title, text, cta, Icon, primary }) => (
          <div key={id} style={{ border: `1px solid ${C.line}`, borderRadius: 14, padding: 20, background: '#fff', display: 'flex', flexDirection: 'column', gap: 8 }}>
            <Icon />
            <h2 style={{ margin: '4px 0 0', fontSize: 21, fontFamily: C.serif }}>{title}</h2>
            <p style={{ margin: 0, color: C.muted, lineHeight: 1.55, flex: 1 }}>{text}</p>
            <button onClick={() => go(id)} style={{ marginTop: 8, border: 'none', borderRadius: 999, padding: '11px 18px', fontSize: 16, cursor: 'pointer', background: primary ? C.ink : '#55605b', color: '#fff' }}>{cta}</button>
          </div>
        ))}
      </div>
      <p style={{ margin: '16px 0 0', color: C.muted, fontSize: 13, lineHeight: 1.5 }}>
        "AI patient practice" opens Mdm Siti first; switch to any of the other standardised-patient cases from
        within that screen. "Competency assessment" assigns an assessment patient who never appears in practice.
        The {SCENARIOS.length} cases in the Scenarios list use a separate, simpler rubric evaluation.
      </p>
    </div>
  );
};
