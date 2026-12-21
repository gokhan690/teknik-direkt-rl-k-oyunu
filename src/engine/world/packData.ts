/** Paket kaydından oyuncunun veri künyesi: kalıcı kimlik, doğrulanmış alanlar ve açıklanan sözleşme. */

import { isVerifiedSource, packKeys, packSource, PACK_FACTS, PACK_POSITIONS, type DataPack, type PackDeal, type PackSquadPlayer } from '../datapack/schema';
import { ATTR_KEYS } from '../model/attrs';
import { HABIT_KEYS } from '../model/habits';
import type { DisclosedDeal, PlayerData, PlayerProfileMark } from '../model/state';
import { dealAmount, dealCost, dealWageFor, rateOf } from './dealCost';
import { profileHabits } from '../player/archetypes';
import { statMeasured } from './statAttrs';
import { computedAttrs, entryPos } from '../datapack/statMethods';
import { onlyCountLines, packSeasons } from '../datapack/seasonStats';
import { statProfile } from './statProfile';

/**
 * `asOf` (YYYY-AA-GG): kaydın geçerli olduğu gün; bundan sonra açıklanan sözleşme künyeye girmez (oyuncu o gün
 * o kulübe henüz gelmemiştir). `season`: maliyeti hesaplanan sezonun başladığı yıl.
 */
export function playerDataOf(pack: DataPack, entry: PackSquadPlayer, asOf?: string, season?: number): PlayerData {
  const facts = [];
  for (const field of PACK_FACTS) {
    const f = entry.facts?.[field];
    // Kaynağı doğrulanmış sayılmayan (basın, tahmin) alan künyeye girmez: oyunda tahmin olarak kalır.
    if (f && isVerifiedSource(pack, f.src)) facts.push({ field, source: packSource(pack, f.src)!.name, date: f.date });
  }
  let deal: DisclosedDeal | null = null;
  const d = entry.deal;
  if (d && (asOf === undefined || d.date <= asOf)) {
    const year = season ?? Number(d.date.slice(0, 4));
    const cost = dealCost(pack, d, year);
    deal = {
      wage: dealWageFor({ ...d, per: undefined }, year) ?? null, signing: d.signing ?? null, bonus: d.bonus ?? null, cur: d.cur,
      net: d.net ?? null, until: d.until ?? null, option: d.option ?? null, source: packSource(pack, d.src)?.name ?? d.src,
      date: d.date, verified: isVerifiedSource(pack, d.src), wages: (d.wages ?? []).map((w) => ({ ...w })), per: d.per ?? 'year',
      guaranteed: d.guaranteed ?? null, appFee: d.appFee ?? null, goalBonus: d.goalBonus ?? null, agentPct: d.agentPct ?? null,
      fee: d.fee ?? null, feeCur: d.fee === undefined ? null : (d.feeCur ?? d.cur), cost: cost.weekly, costMethod: cost.method,
      rate: rateOf(pack.rates, d.cur) ?? null, rateDate: d.cur === 'EUR' ? null : (pack.ratesDate ?? null),
    };
  }
  const data: PlayerData = { key: packKeys(pack).get(entry) ?? '', facts, deal, bdEst: entry.bd === undefined, measured: measuredAttrs(entry) };
  const mark = profileMark(entry);
  if (mark) data.prof = mark;
  return data;
}

/** Paketten gelen önceki sezon lig satırı: maç, gol, (varsa) dakika ve künyesi (kaynağın adı, tarihi, güveni 1..3). */
export interface PackPrevSeason {
  season: number;
  apps: number;
  goals: number | null;
  mins: number | null;
  source: string;
  date: string;
  conf: number;
}

/** Lig kayıtlarının yarışma anahtarı: "lig", aynı sezonda ikinci kulüp "lig2"… (`scripts/career-import.mjs`). */
const LEAGUE_COMP = /^lig\d*$/;

/**
 * Paketteki sezon kayıtlarından bir sezonun lig satırı (V4.1 V1b): o sezonun bütün lig kayıtları (kulüp değiştirdiyse
 * hepsi) toplanır. Maç sayısı olmayan kayıt varsa satır üretilmez (eksik toplam olgu gibi gösterilmez). Gol ve dakika
 * yalnız her kayıtta varsa verilir; yoksa null (dakika maç sayısından tahmin EDİLMEZ). Künye: en yeni kaydın kaynağı ve tarihi,
 * güven kayıtların en düşüğü.
 */
export function prevSeasonOf(pack: DataPack, entry: PackSquadPlayer, season: number): PackPrevSeason | null {
  const recs = packSeasons(entry).filter((r) => r.season === season && LEAGUE_COMP.test(r.comp));
  if (recs.length === 0 || recs.some((r) => r.m.apps === undefined)) return null;
  let apps = 0;
  let goals: number | null = 0;
  let mins: number | null = 0;
  let newest = recs[0]!;
  let conf = 3;
  for (const r of recs) {
    apps += r.m.apps!;
    goals = goals === null || r.m.goals === undefined ? null : goals + r.m.goals;
    mins = mins === null || r.min === undefined ? null : mins + r.min;
    if (r.date > newest.date) newest = r;
    conf = Math.min(conf, r.conf);
  }
  return { season, apps, goals, mins, source: packSource(pack, newest.src)?.name ?? newest.src, date: newest.date, conf };
}

/** Pakette ölçülmüş gelen (doğrudan verilen ya da yeterli dakikalı istatistikten çıkan) özelliklerin indeksleri (artan sırada). */
export function measuredAttrs(entry: PackSquadPlayer): number[] {
  // Yalnız maç/gol satırı hiçbir özelliği "hesaplandı" yapmaz (kısa yol, satır açılmaz; `computedAttrs` ile aynı sonuç).
  const seasons = onlyCountLines(entry) ? null : packSeasons(entry);
  const fromStats = seasons === null ? [] : seasons.length > 0 ? computedAttrs(seasons, entryPos(entry.p, entry.pos)) : statMeasured(entry.stats);
  const out: number[] = [];
  for (let i = 0; i < ATTR_KEYS.length; i++) if (entry.attrs?.[ATTR_KEYS[i]!] !== undefined || fromStats.includes(i)) out.push(i);
  return out;
}

/**
 * Açıklanan tutarın oyunun para birimindeki (avro, brüt) karşılığı. Doğrulanmış ve kuru bilinen tutar çevrilir;
 * net açıklanan tutarın brütü tahmin edilir (`world/dealCost.ts`). Açıklanan tutarın kendisi değişmez.
 */
export function toGameMoney(pack: DataPack, deal: PackDeal, amount: number | undefined): number | null {
  return dealAmount(pack, deal, amount).value;
}

/** Açıklanan yıllık ücretin `season` sezonundaki haftalık brüt karşılığı; çevrilemiyorsa null. */
export function weeklyWage(pack: DataPack, deal: PackDeal, season?: number): number | null {
  return dealCost(pack, deal, season ?? Number(deal.date.slice(0, 4))).weekly;
}

/**
 * Başlangıç alışkanlıklarının dayanağı: pakette yazılı profil, yoksa yeterli dakikalı istatistikten hesaplanan arketip.
 * İkisi de yoksa undefined (alışkanlıklar tohumdan üretilir: model tahmini).
 */
export function profileMark(entry: PackSquadPlayer): PlayerProfileMark | undefined {
  if (entry.prof) {
    const prof = entry.prof;
    const habits = profileHabits(prof.arch, prof.habits);
    const mark: PlayerProfileMark = { basis: prof.basis, arch: prof.arch ?? null, ev: prof.ev.slice(), conf: prof.conf, habits };
    if (prof.basis === 'cited') {
      // Kaynaklı profilde liste açıkça yazılıdır: uygulanan her alışkanlığın güveni yazıldığı sıradan bulunur.
      mark.hc = habits.map((h) => prof.hc?.[(prof.habits ?? []).indexOf(HABIT_KEYS[h]!)] ?? 2);
      mark.cites = prof.cite?.length ?? 0;
    }
    return mark;
  }
  const pos = entry.p !== undefined ? PACK_POSITIONS.indexOf(entry.p) : -1;
  const fromStats = pos >= 0 ? statProfile(entry.stats, pos) : null;
  return fromStats ? { basis: 'stats', arch: fromStats.arch, ev: ['stats'], conf: fromStats.conf, habits: profileHabits(fromStats.arch, undefined) } : undefined;
}
