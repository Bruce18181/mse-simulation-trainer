import { aiClient, defineTool, AIInferenceError } from './apiClient';
import { MODEL_ID, RUBRIC, SCENARIO, type RubricDomain } from './scenario';
import type { Scenario } from './scenarios';

export interface Msg { role: 'nurse' | 'patient'; text: string }
export interface DomainScore { id: string; score: number; evidence: string; feedback: string }
export interface Evaluation { domains: DomainScore[]; overall: string; strengths: string[]; improvements: string[]; safety_flag: string }

export const errText = (e: unknown) =>
  e instanceof AIInferenceError ? e.message : e instanceof Error ? e.message : 'Something went wrong. Please try again.';

// Human mood and recall drift from one moment to the next, so a real patient asked the
// same question twice in one sitting rarely answers with identical wording, length or
// emphasis — even when the underlying clinical picture hasn't changed. These pools give
// each AI reply call a fresh, randomly-picked "moment" to answer from, so repeats vary
// naturally instead of the model settling into a single canned phrasing.
const DELIVERY_STYLES = [
  'a little more talkative and forthcoming than your baseline right now',
  'slightly more guarded and clipped than your baseline right now',
  'momentarily distracted, as if something briefly pulled your attention away before you answer',
  'speaking at your ordinary baseline pace and openness',
  'a touch more tired and slower to find words than a moment ago',
  'briefly more irritable, as if the question is wearing on you',
  'a bit more reflective, pausing as if reconsidering how to put it',
];
const PHRASING_NUDGES = [
  'Answer this time with noticeably different wording and sentence structure than you might have used earlier for a similar question — same facts, fresh phrasing.',
  'Keep this answer shorter and more clipped than usual.',
  'Let this answer run slightly longer, with a bit more unprompted detail or a tangent.',
  'If this or a close variant of this question was asked earlier in the conversation, do not reuse the same sentences — restate it in a new way, and it is natural to add a small new detail, hedge, or express mild frustration at repeating yourself.',
  'Use at least one different concrete word choice or example than you likely used earlier for this topic.',
];

const pick = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)];

// Plain-text similarity (word-overlap ratio) used to detect when the simulated patient keeps
// giving the same or near-identical reply, independent of exact wording. No AI call needed.
// Mirrors the same helper used by the Mdm Siti practice engine (sitiAi.ts) so both modules
// apply the same "stuck" detection.
const words = (s: string) => new Set(s.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(w => w.length > 2));
export const textSimilarity = (a: string, b: string): number => {
  const wa = words(a), wb = words(b);
  if (!wa.size || !wb.size) return 0;
  let overlap = 0;
  for (const w of wa) if (wb.has(w)) overlap++;
  return overlap / Math.min(wa.size, wb.size);
};

// True once the learner has asked (more than 3 lines =) 4+ nurse turns and the most recent
// patient replies are substantially repeating one another.
export const repliesAreStuck = (history: Msg[], threshold = 0.6): boolean => {
  const patientTexts = history.filter(m => m.role === 'patient').map(m => m.text);
  if (patientTexts.length < 4) return false;
  const recent = patientTexts.slice(-4);
  let similarPairs = 0;
  for (let i = 1; i < recent.length; i++) {
    if (textSimilarity(recent[i - 1], recent[i]) >= threshold) similarPairs++;
  }
  return similarPairs >= 3;
};

// Deterministic, no-AI-call guided prompts for Scenario 1: suggest rubric domains the nurse
// has not yet asked about (judged by whether the domain's own keywords appear anywhere in the
// nurse's questions so far), to help a learner who is stuck move the interview forward.
const genericInterviewPrompts = [
  'Try a different, open-ended question instead of rephrasing the last one.',
  'Reflect back what they just said, then pause to let them continue.',
  'Ask about a new area of the mental state exam you have not covered yet.',
  'Summarise what you have heard so far and check you understood it correctly.',
];
export function guidedPrompts(rubricDomains: RubricDomain[], history: Msg[]): string[] {
  const nurseText = history.filter(m => m.role === 'nurse').map(m => m.text).join(' ').toLowerCase();
  const uncovered = rubricDomains.filter(d => {
    const nameWords = d.name.toLowerCase().split(/[^a-z]+/).filter(w => w.length > 3);
    return !nameWords.some(w => nurseText.includes(w));
  });
  const suggestions: string[] = [];
  for (const d of uncovered) {
    suggestions.push(`${d.name}: ${d.expects.split('.')[0].trim()}.`);
    if (suggestions.length >= 3) break;
  }
  while (suggestions.length < 3) {
    const g = genericInterviewPrompts[suggestions.length % genericInterviewPrompts.length];
    if (!suggestions.includes(g)) suggestions.push(g);
  }
  return suggestions.slice(0, 3);
}

export async function patientReply(history: Msg[], scenario: Scenario = SCENARIO as unknown as Scenario): Promise<string> {
  // Converse requires starting with user; prepend context as user turn
  const messages: any[] = [
    { role: 'user', content: [{ text: '[Simulation begins. The nurse enters the room.]' }] },
    { role: 'assistant', content: [{ text: scenario.opening }] },
  ];
  for (const m of history) {
    const role = m.role === 'nurse' ? 'user' : 'assistant';
    const last = messages[messages.length - 1];
    if (last.role === role) last.content[0].text += '\n' + m.text;
    else messages.push({ role, content: [{ text: m.text }] });
  }
  const variability = `\n\nMoment-to-moment variation (applies to this reply only, and resets fresh for every reply — do not let it accumulate or carry a "character arc"): right now you are ${pick(DELIVERY_STYLES)}. ${pick(PHRASING_NUDGES)} Never let this variation change the underlying clinical facts, beliefs, or risk status established for this character — only the delivery, wording, and level of detail may drift.`;
  const systemPrompt = scenario.patientPrompt + variability;
  const resp: any = await aiClient.invoke({ modelId: MODEL_ID, messages, systemPrompt, inferenceConfig: { maxTokens: 400 } } as any);
  const text = (resp?.content || []).map((b: any) => b.text || '').join('').trim();
  if (!text) throw new Error('The patient did not respond. Please try again.');
  return text;
}

export async function scenarioCoach(history: Msg[], scenario: Scenario = SCENARIO as unknown as Scenario): Promise<string> {
  const transcript = [`PATIENT: ${scenario.opening}`, ...history.map(m => `${m.role === 'nurse' ? 'NURSE' : 'PATIENT'}: ${m.text}`)].join('\n');
  const resp: any = await aiClient.invoke({ modelId: MODEL_ID, systemPrompt: scenario.coachPrompt, messages: [{ role: 'user', content: [{ text: `Practice transcript so far:\n${transcript}` }] }], inferenceConfig: { maxTokens: 400 } } as any);
  const t = (resp?.content || []).map((b: any) => b.text || '').join('').trim();
  if (!t) throw new Error('The coach did not respond. Please try again.');
  return t;
}

// Split into two concurrent calls (domain scores + overall summary), the same way the Mdm
// Siti assessment engine (sitiAi.ts -> sitiAssess) splits its own evaluation, rather than one
// single call asking for everything. Two smaller, parallel requests each finish faster than
// one big one for the same total output, which matters because both this Lambda and API
// Gateway's integration have their own ceiling (29-30s) regardless of Bedrock's own output
// limit -- splitting the work is how the Siti engine already stays safely inside that window
// for a comparably-sized rubric, so this mirrors a pattern already proven in production.
const makeDomainsTool = (rubricDomains: RubricDomain[]) => defineTool('submit_domains', 'Submit the rubric domain scores', {
  type: 'object',
  properties: {
    domains: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string', enum: rubricDomains.map(r => r.id) },
          score: { type: 'integer', minimum: 0, maximum: 3 },
          evidence: { type: 'string', description: 'Quote or describe what the nurse did; "Not addressed" if absent' },
          feedback: { type: 'string', description: 'One or two sentences of specific, actionable feedback' },
        },
        required: ['id', 'score', 'evidence', 'feedback'],
      },
    },
  },
  required: ['domains'],
});

const summaryTool = defineTool('submit_summary', 'Submit the overall evaluation summary', {
  type: 'object',
  properties: {
    overall: { type: 'string', description: 'Two to three sentence overall summary' },
    strengths: { type: 'array', items: { type: 'string' } },
    improvements: { type: 'array', items: { type: 'string' } },
    safety_flag: { type: 'string', description: 'Any missed critical risk issue (command hallucinations about neighbour, passive suicidal ideation), or "None"' },
  },
  required: ['overall', 'strengths', 'improvements', 'safety_flag'],
});

const toolInput = (resp: any) => {
  const block = (resp?.content || []).find((b: any) => 'toolUse' in b);
  const input = block?.toolUse?.input;
  return typeof input === 'string' ? JSON.parse(input) : input;
};

export async function evaluate(history: Msg[], notes: string, rubricDomains: RubricDomain[] = RUBRIC, scenario: Scenario = SCENARIO as unknown as Scenario): Promise<Evaluation> {
  const domainsTool = makeDomainsTool(rubricDomains);
  const transcript = [`PATIENT: ${scenario.opening}`, ...history.map(m => `${m.role === 'nurse' ? 'NURSE' : 'PATIENT'}: ${m.text}`)].join('\n');
  const rubric = rubricDomains.map(r => `- ${r.id} (${r.name}): ${r.expects}`).join('\n');
  const base = `Scenario: ${scenario.setting}\n\nRubric domains:\n${rubric}\n\nFull transcript:\n${transcript}\n\nNurse's documented MSE notes:\n${notes.trim() || '(none written)'}`;

  const run = (tool: any, instr: string, maxTokens: number) =>
    aiClient.invoke({
      modelId: MODEL_ID,
      systemPrompt: scenario.evalPrompt,
      messages: [{ role: 'user', content: [{ text: `${base}\n\n${instr}` }] }],
      tools: [tool],
      inferenceConfig: { maxTokens },
    } as any).then(toolInput);

  const [domainsData, summaryData] = await Promise.all([
    run(domainsTool, 'Score every rubric domain exactly once, then call submit_domains.', 3072),
    run(summaryTool, 'Write the overall summary, strengths, improvements and safety flag, then call submit_summary.', 1024),
  ]);
  if (!domainsData?.domains) throw new Error('The evaluation was incomplete. Please try again.');
  return {
    domains: domainsData.domains,
    overall: summaryData?.overall || '',
    strengths: summaryData?.strengths || [],
    improvements: summaryData?.improvements || [],
    safety_flag: summaryData?.safety_flag || 'None',
  } as Evaluation;
}
