import { useState } from 'react';
import { reviewLogin } from '../feedbackClient';
import { C } from '../theme';

export const FeedbackAdminGate = ({ onSuccess }: { onSuccess: () => void }) => {
  const [passcode, setPasscode] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const submit = async () => {
    if (!passcode.trim() || busy) return;
    setBusy(true); setErr('');
    try { await reviewLogin(passcode.trim()); onSuccess(); }
    catch (e) { setErr(e instanceof Error ? e.message : 'Could not log in. Please try again.'); }
    finally { setBusy(false); }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: C.bg, fontFamily: C.sans, padding: 24, boxSizing: 'border-box' }}>
      <div style={{ maxWidth: 400, width: '100%' }}>
        <h1 style={{ fontFamily: C.serif, fontSize: 24, margin: '0 0 6px', color: C.ink }}>Feedback review</h1>
        <p style={{ color: C.muted, fontSize: 14, margin: '0 0 20px', lineHeight: 1.5 }}>Enter the stakeholder review passcode to see submitted feedback. This is separate from the passcode used to access the app itself.</p>
        <label htmlFor="review-passcode" style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4, color: C.ink }}>Review passcode</label>
        <input id="review-passcode" type="password" value={passcode} onChange={e => setPasscode(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') submit(); }} autoFocus disabled={busy}
          style={{ width: '100%', boxSizing: 'border-box', padding: '10px 12px', fontSize: 15, border: `1px solid ${C.muted}`, borderRadius: 4, fontFamily: C.sans }} />
        {err && <div role="alert" style={{ color: C.bad, fontSize: 14, marginTop: 8 }}>{err}</div>}
        <button onClick={submit} disabled={busy || !passcode.trim()}
          style={{ marginTop: 16, width: '100%', background: C.accent, color: '#fff', border: 'none', padding: '11px 16px', borderRadius: 4, cursor: 'pointer', fontSize: 15, opacity: busy || !passcode.trim() ? 0.6 : 1 }}>
          {busy ? 'Checking...' : 'View feedback'}
        </button>
        <p style={{ marginTop: 20 }}>
          <a href="/" style={{ color: C.accent, fontSize: 13, textDecoration: 'underline' }}>Back to the app</a>
        </p>
      </div>
    </div>
  );
};
