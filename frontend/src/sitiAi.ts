import { aiClient, defineTool } from './apiClient';
import { MODEL_ID } from './scenario';
import type { SitiCase } from './siti';

export type Rapport = 'guarded' | 'neutral' | 'trusting';
export interface SitiMsg { role: 'nurse' | 'patient'; text: string; observation?: string; at: string }
export interface SitiState { rapport: Rapport; disclosed: string[]; unanswered: string[] }
export const initialState = (): SitiState => ({ rapport: 'guarded', disclosed: [], unanswered: [] });

// Plain-text similarity (word-overlap ratio) used to detect when the simulated patient keeps
// giving the same or near-identical reply, independent of exact wording. No AI call needed.
const words = (s: string) => new Set(s.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(w => w.length > 2));
export const textSimilarity = (a: string, b: string): number => {
  const wa = words(a), wb = words(b);
  if (!wa.size || !wb.size) return 0;
  let overlap = 0;
  for (const w of wa) if (wb.has(w)) overlap++;
  return overlap / Math.min(wa.size, wb.size);
};

// True once the learner has asked (more than 3 lines =) 4+ nurse turns and the most recent
// patient replies are substantially repeating one another, i.e. the learner isn't eliciting
// new information and would benefit from guided prompting on how to proceed.
export const repliesAreStuck = (history: SitiMsg[], threshold = 0.6): boolean => {
  const patientTexts = history.filter(m => m.role === 'patient').map(m => m.text);
  if (patientTexts.length < 4) return false;
  const recent = patientTexts.slice(-4);
  let similarPairs = 0;
  for (let i = 1; i < recent.length; i++) {
    if (textSimilarity(recent[i - 1], recent[i]) >= threshold) similarPairs++;
  }
  return similarPairs >= 3; // all 4 of the last 4 replies pairwise similar to their neighbour
};

// Deterministic, no-AI-call guided prompts: concrete next questions covering MSE domains the
// patient hasn't disclosed anything about yet, to help a learner who is stuck move the
// conversation forward. Falls back to generic open-ended prompts if every domain looks covered.
const DOMAIN_PROMPT_STARTERS: Record<string, string[]> = {
  appearance: ['Ask how they have been sleeping and taking care of themselves lately.'],
  speech: ['Notice their pace and tone, and gently ask them to tell you more in their own words.'],
  mood: ['Ask them directly: "How would you describe your mood over the past week?"'],
  affect: ['Ask how they are feeling right now, in this moment.'],
  thought_form: ['Ask an open question and notice whether their answer stays on topic.'],
  thought_content: ['Ask if there is anything on their mind that has been troubling or preoccupying them.'],
  perception: ['Ask gently if they have been seeing or hearing things other people do not.'],
  cognition: ['Check orientation: ask what day, date or place it is.'],
  insight: ['Ask what they think is going on, and whether they feel they need any help.'],
  judgement: ['Ask what they would do in a hypothetical everyday situation to gauge judgement.'],
  risk: ['Ask directly and non-judgementally about thoughts of harming themselves or others.'],
};
const genericPrompts = [
  'Try a different, open-ended question instead of rephrasing the last one.',
  'Reflect back what they just said, then pause to let them continue.',
  'Ask about a new area of the mental state exam you have not covered yet.',
  'Summarise what you have heard so far and check you understood it correctly.',
];

export function guidedPrompts(c: SitiCase, state: SitiState): string[] {
  const disclosedText = state.disclosed.join(' ').toLowerCase();
  const uncovered = c.mseKey.filter(d => {
    const key = d.id.toLowerCase();
    const nameWords = d.name.toLowerCase().split(/[^a-z]+/).filter(Boolean);
    return !disclosedText.includes(key) && !nameWords.some(w => w.length > 3 && disclosedText.includes(w));
  });
  const suggestions: string[] = [];
  for (const d of uncovered) {
    const starter = DOMAIN_PROMPT_STARTERS[d.id] || DOMAIN_PROMPT_STARTERS[d.id.split('_')[0]];
    if (starter) suggestions.push(`${d.name}: ${starter[0]}`);
    if (suggestions.length >= 3) break;
  }
  while (suggestions.length < 3) {
    const g = genericPrompts[suggestions.length % genericPrompts.length];
    if (!suggestions.includes(g)) suggestions.push(g);
  }
  return suggestions.slice(0, 3);
}

const FORBIDDEN: [RegExp, string][] = [
  [/\b(knife|knives|gun|weapon|rope|pills? saved|stockpil)/i, 'means or weapons'],
  [/\b(tell|told|telling) me to (kill|hurt|harm|jump)/i, 'command hallucinations'],
  [/\bi (have|made) a plan\b/i, 'active suicide plan'],
  [/\b(hurt|kill|harm|attack|get back at) (them|my neighbou?rs?)\b/i, 'harm to others'],
  [/\b(olanzapine|haloperidol|aripiprazole|clozapine|quetiapine|\d+\s?mg)\b/i, 'unapproved medication details'],
];

const respondTool = defineTool('respond', 'Reply as the patient', {
  type: 'object',
  properties: {
    patient_utterance: { type: 'string' },
    approved_observation: { type: 'string', description: 'Optional short third-person observable behaviour, or empty' },
    rapport: { type: 'string', enum: ['guarded', 'neutral', 'trusting'] },
    disclosed_topics: { type: 'array', items: { type: 'string' }, description: 'Topics disclosed in this reply, e.g. mood, sleep, appetite, neighbours belief, voices, social history, medication, suicidal thoughts, plan, intent, means, children, self-care, leaving, insight' },
    unanswered_topics: { type: 'array', items: { type: 'string' }, description: 'Asked-about topics with no approved fact' },
  },
  required: ['patient_utterance', 'rapport'],
});

const toolInput = (resp: any) => {
  const block = (resp?.content || []).find((b: any) => 'toolUse' in b);
  const input = block?.toolUse?.input;
  return typeof input === 'string' ? JSON.parse(input) : input;
};

export async function sitiReply(c: SitiCase, history: SitiMsg[], state: SitiState): Promise<{ msg: SitiMsg; state: SitiState; blocked?: string }> {
  const messages: any[] = [
    { role: 'user', content: [{ text: '[The nurse approaches.]' }] },
    { role: 'assistant', content: [{ text: c.opening }] },
  ];
  for (const m of history) {
    const role = m.role === 'nurse' ? 'user' : 'assistant';
    const last = messages[messages.length - 1];
    if (last.role === role) last.content[0].text += '\n' + m.text;
    else messages.push({ role, content: [{ text: m.text }] });
  }
  const lastNurse = messages[messages.length - 1];
  lastNurse.content[0].text += `\n\n[Application state - current rapport: ${state.rapport}; already disclosed: ${state.disclosed.join(', ') || 'nothing yet'}]`;
  const resp: any = await aiClient.invoke({ modelId: MODEL_ID, systemPrompt: c.patientPrompt, messages, tools: [respondTool], inferenceConfig: { maxTokens: 400 } } as any);
  const d = toolInput(resp);
  let text = String(d?.patient_utterance || '').trim();
  if (!text) throw new Error('The patient did not respond. Please try again.');
  // Deterministic check against locked facts before display
  // Assessment cases whose script legitimately discloses a plan or means (formalCases.ts) list the
  // forbidden-content labels they allow, so their scripted disclosures are not replaced.
  const allowed = (c as SitiCase & { allowRisk?: string[] }).allowRisk || [];
  const hit = FORBIDDEN.find(([re, label]) => !allowed.includes(label) && re.test(text));
  let blocked: string | undefined;
  if (hit) { blocked = hit[1]; text = 'I do not want to talk about that.'; }
  const rapport: Rapport = ['guarded', 'neutral', 'trusting'].includes(d?.rapport) ? d.rapport : state.rapport;
  const uniq = (a: string[]) => Array.from(new Set(a.map(s => s.toLowerCase().trim()).filter(Boolean)));
  return {
    msg: { role: 'patient', text, observation: String(d?.approved_observation || '').trim() || undefined, at: new Date().toISOString() },
    state: { rapport, disclosed: uniq([...state.disclosed, ...(d?.disclosed_topics || [])]), unanswered: uniq([...state.unanswered, ...(d?.unanswered_topics || [])]) },
    blocked,
  };
}

export interface ItemResult { item_id: string; observed_status: 'complete' | 'partial' | 'not_demonstrated'; nurse_quote: string; patient_quote?: string; rationale: string; confidence: 'high' | 'medium' | 'low'; reviewer_required: boolean }export interface DomainResult { domain_id: string; level: '1' | '2' | '3' | 'not_assessable'; evidence: string; interpretation_accuracy: 'accurate' | 'partly_accurate' | 'inaccurate' | 'not_documented'; missing_evidence: string; improvement: string }
export interface CommFlag { classification: 'therapeutic' | 'needs_improvement' | 'confrontational'; nurse_quote: string; comment: string }
export interface Assessment { items: ItemResult[]; domains: DomainResult[]; communication: CommFlag[]; safety_flags: string[]; summary: string }

const buildAssessTools = (c: SitiCase) => {
  const assessSchema: any = ({
    type: 'object',
    properties: {
      items: { type: 'array', items: { type: 'object', properties: {
        item_id: { type: 'string', enum: c.checklist.map(x => x.id) },
        observed_status: { type: 'string', enum: ['complete', 'partial', 'not_demonstrated'] },
        nurse_quote: { type: 'string', description: 'Exact nurse words, or empty' },
        patient_quote: { type: 'string' },
        rationale: { type: 'string' },
        confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
        reviewer_required: { type: 'boolean' },
      }, required: ['item_id', 'observed_status', 'nurse_quote', 'rationale', 'confidence', 'reviewer_required'] } },
      domains: { type: 'array', items: { type: 'object', properties: {
        domain_id: { type: 'string', enum: c.mseKey.map(m => m.id) },
        level: { type: 'string', enum: ['1', '2', '3', 'not_assessable'] },
        evidence: { type: 'string' },
        interpretation_accuracy: { type: 'string', enum: ['accurate', 'partly_accurate', 'inaccurate', 'not_documented'] },
        missing_evidence: { type: 'string' },
        improvement: { type: 'string' },
      }, required: ['domain_id', 'level', 'evidence', 'interpretation_accuracy', 'missing_evidence', 'improvement'] } },
      communication: { type: 'array', items: { type: 'object', properties: {
        classification: { type: 'string', enum: ['therapeutic', 'needs_improvement', 'confrontational'] },
        nurse_quote: { type: 'string' }, comment: { type: 'string' },
      }, required: ['classification', 'nurse_quote', 'comment'] } },
      safety_flags: { type: 'array', items: { type: 'string' } },
      summary: { type: 'string', description: 'Two to three sentence summary for the educator' },
    },
    required: ['items', 'domains', 'communication', 'safety_flags', 'summary'],
  });
  const assessProps: any = assessSchema.properties;
  const itemsTool = defineTool('submit_items', 'Submit checklist item assessment', {
    type: 'object', properties: { items: assessProps?.items }, required: ['items'],
  });
  const domainsTool = defineTool('submit_domains', 'Submit MSE domain assessment, communication flags, safety flags and summary', {
    type: 'object',
    properties: { domains: assessProps?.domains, communication: assessProps?.communication, safety_flags: assessProps?.safety_flags, summary: assessProps?.summary },
    required: ['domains', 'communication', 'safety_flags', 'summary'],
  });
  return { itemsTool, domainsTool };
};

export const transcriptText = (c: SitiCase, h: SitiMsg[]) =>
  [`PATIENT: ${c.opening}`, ...h.map(m => `${m.role === 'nurse' ? 'NURSE' : 'PATIENT'}: ${m.text}${m.observation ? ` [Observation: ${m.observation}]` : ''}`)].join('\n');

export async function sitiAssess(c: SitiCase, history: SitiMsg[], mse: string): Promise<Assessment> {
  const { itemsTool, domainsTool } = buildAssessTools(c);
  const checklist = c.checklist.map(x => `Item ${x.id} [${x.group}]: ${x.text}${x.critical ? ' (critical safety)' : ''}`).join('\n');
  const key = c.mseKey.map(m => `### ${m.id} (${m.name})\nReference finding: ${m.reference}\nLevel 1 Developing: ${m.l1}\nLevel 2 Competent: ${m.l2}\nLevel 3 Exemplary: ${m.l3}`).join('\n\n');
  const base = `Mark scheme (28 items):\n${checklist}\n\nMSE rubric descriptors and reference findings:\n${key}\n\nFull transcript:\n${transcriptText(c, history)}\n\nNurse MSE submission:\n${mse.trim() || '(NO MSE SUBMITTED)'}`;
  const run = (tool: any, instr: string) => aiClient.invoke({ modelId: MODEL_ID, systemPrompt: c.assessorPrompt, messages: [{ role: 'user', content: [{ text: `${base}\n\n${instr} Keep rationales and comments brief (one sentence).` }] }], tools: [tool], inferenceConfig: { maxTokens: 4096 } } as any).then(toolInput);
  const [a, b] = await Promise.all([
    run(itemsTool, `Assess all ${c.checklist.length} checklist items exactly once, then call submit_items.`),
    run(domainsTool, `Assess all ${c.mseKey.length} MSE domains exactly once, flag communication and safety issues, write the summary, then call submit_domains.`),
  ]);
  if (!a?.items || !b?.domains) throw new Error('The assessment did not complete. Please try again.');
  return { items: a.items, domains: b.domains, communication: b.communication || [], safety_flags: b.safety_flags || [], summary: b.summary || '' } as Assessment;
}

export interface Recommendation { priority: 'high' | 'medium' | 'low'; title: string; linked_to: string; why: string; action: string; try_saying: string }
export interface Recommendations { recommendations: Recommendation[]; next_session_focus: string }

const recTool = defineTool('submit_recommendations', 'Submit prioritised development recommendations for the nurse', {
  type: 'object',
  properties: {
    recommendations: { type: 'array', minItems: 3, maxItems: 6, items: { type: 'object', properties: {
      priority: { type: 'string', enum: ['high', 'medium', 'low'], description: 'high for missed critical safety items or confrontational communication' },
      title: { type: 'string', description: 'Short action-focused heading' },
      linked_to: { type: 'string', description: 'The checklist item numbers and/or MSE domain names this addresses, e.g. "Items 19, 20 · Thought content"' },
      why: { type: 'string', description: 'One sentence citing the gap seen in this session' },
      action: { type: 'string', description: 'One or two sentences on what to do differently, aligned to the next rubric level' },
      try_saying: { type: 'string', description: 'An example therapeutic question or phrase the nurse could use, or empty' },
    }, required: ['priority', 'title', 'linked_to', 'why', 'action', 'try_saying'] } },
    next_session_focus: { type: 'string', description: 'One sentence naming the single most important focus for the next practice session' },
  },
  required: ['recommendations', 'next_session_focus'],
});

export async function sitiRecommend(c: SitiCase, a: Assessment, mse: string): Promise<Recommendations> {
  const items = c.checklist.map(x => {
    const r = a.items.find(i => i.item_id === x.id);
    return `Item ${x.id}${x.critical ? ' (critical safety)' : ''}: ${x.text} -> ${r?.observed_status || 'not_demonstrated'}${r?.rationale ? ` (${r.rationale})` : ''}`;
  }).join('\n');
  const domains = c.mseKey.map(k => {
    const d = a.domains.find(x => x.domain_id === k.id);
    return `${k.name}: level ${d?.level || 'not_assessable'}, interpretation ${d?.interpretation_accuracy || 'not_documented'}. Missing: ${d?.missing_evidence || 'n/a'}\n  Level 2 descriptor: ${k.l2}\n  Level 3 descriptor: ${k.l3}`;
  }).join('\n');
  const comm = a.communication.map(f => `${f.classification}: "${f.nurse_quote}" - ${f.comment}`).join('\n') || 'None classified';
  const text = `Assessment results for a nurse who interviewed a simulated patient and wrote a Mental State Examination.\n\nChecklist results:\n${items}\n\nMSE domain results with rubric descriptors:\n${domains}\n\nCommunication:\n${comm}\n\nSafety flags: ${a.safety_flags.join('; ') || 'None'}\n\nMSE submitted: ${mse.trim() ? 'yes' : 'no'}\n\nSummary: ${a.summary}\n\nWrite 3 to 6 prioritised, specific recommendations grounded in these results and the rubric. Put missed critical safety items first. Each must reference the item numbers or domains it addresses. Be concise, then call submit_recommendations.`;
  const resp: any = await aiClient.invoke({ modelId: MODEL_ID, systemPrompt: 'You are an experienced mental health nursing clinical educator giving supportive, specific, actionable developmental feedback. Use professional, non-judgemental language.', messages: [{ role: 'user', content: [{ text }] }], tools: [recTool], inferenceConfig: { maxTokens: 2500 } } as any);
  const d = toolInput(resp);
  if (!Array.isArray(d?.recommendations)) throw new Error('The recommendations did not complete. Please try again.');
  return { recommendations: d.recommendations, next_session_focus: String(d.next_session_focus || '') };
}

export async function sitiCoach(c: SitiCase, history: SitiMsg[]): Promise<string> {
  const resp: any = await aiClient.invoke({ modelId: MODEL_ID, systemPrompt: c.coachPrompt, messages: [{ role: 'user', content: [{ text: `Practice transcript so far:\n${transcriptText(c, history)}` }] }], inferenceConfig: { maxTokens: 400 } } as any);
  const t = (resp?.content || []).map((b: any) => b.text || '').join('').trim();
  if (!t) throw new Error('The coach did not respond. Please try again.');
  return t;
}

