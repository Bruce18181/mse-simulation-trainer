// Tracks "who is using the app right now" so quiz, practice and assessment records can be
// attributed to a real name even when several nurses share one device or one sign-in.
// This is deliberately separate from the signed-in Quick account: Page Storage's private
// scope already keys all records to that account, but on a shared login/device several
// different nurses can be "the current user" at different times, so we still need an
// explicit, visible name to tell their records apart.
import { putPrivateItem, getPrivateItem, PageStorageError } from './storageClient';

const TABLE = 'mse-identity';
const KEY = 'current-participant';

export interface Participant { name: string; setAt: string }

export const identityErrText = (e: unknown) =>
  e instanceof PageStorageError ? e.message : e instanceof Error ? e.message : 'Could not save your name.';

export async function getCurrentParticipant(): Promise<Participant | null> {
  try {
    const res: any = await getPrivateItem({ tableName: TABLE, key: KEY });
    const raw = res?.item?.value ?? res?.value;
    if (!raw) return null;
    const p = JSON.parse(raw);
    return p?.name ? p : null;
  } catch {
    return null;
  }
}

export async function setCurrentParticipant(name: string): Promise<void> {
  await putPrivateItem({ tableName: TABLE, key: KEY, value: JSON.stringify({ name: name.trim(), setAt: new Date().toISOString() }) });
}
