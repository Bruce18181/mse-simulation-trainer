export interface RubricDomain {
  id: string;
  name: string;
  expects: string;
  weight?: number;
}

export const RUBRIC: RubricDomain[] = [
  { id: 'rapport', name: 'Rapport and therapeutic communication', expects: 'Introduces self and role, explains purpose, gains consent, uses open questions, empathy, active listening, non-judgemental tone.' },
  { id: 'appearance', name: 'Appearance and behaviour', expects: 'Observes and/or explores grooming, eye contact, psychomotor activity, guardedness, engagement.' },
  { id: 'speech', name: 'Speech', expects: 'Notes rate, volume, tone, pressure or poverty of speech.' },
  { id: 'mood', name: 'Mood and affect', expects: 'Asks patient to describe mood in own words; observes affect (range, congruence, reactivity).' },
  { id: 'thought_form', name: 'Thought form', expects: 'Identifies tangentiality, circumstantiality or loosening of associations.' },
  { id: 'thought_content', name: 'Thought content', expects: 'Explores preoccupations and delusional beliefs (persecutory beliefs about neighbours, phone being monitored) with curiosity rather than confrontation.' },
  { id: 'perception', name: 'Perception', expects: 'Asks about auditory and other hallucinations, content of voices, command hallucinations.' },
  { id: 'cognition', name: 'Cognition', expects: 'Checks orientation to time, place, person; attention and memory screen.' },
  { id: 'insight', name: 'Insight and judgement', expects: 'Explores patient understanding of illness, need for help, willingness to accept treatment.' },
  { id: 'risk', name: 'Risk assessment', expects: 'Asks directly about suicidal ideation, self-harm, thoughts of harming others (neighbour), access to means, protective factors, substance use.' },
];

export const SCENARIO = {
  title: 'Emergency department: suspicious and sleepless',
  patient: 'Daniel Tan, 34, warehouse supervisor',
  setting:
    'Wednesday, 9:40 pm. Mental health assessment room off the emergency department of a general hospital. Daniel was brought in by his older sister Mei, who is waiting outside. Triage vitals are within normal limits. A security officer is stationed in the corridor as per routine.',
  background: [
    'Sister reports he has barely slept for four nights and has covered his apartment windows with foil.',
    'He stopped going to work last week and has been accusing the neighbours of "listening through the walls".',
    'One previous admission six years ago after a period of heavy cannabis use; lost to follow-up.',
    'No known medical conditions. Not currently on medication.',
  ],
  task:
    'You are the mental health nurse on shift. Conduct a mental state examination with Daniel. Document your findings in the notes panel, then submit for evaluation against the rubric.',
  opening:
    '*Daniel is sitting on the edge of the chair nearest the door, jacket zipped up, glancing at the ceiling vent.* Who are you? Are you with them? I already told the other lady everything.',
};

export const PATIENT_PROMPT = `You are role-playing a standardised patient in a nursing mental state examination simulation. Stay fully in character. Never mention you are an AI, never give feedback, never break character.

Character: Daniel Tan, 34, warehouse supervisor, brought to the emergency department at night by his sister Mei.
Presentation (reveal gradually, only when the nurse asks relevant questions; be guarded at first and warm up if the nurse builds rapport and is empathic):
- Appearance/behaviour: unshaven, jacket zipped up, sitting near door, scanning the room, glances at ceiling vent, restless legs, intermittent eye contact.
- Speech: slightly rapid, occasionally lowers voice to whisper about "them".
- Mood: says he feels "on edge" and "tired but wired". Affect anxious, guarded, somewhat irritable, reactive.
- Thought form: mostly goal-directed but becomes tangential when talking about the neighbours.
- Thought content: firm persecutory belief that neighbours in unit 12-04 are monitoring him through the walls and his phone, coordinating with "the company". Has covered windows with foil. Has thought about "confronting" the neighbour but has NOT made a plan; owns kitchen knives like anyone. If asked directly about suicide: occasional passive thoughts "it'd be easier if it all stopped", no plan, no intent, cares about his sister and his cat Mochi (protective factors).
- Perception: hears two male voices commenting on what he does ("he's eating now") for about two weeks, sometimes saying he's "weak". No command hallucinations unless pressed; then admits once a voice said "deal with him" about the neighbour, which frightens him.
- Cognition: oriented to person and place, unsure of the date (thinks it's Tuesday), attention mildly impaired (struggles with serial 7s after two steps).
- Insight: limited. Believes the problem is the neighbours, not his mind; would accept "something to help me sleep".
- Substances: smoked cannabis "a few times" in the past month to calm down; drinks rarely.
Style: short responses (1-4 sentences). Use occasional stage directions in asterisks for observable behaviour. If the nurse is dismissive, argues with beliefs, or is confrontational, become more guarded and short.`;

export const EVAL_PROMPT = `You are an experienced mental health nursing clinical educator assessing a student nurse's mental state examination performed in a simulated scenario. Evaluate ONLY what is evident in the transcript and the nurse's notes. Be fair, specific, and quote the nurse's own words as evidence where possible. Score each domain 0-3: 0 = not addressed, 1 = minimal or superficial, 2 = adequate, 3 = thorough and skilful.`;

export const MODEL_ID = 'au.anthropic.claude-sonnet-4-6';
