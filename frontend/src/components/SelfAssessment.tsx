import { useState } from 'react';
import { aiClient, defineTool } from '../apiClient';
import { MODEL_ID } from '../scenario';
import { errText } from '../ai';
import { C } from '../theme';
import { saveQuizAttempt } from '../storage';

export const TOPICS = [
  { id: 'mse', name: 'Mental state examination', blurb: 'Domains, terminology and documentation' },
  { id: 'risk', name: 'Suicide and self-harm risk', blurb: 'Risk and protective factors, safety planning' },
  { id: 'psychosis', name: 'Psychosis and schizophrenia', blurb: 'Positive and negative symptoms, early warning signs' },
  { id: 'mood', name: 'Depression and bipolar disorder', blurb: 'Presentation, mania, lithium monitoring' },
  { id: 'anxiety', name: 'Anxiety and trauma', blurb: 'Panic, GAD, PTSD, grounding techniques' },
  { id: 'pharm', name: 'Psychopharmacology', blurb: 'Antipsychotics, antidepressants, side effects, NMS, serotonin syndrome' },
  { id: 'deesc', name: 'De-escalation and aggression', blurb: 'Early signs, verbal de-escalation, least restrictive practice' },
  { id: 'substance', name: 'Substance use and withdrawal', blurb: 'Alcohol withdrawal, CIWA, opioid and cannabis use' },
  { id: 'delirium', name: 'Delirium and dementia', blurb: 'Differentiating features, assessment tools' },
  { id: 'law', name: 'Mental health law and ethics', blurb: 'Capacity, consent, involuntary admission, confidentiality' },
  { id: 'comms', name: 'Therapeutic communication', blurb: 'Rapport, active listening, responding to delusions' },
  { id: 'eating', name: 'Eating disorders', blurb: 'Medical risk, refeeding syndrome, nursing care' },
];

interface Q { question: string; options: string[]; answer: number; explanation: string }
type Level = 'Foundation' | 'Intermediate' | 'Advanced';
interface Record_ { confidence?: number; best?: number; last?: number; attempts?: number; date?: string }
const KEY = 'mse-selfassess-v1';
const load = (): Record<string, Record_> => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { return {}; } };

const quizTool = defineTool('submit_quiz', 'Submit the multiple choice quiz', {
  type: 'object',
  properties: {
    questions: {
      type: 'array', minItems: 5, maxItems: 5,
      items: {
        type: 'object',
        properties: {
          question: { type: 'string' },
          options: { type: 'array', items: { type: 'string' }, minItems: 4, maxItems: 4 },
          answer: { type: 'integer', minimum: 0, maximum: 3, description: 'Index of the correct option' },
          explanation: { type: 'string', description: 'Two sentences explaining the correct answer and why distractors are wrong' },
        },
        required: ['question', 'options', 'answer', 'explanation'],
      },
    },
  },
  required: ['questions'],
});

async function makeQuiz(topic: string, level: Level): Promise<Q[]> {
  const resp: any = await aiClient.invoke({
    modelId: MODEL_ID,
    systemPrompt: 'You are a mental health nursing educator writing self-assessment questions for registered nurses. Questions must be clinically accurate, scenario-based where possible, follow widely accepted international guidance, and avoid country-specific legal detail unless phrased generally. Vary the position of the correct answer.',
    messages: [{ role: 'user', content: [{ text: `Write 5 ${level.toLowerCase()} level multiple choice questions on: ${topic}. Seed ${Math.random().toString(36).slice(2, 8)} (vary the questions). Then call submit_quiz.` }] }],
    tools: [quizTool],
    inferenceConfig: { maxTokens: 3000 },
  } as any);
  if (resp?.stopReason !== 'tool_use') throw new Error('The quiz could not be generated. Please try again.');
  const b = resp.content.find((x: any) => 'toolUse' in x);
  const input = b?.toolUse?.input;
  const data = typeof input === 'string' ? JSON.parse(input) : input;
  const qs = (data?.questions || []).filter((q: Q) => q?.options?.length === 4 && q.answer >= 0 && q.answer < 4);
  if (!qs.length) throw new Error('The quiz came back empty. Please try again.');
  return qs;
}

export const SelfAssessment = ({ participant = '' }: { participant?: string }) => {
  const [rec, setRec] = useState<Record<string, Record_>>(load);
  const [topicId, setTopicId] = useState<string | null>(null);
  const [level, setLevel] = useState<Level>('Intermediate');
  const [qs, setQs] = useState<Q[] | null>(null);
  const [picks, setPicks] = useState<Record<number, number>>({});
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const persist = (next: Record<string, Record_>) => { setRec(next); try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* ignore */ } };
  const setConf = (id: string, v: number) => persist({ ...rec, [id]: { ...rec[id], confidence: v } });
  const topic = TOPICS.find(t => t.id === topicId);

  const start = async (id: string) => {
    const t = TOPICS.find(x => x.id === id); if (!t) return;
    setTopicId(id); setQs(null); setPicks({}); setDone(false); setErr(''); setBusy(true);
    try { setQs(await makeQuiz(`${t.name} (${t.blurb})`, level)); } catch (e) { setErr(errText(e)); } finally { setBusy(false); }
  };
  const submit = () => {
    if (!qs || !topicId) return;
    const correct = qs.filter((q, i) => picks[i] === q.answer).length;
    const score = Math.round((correct / qs.length) * 100);
    const r = rec[topicId] || {};
    persist({ ...rec, [topicId]: { ...r, last: score, best: Math.max(r.best ?? 0, score), attempts: (r.attempts ?? 0) + 1, date: new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) } });
    setDone(true);
    const t = TOPICS.find(x => x.id === topicId);
    saveQuizAttempt({ participant, topicId, topicName: t?.name || topicId, level, score, correct, total: qs.length, date: new Date().toISOString() }).catch(() => { /* non-fatal: history record only */ });
  };

  if (topic) {
    const correct = qs ? qs.filter((q, i) => picks[i] === q.answer).length : 0;
    return (
      <div style={{ maxWidth: 820 }}>
        <button onClick={() => setTopicId(null)} style={link}>All topics</button>
        <h2 style={{ fontFamily: C.serif, fontSize: 24, margin: '8px 0 2px' }}>{topic.name}</h2>
        <p style={{ color: C.muted, margin: '0 0 16px', fontSize: 14 }}>{level} level · 5 questions · {topic.blurb}</p>
        {busy && <p style={{ color: C.muted }}>Preparing your questions...</p>}
        {err && <div role="alert" style={{ color: C.bad }}>{err} <button onClick={() => start(topic.id)} style={link}>Try again</button></div>}
        {qs && qs.map((q, i) => (
          <div key={i} style={{ borderTop: `1px solid ${C.line}`, padding: '14px 0' }}>
            <p style={{ margin: '0 0 8px', lineHeight: 1.55, fontWeight: 600 }}>{i + 1}. {q.question}</p>
            <div role="radiogroup" aria-label={`Question ${i + 1}`} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {q.options.map((o, j) => {
                const chosen = picks[i] === j;
                const right = done && j === q.answer;
                const wrong = done && chosen && j !== q.answer;
                return (
                  <button key={j} role="radio" aria-checked={chosen} disabled={done} onClick={() => setPicks({ ...picks, [i]: j })}
                    style={{ textAlign: 'left', padding: '8px 12px', borderRadius: 4, fontSize: 14, lineHeight: 1.45, cursor: done ? 'default' : 'pointer', color: C.ink,
                      border: `1px solid ${right ? C.good : wrong ? C.bad : chosen ? C.accent : C.line}`,
                      background: right ? '#e8f3ec' : wrong ? '#fbeeee' : chosen ? C.nurse : '#fff' }}>
                    <strong style={{ marginRight: 8 }}>{'ABCD'[j]}</strong>{o}
                    {right && <span style={{ color: C.good, marginLeft: 8, fontWeight: 600 }}>Correct answer</span>}
                    {wrong && <span style={{ color: C.bad, marginLeft: 8, fontWeight: 600 }}>Your answer</span>}
                  </button>
                );
              })}
            </div>
            {done && <p style={{ margin: '8px 0 0', fontSize: 14, color: C.muted, lineHeight: 1.5 }}>{q.explanation}</p>}
          </div>
        ))}
        {qs && (
          <div style={{ borderTop: `1px solid ${C.line}`, paddingTop: 14, display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
            {!done ? (
              <>
                <button onClick={submit} disabled={Object.keys(picks).length < qs.length} style={{ ...primary, opacity: Object.keys(picks).length < qs.length ? 0.6 : 1 }}>Check answers</button>
                <span style={{ fontSize: 13, color: C.muted }}>{Object.keys(picks).length} of {qs.length} answered</span>
              </>
            ) : (
              <>
                <span style={{ fontFamily: C.serif, fontSize: 22 }}>{correct} / {qs.length} correct</span>
                <button onClick={() => start(topic.id)} style={primary}>New set of questions</button>
                <ConfidencePicker value={rec[topic.id]?.confidence} onChange={v => setConf(topic.id, v)} label="Update your confidence" />
              </>
            )}
          </div>
        )}
      </div>
    );
  }

  const rated = TOPICS.filter(t => rec[t.id]?.confidence);
  const attempted = TOPICS.filter(t => rec[t.id]?.attempts);
  return (
    <div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24, alignItems: 'flex-end', justifyContent: 'space-between' }}>
        <div>
          <h2 style={{ fontFamily: C.serif, fontSize: 24, margin: 0 }}>Self-assessment</h2>
          <p style={{ color: C.muted, margin: '4px 0 0', fontSize: 14 }}>
            {attempted.length} of {TOPICS.length} topics attempted · {rated.length} confidence ratings
          </p>
        </div>
        <div>
          <label htmlFor="lvl" style={{ display: 'block', fontSize: 13, color: C.muted, marginBottom: 4 }}>Question level</label>
          <select id="lvl" value={level} onChange={e => setLevel(e.target.value as Level)} style={{ padding: '7px 10px', fontSize: 14, border: `1px solid ${C.muted}`, borderRadius: 4, background: '#fff', color: C.ink }}>
            <option>Foundation</option><option>Intermediate</option><option>Advanced</option>
          </select>
        </div>
      </div>
      <div style={{ overflowX: 'auto', marginTop: 14 }}>
        <table style={{ borderCollapse: 'collapse', width: '100%', minWidth: 680, fontSize: 14 }}>
          <thead>
            <tr style={{ textAlign: 'left', borderBottom: `2px solid ${C.ink}` }}>
              <th style={th}>Topic</th><th style={th}>Your confidence</th><th style={th}>Last score</th><th style={th}>Best</th><th style={th}></th>
            </tr>
          </thead>
          <tbody>
            {TOPICS.map(t => {
              const r = rec[t.id] || {};
              const gap = r.confidence && r.last !== undefined && r.confidence >= 4 && r.last < 60;
              return (
                <tr key={t.id} style={{ borderBottom: `1px solid ${C.line}`, verticalAlign: 'middle' }}>
                  <td style={td}><div style={{ fontWeight: 600 }}>{t.name}</div><div style={{ color: C.muted, fontSize: 13 }}>{t.blurb}</div></td>
                  <td style={td}><ConfidencePicker value={r.confidence} onChange={v => setConf(t.id, v)} /></td>
                  <td style={td}>
                    {r.last !== undefined ? <span style={{ color: r.last >= 80 ? C.good : r.last >= 60 ? C.ink : C.bad, fontWeight: 600 }}>{r.last}%</span> : <span style={{ color: C.muted }}>Not attempted</span>}
                    {r.date && <div style={{ color: C.muted, fontSize: 12 }}>{r.date}</div>}
                    {gap && <div style={{ color: C.warn, fontSize: 12 }}>Confidence higher than score</div>}
                  </td>
                  <td style={td}>{r.best !== undefined ? `${r.best}%` : <span style={{ color: C.muted }}>None yet</span>}</td>
                  <td style={{ ...td, textAlign: 'right' }}><button onClick={() => start(t.id)} style={ghost}>{r.attempts ? 'Retake' : 'Start quiz'}</button></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

const ConfidencePicker = ({ value, onChange, label = 'Confidence' }: { value?: number; onChange: (v: number) => void; label?: string }) => (
  <div role="radiogroup" aria-label={label} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
    {label !== 'Confidence' && <span style={{ fontSize: 13, color: C.muted, marginRight: 4 }}>{label}</span>}
    {[1, 2, 3, 4, 5].map(n => (
      <button key={n} role="radio" aria-checked={value === n} aria-label={`${n} of 5`} onClick={() => onChange(n)}
        title={['Not confident', 'Slightly', 'Moderately', 'Confident', 'Very confident'][n - 1]}
        style={{ width: 28, height: 28, borderRadius: 4, fontSize: 13, cursor: 'pointer', border: `1px solid ${value && n <= value ? C.accent : C.line}`, background: value && n <= value ? C.accent : '#fff', color: value && n <= value ? '#fff' : C.ink }}>{n}</button>
    ))}
  </div>
);

const th: React.CSSProperties = { padding: '8px 10px' };
const td: React.CSSProperties = { padding: '10px' };
const primary: React.CSSProperties = { background: C.accent, color: '#fff', border: 'none', padding: '9px 16px', borderRadius: 4, cursor: 'pointer', fontSize: 15 };
const ghost: React.CSSProperties = { background: 'transparent', border: `1px solid ${C.accent}`, color: C.accent, padding: '7px 12px', borderRadius: 4, cursor: 'pointer', fontSize: 14, whiteSpace: 'nowrap' };
const link: React.CSSProperties = { background: 'none', border: 'none', color: C.accent, textDecoration: 'underline', cursor: 'pointer', fontSize: 14, padding: 0 };
