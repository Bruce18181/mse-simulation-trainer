import { useState } from 'react';
import { C } from '../theme';

interface Props {
  onSubmit: (name: string) => void;
  onCancel?: () => void;
  title?: string;
  description?: string;
}

export const IdentityGate = ({
  onSubmit,
  onCancel,
  title = 'Who is practising today?',
  description = 'Your name is saved with your quizzes, practice sessions and assessments, so your own history stays separate from anyone else who uses this device or sign-in.',
}: Props) => {
  const [name, setName] = useState('');
  const submit = () => { if (name.trim()) onSubmit(name.trim()); };
  return (
    <div style={{ maxWidth: 440, borderTop: `1px solid ${C.line}`, borderBottom: `1px solid ${C.line}`, padding: '20px 0', margin: '16px 0' }}>
      <h2 style={{ fontFamily: C.serif, fontSize: 20, margin: '0 0 6px' }}>{title}</h2>
      <p style={{ color: C.muted, fontSize: 14, lineHeight: 1.55, margin: '0 0 14px' }}>{description}</p>
      <label htmlFor="participant-name" style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>Your name</label>
      <input id="participant-name" value={name} onChange={e => setName(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') submit(); }}
        placeholder="e.g. Priya Nair" autoFocus
        style={{ width: '100%', boxSizing: 'border-box', padding: '9px 12px', fontSize: 15, border: `1px solid ${C.muted}`, borderRadius: 4, fontFamily: C.sans }} />
      <div style={{ display: 'flex', gap: 10, marginTop: 12, alignItems: 'center' }}>
        <button onClick={submit} disabled={!name.trim()}
          style={{ background: C.accent, color: '#fff', border: 'none', padding: '9px 16px', borderRadius: 4, cursor: 'pointer', fontSize: 15, opacity: name.trim() ? 1 : 0.6 }}>
          Continue
        </button>
        {onCancel && <button onClick={onCancel} style={{ background: 'none', border: 'none', color: C.accent, textDecoration: 'underline', cursor: 'pointer', fontSize: 14, padding: 0 }}>Cancel</button>}
      </div>
    </div>
  );
};
