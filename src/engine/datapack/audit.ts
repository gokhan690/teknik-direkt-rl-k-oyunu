/**
 * Veri paketi denetimi (V3 §5): ülke ve kulüp başına kapsam sayıları ve sorun listesi. Saf hesap; rapor metni
 * `tests/veri/denetim.test.ts` içinde yazılır (`npm run audit:data`). Sonuçta gerçek ad yoktur: sorunlar paket
 * kimliğiyle (`packKeys`) ve paketteki (benzetilmiş) kulüp adıyla verilir.
 */

import { measuredAttrs } from '../world/packData';
import { isVerifiedSource, packDataInfo, packKeys, packSquadTeams, PACK_FACTS, type DataPack, type PackFactField, type PackSquadPlayer } from './schema';

/** Bir oyuncu kümesinin (kulüp ya da ülke) kapsam sayıları. */
export interface AuditCounts {
  players: number;
  /** Kaynak eşleşmesi: ansiklopedi madde numarası, federasyon kişi kaydı, kadro listesi satırı bağlantısı. */
  wiki: number;
  sid: number;
  linked: number;
  /** Hiçbir kaynakla eşleşmeyen (madde numarası, kişi kaydı ve bağlantı yok). */
  unmatched: number;
  /** Doğum yılı, tam doğum günü, boy, kilo, ayak, forma numarası, kulübe katılış, kariyer, milli takım, ikinci uyruk. */
  born: number;
  birthday: number;
  height: number;
  weight: number;
  foot: number;
  shirt: number;
  since: number;
  career: number;
  intl: number;
  nat2: number;
  /** Alan × oyuncu hücreleri: resmî kaynaklı (doğrulanmış) ve basın kaynaklı (teyitli ama doğrulanmamış). */
  officialCells: number;
  pressCells: number;
  /** Açıklanan sözleşme (kaynaklı), bunların doğrulanmış olanı, bitiş yılı ve ücreti açıklananlar. */
  deals: number;
  dealsVerified: number;
  dealEnds: number;
  wages: number;
  /** Kiralık gelen; 1 Temmuz 2026'dan sonra gelen (`move`); başlangıçtan sonra ayrılan (`left`). */
  loans: number;
  later: number;
  left: number;
  /** Gücü tahmin (`est`) ve güven düzeyine göre dağılımı [düşük, orta, yüksek]; ölçülmüş özelliği olan. */
  estimated: number;
  estConf: [number, number, number];
  measured: number;
}

export interface AuditClubRow extends AuditCounts {
  nation: string;
  club: string;
  light: boolean;
  /** Kadro kaynağı karşılaştırması (varsa): kaynaktaki sayı, kaynakta olup pakette olmayan, pakette olup kaynakta olmayan. */
  listed: number | null;
  missing: number | null;
  notInSource: number | null;
}

export interface AuditNationRow extends AuditCounts {
  nation: string;
  clubs: number;
  lightClubs: number;
  /** Kadro kaynağında olup pakette olmayan oyuncu toplamı. */
  missing: number;
}

/**
 * Sorun türleri: kopya kayıt (aynı kişi iki kulüpte), aynı kulüpte aynı forma numarası, kariyerin son kulübü ile
 * paketteki kulübün çelişmesi, maddesindeki kariyeri 2024'ten önce biten (eski madde ya da adaş: elle bakılmalı),
 * olağandışı doğum yılı, eksik sözleşme, tahminî özellik, kaynağı olmayan kayıt.
 */
export const AUDIT_ISSUES = ['duplicate', 'shirtClash', 'careerClub', 'staleCareer', 'ageRange', 'noContract', 'estimatedAttrs', 'unmatched'] as const;
export type AuditIssueKind = (typeof AUDIT_ISSUES)[number];

export interface AuditIssue {
  kind: AuditIssueKind;
  nation: string;
  club: string;
  key: string;
}

export interface PackAudit {
  version: string;
  nations: AuditNationRow[];
  clubs: AuditClubRow[];
  /** Tür başına sorun sayısı (`AUDIT_ISSUES` sırasıyla) ve örnekler (tür başına en çok `sample` tane). */
  issueCounts: number[];
  issues: AuditIssue[];
  /** Ansiklopedi maddesi olan oyuncularda kaynakla teyit edilemeyen temel alan sayısı (`PACK_FACTS` sırasıyla). */
  unconfirmed: number[];
  totals: AuditCounts;
}

function emptyCounts(): AuditCounts {
  return {
    players: 0, wiki: 0, sid: 0, linked: 0, unmatched: 0, born: 0, birthday: 0, height: 0, weight: 0, foot: 0, shirt: 0, since: 0, career: 0, intl: 0, nat2: 0,
    officialCells: 0, pressCells: 0, deals: 0, dealsVerified: 0, dealEnds: 0, wages: 0, loans: 0, later: 0, left: 0, estimated: 0,
    estConf: [0, 0, 0], measured: 0,
  };
}

const COUNT_KEYS = Object.keys(emptyCounts()).filter((k) => k !== 'estConf') as (keyof Omit<AuditCounts, 'estConf'>)[];

function addInto(into: AuditCounts, from: AuditCounts): void {
  for (const k of COUNT_KEYS) into[k] += from[k];
  for (let i = 0; i < 3; i++) into.estConf[i]! += from.estConf[i]!;
}

/** Kariyer başlangıcı: bu günden sonra gelen oyuncu başlangıçta kulüpte değildir. */
const START = '2026-07-01';

function countPlayer(pack: DataPack, p: PackSquadPlayer, c: AuditCounts): void {
  c.players++;
  if (p.wiki !== undefined) c.wiki++;
  if (p.sid !== undefined) c.sid++;
  if (p.link !== undefined) c.linked++;
  if (p.wiki === undefined && p.sid === undefined && p.link === undefined) c.unmatched++;
  if (p.born !== undefined) c.born++;
  if (p.bd !== undefined) c.birthday++;
  if (p.h !== undefined) c.height++;
  if (p.w !== undefined) c.weight++;
  if (p.foot !== undefined) c.foot++;
  if (p.no !== undefined) c.shirt++;
  if (p.since !== undefined) c.since++;
  if (p.car !== undefined) c.career++;
  if (p.intl !== undefined) c.intl++;
  if (p.nat2 !== undefined) c.nat2++;
  for (const field of PACK_FACTS) {
    const f = p.facts?.[field];
    if (f && isVerifiedSource(pack, f.src)) c.officialCells++;
    else if (f || p.press?.includes(field)) c.pressCells++;
  }
  if (p.deal) {
    c.deals++;
    if (isVerifiedSource(pack, p.deal.src)) c.dealsVerified++;
    if (p.deal.until !== undefined) c.dealEnds++;
    if (p.deal.wage !== undefined || (p.deal.wages?.length ?? 0) > 0) c.wages++;
  }
  if (p.loan) c.loans++;
  if (p.move && p.move.date > START) c.later++;
  if (p.left) c.left++;
  if (p.est) {
    c.estimated++;
    c.estConf[Math.min(3, Math.max(1, p.est.conf)) - 1]!++;
  }
  if (measuredAttrs(p).length > 0) c.measured++;
}

/** Paketi denetler. `sample`: tür başına listelenecek en çok sorun örneği. */
export function auditPack(pack: DataPack, sample = 20): PackAudit {
  const keys = packKeys(pack);
  const clubs: AuditClubRow[] = [];
  const issues: AuditIssue[] = [];
  const issueCounts = AUDIT_ISSUES.map(() => 0);
  const unconfirmed = PACK_FACTS.map(() => 0);
  const issue = (kind: AuditIssueKind, nation: string, club: string, p: PackSquadPlayer): void => {
    const index = AUDIT_ISSUES.indexOf(kind);
    issueCounts[index]!++;
    if (issues.filter((x) => x.kind === kind).length < sample) issues.push({ kind, nation, club, key: keys.get(p) ?? '' });
  };
  // Kopya: aynı kişi (uyruk, ad, doğum yılı) ya da aynı dış kimlik iki ayrı kulüpte.
  const seen = new Map<string, string>();
  const teams = packSquadTeams(pack.nations);
  for (const team of teams) {
    const at = `${team.nation.code}|${team.name}`;
    const counts = emptyCounts();
    const shirts = new Map<number, number>();
    for (const p of team.players) {
      countPlayer(pack, p, counts);
      const person = [`p:${p.nat ?? team.nation.code}|${p.first}|${p.last}|${p.born ?? 0}`];
      if (p.wiki !== undefined) person.push(`w:${p.wiki}`);
      if (p.sid !== undefined) person.push(`s:${p.sid}`);
      let duplicate = false;
      for (const id of person) {
        const other = seen.get(id);
        if (other !== undefined && other !== at) duplicate = true;
        seen.set(id, at);
      }
      if (duplicate) issue('duplicate', team.nation.code, team.name, p);
      // Forma numarası kaynağın okunduğu güne aittir: sonradan ayrılan ile yerine gelen aynı numarayı taşıyabilir.
      if (p.no !== undefined && !p.left) shirts.set(p.no, (shirts.get(p.no) ?? 0) + 1);
      const last = p.car?.[p.car.length - 1];
      if (last?.c !== undefined && last.to === undefined && last.l === undefined && last.c !== team.name && !p.loan && !p.left) {
        issue('careerClub', team.nation.code, team.name, p);
      }
      if (p.car && p.car.every((x) => x.to !== undefined && x.to < 2024 && x.y < 2024)) issue('staleCareer', team.nation.code, team.name, p);
      if (p.born !== undefined && (p.born < 1980 || p.born > 2011)) issue('ageRange', team.nation.code, team.name, p);
      if (!p.deal) issue('noContract', team.nation.code, team.name, p);
      if (measuredAttrs(p).length === 0) issue('estimatedAttrs', team.nation.code, team.name, p);
      if (p.wiki === undefined && p.sid === undefined && p.link === undefined) issue('unmatched', team.nation.code, team.name, p);
      if (p.wiki !== undefined) {
        PACK_FACTS.forEach((field: PackFactField, i) => {
          // Görünen ad bilerek gerçek addan farklıdır: ad alanı teyit sayımına girmez.
          if (field === 'name') return;
          if (!p.facts?.[field] && !p.press?.includes(field)) unconfirmed[i]!++;
        });
      }
    }
    for (const p of team.players) {
      if (p.no !== undefined && !p.left && (shirts.get(p.no) ?? 0) > 1) issue('shirtClash', team.nation.code, team.name, p);
    }
    clubs.push({
      nation: team.nation.code, club: team.name, light: team.light, ...counts, listed: team.squad?.listed ?? null, missing: team.squad?.missing ?? null,
      notInSource: team.squad?.notInSource ?? null,
    });
  }
  const nations: AuditNationRow[] = [];
  for (const nation of pack.nations) {
    const own = clubs.filter((c) => c.nation === nation.code);
    if (own.length === 0) continue;
    const counts = emptyCounts();
    for (const c of own) addInto(counts, c);
    nations.push({
      nation: nation.code, clubs: own.filter((c) => !c.light).length, lightClubs: own.filter((c) => c.light).length, ...counts,
      missing: own.reduce((n, c) => n + (c.missing ?? 0), 0),
    });
  }
  const totals = emptyCounts();
  for (const n of nations) addInto(totals, n);
  return { version: packDataInfo(pack).version, nations, clubs, issueCounts, issues, unconfirmed, totals };
}
