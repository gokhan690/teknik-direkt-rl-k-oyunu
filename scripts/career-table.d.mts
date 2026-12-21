/** `career-table.mjs` tipleri (testler TypeScript'ten içe aktarır). */

export type CareerGroup = 'league' | 'cup' | 'leaguecup' | 'continental' | 'other' | 'total';

export interface CompCount {
  apps: number;
  goals: number;
  /** Hücrede sayı vardı ("—" değil). */
  played: boolean;
}

export interface CareerSeason {
  season: number;
  /** Tablodaki kulüp hücresinin sırası (aynı rowspan hücresi = aynı numara). */
  clubId: number;
  club: string;
  clubLink: string | null;
  division: string | null;
  divisionLink: string | null;
  comps: Partial<Record<CareerGroup, CompCount>>;
}

export type CareerFailure =
  | 'noTable' | 'empty' | 'noHeader' | 'national' | 'unknownGroup' | 'duplicateGroup' | 'noClubSeason' | 'noLeague'
  | 'noSeasons' | 'unknownCell' | 'rowMismatch' | 'clubMismatch' | 'careerMismatch';

export type CareerResult =
  | { ok: true; conf: 1 | 2 | 3; seasons: CareerSeason[]; checks: { career: boolean; clubTotals: number; rows: number } }
  | { ok: false; reason: CareerFailure; detail?: unknown };

export interface RawCell {
  raw: string;
  header: boolean;
  rowspan: number;
  colspan: number;
}

export interface RawTable {
  caption: string;
  rows: RawCell[][];
  start: number;
}

export const GROUPS: readonly CareerGroup[];
export function stripRefs(text: string): string;
export function stripTemplates(text: string): string;
export function linkTarget(text: string): string | null;
export function plainText(text: string): string;
export function cellNumber(text: string): { n: number; kind: 'num' | 'dash' | 'unknown' };
export function seasonStart(text: string): number | null;
export function readTables(wikitext: string): RawTable[];
export function toGrid(rows: RawCell[][]): (RawCell | null)[][];
export function columnLayout(grid: (RawCell | null)[][]): Record<string, unknown>;
export function templateLabel(raw: string): string;
export function clubKey(text: string): string;
export function parseCareerTable(table: RawTable): CareerResult;
export function isClubTable(table: RawTable): boolean;
export function careerFromWikitext(wikitext: string): CareerResult;
