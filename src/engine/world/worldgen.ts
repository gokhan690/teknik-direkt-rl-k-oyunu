/**
 * Dünya üretimi: veri paketinden ve tohumdan ülkeler, kulüpler, kadrolar ve ligler.
 * Her kulübün kadrosu kendi RNG akışından üretilir; bir kulübü değiştirmek diğerlerini kaydırmaz.
 */

import { BALANCE } from '../balance';
import { clamp } from '../core/detMath';
import { fromYmd, type Day } from '../core/gameDate';
import { deriveRng, type Rng } from '../core/rng';
import type { DataPack, PackLeague, PackLine, PackNation, PackSquadPlayer } from '../datapack/schema';
import { annualIncome } from '../finance/income';
import { emptyLedger } from '../finance/ledger';
import { P } from '../model/attrs';
import type { Club, Competition, Nation, Player, SquadRole } from '../model/state';
import { createPlayer } from '../player/generate';
import { groupOf } from '../player/groups';
import { marketValue, roundMoney, splitDemand, wageDemand } from '../player/value';
import { FORMATION_COUNT } from '../tactics/formations';
import { pickLineup } from '../tactics/select';
import { createTactic } from '../tactics/tactic';
import { pickName } from './names';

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

function primaryPos(player: Player): number {
  let best = 0;
  for (let i = 1; i < player.pos.length; i++) if (player.pos[i]! > player.pos[best]!) best = i;
  return best;
}

function lineOf(pos: number): PackLine {
  if (pos === P.GK) return 'G';
  if (pos <= P.WBR) return 'D';
  if (pos <= P.MR) return 'M';
  return 'F';
}

/**
 * Paketteki hazır oyuncu adlarını üretilmiş kadroya yerleştirir: sıradaki ad, aynı hattaki en yetenekli
 * boş oyuncuya verilir. Yetenekler, yaşlar ve sözleşmeler üretildiği gibi kalır; yalnızca ad ve
 * (yabancı sınırı elverdikçe) uyruk değişir.
 */
export function applyNamedPlayers(
  players: Player[], named: readonly PackSquadPlayer[], pack: DataPack, home: number, foreignCap: number,
): void {
  const taken = new Set<number>();
  let foreigners = players.filter((p) => p.nation !== home).length;
  for (const entry of named) {
    const natIndex = entry.nat === undefined ? home : pack.nations.findIndex((n) => n.code === entry.nat);
    // Uyruğu pakette olmayan oyuncu: zaten yabancı üretilmiş birini yeğler.
    const wantForeign = natIndex !== home;
    let best: Player | null = null;
    let bestScore = -1;
    for (const p of players) {
      if (taken.has(p.id)) continue;
      const pos = primaryPos(p);
      const sameLine = lineOf(pos) === entry.pos;
      // Kaleci adı yalnızca kaleciye, saha oyuncusu adı yalnızca saha oyuncusuna verilir.
      if ((pos === P.GK) !== (entry.pos === 'G')) continue;
      const fits = (p.nation !== home) === wantForeign;
      const score = (sameLine ? 2000 : 0) + p.ca * 2 + (fits ? 3 : 0);
      if (score > bestScore) {
        bestScore = score;
        best = p;
      }
    }
    if (!best) continue;
    taken.add(best.id);
    best.first = entry.first;
    best.last = entry.last;
    const wasForeign = best.nation !== home;
    if (natIndex === home) {
      best.nation = home;
      if (wasForeign) foreigners--;
    } else if (natIndex >= 0 && (wasForeign || foreigners < foreignCap)) {
      best.nation = natIndex;
      if (!wasForeign) foreigners++;
    }
  }
}

function generateSquad(
  rng: Rng, club: Club, nation: PackNation, nationId: number, today: Day, year: number, nextId: () => number,
  pack: DataPack, foreignRng: Rng, named: readonly PackSquadPlayer[],
): Player[] {
  const W = BALANCE.world;
  // Yabancılar: itibarlı kulüplerde daha çok; ülkenin yabancı sınırının altında kalınır. Kendi RNG akışı vardır.
  const chance = pack.nations.length > 1 ? clamp((club.rep - W.foreignRepFrom) * W.foreignPerRep, 0, W.foreignMax) : 0;
  const cap = nation.foreignLimit > 0 ? nation.foreignLimit - 2 : W.squadSize;
  let foreigners = 0;
  const base = W.caBase + club.rep * W.caPerRep;
  const players: Player[] = [];
  for (let i = 0; i < W.squadSize; i++) {
    const tier = i < 11 ? 0 : i < 20 ? 1 : 2;
    const pos = SQUAD_TEMPLATE[i % SQUAD_TEMPLATE.length]!;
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
    if (foreignRng.float() < chance && foreigners < cap) {
      origin = (nationId + foreignRng.int(1, pack.nations.length - 1)) % pack.nations.length;
      foreigners++;
    }
    const name = pickName(rng, pack.nations[origin]!);
    const player = createPlayer(rng, { id: nextId(), ...name, nation: origin, pos, age, ca, pa: ca + growth, today });
    const role: SquadRole = tier === 2 ? 4 : tier === 1 ? (i < 15 ? 2 : 3) : i < 3 ? 0 : 1;
    const years = age >= 32 ? rng.int(1, 2) : age <= 21 ? rng.int(2, 4) : rng.int(1, 4);
    player.clubId = club.id;
    const split = splitDemand(wageDemand(player, today) * rng.range(0.9, 1.15), role, groupOf(player));
    player.contract = {
      wage: split.wage, start: today, end: fromYmd(year + years, 6, 30), role, clause: null, signing: 0,
      appFee: split.appFee, goalBonus: split.goalBonus,
    };
    player.value = marketValue(player, today);
    players.push(player);
  }
  if (named.length > 0) applyNamedPlayers(players, named, pack, nationId, cap);
  return players;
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

      const rep = clamp(leagueRep(league, k) + rng.int(-60, 60), 1, 10000);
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
        stadium: Math.round((W.stadiumBase + (rep / 10000) * (rep / 10000) * W.stadiumScale) / 100) * 100,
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
        u19: [],
        tactic: createTactic(rng.int(0, FORMATION_COUNT - 1)),
        manager: null,
        board: { target: 0, confidence: 60, warned: false },
        staff: [],
        history: [],
      };
      world.clubs.push(club);
      clubIds.push(id);
      if (team) namedByClub.set(id, team.players);
    }
    world.comps.push({
      id: compId,
      nation: nationIndex,
      kind: 'league',
      tier: tier + 1,
      name: league.name,
      short: league.short,
      clubs: clubIds,
      rules: { pointsWin: 3, pointsDraw: 1, promoted: league.promoted, relegated: league.relegated, subs: 5, bench: 9 },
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
    const squad = generateSquad(squadRng, club, nation, nationIndex, startDay, year, () => world.nextPlayerId++, pack, foreignRng, namedByClub.get(club.id) ?? []);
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
