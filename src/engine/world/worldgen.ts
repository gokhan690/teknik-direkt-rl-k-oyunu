/**
 * Dünya üretimi: veri paketinden ve tohumdan ülkeler, kulüpler, kadrolar ve ligler.
 * Her kulübün kadrosu kendi RNG akışından üretilir; bir kulübü değiştirmek diğerlerini kaydırmaz.
 */

import { BALANCE } from '../balance';
import { leagueRules } from '../comp/rules';
import { clamp } from '../core/detMath';
import { ageOn, fromYmd, toYmd, type Day } from '../core/gameDate';
import { deriveRng, type Rng } from '../core/rng';
import { isVerifiedSource, packBase, packKeys, packSquadTeams, type DataPack, type PackLeague, type PackLine, type PackNation, type PackSquadPlayer } from '../datapack/schema';
import { annualIncome, payFactor } from '../finance/income';
import { emptyLedger } from '../finance/ledger';
import { ownerKind } from '../finance/owner';
import { P } from '../model/attrs';
import type { Club, Competition, Nation, Player, SquadRole } from '../model/state';
import { createPlayer, type PlayerSpec } from '../player/generate';
import { ovrToCa } from '../player/scale';
import { groupOf } from '../player/groups';
import { marketValue, roundMoney, splitDemand, wageDemand } from '../player/value';
import { pickFormation } from '../tactics/formations';
import { pickLineup } from '../tactics/select';
import { createTactic } from '../tactics/tactic';
import { pickName } from './names';
import { dealAmount, dealCost, dealSteps } from './dealCost';
import { playerDataOf } from './packData';
import { withProvenance } from './provenance';
import { applyStartLoans, startLoanActive, startRoster, type StartRoster } from './startRoster';
import { createNamedPlayer, namedBirth, namedPosition, packSeed } from './packPlayer';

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

interface Slot {
  pos: number;
  named: PackSquadPlayer | null;
}

/**
 * Kadro yuvaları: şablonun 26 yuvası güçlüden zayıfa sıralıdır. Paketteki adlı oyuncular güçlerine göre
 * (kaleciler kaleci yuvalarına) baştan yerleşir ve kendi mevkilerini getirir; boş kalan yuvalar şablonun
 * adlı oyuncularca karşılanmayan mevkileriyle doldurulur. Böylece kadronun mevki dengesi korunur.
 * Eşit güçte sıra oyuncunun kalıcı kimliğine göredir: paketteki kadro sırası sonucu değiştirmez.
 */
export function planSquad(named: readonly PackSquadPlayer[], size: number, keys?: ReadonlyMap<PackSquadPlayer, string>): Slot[] {
  const slots: Slot[] = [];
  // Şablonu aşan yuvalar (başlangıçtan sonra başka kulübe gidecek bir oyuncu dolu kadroya döndüğünde) saha oyuncusudur.
  for (let i = 0; i < size; i++) slots.push({ pos: i < SQUAD_TEMPLATE.length ? SQUAD_TEMPLATE[i]! : P.MC, named: null });
  const order = named.map((entry, index) => ({ entry, index, key: keys?.get(entry) ?? '' })).sort(
    (a, b) => (b.entry.ovr ?? 50) - (a.entry.ovr ?? 50) || (a.key < b.key ? -1 : a.key > b.key ? 1 : a.index - b.index),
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
    const pos = namedPosition(entry, key);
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
 * Dışarıda kalan gerçek oyuncu başlangıç dünyasına girmez (`StartRoster.capped`, `worldRoster`).
 */
export function pickNamed(listed: readonly PackSquadPlayer[], size: number, keys?: ReadonlyMap<PackSquadPlayer, string>): PackSquadPlayer[] {
  const key = (e: PackSquadPlayer) => keys?.get(e) ?? '';
  const rank = (a: PackSquadPlayer, b: PackSquadPlayer) => (a.est ? 1 : 0) - (b.est ? 1 : 0) || (b.ovr ?? 50) - (a.ovr ?? 50) || (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0);
  let named = listed;
  const allKeepers = listed.filter((e) => e.pos === 'G');
  const keeperCap = Math.max(TEMPLATE_KEEPERS + 1, allKeepers.filter((e) => !e.est).length);
  if (allKeepers.length > keeperCap) {
    const drop = new Set(allKeepers.sort(rank).slice(keeperCap));
    named = listed.filter((e) => !drop.has(e));
  }
  if (named.length <= size) return [...named];
  const core = named.filter((e) => !e.est);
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

/** Kadro yuvasının kademesi (0 ilk 11, 1 rotasyon, 2 genç) ve sözleşme rolü. */
function slotTier(i: number): number {
  return i < 11 ? 0 : i < 20 ? 1 : 2;
}

function slotRole(i: number): SquadRole {
  const tier = slotTier(i);
  return tier === 2 ? 4 : tier === 1 ? (i < 15 ? 2 : 3) : i < 3 ? 0 : 1;
}

/** Üretilen (dolgu) oyuncunun yuvasına göre tohumsuz, kaba haftalık ücret beklentisi: kademe düzeyi, 25 yaş. */
function nominalWage(levelCa: number, pay: number, role: SquadRole, today: Day, year: number): number {
  const stand = { ca: Math.round(levelCa), birth: fromYmd(year - 25, 1, 1) } as Player;
  return splitDemand(wageDemand(stand, today) * pay, role, 2).wage;
}

function generateSquad(
  rng: Rng, club: Club, nation: PackNation, nationId: number, today: Day, year: number, nextId: () => number,
  pack: DataPack, foreignRng: Rng, listed: readonly PackSquadPlayer[], roster?: StartRoster, late: readonly PackSquadPlayer[] = [],
): Player[] {
  const W = BALANCE.world;
  const keys = listed.length + late.length > 0 ? packKeys(pack) : undefined;
  // Başlangıç kadrosu `worldRoster` ile zaten kesilmiştir; kadrosuz (eski) yolda kesme burada yapılır.
  const named = pickNamed(listed, W.squadSize, keys);
  // Yabancılar: itibarlı kulüplerde daha çok; ülkenin yabancı sınırının altında kalınır. Kendi RNG akışı vardır.
  const chance = pack.nations.length > 1 ? clamp((club.rep - W.foreignRepFrom) * W.foreignPerRep, 0, W.foreignMax) : 0;
  const cap = nation.foreignLimit > 0 ? nation.foreignLimit - 2 : W.squadSize;
  // Yabancı uyruk ligi olan ülkelerden üretilir; ligsiz ülkeler yalnızca paketteki adlı oyuncularla gelir.
  let playable = 0;
  for (const n of pack.nations) if (n.leagues.length > 0) playable++;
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
  const slots = planSquad(full, Math.max(W.squadSize, full.length + Math.max(0, 2 - fullKeepers)), keys);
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
  const players: Player[] = [];
  const isNamed = new Set<number>();
  const disclosed = new Set<number>();
  /** Dolgu yuvalarının tohumsuz ücret beklentisi: adlı oyuncuların ücret ölçeği üretilen oyunculara bağlı kalmasın diye. */
  let nominalFill = 0;
  for (let i = 0; i < slots.length; i++) {
    const tier = slotTier(i);
    const role = slotRole(i);
    const slot = slots[i]!;
    const pos = slot.pos;
    const entry = slot.named && !standIn.has(slot.named) ? slot.named : null;
    // Tohumlu çekilişler her yuvada yapılır (adlı yuvada kullanılmaz): bir yuvaya ad gelmesi öteki dolguları kaydırmaz.
    let age: number;
    if (tier === 2) age = rng.int(17, 21);
    else if (tier === 1) age = clamp(Math.round(rng.normal(25, 4.5)), 18, 35);
    else age = clamp(Math.round(rng.normal(27, 3.2)), 20, 34);
    if (pos === P.GK && tier < 2) age = Math.min(36, age + rng.int(0, 3));
    const peak = base + W.tierOffset[tier]! + rng.normal(0, W.tierSpread[tier]!);
    // Gençler henüz zirvelerinde değildir; yaşlılar zirveyi geçmiştir.
    const ca = age <= 23 ? peak - (24 - age) * rng.range(0.6, 2.2) * (tier === 2 ? 0.4 : 1) : age >= 32 ? peak - (age - 31) * 1.5 : peak;
    const growth = age <= 23 ? (24 - age) * rng.range(1.5, 6) + rng.range(0, 8) : age <= 26 ? rng.range(0, 5) : 0;
    let origin = nationId;
    const foreignRoll = foreignRng.float();
    const foreignPick = playable > 1 ? (nationId + foreignRng.int(1, playable - 1)) % playable : nationId;
    if (entry) {
      // Adlı oyuncu: kimliği ve bütün tahminî alanları kendi kalıcı akışından gelir; kariyer tohumu karışmaz.
      const natIndex = entry.nat === undefined ? nationId : pack.nations.findIndex((n) => n.code === entry.nat);
      // Adlı oyuncunun uyruğu hiçbir koşulda değiştirilmez; yabancı sınırı yalnızca üretilenlere uygulanır.
      if (natIndex >= 0) origin = natIndex;
      if (origin !== nationId) foreigners++;
      const made = createNamedPlayer(entry, keys!.get(entry)!, {
        id: nextId(), nation: origin, today, startYear: year, levelCa: base + W.tierOffset[tier]!,
      });
      const player = made.player;
      player.clubId = club.id;
      const split = splitDemand(wageDemand(player, today) * pay * made.wageNoise, role, groupOf(player));
      player.contract = {
        wage: split.wage, start: today, end: fromYmd(year + made.years, 6, 30), role, clause: null, signing: 0,
        appFee: split.appFee, goalBonus: split.goalBonus, steps: [], wageSeason: year, agentBp: 0, option: 0, disclosed: false,
      };
      const asOf = roster?.asOf ?? '9999-12-31';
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
      if (roster && startLoanActive(entry.loan, asOf, today, roster.early.has(entry))) roster.loans.push({ player: player.id, loan: entry.loan! });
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
    const split = splitDemand(wageDemand(player, today) * pay * rng.range(0.9, 1.15), role, groupOf(player));
    player.contract = {
      wage: split.wage, start: today, end: fromYmd(year + years, 6, 30), role, clause: null, signing: 0,
      appFee: split.appFee, goalBonus: split.goalBonus, steps: [], wageSeason: year, agentBp: 0, option: 0, disclosed: false,
    };
    nominalFill += nominalWage(base + W.tierOffset[tier]!, pay, role, today, year);
    players.push(player);
  }
  // Başlangıç maaş yükü kulübün taşıyabileceği payı aşıyorsa sözleşmeler orantılı küçültülür: yıldızlarla dolu
  // gerçek kadro, oyunun ilk gününde kulübü zarara sokmaz. Açıklanmış (doğrulanmış) ücrete dokunulmaz.
  // Adlı oyuncuların ölçeği yalnızca paketten bilinenlerle (adlıların kendi ücretleri + dolgu yuvalarının tohumsuz
  // beklentisi) hesaplanır: kariyer tohumuyla üretilen dolgu oyuncuları adlı oyuncunun başlangıç ücretini oynatmaz.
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
  // Piyasa değeri sözleşmenin son hâliyle hesaplanır.
  for (const player of players) player.value = marketValue(player, today);
  return players;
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
          transferBudget: roundMoney(income * F.transferBudgetShare),
          wageBudget: 0,
          ledger: emptyLedger(),
          prev: emptyLedger(),
          ledgerFrom: 0,
          ticket: 2,
          seasonTickets: 0,
          sponsor: { amount: roundMoney(income * F.sponsorShare), until: 0, bonus: 0 },
          sponsorOffers: [],
          debt: 0,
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
        regime: { intensity: 1, focus: 0 },
        euro: [],
        u19: [],
        tactic: createTactic(pickFormation(rng)),
        manager: null,
        board: { target: 0, confidence: 60, warned: false, euroCup: -1, euroGoal: -1, wageGoal: 0, notes: [] },
        staff: [],
        watch: [],
        shown: [],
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
    const made = createNamedPlayer(entry, keys!.get(entry)!, {
      id: world.nextPlayerId++, nation: natIndex >= 0 ? natIndex : nationIndex, today: startDay, startYear: year,
      levelCa: W.caBase + top.repTop * W.caPerRep + W.tierOffset[1]!,
    });
    made.player.data = withProvenance(pack, entry, playerDataOf(pack, entry, roster!.asOf, year));
    made.player.sharp = 40;
    made.player.value = marketValue(made.player, startDay);
    world.players.push(made.player);
  }
}

/**
 * Dünya üretiminin kullandığı başlangıç kadroları: `startRoster` sonucu, kadro planına göre iki adımda kesilmiş.
 * 1. 1 Temmuz'da eski kulübünde sayılan (sonradan başka paket kulübüne giden) oyuncular, kulübün kendi tahminsiz
 *    kadrosunun bıraktığı yuvaya (kadro planı + `startSlack`) sığmıyorsa, güçlüleri kalır, ötekiler başlangıçta
 *    paketteki yeni kulübündedir (`StartRoster.early`): gerçek
 *    oyuncu dünyadan düşmez; geliş tarihi birkaç hafta öne alınır (yaz döneminde kiralıksa kiralığıyla).
 *    Karar her kulübün yalnız kendi ilk listesinden verilir: sonuç kulüplerin işlenme sırasına bağlı değildir.
 * 2. Kadro planını aşan, güç tahmini işaretli eklemeler başlangıç dünyasına girmez (`pickNamed`, `capped`).
 * Kadrolar her zaman tam paketten kurulur (görünümde de): kesim yüklenen ülkelere bağlı kalmaz. Testler ve
 * ölçümler beklenen oyuncu sayısını buradan okur.
 */
export function worldRoster(pack: DataPack, startDay: Day): StartRoster {
  const base = packBase(pack);
  const roster = startRoster(base, startDay);
  const keys = packKeys(base);
  const size = BALANCE.world.squadSize;
  const key = (e: PackSquadPlayer) => keys.get(e) ?? '';
  const rank = (a: PackSquadPlayer, b: PackSquadPlayer) =>
    (a.est ? 1 : 0) - (b.est ? 1 : 0) || (b.ovr ?? 50) - (a.ovr ?? 50) || (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0);
  // Sonradan gelenin paketteki kulübü.
  const home = new Map<PackSquadPlayer, string>();
  for (const [club, list] of roster.late) for (const entry of list) home.set(entry, club);
  const early: { club: string; entry: PackSquadPlayer }[] = [];
  for (const [club, list] of roster.squads) {
    const back = list.filter((e) => home.has(e));
    if (back.length === 0) continue;
    let ownCore = 0;
    for (const e of list) if (!home.has(e) && !e.est) ownCore++;
    const room = Math.max(0, size + BALANCE.world.startSlack - ownCore);
    if (back.length <= room) continue;
    const keep = new Set([...back].sort(rank).slice(0, room));
    roster.squads.set(club, list.filter((e) => !home.has(e) || keep.has(e)));
    for (const e of back) if (!keep.has(e)) early.push({ club: home.get(e)!, entry: e });
  }
  for (const { club, entry } of early) {
    roster.squads.get(club)!.push(entry);
    const late = roster.late.get(club)!;
    late.splice(late.indexOf(entry), 1);
    roster.early.add(entry);
  }
  for (const [club, list] of roster.squads) {
    const kept = pickNamed(list, size, keys);
    roster.capped += list.length - kept.length;
    if (kept.length < list.length) {
      const stays = new Set(kept);
      for (const e of list) if (!stays.has(e)) roster.cut.set(e, club);
    }
    roster.squads.set(club, kept);
  }
  // 3. Kesilen ekleme, doğum yılı bilinen ve başlangıçta U19 yaşında (en çok `u19MaxAge` − 1) bir gençse kulübünün
  //    U19 kadrosunda başlar (hafif kıta kulübünün U19'u yoktur; başlangıçta kiralıkta olan genç kesik kalır).
  //    Kulüp başına en çok `u19Max`, güçlüleri önce.
  const light = new Set(packSquadTeams(base.nations).filter((t) => t.light).map((t) => `${t.nation.code}|${t.name}`));
  const year = toYmd(startDay).year;
  const young = new Map<string, PackSquadPlayer[]>();
  for (const [entry, club] of roster.cut) {
    if (light.has(club) || entry.born === undefined || startLoanActive(entry.loan, roster.asOf, startDay)) continue;
    if (ageOn(namedBirth(entry, key(entry), year), startDay) >= BALANCE.youth.u19MaxAge) continue;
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
  return roster;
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
    for (const entry of roster.youth.get(`${nation.code}|${club.name}`) ?? []) {
      const natIndex = entry.nat === undefined ? club.nation : pack.nations.findIndex((n) => n.code === entry.nat);
      const made = createNamedPlayer(entry, keys.get(entry)!, {
        id: world.nextPlayerId++, nation: natIndex >= 0 ? natIndex : club.nation, today: startDay, startYear: year,
        levelCa: W.caBase + club.rep * W.caPerRep + W.tierOffset[2]!,
      });
      const player = made.player;
      player.clubId = club.id;
      player.contract = null;
      player.sharp = 50;
      player.data = withProvenance(pack, entry, playerDataOf(pack, entry, roster.asOf, year));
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
  pack: DataPack, seed: string, startDay: Day, year: number, loaded?: readonly number[], light: readonly number[] = [],
): World {
  const world: World = { nations: [], clubs: [], players: [], comps: [], nextPlayerId: 1 };
  pack.nations.forEach((nation, index) => world.nations.push({ id: index, code: nation.code, name: nation.name, coef: [Math.round((nation.leagues[0]?.repTop ?? 0) / 10)] }));
  const roster = worldRoster(pack, startDay);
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
  applyStartLoans(pack, world, roster.loans);
  return world;
}
