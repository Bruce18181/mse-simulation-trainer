import { useEffect, useRef, useState } from 'react';
import { patientReply, errText, repliesAreStuck, guidedPrompts, scenarioCoach, type Msg } from '../ai';
import { C } from '../theme';
import { useDictation, speak, stopSpeaking } from '../useVoice';
import type { Scenario } from '../scenarios';

interface Props {
  scenario: Scenario;
  msgs: Msg[];
  setMsgs: (m: Msg[]) => void;
  notes: string;
  setNotes: (s: string) => void;
  onEvaluate: () => void;
  evaluating: boolean;
  evalError: string;
  onReset: () => void;
}

const firstName = (patient: string) => patient.split(',')[0].trim().split(' ').pop() || patient;

const Bubble = ({ role, text, patientName }: Msg & { patientName: string }) => {
  const parts = text.split(/(\*[^*]+\*)/g);
  return (
    <div style={{ alignSelf: role === 'nurse' ? 'flex-end' : 'flex-start', maxWidth: '85%' }}>
      <div style={{ fontSize: 12, color: C.muted, marginBottom: 2, textAlign: role === 'nurse' ? 'right' : 'left' }}>{role === 'nurse' ? 'You (nurse)' : patientName}</div>
      <div style={{ background: role === 'nurse' ? C.nurse : '#fff', border: `1px solid ${C.line}`, borderRadius: 8, padding: '8px 12px', lineHeight: 1.5, fontSize: 15, whiteSpace: 'pre-wrap' }}>
        {parts.map((p, i) => p.startsWith('*') && p.endsWith('*') ? <em key={i} style={{ color: C.muted }}>{p.slice(1, -1)}</em> : <span key={i}>{p}</span>)}
      </div>
    </div>
  );
};

export const Interview = ({ scenario, msgs, setMsgs, notes, setNotes, onEvaluate, evaluating, evalError, onReset }: Props) => {
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [readAloud, setReadAloud] = useState(true);
  const [guided, setGuided] = useState<string[] | null>(null);
  const [coach, setCoach] = useState('');
  const [coachBusy, setCoachBusy] = useState(false);
  const [domainNotes, setDomainNotes] = useState<Record<string, string>>({});
  const baseRef = useRef('');
  const endRef = useRef<HTMLDivElement>(null);
  const patientName = firstName(scenario.patient);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }, [msgs, busy]);
  useEffect(() => () => stopSpeaking(), []);
  useEffect(() => { if (msgs.length === 0) { setGuided(null); setCoach(''); setDomainNotes({}); } }, [msgs.length]);

  // Combine the per-domain boxes into one documented-findings string, the same way the
  // Mdm Siti roster's MSE notes panel does, so both rosters share the same documentation
  // structure (one labelled box per MSE/rubric domain) even though this roster's evaluate()
  // call still just takes a single joined string.
  const combinedNotes = scenario.rubric.map(d => domainNotes[d.id]?.trim() ? `${d.name}: ${domainNotes[d.id].trim()}` : '').filter(Boolean).join('\n');
  useEffect(() => { setNotes(combinedNotes); }, [combinedNotes]);
  const updateDomainNote = (id: string, value: string) => setDomainNotes(prev => ({ ...prev, [id]: value }));

  const getCoach = async () => {
    setCoachBusy(true);
    try { setCoach(await scenarioCoach(msgs, scenario)); } catch (e) { setCoach(errText(e)); } finally { setCoachBusy(false); }
  };

  const voice = useDictation((fin, interim) => {
    setInput([baseRef.current, fin, interim].filter(Boolean).join(' '));
  });
  const toggleMic = () => {
    if (voice.listening) { voice.stop(); return; }
    stopSpeaking();
    baseRef.current = input.trim();
    voice.start();
  };

  const send = async () => {
    if (voice.listening) voice.stop();
    const t = input.trim();
    if (!t || busy) return;
    const next: Msg[] = [...msgs, { role: 'nurse', text: t }];
    setMsgs(next); setInput(''); baseRef.current = ''; setErr(''); setBusy(true);
    try {
      const r = await patientReply(next, scenario);
      const withReply = [...next, { role: 'patient' as const, text: r }];
      setMsgs(withReply);
      setGuided(repliesAreStuck(withReply) ? guidedPrompts(scenario.rubric, withReply) : null);
      if (readAloud) speak(r, { female: scenario.kind === 'adult_female' || scenario.kind === 'child_female' });
    } catch (e) { setErr(errText(e)); }
    finally { setBusy(false); }
  };

  const nurseTurns = msgs.filter(m => m.role === 'nurse').length;

  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24 }}>
      <section style={{ flex: '2 1 380px', minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        <h2 style={{ fontFamily: C.serif, fontSize: 20, margin: '0 0 8px' }}>Interview</h2>
        <div style={{ border: `1px solid ${C.line}`, background: '#f4f5f1', borderRadius: 6, padding: 12, height: 440, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 12 }}>
          <Bubble role="patient" text={scenario.opening} patientName={patientName} />
          {msgs.map((m, i) => <Bubble key={i} {...m} patientName={patientName} />)}
          {busy && <div style={{ color: C.muted, fontSize: 14 }}>{patientName} is responding...</div>}
          <div ref={endRef} />
        </div>
        {err && <div role="alert" style={{ color: C.bad, fontSize: 14, marginTop: 6 }}>{err} <button onClick={() => { setErr(''); }} style={{ ...link }}>Dismiss</button></div>}
        <label htmlFor="say" style={{ fontSize: 13, color: C.muted, marginTop: 10 }}>What you say or do</label>
        <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
          <input id="say" value={input} onChange={e => setInput(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') send(); }}
            placeholder={`e.g. Hi, my name is Sam, I'm one of the nurses here...`} disabled={busy}
            style={{ flex: 1, minWidth: 0, padding: '9px 12px', fontSize: 15, border: `1px solid ${C.muted}`, borderRadius: 4, fontFamily: C.sans }} />
          <button onClick={toggleMic} disabled={busy || !voice.supported} aria-pressed={voice.listening}
            aria-label={voice.listening ? 'Stop voice input' : 'Speak your response'}
            title={voice.supported ? (voice.listening ? 'Stop listening' : 'Speak your response') : 'Voice input is not supported in this browser'}
            style={{ ...btn, background: voice.listening ? C.bad : '#fff', color: voice.listening ? '#fff' : C.accent, border: `1px solid ${voice.listening ? C.bad : C.accent}`, padding: '9px 12px', display: 'flex', alignItems: 'center', gap: 6, opacity: busy || !voice.supported ? 0.6 : 1 }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0" /><line x1="12" y1="18" x2="12" y2="21" />
            </svg>
            {voice.listening ? 'Stop' : 'Speak'}
          </button>
          <button onClick={send} disabled={busy || !input.trim()} style={{ ...btn, opacity: busy || !input.trim() ? 0.6 : 1 }}>Send</button>
        </div>
        {input.trim() && !voice.listening && <div style={{ fontSize: 12, color: C.muted, marginTop: 4 }}>Check the text above before sending — dictation can mishear names and numbers.</div>}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'center', marginTop: 6, fontSize: 13, color: C.muted }}>
          {voice.listening && <span role="status" style={{ color: C.bad }}>Listening. Speak, then press Send.</span>}
          <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
            <input type="checkbox" checked={readAloud} onChange={e => { setReadAloud(e.target.checked); if (!e.target.checked) stopSpeaking(); }} />
            Read {patientName}'s replies aloud
          </label>
        </div>
        {voice.error && <div role="alert" style={{ color: C.bad, fontSize: 14, marginTop: 4 }}>{voice.error} <button onClick={voice.clearError} style={link}>Dismiss</button></div>}
        <div style={{ marginTop: 14, borderTop: `1px solid ${C.line}`, paddingTop: 10 }}>
          <button onClick={getCoach} disabled={coachBusy || !msgs.length} style={{ ...link, opacity: coachBusy || !msgs.length ? 0.6 : 1 }}>{coachBusy ? 'Coach is reviewing...' : 'Ask the coach for feedback so far'}</button>
          {coach && <p style={{ fontSize: 14, lineHeight: 1.6, whiteSpace: 'pre-wrap', margin: '8px 0 0', borderLeft: `3px solid ${C.accent}`, paddingLeft: 12 }}>{coach}</p>}
          {guided && (
            <div role="status" style={{ marginTop: 12, background: '#fff', border: `1px solid ${C.accent}`, borderRadius: 8, padding: '10px 14px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
                <div style={{ fontSize: 14, fontWeight: 600, color: C.ink }}>{patientName}'s last few replies have been similar — try asking about:</div>
                <button onClick={() => setGuided(null)} style={{ ...link, fontSize: 12, flexShrink: 0 }}>Dismiss</button>
              </div>
              <ul style={{ margin: '8px 0 0', paddingLeft: 20, fontSize: 14, lineHeight: 1.6 }}>
                {guided.map((g, i) => <li key={i}>{g}</li>)}
              </ul>
            </div>
          )}
        </div>
      </section>
      <section style={{ flex: '1 1 280px', minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        <h2 style={{ fontFamily: C.serif, fontSize: 20, margin: '0 0 8px' }}>Your MSE notes</h2>
        <div style={{ fontSize: 13, color: C.muted, marginBottom: 8, lineHeight: 1.5 }}>Document your findings for each domain. Write "not assessed" where you did not assess.</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 470, overflowY: 'auto', paddingRight: 4 }}>
          {scenario.rubric.map(d => (
            <label key={d.id} style={{ fontSize: 13, fontWeight: 600, display: 'flex', flexDirection: 'column', gap: 3 }}>{d.name}
              <textarea rows={2} value={domainNotes[d.id] || ''} onChange={e => updateDomainNote(d.id, e.target.value)}
                style={{ padding: 8, fontSize: 14, fontWeight: 400, lineHeight: 1.4, border: `1px solid ${C.muted}`, borderRadius: 4, fontFamily: C.sans, resize: 'vertical' }} />
            </label>
          ))}
        </div>
        <button onClick={onEvaluate} disabled={evaluating || nurseTurns === 0} style={{ ...btn, marginTop: 12, opacity: evaluating || nurseTurns === 0 ? 0.6 : 1 }}>
          {evaluating ? 'Evaluating the conversation...' : 'Submit for rubric evaluation'}
        </button>
        {nurseTurns === 0 && <span style={{ fontSize: 13, color: C.muted, marginTop: 6 }}>Start the interview to enable evaluation.</span>}
        {evalError && <div role="alert" style={{ color: C.bad, fontSize: 14, marginTop: 6 }}>{evalError}</div>}
        {msgs.length > 0 && <button onClick={onReset} style={{ ...link, marginTop: 10, alignSelf: 'flex-start' }}>Restart scenario</button>}
      </section>
    </div>
  );
};

export const btn: React.CSSProperties = { background: C.accent, color: '#fff', border: 'none', padding: '9px 16px', borderRadius: 4, cursor: 'pointer', fontSize: 15 };
const link: React.CSSProperties = { background: 'none', border: 'none', color: C.accent, textDecoration: 'underline', cursor: 'pointer', fontSize: 14, padding: 0 };
