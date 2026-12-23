import { C } from '../theme';

const ico = { width: 22, height: 22, viewBox: '0 0 24 24', fill: 'none', stroke: C.accent, strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };
const Target = () => <svg {...ico}><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="4.5" /><circle cx="12" cy="12" r="0.6" fill={C.accent} /></svg>;
const Users = () => <svg {...ico}><circle cx="9" cy="8" r="3.2" /><path d="M3.5 19.5c0-3 2.5-5.3 5.5-5.3s5.5 2.3 5.5 5.3" /><circle cx="17" cy="8.5" r="2.4" /><path d="M15.2 14.3c2.4.3 4.3 2.3 4.3 5.2" /></svg>;
const Layers = () => <svg {...ico}><path d="M12 3 2 8l10 5 10-5z" /><path d="M2 13l10 5 10-5" /><path d="M2 18l10 5 10-5" /></svg>;
const Compass = () => <svg {...ico}><circle cx="12" cy="12" r="9" /><path d="m14.5 9.5-1.8 5.3-5.2 1.7 1.8-5.3z" /></svg>;
const Flag = () => <svg {...ico}><path d="M6 21V4" /><path d="M6 4h12l-3 4 3 4H6" /></svg>;

const Section = ({ Icon, title, children }: { Icon: () => JSX.Element; title: string; children: React.ReactNode }) => (
  <div style={{ borderTop: `1px solid ${C.line}`, paddingTop: 18, marginTop: 18 }}>
    <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginBottom: 6 }}>
      <Icon />
      <h2 style={{ fontFamily: C.serif, fontSize: 20, margin: 0, fontWeight: 600 }}>{title}</h2>
    </div>
    <div style={{ fontSize: 15, lineHeight: 1.65, color: C.ink }}>{children}</div>
  </div>
);

export const CoverPage = ({ onContinue }: { onContinue: () => void }) => (
  <div style={{ maxWidth: 820 }}>
    <h1 style={{ fontFamily: C.serif, fontSize: 'clamp(28px, 4.5vw, 38px)', margin: '6px 0 8px', fontWeight: 600, lineHeight: 1.15 }}>
      AI Preceptor – Mental State Examination (MSE)
    </h1>
    <p style={{ margin: '0 0 4px', color: C.accent, fontSize: 15, fontWeight: 600, letterSpacing: 0.2 }}>
      Learn • Practise • Assess • Improve
    </p>
    <p style={{ margin: '8px 0 4px', color: C.muted, fontSize: 16, lineHeight: 1.6 }}>
      An AI-enabled learning and competency development platform designed to support nurses in acquiring,
      practising and demonstrating Mental State Examination (MSE) competencies through interactive learning,
      realistic patient simulations and structured assessments.
    </p>

    <Section Icon={Target} title="Purpose">
      <p style={{ margin: '0 0 10px' }}>
        This platform aims to enhance nursing competency development by providing a flexible, accessible and
        standardised approach to MSE training and assessment.
      </p>
      <p style={{ margin: '0 0 10px' }}>
        Nurses can learn at their own pace, conduct interactive interviews with AI-simulated patients, practise
        clinical reasoning and MSE documentation, receive personalised feedback, and track their learning and
        competency progress over time.
      </p>
      <p style={{ margin: '0 0 10px' }}>The platform supports three key learning components:</p>
      <ul style={{ margin: 0, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 6 }}>
        <li><strong>Self-Directed Learning</strong>: Develop foundational knowledge and understanding of MSE concepts through structured learning modules and interactive knowledge checks.</li>
        <li><strong>AI Simulation Practice</strong>: Strengthen clinical interviewing, observation, assessment and documentation skills through realistic psychiatric patient scenarios in a safe learning environment.</li>
        <li><strong>Competency Assessment</strong>: Demonstrate MSE competency through structured AI-assisted assessments, guided by standardised assessment criteria and subject to final preceptor review and sign-off.</li>
      </ul>
    </Section>

    <Section Icon={Users} title="Who Is This Platform For?">
      <ul style={{ margin: 0, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 6 }}>
        <li><strong>New Nurses</strong>: Develop foundational MSE knowledge and accelerate competency acquisition.</li>
        <li><strong>Practising Nurses</strong>: Strengthen clinical assessment skills and support ongoing competency development and reassessment.</li>
        <li><strong>Nurse Educators and Preceptors</strong>: Support standardised training, identify individual learning gaps and facilitate more efficient competency assessments.</li>
      </ul>
    </Section>

    <Section Icon={Flag} title="Our Goal">
      <p style={{ margin: 0 }}>
        To transform traditional nursing competency training into a more accessible, personalised, efficient and
        standardised learning experience, while maintaining clinical standards, patient safety and professional
        accountability.
      </p>
    </Section>

    <Section Icon={Layers} title="What's inside">
      <ul style={{ margin: 0, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 6 }}>
        <li><strong>Self-learning</strong> — an interactive module for every MSE domain, with worked examples, sorting exercises and your own practice documentation reviewed by AI.</li>
        <li><strong>AI patient practice</strong> — a coached interview with Mdm Siti, the main practice scenario, with hints and reference material available.</li>
        <li><strong>Competency assessment</strong> — a formal interview with an assessment patient you won't have met in practice, and a structured MSE submission, scored without coaching, with preceptor sign-off.</li>
        <li><strong>Scenarios</strong> — six further AI standardised-patient cases for extra practice across different ages and settings.</li>
        <li><strong>My performance</strong> and <strong>My history</strong> — topic confidence, quiz scores, learning gaps, and a full record of every practice session and assessment you complete.</li>
      </ul>
    </Section>

    <Section Icon={Compass} title="How to use it">
      <ol style={{ margin: 0, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 6 }}>
        <li>If MSE is new to you, start with <strong>Self-learning</strong> to work through each domain before interviewing a patient.</li>
        <li>Use <strong>AI patient practice</strong> to rehearse a full interview with coaching and reference support, then review the feedback against the rubric.</li>
        <li>Try the other <strong>Scenarios</strong> for variety — they exercise the same skills on different ages and presentations, including ones closer to a general ward.</li>
        <li>When you feel ready, attempt the formal <strong>Competency assessment</strong>, which uses a patient you haven't practised with and is scored the same way but without coaching, for preceptor sign-off.</li>
        <li>Check <strong>My performance</strong> and <strong>My history</strong> regularly to see which domains need more practice.</li>
      </ol>
      <p style={{ margin: '10px 0 0', color: C.muted, fontSize: 14 }}>
        If several nurses share this device or sign-in, you'll be asked who is practising before your first
        session each time, so your records stay separate from theirs.
      </p>
    </Section>

    <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 26 }}>
      <button onClick={onContinue}
        style={{ border: 'none', borderRadius: 999, padding: '12px 24px', fontSize: 16, cursor: 'pointer', background: C.ink, color: '#fff' }}>
        Continue to main menu
      </button>
    </div>
  </div>
);
