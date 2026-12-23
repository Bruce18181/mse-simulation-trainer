import { useEffect, useRef, useState } from 'react';
import { SITI_CASES, type SitiCase } from '../siti';
import { FORMAL_CASES, pickFormalCase } from '../formalCases';
import { findCase, isFormalCase } from '../caseRegistry';
import { sitiReply, sitiAssess, sitiCoach, initialState, repliesAreStuck, guidedPrompts, type SitiMsg, type SitiState, type Assessment } from '../sitiAi';
import { errText } from '../ai';
import { C } from '../theme';
import { btn } from './Interview';
import { SitiReport } from './SitiReport';
import { PatientPortrait } from './PatientPortrait';
import { useDictation, speak, stopSpeaking } from '../useVoice';
import { MSE_GUIDE } from '../mseGuide';
import { saveSitiAttempt, listSitiAttempts } from '../storage';
import { SitiDashboard } from './SitiDashboard';

export type Mode = 'practice' | 'formal';
const link: React.CSSProperties = { background: 'none', border: 'none', color: C.accent, textDecoration: 'underline', cursor: 'pointer', fontSize: 14, padding: 0 };
const h2: React.CSSProperties = { fontFamily: C.serif, fontSize: 20, margin: '0 0 8px' };

export const SitiScenario = ({ initialMode = 'practice', initialCaseId = 'siti', participant = '', onMoreScenarios, onGoToSelfLearning }: { initialMode?: Mode; initialCaseId?: string; participant?: string; onMoreScenarios?: () => void; onGoToSelfLearning?: () => void }) => {
  const [mode, setMode] = useState<Mode>(initialMode);
  const [caseId, setCaseId] = useState(initialCaseId);
  const siti: SitiCase = findCase(caseId);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [msgs, setMsgs] = useState<SitiMsg[]>([]);
  const [st, setSt] = useState<SitiState>(initialState());
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [note, setNote] = useState('');
  const [mse, setMse] = useState<Record<string, string>>({});
  const [coach, setCoach] = useState(''); const [coachBusy, setCoachBusy] = useState(false);
  const [guided, setGuided] = useState<string[] | null>(null);
  const [report, setReport] = useState<{ a: Assessment | null; mseText: string; startedAt: string; at: string } | null>(null);
  const [assessing, setAssessing] = useState(false); const [assessErr, setAssessErr] = useState('');
  const [startedAt] = useState(new Date().toISOString());
  const [showReport, setShowReport] = useState(false);
  const [showDashboard, setShowDashboard] = useState(false);
  const [priorAttempts, setPriorAttempts] = useState(0);
  const [learner, setLearner] = useState(participant); const [preceptor, setPreceptor] = useState('');
  const [formalReady, setFormalReady] = useState(false);
  const formal = mode === 'formal';
  const locked = formal && !!report; // formal: single submission, no edits after submit
  const gated = formal && !formalReady;
  // Formal attempts draw one assessment-only patient at random. The draw is remembered per nurse in
  // this browser until they submit, so refreshing the page does not re-draw a different patient.
  const assignKey = (who: string) => `mse-formal-assigned::${(who || '').trim().toLowerCase()}`;
  const beginFormal = () => {
    const key = assignKey(learner);
    let id = localStorage.getItem(key);
    if (!id || !isFormalCase(id)) { id = pickFormalCase().id; localStorage.setItem(key, id); }
    reset(); setCaseId(id); setFormalReady(true);
  };
  const endRef = useRef<HTMLDivElement>(null);
  const [readAloud, setReadAloud] = useState(true);
  const [handsFree, setHandsFree] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const handsFreeRef = useRef(false);
  const baseRef = useRef('');
  useEffect(() => { handsFreeRef.current = handsFree; }, [handsFree]);
  useEffect(() => () => stopSpeaking(), []);
  const voice = useDictation((fin, interim) => setInput([baseRef.current, fin, interim].filter(Boolean).join(' ')));
  const toggleMic = () => {
    if (voice.listening) { voice.stop(); return; }
    stopSpeaking(); setSpeaking(false);
    baseRef.current = input.trim();
    voice.start();
  };
  const toggleHandsFree = () => {
    const on = !handsFree; setHandsFree(on); handsFreeRef.current = on;
    if (on) { setReadAloud(true); if (!voice.listening && !busy) { stopSpeaking(); baseRef.current = input.trim(); voice.start(); } }
    else if (voice.listening) voice.stop();
  };
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }, [msgs, busy]);

  const send = async () => {
    if (voice.listening) voice.stop();
    const t = input.trim(); if (!t || busy || locked || gated) return;
    stopSpeaking();
    const next: SitiMsg[] = [...msgs, { role: 'nurse', text: t, at: new Date().toISOString() }];
    setMsgs(next); setInput(''); baseRef.current = ''; setErr(''); setNote(''); setBusy(true);
    try {
      const r = await sitiReply(siti, next, st);
      setMsgs([...next, r.msg]); setSt(r.state);
      if (r.blocked) setNote(`A reply was replaced because it contained unapproved content (${r.blocked}). Logged for educator review.`);
      if (mode === 'practice') {
        setGuided(repliesAreStuck([...next, r.msg]) ? guidedPrompts(siti, r.state) : null);
      }
      if (readAloud) {
        setSpeaking(true);
        speak(r.msg.text, { female: true, rate: 0.9, pitch: 1.05, onEnd: () => {
          setSpeaking(false);
          if (handsFreeRef.current) { baseRef.current = ''; voice.start(); }
        } });
      } else if (handsFreeRef.current) { voice.start(); }
    } catch (e) { setErr(errText(e)); setMsgs(msgs); setInput(t); }
    finally { setBusy(false); }
  };

  const mseText = siti.mseKey.map(d => mse[d.id]?.trim() ? `${d.name}: ${mse[d.id].trim()}` : '').filter(Boolean).join('\n');
  const submit = async () => {
    setAssessing(true); setAssessErr('');
    try {
      const a = msgs.length ? await sitiAssess(siti, msgs, mseText) : null;
      const at = new Date().toISOString();
      const who = (formal ? learner : participant) || participant;
      let prior = 0;
      try {
        const all = await listSitiAttempts();
        prior = all.filter(r => r.mode === mode && (formal ? isFormalCase(r.caseId) : r.caseId === siti.id) && (r.participant || '').trim().toLowerCase() === (who || '').trim().toLowerCase()).length;
      } catch { /* non-fatal: attempt counter falls back to 0 if history can't be read */ }
      setPriorAttempts(prior);
      setReport({ a, mseText, startedAt, at }); setShowDashboard(true);
      if (formal) localStorage.removeItem(assignKey(learner));
      saveSitiAttempt({ participant: who, mode, startedAt, at, mseText, assessment: a, msgs, state: st, versions: siti.version, people: formal ? { learner, preceptor } : undefined, caseId: siti.id, caseTitle: siti.patient })
        .catch(() => { /* non-fatal: history record only */ });
    } catch (e) { setAssessErr(errText(e)); }
    finally { setAssessing(false); }
  };
  const getCoach = async () => {
    setCoachBusy(true);
    try { setCoach(await sitiCoach(siti, msgs)); } catch (e) { setCoach(errText(e)); } finally { setCoachBusy(false); }
  };
  const reset = () => { stopSpeaking(); setSpeaking(false); if (voice.listening) voice.stop(); setMsgs([]); setSt(initialState()); setMse({}); setCoach(''); setGuided(null); setReport(null); setShowReport(false); setShowDashboard(false); setNote(''); setErr(''); };
  const switchMode = (m: Mode) => { if (m !== mode) { setMode(m); reset(); setFormalReady(false); if (m === 'practice' && isFormalCase(caseId)) setCaseId('siti'); } };
  const newAttempt = () => { reset(); setFormalReady(false); };
  const switchCase = (id: string) => { if (id !== caseId) { setCaseId(id); reset(); setFormalReady(false); } setPickerOpen(false); };

  return (
    <div>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 }}>
        <div>
          <div style={{ fontSize: 13, color: C.muted }}>Scenario 2 · IMH AI Preceptor</div>
          <h1 style={{ fontFamily: C.serif, fontSize: 'clamp(24px, 3vw, 32px)', margin: '4px 0 0', fontWeight: 600 }}>{gated ? 'Competency assessment' : siti.title}</h1>
        </div>
        <div role="radiogroup" aria-label="Mode" style={{ display: 'flex', border: `1px solid ${C.accent}`, borderRadius: 4, overflow: 'hidden' }}>
          {(['practice', 'formal'] as const).map(m => (
            <button key={m} role="radio" aria-checked={mode === m} onClick={() => switchMode(m)}
              style={{ border: 'none', padding: '8px 14px', fontSize: 14, cursor: 'pointer', background: mode === m ? C.accent : '#fff', color: mode === m ? '#fff' : C.accent }}>
              {m === 'practice' ? 'Practice (coach on)' : 'Formal assessment'}
            </button>
          ))}
        </div>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10, margin: '8px 0 0' }}>
        {!gated && <span style={{ fontSize: 13, color: C.muted }}>Patient: <strong style={{ color: C.ink }}>{siti.patient}</strong></span>}
        {!locked && !formal && (
          <div style={{ position: 'relative' }}>
            <button onClick={() => setPickerOpen(o => !o)} aria-expanded={pickerOpen} style={{ ...link, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              Switch patient scenario
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
            </button>
            {pickerOpen && (
              <div role="listbox" aria-label="Choose a patient scenario" style={{ position: 'absolute', zIndex: 5, top: '100%', left: 0, marginTop: 4, background: '#fff', border: `1px solid ${C.line}`, borderRadius: 8, boxShadow: '0 4px 16px rgba(0,0,0,0.12)', minWidth: 300, maxWidth: 360, overflow: 'hidden' }}>
                {SITI_CASES.map(c => (
                  <button key={c.id} role="option" aria-selected={c.id === siti.id} onClick={() => switchCase(c.id)}
                    style={{ display: 'block', width: '100%', textAlign: 'left', background: c.id === siti.id ? C.nurse : '#fff', border: 'none', borderBottom: `1px solid ${C.line}`, padding: '10px 14px', cursor: 'pointer' }}>
                    <div style={{ fontSize: 14, fontWeight: 600, color: C.ink }}>{c.patient}</div>
                    <div style={{ fontSize: 12, color: C.muted, marginTop: 2 }}>{c.title}</div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
      <p style={{ fontSize: 13, color: C.warn, margin: '10px 0 14px', lineHeight: 1.5, maxWidth: 820 }}>
        {formal
          ? 'Formal assessment: you are assigned a patient who does not appear in practice, with their own 28-item mark scheme and MSE rubric. No coach, hints or reference guide. One submission per attempt. AI-proposed results require preceptor review and sign-off.'
          : 'Practice: coach, reference guide and unlimited restarts are available. Practice results are formative and are not recorded as competency.'}
      </p>
      {!formal && onMoreScenarios && (
        <p style={{ fontSize: 13, color: C.muted, margin: '0 0 14px' }}>
          Switch between {SITI_CASES.length} standardised-patient scenarios above for practice and competency assessment.{' '}
          <button onClick={onMoreScenarios} style={link}>Back to the main menu</button>
        </p>
      )}
      {gated && (
        <section style={{ borderTop: `1px solid ${C.line}`, borderBottom: `1px solid ${C.line}`, padding: '14px 0', marginBottom: 14, maxWidth: 820 }}>
          <h2 style={{ ...h2, fontSize: 18 }}>Before the formal assessment</h2>
          <p style={{ margin: '0 0 12px', fontSize: 14, lineHeight: 1.55 }}>When you begin, you are assigned one of {FORMAL_CASES.length} assessment patients at random. None of them appear in practice, so read the setting and background carefully before you start the interview.</p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14 }}>
            <label style={{ fontSize: 13, fontWeight: 600, display: 'flex', flexDirection: 'column', gap: 3, flex: '1 1 220px' }}>Nurse name
              <input value={learner} onChange={e => setLearner(e.target.value)} style={{ padding: '8px 10px', fontSize: 15, border: `1px solid ${C.muted}`, borderRadius: 4, fontWeight: 400 }} /></label>
            <label style={{ fontSize: 13, fontWeight: 600, display: 'flex', flexDirection: 'column', gap: 3, flex: '1 1 220px' }}>Supervising preceptor
              <input value={preceptor} onChange={e => setPreceptor(e.target.value)} style={{ padding: '8px 10px', fontSize: 15, border: `1px solid ${C.muted}`, borderRadius: 4, fontWeight: 400 }} /></label>
          </div>
          <button onClick={beginFormal} disabled={!learner.trim() || !preceptor.trim()} style={{ ...btn, marginTop: 12, opacity: !learner.trim() || !preceptor.trim() ? 0.6 : 1 }}>Begin formal assessment</button>
        </section>
      )}

      {!gated && <section style={{ display: 'flex', flexWrap: 'wrap', gap: 28, borderTop: `1px solid ${C.line}`, paddingTop: 18 }}>
        <div style={{ flex: '1 1 300px', minWidth: 0, maxWidth: 480 }}><PatientPortrait caseId={siti.id} /></div>
        <div style={{ flex: '1.6 1 360px', minWidth: 0, lineHeight: 1.6, fontSize: 15 }}>
          <h2 style={{ ...h2, fontSize: 18, marginBottom: 4 }}>Setting</h2><p style={{ margin: '0 0 10px' }}>{siti.setting}</p>
          <h2 style={{ ...h2, fontSize: 18, marginBottom: 4 }}>Patient: {siti.patient}</h2>
          <ul style={{ margin: '0 0 10px', paddingLeft: 20 }}>{siti.background.map((b, i) => <li key={i}>{b}</li>)}</ul>
          <h2 style={{ ...h2, fontSize: 18, marginBottom: 4 }}>Your tasks</h2>
          <ol style={{ margin: 0, paddingLeft: 20 }}>{siti.tasks.map((t, i) => <li key={i}>{t}</li>)}</ol>
          <p style={{ margin: '8px 0 0' }}>Then document your MSE and submit it for review.</p>
          {!formal && <details style={{ marginTop: 12, borderTop: `1px solid ${C.line}`, paddingTop: 8 }}>
            <summary style={{ cursor: 'pointer', color: C.accent, fontSize: 14 }}>MSE quick reference guide</summary>
            {MSE_GUIDE.map(g => (
              <div key={g.name} style={{ marginTop: 10 }}>
                <div style={{ fontWeight: 600, fontSize: 14 }}>{g.name}</div>
                <div style={{ fontSize: 14, color: C.muted, lineHeight: 1.55 }}>{g.text}</div>
              </div>
            ))}
          </details>}
        </div>
      </section>}

      {!gated && <div style={{ borderTop: `1px solid ${C.line}`, marginTop: 22, paddingTop: 18 }}>
        {locked && !showReport && !showDashboard && <div role="status" style={{ fontSize: 14, color: C.warn, marginBottom: 10 }}>This formal attempt has been submitted and is locked for preceptor review.</div>}
        {showDashboard && report
          ? <SitiDashboard a={report.a} siti={siti} mseText={report.mseText} mode={mode} priorAttempts={priorAttempts}
              onViewDetails={() => { setShowDashboard(false); setShowReport(true); }}
              onRestart={() => { setShowDashboard(false); if (formal) newAttempt(); else reset(); }}
              onGoToSelfLearning={() => onGoToSelfLearning?.()} />
        : showReport && report
        ? <SitiReport report={report} msgs={msgs} state={st} mode={mode} siti={siti} onBack={() => { setShowReport(false); setShowDashboard(true); }} onRestart={formal ? newAttempt : reset} people={formal ? { learner, preceptor } : undefined} />
          : (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24 }}>
            <section style={{ flex: '2 1 380px', minWidth: 0, display: 'flex', flexDirection: 'column' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 8 }}>
                <h2 style={h2}>Interview</h2>
                {mode === 'practice' && <span style={{ fontSize: 13, color: C.muted }}>Rapport: <strong style={{ color: st.rapport === 'trusting' ? C.good : st.rapport === 'guarded' ? C.warn : C.ink }}>{st.rapport}</strong></span>}
              </div>
              <div style={{ border: `1px solid ${C.line}`, background: '#f4f5f1', borderRadius: 6, padding: 12, height: 420, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 12 }}>
                <Bubble m={{ role: 'patient', text: siti.opening, at: '' }} patientName={siti.patient.split(',')[0]} />
                {msgs.map((m, i) => <Bubble key={i} m={m} patientName={siti.patient.split(',')[0]} />)}
                {busy && <div style={{ color: C.muted, fontSize: 14 }}>The patient is responding...</div>}
                <div ref={endRef} />
              </div>
              {err && <div role="alert" style={{ color: C.bad, fontSize: 14, marginTop: 6 }}>{err}</div>}
              {note && <div role="status" style={{ color: C.warn, fontSize: 13, marginTop: 6 }}>{note}</div>}
              <label htmlFor="siti-say" style={{ fontSize: 13, color: C.muted, marginTop: 10 }}>What you say</label>
              <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
                <input id="siti-say" value={input} onChange={e => setInput(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') send(); }} disabled={busy || locked}
                  placeholder="e.g. Hello, I'm Sam, the nurse looking after you today..."
                  style={{ flex: 1, minWidth: 0, padding: '9px 12px', fontSize: 15, border: `1px solid ${C.muted}`, borderRadius: 4, fontFamily: C.sans }} />
                <button onClick={toggleMic} disabled={busy || !voice.supported} aria-pressed={voice.listening}
                  aria-label={voice.listening ? 'Stop voice input' : 'Speak to the patient'}
                  title={voice.supported ? (voice.listening ? 'Stop listening' : 'Speak to the patient') : 'Voice input is not supported in this browser'}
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
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                  <input type="checkbox" checked={handsFree} onChange={toggleHandsFree} disabled={!voice.supported} />
                  Voice conversation (microphone reopens after she replies)
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                  <input type="checkbox" checked={readAloud} onChange={e => { setReadAloud(e.target.checked); if (!e.target.checked) { stopSpeaking(); setSpeaking(false); } }} />
                  Read the patient's replies aloud
                </label>
                {speaking && <button onClick={() => { stopSpeaking(); setSpeaking(false); if (handsFree) { baseRef.current = ''; voice.start(); } }} style={link}>Stop her speaking</button>}
              </div>
              {voice.listening && <div role="status" style={{ color: C.bad, fontSize: 13, marginTop: 4 }}>Listening. Speak, then press Send.</div>}
              {speaking && <div role="status" style={{ color: C.muted, fontSize: 13, marginTop: 4 }}>The patient is speaking...</div>}
              {voice.error && <div role="alert" style={{ color: C.bad, fontSize: 14, marginTop: 4 }}>{voice.error} <button onClick={voice.clearError} style={link}>Dismiss</button></div>}
              {mode === 'practice' && (
                <div style={{ marginTop: 14, borderTop: `1px solid ${C.line}`, paddingTop: 10 }}>
                  <button onClick={getCoach} disabled={coachBusy || !msgs.length} style={{ ...link, opacity: coachBusy || !msgs.length ? 0.6 : 1 }}>{coachBusy ? 'Coach is reviewing...' : 'Ask the coach for feedback so far'}</button>
                  {coach && <p style={{ fontSize: 14, lineHeight: 1.6, whiteSpace: 'pre-wrap', margin: '8px 0 0', borderLeft: `3px solid ${C.accent}`, paddingLeft: 12 }}>{coach}</p>}
                  {guided && (
                    <div role="status" style={{ marginTop: 12, background: '#fff', border: `1px solid ${C.accent}`, borderRadius: 8, padding: '10px 14px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
                        <div style={{ fontSize: 14, fontWeight: 600, color: C.ink }}>The patient's last few replies have been similar — try asking about:</div>
                        <button onClick={() => setGuided(null)} style={{ ...link, fontSize: 12, flexShrink: 0 }}>Dismiss</button>
                      </div>
                      <ul style={{ margin: '8px 0 0', paddingLeft: 20, fontSize: 14, lineHeight: 1.6 }}>
                        {guided.map((g, i) => <li key={i}>{g}</li>)}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </section>
            <section style={{ flex: '1 1 300px', minWidth: 0, display: 'flex', flexDirection: 'column' }}>
              <h2 style={h2}>Your MSE documentation</h2>
              <div style={{ fontSize: 13, color: C.muted, marginBottom: 8, lineHeight: 1.5 }}>Separate observed from reported findings. Write "not assessed" where you did not assess.</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 470, overflowY: 'auto', paddingRight: 4 }}>
                {siti.mseKey.map(d => (
                  <label key={d.id} style={{ fontSize: 13, fontWeight: 600, display: 'flex', flexDirection: 'column', gap: 3 }}>{d.name}
                    <textarea rows={2} readOnly={locked} value={mse[d.id] || ''} onChange={e => setMse({ ...mse, [d.id]: e.target.value })}
                      style={{ padding: 8, fontSize: 14, fontWeight: 400, lineHeight: 1.4, border: `1px solid ${C.muted}`, borderRadius: 4, fontFamily: C.sans, resize: 'vertical' }} />
                  </label>
                ))}
              </div>
              {!locked && <button onClick={submit} disabled={assessing || !msgs.length} style={{ ...btn, marginTop: 12, opacity: assessing || !msgs.length ? 0.6 : 1 }}>
                {assessing ? 'Extracting evidence...' : formal ? 'Submit formal assessment (final)' : 'Submit MSE for review'}
              </button>}
              {!msgs.length && <span style={{ fontSize: 13, color: C.muted, marginTop: 6 }}>Start the interview to enable review.</span>}
              {assessErr && <div role="alert" style={{ color: C.bad, fontSize: 14, marginTop: 6 }}>{assessErr}</div>}
              <div style={{ display: 'flex', gap: 16, marginTop: 10, flexWrap: 'wrap' }}>
                {report && <button onClick={() => setShowDashboard(true)} style={link}>View last result</button>}
                {msgs.length > 0 && (!formal ? <button onClick={reset} style={link}>Restart scenario</button>
                  : locked && <button onClick={newAttempt} style={link}>Start a new formal attempt</button>)}
              </div>
            </section>
          </div>
        )}
      </div>}
    </div>
  );
};

const Bubble = ({ m, patientName }: { m: SitiMsg; patientName: string }) => (
  <div style={{ alignSelf: m.role === 'nurse' ? 'flex-end' : 'flex-start', maxWidth: '85%' }}>
    <div style={{ fontSize: 12, color: C.muted, marginBottom: 2, textAlign: m.role === 'nurse' ? 'right' : 'left' }}>{m.role === 'nurse' ? 'You (nurse)' : patientName}</div>
    <div style={{ background: m.role === 'nurse' ? C.nurse : '#fff', border: `1px solid ${C.line}`, borderRadius: 8, padding: '8px 12px', lineHeight: 1.5, fontSize: 15 }}>{m.text}</div>
    {m.observation && <div style={{ fontSize: 13, color: C.muted, fontStyle: 'italic', marginTop: 3 }}>Simulated observation: {m.observation}</div>}
  </div>
);
