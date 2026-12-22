/**
 * Veri paketi denetimi (V3 §5): ülke ve kulüp başına kapsam sayıları ve sorun listesi. Saf hesap; rapor metni
 * `tests/veri/denetim.test.ts` içinde yazılır (`npm run audit:data`). Sonuçta gerçek ad yoktur: sorunlar paket
 * kimliğiyle (`packKeys`) ve paketteki (benzetilmiş) kulüp adıyla verilir.
 */

import { measuredAttrs } from '../world/packData';
import {
  isVerifiedSource, packDataInfo, packJoin, packKeys, packSquadTeams, PACK_FACTS, type DataPack, type PackFactField, type PackSquadPlayer,
} from './schema';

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
 * olağandışı doğum yılı, eksik sözleşme, tahminî özellik, kaynağı olmayan kayıt; V4: adaş, doğumla çelişen kariyer,
 * çelişen ve bilinmeyen katılış tarihi; aynı kulüpte benzer adlı kaynaksız kayıt.
 */
export const AUDIT_ISSUES = [
  'duplicate', 'shirtClash', 'careerClub', 'staleCareer', 'ageRange', 'noContract', 'estimatedAttrs', 'unmatched',
  // V4 A1 — çelişki taraması: adaşlar (birleştirilmez, yalnız listelenir), doğum yılıyla çelişen kariyer, katılış
  // tarihinin kayıtlar arasında çelişmesi, katılış günü bilinmeyen (başlangıçta kulübünde sayılan) kayıt.
  'namesake', 'birthClash', 'joinClash', 'joinUnknown',
  // Aynı kulüpte benzer adlı iki kayıt, biri hiçbir kaynağa bağlı değil (kaynaklı oyuncunun elle yazılmış ikizi olabilir: elle bakılmalı).
  'nearCopy',
] as const;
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
const START_YEAR = 2026;
/** Geliş kaydı ile biyografideki katılış tarihi arasında çelişki sayılan en küçük fark (gün). */
const JOIN_GAP_DAYS = 45;

/** İki tarihin (YYYY-AA-GG; `since` yalnız yıl olabilir) yaklaşık gün farkı. Yalnız yıl verilmişse yıllar karşılaştırılır. */
function joinGap(move: string, since: string): number {
  if (since.length === 4) return since === move.slice(0, 4) ? 0 : 366;
  const days = (iso: string) => Number(iso.slice(0, 4)) * 372 + (Number(iso.slice(5, 7)) - 1) * 31 + Number(iso.slice(8, 10));
  const gap = days(move) - days(since);
  return gap < 0 ? -gap : gap;
}

/** Ad karşılaştırması için sade biçim: küçük harf, aksansız, yalnız a-z. */
function foldName(text: string): string {
  return text.replace(/[ıİ]/g, 'i').normalize('NFD').toLowerCase().replace(/ø/g, 'o').replace(/đ/g, 'd').replace(/ł/g, 'l').replace(/æ/g, 'ae').replace(/ß/g, 'ss').replace(/[^a-z]/g, '');
}

function editDistance(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let diagonal = row[0]!;
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const above = row[j]!;
      row[j] = Math.min(above + 1, row[j - 1]! + 1, diagonal + (a[i - 1] === b[j - 1] ? 0 : 1));
      diagonal = above;
    }
  }
  return row[b.length]!;
}

/** İki adın aynı kişiye ait olabilecek kadar benzemesi: soyadı en çok iki harf farklı (ya da biri ötekini içeriyor), ön ad aynı ya da birbirinin parçası. */
function similarName(a: PackSquadPlayer, b: PackSquadPlayer): boolean {
  const [la, lb, fa, fb] = [foldName(a.last), foldName(b.last), foldName(a.first), foldName(b.first)];
  const shortest = Math.min(la.length, lb.length);
  const last = editDistance(la, lb) <= (shortest >= 5 ? 2 : shortest >= 3 ? 1 : 0) || (shortest >= 4 && (la.includes(lb) || lb.includes(la)));
  return last && (editDistance(fa, fb) <= 1 || fa.includes(fb) || fb.includes(fa));
}

/** Kaynağa bağlı olmayan kayıt: madde numarası, kişi kaydı, kadro satırı bağlantısı ve forma numarası yok. */
const unsourced = (p: PackSquadPlayer): boolean => p.wiki === undefined && p.sid === undefined && p.link === undefined && p.no === undefined;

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
  const names = new Map<string, { nation: string; club: string; p: PackSquadPlayer }[]>();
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
      // Adaş: aynı ad ve soyad (uyruk ve doğum yılı ayrı olabilir). Kayıtlar birleştirilmez; hepsi ayrı kimlik taşır.
      const name = `${p.first}|${p.last}`.toLowerCase();
      const same = names.get(name);
      if (same) same.push({ nation: team.nation.code, club: team.name, p });
      else names.set(name, [{ nation: team.nation.code, club: team.name, p }]);
      // Doğum yılıyla çelişen kariyer: A takım kariyeri 14 yaşından önce başlıyor (yanlış kişiyle eşleşme belirtisi).
      const first = p.car?.[0];
      const joinYear = p.since === undefined ? undefined : Number(p.since.slice(0, 4));
      if (p.born !== undefined && ((first !== undefined && first.y - p.born < 14) || (joinYear !== undefined && joinYear - p.born < 14))) {
        issue('birthClash', team.nation.code, team.name, p);
      }
      // Katılış tarihi çelişkisi: geliş kaydı ile biyografideki katılış 45 günden fazla ayrışıyor ya da yılları tutmuyor.
      if (p.move && p.since !== undefined && joinGap(p.move.date, p.since) > JOIN_GAP_DAYS) issue('joinClash', team.nation.code, team.name, p);
      if (packJoin(p, START_YEAR).est) issue('joinUnknown', team.nation.code, team.name, p);
      if (p.wiki !== undefined) {
        PACK_FACTS.forEach((field: PackFactField, i) => {
          // Görünen ad bilerek gerçek addan farklıdır: ad alanı teyit sayımına girmez.
          if (field === 'name') return;
          if (!p.facts?.[field] && !p.press?.includes(field)) unconfirmed[i]!++;
        });
      }
    }
    for (const p of team.players) {
      if (unsourced(p) && team.players.some((q) => q !== p && !unsourced(q) && similarName(p, q))) issue('nearCopy', team.nation.code, team.name, p);
    }
    for (const p of team.players) {
      if (p.no !== undefined && !p.left && (shirts.get(p.no) ?? 0) > 1) issue('shirtClash', team.nation.code, team.name, p);
    }
    clubs.push({
      nation: team.nation.code, club: team.name, light: team.light, ...counts, listed: team.squad?.listed ?? null, missing: team.squad?.missing ?? null,
      notInSource: team.squad?.notInSource ?? null,
    });
  }
  for (const group of names.values()) {
    if (group.length < 2) continue;
    for (const g of group) issue('namesake', g.nation, g.club, g.p);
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
