/** `ad-lib.mjs` tipleri (testler TypeScript'ten içe aktarır). */

export interface RealEntry {
  ulke: string;
  ad: string;
}
export interface NameForm {
  toks: string[];
  compact: string;
  sorted: string;
  phon: string;
  phonSorted: string;
}
export interface IndexEntry extends NameForm {
  ulke: string;
  ad: string;
}
export interface Hit {
  sev: 'ihlal' | 'supheli';
  rule: string;
  dist: number;
  real: IndexEntry;
}
export interface ClubRef {
  key: string;
  nat: string;
  kind: 'lig' | 'light';
  li: number;
  ti: number;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  team: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  nation: any;
}
export interface TableRow {
  ad: string;
  kisa: string;
  eski: string;
  siddet: 'ihlal' | 'supheli' | 'elle';
  kural: string;
}
export interface NameTable {
  surum: number;
  paketSurumu: string;
  kulupler: Record<string, TableRow>;
}
export interface ApplyResult {
  changed: number;
  skipped: number;
  mismatched: string[];
  missing: string[];
  refs: { team: number; car: number; from: number; owner: number; order: number; cup: number };
  leftovers: number;
}

export const STOP: Set<string>;
export const GENERIC: Set<string>;
export function normTokens(text: string): string[];
export function phon(compact: string): string;
export function lev(a: string, b: string, max?: number): number;
export function form(text: string): NameForm;
export function buildRealIndex(entries: RealEntry[]): IndexEntry[];
export function auditClub(club: { name: string; short?: string; city?: string }, index: IndexEntry[]): { name: Hit | null; short: Hit | null };
export function clubKey(nat: string, kind: 'lig' | 'light', li: number, ti: number): string;
export function oldFp(nat: string, name: string): string;
export const PACK_HEAD: string;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function readPackFile(root: string): { file: string; head: string; tail: string; json: string; pack: any };
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function packClubs(pack: any): ClubRef[];
export function readRealList(root: string, file?: string): RealEntry[] | null;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function structuralChecks(pack: any): string[];
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function renamePack(pack: any, map: Map<string, string>): ApplyResult['refs'];
export function readTable(root: string): NameTable;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function applyTable(pack: any, table: NameTable, siddet?: string[]): ApplyResult;
