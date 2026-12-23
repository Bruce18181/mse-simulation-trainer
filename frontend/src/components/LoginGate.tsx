import { useState } from 'react';
import { login } from '../auth';
import { C } from '../theme';

export const LoginGate = ({ onSuccess }: { onSuccess: () => void }) => {
  const [passcode, setPasscode] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const submit = async () => {
    if (!passcode.trim() || busy) return;
    setBusy(true); setErr('');
    try { await login(passcode.trim()); onSuccess(); }
    catch (e) { setErr(e instanceof Error ? e.message : 'Could not log in. Please try again.'); }
    finally { setBusy(false); }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: C.bg, fontFamily: C.sans, padding: 24, boxSizing: 'border-box' }}>
      <div style={{ maxWidth: 380, width: '100%' }}>
        <h1 style={{ fontFamily: C.serif, fontSize: 26, margin: '0 0 6px', color: C.ink }}>MSE Simulation Trainer</h1>
        <p style={{ color: C.muted, fontSize: 14, margin: '0 0 20px', lineHeight: 1.5 }}>Enter the passcode to continue.</p>
        <label htmlFor="passcode" style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4, color: C.ink }}>Passcode</label>
        <input id="passcode" type="password" value={passcode} onChange={e => setPasscode(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') submit(); }} autoFocus disabled={busy}
          style={{ width: '100%', boxSizing: 'border-box', padding: '10px 12px', fontSize: 15, border: `1px solid ${C.muted}`, borderRadius: 4, fontFamily: C.sans }} />
        {err && <div role="alert" style={{ color: C.bad, fontSize: 14, marginTop: 8 }}>{err}</div>}
        <button onClick={submit} disabled={busy || !passcode.trim()}
          style={{ marginTop: 16, width: '100%', background: C.accent, color: '#fff', border: 'none', padding: '11px 16px', borderRadius: 4, cursor: 'pointer', fontSize: 15, opacity: busy || !passcode.trim() ? 0.6 : 1 }}>
          {busy ? 'Checking...' : 'Continue'}
        </button>
      </div>
    </div>
  );
};
