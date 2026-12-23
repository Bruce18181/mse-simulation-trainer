// One place to look up any standardised-patient case by id, whether it is a practice case
// (siti.ts) or an assessment-only case (formalCases.ts). Used by history and reports so a saved
// formal attempt reopens with the right patient, not the Mdm Siti fallback.
import { SITI_CASES, type SitiCase } from './siti';
import { FORMAL_CASES } from './formalCases';

export const ALL_CASES: SitiCase[] = [...SITI_CASES, ...FORMAL_CASES];

export const findCase = (id: string): SitiCase => ALL_CASES.find(c => c.id === id) || SITI_CASES[0];

export const isFormalCase = (id: string | undefined): boolean => !!id && FORMAL_CASES.some(c => c.id === id);
