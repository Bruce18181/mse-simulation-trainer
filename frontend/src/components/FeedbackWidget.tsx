// Floating feedback button + modal, visible on every screen of the app (mounted once in
// App.tsx's MainApp). Anyone already using the app (i.e. already past the main passcode) can
// leave feedback; this calls /api/feedback/submit using the regular app session token, no
// separate login needed. Context (which screen the nurse was on) is captured automatically
// from the `page` prop so stakeholders reviewing feedback can see where it came from.
import { useState } from 'react';
import { submitFeedback } from '../feedbackClient';
import { C } from '../theme';

const CATEGORIES = ['Suggestion', 'Bug', 'Content or clinical accuracy', 'Other'];

interface Props { page: string; participant?: string }

export const FeedbackWidget = ({ page, participant = '' }: Props) => {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [rating, setRating] = useState<number | null>(null);
  const [name, setName] = useState(participant);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [sent, setSent] = useState(false);

  const close = () => { setOpen(false); setSent(false); setErr(''); };
  const openFresh = () => { setMessage(''); setCategory(CATEGORIES[0]); setRating(null); setName(participant); setErr(''); setSent(false); setOpen(true); };

  const submit = async () => {
    if (!message.trim() || busy) return;
    setBusy(true); setErr('');
    try {
      await submitFeedback({ message: message.trim(), category, rating: rating ?? undefined, name: name.trim() || undefined, page });
      setSent(true);
    } catch (e) { setErr(e instanceof Error ? e.message : 'Could not send feedback. Please try again.'); }
    finally { setBusy(false); }
  };

  return (
    <>
      <button onClick={openFresh} aria-label="Give feedback"
        style={{ position: 'fixed', right: 20, bottom: 20, zIndex: 20, background: C.accent, color: '#fff', border: 'none', borderRadius: 999, padding: '11px 18px', fontSize: 14, fontWeight: 600, cursor: 'pointer', boxShadow: '0 2px 10px rgba(0,0,0,0.18)' }}>
        Feedback
      </button>
      {open && (
        <div role="dialog" aria-modal="true" aria-label="Give feedback"
          style={{ position: 'fixed', inset: 0, background: 'rgba(31,42,36,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 30, padding: 16, boxSizing: 'border-box' }}
          onClick={e => { if (e.target === e.currentTarget) close(); }}>
          <div style={{ background: '#fff', borderRadius: 8, padding: 24, maxWidth: 480, width: '100%', boxSizing: 'border-box', maxHeight: '90vh', overflowY: 'auto' }}>
            {sent ? (
              <>
                <h2 style={{ fontFamily: C.serif, fontSize: 20, margin: '0 0 8px' }}>Thank you</h2>
                <p style={{ color: C.muted, lineHeight: 1.55, margin: '0 0 16px' }}>Your feedback has been sent to the project team.</p>
                <button onClick={close} style={{ background: C.accent, color: '#fff', border: 'none', padding: '9px 16px', borderRadius: 4, cursor: 'pointer', fontSize: 15 }}>Close</button>
              </>
            ) : (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 }}>
                  <h2 style={{ fontFamily: C.serif, fontSize: 20, margin: 0 }}>Give feedback</h2>
                  <button onClick={close} aria-label="Close" style={{ background: 'none', border: 'none', color: C.muted, cursor: 'pointer', fontSize: 20, lineHeight: 1, padding: 0 }}>&times;</button>
                </div>
                <p style={{ color: C.muted, fontSize: 13, margin: '6px 0 16px', lineHeight: 1.5 }}>Your feedback goes to the project team and may be used to decide future changes to the app.</p>

                <label htmlFor="fb-category" style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>Category</label>
                <select id="fb-category" value={category} onChange={e => setCategory(e.target.value)}
                  style={{ width: '100%', boxSizing: 'border-box', padding: '8px 10px', fontSize: 14, border: `1px solid ${C.muted}`, borderRadius: 4, marginBottom: 12, background: '#fff', color: C.ink }}>
                  {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                </select>

                <label htmlFor="fb-message" style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>Your feedback</label>
                <textarea id="fb-message" value={message} onChange={e => setMessage(e.target.value)} rows={5} maxLength={2000} autoFocus
                  style={{ width: '100%', boxSizing: 'border-box', padding: 10, fontSize: 14, lineHeight: 1.5, border: `1px solid ${C.muted}`, borderRadius: 4, fontFamily: C.sans, resize: 'vertical', marginBottom: 12 }} />

                <div style={{ marginBottom: 12 }}>
                  <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Overall rating (optional)</div>
                  <div role="radiogroup" aria-label="Rating" style={{ display: 'flex', gap: 6 }}>
                    {[1, 2, 3, 4, 5].map(n => (
                      <button key={n} type="button" role="radio" aria-checked={rating === n} onClick={() => setRating(rating === n ? null : n)}
                        style={{ width: 32, height: 32, borderRadius: 4, fontSize: 13, cursor: 'pointer', border: `1px solid ${rating && n <= rating ? C.accent : C.line}`, background: rating && n <= rating ? C.accent : '#fff', color: rating && n <= rating ? '#fff' : C.ink }}>{n}</button>
                    ))}
                  </div>
                </div>

                <label htmlFor="fb-name" style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>Your name (optional)</label>
                <input id="fb-name" value={name} onChange={e => setName(e.target.value)}
                  style={{ width: '100%', boxSizing: 'border-box', padding: '8px 10px', fontSize: 14, border: `1px solid ${C.muted}`, borderRadius: 4, marginBottom: 16, fontFamily: C.sans }} />

                {err && <div role="alert" style={{ color: C.bad, fontSize: 14, marginBottom: 12 }}>{err}</div>}
                <div style={{ display: 'flex', gap: 10 }}>
                  <button onClick={submit} disabled={busy || !message.trim()} style={{ background: C.accent, color: '#fff', border: 'none', padding: '9px 16px', borderRadius: 4, cursor: 'pointer', fontSize: 15, opacity: busy || !message.trim() ? 0.6 : 1 }}>
                    {busy ? 'Sending...' : 'Send feedback'}
                  </button>
                  <button onClick={close} style={{ background: 'transparent', border: `1px solid ${C.ink}`, color: C.ink, padding: '9px 16px', borderRadius: 4, cursor: 'pointer', fontSize: 15 }}>Cancel</button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
};
