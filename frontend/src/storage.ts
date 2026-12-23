// Persistent, per-nurse participant records using Quick's Page Storage (private scope:
// visible only to the signed-in user, so records are automatically scoped to the current
// participant without the app needing to manage identity itself).
import { putPrivateItem, listPrivateItems, PageStorageError } from './storageClient';
import type { Msg, Evaluation } from './ai';
import type { RubricDomain } from './scenario';
import type { SitiMsg, SitiState, Assessment } from './sitiAi';

export const storageErrText = (e: unknown) =>
  e instanceof PageStorageError ? e.message : e instanceof Error ? e.message : 'Could not save this record.';

const uid = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

// ---- Quiz / self-assessment attempts --------------------------------------------------
export interface QuizAttempt { id: string; participant: string; topicId: string; topicName: string; level: string; score: number; correct: number; total: number; date: string }
const QUIZ_TABLE = 'mse-quiz-attempts';

export async function saveQuizAttempt(a: Omit<QuizAttempt, 'id'>): Promise<void> {
  const id = uid();
  await putPrivateItem({ tableName: QUIZ_TABLE, key: id, value: JSON.stringify({ ...a, id }) });
}
export async function listQuizAttempts(): Promise<QuizAttempt[]> {
  const res: any = await listPrivateItems({ tableName: QUIZ_TABLE, sortOrder: 'DESC' });
  const items = res?.items || res?.Items || [];
  return items.map((it: any) => { try { return JSON.parse(it?.value ?? it?.item?.value ?? '{}'); } catch { return null; } }).filter(Boolean);
}

// ---- Self-learning module progress -----------------------------------------------------
// Keyed by participant + domain, so progress for different nurses sharing one sign-in
// does not overwrite each other.
export interface ModuleProgressRecord { participant: string; domainId: string; read?: boolean; level?: number; applied?: boolean; updatedAt: string }
const MODULE_TABLE = 'mse-module-progress';
const slug = (s: string) => (s || 'unspecified').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'unspecified';
const moduleKey = (participant: string, domainId: string) => `${slug(participant)}::${domainId}`;

export async function saveModuleProgress(participant: string, domainId: string, patch: Partial<Omit<ModuleProgressRecord, 'participant' | 'domainId' | 'updatedAt'>>): Promise<void> {
  await putPrivateItem({ tableName: MODULE_TABLE, key: moduleKey(participant, domainId), value: JSON.stringify({ participant, domainId, ...patch, updatedAt: new Date().toISOString() }) });
}
export async function listModuleProgress(): Promise<ModuleProgressRecord[]> {
  const res: any = await listPrivateItems({ tableName: MODULE_TABLE });
  const items = res?.items || res?.Items || [];
  return items.map((it: any) => { try { return JSON.parse(it?.value ?? it?.item?.value ?? '{}'); } catch { return null; } }).filter(Boolean);
}

// ---- Scenario interview attempts (Daniel + all scenarios.ts cases) ---------------------
export interface ScenarioAttempt { id: string; scenario: string; participant: string; completedAt: string; notes: string; msgs: Msg[]; ev: Evaluation; rubric: RubricDomain[] }
const SCENARIO_TABLE = 'mse-scenario-attempts';

export async function saveScenarioAttempt(a: Omit<ScenarioAttempt, 'id'>): Promise<void> {
  const id = uid();
  await putPrivateItem({ tableName: SCENARIO_TABLE, key: id, value: JSON.stringify({ ...a, id }) });
}
export async function listScenarioAttempts(): Promise<ScenarioAttempt[]> {
  const res: any = await listPrivateItems({ tableName: SCENARIO_TABLE, sortOrder: 'DESC' });
  const items = res?.items || res?.Items || [];
  return items.map((it: any) => { try { return JSON.parse(it?.value ?? it?.item?.value ?? '{}'); } catch { return null; } }).filter(Boolean);
}
// Back-compat alias: earlier builds stored only the Daniel case under this name.
export type DanielAttempt = ScenarioAttempt;
export const saveDanielAttempt = (a: Omit<ScenarioAttempt, 'id' | 'scenario'>) => saveScenarioAttempt({ ...a, scenario: 'daniel' });
export const listDanielAttempts = listScenarioAttempts;

// ---- Mdm Siti practice/formal attempts (now a roster of standardised-patient cases) ---------------------
export interface SitiAttempt {
  id: string; scenario: 'siti'; participant: string; mode: 'practice' | 'formal';
  startedAt: string; at: string; mseText: string; assessment: Assessment | null;
  msgs: SitiMsg[]; state: SitiState; versions: Record<string, string>;
  people?: { learner: string; preceptor: string };
  caseId?: string; caseTitle?: string;
}
const SITI_TABLE = 'mse-siti-attempts';

export async function saveSitiAttempt(a: Omit<SitiAttempt, 'id' | 'scenario'>): Promise<void> {
  const id = uid();
  await putPrivateItem({ tableName: SITI_TABLE, key: id, value: JSON.stringify({ ...a, id, scenario: 'siti' }) });
}
export async function listSitiAttempts(): Promise<SitiAttempt[]> {
  const res: any = await listPrivateItems({ tableName: SITI_TABLE, sortOrder: 'DESC' });
  const items = res?.items || res?.Items || [];
  return items.map((it: any) => { try { return JSON.parse(it?.value ?? it?.item?.value ?? '{}'); } catch { return null; } }).filter(Boolean);
}
