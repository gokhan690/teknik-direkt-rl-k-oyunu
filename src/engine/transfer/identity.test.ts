import { describe, expect, it } from 'vitest';
import { ageOn } from '../core/gameDate';
import { P } from '../model/attrs';
import type { Club, GameState, Player } from '../model/state';
import { advance } from '../sim/advance';
import { acknowledgeSeasonEnd, finishUserMatch } from '../sim/userMatch';
import { takeJob } from '../career/jobs';
import { newGame, newWorldGame } from '../testkit';
import { expectedIncome } from '../finance/finance';
import { applyCeilings } from './economy';
import {
  identFor, identityScore, isAcademyClub, lightIntake, LIGHT_STRIDE, noteLightArrival, noteLightSigning, promoteCount, rankShares, saleReinvestShare,
  sellerPolicy, TRANSFER_ID, youthPositions,
} from './identity';
import { POLICY } from './policy';

/** Ölçülen sayıları test çıktısına yazar (motor tiplerinde `console` yok). */
declare const console: { log: (...args: unknown[]) => void };

describe('C8 — kulüp kimliği', () => {
  it('kimlik kulüpten, ligdeki sırasından ve tohumdan türetilir; kararlıdır ve kulüpler arasında çeşitlidir', () => {
    const g = newGame('c8-kimlik');
    const shares = rankShares(g.clubs);
    const kinds = new Set<number>();
    const profiles = new Set<number>();
    for (const c of g.clubs) {
      expect(c.ident).toEqual(identFor(g.meta.seed, c.id, shares.get(c.id)!, c.youth));
      kinds.add(c.ident.transfer);
      profiles.add(c.ident.profile);
      expect(c.ident.youth).toBeGreaterThanOrEqual(1);
      expect(c.ident.youth).toBeLessThanOrEqual(5);
    }
    expect(kinds.size).toBe(4);
    expect(profiles.size).toBeGreaterThanOrEqual(3);
    expect(newGame('c8-kimlik').clubs.map((c) => c.ident)).toEqual(g.clubs.map((c) => c.ident));
    // İtibar sırasının üst üçte biri yıldız almaya, alt üçte biri düşük bütçeye yatkındır.
    const top = g.clubs.filter((c) => shares.get(c.id)! < 1 / 3);
    const bottom = g.clubs.filter((c) => shares.get(c.id)! >= 2 / 3);
    const share = (list: Club[], kind: number) => list.filter((c) => c.ident.transfer === kind).length / Math.max(1, list.length);
    expect(share(top, TRANSFER_ID.star)).toBeGreaterThan(share(bottom, TRANSFER_ID.star));
    expect(share(bottom, TRANSFER_ID.frugal)).toBeGreaterThan(share(top, TRANSFER_ID.frugal));
  });

  it('aynı aday kimliğe göre farklı tartılır; küme tehlikesinde kimliğin etkisi azalır', () => {
    const g = newGame('c8-aday');
    const club = g.clubs.find((c) => c.id !== g.user.clubId)!;
    const young = { ...g.players[0]!, ca: 100, nation: club.nation } as Player;
    const veteran = { ...g.players[1]!, ca: 140, nation: club.nation + 1 } as Player;
    const score = (transfer: number, p: Player, age: number, policy: number = POLICY.steady) => {
      club.ident = { transfer, youth: 3, profile: 0 };
      return identityScore(club, policy as 0, p, age, p === young ? 150 : 140, p === young ? 2_000_000 : 20_000_000, 30_000_000, 40_000, 200_000);
    };
    // Genç ve potansiyelli aday: geliştirip satan kulüp en çok, yıldız alan kulüp bugünkü yeteneğine göre tartar.
    expect(score(TRANSFER_ID.develop, young, 19)).toBeGreaterThan(score(TRANSFER_ID.frugal, young, 19));
    expect(score(TRANSFER_ID.develop, young, 19)).toBeGreaterThan(0);
    // 31 yaşındaki hazır oyuncu: yıldız alan kulüp prim verir, geliştirip satan kulüp cezalandırır.
    expect(score(TRANSFER_ID.star, veteran, 31)).toBeGreaterThan(0);
    expect(score(TRANSFER_ID.develop, veteran, 31)).toBeLessThan(0);
    // Yerli çekirdek kendi ülkesinden adaya prim verir; düşük bütçeli kulüp pahalı adayı cezalandırır.
    expect(score(TRANSFER_ID.domestic, young, 24)).toBeGreaterThan(score(TRANSFER_ID.domestic, veteran, 24));
    expect(score(TRANSFER_ID.frugal, veteran, 28)).toBeLessThan(score(TRANSFER_ID.frugal, young, 28));
    // Küme tehlikesi: geçici öncelik kalıcı yaklaşımı bastırır.
    expect(Math.abs(score(TRANSFER_ID.develop, veteran, 31, POLICY.survive))).toBeLessThan(Math.abs(score(TRANSFER_ID.develop, veteran, 31)));
  });

  it('altyapı kimliği: güven A takıma çıkan genç sayısını, profil gelen gençlerin mevkilerini belirler', () => {
    const g = newGame('c8-altyapi');
    const club = g.clubs[1]!;
    club.ident = { transfer: 0, youth: 5, profile: 1 };
    expect(promoteCount(club, 2)).toBe(4);
    const defence = youthPositions(club);
    club.ident = { transfer: 0, youth: 1, profile: 3 };
    expect(promoteCount(club, 1)).toBe(0);
    const attack = youthPositions(club);
    const count = (list: readonly number[], pos: readonly number[]) => list.filter((p) => pos.includes(p)).length;
    expect(count(defence, [P.DC, P.DM, P.DL, P.DR])).toBeGreaterThan(count(attack, [P.DC, P.DM, P.DL, P.DR]));
    expect(count(attack, [P.ST, P.AML, P.AMR, P.AMC])).toBeGreaterThan(count(defence, [P.ST, P.AML, P.AMR, P.AMC]));
    expect(defence.length).toBe(attack.length);
  });

  it('hafif kulüp takviyesi sezon satırına yazılır: sayı, CA, yaş, maaş, değer ve kulüp düzeyine göre fark', () => {
    const g = newGame('c8-hafif');
    const p = { ...g.players[0]!, ca: 120, value: 1_000_000, contract: { ...g.players[0]!.contract!, wage: 5000 } } as Player;
    noteLightSigning(g, p, 27, 110);
    noteLightSigning(g, { ...p, ca: 100 } as Player, 25, 110);
    expect(g.transfers.light.length).toBe(LIGHT_STRIDE);
    const line = lightIntake(g)[0]!;
    expect(line).toMatchObject({ season: g.season, outside: 2, inWorld: 0, ca: 110, age: 26, wage: 5000, value: 1_000_000, gap: 0 });
    // V4.1: dış takviye bedellidir; bedel ve dünya içinden bonservisle gelenler ayrı sayılır.
    expect(line).toMatchObject({ outsideFee: 0, inWorldFeeN: 0, inWorldFee: 0 });
    noteLightSigning(g, p, 26, 110, 750_000);
    noteLightArrival(g, 2_000_000);
    noteLightArrival(g);
    expect(lightIntake(g)[0]).toMatchObject({ outside: 3, inWorld: 2, outsideFee: 750_000, inWorldFeeN: 1, inWorldFee: 2_000_000 });
  });

  it("satıcı politikası: geliştir-sat olgun oyuncuyu ucuz, yıldız kulübü ilk 11'ini pahalı satar; altyapı kulübü genç yetiştirmesini vermez", () => {
    const g = newGame('c8-satici');
    const seller = g.clubs.find((c) => c.id !== g.user.clubId)!;
    const p = g.players.find((x) => x.clubId === seller.id)!;
    const at = (age: number) => {
      p.birth = g.today - age * 365 - 100;
      return p;
    };
    seller.ident = { transfer: TRANSFER_ID.develop, youth: 2, profile: 0 };
    expect(sellerPolicy(g, seller, at(26), 0)).toMatchObject({ key: 'policySell', refuse: false });
    expect(sellerPolicy(g, seller, at(26), 0).factor).toBeLessThan(1);
    expect(sellerPolicy(g, seller, at(31), 0).key).toBeNull();
    seller.ident = { transfer: TRANSFER_ID.star, youth: 2, profile: 0 };
    expect(sellerPolicy(g, seller, at(26), 3)).toMatchObject({ key: 'policyKeep', refuse: false });
    expect(sellerPolicy(g, seller, at(26), 3).factor).toBeGreaterThan(1);
    expect(sellerPolicy(g, seller, at(26), 15).key).toBeNull();
    // Altyapı kulübü: kendi yetiştirdiği 20 yaşındaki ilk altı oyuncusunu satmaz, 22 yaşındakini pahalı satar.
    seller.ident = { transfer: TRANSFER_ID.develop, youth: 5, profile: 0 };
    p.deals = [{ day: g.today - 400, from: null, to: seller.id, fee: 0, kind: 'youth', value: 0, later: 0, months: 0, bonus: 0, sellOn: 0 }];
    expect(isAcademyClub(seller)).toBe(true);
    expect(sellerPolicy(g, seller, at(20), 2)).toMatchObject({ key: 'homegrown', refuse: true });
    expect(sellerPolicy(g, seller, at(22), 2)).toMatchObject({ key: 'homegrown', refuse: false });
    expect(sellerPolicy(g, seller, at(22), 2).factor).toBeGreaterThan(1);
    // Kullanıcının kulübünde karar kullanıcınındır.
    expect(sellerPolicy(g, g.clubs[g.user.clubId]!, at(20), 2).key).toBeNull();
    // Satışın bütçeye dönen payı kimliğe göredir: yıldız kulübü düşük bütçeli kulüpten çok yeniden yatırır.
    seller.ident = { transfer: TRANSFER_ID.star, youth: 2, profile: 0 };
    const star = saleReinvestShare(g, seller);
    seller.ident = { transfer: TRANSFER_ID.frugal, youth: 2, profile: 0 };
    expect(star).toBeGreaterThan(saleReinvestShare(g, seller));
  });
});

/**
 * Kulüp grubunun profili: aldığı oyuncuların yaşı, ödediği bonservis, altyapıdan çıkanların süresi; ekonomi ölçüleri
 * (V4.1): sezon başı beklenen gelir toplamı, bonservis harcaması ve satışı, bonservisli alım sayısı ve 23 yaş altı payı,
 * tek alımın alıcının gelirine en büyük oranı ve oranların toplamı (ortalama için).
 */
interface Profile {
  ages: number[];
  fees: number[];
  mins: number;
  academyMins: number;
  income: number;
  spend: number;
  sales: number;
  buys: number;
  buysU23: number;
  maxRatio: number;
  ratioSum: number;
  /** V4.1 / T2: 21 yaş ve altı oyuncuların sezon dakikası. */
  u21Mins: number;
}

/** Sezonları gün gün oynar; her gün yeni transfer kayıtlarını, sezon sonunda süreleri toplar. */
function simulate(g: GameState, seasons: number, groups: Map<number, number>): Profile[] {
  const out: Profile[] = [0, 1].map(() => ({ ages: [], fees: [], mins: 0, academyMins: 0, income: 0, spend: 0, sales: 0, buys: 0, buysU23: 0, maxRatio: 0, ratioSum: 0, u21Mins: 0 }));
  const academy = new Set<number>();
  const income = new Map<number, number>();
  const noteIncome = () => {
    for (const c of g.clubs) {
      const group = groups.get(c.id);
      if (group === undefined) continue;
      income.set(c.id, expectedIncome(g, c));
      out[group]!.income += income.get(c.id)!;
    }
  };
  noteIncome();
  let seen = 0;
  let historySeason = g.season;
  const harvest = () => {
    const history = g.transfers.history;
    // Geçmiş yalnızca yeni sezon başlarken (startSeason) boşalır; sezon sonu durağında değil. Sezon sonu ile yeni
    // sezon arasındaki günlerde baştan okumak o sezonun bütün alımlarını ikinci kez sayıyordu.
    if (g.season !== historySeason) {
      historySeason = g.season;
      seen = 0;
      noteIncome();
    }
    for (; seen < history.length; seen++) {
      const t = history[seen]!;
      const seller = t.from === null ? undefined : groups.get(t.from);
      if (seller !== undefined && t.kind === 'transfer') out[seller]!.sales += t.fee;
      if (t.to === null) continue;
      const group = groups.get(t.to);
      if (group === undefined) continue;
      if (t.kind === 'transfer' && t.fee > 0) {
        const p = g.players.find((x) => x.id === t.player);
        out[group]!.spend += t.fee;
        out[group]!.buys++;
        if (p && ageOn(p.birth, t.day) < 23) out[group]!.buysU23++;
        const ratio = t.fee / Math.max(1, income.get(t.to) ?? 1);
        out[group]!.maxRatio = Math.max(out[group]!.maxRatio, ratio);
        out[group]!.ratioSum += ratio;
      }
      if (t.kind === 'youth') academy.add(t.player);
      if (t.kind !== 'transfer' && t.kind !== 'free') continue;
      const p = g.players.find((x) => x.id === t.player);
      if (!p) continue;
      out[group]!.ages.push(ageOn(p.birth, t.day));
      out[group]!.fees.push(t.fee);
    }
  };
  const start = g.season;
  while (g.season < start + seasons) {
    const result = advance(g, { maxDays: 7 });
    harvest();
    if (result.stop === 'match') finishUserMatch(g);
    else if (result.stop === 'fired') takeJob(g, g.user.offers[0]!);
    else if (result.stop === 'seasonEnd') {
      for (const p of g.players) {
        const group = p.clubId === null ? undefined : groups.get(p.clubId);
        if (group === undefined) continue;
        out[group]!.mins += p.stats.mins;
        if (academy.has(p.id)) out[group]!.academyMins += p.stats.mins;
        if (ageOn(p.birth, g.today) <= 21) out[group]!.u21Mins += p.stats.mins;
      }
      acknowledgeSeasonEnd(g);
    }
  }
  return out;
}

describe('C8 — kimlikler farklı karar verir (birkaç sezon)', () => {
  // Kontrollü deney, üç tohumda (`c8-sezonlar`, `c8-b`, `c8-c`) ikişer sezon, toplanmış: kullanıcının dışındaki kulüpler
  // id sırasına göre iki gruba ayrılır (aynı lig, karışık itibar): geliştir-sat + altyapıya güven ile yıldız + altyapıya
  // az güven. Ekonomi ölçüleri (V4.1) tohumların toplamından okunur; tek tohum seçilmez.
  const SEEDS = ['c8-sezonlar', 'c8-b', 'c8-c'];
  const perSeed = new Map<string, Profile[]>();
  const pooled = (): [Profile, Profile] => {
    const sum: Profile[] = [0, 1].map(() => ({ ages: [], fees: [], mins: 0, academyMins: 0, income: 0, spend: 0, sales: 0, buys: 0, buysU23: 0, maxRatio: 0, ratioSum: 0, u21Mins: 0 }));
    for (const seed of SEEDS) {
      const g = newGame(seed);
      const groups = new Map<number, number>();
      const clubs = g.clubs.filter((c) => c.id !== g.user.clubId).sort((a, b) => a.id - b.id);
      clubs.forEach((c, i) => {
        const group = i % 2;
        groups.set(c.id, group);
        c.ident = group === 0 ? { transfer: TRANSFER_ID.develop, youth: 5, profile: c.ident.profile } : { transfer: TRANSFER_ID.star, youth: 1, profile: c.ident.profile };
      });
      // Bütçe tavanı yeni kimliklerle yeniden kurulur (oyun başında kurulan tavan eski kimliklerle hesaplanmıştı).
      applyCeilings(g);
      const run = simulate(g, 2, groups);
      perSeed.set(seed, run);
      console.log(`${seed}: altyapı süresi %${((100 * run[0]!.academyMins) / Math.max(1, run[0]!.mins)).toFixed(2)} / %${((100 * run[1]!.academyMins) / Math.max(1, run[1]!.mins)).toFixed(2)}`);
      for (const k of [0, 1]) {
        const a = sum[k]!;
        const b = run[k]!;
        a.ages.push(...b.ages);
        a.fees.push(...b.fees);
        for (const f of ['mins', 'academyMins', 'u21Mins', 'income', 'spend', 'sales', 'buys', 'buysU23', 'ratioSum'] as const) a[f] += b[f];
        a.maxRatio = Math.max(a.maxRatio, b.maxRatio);
      }
    }
    return [sum[0]!, sum[1]!];
  };

  // Üç tohumun koşusu bir kez yapılır; her iddia ayrı `it` içinde sınanır (biri kırılınca ötekiler gizlenmesin).
  let cache: [Profile, Profile] | undefined;
  const data = (): [Profile, Profile] => (cache ??= pooled());
  const mean = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / Math.max(1, xs.length);

  it('üç tohum havuzu yazdırılır; iki grup da yeterince alım yapar', () => {
    const [develop, star] = data();
    const line = (name: string, p: Profile) =>
      `${name}: ${p.ages.length} alım (${p.buys} bonservisli), yaş ort. ${mean(p.ages).toFixed(2)}, altyapı süresi %${((100 * p.academyMins) / Math.max(1, p.mins)).toFixed(2)}, ` +
      `bonservis/gelir ${(p.spend / p.income).toFixed(3)}, net satış/gelir ${((p.sales - p.spend) / p.income).toFixed(3)}, ` +
      `23 altı ${(p.buysU23 / Math.max(1, p.buys)).toFixed(3)}, tek alım/gelir ort. ${(p.ratioSum / Math.max(1, p.buys)).toFixed(3)} en büyük ${p.maxRatio.toFixed(3)}, ` +
      `21 yaş altı süresi %${((100 * p.u21Mins) / Math.max(1, p.mins)).toFixed(2)}, ortalama bonservis ${Math.round(p.spend / Math.max(1, p.buys))}`;
    console.log(`C8 üç tohum × iki sezon\n${line('geliştir-sat + altyapıya güven', develop)}\n${line('yıldız + altyapıya az güven', star)}`);
    expect(develop.ages.length).toBeGreaterThan(15);
    expect(star.ages.length).toBeGreaterThan(15);
    expect(develop.buys).toBeGreaterThan(15);
    expect(star.buys).toBeGreaterThan(15);
  }, 900_000);

  it('geliştir-sat kulübü daha genç alır', () => {
    const [develop, star] = data();
    expect(mean(develop.ages)).toBeLessThan(mean(star.ages));
  }, 900_000);

  it('altyapıya güvenen kulüp altyapıdan çıkanlara daha çok süre verir (`c8-sezonlar`)', () => {
    data();
    // Altyapı süresi iddiası önceki sürümdeki gibi `c8-sezonlar` tohumunda sınanır. Havuzlanmış "geliştir-sat ve altyapı
    // güveni 5" − "yıldız ve güven 1" nokta karşılaştırması güveni ve türü birbirine karıştırır ve gürültüsü etkiden büyüktür
    // (%1,54 / %1,65); güvenin etkisi aşağıdaki dört tür × iki güven deneyinde güven aralığıyla sınanır.
    const [d0, s0] = perSeed.get('c8-sezonlar')!;
    expect(d0!.academyMins / d0!.mins).toBeGreaterThan(s0!.academyMins / s0!.mins);
  }, 900_000);

  it('altyapıya güvenen kulüp 21 yaş altına daha çok süre verir (havuz)', () => {
    const [develop, star] = data();
    expect(develop.u21Mins / develop.mins).toBeGreaterThan(star.u21Mins / star.mins);
  }, 900_000);

  it('geliştir-sat kulübü net satıcıdır, ortalama bonservisi ve net harcama payı yıldızdan düşüktür', () => {
    const [develop, star] = data();
    // Harcama kimliğe bağlı (V4.1 / T2 kararı, futbol mantığı): geliştir-sat kulübü sattığını yeniden yatırır, bu yüzden
    // BRÜT bonservis harcamasının gelire payı yıldız kulübünden düşük olmak zorunda değildir (yazdırılır, sınanmaz).
    expect(develop.sales - develop.spend).toBeGreaterThan(0);
    expect(develop.spend / develop.buys).toBeLessThan(star.spend / star.buys);
    expect((develop.sales - develop.spend) / develop.income).toBeGreaterThan((star.sales - star.spend) / star.income);
  }, 900_000);

  it('geliştir-sat kulübü daha çok 23 yaş altı alır, tek alımın gelirine oranı daha küçüktür', () => {
    const [develop, star] = data();
    // Sabit bonservis tavanı yoktur, tavan gelirden ve net satıştan çıkar (en büyük oran yazdırılır, sınanmaz).
    expect(develop.buysU23 / develop.buys).toBeGreaterThan(star.buysU23 / star.buys);
    expect(develop.ratioSum / develop.buys).toBeLessThan(star.ratioSum / star.buys);
  }, 900_000);
});

/**
 * V4.1 / T3 — dört kimlik tipi ve altyapı güveni birlikte, altı ülkeli dünyada çarpanlı deney: kullanıcının dışındaki
 * kulüpler id sırasına göre dört transfer kimliğine (id % 4) ve ondan bağımsız olarak iki altyapı güvenine (5 ve 1,
 * `⌊id / 4⌋ % 2`) paylaştırılır; böylece her tür aynı oranda iki güven düzeyini taşır, her güven düzeyi dört türü. Üç sabit
 * tohum × iki sezon havuzlanır; ölçü kulüp başınadır, farklar kulüp ortalamalarının farkı ve %95 aralığıyla sınanır
 * (Welch). Hiçbir tohum seçilmedi.
 */
interface ClubRun {
  transfer: number;
  youth: number;
  income: number;
  ages: number[];
  signed: number;
  own: number;
  buys: number;
  buysU23: number;
  spend: number;
  sales: number;
  soldAges: number[];
  loansOut: number;
  mins: number;
  academyMins: number;
  u21Mins: number;
}

function runFactorial(seed: string, seasons: number): ClubRun[] {
  const g = newWorldGame(seed, 0, [0, 1, 2, 3, 4, 5]);
  const clubs = g.clubs.filter((c) => c.id !== g.user.clubId).sort((a, b) => a.id - b.id);
  const agg = new Map<number, ClubRun>();
  clubs.forEach((c, i) => {
    c.ident = { transfer: i % 4, youth: Math.floor(i / 4) % 2 === 0 ? 5 : 1, profile: c.ident.profile };
    agg.set(c.id, { transfer: c.ident.transfer, youth: c.ident.youth, income: 0, ages: [], signed: 0, own: 0, buys: 0, buysU23: 0, spend: 0, sales: 0, soldAges: [], loansOut: 0, mins: 0, academyMins: 0, u21Mins: 0 });
  });
  applyCeilings(g);
  const academy = new Set<number>();
  const noteIncome = () => {
    for (const c of clubs) agg.get(c.id)!.income += expectedIncome(g, c);
  };
  noteIncome();
  let seen = 0;
  let historySeason = g.season;
  const harvest = () => {
    const h = g.transfers.history;
    if (g.season !== historySeason) {
      historySeason = g.season;
      seen = 0;
      noteIncome();
    }
    for (; seen < h.length; seen++) {
      const t = h[seen]!;
      const p = g.players.find((x) => x.id === t.player);
      if (t.kind === 'loan' && t.from !== null && agg.has(t.from)) agg.get(t.from)!.loansOut++;
      if (t.kind === 'transfer' && t.from !== null && agg.has(t.from) && p) {
        const a = agg.get(t.from)!;
        a.sales += t.fee;
        a.soldAges.push(ageOn(p.birth, t.day));
      }
      if (t.to === null || !agg.has(t.to)) continue;
      const a = agg.get(t.to)!;
      if (t.kind === 'youth') academy.add(t.player);
      if ((t.kind !== 'transfer' && t.kind !== 'free') || !p) continue;
      a.ages.push(ageOn(p.birth, t.day));
      a.signed++;
      if (p.nation === g.clubs[t.to]!.nation) a.own++;
      if (t.kind === 'transfer' && t.fee > 0) {
        a.spend += t.fee;
        a.buys++;
        if (ageOn(p.birth, t.day) < 23) a.buysU23++;
      }
    }
  };
  const start = g.season;
  while (g.season < start + seasons) {
    const result = advance(g, { maxDays: 7 });
    harvest();
    if (result.stop === 'match') finishUserMatch(g);
    else if (result.stop === 'fired') takeJob(g, g.user.offers[0]!);
    else if (result.stop === 'seasonEnd') {
      for (const p of g.players) {
        if (p.clubId === null || !agg.has(p.clubId)) continue;
        const a = agg.get(p.clubId)!;
        a.mins += p.stats.mins;
        if (academy.has(p.id)) a.academyMins += p.stats.mins;
        if (ageOn(p.birth, g.today) <= 21) a.u21Mins += p.stats.mins;
      }
      acknowledgeSeasonEnd(g);
    }
  }
  return [...agg.values()];
}

describe('C8 — dört kimlik tipi ve altyapı güveni ölçülebilir biçimde farklı davranır (altı ülke, havuz)', () => {
  const SEEDS = ['c8-dort-1', 'c8-dort-2', 'c8-dort-3', 'c8-dort-4', 'c8-dort-5', 'c8-dort-6'];
  const NAMES = ['geliştir-sat', 'yıldız', 'yerli', 'düşük bütçe'];
  let cache: ClubRun[] | undefined;
  const clubsRun = (): ClubRun[] => (cache ??= SEEDS.flatMap((seed) => runFactorial(seed, 2)));
  // Örnek büyütme (kullanıcı onayı, 19 Aralık): "yıldız − yerli bonservis payı" iddiası 6 tohumda bıçak sırtındaydı (V8 öncesinde bile
  // alt sınır yalnız +0,0013 idi; V8 sonrası 6 tohumda −0,0003…−0,0019 çıktı). 24 tohumda (aynı üretme kuralının ilk 24'ü: `c8-dort-1…24`,
  // seçme yok; ilk 6'sı yukarıdakiyle aynı, tekrar koşulmaz) bugünkü kodda fark +0,0105, %95 GA [+0,0056; +0,0153]; test dışında başka tohum
  // ailesiyle (`c8-dogr-1…24`) +0,0125 [+0,0076; +0,0175]; V8 öncesi 24 tohum +0,0092 [+0,0042; +0,0141]: etki gerçek ve değişmedi, 6 tohumun
  // gücü düşüktü. Eşik (`lo > 0`) aynı kalır; yalnız bu test 24 tohumu kullanır, ötekiler 6 tohumda kalır. Süre ≈ 7 dk.
  const MORE = Array.from({ length: 18 }, (_, i) => `c8-dort-${i + 7}`);
  let cacheWide: ClubRun[] | undefined;
  const clubsRunWide = (): ClubRun[] => (cacheWide ??= [...clubsRun(), ...MORE.flatMap((seed) => runFactorial(seed, 2))]);

  type Metric = (c: ClubRun) => number | null;
  const metric = {
    age: (c) => (c.ages.length > 0 ? c.ages.reduce((s, x) => s + x, 0) / c.ages.length : null),
    feeShare: (c) => c.spend / c.income,
    domestic: (c) => (c.signed > 0 ? c.own / c.signed : null),
    u23: (c) => (c.buys > 0 ? c.buysU23 / c.buys : null),
    netSales: (c) => (c.sales - c.spend) / c.income,
    soldAge: (c) => (c.soldAges.length > 0 ? c.soldAges.reduce((s, x) => s + x, 0) / c.soldAges.length : null),
    sold: (c) => c.soldAges.length,
    loans: (c) => c.loansOut,
    academy: (c) => (c.mins > 0 ? c.academyMins / c.mins : null),
    u21: (c) => (c.mins > 0 ? c.u21Mins / c.mins : null),
  } satisfies Record<string, Metric>;

  const values = (list: ClubRun[], m: Metric): number[] => list.map(m).filter((x): x is number => x !== null);
  const avg = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / Math.max(1, xs.length);
  /** a − b: fark ve Welch %95 aralığı. */
  const gap = (a: number[], b: number[]): { diff: number; lo: number; hi: number } => {
    const va = a.reduce((s, x) => s + (x - avg(a)) * (x - avg(a)), 0) / Math.max(1, a.length - 1);
    const vb = b.reduce((s, x) => s + (x - avg(b)) * (x - avg(b)), 0) / Math.max(1, b.length - 1);
    const half = 1.96 * Math.sqrt(va / a.length + vb / b.length);
    return { diff: avg(a) - avg(b), lo: avg(a) - avg(b) - half, hi: avg(a) - avg(b) + half };
  };
  const ofType = (t: number, m: Metric) => values(clubsRun().filter((c) => c.transfer === t), m);
  const ofTypeWide = (t: number, m: Metric) => values(clubsRunWide().filter((c) => c.transfer === t), m);
  const ofYouth = (y: number, m: Metric) => values(clubsRun().filter((c) => c.youth === y), m);
  const ofYouthWide = (y: number, m: Metric) => values(clubsRunWide().filter((c) => c.youth === y), m);
  const D = 0;
  const STAR = 1;
  const DOM = 2;
  const FRUGAL = 3;

  it('her tür yeterince kulüp ve alım içerir; tür başına ölçüler yazdırılır', () => {
    const lines = NAMES.map((name, t) => {
      const list = clubsRun().filter((c) => c.transfer === t);
      return `${name}: ${list.length} kulüp, alım yaşı ${avg(values(list, metric.age)).toFixed(2)}, bonservis/gelir ${avg(values(list, metric.feeShare)).toFixed(3)}, `
        + `yerli payı ${avg(values(list, metric.domestic)).toFixed(3)}, 23 altı alım payı ${avg(values(list, metric.u23)).toFixed(3)}, net satış/gelir ${avg(values(list, metric.netSales)).toFixed(3)}, `
        + `satış yaşı ${avg(values(list, metric.soldAge)).toFixed(2)}, satış sayısı ${avg(values(list, metric.sold)).toFixed(2)}`;
    });
    const trust = [5, 1].map((y) => `altyapı güveni ${y}: altyapı süresi %${(100 * avg(ofYouth(y, metric.academy))).toFixed(2)}, 21 altı süresi %${(100 * avg(ofYouth(y, metric.u21))).toFixed(2)}, kiralık verme ${avg(ofYouth(y, metric.loans)).toFixed(3)}`);
    console.log(`C8 dört tür × iki güven, altı tohum × iki sezon\n${lines.join('\n')}\n${trust.join('\n')}`);
    for (let t = 0; t < 4; t++) expect(ofType(t, metric.age).length).toBeGreaterThan(100);
  }, 1_800_000);

  it('geliştir-sat kulübü diğer üç türden belirgin daha genç alır ve alımlarında 23 yaş altı payı en yüksektir', () => {
    for (const other of [STAR, DOM, FRUGAL]) {
      expect(gap(ofType(D, metric.age), ofType(other, metric.age)).hi, `yaş: geliştir-sat − ${NAMES[other]}`).toBeLessThan(0);
      expect(gap(ofType(D, metric.u23), ofType(other, metric.u23)).lo, `23 altı payı: geliştir-sat − ${NAMES[other]}`).toBeGreaterThan(0);
    }
  }, 1_800_000);

  it('düşük bütçeli kulüp en yaşlı alır ve gelirinden en küçük payı bonservise verir; yıldız kulübü yerli ve düşük bütçeliden çok harcar', () => {
    // Yıldız kulübü de yaşlı oyuncu alır (hazır yıldız); düşük bütçeli kulüple farkı aralık dışına çıkmaz, yalnızca yazdırılır.
    for (const other of [D, DOM]) {
      expect(gap(ofTypeWide(FRUGAL, metric.age), ofTypeWide(other, metric.age)).lo, `yaş: düşük bütçe − ${NAMES[other]}`).toBeGreaterThan(0);
    }
    for (const other of [D, STAR, DOM]) {
      expect(gap(ofTypeWide(FRUGAL, metric.feeShare), ofTypeWide(other, metric.feeShare)).hi, `bonservis payı: düşük bütçe − ${NAMES[other]}`).toBeLessThan(0);
    }
    for (const other of [DOM, FRUGAL]) {
      expect(gap(ofTypeWide(STAR, metric.feeShare), ofTypeWide(other, metric.feeShare)).lo, `bonservis payı: yıldız − ${NAMES[other]}`).toBeGreaterThan(0);
    }
  }, 1_800_000);

  it('yerli çekirdek kulübü alımlarında kendi ülkesinden oyuncuya diğer üç türden belirgin daha çok yer verir', () => {
    for (const other of [D, STAR, FRUGAL]) {
      expect(gap(ofType(DOM, metric.domestic), ofType(other, metric.domestic)).lo, `yerli payı: yerli − ${NAMES[other]}`).toBeGreaterThan(0);
    }
  }, 1_800_000);

  it('satış davranışı: geliştir-sat ve düşük bütçeli kulüp net satıcıdır (yıldız kulübünden fazla); geliştir-sat en çok ve en genç oyuncuyu satar', () => {
    for (const seller of [D, FRUGAL]) {
      expect(gap(ofType(seller, metric.netSales), ofType(STAR, metric.netSales)).lo, `net satış/gelir: ${NAMES[seller]} − yıldız`).toBeGreaterThan(0);
    }
    expect(gap(ofType(D, metric.sold), ofType(STAR, metric.sold)).lo, 'satış sayısı: geliştir-sat − yıldız').toBeGreaterThan(0);
    // Satış yaşı farkı küçüktür (≈0,5 yaş) ve 6 tohumda sınırdadır: bu iddia da 24 tohumda sınanır (eşik aynı).
    expect(gap(ofTypeWide(D, metric.soldAge), ofTypeWide(FRUGAL, metric.soldAge)).hi, 'satış yaşı: geliştir-sat − düşük bütçe').toBeLessThan(0);
  }, 1_800_000);

  it('altyapıya güvenen kulüp (aynı tür karışımında) altyapıdan çıkanlara ve 21 yaş altına daha çok süre verir, daha az kiralık gönderir', () => {
    expect(gap(ofYouth(5, metric.academy), ofYouth(1, metric.academy)).lo, 'altyapı süresi').toBeGreaterThan(0);
    expect(gap(ofYouth(5, metric.u21), ofYouth(1, metric.u21)).lo, '21 altı süresi').toBeGreaterThan(0);
    // Altyapı kulübü gençlerini kiralamada daha sıkıdır (`aiYouthLoan`): kiralık verme sayısı güvenli kulüpte düşüktür.
    // Örnek büyütme (kullanıcı onayı, 19 Aralık; üstteki bonservis payı gerekçesiyle aynı 24 dünya, `c8-dort-1…24`, ek koşu yok):
    // 6 tohumda bu fark V8 sonrası +0,053 çıktı (eşik `hi < 0` kırıldı). 24 tohumda bugünkü kodda fark −0,131, %95 GA [−0,195; −0,067]: etki
    // gerçek ve anlamlı. V8 öncesi 24 tohumda −0,219 idi; etki daraldı ama yönü aynı. Eşik (`hi < 0`) aynı; yalnız örnek 6'dan 24 tohuma çıktı.
    // Bağımsız tohum ailesiyle (`c8-dogr-1…24`, test dışı) doğrulama raporda. Altyapı ve 21 altı süresi iddiaları 6 tohumda kalır.
    expect(gap(ofYouthWide(5, metric.loans), ofYouthWide(1, metric.loans)).hi, 'kiralık verme').toBeLessThan(0);
  }, 1_800_000);
});
