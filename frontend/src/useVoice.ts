import { useEffect, useRef, useState } from 'react';

const SR: any = typeof window !== 'undefined' ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition : undefined;

export function useDictation(onText: (finalText: string, interim: string) => void) {
  const [listening, setListening] = useState(false);
  const [error, setError] = useState('');
  const recRef = useRef<any>(null);
  const supported = !!SR;

  useEffect(() => () => { try { recRef.current?.abort(); } catch { /* noop */ } }, []);

  const start = () => {
    if (!SR) { setError('Voice input is not supported in this browser. Try Chrome, Edge or Safari.'); return; }
    setError('');
    const rec = new SR();
    rec.lang = 'en-US';
    rec.continuous = true;
    rec.interimResults = true;
    let finalText = '';
    rec.onresult = (e: any) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript;
        if (e.results[i].isFinal) finalText += t + ' ';
        else interim += t;
      }
      onText(finalText.trim(), interim);
    };
    rec.onerror = (e: any) => {
      const code = e?.error || 'unknown';
      setError(code === 'not-allowed' || code === 'service-not-allowed'
        ? 'Microphone access was blocked. Allow microphone access for this page, or type instead.'
        : code === 'no-speech' ? 'No speech was detected. Try again.' : `Voice input stopped (${code}).`);
      setListening(false);
    };
    rec.onend = () => setListening(false);
    try { rec.start(); recRef.current = rec; setListening(true); }
    catch { setError('Voice input could not start. Type instead.'); }
  };
  const stop = () => { try { recRef.current?.stop(); } catch { /* noop */ } setListening(false); };
  return { supported, listening, error, start, stop, clearError: () => setError('') };
}

export function speak(text: string, opts: { female?: boolean; rate?: number; pitch?: number; onEnd?: () => void } = {}) {
  const synth = (window as any).speechSynthesis;
  if (!synth) { opts.onEnd?.(); return; }
  const clean = text.replace(/\*[^*]+\*/g, '').replace(/\([^)]*\)/g, '').replace(/\.\.\./g, ', ').replace(/\s+/g, ' ').replace(/^[\s,]+/, '').trim();
  if (!clean) { opts.onEnd?.(); return; }
  synth.cancel();
  const u = new SpeechSynthesisUtterance(clean);
  u.lang = 'en-US'; u.rate = opts.rate ?? 1.02; u.pitch = opts.pitch ?? 0.9;
  const voices = synth.getVoices();
  const pick = opts.female
    ? voices.find((v: any) => /en-(SG|MY|GB|AU|IN)/i.test(v.lang) && /female|samantha|karen|moira|serena|zira|susan|aria|jenny|libby|natasha|veena|kate/i.test(v.name))
      || voices.find((v: any) => /en/i.test(v.lang) && /female|samantha|karen|moira|serena|zira|susan|aria|jenny|libby|natasha|veena|kate|google uk english female/i.test(v.name))
    : voices.find((v: any) => /en/i.test(v.lang) && /male|daniel|alex|fred|david/i.test(v.name));
  if (pick) u.voice = pick;
  if (opts.onEnd) { u.onend = () => opts.onEnd!(); u.onerror = () => opts.onEnd!(); }
  synth.speak(u);
}
export const stopSpeaking = () => (window as any).speechSynthesis?.cancel();
