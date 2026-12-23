// Stakeholder feedback review panel. Reachable only after FeedbackAdminGate's separate
// passcode login succeeds; lists every submission from every nurse/device, newest first.
import { useEffect, useState } from 'react';
import { listFeedback, reviewLogout, type FeedbackItem } from '../feedbackClient';
import { C } from '../theme';

const th: React.CSSProperties = { padding: '8px 10px', textAlign: 'left' };
const td: React.CSSProperties = { padding: '9px 10px', lineHeight: 1.5, verticalAlign: 'top' };
const ghost: React.CSSProperties = { background: 'transparent', border: `1px solid ${C.ink}`, color: C.ink, padding: '8px 14px', borderRadius: 4, cursor: 'pointer', fontSize: 14 };

export const FeedbackAdminPanel = ({ onLoggedOut }: { onLoggedOut: () => void }) => {
  const [items, setItems] = useState<FeedbackItem[] | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState('All');

  const load = () => {
    setBusy(true); setErr('');
    listFeedback().then(setItems).catch(e => setErr(e instanceof Error ? e.message : 'Could not load feedback.')).finally(() => setBusy(false));
  };
  useEffect(load, []);

  const logout = () => { reviewLogout(); onLoggedOut(); };

  const categories = ['All', ...Array.from(new Set((items || []).map(i => i.category)))];
  const shown = (items || []).filter(i => categoryFilter === 'All' || i.category === categoryFilter);
  const fmt = (ms: number) => { try { return new Date(ms).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }); } catch { return String(ms); } };

  return (
    <div style={{ minHeight: '100vh', background: C.bg, color: C.ink, fontFamily: C.sans, padding: '24px clamp(14px, 4vw, 40px)', boxSizing: 'border-box' }}>
      <div style={{ maxWidth: 1100, margin: '0 auto' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', gap: 12, marginBottom: 6 }}>
          <div>
            <div style={{ fontSize: 13, color: C.muted }}>MSE Simulation Trainer</div>
            <h1 style={{ fontFamily: C.serif, fontSize: 'clamp(22px, 3vw, 28px)', margin: '4px 0 0', fontWeight: 600 }}>Feedback review</h1>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button onClick={load} style={ghost}>Refresh</button>
            <button onClick={logout} style={ghost}>Log out</button>
          </div>
        </div>
        <p style={{ color: C.muted, margin: '0 0 18px', lineHeight: 1.6, maxWidth: 760 }}>Every piece of feedback submitted from inside the app, newest first. This view uses its own separate passcode and has no access to the app's AI or stored practice history.</p>

        {err && <div role="alert" style={{ color: C.bad, fontSize: 14, marginBottom: 12 }}>{err} <button onClick={load} style={{ ...ghost, marginLeft: 8 }}>Retry</button></div>}
        {busy && !items && <p style={{ color: C.muted }}>Loading feedback...</p>}

        {items && (
          <>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
              {categories.map(c => (
                <button key={c} onClick={() => setCategoryFilter(c)}
                  style={{ ...ghost, borderColor: categoryFilter === c ? C.accent : C.line, fontWeight: categoryFilter === c ? 600 : 400, color: categoryFilter === c ? C.accent : C.ink }}>{c}</button>
              ))}
            </div>
            {shown.length === 0 ? (
              <p style={{ color: C.muted }}>No feedback {categoryFilter !== 'All' ? `in "${categoryFilter}"` : 'yet'}.</p>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ borderCollapse: 'collapse', width: '100%', minWidth: 760, fontSize: 14 }}>
                  <thead>
                    <tr style={{ borderBottom: `2px solid ${C.ink}` }}>
                      <th style={th}>Date</th><th style={th}>Name</th><th style={th}>Category</th><th style={th}>Rating</th><th style={th}>Page</th><th style={th}>Message</th>
                    </tr>
                  </thead>
                  <tbody>
                    {shown.map(it => (
                      <tr key={it.id} style={{ borderBottom: `1px solid ${C.line}` }}>
                        <td style={{ ...td, whiteSpace: 'nowrap' }}>{fmt(it.submittedAt)}</td>
                        <td style={td}>{it.name || <span style={{ color: C.muted }}>Not given</span>}</td>
                        <td style={td}>{it.category}</td>
                        <td style={td}>{it.rating ? `${it.rating} / 5` : <span style={{ color: C.muted }}>—</span>}</td>
                        <td style={{ ...td, color: C.muted }}>{it.page || '—'}</td>
                        <td style={{ ...td, maxWidth: 420 }}>{it.message}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
