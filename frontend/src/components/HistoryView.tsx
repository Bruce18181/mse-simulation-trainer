import { useEffect, useState } from 'react';
import { C } from '../theme';
import { MSE_KEY } from '../siti';
import { findCase } from '../caseRegistry';
import { EvaluationView, btnGhost } from './EvaluationView';
import { SitiReport } from './SitiReport';
import { getScenario } from '../scenarios';
import { storageErrText, listQuizAttempts, listModuleProgress, listScenarioAttempts, listSitiAttempts,
  type QuizAttempt, type ModuleProgressRecord, type ScenarioAttempt, type SitiAttempt } from '../storage';

const h2: React.CSSProperties = { fontFamily: C.serif, fontSize: 20, margin: '20px 0 8px' };
const th: React.CSSProperties = { padding: '8px 10px', textAlign: 'left' };
const td: React.CSSProperties = { padding: '9px 10px', lineHeight: 1.5 };

type Open = { kind: 'scenario'; a: ScenarioAttempt } | { kind: 'siti'; a: SitiAttempt } | null;

const scenarioLabel = (id: string) => {
  const s = getScenario(id);
  return s ? `${s.patient.split(',')[0]}, ${s.age} (${s.title.split(':')[0]})` : id;
};

export const HistoryView = () => {
  const [quiz, setQuiz] = useState<QuizAttempt[] | null>(null);
  const [modules, setModules] = useState<ModuleProgressRecord[] | null>(null);
  const [scenarioAttempts, setScenarioAttempts] = useState<ScenarioAttempt[] | null>(null);
  const [siti, setSiti] = useState<SitiAttempt[] | null>(null);
  const [err, setErr] = useState('');
  const [open, setOpen] = useState<Open>(null);

  useEffect(() => {
    Promise.all([listQuizAttempts(), listModuleProgress(), listScenarioAttempts(), listSitiAttempts()])
      .then(([q, m, d, s]) => { setQuiz(q); setModules(m); setScenarioAttempts(d); setSiti(s); })
      .catch(e => setErr(storageErrText(e)));
  }, []);

  if (open?.kind === 'scenario') {
    return <EvaluationView ev={open.a.ev} rubric={open.a.rubric} onBack={() => setOpen(null)} />;
  }
  if (open?.kind === 'siti') {
    const a = open.a;
    return <SitiReport report={{ a: a.assessment, mseText: a.mseText, startedAt: a.startedAt, at: a.at }} msgs={a.msgs} state={a.state}
      mode={a.mode} siti={findCase(a.caseId || 'siti')} onBack={() => setOpen(null)} onRestart={() => setOpen(null)} people={a.people} />;
  }

  const loading = quiz === null || modules === null || scenarioAttempts === null || siti === null;
  const interviews = [...(scenarioAttempts || []).map(a => ({ kind: 'scenario' as const, a, at: a.completedAt })), ...(siti || []).map(a => ({ kind: 'siti' as const, a, at: a.at }))]
    .sort((x, y) => (y.at || '').localeCompare(x.at || ''));

  const fmt = (iso: string) => { try { return new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }); } catch { return iso; } };

  return (
    <div>
      <h1 style={{ fontFamily: C.serif, fontSize: 'clamp(24px, 3vw, 30px)', margin: '4px 0 6px', fontWeight: 600 }}>My history</h1>
      <p style={{ margin: '0 0 6px', color: C.muted, lineHeight: 1.6, maxWidth: 760 }}>Every quiz attempt, practice session and formal assessment saved to your account, so your progress is there the next time you sign in.</p>
      {err && <div role="alert" style={{ color: C.bad, fontSize: 14, marginTop: 10 }}>{err}</div>}
      {loading && !err && <p style={{ color: C.muted }}>Loading your history...</p>}

      {!loading && (
        <>
          <h2 style={h2}>Practice sessions and formal assessments</h2>
          {interviews.length === 0 ? <p style={{ color: C.muted }}>No interviews completed yet.</p> : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ borderCollapse: 'collapse', width: '100%', minWidth: 600, fontSize: 14 }}>
                <thead><tr style={{ borderBottom: `2px solid ${C.ink}` }}><th style={th}>Date</th><th style={th}>Nurse</th><th style={th}>Scenario</th><th style={th}>Type</th><th style={th}></th></tr></thead>
                <tbody>
                  {interviews.map(row => (
                    <tr key={row.a.id} style={{ borderBottom: `1px solid ${C.line}` }}>
                      <td style={td}>{fmt(row.at)}</td>
                      <td style={td}>{row.a.participant || <span style={{ color: C.muted }}>Not specified</span>}</td>
                      <td style={td}>{row.kind === 'scenario' ? scenarioLabel(row.a.scenario) : (findCase(row.a.caseId || 'siti').patient)}</td>
                      <td style={td}>{row.kind === 'scenario' ? 'Practice (rubric evaluation)' : row.a.mode === 'formal' ? 'Formal assessment' : 'Practice'}</td>
                      <td style={{ ...td, textAlign: 'right' }}><button onClick={() => setOpen(row)} style={btnGhost}>View report</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <h2 style={h2}>Quiz attempts</h2>
          {(!quiz || quiz.length === 0) ? <p style={{ color: C.muted }}>No quizzes attempted yet.</p> : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ borderCollapse: 'collapse', width: '100%', minWidth: 600, fontSize: 14 }}>
                <thead><tr style={{ borderBottom: `2px solid ${C.ink}` }}><th style={th}>Date</th><th style={th}>Nurse</th><th style={th}>Topic</th><th style={th}>Level</th><th style={th}>Score</th></tr></thead>
                <tbody>
                  {quiz.map(q => (
                    <tr key={q.id} style={{ borderBottom: `1px solid ${C.line}` }}>
                      <td style={td}>{fmt(q.date)}</td>
                      <td style={td}>{q.participant || <span style={{ color: C.muted }}>Not specified</span>}</td>
                      <td style={td}>{q.topicName}</td><td style={td}>{q.level}</td>
                      <td style={{ ...td, fontWeight: 600, color: q.score >= 80 ? C.good : q.score >= 60 ? C.ink : C.bad }}>{q.correct}/{q.total} ({q.score}%)</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <h2 style={h2}>Self-learning modules</h2>
          {(!modules || modules.length === 0) ? <p style={{ color: C.muted }}>No modules started yet.</p> : (
            <ul style={{ margin: 0, paddingLeft: 20, lineHeight: 1.7 }}>
              {modules!.map(m => {
                const k = MSE_KEY.find(x => x.id === m.domainId); if (!k) return null;
                const done = (m.read ? 1 : 0) + (m.level != null ? 1 : 0) + (m.applied ? 1 : 0);
                return <li key={`${m.participant}-${m.domainId}`}>{m.participant || 'Not specified'} — {k.name} — {done} of 3 steps{m.level != null ? ` · level check ${m.level}/3` : ''}</li>;
              })}
            </ul>
          )}
        </>
      )}
    </div>
  );
};
