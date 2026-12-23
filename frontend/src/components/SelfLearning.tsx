import { useMemo, useState } from 'react';
import { aiClient } from '../apiClient';
import { MSE_GUIDE } from '../mseGuide';
import { MSE_KEY } from '../siti';
import { MODEL_ID } from '../scenario';
import { errText } from '../ai';
import { C } from '../theme';
import { btnGhost } from './EvaluationView';
import { saveModuleProgress } from '../storage';

const KEY = 'mse-self-learning-v1';
type Prog = Record<string, { read?: boolean; level?: number; applied?: boolean }>;
const loadProg = (): Prog => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } };

const norm = (s: string) => s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z ]/g, '');
const guideFor = (name: string) => {
  const n = norm(name);
  return MSE_GUIDE.find(g => norm(g.name) === n) || MSE_GUIDE.find(g => n.includes(norm(g.name).split(' ')[0]) || norm(g.name).includes(n.split(' ')[0]));
};
const example = (s: string) => {
  const i = s.search(/example:/i);
  return (i >= 0 ? s.slice(i + 8) : s).trim().replace(/\s+/g, ' ');
};
const descriptor = (s: string) => s.split(/example:/i)[0].trim().replace(/\s+/g, ' ');
const shuffle = <T,>(a: T[], seed: number) => a.map((v, i) => ({ v, k: Math.sin(seed * 31 + i * 7) })).sort((x, y) => x.k - y.k).map(x => x.v);
const levels = ['Level 1 Developing', 'Level 2 Competent', 'Level 3 Exemplary'];

export const SelfLearning = ({ participant = '' }: { participant?: string }) => {
  const [prog, setProg] = useState<Prog>(loadProg);
  const [openId, setOpenId] = useState<string | null>(null);
  const save = (id: string, patch: Prog[string]) => {
    setProg(p => { const n = { ...p, [id]: { ...p[id], ...patch } }; localStorage.setItem(KEY, JSON.stringify(n)); return n; });
    saveModuleProgress(participant, id, patch).catch(() => { /* non-fatal: history record only */ });
  };
  const done = (id: string) => { const p = prog[id] || {}; return (p.read ? 1 : 0) + (p.level != null ? 1 : 0) + (p.applied ? 1 : 0); };
  const total = MSE_KEY.reduce((s, k) => s + done(k.id), 0);
  const mod = MSE_KEY.find(k => k.id === openId);

  if (mod) return <Module k={mod} prog={prog[mod.id] || {}} save={p => save(mod.id, p)} onBack={() => setOpenId(null)}
    onNext={() => { const i = MSE_KEY.findIndex(k => k.id === mod.id); setOpenId(MSE_KEY[i + 1]?.id || null); }} />;

  return (
    <div>
      <h1 style={{ fontFamily: C.serif, fontSize: 'clamp(24px, 3vw, 30px)', margin: '4px 0 6px', fontWeight: 600 }}>Self-learning: the mental state examination</h1>
      <p style={{ margin: '0 0 6px', color: C.muted, lineHeight: 1.6, maxWidth: 760 }}>One module per MSE domain, built from the MSE Guide and the schizophrenia rubric descriptors. Each module has three steps: learn, recognise the level, and write your own finding.</p>
      <p style={{ margin: '0 0 6px', fontSize: 13, color: C.warn, lineHeight: 1.5, maxWidth: 760 }}>Formative learning only. Hints, explanations and unlimited retries are available, and nothing here counts toward formal competency, which is assessed separately in the formal competency assessment with preceptor sign-off.</p>
      <div style={{ margin: '10px 0 16px', maxWidth: 420 }}>
        <div style={{ fontSize: 13, color: C.muted }}>Overall progress: {total} of {MSE_KEY.length * 3} steps</div>
        <div style={{ height: 6, background: C.line, marginTop: 4 }}><div style={{ height: 6, width: `${(total / (MSE_KEY.length * 3)) * 100}%`, background: C.accent }} /></div>
      </div>
      <ol style={{ listStyle: 'none', padding: 0, margin: 0, borderTop: `1px solid ${C.line}` }}>
        {MSE_KEY.map((k, i) => (
          <li key={k.id} style={{ borderBottom: `1px solid ${C.line}`, padding: '12px 0', display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap' }}>
            <span style={{ fontFamily: C.serif, fontSize: 20, width: 30, color: C.muted }}>{i + 1}</span>
            <div style={{ flex: '1 1 240px', minWidth: 0 }}>
              <div style={{ fontWeight: 600 }}>{k.name}</div>
              <div style={{ fontSize: 13, color: C.muted }}>{done(k.id) === 3 ? 'Completed' : `${done(k.id)} of 3 steps`}{prog[k.id]?.level != null ? ` · level check ${prog[k.id]!.level}/3` : ''}</div>
            </div>
            <button onClick={() => setOpenId(k.id)} style={btnGhost}>{done(k.id) === 0 ? 'Start' : done(k.id) === 3 ? 'Review' : 'Continue'}</button>
          </li>
        ))}
      </ol>
      {total > 0 && <button onClick={() => { localStorage.removeItem(KEY); setProg({}); }} style={{ ...btnGhost, marginTop: 14 }}>Reset progress</button>}
    </div>
  );
};

const Module = ({ k, prog, save, onBack, onNext }: { k: typeof MSE_KEY[number]; prog: Prog[string]; save: (p: Prog[string]) => void; onBack: () => void; onNext: () => void }) => {
  const [step, setStep] = useState(0);
  const g = guideFor(k.name);
  const steps = ['Learn', 'Recognise the level', 'Apply'];
  return (
    <div style={{ maxWidth: 860 }}>
      <button onClick={onBack} style={{ background: 'none', border: 'none', color: C.accent, textDecoration: 'underline', cursor: 'pointer', padding: 0, fontSize: 14 }}>All modules</button>
      <h1 style={{ fontFamily: C.serif, fontSize: 26, margin: '8px 0 10px', fontWeight: 600 }}>{k.name}</h1>
      <div role="tablist" style={{ display: 'flex', gap: 4, borderBottom: `1px solid ${C.line}`, marginBottom: 16, overflowX: 'auto' }}>
        {steps.map((s, i) => {
          const ok = i === 0 ? prog.read : i === 1 ? prog.level != null : prog.applied;
          return <button key={s} role="tab" aria-selected={step === i} onClick={() => setStep(i)}
            style={{ background: 'none', border: 'none', borderBottom: `3px solid ${step === i ? C.accent : 'transparent'}`, padding: '8px 12px', cursor: 'pointer', color: step === i ? C.ink : C.muted, fontWeight: step === i ? 600 : 400, fontSize: 14, whiteSpace: 'nowrap', marginBottom: -1 }}>
            {i + 1}. {s}{ok ? ' (done)' : ''}</button>;
        })}
      </div>
      {step === 0 && <LearnStep k={k} text={g?.text} onDone={() => { save({ read: true }); setStep(1); }} />}
      {step === 1 && <LevelStep k={k} best={prog.level} onScore={n => save({ level: Math.max(n, prog.level ?? 0) })} onNext={() => setStep(2)} />}
      {step === 2 && <ApplyStep k={k} onDone={() => save({ applied: true })} onNext={onNext} />}
    </div>
  );
};

const LearnStep = ({ k, text, onDone }: { k: typeof MSE_KEY[number]; text?: string; onDone: () => void }) => {
  const [show, setShow] = useState(false);
  return (
    <div style={{ lineHeight: 1.65 }}>
      <h2 style={{ fontFamily: C.serif, fontSize: 18, margin: '0 0 6px' }}>What to assess</h2>
      <p style={{ margin: '0 0 14px' }}>{text || descriptor(k.l2)}</p>
      <h2 style={{ fontFamily: C.serif, fontSize: 18, margin: '0 0 6px' }}>What good documentation looks like</h2>
      <p style={{ margin: '0 0 14px' }}>{descriptor(k.l3)}</p>
      <h2 style={{ fontFamily: C.serif, fontSize: 18, margin: '0 0 6px' }}>In the Mdm Siti case</h2>
      {show ? <p style={{ margin: '0 0 14px', borderLeft: `3px solid ${C.accent}`, paddingLeft: 12 }}>{k.reference}</p>
        : <button onClick={() => setShow(true)} style={{ ...btnGhost, marginBottom: 14 }}>Predict first, then reveal the reference finding</button>}
      <div><button onClick={onDone} style={{ ...btnGhost, background: C.accent, color: '#fff', borderColor: C.accent }}>Mark as read and continue</button></div>
    </div>
  );
};

const LevelStep = ({ k, best, onScore, onNext }: { k: typeof MSE_KEY[number]; best?: number; onScore: (n: number) => void; onNext: () => void }) => {
  const cards = useMemo(() => shuffle([k.l1, k.l2, k.l3].map((t, lv) => ({ lv, text: example(t) })), k.id.length), [k]);
  const [pick, setPick] = useState<Record<number, number>>({});
  const [checked, setChecked] = useState(false);
  const [hint, setHint] = useState(false);
  const score = cards.filter((c, i) => pick[i] === c.lv).length;
  return (
    <div>
      <p style={{ margin: '0 0 12px', lineHeight: 1.6 }}>Three nurses documented this domain. Assign each example to its rubric level.{best != null ? ` Your best: ${best}/3.` : ''}</p>
      {!checked && (hint
        ? <p style={{ margin: '0 0 12px', fontSize: 14, lineHeight: 1.55, borderLeft: `3px solid ${C.accent}`, paddingLeft: 12 }}>Hint: Level 1 gives basic labels only. Level 2 describes specific observed cues systematically. Level 3 also interprets them, linking findings to mental state, risk or likely diagnosis.</p>
        : <button onClick={() => setHint(true)} style={{ ...btnGhost, marginBottom: 12, fontSize: 13 }}>Show a hint</button>)}
      {cards.map((c, i) => (
        <div key={i} style={{ borderTop: `1px solid ${C.line}`, padding: '12px 0' }}>
          <p style={{ margin: '0 0 8px', lineHeight: 1.6 }}>"{c.text}"</p>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {levels.map((l, lv) => {
              const sel = pick[i] === lv; const right = checked && c.lv === lv; const wrong = checked && sel && c.lv !== lv;
              return <button key={l} disabled={checked} onClick={() => setPick(p => ({ ...p, [i]: lv }))}
                style={{ ...btnGhost, fontSize: 13, borderColor: right ? C.good : wrong ? C.bad : sel ? C.accent : C.line, color: right ? C.good : wrong ? C.bad : C.ink, fontWeight: sel || right ? 600 : 400 }}>{l}</button>;
            })}
          </div>
          {checked && <p style={{ margin: '8px 0 0', fontSize: 14, color: C.muted, lineHeight: 1.55 }}>{levels[c.lv]}: {descriptor([k.l1, k.l2, k.l3][c.lv])}</p>}
        </div>
      ))}
      <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', marginTop: 12 }}>
        {!checked ? <button disabled={Object.keys(pick).length < 3} onClick={() => { setChecked(true); onScore(score); }} style={{ ...btnGhost, background: C.accent, color: '#fff', borderColor: C.accent, opacity: Object.keys(pick).length < 3 ? 0.5 : 1 }}>Check answers</button>
          : <><strong>{score} of 3 correct</strong><button onClick={() => { setPick({}); setChecked(false); }} style={btnGhost}>Try again</button><button onClick={onNext} style={btnGhost}>Continue to apply</button></>}
      </div>
    </div>
  );
};

const ApplyStep = ({ k, onDone, onNext }: { k: typeof MSE_KEY[number]; onDone: () => void; onNext: () => void }) => {
  const [txt, setTxt] = useState('');
  const [fb, setFb] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true); setErr(''); setFb('');
    try {
      const prompt = `MSE domain: ${k.name}\nReference findings for this patient: ${k.reference}\nLevel 1: ${k.l1}\nLevel 2: ${k.l2}\nLevel 3: ${k.l3}\n\nLearner's documentation:\n${txt}\n\nIn under 150 words: state the level reached (1, 2 or 3) on the first line as "Level: N", then what was done well, what is missing or inaccurate, and one rewritten sentence showing the next level. Plain text, no markdown.`;
      const r = await aiClient.prompt(MODEL_ID, prompt, 'You are a supportive mental health nursing educator marking against the rubric.');
      const t = String((r as any)?.content?.map?.((b: any) => b.text || '').join('') ?? (r as any)?.text ?? r ?? '').trim();
      if (!t) throw new Error('No feedback was returned. Please try again.');
      setFb(t); onDone();
    } catch (e) { setErr(errText(e)); } finally { setBusy(false); }
  };
  return (
    <div>
      <p style={{ margin: '0 0 6px', lineHeight: 1.6 }}>Using the reference finding for Mdm Siti, write how you would document <strong>{k.name.toLowerCase()}</strong>. Aim for level 3: describe, then interpret.</p>
      <p style={{ margin: '0 0 10px', fontSize: 14, color: C.muted, lineHeight: 1.55 }}>Findings: {k.reference}</p>
      <label htmlFor="apply" style={{ fontSize: 13, fontWeight: 600 }}>Your documentation</label>
      <textarea id="apply" value={txt} onChange={e => setTxt(e.target.value)} rows={5} style={{ display: 'block', width: '100%', boxSizing: 'border-box', marginTop: 4, padding: 10, fontFamily: C.sans, fontSize: 15, border: `1px solid ${C.line}`, background: '#fff', color: C.ink }} />
      <div style={{ display: 'flex', gap: 10, marginTop: 10, flexWrap: 'wrap' }}>
        <button disabled={busy || txt.trim().length < 15} onClick={submit} style={{ ...btnGhost, background: C.accent, color: '#fff', borderColor: C.accent, opacity: busy || txt.trim().length < 15 ? 0.5 : 1 }}>{busy ? 'Marking…' : 'Get feedback'}</button>
        {fb && <button onClick={onNext} style={btnGhost}>Next module</button>}
      </div>
      {err && <p style={{ color: C.bad }}>{err}</p>}
      {fb && <div style={{ marginTop: 14, borderLeft: `3px solid ${C.accent}`, paddingLeft: 12, whiteSpace: 'pre-wrap', lineHeight: 1.6 }}>{fb}</div>}
    </div>
  );
};
