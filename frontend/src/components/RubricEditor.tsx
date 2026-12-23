import { useState } from 'react';
import { RUBRIC, type RubricDomain } from '../scenario';
import { C } from '../theme';

export const STORAGE_KEY = 'mse-rubric-v1';
export const defaultRubric = (): RubricDomain[] => RUBRIC.map(r => ({ ...r, weight: 1 }));
export const loadRubric = (): RubricDomain[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    if (Array.isArray(parsed) && parsed.length) return parsed;
  } catch { /* ignore */ }
  return defaultRubric();
};
export const saveRubric = (r: RubricDomain[]) => { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(r)); } catch { /* ignore */ } };

interface Props { rubric: RubricDomain[]; onSave: (r: RubricDomain[]) => void; onClose: () => void }

export const RubricEditor = ({ rubric, onSave, onClose }: Props) => {
  const [draft, setDraft] = useState<RubricDomain[]>(() => rubric.map(r => ({ ...r, weight: r.weight ?? 1 })));
  const [undo, setUndo] = useState<{ label: string; prev: RubricDomain[] } | null>(null);
  const [saved, setSaved] = useState(false);

  const change = (next: RubricDomain[], undoLabel?: string) => {
    if (undoLabel) setUndo({ label: undoLabel, prev: draft });
    setDraft(next); setSaved(false);
  };
  const update = (i: number, patch: Partial<RubricDomain>) => change(draft.map((d, j) => (j === i ? { ...d, ...patch } : d)));
  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir; if (j < 0 || j >= draft.length) return;
    const n = [...draft]; [n[i], n[j]] = [n[j], n[i]]; change(n);
  };
  const remove = (i: number) => change(draft.filter((_, j) => j !== i), `Removed "${draft[i].name || 'domain'}"`);
  const add = () => change([...draft, { id: `d${Date.now().toString(36)}`, name: '', expects: '', weight: 1 }]);
  const reset = () => change(defaultRubric(), 'Rubric reset to the default 10 domains');

  const invalid = draft.length === 0 || draft.some(d => !d.name.trim() || !d.expects.trim());
  const totalWeight = draft.reduce((a, d) => a + (d.weight ?? 1), 0);
  const save = () => { if (invalid) return; const clean = draft.map(d => ({ ...d, name: d.name.trim(), expects: d.expects.trim() })); onSave(clean); setSaved(true); };

  return (
    <div>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: 12, justifyContent: 'space-between' }}>
        <h2 style={{ margin: 0, fontFamily: C.serif, fontSize: 24 }}>Edit rubric</h2>
        <button onClick={onClose} style={ghost}>Back to the scenario</button>
      </div>
      <p style={{ color: C.muted, fontSize: 14, margin: '6px 0 14px' }}>
        {draft.length} domains · total weight {totalWeight} · each domain is scored 0 to 3, then multiplied by its weight.
      </p>

      <div style={{ display: 'flex', flexDirection: 'column' }}>
        {draft.map((d, i) => (
          <div key={d.id} style={{ display: 'flex', flexWrap: 'wrap', gap: 12, padding: '14px 0', borderTop: `1px solid ${C.line}` }}>
            <div style={{ width: 28, fontFamily: C.serif, fontSize: 18, color: C.muted, paddingTop: 22 }}>{i + 1}</div>
            <div style={{ flex: '1 1 220px', minWidth: 0 }}>
              <label htmlFor={`n-${d.id}`} style={lbl}>Domain name</label>
              <input id={`n-${d.id}`} value={d.name} onChange={e => update(i, { name: e.target.value })} style={{ ...field, borderColor: d.name.trim() ? C.muted : C.bad }} />
              <label htmlFor={`w-${d.id}`} style={{ ...lbl, marginTop: 8 }}>Weight</label>
              <select id={`w-${d.id}`} value={d.weight ?? 1} onChange={e => update(i, { weight: Number(e.target.value) })} style={{ ...field, width: 90 }}>
                {[0.5, 1, 1.5, 2, 3].map(w => <option key={w} value={w}>{w}x</option>)}
              </select>
            </div>
            <div style={{ flex: '3 1 300px', minWidth: 0 }}>
              <label htmlFor={`e-${d.id}`} style={lbl}>What a strong performance includes</label>
              <textarea id={`e-${d.id}`} value={d.expects} onChange={e => update(i, { expects: e.target.value })} rows={3}
                style={{ ...field, resize: 'vertical', lineHeight: 1.5, borderColor: d.expects.trim() ? C.muted : C.bad }} />
            </div>
            <div style={{ display: 'flex', gap: 6, alignItems: 'flex-start', paddingTop: 20 }}>
              <button onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up" style={icon}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M6 15l6-6 6 6" /></svg>
              </button>
              <button onClick={() => move(i, 1)} disabled={i === draft.length - 1} aria-label="Move down" style={icon}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
              </button>
              <button onClick={() => remove(i)} aria-label={`Remove ${d.name || 'domain'}`} style={{ ...icon, color: C.bad }}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" /></svg>
              </button>
            </div>
          </div>
        ))}
        {draft.length === 0 && <p style={{ color: C.muted, borderTop: `1px solid ${C.line}`, paddingTop: 14 }}>The rubric has no domains. Add at least one to evaluate attempts.</p>}
      </div>

      {undo && (
        <div role="status" style={{ display: 'flex', gap: 12, alignItems: 'center', fontSize: 14, margin: '8px 0', color: C.ink }}>
          {undo.label}.
          <button onClick={() => { setDraft(undo.prev); setUndo(null); setSaved(false); }} style={linkBtn}>Undo</button>
        </div>
      )}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', borderTop: `1px solid ${C.line}`, paddingTop: 14 }}>
        <button onClick={add} style={ghost}>Add domain</button>
        <button onClick={reset} style={ghost}>Reset to default</button>
        <span style={{ flex: 1 }} />
        {invalid && draft.length > 0 && <span style={{ color: C.bad, fontSize: 13 }}>Every domain needs a name and a description.</span>}
        {saved && !invalid && <span role="status" style={{ color: C.good, fontSize: 14 }}>Rubric saved. New evaluations will use it.</span>}
        <button onClick={save} disabled={invalid} style={{ ...primary, opacity: invalid ? 0.6 : 1 }}>Save rubric</button>
      </div>
    </div>
  );
};

const lbl: React.CSSProperties = { display: 'block', fontSize: 13, color: C.muted, marginBottom: 4 };
const field: React.CSSProperties = { width: '100%', boxSizing: 'border-box', padding: '8px 10px', fontSize: 14, border: `1px solid ${C.muted}`, borderRadius: 4, fontFamily: C.sans, background: '#fff', color: C.ink };
const ghost: React.CSSProperties = { background: 'transparent', border: `1px solid ${C.ink}`, color: C.ink, padding: '8px 14px', borderRadius: 4, cursor: 'pointer', fontSize: 14 };
const primary: React.CSSProperties = { background: C.accent, color: '#fff', border: 'none', padding: '9px 16px', borderRadius: 4, cursor: 'pointer', fontSize: 15 };
const icon: React.CSSProperties = { background: '#fff', border: `1px solid ${C.line}`, color: C.ink, width: 32, height: 32, borderRadius: 4, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' };
const linkBtn: React.CSSProperties = { background: 'none', border: 'none', color: C.accent, textDecoration: 'underline', cursor: 'pointer', fontSize: 14, padding: 0 };
