/**
 * Dünya üretimi: veri paketinden ve tohumdan ülkeler, kulüpler, kadrolar ve ligler.
 * Her kulübün kadrosu kendi RNG akışından üretilir; bir kulübü değiştirmek diğerlerini kaydırmaz.
 */

import { NEUTRAL_IDENT } from '../transfer/identity';
import { BALANCE } from '../balance';
import { leagueRules } from '../comp/rules';
import { clamp, exp } from '../core/detMath';
import { ageOn, fromYmd, toYmd, type Day } from '../core/gameDate';
import { deriveRng, type Rng } from '../core/rng';
import { isVerifiedSource, packBase, packKeys, type DataPack, type PackLeague, type PackLine, type PackLoan, type PackNation, type PackSquadPlayer } from '../datapack/schema';
import { calibratePlayer, playerKey, type LayerBirth, type LocalCalibration, type PowerFacts } from '../datapack/localCalibration';
import { annualIncome, payFactor } from '../finance/income';
import { emptyLedger } from '../finance/ledger';
import { longDebtLoad } from '../finance/longDebt';
import { ownerKind } from '../finance/owner';
import { P } from '../model/attrs';
import type { Club, Competition, Nation, Player, SquadRole } from '../model/state';
import { createPlayer, type PlayerSpec } from '../player/generate';
import { namedJoinDay, rolledJoinDay } from './joinDay';
import { ovrToCa } from '../player/scale';
import { groupOf, isYouthRoleAge } from '../player/groups';
import { leagueMarketLn, levelFactor, marketValue, roundMoney, splitDemand, wageAge, wageDemand } from '../player/value';
import { anchorWage, slotOfIncome, softBeat, startFloor } from '../transfer/wages';
import { pickFormation } from '../tactics/formations';
import { pickLineup } from '../tactics/select';
import { createTactic } from '../tactics/tactic';
import { pickName } from './names';
import { dealAmount, dealCost, dealSteps } from './dealCost';
import { playerDataOf } from './packData';
import { withProvenance } from './provenance';
import { applyLocalSquads } from './localRoster';
import { isRegular, preferRegulars, seasonApps } from './regulars';
import { applyStartLoans, recordDay, startLoanOf, startRoster, type StartRoster } from './startRoster';
import { clubRoleEstimate, createNamedPlayer, namedBirth, namedPosition, packSeed, packStartCa, stream as playerStream, type NamedPlayer, type NamedSpec } from './packPlayer';

export interface World {
  nations: Nation[];
  clubs: Club[];
  players: Player[];
  comps: Competition[];
  nextPlayerId: number;
}

/** Kadro şablonu: 26 kişilik kadronun mevkileri; ilk 11'i, sonra rotasyonu, sonra gençleri verir. */
const SQUAD_TEMPLATE: readonly number[] = [
  // ilk 11 (4-4-2 / 4-2-3-1 karması; diziliş ne olursa olsun yakın mevkilerle doldurulabilir)
  P.GK, P.DL, P.DC, P.DC, P.DR, P.DM, P.MC, P.MC, P.AML, P.AMR, P.ST,
  // rotasyon
  P.GK, P.DC, P.DR, P.DL, P.MC, P.ML, P.MR, P.AMC, P.ST,
  // gençler ve yedekler
  P.GK, P.DC, P.DM, P.MC, P.AMC, P.ST,
];

const FREE_AGENT_POSITIONS: readonly number[] = [
  P.GK, P.DL, P.DC, P.DC, P.DR, P.DM, P.MC, P.MC, P.ML, P.MR, P.AML, P.AMC, P.AMR, P.ST, P.ST,
];

interface Seat {
  city: string;
  score: number;
}

/** Kulüpleri şehirlere dağıtır: büyük şehir birden fazla kulüp alır, ama hızla azalan payla. */
function allocateSeats(rng: Rng, nation: PackNation, count: number): Seat[] {
  const cities = nation.cities.map((c) => ({ name: c.name, pop: c.pop * rng.range(0.7, 1.4), seats: 0 }));
  const seats: Seat[] = [];
  for (let n = 0; n < count; n++) {
    let best = 0;
    let bestScore = -1;
    for (let i = 0; i < cities.length; i++) {
      const c = cities[i]!;
      const divisor = (c.seats + 1) * (c.seats + 1);
      const score = c.pop / divisor;
      if (score > bestScore) {
        bestScore = score;
        best = i;
      }
    }
    const c = cities[best]!;
    c.seats++;
    seats.push({ city: c.name, score: bestScore * rng.range(0.6, 1.6) });
  }
  // Güçlü kulüpler çoğunlukla büyük şehirlerdedir.
  return seats.sort((a, b) => b.score - a.score || (a.city < b.city ? -1 : 1));
}

function upperTr(text: string): string {
  return text.replace(/i/g, 'İ').replace(/ı/g, 'I').toUpperCase();
}

/** Aksanlı Latin harflerinin kısa kodda kullanılan yalın karşılıkları (Türkçe dışındaki ülkeler için). */
const PLAIN: Readonly<Record<string, string>> = {
  À: 'A', Á: 'A', Â: 'A', Ã: 'A', Ä: 'A', Å: 'A', Ç: 'C', È: 'E', É: 'E', Ê: 'E', Ë: 'E', Ì: 'I', Í: 'I', Î: 'I', Ï: 'I',
  Ñ: 'N', Ò: 'O', Ó: 'O', Ô: 'O', Õ: 'O', Ö: 'O', Ù: 'U', Ú: 'U', Û: 'U', Ü: 'U', ß: 'S', Œ: 'O', Æ: 'A',
};

function plainUpper(text: string): string {
  let out = '';
  for (const ch of text.toUpperCase()) out += PLAIN[ch] ?? ch;
  return out.replace(/[^A-Z]/g, '');
}

function makeCode(city: string, word: string, used: Set<string>, turkish: boolean): string {
  const letters = turkish ? (text: string) => upperTr(text).replace(/[^A-ZÇĞİÖŞÜ]/g, '') : plainUpper;
  const c = letters(city);
  const w = letters(word);
  const candidates = [c.slice(0, 3), c.slice(0, 2) + w.slice(0, 1), c.slice(0, 1) + w.slice(0, 2), w.slice(0, 3)];
  for (const code of candidates) {
    if (code.length === 3 && !used.has(code)) {
      used.add(code);
      return code;
    }
  }
  // Baş harfler tükendiyse: adın harflerinden sırayla üçlüler, en sonda harf + sayı.
  const all = (c + w).padEnd(3, 'X');
  for (let a = 0; a < all.length; a++) {
    for (let b = a + 1; b < all.length; b++) {
      for (let d = b + 1; d < all.length; d++) {
        const code = all[a]! + all[b]! + all[d]!;
        if (!used.has(code)) {
          used.add(code);
          return code;
        }
      }
    }
  }
  for (let i = 0; ; i++) {
    const code = all.slice(0, 1) + String(i).padStart(2, '0');
    if (!used.has(code)) {
      used.add(code);
      return code;
    }
  }
}

/** Hazır kulübün kısa kodu için ayırt edici sözcük: "FC", "1." gibi ekler atlanır. */
function codeWords(name: string): [string, string] {
  const words = name.split(/[\s.&-]+/).filter((part) => part.length > 3 && !/^\d/.test(part));
  const first = words[0] ?? name;
  return [first, words[1] ?? ''];
}

export function leagueRep(league: PackLeague, index: number): number {
  const t = league.clubs <= 1 ? 1 : (league.clubs - 1 - index) / (league.clubs - 1);
  // Üstte birkaç büyük kulüp: t^1.5 eğrisi.
  return Math.round(league.repBottom + (league.repTop - league.repBottom) * t * Math.sqrt(t));
}

/**
 * Ligde `index`. sıranın itibar hedefi (0 = şampiyon). Paket kulüplere itibar veriyorsa ligin kendi itibar
 * merdiveni kullanılır (büyük kulüplerin gerçek büyüklüğü korunur); yoksa `leagueRep` eğrisi.
 */
export function repTarget(league: PackLeague, index: number): number {
  const ladder: number[] = [];
  for (const team of league.teams ?? []) if (team.rep !== undefined) ladder.push(team.rep);
  if (ladder.length < league.clubs) return leagueRep(league, index);
  ladder.sort((a, b) => b - a);
  return ladder[Math.min(index, ladder.length - 1)]!;
}

function lineOf(pos: number): PackLine {
  if (pos === P.GK) return 'G';
  if (pos <= P.WBR) return 'D';
  if (pos <= P.MR) return 'M';
  return 'F';
}

/** Kadro sırasının varsayılan ölçüsü: paket gücü. */
function packLevel(entry: PackSquadPlayer): number {
  return entry.ovr ?? 50;
}

interface Slot {
  pos: number;
  named: PackSquadPlayer | null;
}

/**
 * Kadro yuvaları: şablonun 26 yuvası güçlüden zayıfa sıralıdır. Paketteki adlı oyuncular güçlerine göre
 * (kaleciler kaleci yuvalarına) baştan yerleşir ve kendi mevkilerini getirir; boş kalan yuvalar şablonun
 * adlı oyuncularca karşılanmayan mevkileriyle doldurulur. Böylece kadronun mevki dengesi korunur.
 * Eşit güçte sıra oyuncunun kalıcı kimliğine göredir: paketteki kadro sırası sonucu değiştirmez. `level`: güç (verilmezse paket gücü).
 */
export function planSquad(
  named: readonly PackSquadPlayer[], size: number, keys?: ReadonlyMap<PackSquadPlayer, string>, level: (e: PackSquadPlayer) => number = packLevel,
  places?: LocalCalibration['places'],
): Slot[] {
  const slots: Slot[] = [];
  // Şablonu aşan yuvalar (başlangıçtan sonra başka kulübe gidecek bir oyuncu dolu kadroya döndüğünde) saha oyuncusudur.
  for (let i = 0; i < size; i++) slots.push({ pos: i < SQUAD_TEMPLATE.length ? SQUAD_TEMPLATE[i]! : P.MC, named: null });
  const order = named.map((entry, index) => ({ entry, index, key: keys?.get(entry) ?? '' })).sort(
    (a, b) => level(b.entry) - level(a.entry) || (a.key < b.key ? -1 : a.key > b.key ? 1 : a.index - b.index),
  );
  const keeperSlots = slots.filter((s) => s.pos === P.GK);
  const outfieldSlots = slots.filter((s) => s.pos !== P.GK);
  // Adlı oyuncuların karşılamadığı şablon mevkileri (saha oyuncuları).
  const spare = outfieldSlots.map((s) => s.pos);
  const take = (match: (pos: number) => boolean): boolean => {
    const at = spare.findIndex(match);
    if (at < 0) return false;
    spare.splice(at, 1);
    return true;
  };
  let k = 0;
  let o = 0;
  let namedKeepers = 0;
  for (const entry of named) if (entry.pos === 'G') namedKeepers++;
  let spareKeepers = keeperSlots.length - Math.max(2, namedKeepers);
  for (const { entry, key } of order) {
    // Mevkisi verilmemiş ad: asıl mevkisi oyuncunun kendi kalıcı akışından gelir (kulübün boş yuvasından değil).
    const pos = namedPosition(entry, key, places?.get(playerKey(key)));
    if (entry.pos === 'G') {
      let slot = keeperSlots[k++];
      // Şablonun kaleci yuvaları dolduysa (başlangıçta eski kulübüne dönen dördüncü kaleci) kayıtlı oyuncu düşmez:
      // kadronun sondaki boş saha yuvası kaleci yuvası olur. (Kadro boyu adlı oyuncu sayısından küçük olmadığından
      // gerçek kurulumda boş yuva her zaman vardır; yoksa oyuncu yerleşmez.)
      if (!slot && outfieldSlots.length > o) {
        slot = outfieldSlots.pop()!;
        slot.pos = P.GK;
      }
      if (slot) slot.named = entry;
      continue;
    }
    let slot = outfieldSlots[o++];
    // Saha yuvaları dolduysa (iki kalecili, saha oyuncusu fazla kayıtlı kadro) kayıtlı oyuncu düşmez: kullanılmayacak
    // bir kaleci yuvası saha yuvası olur (kadroda en az iki kaleci yuvası kalır).
    if (!slot && spareKeepers > 0) {
      spareKeepers--;
      slot = keeperSlots.pop()!;
    }
    if (!slot) continue;
    slot.named = entry;
    slot.pos = pos;
    if (!take((x) => x === pos) && !take((x) => lineOf(x) === lineOf(pos))) take(() => true);
  }
  let s = 0;
  for (const slot of outfieldSlots) if (!slot.named) slot.pos = spare[s++]!;
  return slots;
}

/** Şablondaki kaleci yuvası sayısı. */
const TEMPLATE_KEEPERS = SQUAD_TEMPLATE.filter((pos) => pos === P.GK).length;

/**
 * Başlangıç kadrosuna giren adlı oyuncular. Paket gerçek kadronun tamamını taşıyabilir (`PACK_SQUAD_MAX`); oyun
 * dünyasının kadro planı ise `size` yuvadır (kayıt boyutu ve hafta süresi bütçesi). Adlı oyuncu daha çoksa önce
 * tahmin işareti taşımayan (elle derlenmiş ya da kaynaklı) kayıtlar, sonra güç tahmini işaretli eklemeler alınır;
 * her grupta paket gücü yüksek olan önce gelir. Kaleci sayısı şablonun kaleci yuvalarını aşmaz (yeterli saha
 * oyuncusu varsa). Tahminsiz kayıtlar yuvadan çoksa hepsi kalır (kadro bir iki kişi aşabilir: eski davranış).
 * Kadro dolu olmasa da tahmin işaretli kaleci, kadrodaki kaleci sayısını dördün üstüne çıkarmaz.
 * Dışarıda kalan gerçek oyuncu başlangıç dünyasına girmez (`StartRoster.capped`, `worldRoster`). `level`: güç (verilmezse paket gücü).
 */
export function pickNamed(
  listed: readonly PackSquadPlayer[], size: number, keys?: ReadonlyMap<PackSquadPlayer, string>, strict = false, level: (e: PackSquadPlayer) => number = packLevel,
): PackSquadPlayer[] {
  const key = (e: PackSquadPlayer) => keys?.get(e) ?? '';
  // `strict`: kaynak ayrımı yok, yalnız güç (başlangıç kadro kesimi, `worldRoster`).
  const est = (e: PackSquadPlayer) => (strict ? false : e.est !== undefined);
  const rank = (a: PackSquadPlayer, b: PackSquadPlayer) => (est(a) ? 1 : 0) - (est(b) ? 1 : 0) || level(b) - level(a) || (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0);
  let named = listed;
  const allKeepers = listed.filter((e) => e.pos === 'G');
  const keeperCap = Math.max(TEMPLATE_KEEPERS + 1, (strict ? 0 : allKeepers.filter((e) => !est(e)).length));
  if (allKeepers.length > keeperCap) {
    const drop = new Set(allKeepers.sort(rank).slice(keeperCap));
    named = listed.filter((e) => !drop.has(e));
  }
  if (named.length <= size) return [...named];
  const core = strict ? [] : named.filter((e) => !est(e));
  if (core.length >= size) return core;
  const keepers = named.filter((e) => e.pos === 'G').sort(rank);
  const outfield = named.filter((e) => e.pos !== 'G').sort(rank);
  const coreKeepers = core.filter((e) => e.pos === 'G').length;
  let gk = Math.min(keepers.length, Math.max(TEMPLATE_KEEPERS, coreKeepers));
  // Kadro planında en az iki kaleci yuvası kalır (`planSquad`): adlı kaleci ikiden azsa o yuva üretilen kaleciye ayrılır.
  const out = Math.min(outfield.length, size - Math.max(gk, 2));
  gk = Math.min(keepers.length, size - out);
  const chosen = new Set<PackSquadPlayer>([...keepers.slice(0, gk), ...outfield.slice(0, out)]);
  for (const e of core) chosen.add(e);
  return named.filter((e) => chosen.has(e));
}

/** Kadro yuvasının kademesi (0 ilk 11, 1 rotasyon, 2 kadronun sonu) ve sözleşme rolü ("Genç" yalnız gerçekten genç oyuncuya). */
function slotTier(i: number): number {
  return i < 11 ? 0 : i < 20 ? 1 : 2;
}

function slotRole(i: number, age: number): SquadRole {
  const tier = slotTier(i);
  return tier === 2 ? (isYouthRoleAge(age) ? 4 : 3) : tier === 1 ? (i < 15 ? 2 : 3) : i < 3 ? 0 : 1;
}

/** Üretilen (dolgu) oyuncunun yuvasına göre tohumsuz, kaba haftalık ücret beklentisi: kademe düzeyi, 25 yaş. */
function nominalWage(levelCa: number, pay: number, role: SquadRole, today: Day, year: number): number {
  const stand = { ca: Math.round(levelCa), birth: fromYmd(year - 25, 1, 1) } as Player;
  return splitDemand(wageDemand(stand, today) * pay, role, 2).wage;
}

/** Yerel katmandaki doğum tarihi (`dogum`, `dogumEk`); güncel kadro katmanında tarihi yoksa null, böyle bir katman yoksa undefined. */
function layerBirth(roster: StartRoster | undefined, key: string): LayerBirth | null | undefined {
  const cal = roster?.calibration;
  return cal?.births?.get(playerKey(key)) ?? (cal?.kip === 'guncel-2026-27' ? null : undefined);
}

/** Güç kanıtı (`calibratePlayer`): paket gücünün dayanağı, bu sezonun maçları (yalnız kadro tablosu olan güncel kipte bilinir) ve ligi. */
function powerFacts(entry: PackSquadPlayer, club: string, year: number, cal: LocalCalibration, key: string, market: Markets): PowerFacts {
  return {
    basis: entry.est === undefined ? 'hand' : clubRoleEstimate(entry) ? 'club' : 'record',
    apps: cal.squad === null ? null : cal.apps?.get(playerKey(key)) ?? seasonApps(entry, club, year),
    fullMarket: market.full,
    league: market.league,
  };
}

/**
 * Oyuncunun sözleşmesinin gerçek bitişi: katmandaki yıl (`LocalCalibration.ends`; kiralıkta sahibiyle olan sözleşme). Bilinmiyorsa eldeki tarih
 * kalır; yalnız kiralık oyuncunun sözleşmesi kiralık dönemin bitişinden en az bir yıl sonraya uzar (kulüp, sözleşmesi biten oyuncuyu kiralamaz).
 */
function contractEnd(roster: StartRoster | undefined, key: string, end: Day, loan: PackLoan | null): Day {
  const known = roster?.calibration?.ends?.get(playerKey(key));
  if (known !== undefined) return fromYmd(known, 6, 30);
  return loan !== null && roster?.current ? Math.max(end, fromYmd(loan.until + 1, 6, 30)) : end;
}

/**
 * Adlı oyuncuyu kalıcı akışından üretir ve (katman varsa) kalibre eder. Kadro kesiminde aynı pazar düzeyiyle üretilmişse (`StartRoster.made`)
 * o nesne kullanılır: yalnız kimliği ve uyruğu yazılır.
 */
function namedPlayer(entry: PackSquadPlayer, key: string, roster: StartRoster | undefined, spec: NamedSpec, club: string, market: Markets): NamedPlayer {
  const ready = roster?.made?.get(entry);
  if (ready && ready.market === market.power) {
    roster!.made!.delete(entry);
    ready.named.player.id = spec.id;
    ready.named.player.nation = spec.nation;
    return ready.named;
  }
  const cal = roster?.calibration;
  const id = playerKey(key);
  const named = createNamedPlayer(entry, key, { ...spec, birth: layerBirth(roster, key), place: cal?.places?.get(id), body: cal?.body?.get(id) });
  // Kalibrasyon sözleşmeden önce: ücret ve değer kalibre güçten türesin.
  if (cal) calibratePlayer(named.player, key, cal, spec.today, market.power, powerFacts(entry, club, spec.startYear, cal, key, market));
  return named;
}

/** Kanıtsız güç tahmininin tavanı (`createNamedPlayer` `capCa`): kulübün paket gücü bilinen `estimateCapRank`. oyuncusu; kadro o kadar kalabalık değilse yok. */
function estimateCap(cas: readonly number[]): number | undefined {
  return [...cas].sort((a, b) => b - a)[BALANCE.world.estimateCapRank - 1];
}

function generateSquad(
  rng: Rng, club: Club, nation: PackNation, nationId: number, today: Day, year: number, nextId: () => number,
  pack: DataPack, foreignRng: Rng, listed: readonly PackSquadPlayer[], roster?: StartRoster, late: readonly PackSquadPlayer[] = [],
): Player[] {
  const W = BALANCE.world;
  const keys = listed.length + late.length > 0 ? packKeys(pack) : undefined;
  // Başlangıç kadrosu `worldRoster` ile zaten kesilmiştir; kadrosuz (eski) yolda kesme burada yapılır.
  // `worldRoster` ile kesilen (ya da yedek olarak korunan) kadro yeniden kesilmez; kadrosuz yolda kesme burada yapılır.
  const named = roster ? [...listed] : pickNamed(listed, W.squadSize, keys);
  // Yabancılar: itibarlı kulüplerde daha çok; ülkenin yabancı sınırının altında kalınır. Kendi RNG akışı vardır.
  const chance = pack.nations.length > 1 ? clamp((club.rep - W.foreignRepFrom) * W.foreignPerRep, 0, W.foreignMax) : 0;
  const cap = nation.foreignLimit > 0 ? nation.foreignLimit - 2 : W.squadSize;
  // Yabancı uyruk ligi olan ülkelerden üretilir; ligsiz ülkeler yalnızca paketteki adlı oyuncularla gelir.
  // Avrupa dışı ligin kulübü bütün ligli ülkelerden, öbürleri yalnız Avrupa'nın ligli ülkelerinden alır (yeni lig açılınca değişmezler).
  let playable = 0;
  for (const n of pack.nations) if (n.leagues.length > 0 && !n.outside) playable++;
  let foreigners = 0;
  const pay = payFactor(annualIncome(club.rep, nation.wealth));
  // Başlangıçtan sonra gelen adlı oyuncular kadro planına kendi yerleriyle girer ama üretilmez: 1 Temmuz'da o yuvada
  // sonradan ayrılan bir oyuncu vardı. Yuva, kadro kademesine göre üretilen bir oyuncuyla dolar (mevkisi gelen
  // oyuncununkidir); kulübün paket düzeyi paketteki kadroyla aynı kalır. Bu yapılmazsa gelenlerin yeri kadronun
  // sonundaki genç yuvalarına kayar ve başlangıç dünyası zayıflar (`world.caDrift`). Kadro boyu değişmez: en güçlü
  // gelenlerden kadroyu standart boya tamamlayacak kadarı yer tutar (başlangıçtaki adlı kadro zaten doluysa hiçbiri).
  const vacant = Math.max(0, W.squadSize - named.length);
  const key = (entry: PackSquadPlayer) => keys!.get(entry) ?? '';
  const held = vacant === 0 ? [] : [...late]
    .sort((a, b) => (b.ovr ?? 50) - (a.ovr ?? 50) || (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0))
    .slice(0, vacant);
  const full = held.length > 0 ? [...named, ...held] : named;
  const standIn = new Set<PackSquadPlayer>(held);
  // Paketteki adlı oyuncu kadro sınırı yüzünden düşmez: başlangıçta eski kulübüne dönen oyuncu dolu kadroyu bir aşabilir.
  // Kadro planı her listelenen oyuncuya yer açar: en az iki kaleci yuvası kalacağından adlı kaleci ikiden azsa bir
  // yuva fazladan açılır (yoksa en zayıf adlı saha oyuncusu sessizce düşerdi).
  let fullKeepers = 0;
  for (const entry of full) if (entry.pos === 'G') fullKeepers++;
  // Güncel kadro kipinde oyuncular hazırdır (`StartRoster.made`): kadro sırası, rol ve dolgu tavanı katmanla düzeltilmiş güce göredir.
  const power = new Map<PackSquadPlayer, number>();
  if (roster?.made) for (const entry of named) {
    const ready = roster.made.get(entry);
    if (ready) power.set(entry, ready.named.player.ca);
  }
  const level = (entry: PackSquadPlayer): number => power.get(entry) ?? ovrToCa(packLevel(entry));
  const slots = planSquad(full, Math.max(W.squadSize, full.length + Math.max(0, 2 - fullKeepers)), keys, level, roster?.calibration?.places);
  // Kadro düzeyi: paket gücü verilmiş en az 11 ad varsa onların en iyi 11'inden, yoksa kulüp itibarından. Yalnızca
  // başlangıçta kulüpte olanlar sayılır: sonradan gelenlerin yerini tutan oyuncu 1 Temmuz kadrosunun düzeyindedir.
  const rated: number[] = [];
  for (const entry of named) if (entry.ovr !== undefined) rated.push(Math.round(ovrToCa(entry.ovr)));
  rated.sort((a, b) => b - a);
  let base = W.caBase + club.rep * W.caPerRep;
  if (rated.length >= 11) {
    let sum = 0;
    for (let i = 0; i < 11; i++) sum += rated[i]!;
    base = sum / 11 - W.tierOffset[0]!;
  }
  const capCa = estimateCap(rated);
  const market = startMarket(nation, club.name, club.rep, roster?.calibration?.level != null);
  const players: Player[] = [];
  const isNamed = new Set<number>();
  const disclosed = new Set<number>();
  /** Dolgu yuvalarının tohumsuz ücret beklentisi: adlı oyuncuların ücret ölçeği üretilen oyunculara bağlı kalmasın diye. */
  let nominalFill = 0;
  // Dolgu oyuncusunun düzeyi (V4 A3): belgelenmiş kadrosu olan kulüpte üretilen oyuncu, eksik rolü (yuvanın mevkisi)
  // kulübün düzeyinde ama YEDEK sırasında doldurur: kademesi en çok rotasyondur (ilk 11 ve yıldız rolü adlı oyuncularındır)
  // ve yeteneği paketteki en iyi on birin en zayıfını aşmaz. Yaş dağılımı yuvanınki olarak kalır. Eskiden sonradan gelen bir yıldızın yuvasını
  // tutan oyuncu o yuvanın düzeyinde (ilk 11, yıldız rolü) üretiliyordu: 25 adlı oyunculu kadronun ikinci en iyisi
  // çıkabiliyordu. Sabit bir fiyat tavanı yoktur; genç yuvalarındaki gelişim payı ve altyapı üretimi değişmez.
  // Güncel kadro kipinde (kadro tablosu) boş yuva, sonradan ayrılan gerçek bir oyuncunun değil yalnız kadro tamamlamanın yeridir:
  // dolgu, kulübün `fillRankCurrent`. gerçek oyuncusunu aşamaz (gerçek yedeklerin önüne uydurma oyuncu geçmesin).
  const benchFill = rated.length >= 11;
  const fillRank = roster?.calibration?.squad ? Math.min(W.fillRankCurrent, rated.length) - 1 : 10;
  // Sınır, adlı oyuncuların paket puanından değil başlangıç yeteneğinden okunur: kanıtsız gencin gücü indiyse dolgu da onu aşmaz.
  const starts: number[] = [];
  for (const entry of named) {
    if (entry.ovr === undefined) continue;
    const ready = power.get(entry);
    if (ready !== undefined) {
      starts.push(ready);
      continue;
    }
    const layer = layerBirth(roster, keys!.get(entry)!);
    const age = ageOn(namedBirth(entry, keys!.get(entry)!, year, layer), today);
    starts.push(packStartCa(entry, entry.ovr, age, year, entry.born !== undefined || !!layer, capCa).start);
  }
  starts.sort((a, b) => b - a);
  for (let i = 0; i < slots.length; i++) {
    const slot = slots[i]!;
    const pos = slot.pos;
    const entry = slot.named && !standIn.has(slot.named) ? slot.named : null;
    const rank = !entry && benchFill ? Math.max(i, 11) : i;
    const tier = slotTier(rank);
    // Tohumlu çekilişler her yuvada yapılır (adlı yuvada kullanılmaz): bir yuvaya ad gelmesi öteki dolguları kaydırmaz.
    let age: number;
    if (tier === 2) age = rng.int(17, 21);
    else if (tier === 1) age = clamp(Math.round(rng.normal(25, 4.5)), 18, 35);
    else age = clamp(Math.round(rng.normal(27, 3.2)), 20, 34);
    if (pos === P.GK && tier < 2) age = Math.min(36, age + rng.int(0, 3));
    const rolled = base + W.tierOffset[tier]! + rng.normal(0, W.tierSpread[tier]!);
    const peak = !entry && benchFill ? Math.min(rolled, starts[fillRank]!) : rolled;
    // Gençler henüz zirvelerinde değildir; yaşlılar zirveyi geçmiştir.
    const ca = age <= 23 ? peak - (24 - age) * rng.range(0.6, 2.2) * (tier === 2 ? 0.4 : 1) : age >= 32 ? peak - (age - 31) * 1.5 : peak;
    const growth = age <= 23 ? (24 - age) * rng.range(1.5, 6) + rng.range(0, 8) : age <= 26 ? rng.range(0, 5) : 0;
    let origin = nationId;
    const foreignRoll = foreignRng.float();
    const foreignPick = playable > 1 ? (nation.outside ? foreignRng.int(0, playable - 1) : (nationId + foreignRng.int(1, playable - 1)) % playable) : nationId;
    if (entry) {
      // Adlı oyuncu: kimliği ve bütün tahminî alanları kendi kalıcı akışından gelir; kariyer tohumu karışmaz.
      const natIndex = entry.nat === undefined ? nationId : pack.nations.findIndex((n) => n.code === entry.nat);
      // Adlı oyuncunun uyruğu hiçbir koşulda değiştirilmez; yabancı sınırı yalnızca üretilenlere uygulanır.
      if (natIndex >= 0) origin = natIndex;
      if (origin !== nationId) foreigners++;
      const made = namedPlayer(entry, keys!.get(entry)!, roster, {
        id: nextId(), nation: origin, today, startYear: year, levelCa: base + W.tierOffset[tier]!, capCa,
      }, club.name, market);
      const player = made.player;
      player.clubId = club.id;
      const role = slotRole(rank, ageOn(player.birth, today));
      const split = splitDemand(wageDemand(player, today) * pay * made.wageNoise, role, groupOf(player));
      player.contract = {
        wage: split.wage, start: today, end: fromYmd(year + made.years, 6, 30), role, clause: null, signing: 0,
        appFee: split.appFee, goalBonus: split.goalBonus, steps: [], wageSeason: year, agentBp: 0, option: 0, disclosed: false, relCut: 0,
      };
      const asOf = roster ? recordDay(roster, entry) : '9999-12-31';
      player.data = withProvenance(pack, entry, playerDataOf(pack, entry, asOf, year));
      // Açıklanan sözleşme (doğrulanmış kaynak, başlangıçtan önce açıklanmış): bitiş yılı her zaman, tutarlar kuru
      // biliniyorsa uygulanır; net açıklanan tutarın brütü tahmin edilir (`dealCost`). Bu ücret ölçeklenmez.
      // Kalemler ayrı ayrı işlenir: sezon sezon ücret tarifeye (`steps`), imza parası yalnızca kayda (kariyerden
      // önce ödenmiştir), açıklanan maç başı ücret / gol primi sözleşmeye, menajer payı ve uzatma opsiyonu kendi alanına.
      const d = entry.deal;
      if (d && isVerifiedSource(pack, d.src) && d.date <= asOf) {
        const c = player.contract;
        c.disclosed = true;
        if (d.until !== undefined && fromYmd(d.until, 6, 30) > today) c.end = fromYmd(d.until, 6, 30);
        const cost = dealCost(pack, d, year);
        if (cost.weekly !== null) {
          c.wage = cost.weekly;
          c.steps = dealSteps(pack, d);
          disclosed.add(player.id);
        }
        if (cost.signing !== null) c.signing = cost.signing;
        const appFee = dealAmount(pack, d, d.appFee).value;
        if (appFee !== null) c.appFee = roundMoney(appFee);
        const goalBonus = dealAmount(pack, d, d.goalBonus).value;
        if (goalBonus !== null) c.goalBonus = roundMoney(goalBonus);
        if (d.agentPct !== undefined) c.agentBp = Math.round(d.agentPct * 100);
        if (d.option !== undefined) c.option = d.option;
      }
      const loan = roster ? startLoanOf(roster, entry, keys!.get(entry)!, today) : null;
      if (loan) roster!.loans.push({ player: player.id, loan });
      player.contract.end = contractEnd(roster, keys!.get(entry)!, player.contract.end, loan);
      player.joined = joinDayOf(nation, club, entry, keys!.get(entry)!, player, today, loan);
      isNamed.add(player.id);
      players.push(player);
      continue;
    }
    if (foreignRoll < chance && foreigners + namedForeign(slots, i, pack, nationId, standIn) < cap && foreignPick !== nationId) {
      origin = foreignPick;
      foreigners++;
    }
    const name = pickName(rng, pack.nations[origin]!);
    const spec: PlayerSpec = { id: nextId(), ...name, nation: origin, pos, age, ca, pa: ca + growth, today };
    const player = createPlayer(rng, spec);
    const years = age >= 32 ? rng.int(1, 2) : age <= 21 ? rng.int(2, 4) : rng.int(1, 4);
    player.clubId = club.id;
    const role = slotRole(rank, age);
    const split = splitDemand(wageDemand(player, today) * pay * rng.range(0.9, 1.15), role, groupOf(player));
    player.contract = {
      wage: split.wage, start: today, end: fromYmd(year + years, 6, 30), role, clause: null, signing: 0,
      appFee: split.appFee, goalBonus: split.goalBonus, steps: [], wageSeason: year, agentBp: 0, option: 0, disclosed: false, relCut: 0,
    };
    player.joined = rolledJoinDay(rng.fork('katilim'), player.birth, player.contract.end, today);
    nominalFill += nominalWage(base + W.tierOffset[tier]!, pay, role, today, year);
    players.push(player);
  }
  // Başlangıç maaş yükü kulübün taşıyabileceği payı aşıyorsa sözleşmeler orantılı küçültülür: yıldızlarla dolu
  // gerçek kadro, oyunun ilk gününde kulübü zarara sokmaz. Açıklanmış (doğrulanmış) ücrete dokunulmaz.
  // Adlı oyuncuların ölçeği yalnızca paketten bilinenlerle (adlıların kendi ücretleri + dolgu yuvalarının tohumsuz
  // beklentisi) hesaplanır: kariyer tohumuyla üretilen dolgu oyuncuları adlı oyuncunun başlangıç ücretini oynatmaz.
  // V4.1 (W1): başlangıç ücreti de oyun içindeki gibi kulübün ücret yapısına çekilir (`transfer/wages.ts`
  // anchorToStructure): oyuncu düzeyi × ödeme gücü, gelirin kadro sırasına düşen payına `slotWeight` kadar yaklaşır,
  // `slotClamp` aralığında kalır. Adlı oyuncunun sırası yalnız adlı oyuncular arasında sayılır (dolgu tohumu oynatmaz).
  const income = annualIncome(club.rep, nation.wealth);
  for (const player of players) {
    if (disclosed.has(player.id)) continue;
    const named = isNamed.has(player.id);
    let rank = 0;
    for (const q of players) if (q.id !== player.id && (!named || isNamed.has(q.id))) rank += softBeat(q.ca - player.ca);
    const base = wageDemand(player, today) * pay;
    const slot = slotOfIncome(income, rank) * wageAge(ageOn(player.birth, today));
    const factor = anchorWage(base, slot, startFloor(rank)) / Math.max(1, base);
    const c = player.contract!;
    c.wage = Math.max(BALANCE.player.minWage, roundMoney(c.wage * factor));
    c.appFee = roundMoney(c.appFee * factor);
    c.goalBonus = roundMoney(c.goalBonus * factor);
  }
  let namedBill = 0;
  let fillBill = 0;
  let fixed = 0;
  for (const player of players) {
    const wage = player.contract!.wage;
    if (disclosed.has(player.id)) fixed += wage;
    else if (isNamed.has(player.id)) namedBill += wage;
    else fillBill += wage;
  }
  const room = Math.max(0, (annualIncome(club.rep, nation.wealth) * W.startWageShare) / 52 - fixed);
  const planned = namedBill + nominalFill;
  const namedScale = planned > room ? room / planned : 1;
  const fillRoom = Math.max(0, room - namedBill * namedScale);
  const fillScale = fillBill > fillRoom ? fillRoom / fillBill : 1;
  for (const player of players) {
    if (disclosed.has(player.id)) continue;
    const scale = isNamed.has(player.id) ? namedScale : fillScale;
    if (scale < 1) {
      const c = player.contract!;
      c.wage = Math.max(BALANCE.player.minWage, roundMoney(c.wage * scale));
      c.appFee = roundMoney(c.appFee * scale);
      c.goalBonus = roundMoney(c.goalBonus * scale);
    }
  }
  // V4.1 (W1): tek oyuncunun başlangıç maaşı kulübün beklenen gelirinin `wageModel.startTopShare` payını aşmaz (oyun
  // içindeki ücret yapısının en üst sırası ≈ %8; küçük kulüpteki yıldız gelirin sekizde birini almaz). Açıklanan ücrete
  // dokunulmaz; primler aynı oranla iner.
  const top = (income * BALANCE.wageModel.startTopShare) / 52;
  for (const player of players) {
    const c = player.contract!;
    if (disclosed.has(player.id) || c.wage <= top) continue;
    const scale = top / c.wage;
    c.wage = roundMoney(top);
    c.appFee = roundMoney(c.appFee * scale);
    c.goalBonus = roundMoney(c.goalBonus * scale);
  }
  // Piyasa değeri sözleşmenin son hâliyle hesaplanır.
  for (const player of players) player.value = marketValue(player, today);
  return players;
}

/** Adlı oyuncunun başlangıçtaki kulübüne katılım günü (`joinDay.ts`); çekiliş oyuncunun kalıcı akışından (kariyer tohumu karışmaz). */
function joinDayOf(nation: PackNation, club: Club, entry: PackSquadPlayer, key: string, player: Player, today: Day, loan: PackLoan | null): Day {
  const team = nation.leagues.flatMap((l) => l.teams ?? []).find((t) => t.name === club.name) ?? nation.light?.teams.find((t) => t.name === club.name);
  const home = team?.players?.includes(entry) === true;
  return namedJoinDay(playerStream(key, 'katilim'), entry, club.name, home, player.birth, player.contract?.end ?? null, today, loan?.date);
}

/** Sıradaki yuvalarda bekleyen yabancı adlı oyuncular: üretilen yabancılar onların kontenjanını yemez. */
function namedForeign(slots: readonly Slot[], from: number, pack: DataPack, home: number, standIn: ReadonlySet<PackSquadPlayer>): number {
  let count = 0;
  for (let i = from + 1; i < slots.length; i++) {
    const entry = slots[i]!.named;
    if (entry && !standIn.has(entry) && entry.nat !== undefined && entry.nat !== pack.nations[home]!.code) count++;
  }
  return count;
}

// --- ligler başlangıç ---
/**
 * Hafif kıta ülkesinin üretim görünümü: paketteki kulüp künyelerinden tek kısa lig. Şehirler ve renkler kulüp
 * kayıtlarından gelir; adlı kadro varsa (V3) ligdeki hazır kulüplerdeki gibi kullanılır, eksik kısmı ülkenin ad
 * havuzundan üretilir.
 */
function lightView(nation: PackNation): PackNation {
  const light = nation.light!;
  const cities: { name: string; pop: number }[] = [];
  for (const team of light.teams) if (!cities.some((c) => c.name === team.city)) cities.push({ name: team.city, pop: 100 });
  const reps = light.teams.map((t) => t.rep);
  return {
    ...nation,
    cities,
    clubPatterns: ['{city}'],
    colors: nation.colors.length > 0 ? nation.colors : light.teams.map((t) => t.colors),
    leagues: [{
      name: light.name, short: light.short, clubs: light.teams.length, promoted: 0, relegated: 0, weekday: 5,
      repTop: Math.max(...reps), repBottom: Math.min(...reps), teams: light.teams.map((t) => ({ ...t, players: t.players ?? [] })),
    }],
  };
}

/**
 * Kulübün itibar basamaklarının ligi (sezon sonu itibar kayması, kıta kazancının tavanı): paketteki lig; ligi olmayan hafif
 * kıta ülkesinde kulüp künyelerinden kurulan kısa lig (V4.1 / P1c-2: önceden hafif kulübün itibarı yalnız kıta kazancıyla
 * değişiyor, hiç geri çekilmiyordu; 30 sezonda ortalama itibar 6.480 → 7.890).
 */
export function repLeague(nation: PackNation, tier: number): PackLeague | undefined {
  return nation.leagues[tier - 1] ?? (nation.leagues.length === 0 && nation.light ? lightView(nation).leagues[0] : undefined);
}
// --- ligler son ---

function generateNation(
  pack: DataPack, seed: string, nationIndex: number, startDay: Day, year: number, world: World, roster?: StartRoster, view?: PackNation,
): void {
  // `view`: hafif kıta ülkesinin üretim görünümü (paketteki kayıt ligsizdir); serbest oyuncusu üretilmez.
  const nation = view ?? pack.nations[nationIndex]!;
  const rng = deriveRng(seed, 'world', nation.code, 'clubs');
  const total = nation.leagues.reduce((n, l) => n + l.clubs, 0);
  const seats = allocateSeats(rng, nation, total);
  const words = rng.shuffle([...nation.clubWords]);
  const usedNames = new Set<string>(nation.blockedClubs);
  const usedCodes = new Set<string>(world.clubs.map((c) => c.code));
  const cityColors = new Map<string, Set<number>>();
  const cityCount = new Map<string, number>();
  for (const seat of seats) cityCount.set(seat.city, (cityCount.get(seat.city) ?? 0) + 1);
  const F = BALANCE.finance;
  const W = BALANCE.world;
  let seatIndex = 0;
  let wordIndex = 0;
  const namedByClub = new Map<number, readonly PackSquadPlayer[]>();
  /** Başlangıçtan sonra gelen adlı oyuncular (yuvaları kadro kademesine göre üretilen oyuncuyla dolar). */
  const lateByClub = new Map<number, readonly PackSquadPlayer[]>();

  nation.leagues.forEach((league, tier) => {
    const compId = world.comps.length;
    const clubIds: number[] = [];
    for (let k = 0; k < league.clubs; k++) {
      const seat = seats[seatIndex++]!;
      let name = '';
      let word = '';
      for (let attempt = 0; attempt < 50; attempt++) {
        const pattern = rng.pick(nation.clubPatterns);
        word = pattern.includes('{word}') ? (words[wordIndex++ % Math.max(1, words.length)] ?? '') : '';
        name = pattern.replace('{city}', seat.city).replace('{word}', word).trim();
        if (!usedNames.has(name)) break;
      }
      const team = league.teams?.[k];
      if (team) name = team.name;
      usedNames.add(name);
      const colorsUsed = cityColors.get(seat.city) ?? new Set<number>();
      let colorIndex = rng.int(0, nation.colors.length - 1);
      for (let n = 0; n < nation.colors.length && colorsUsed.has(colorIndex); n++) {
        colorIndex = (colorIndex + 1) % nation.colors.length;
      }
      colorsUsed.add(colorIndex);
      cityColors.set(seat.city, colorsUsed);

      // Paketteki kulübün itibarı gerçek büyüklüğünden gelir; yoksa lig sırasından türetilir.
      // Pakette itibarı açıkça verilmiş kulüp tohumla oynatılmaz: adlı kadronun ödeme gücü her kariyerde aynıdır.
      const jitter = rng.int(-60, 60);
      const fixedRep = league.teams?.[k]?.rep;
      const rep = clamp(fixedRep ?? leagueRep(league, k) + jitter, 1, 10000);
      // Paket kulübünün tesis düzeyi de tohumdan değil, kulübün kalıcı akışından gelir.
      const facility = team && fixedRep !== undefined ? deriveRng(packSeed(), 'kulup', nation.code, team.name) : rng;
      const income = annualIncome(rep, nation.wealth);
      // Paketteki gerçek borç kariyerin ilk gününde yüklenir; ilk yılın ödemesi ilk transfer bütçesinden düşülür.
      const longDebt = team?.debt?.amount ?? 0;
      const id = world.clubs.length;
      const shared = (cityCount.get(seat.city) ?? 1) > 1;
      const club: Club = {
        id,
        name,
        short: team ? team.short : word.length > 0 && shared ? word : seat.city,
        code: team ? makeCode(...codeWords(team.name), usedCodes, nation.code === 'TUR') : makeCode(seat.city, word, usedCodes, nation.code === 'TUR'),
        nation: nationIndex,
        city: team ? team.city : seat.city,
        colors: team ? [...team.colors] : [...nation.colors[colorIndex]!],
        stadium: team?.cap ?? Math.round((W.stadiumBase + (rep / 10000) * (rep / 10000) * W.stadiumScale) / 100) * 100,
        rep,
        fin: {
          balance: roundMoney(income * F.startBalanceShare),
          transferBudget: roundMoney(Math.max(0, income * F.transferBudgetShare - longDebtLoad(longDebt, income, 0))),
          wageBudget: 0,
          wageShift: 0,
          shiftCovered: 0,
          ledger: emptyLedger(),
          prev: emptyLedger(),
          ledgerFrom: 0,
          ticket: 2,
          seasonTickets: 0,
          sponsor: { amount: roundMoney(income * F.sponsorShare), until: 0, bonus: 0 },
          sponsorOffers: [],
          debt: 0,
          longDebt,
          longPlan: 0,
          planSeason: 0,
          breach: 0,
          ban: 0,
          points: 0,
          months: [],
          warned: false,
          owner: ownerKind(seed, nationIndex, id),
          euro: 0,
          prevEuro: 0,
          reinvest: 0,
          stress: 0,
          mustSell: 0,
          ownerNote: null,
        },
        training: clamp(Math.round(rep / 1000) + facility.int(-1, 1), 1, 10),
        youth: clamp(Math.round(rep / 1000) + facility.int(-1, 1), 1, 10),
        comp: compId,
        squad: [],
        loanedOut: [],
        projects: [],
        regime: { intensity: 1, focus: 0, week: [], assist: false, done: [] },
        euro: [],
        u19: [],
        reserve: [],
        tactic: createTactic(pickFormation(rng)),
        manager: null,
        board: { target: 0, confidence: 60, warned: false, euroCup: -1, euroGoal: -1, wageGoal: 0, notes: [] },
        staff: [],
        watch: [],
        shown: [],
        // Kulüp kimliği yeni oyunda bütün kulüpler kurulduktan sonra atanır (`transfer/identity.ts assignIdentities`).
        ident: { ...NEUTRAL_IDENT },
        history: [],
      };
      world.clubs.push(club);
      clubIds.push(id);
      if (team) namedByClub.set(id, roster?.squads.get(`${nation.code}|${team.name}`) ?? team.players);
      if (team && roster) lateByClub.set(id, roster.late.get(`${nation.code}|${team.name}`) ?? []);
    }
    world.comps.push({
      id: compId,
      nation: nationIndex,
      kind: 'league',
      tier: tier + 1,
      name: league.name,
      short: league.short,
      clubs: clubIds,
      rules: leagueRules(league, year),
      table: [],
      rounds: (league.clubs - 1) * 2,
      weekday: league.weekday,
      ...(league.title ? { conf: [0, 1].map((k) => clubIds.filter((_, i) => league.teams![i]!.conf === k)) } : {}),
      u19: { table: [], round: 0 },
    });
  });

  // Kadrolar: kulüp başına ayrı akış.
  // Akış anahtarı kulübün ülke içindeki sırasıdır (dünya çapındaki numarası değil): başka ülkelerin yüklenmesi kaydırmaz.
  let local = 0;
  for (const club of world.clubs) {
    if (club.nation !== nationIndex) continue;
    const squadRng = deriveRng(seed, 'world', nation.code, 'squad', local);
    const foreignRng = deriveRng(seed, 'world', nation.code, 'foreign', local);
    local++;
    const squad = generateSquad(
      squadRng, club, nation, nationIndex, startDay, year, () => world.nextPlayerId++, pack, foreignRng, namedByClub.get(club.id) ?? [], roster,
      lateByClub.get(club.id) ?? [],
    );
    let wages = 0;
    for (const p of squad) {
      world.players.push(p);
      club.squad.push(p.id);
      wages += p.contract!.wage;
    }
    club.fin.wageBudget = roundMoney(wages * F.wageBudgetSlack);
    pickLineup(club.tactic, squad, () => true, 9);
  }

  // Serbest oyuncular (hafif kıta ülkesinde yalnızca başlangıçtan sonra serbest gelen adlı oyuncular).
  const freeRng = deriveRng(seed, 'world', nation.code, 'free');
  const bottom = nation.leagues[nation.leagues.length - 1]!;
  const top = nation.leagues[0]!;
  for (let i = 0; i < (view ? 0 : W.freeAgents); i++) {
    const pos = FREE_AGENT_POSITIONS[i % FREE_AGENT_POSITIONS.length]!;
    const age = clamp(Math.round(freeRng.normal(27, 5)), 18, 35);
    const rep = freeRng.range(bottom.repBottom - 1200, (top.repTop + bottom.repBottom) / 2);
    const ca = W.caBase + rep * W.caPerRep - 8 + freeRng.normal(0, 5);
    const player = createPlayer(freeRng, {
      id: world.nextPlayerId++, ...pickName(freeRng, nation), nation: nationIndex, pos, age, ca,
      pa: ca + (age <= 23 ? freeRng.range(0, 14) : 0), today: startDay,
    });
    player.sharp = 40;
    player.value = marketValue(player, startDay);
    world.players.push(player);
  }
  // Başlangıçtan sonra serbest olarak gelen adlı oyuncular: başlangıçta serbesttir (kendi kalıcı akışından üretilir).
  const named = roster?.free.filter((f) => f.nation === nationIndex) ?? [];
  const keys = named.length > 0 ? packKeys(pack) : undefined;
  for (const { entry } of named) {
    const natIndex = entry.nat === undefined ? nationIndex : pack.nations.findIndex((n) => n.code === entry.nat);
    const made = namedPlayer(entry, keys!.get(entry)!, roster, {
      id: world.nextPlayerId++, nation: natIndex >= 0 ? natIndex : nationIndex, today: startDay, startYear: year,
      levelCa: W.caBase + top.repTop * W.caPerRep + W.tierOffset[1]!,
    }, '', { power: 1, full: 1, league: '' });
    made.player.data = withProvenance(pack, entry, playerDataOf(pack, entry, roster!.asOf, year));
    made.player.sharp = 40;
    made.player.value = marketValue(made.player, startDay);
    world.players.push(made.player);
  }
}

/**
 * Dünya üretiminin kullandığı başlangıç kadroları: `startRoster` sonucu, kadro planına göre kesilmiş.
 * 1. 1 Temmuz'da eski kulübünde sayılan (sonradan başka paket kulübüne giden) oyuncular eski kulübünde başlar. Eski
 *    kulübün kadro planı dolu olsa da geliş tarihi öne alınmaz (V4): kadro planı geçici olarak aşılır; fazlalık
 *    tescil listelerinden (kıta listesi, yabancı sınırı) ayrıdır ve kulüp onu transfer döneminde kendisi eritir.
 *    Gerçek tarihli geçiş yalnız "gerçek takvim" seçeneği açıkken, kendi gününde gerçekleşir (`transfer/planned.ts`).
 * 2. Kadro planını aşan, güç tahmini işaretli eklemeler başlangıç dünyasına girmez (`pickNamed`, `capped`).
 * Kadrolar her zaman tam paketten kurulur (görünümde de): kesim yüklenen ülkelere bağlı kalmaz. Testler ve
 * ölçümler beklenen oyuncu sayısını buradan okur. `codes`: üretilecek ülkeler; verilirse öteki ülkelerin oyuncuları önceden üretilmez
 * (yalnız süre; her kulübün kesimi kendi oyuncularına bağlıdır).
 */
export function worldRoster(pack: DataPack, startDay: Day, calibration?: LocalCalibration, codes?: ReadonlySet<string>): StartRoster {
  const base = packBase(pack);
  const roster = startRoster(base, startDay);
  const keys = packKeys(base);
  // Yerel kalibrasyon katmanı (yalnız yeni oyun): güncel kipte kadrolar katmana göre yeniden dağıtılır (kesim aşağıda).
  if (calibration) {
    roster.calibration = calibration;
    if (calibration.squad) applyLocalSquads(base, roster, calibration, keys, startDay);
  }
  const size = BALANCE.world.squadSize;
  const key = (e: PackSquadPlayer) => keys.get(e) ?? '';
  // Hem ana pakette hem Avrupa dışı ligde kaydı olan kişi bir kez başlar (`PackSquadPlayer.twin`): güncel kadroyla bugünkü kulübünde, 1 Temmuz
  // kadrosuyla o gün oynadığı eski kulübünde.
  if (base.nations.some((n) => n.outside)) {
    const twins = new Set([...keys.keys()].map((e) => e.twin));
    const placed = new Set([...[...roster.squads.values()].flat(), ...roster.free.map((f) => f.entry)].map(key));
    const stays = (e: PackSquadPlayer) => (calibration?.squad ? !twins.has(key(e)) : e.twin === undefined || !placed.has(e.twin));
    for (const [club, list] of roster.squads) roster.squads.set(club, list.filter(stays));
    roster.free = roster.free.filter((f) => stays(f.entry));
  }
  const year = toYmd(startDay).year;
  const info = startClubInfo(base);
  const reserveOn = (BALANCE.world.startReserve as number) === 1;
  // Güncel kadro kipi: oyuncular kesimden ÖNCE üretilir ve kesim son güce (katmanla düzeltilmiş) göre yapılır. Paket gücü tahmin olduğundan
  // tek başına yanıltır: gerçek değeri yüksek yedek kalecinin yerine düzeyi yalnız kulübünden tahmin edilmiş üçüncü kaleci girebiliyordu.
  const power = new Map<PackSquadPlayer, number>();
  if (reserveOn && calibration?.squad != null) {
    roster.made = new Map();
    for (const [club, list] of roster.squads) {
      const own = info.get(club);
      if (!own || (codes && !codes.has(own.nation.code))) continue;
      const market = startMarket(own.nation, own.name, own.rep, calibration?.level != null);
      const capCa = estimateCap(list.filter((e) => e.ovr !== undefined).map((e) => Math.round(ovrToCa(e.ovr!))));
      for (const e of list) {
        if (e.ovr === undefined) continue;
        const named = namedPlayer(e, key(e), { ...roster, made: undefined }, { id: 0, nation: 0, today: startDay, startYear: year, levelCa: 0, capCa }, own.name, market);
        roster.made.set(e, { named, market: market.power });
        power.set(e, named.player.ca);
      }
    }
  }
  const level = (e: PackSquadPlayer): number => power.get(e) ?? ovrToCa(packLevel(e));
  const rank = (a: PackSquadPlayer, b: PackSquadPlayer) =>
    level(b) - level(a) || (a.left && !b.left ? -1 : !a.left && b.left ? 1 : 0) || (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0);
  // 1. Kadro kesimi GÜCE göre (kaynak ayrımı yok): gerçek oyuncu, kaynaklı olsun olmasın, güçsüz birinin yüzünden düşmez.
  //    Korunanlar (kesilmez, plan yuvalarını tutar): sonradan başka paket kulübüne giden (V4: eski kulübünde başlar, plan geçici aşılır)
  //    ve başlangıçta yürüyen kiralıkla gelenler (kiralık kaydı kiralayan kulübündedir).
  for (const [club, list] of [...roster.squads].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    const guarded = reserveOn ? list.filter((e) => startLoanOf(roster, e, key(e), startDay) !== null) : [];
    const rest = list.filter((e) => !guarded.includes(e));
    const slots = Math.max(0, size - guarded.length);
    const own = info.get(club);
    let kept = reserveOn ? pickNamed(rest, slots, keys, true, level) : pickNamed(list, size, keys);
    // Güncel kadro kipi: bu sezon düzenli oynayan oyuncu, aynı hattaki oynamamış yedeğin ardında kadro dışı kalmaz (`regulars.ts`).
    const current = reserveOn && own !== undefined && calibration?.squad != null;
    const apps = (e: PackSquadPlayer) => (current ? calibration.apps?.get(playerKey(key(e))) ?? seasonApps(e, own.name, year) : null);
    if (current && kept.length < rest.length) {
      kept = preferRegulars({ kept, out: rest.filter((e) => !kept.includes(e)), guarded, apps, proven: (e) => provenByLayer(calibration, key(e)), level, rank });
    }
    // Yabancı sınırında sıra: ilk 11 ve düzenli oynayanlar, sonra oynamayan çekirdek, sonra ötekiler.
    const strong = current ? [...guarded, ...kept].sort(rank).slice(0, BALANCE.world.regularCore) : [];
    const needed = (e: PackSquadPlayer) => (current && isRegular(apps(e)) ? 2 : !strong.includes(e) ? 0 : strong.indexOf(e) < 11 ? 2 : 1);
    const useful = (a: PackSquadPlayer, b: PackSquadPlayer) => needed(b) - needed(a) || rank(a, b);
    // Yabancı sınırı (tescil kuralı): sınırı aşan en zayıf yabancılar yerlerini kulübün en güçlü yerli yedeğine bırakır; kendileri rezerve gider.
    const flim = own?.nation.foreignLimit ?? 0;
    if (reserveOn && flim > 0 && own) {
      const isForeign = (e: PackSquadPlayer) => e.nat !== undefined && e.nat !== own.nation.code;
      const out = [...guarded, ...kept];
      const domestic = rest.filter((e) => !kept.includes(e) && !isForeign(e)).sort(useful);
      const foreignKept = kept.filter(isForeign).sort(useful);
      for (let over = out.filter(isForeign).length - flim; over > 0 && foreignKept.length > 0; over--) {
        const drop = foreignKept.pop()!;
        kept.splice(kept.indexOf(drop), 1);
        const swap = domestic.shift();
        if (swap) kept.push(swap);
      }
    }
    const keptAll = reserveOn ? [...guarded, ...kept] : kept;
    const stays = new Set(keptAll);
    roster.squads.set(club, list.filter((e) => stays.has(e)));
    roster.capped += list.length - keptAll.length;
    for (const e of list) if (!stays.has(e)) roster.cut.set(e, club);
  }
  // 2. Kesilen, doğum yılı bilinen ve başlangıçta U19 yaşında (en çok `u19MaxAge` − 1) bir gençse kulübünün U19 kadrosunda başlar
  //    (hafif kıta kulübünün U19'u yoktur). Kulüp başına en çok `u19Max`, güçlüleri önce.
  const young = new Map<string, PackSquadPlayer[]>();
  for (const [entry, club] of roster.cut) {
    const birth = layerBirth(roster, key(entry));
    if (info.get(club)?.light === true || (entry.born === undefined && !birth)) continue;
    if (ageOn(namedBirth(entry, key(entry), year, birth), startDay) >= BALANCE.youth.u19MaxAge) continue;
    const list = young.get(club) ?? [];
    list.push(entry);
    young.set(club, list);
  }
  for (const [club, list] of young) {
    const chosen = list.sort(rank).slice(0, BALANCE.youth.u19Max);
    for (const entry of chosen) roster.cut.delete(entry);
    roster.capped -= chosen.length;
    roster.youth.set(club, chosen);
  }
  if (!reserveOn) return roster;
  // 3. Kalan kesilenler (yetişkin ya da doğum yılı bilinmeyen) kulübünün REZERV (kadro dışı) listesinde başlar: gerçek oyuncu
  //    düşmez, kadro planı aşılmaz; sözleşmeli ve maaşlıdır (`placeReserve`).
  for (const [entry, club] of roster.cut) roster.reserve.set(entry, club);
  roster.cut.clear();
  roster.capped = 0;
  return roster;
}

/** Katmanda oyuncunun kendisine ait kanıt (gerçek piyasa değeri ya da ölçülmüş özellik) var mı? */
function provenByLayer(calibration: LocalCalibration, packId: string): boolean {
  const key = playerKey(packId);
  return calibration.worth?.has(key) === true || calibration.players.has(key);
}

/** Kulübün pazar düzeyi: `power` güç–değer kuralınınki (hafif ligde lig payının bir kısmı), `full` değer formülününki. `league`: `leagueKey`. */
interface Markets {
  power: number;
  full: number;
  league: string;
}

/**
 * Kulübün başlangıçtaki piyasa düzeyi: gelir düzeyi × liginin piyasa payı. Güç–değer kuralı (`calibratePlayer`) düzey adımından önce işler, bu
 * yüzden hep ilk tabloyu okur; değer formülü (`full`) adımdan geçmiş dünyada (`levelled`) kendi tablosunu.
 */
function startMarket(nation: PackNation, club: string, rep: number, levelled: boolean): Markets {
  const tier = Math.max(1, nation.leagues.findIndex((l) => (l.teams ?? []).some((t) => t.name === club)) + 1);
  const share = leagueMarketLn(nation.code, tier, nation.light !== undefined);
  const level = levelFactor(annualIncome(rep, nation.wealth));
  const league = nation.light === undefined ? `${nation.code}${tier}` : `${nation.code}h`;
  return {
    power: level * exp(nation.light === undefined ? share : share * BALANCE.valuePower.light),
    full: level * exp(levelled ? leagueMarketLn(nation.code, tier, nation.light !== undefined, true) : share), league,
  };
}

/** Kulübün başlangıçtaki yeri: ülke, kademe (hafif kulüpte 0), paket itibarı, ad. Kiralık hedefi seçimi için. */
function startClubInfo(pack: DataPack): Map<string, { nation: PackNation; tier: number; rep: number; light: boolean; name: string }> {
  const out = new Map<string, { nation: PackNation; tier: number; rep: number; light: boolean; name: string }>();
  for (const nation of pack.nations) {
    nation.leagues.forEach((league, li) => (league.teams ?? []).forEach((team, ti) => {
      out.set(`${nation.code}|${team.name}`, { nation, tier: li + 1, rep: team.rep ?? repTarget(league, ti), light: false, name: team.name });
    }));
    for (const team of nation.light?.teams ?? []) out.set(`${nation.code}|${team.name}`, { nation, tier: 0, rep: team.rep, light: true, name: team.name });
  }
  return out;
}

/**
 * Kadro planına sığmayan gerçek oyuncuları (`StartRoster.reserve`) kulübün rezerv (kadro dışı) listesine koyar: sözleşmeli ve maaşlıdır,
 * `players` ve `squad` dışındadır. Kimlikleri gençlerden sonra verilir (A takım kimlikleri değişmez). Ücret, yedek kademesi
 * (`slotRole`) ve `reserveWagePct` ile kulübün ödeme gücüne göre kurulur; tek oyuncunun tavanı (`startTopShare`) aynıdır. Açıklanmış
 * (doğrulanmış) sözleşmenin yalnız bitiş yılı uygulanır, ücreti uygulanmaz: rezervin ücreti emsal kademeden gelir.
 */
function placeReserve(pack: DataPack, world: World, roster: StartRoster, startDay: Day, year: number): void {
  if (roster.reserve.size === 0) return;
  const keys = packKeys(pack);
  const W = BALANCE.world;
  const byClub = new Map<string, PackSquadPlayer[]>();
  for (const [entry, club] of roster.reserve) byClub.set(club, [...(byClub.get(club) ?? []), entry]);
  const senior = new Map<number, number>();
  for (const p of world.players) if (p.clubId !== null && p.contract) senior.set(p.clubId, (senior.get(p.clubId) ?? 0) + p.contract.wage);
  for (const club of world.clubs) {
    const nation = pack.nations[club.nation]!;
    const list = byClub.get(`${nation.code}|${club.name}`);
    if (!list) continue;
    const market = startMarket(nation, club.name, club.rep, roster?.calibration?.level != null);
    const placed: Player[] = [];
    const fixed = new Set<Player>();
    const pay = payFactor(annualIncome(club.rep, nation.wealth));
    const top = (annualIncome(club.rep, nation.wealth) * BALANCE.wageModel.startTopShare) / 52;
    const capCa = estimateCap((roster.squads.get(`${nation.code}|${club.name}`) ?? []).filter((e) => e.ovr !== undefined).map((e) => Math.round(ovrToCa(e.ovr!))));
    for (const entry of [...list].sort((a, b) => (b.ovr ?? 50) - (a.ovr ?? 50) || (keys.get(a)! < keys.get(b)! ? -1 : 1))) {
      const natIndex = entry.nat === undefined ? club.nation : pack.nations.findIndex((n) => n.code === entry.nat);
      const made = namedPlayer(entry, keys.get(entry)!, roster, {
        id: world.nextPlayerId++, nation: natIndex >= 0 ? natIndex : club.nation, today: startDay, startYear: year,
        levelCa: W.caBase + club.rep * W.caPerRep + W.tierOffset[1]!, capCa,
      }, club.name, market);
      const player = made.player;
      player.clubId = club.id;
      player.sharp = 50;
      const role = slotRole(W.squadSize, ageOn(player.birth, startDay));
      const split = splitDemand(wageDemand(player, startDay) * pay * made.wageNoise * (W.reserveWagePct / 100), role, groupOf(player));
      const scale = split.wage > top ? top / split.wage : 1;
      player.contract = {
        wage: Math.max(BALANCE.player.minWage, roundMoney(split.wage * scale)), start: startDay, end: fromYmd(year + made.years, 6, 30), role, clause: null, signing: 0,
        appFee: roundMoney(split.appFee * scale), goalBonus: roundMoney(split.goalBonus * scale), steps: [], wageSeason: year, agentBp: 0, option: 0,
        disclosed: false, relCut: 0,
      };
      // Açıklanan (doğrulanmış, başlangıçtan önce) sözleşme A takım oyuncusundaki gibi uygulanır ve ölçeklenmez (kaynaklı ücrete dokunulmaz).
      const d = entry.deal;
      if (d && isVerifiedSource(pack, d.src) && d.date <= recordDay(roster, entry)) {
        const c = player.contract;
        c.disclosed = true;
        if (d.until !== undefined && fromYmd(d.until, 6, 30) > startDay) c.end = fromYmd(d.until, 6, 30);
        const cost = dealCost(pack, d, year);
        if (cost.weekly !== null) {
          c.wage = cost.weekly;
          c.steps = dealSteps(pack, d);
          fixed.add(player);
        }
        if (cost.signing !== null) c.signing = cost.signing;
        const appFee = dealAmount(pack, d, d.appFee).value;
        if (appFee !== null) c.appFee = roundMoney(appFee);
        const goalBonus = dealAmount(pack, d, d.goalBonus).value;
        if (goalBonus !== null) c.goalBonus = roundMoney(goalBonus);
        if (d.agentPct !== undefined) c.agentBp = Math.round(d.agentPct * 100);
        if (d.option !== undefined) c.option = d.option;
      }
      player.contract.end = contractEnd(roster, keys.get(entry)!, player.contract.end, null);
      player.joined = joinDayOf(nation, club, entry, keys.get(entry)!, player, startDay, null);
      player.data = withProvenance(pack, entry, playerDataOf(pack, entry, recordDay(roster, entry), year));
      player.value = marketValue(player, startDay);
      placed.push(player);
    }
    // Rezerv ücret toplamı kulübün A takım maaş yükünün `reserveWageCap` yüzdesini aşmaz (orantılı küçülür; açıklanmış ücret yok sayılır);
    // maaş bütçesi rezervle birlikte aynı gevşeklikle (`wageBudgetSlack`) genişler: başlangıçta oran A takım değerinde kalır.
    let total = 0;
    let fixedTotal = 0;
    for (const p of placed) {
      if (fixed.has(p)) fixedTotal += p.contract!.wage;
      else total += p.contract!.wage;
    }
    const cap = Math.max(0, ((senior.get(club.id) ?? 0) * W.reserveWageCap) / 100 - fixedTotal);
    if (total > cap) {
      const scale = cap / total;
      for (const p of placed) {
        if (fixed.has(p)) continue;
        const c = p.contract!;
        c.wage = Math.max(BALANCE.player.minWage, roundMoney(c.wage * scale));
        c.appFee = roundMoney(c.appFee * scale);
        c.goalBonus = roundMoney(c.goalBonus * scale);
      }
    }
    let paid = 0;
    for (const p of placed) {
      p.value = marketValue(p, startDay);
      paid += p.contract!.wage;
      club.reserve.push(p);
    }
    club.fin.wageBudget += roundMoney(paid * BALANCE.finance.wageBudgetSlack);
  }
}

/**
 * Kadro planına sığmayan adlı gençleri (`StartRoster.youth`) yüklenen kulüplerin U19 kadrosuna koyar. Kimlikleri
 * bütün ülkeler üretildikten sonra verilir: A takım oyuncularının kimlikleri değişmez.
 */
function placeYouth(pack: DataPack, world: World, roster: StartRoster, startDay: Day, year: number): void {
  if (roster.youth.size === 0) return;
  const keys = packKeys(pack);
  const W = BALANCE.world;
  for (const club of world.clubs) {
    const nation = pack.nations[club.nation]!;
    if (nation.leagues.length === 0) continue;
    const market = startMarket(nation, club.name, club.rep, roster?.calibration?.level != null);
    for (const entry of roster.youth.get(`${nation.code}|${club.name}`) ?? []) {
      const natIndex = entry.nat === undefined ? club.nation : pack.nations.findIndex((n) => n.code === entry.nat);
      const made = namedPlayer(entry, keys.get(entry)!, roster, {
        id: world.nextPlayerId++, nation: natIndex >= 0 ? natIndex : club.nation, today: startDay, startYear: year,
        levelCa: W.caBase + club.rep * W.caPerRep + W.tierOffset[2]!,
      }, club.name, market);
      const player = made.player;
      player.clubId = club.id;
      player.contract = null;
      player.sharp = 50;
      player.joined = joinDayOf(nation, club, entry, keys.get(entry)!, player, startDay, null);
      player.data = withProvenance(pack, entry, playerDataOf(pack, entry, recordDay(roster, entry), year));
      club.u19.push(player);
    }
  }
}

/** Paketten ve tohumdan dünyayı üretir. Aynı girdiler her zaman aynı dünyayı verir. */
/**
 * `loaded`: kulüpleri ve ligleri üretilecek ülkeler (paket indeksleri); verilmezse ligi olan bütün ülkeler.
 * Bir ülkenin kulüpleri kendi RNG akışından üretilir: başka ülkelerin yüklenmesi onları değiştirmez.
 */
export function generateWorld(
  pack: DataPack, seed: string, startDay: Day, year: number, loaded?: readonly number[], light: readonly number[] = [], calibration?: LocalCalibration,
): World {
  const world: World = { nations: [], clubs: [], players: [], comps: [], nextPlayerId: 1 };
  pack.nations.forEach((nation, index) => world.nations.push({ id: index, code: nation.code, name: nation.name, coef: [Math.round((nation.leagues[0]?.repTop ?? 0) / 10)] }));
  const codes = new Set(pack.nations.filter((n, i) => (n.leagues.length > 0 && (!loaded || loaded.includes(i))) || light.includes(i)).map((n) => n.code));
  const roster = worldRoster(pack, startDay, calibration, codes);
  pack.nations.forEach((nation, index) => {
    if (nation.leagues.length > 0 && (!loaded || loaded.includes(index))) generateNation(pack, seed, index, startDay, year, world, roster);
  });
  // Hafif kıta ülkeleri en sonda üretilir: ligi olan ülkelerin kulüp ve oyuncu kimlikleri onlardan etkilenmez.
  for (const index of light) {
    const nation = pack.nations[index];
    if (!nation || nation.leagues.length > 0 || !nation.light) continue;
    generateNation(pack, seed, index, startDay, year, world, roster, lightView(nation));
    // Başlangıç katsayısı lig itibarından: ligi olan ülkelerle aynı ölçek.
    world.nations[index]!.coef = [Math.round(Math.max(...nation.light.teams.map((t) => t.rep)) / 10)];
  }
  placeYouth(pack, world, roster, startDay, year);
  placeReserve(pack, world, roster, startDay, year);
  applyStartLoans(pack, world, roster.loans);
  return world;
}
