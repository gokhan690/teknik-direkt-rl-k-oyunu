/**
 * Dünya üretimi: veri paketinden ve tohumdan ülkeler, kulüpler, kadrolar ve ligler.
 * Her kulübün kadrosu kendi RNG akışından üretilir; bir kulübü değiştirmek diğerlerini kaydırmaz.
 */

import { BALANCE } from '../balance';
import { leagueRules } from '../comp/rules';
import { clamp } from '../core/detMath';
import { fromYmd, type Day } from '../core/gameDate';
import { deriveRng, type Rng } from '../core/rng';
import { isVerifiedSource, PACK_POSITIONS, type DataPack, type PackLeague, type PackLine, type PackNation, type PackSquadPlayer } from '../datapack/schema';
import { annualIncome, payFactor } from '../finance/income';
import { emptyLedger } from '../finance/ledger';
import { A, P } from '../model/attrs';
import type { Club, Competition, Nation, Player, SquadRole } from '../model/state';
import { createPlayer, type PlayerSpec } from '../player/generate';
import { groupOf } from '../player/groups';
import { marketValue, roundMoney, splitDemand, wageDemand } from '../player/value';
import { pickFormation } from '../tactics/formations';
import { pickLineup } from '../tactics/select';
import { createTactic } from '../tactics/tactic';
import { pickName } from './names';
import { playerDataOf, toGameMoney, weeklyWage } from './packData';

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

/** Paketteki güçlü/zayıf yön sözcüklerinin karşılık geldiği özellikler. */
const TRAIT_ATTRS: Readonly<Record<string, readonly number[]>> = {
  pace: [A.pace, A.acceleration], finishing: [A.finishing, A.composure], longshots: [A.longShots], passing: [A.passing],
  crossing: [A.crossing], dribbling: [A.dribbling, A.agility], technique: [A.firstTouch], tackling: [A.tackling, A.marking],
  heading: [A.heading, A.jumping], setpieces: [A.setPieces], vision: [A.vision, A.decisions], workrate: [A.workRate, A.stamina],
  strength: [A.strength], positioning: [A.positioning], aggression: [A.aggression], reflexes: [A.reflexes],
  handling: [A.handling], oneonones: [A.oneOnOnes], aerial: [A.aerial], distribution: [A.distribution],
};

function traitAttrs(words: readonly string[] | undefined): number[] {
  const out: number[] = [];
  for (const word of words ?? []) for (const attr of TRAIT_ATTRS[word] ?? []) if (!out.includes(attr)) out.push(attr);
  return out;
}

const LINE_DEFAULT: Readonly<Record<PackLine, number>> = { G: P.GK, D: P.DC, M: P.MC, F: P.ST };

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
 */
/**
 * Paketteki güç puanını (yaklaşık 45–95) iç yetenek ölçeğine çevirir. `knee` üstünde eğim düşer:
 * lig ekonomisinin taşıyamayacağı yıldız uçurumu oluşmaz.
 */
function ovrToCa(ovr: number, knee: number): number {
  const W = BALANCE.world;
  const over = Math.max(0, ovr - knee);
  return Math.round(W.ovrBase + (ovr - over) * W.ovrSlope + over * W.ovrTopSlope);
}

/** Ligin yıldız eşiği: kulüplerin en iyi 11 adının ortalama gücü + `ovrKneeGap`. Adlı kadro yoksa eşik yoktur. */
function leagueKnee(league: PackLeague): number {
  let sum = 0;
  let count = 0;
  for (const team of league.teams ?? []) {
    const rated: number[] = [];
    for (const p of team.players) if (p.ovr !== undefined) rated.push(p.ovr);
    if (rated.length < 11) continue;
    rated.sort((a, b) => b - a);
    let top = 0;
    for (let k = 0; k < 11; k++) top += rated[k]!;
    sum += top / 11;
    count++;
  }
  return count > 0 ? sum / count + BALANCE.world.ovrKneeGap : 1000;
}

export function planSquad(named: readonly PackSquadPlayer[], size: number): Slot[] {
  const slots: Slot[] = [];
  for (let i = 0; i < size; i++) slots.push({ pos: SQUAD_TEMPLATE[i % SQUAD_TEMPLATE.length]!, named: null });
  const order = named.map((entry, index) => ({ entry, index })).sort((a, b) => (b.entry.ovr ?? 50) - (a.entry.ovr ?? 50) || a.index - b.index);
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
  for (const { entry } of order) {
    // Mevkisi verilmemiş ad: şablonda o hattan boşta kalan ilk mevkiyi alır.
    const pos = entry.p === undefined ? (spare.find((x) => lineOf(x) === entry.pos) ?? LINE_DEFAULT[entry.pos]) : PACK_POSITIONS.indexOf(entry.p);
    if (entry.pos === 'G') {
      const slot = keeperSlots[k++];
      if (slot) slot.named = entry;
      continue;
    }
    const slot = outfieldSlots[o++];
    if (!slot) continue;
    slot.named = entry;
    slot.pos = pos;
    if (!take((x) => x === pos) && !take((x) => lineOf(x) === lineOf(pos))) take(() => true);
  }
  let s = 0;
  for (const slot of outfieldSlots) if (!slot.named) slot.pos = spare[s++]!;
  return slots;
}

function generateSquad(
  rng: Rng, club: Club, nation: PackNation, nationId: number, today: Day, year: number, nextId: () => number,
  pack: DataPack, foreignRng: Rng, named: readonly PackSquadPlayer[], knee: number,
): Player[] {
  const W = BALANCE.world;
  // Yabancılar: itibarlı kulüplerde daha çok; ülkenin yabancı sınırının altında kalınır. Kendi RNG akışı vardır.
  const chance = pack.nations.length > 1 ? clamp((club.rep - W.foreignRepFrom) * W.foreignPerRep, 0, W.foreignMax) : 0;
  const cap = nation.foreignLimit > 0 ? nation.foreignLimit - 2 : W.squadSize;
  // Yabancı uyruk ligi olan ülkelerden üretilir; ligsiz ülkeler yalnızca paketteki adlı oyuncularla gelir.
  let playable = 0;
  for (const n of pack.nations) if (n.leagues.length > 0) playable++;
  let foreigners = 0;
  const pay = payFactor(annualIncome(club.rep, nation.wealth));
  const slots = planSquad(named, W.squadSize);
  // Kadro düzeyi: paket gücü verilmiş en az 11 ad varsa onların en iyi 11'inden, yoksa kulüp itibarından.
  const rated: number[] = [];
  for (const entry of named) if (entry.ovr !== undefined) rated.push(ovrToCa(entry.ovr, knee));
  rated.sort((a, b) => b - a);
  let base = W.caBase + club.rep * W.caPerRep;
  if (rated.length >= 11) {
    let sum = 0;
    for (let i = 0; i < 11; i++) sum += rated[i]!;
    base = sum / 11 - W.tierOffset[0]!;
  }
  const players: Player[] = [];
  const disclosed = new Set<number>();
  for (let i = 0; i < W.squadSize; i++) {
    const tier = i < 11 ? 0 : i < 20 ? 1 : 2;
    const slot = slots[i]!;
    const pos = slot.pos;
    const entry = slot.named;
    let age: number;
    if (tier === 2) age = rng.int(17, 21);
    else if (tier === 1) age = clamp(Math.round(rng.normal(25, 4.5)), 18, 35);
    else age = clamp(Math.round(rng.normal(27, 3.2)), 20, 34);
    if (pos === P.GK && tier < 2) age = Math.min(36, age + rng.int(0, 3));
    const peak = base + W.tierOffset[tier]! + rng.normal(0, W.tierSpread[tier]!);
    // Gençler henüz zirvelerinde değildir; yaşlılar zirveyi geçmiştir.
    let ca = age <= 23 ? peak - (24 - age) * rng.range(0.6, 2.2) * (tier === 2 ? 0.4 : 1) : age >= 32 ? peak - (age - 31) * 1.5 : peak;
    let growth = age <= 23 ? (24 - age) * rng.range(1.5, 6) + rng.range(0, 8) : age <= 26 ? rng.range(0, 5) : 0;
    let origin = nationId;
    const foreignRoll = foreignRng.float();
    const foreignPick = playable > 1 ? (nationId + foreignRng.int(1, playable - 1)) % playable : nationId;
    let name: { first: string; last: string };
    if (entry) {
      // Adlı oyuncu: yuvası kadro içi sırasını (gücünü) belirler; yaşı ve potansiyeli paketten gelir.
      if (entry.born !== undefined) {
        age = clamp(year - entry.born, 15, 42);
        // Sıra paketten gelir; yaşlılar yine zirvenin altındadır, çok gençler de henüz zirvede değildir.
        ca = age >= 32 ? peak - (age - 31) * 1.5 : age <= 20 ? peak - (21 - age) * 1.5 : peak;
        growth = age <= 26 ? rng.range(0, 3) : 0;
      }
      // Paket gücü verilmişse yetenek doğrudan ondan gelir (kulüpler arası gerçek fark korunur).
      if (entry.ovr !== undefined) ca = ovrToCa(entry.ovr, knee);
      if (entry.ovr !== undefined && entry.pot !== undefined) growth = Math.max(0, ovrToCa(entry.pot, knee) - ovrToCa(entry.ovr, knee));
      const natIndex = entry.nat === undefined ? nationId : pack.nations.findIndex((n) => n.code === entry.nat);
      // Adlı oyuncunun uyruğu hiçbir koşulda değiştirilmez; yabancı sınırı yalnızca üretilenlere uygulanır.
      if (natIndex >= 0) origin = natIndex;
      if (origin !== nationId) foreigners++;
      name = { first: entry.first, last: entry.last };
    } else {
      if (foreignRoll < chance && foreigners + namedForeign(slots, i, pack, nationId) < cap && foreignPick !== nationId) {
        origin = foreignPick;
        foreigners++;
      }
      name = pickName(rng, pack.nations[origin]!);
    }
    const spec: PlayerSpec = { id: nextId(), ...name, nation: origin, pos, age, ca, pa: ca + growth, today };
    if (entry) {
      if (entry.foot !== undefined) spec.foot = entry.foot === 'L' ? 1 : entry.foot === 'B' ? 2 : 0;
      if (entry.h !== undefined) spec.height = entry.h;
      if (entry.alt !== undefined) spec.alt = entry.alt.map((code) => PACK_POSITIONS.indexOf(code)).filter((x) => x >= 0);
      spec.plus = traitAttrs(entry.plus);
      spec.minus = traitAttrs(entry.minus);
    }
    const player = createPlayer(rng, spec);
    const role: SquadRole = tier === 2 ? 4 : tier === 1 ? (i < 15 ? 2 : 3) : i < 3 ? 0 : 1;
    const years = age >= 32 ? rng.int(1, 2) : age <= 21 ? rng.int(2, 4) : rng.int(1, 4);
    player.clubId = club.id;
    const split = splitDemand(wageDemand(player, today) * pay * rng.range(0.9, 1.15), role, groupOf(player));
    player.contract = {
      wage: split.wage, start: today, end: fromYmd(year + years, 6, 30), role, clause: null, signing: 0,
      appFee: split.appFee, goalBonus: split.goalBonus,
    };
    if (entry) {
      player.data = playerDataOf(pack, entry);
      // Açıklanan sözleşme (doğrulanmış kaynak): bitiş yılı her zaman, tutarlar brüt ve kuru biliniyorsa uygulanır.
      const d = entry.deal;
      if (d && isVerifiedSource(pack, d.src)) {
        const c = player.contract;
        if (d.until !== undefined && fromYmd(d.until, 6, 30) > today) c.end = fromYmd(d.until, 6, 30);
        const weekly = weeklyWage(pack, d);
        if (weekly !== null) {
          c.wage = weekly;
          disclosed.add(player.id);
        }
        const signing = toGameMoney(pack, d, d.signing);
        if (signing !== null) c.signing = roundMoney(signing);
      }
    }
    player.value = marketValue(player, today);
    players.push(player);
  }
  // Başlangıç maaş yükü kulübün taşıyabileceği payı aşıyorsa sözleşmeler orantılı küçültülür: yıldızlarla dolu
  // gerçek kadro, oyunun ilk gününde kulübü zarara sokmaz. Açıklanmış (doğrulanmış) ücrete dokunulmaz.
  let bill = 0;
  let fixed = 0;
  for (const player of players) {
    if (disclosed.has(player.id)) fixed += player.contract!.wage;
    else bill += player.contract!.wage;
  }
  const room = Math.max(0, (annualIncome(club.rep, nation.wealth) * W.startWageShare) / 52 - fixed);
  if (bill > room) {
    for (const player of players) {
      if (disclosed.has(player.id)) continue;
      const c = player.contract!;
      c.wage = Math.max(BALANCE.player.minWage, roundMoney((c.wage * room) / bill));
      c.appFee = roundMoney((c.appFee * room) / bill);
      c.goalBonus = roundMoney((c.goalBonus * room) / bill);
    }
  }
  return players;
}

/** Sıradaki yuvalarda bekleyen yabancı adlı oyuncular: üretilen yabancılar onların kontenjanını yemez. */
function namedForeign(slots: readonly Slot[], from: number, pack: DataPack, home: number): number {
  let count = 0;
  for (let i = from + 1; i < slots.length; i++) {
    const entry = slots[i]!.named;
    if (entry && entry.nat !== undefined && entry.nat !== pack.nations[home]!.code) count++;
  }
  return count;
}

function generateNation(pack: DataPack, seed: string, nationIndex: number, startDay: Day, year: number, world: World): void {
  const nation = pack.nations[nationIndex]!;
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
  const kneeByClub = new Map<number, number>();

  nation.leagues.forEach((league, tier) => {
    const compId = world.comps.length;
    const clubIds: number[] = [];
    const knee = leagueKnee(league);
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
      const jitter = rng.int(-60, 60);
      const rep = clamp((league.teams?.[k]?.rep ?? leagueRep(league, k)) + jitter, 1, 10000);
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
        },
        training: clamp(Math.round(rep / 1000) + rng.int(-1, 1), 1, 10),
        youth: clamp(Math.round(rep / 1000) + rng.int(-1, 1), 1, 10),
        comp: compId,
        squad: [],
        loanedOut: [],
        projects: [],
        regime: { intensity: 1, focus: 0 },
        euro: [],
        u19: [],
        tactic: createTactic(pickFormation(rng)),
        manager: null,
        board: { target: 0, confidence: 60, warned: false },
        staff: [],
        watch: [],
        history: [],
      };
      world.clubs.push(club);
      clubIds.push(id);
      if (team) namedByClub.set(id, team.players);
      kneeByClub.set(id, knee);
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
  for (const club of world.clubs) {
    if (club.nation !== nationIndex) continue;
    const squadRng = deriveRng(seed, 'world', nation.code, 'squad', club.id);
    const foreignRng = deriveRng(seed, 'world', nation.code, 'foreign', club.id);
    const squad = generateSquad(squadRng, club, nation, nationIndex, startDay, year, () => world.nextPlayerId++, pack, foreignRng, namedByClub.get(club.id) ?? [], kneeByClub.get(club.id) ?? 1000);
    let wages = 0;
    for (const p of squad) {
      world.players.push(p);
      club.squad.push(p.id);
      wages += p.contract!.wage;
    }
    club.fin.wageBudget = roundMoney(wages * F.wageBudgetSlack);
    pickLineup(club.tactic, squad, () => true, 9);
  }

  // Serbest oyuncular.
  const freeRng = deriveRng(seed, 'world', nation.code, 'free');
  const bottom = nation.leagues[nation.leagues.length - 1]!;
  const top = nation.leagues[0]!;
  for (let i = 0; i < W.freeAgents; i++) {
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
}

/** Paketten ve tohumdan dünyayı üretir. Aynı girdiler her zaman aynı dünyayı verir. */
/**
 * `loaded`: kulüpleri ve ligleri üretilecek ülkeler (paket indeksleri); verilmezse ligi olan bütün ülkeler.
 * Bir ülkenin kulüpleri kendi RNG akışından üretilir: başka ülkelerin yüklenmesi onları değiştirmez.
 */
export function generateWorld(pack: DataPack, seed: string, startDay: Day, year: number, loaded?: readonly number[]): World {
  const world: World = { nations: [], clubs: [], players: [], comps: [], nextPlayerId: 1 };
  pack.nations.forEach((nation, index) => world.nations.push({ id: index, code: nation.code, name: nation.name, coef: [Math.round((nation.leagues[0]?.repTop ?? 0) / 10)] }));
  pack.nations.forEach((nation, index) => {
    if (nation.leagues.length > 0 && (!loaded || loaded.includes(index))) generateNation(pack, seed, index, startDay, year, world);
  });
  return world;
}
