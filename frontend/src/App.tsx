/* Build prompt
Mental state examination (MSE) scenario trainer for nurses.
Art direction: a printed clinical simulation case booklet - warm off-white paper (#fbfaf6), deep ink green-black text,
a single muted clinical green accent (#2f5d50) for primary actions, serif (Georgia) headings, system sans body.
Sections separated by thin rules, no floating cards. Calm, professional, educational.
Scenario 1 is now a roster of six independent AI standardised-patient cases (scenarios.ts), sharing one interview +
rubric-evaluation engine: Daniel Tan (34, adult male, acute paranoia), Rachel Lim (29, adult female, postnatal
depression with sensitive self-harm/infant-harm screening), Mei Xuan (9, female child, school refusal/separation
anxiety, interviewed with her mother present, developmentally adapted language and risk question), Mr Ahmad bin
Yusof (78, elderly male, new confusion and low mood on a geriatric ward, distinguishing delirium/dementia/depression,
accommodating hearing loss), and Farid Rahman (41, adult male forensic/remand case transferred from prison, guarded
and testing trust, distinguishing genuine symptoms from malingering, risk to self and others in a custodial context).
The main menu's "Scenarios" section gives a one-line summary of the roster and lists every case with its own
one-line description and an "Open scenario" action; opening one shows that scenario's illustrated picture, setting,
patient background and task beside a live interview with an AI standardised patient, plus an MSE notes panel.
"Submit for rubric evaluation" sends the entire conversation + notes to AI, scored 0-3 across that scenario's MSE
domains (each case has its own rubric emphasis, e.g. infant-harm screening for Rachel, age-adapted risk question for
Mei Xuan, delirium-vs-dementia cognition for Mr Ahmad, malingering/forensic risk for Farid) with evidence, feedback,
strengths, improvements and a safety flag. States: patient responding, AI errors with retry, evaluating, results, restart.
Scenario 2 "Mdm Siti" (IMH AI Preceptor draft docs 01-08): now a roster of six standardised-patient cases (siti.ts)
sharing one locked-fact-patient interview + assessor + coach engine (sitiAi.ts / SitiScenario.tsx / SitiReport.tsx /
SitiDashboard.tsx) - Mdm Siti (30, inpatient admission, acute schizophrenia relapse, source-of-truth case), Daniel Tan
(34, ED, acute paranoia and sleeplessness), Rachel Lim (29, outpatient, postnatal depression with sensitive self-harm
and infant-harm screening), Mei Xuan (9, child and adolescent clinic, school refusal/separation anxiety, interviewed
with her mother present, developmentally adapted), Mr Ahmad bin Yusof (78, geriatric ward, new confusion and low
mood, distinguishing delirium/dementia/depression, accommodating hearing loss) and Farid Rahman (41, forensic/remand,
guarded and testing trust, distinguishing genuine symptoms from malingering, risk to self and others in a custodial
context). Every case has its own locked patient script, 28-item mark scheme (with its own critical-safety items) and
10-domain MSE rubric with 3-level descriptors, so the engine, dashboard and report are driven entirely by the active
case object with no hardcoded scoring, pass criteria or text tied to Mdm Siti specifically. A "Switch patient
scenario" picker lists every case; switching re-points the same interview, rapport state, MSE documentation panel,
coach, assessor and results flow at the newly selected case, including its own patient picture. Each case: rapport
state, progressive disclosure, deterministic forbidden-content check, practice/formal modes (coach + reference only
in practice), structured MSE, assessor returning per-case 28-item checklist evidence, 3-level domain quality,
communication classification; missing critical safety items (per that case's own critical-item set) force human
review; no MSE = not assessable; JSON audit export with versions. Submitting (practice or formal) first shows a
visual results dashboard (components/SitiDashboard.tsx) before the detailed item-by-item report: a ring chart of
the percentage score (checklist items complete=1, partial=0.5, not demonstrated=0, out of that case's checklist
length), a pass/below-passing badge against the 85%-and-above passing criterion, areas for improvement (weak/
not-assessable MSE domains and any missed critical safety items), AI-drafted suggested follow-ups (top prioritised
recommendations with next-session focus), and an attempts panel capped at 3 attempts per participant+mode+case:
attempts 1-2 offer a reattempt button, and the 3rd attempt instead advises going back to self-learning and doing
more practice before trying again (with a direct link to the Self-learning tab) rather than offering a further
attempt. "View detailed report" from the dashboard opens the full SitiReport (checklist table, domain table,
communication table, preceptor sign-off for formal); its own "Back" returns to the dashboard, not the interview.
Tabs: "Mdm Siti" (the six-case roster above, opening on Mdm Siti by default), "Scenario 1" (a separate six-case roster
with its own simpler rubric-evaluation engine) and "Self-assessment" (12 psychiatry topics; confidence rating
1-5, AI-generated 5-question MCQ quizzes at Foundation/Intermediate/Advanced with explanations, last/best scores saved
locally, confidence-vs-score gap flag), "Self-learning" (one interactive module per MSE domain from the MSE Guide + rubric
descriptors: learn with predict-then-reveal, sort level 1-3 examples, write own documentation for AI rubric feedback; progress saved locally), and "My history" (persistent, per-nurse record of every quiz
attempt, self-learning module step, every Scenario-1 case's rubric evaluation and every Mdm Siti-roster case's
practice/formal assessment, saved via Page Storage
so it survives across devices and sessions tied to the signed-in user; lets the nurse reopen any past report in full).
Voice dictation (Web Speech API) on both interview screens always lands in an editable text field the nurse must
explicitly send - never auto-submitted - with a short reminder shown once text is present to check it before sending, since
dictation can mishear clinical terms, names and numbers.
Participant identity: since several nurses may share one device or sign-in, entering Self-learning, AI patient practice
(any Scenario-1 case or Mdm Siti) or Competency assessment for the first time in a session prompts "Who is practising today?" before
proceeding; the name is remembered (via Page Storage) and shown in the header as "Practising as: X" with a "Not you?"
switch, and is attached to every quiz attempt, module-progress record, and interview/assessment record saved from then on
so History can tell different nurses' records apart even on a shared login. The formal Mdm Siti assessment's own
"Nurse name" field is pre-filled from this identity but can still be overridden for that specific submission.
Cover page: on load, before the main menu, a one-screen cover page (components/CoverPage.tsx) introduces the tool: its
purpose (building and demonstrating MSE competency for psychiatric nurses and for general med-surg nurses new to MSE),
what it is derived from (the Mdm Siti educator script, 28-item mark scheme, MSE rubric descriptors and MSE Guide, plus
earlier IMH preceptor draft docs for safety/audit rules; AI-generated patient responses and feedback are a learning aid,
not a clinical record), what it contains (self-learning modules, AI patient practice, competency assessment, the six
extra scenarios, performance and history), and how to use it (a suggested order: learn the domains, practise with
coaching, try other scenarios, then attempt the formal assessment). A "Continue to main menu" button dismisses it for
the current session; it reappears on the next full load/visit (session-only state, not persisted).
*/
import { useEffect, useState } from 'react';
import { getScenario, SCENARIOS } from './scenarios';
import { evaluate, errText, type Msg, type Evaluation } from './ai';
import { ScenePicture } from './components/ScenePicture';
import { Interview } from './components/Interview';
import { EvaluationView } from './components/EvaluationView';
import { C } from './theme';
import { SelfAssessment } from './components/SelfAssessment';
import { SitiScenario } from './components/SitiScenario';
import { SelfLearning } from './components/SelfLearning';
import { Home, type Dest } from './components/Home';
import type { Mode } from './components/SitiScenario';
import { HistoryView } from './components/HistoryView';
import { saveScenarioAttempt } from './storage';
import { getCurrentParticipant, setCurrentParticipant } from './identity';
import { IdentityGate } from './components/IdentityGate';
import { CoverPage } from './components/CoverPage';
import { isAuthed } from './auth';
import { LoginGate } from './components/LoginGate';
import { FeedbackAdminApp } from './components/FeedbackAdminApp';
import { FeedbackWidget } from './components/FeedbackWidget';

const linkStyle: React.CSSProperties = { background: 'none', border: 'none', color: C.accent, textDecoration: 'underline', cursor: 'pointer', fontSize: 14, padding: 0 };

// These destinations create records that should be attributed to a named participant,
// since several nurses may share one device or one sign-in.
const NEEDS_IDENTITY_PREFIXES = ['learn', 'practice', 'formal', 'siti', 'scenario:'];
const needsIdentity = (d: Dest) => NEEDS_IDENTITY_PREFIXES.some(p => d === p || d.startsWith(p));

const MainApp = () => {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [tab, setTab] = useState<'home' | 'scenario' | 'siti' | 'self' | 'learn' | 'history'>('home');
  const [scenarioId, setScenarioId] = useState('daniel');
  const [sitiMode, setSitiMode] = useState<Mode>('practice');
  const [homeKey, setHomeKey] = useState(0);
  const [participant, setParticipant] = useState('');
  const [pendingDest, setPendingDest] = useState<Dest | null>(null);
  const [switching, setSwitching] = useState(false);
  const [showCover, setShowCover] = useState(true);

  useEffect(() => {
    getCurrentParticipant().then(p => { if (p?.name) setParticipant(prev => prev || p.name); }).catch(() => { /* no saved name yet */ });
  }, []);

  const navigateTo = (d: Dest) => {
    if (d === 'learn') setTab('learn');
    else if (d === 'performance') setTab('self');
    else if (d === 'history') setTab('history');
    else if (d.startsWith('scenario:')) { setScenarioId(d.slice('scenario:'.length)); reset(); setTab('scenario'); }
    else if (d === 'siti' || d === 'practice' || d === 'formal') { setSitiMode(d === 'formal' ? 'formal' : 'practice'); setTab('siti'); }
  };
  const go = (d: Dest) => {
    if (needsIdentity(d) && !participant) { setPendingDest(d); return; }
    navigateTo(d);
  };
  const onIdentitySubmit = (name: string) => {
    setParticipant(name);
    setCurrentParticipant(name).catch(() => { /* non-fatal: identity still used this session */ });
    setSwitching(false);
    if (pendingDest) { const d = pendingDest; setPendingDest(null); navigateTo(d); }
  };
  const [notes, setNotes] = useState('');
  const [ev, setEv] = useState<Evaluation | null>(null);
  const [view, setView] = useState<'interview' | 'results'>('interview');
  const [evRubric, setEvRubric] = useState(() => getScenario('daniel')!.rubric);
  const [evaluating, setEvaluating] = useState(false);
  const [evalError, setEvalError] = useState('');
  const scenario = getScenario(scenarioId) || getScenario('daniel')!;

  const runEval = async () => {
    setEvaluating(true); setEvalError('');
    try {
      const snap = scenario.rubric;
      const result = await evaluate(msgs, notes, snap, scenario);
      setEv(result); setEvRubric(snap); setView('results');
      saveScenarioAttempt({ scenario: scenario.id, participant, completedAt: new Date().toISOString(), notes, msgs, ev: result, rubric: snap }).catch(() => { /* non-fatal: history record only */ });
    }
    catch (e) { setEvalError(errText(e)); }
    finally { setEvaluating(false); }
  };
  function reset() { setMsgs([]); setNotes(''); setEv(null); setView('interview'); setEvalError(''); }

  const pageLabel = (() => {
    if (tab === 'home') return 'Main menu';
    if (tab === 'scenario') return `Scenario 1: ${scenario.patient.split(',')[0]}`;
    if (tab === 'siti') return `Mdm Siti roster (${sitiMode})`;
    if (tab === 'self') return 'Self-assessment';
    if (tab === 'learn') return 'Self-learning';
    if (tab === 'history') return 'My history';
    return tab;
  })();

  return (
    <div style={{ minHeight: '100vh', background: C.bg, color: C.ink, fontFamily: C.sans, padding: '24px clamp(14px, 4vw, 40px)', boxSizing: 'border-box' }}>
      <div style={{ maxWidth: 1180, margin: '0 auto' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', gap: 10 }}>
          <div style={{ fontSize: 13, color: C.muted }}>Mental health nursing practice</div>
          {participant && !switching && (
            <div style={{ fontSize: 13, color: C.muted }}>
              Practising as <strong style={{ color: C.ink }}>{participant}</strong> · <button onClick={() => setSwitching(true)} style={linkStyle}>Not you?</button>
            </div>
          )}
        </div>
        {switching && <IdentityGate title="Switch nurse" description="Enter the name of whoever is practising now. Past records already saved keep their original name." onSubmit={onIdentitySubmit} onCancel={() => setSwitching(false)} />}
        {pendingDest && !switching && <IdentityGate onSubmit={onIdentitySubmit} onCancel={() => setPendingDest(null)} />}

        {showCover && !pendingDest && !switching && (
          <CoverPage onContinue={() => setShowCover(false)} />
        )}

        {!showCover && !pendingDest && !switching && (
        <>
        {tab !== 'home' && (
          <div style={{ borderBottom: `1px solid ${C.line}`, margin: '8px 0 18px', paddingBottom: 10 }}>
            <button onClick={() => { setTab('home'); setHomeKey(k => k + 1); }}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: '#fff', border: `1px solid ${C.line}`, borderRadius: 999, padding: '8px 14px', fontSize: 15, color: C.ink, cursor: 'pointer' }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg>
              Main menu
            </button>
          </div>
        )}

        <div style={{ display: tab === 'self' ? 'block' : 'none' }}><SelfAssessment participant={participant} /></div>
        <div style={{ display: tab === 'learn' ? 'block' : 'none' }}><SelfLearning participant={participant} /></div>
        <div style={{ display: tab === 'history' ? 'block' : 'none' }}><HistoryView /></div>
        {tab === 'home' && <Home key={homeKey} go={go} />}
        <div style={{ display: tab === 'siti' ? 'block' : 'none' }}><SitiScenario key={sitiMode} initialMode={sitiMode} participant={participant} onMoreScenarios={() => { setTab('home'); setHomeKey(k => k + 1); }} onGoToSelfLearning={() => setTab('learn')} /></div>

        <div style={{ display: tab === 'scenario' ? 'block' : 'none' }}>
        <div style={{ fontSize: 13, color: C.muted }}>Scenario 1</div>
        <h1 style={{ fontFamily: C.serif, fontSize: 'clamp(24px, 3vw, 32px)', margin: '4px 0 16px', fontWeight: 600 }}>{scenario.title}</h1>

        <section style={{ display: 'flex', flexWrap: 'wrap', gap: 28, borderTop: `1px solid ${C.line}`, paddingTop: 18 }}>
          <div style={{ flex: '1 1 320px', minWidth: 0 }}><ScenePicture kind={scenario.kind} /></div>
          <div style={{ flex: '1.4 1 360px', minWidth: 0, lineHeight: 1.6, fontSize: 15 }}>
            <h2 style={{ fontFamily: C.serif, fontSize: 18, margin: '0 0 4px' }}>Setting</h2>
            <p style={{ margin: '0 0 10px' }}>{scenario.setting}</p>
            <h2 style={{ fontFamily: C.serif, fontSize: 18, margin: '0 0 4px' }}>Patient: {scenario.patient}</h2>
            <ul style={{ margin: '0 0 10px', paddingLeft: 20 }}>{scenario.background.map((b, i) => <li key={i}>{b}</li>)}</ul>
            <h2 style={{ fontFamily: C.serif, fontSize: 18, margin: '0 0 4px' }}>Your task</h2>
            <p style={{ margin: 0 }}>{scenario.task}</p>
          </div>
        </section>

        <div style={{ borderTop: `1px solid ${C.line}`, marginTop: 22, paddingTop: 18 }}>
          {view === 'results' && ev
            ? <EvaluationView ev={ev} rubric={evRubric} onBack={() => setView('interview')}
                onContinue={() => go('siti')} continueLabel="Continue to Mdm Siti practice & assessment" />
            : <Interview scenario={scenario} msgs={msgs} setMsgs={setMsgs} notes={notes} setNotes={setNotes} onEvaluate={runEval} evaluating={evaluating} evalError={evalError} onReset={reset} />}
          {view === 'interview' && ev && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 20, marginTop: 12, fontSize: 14 }}>
              <button onClick={() => setView('results')} style={linkStyle}>View last evaluation</button>
            </div>
          )}
          {view === 'interview' && !ev && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 16, fontSize: 14, alignItems: 'baseline' }}>
              <span style={{ color: C.muted }}>Other scenarios:</span>
              {SCENARIOS.filter(s => s.id !== scenario.id).map(s => (
                <button key={s.id} onClick={() => go(`scenario:${s.id}`)} style={linkStyle}>{s.patient.split(',')[0]}, {s.age}</button>
              ))}
              <button onClick={() => go('siti')} style={linkStyle}>Mdm Siti (main scenario)</button>
            </div>
          )}
        </div>
        </div>
        </>
        )}
      </div>
      <FeedbackWidget page={pageLabel} participant={participant} />
    </div>
  );
};

export const App = () => {
  const [isFeedbackRoute] = useState(() => typeof window !== 'undefined' && window.location.hash === '#feedback-admin');
  const [authed, setAuthed] = useState(isAuthed());
  if (isFeedbackRoute) return <FeedbackAdminApp />;
  if (!authed) return <LoginGate onSuccess={() => setAuthed(true)} />;
  return <MainApp />;
};

export default App;
