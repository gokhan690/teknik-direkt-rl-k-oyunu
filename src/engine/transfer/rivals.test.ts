import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { ageOn, fromYmd, toYmd } from '../core/gameDate';
import { deriveRng } from '../core/rng';
import { wageBill } from '../finance/finance';
import { H } from '../model/attrs';
import { stateProblems } from '../model/integrity';
import type { Club, ContractTerms, GameState, Player } from '../model/state';
import { GROUP_MIN, groupCounts, groupOf, rankInSquad } from '../player/groups';
import { advance } from '../sim/advance';
import { newGame, play } from '../testkit';
import { playerRow, toStars } from '../views/common';
import { youthView } from '../views/staff';
import { squadOf } from '../world/lookup';
import { aiBuy, candidateScore } from './ai';
import { careerGoal, choose, GOAL } from './choice';
import { contractEnd, openingAsk, standardTerms, weeklyEquivalent } from './contract';
import { aiPotential, clubKnowledge, estimatePa, paSpread, watchWeek } from './insight';
import { askingPrice, detachFromClub } from './market';
import { makeOffer, proposeContract, resolveOffers } from './offers';
import { clubPolicy, POLICY, yearsFor } from './policy';
import { chooseAmong, squadAverage } from './rivals';

const I = BALANCE.transfer.insight;

function setAge(g: GameState, p: Player, age: number): void {
  const { year } = toYmd(g.today);
  p.birth = fromYmd(year - age, 1, 1);
}

/** Kulübü ligin son sırasına (ya da istenen sıraya) koyar: herkes 10 maç oynamış sayılır. */
function setPosition(g: GameState, club: Club, position: number): void {
  const comp = g.comps[club.comp]!;
  const others = comp.table.filter((r) => r.club !== club.id);
  const mine = comp.table.find((r) => r.club === club.id)!;
  others.splice(position - 1, 0, mine);
  others.forEach((row, index) => {
    row.p = 10;
    row.pts = (others.length - index) * 2;
  });
  comp.table = others;
}

describe('gizli potansiyel: rakip kulüpler tahmin eder, izledikçe öğrenir', () => {
  it('kendi oyuncusunu en iyi bilir ama tam okuyamaz; başkasının gencini kulüpten kulübe değişen bir sapmayla görür', () => {
    const g = newGame('tahmin', 0);
    const young = g.players.filter((p) => p.clubId !== null && ageOn(p.birth, g.today) <= 20 && p.pa - p.ca >= 15);
    expect(young.length).toBeGreaterThan(20);
    let off = 0;
    let differ = 0;
    for (const p of young.slice(0, 40)) {
      const own = g.clubs[p.clubId!]!;
      // Kendi oyuncusunda bile gizli potansiyel tam okunmaz: dar ama sıfır olmayan bir sapma kalır.
      expect(clubKnowledge(g, own, p)).toBe(100);
      const ownSpread = paSpread(g, own, p);
      expect(ownSpread).toBeGreaterThan(0);
      expect(Math.abs(estimatePa(g, own, p) - p.pa)).toBeLessThanOrEqual(Math.ceil(ownSpread));
      const a = g.clubs.find((c) => c.id !== own.id && c.comp === own.comp)!;
      const b = g.clubs.find((c) => c.comp !== own.comp)!;
      const ea = estimatePa(g, a, p);
      const eb = estimatePa(g, b, p);
      // Tahmin bugünkü yeteneğin altına inmez, gerçek değerden en çok sapma payı kadar uzaklaşır.
      for (const [club, est] of [[a, ea], [b, eb]] as const) {
        expect(est).toBeGreaterThanOrEqual(p.ca);
        expect(Math.abs(est - p.pa)).toBeLessThanOrEqual(Math.ceil(paSpread(g, club, p)));
      }
      // Uzaktaki kulüp daha az bilir; kendi kulübü herkesten dar sapmayla görür.
      expect(clubKnowledge(g, b, p)).toBeLessThan(clubKnowledge(g, a, p));
      expect(ownSpread).toBeLessThan(paSpread(g, a, p));
      if (ea !== p.pa || eb !== p.pa) off++;
      if (ea !== eb) differ++;
    }
    expect(off).toBeGreaterThan(30);
    expect(differ).toBeGreaterThan(25);
  });

  it('ekran gizli potansiyeli değil kulübün tahminini gösterir (kendi gençleri ve kadrosu dahil)', () => {
    const g = newGame('gizli-pot', 0);
    const club = g.clubs[g.user.clubId]!;
    let differs = 0;
    for (const row of youthView(g).players) {
      const p = club.u19.find((x) => x.id === row.id)!;
      expect(row.pot).toBe(toStars(estimatePa(g, club, p)));
      if (row.pot !== toStars(p.pa)) differs++;
    }
    for (const p of squadOf(g, club)) {
      const row = playerRow(g, p);
      const seen = toStars(estimatePa(g, club, p));
      expect(row.pot).toBeLessThanOrEqual(seen);
      expect(row.potHi).toBeGreaterThanOrEqual(seen);
      if (row.pot !== toStars(p.pa) || row.potHi !== toStars(p.pa)) differs++;
    }
    expect(differs).toBeGreaterThan(3);
  });

  it('az oynamış gençte belirsizlik olgun oyuncudan geniştir', () => {
    const g = newGame('genislik', 0);
    const club = g.clubs[5]!;
    const p = g.players.find((x) => x.clubId !== null && x.clubId !== 5 && g.clubs[x.clubId]!.comp === club.comp)!;
    p.history = [];
    p.stats.apps = 0;
    p.stats.subs = 0;
    setAge(g, p, 19);
    const young = paSpread(g, club, p);
    setAge(g, p, 28);
    const prime = paSpread(g, club, p);
    setAge(g, p, 19);
    p.stats.apps = 30;
    const seen = paSpread(g, club, p);
    expect(young).toBeGreaterThan(seen);
    expect(seen).toBeGreaterThan(prime);
    expect(young).toBeGreaterThan(prime * 3);
  });

  it('izleme süresi arttıkça tahmin gerçeğe yaklaşır, okunamayan pay kadar sapma kalır', () => {
    const g = newGame('izleme', 0);
    const club = g.clubs.find((c) => c.id !== 0 && c.comp !== g.clubs[0]!.comp)!;
    const p = g.players
      .filter((x) => x.clubId !== null && g.clubs[x.clubId]!.comp !== club.comp && ageOn(x.birth, g.today) <= 20 && x.pa - x.ca >= 20)
      .filter((x) => estimatePa(g, club, x) !== x.pa)
      // Kulübün gözünde en umut vadeden aday: liste dolunca düşürülen o olmaz. Tahmin izledikçe gerçeğe
      // indiği için sıralama ikisinin küçüğüne bakar (yalnız fazla tahmin edilen aday sonradan düşerdi).
      .sort((a, b) => Math.min(estimatePa(g, club, b), b.pa) - Math.min(estimatePa(g, club, a), a.pa) || a.id - b.id)[0]!;
    expect(p).toBeDefined();
    club.watch = [{ player: p.id, know: 0 }];
    const errors = [Math.abs(estimatePa(g, club, p) - p.pa)];
    const knows = [clubKnowledge(g, club, p)];
    for (let week = 0; week < 14; week++) {
      g.today += 7;
      watchWeek(g);
      // Liste yeni adaylarla dolsa da izlenen oyuncu listede kalır (umut vadeden aday düşürülmez).
      expect(club.watch.some((w) => w.player === p.id)).toBe(true);
      errors.push(Math.abs(estimatePa(g, club, p) - p.pa));
      knows.push(clubKnowledge(g, club, p));
    }
    expect(errors[0]).toBeGreaterThan(0);
    for (let i = 1; i < errors.length; i++) {
      expect(errors[i]).toBeLessThanOrEqual(errors[i - 1]!);
      expect(knows[i]).toBeGreaterThanOrEqual(knows[i - 1]!);
    }
    expect(knows.at(-1)).toBe(100);
    expect(errors.at(-1)).toBeLessThan(errors[0]!);
    expect(errors.at(-1)).toBeLessThanOrEqual(Math.ceil(paSpread(g, club, p)));
  });

  it('kulüp adayı gerçek potansiyeliyle değil kendi algıladığı potansiyelle puanlar (gizli PA okunmaz)', () => {
    const g = newGame('puan', 0);
    const club = g.clubs[6]!;
    const p = g.players.find(
      (x) => x.clubId !== null && x.clubId !== club.id && ageOn(x.birth, g.today) <= 20 && Math.abs(aiPotential(g, club, x) - x.pa) >= 5,
    )!;
    const age = ageOn(p.birth, g.today);
    const score = candidateScore(g, club, POLICY.develop, p, age, 0, 1, 0, 1);
    const weight = BALANCE.transfer.policy.potential[POLICY.develop]!;
    expect(score).toBeCloseTo(p.ca + (aiPotential(g, club, p) - p.ca) * weight + 0, 6);
    expect(score).not.toBeCloseTo(p.ca + (p.pa - p.ca) * weight, 3);
    // Gerçek potansiyel değişse de puan değişmez: kulüp onu hiç okumaz.
    const real = p.pa;
    p.pa = Math.min(200, p.ca + 50);
    expect(candidateScore(g, club, POLICY.develop, p, age, 0, 1, 0, 1)).toBeCloseTo(score, 9);
    p.pa = real;
    // Tam izlenen oyuncuda kanıtın ağırlığı artar (gözlenen veri); puan yine algılanan potansiyelden gelir, gerçek PA'dan değil.
    club.watch = [{ player: p.id, know: 100 }];
    const seen = aiPotential(g, club, p);
    expect(seen).toBeGreaterThanOrEqual(p.ca);
    expect(candidateScore(g, club, POLICY.develop, p, age, 0, 1, 0, 1)).toBeCloseTo(p.ca + (seen - p.ca) * weight, 6);
  });

  it('haftalar geçtikçe YZ kulüplerinin izleme listeleri dolar; kullanıcının listesi boş kalır', () => {
    const g = newGame('liste', 4);
    play(g, 60);
    const watching = g.clubs.filter((c) => c.watch.length > 0);
    expect(watching.length).toBeGreaterThan(g.clubs.length / 2);
    expect(g.clubs[4]!.watch).toEqual([]);
    for (const c of g.clubs) expect(c.watch.length).toBeLessThanOrEqual(I.watchMax);
    expect(watching.some((c) => c.watch.some((w) => w.know > 0))).toBe(true);
    expect(stateProblems(g)).toEqual([]);
  });
});

describe('yaş tek başına ret nedeni değil: politika, maaş, süre ve ihtiyaç', () => {
  it('politika puan durumundan okunur: düşme hattı kümede kalmaya, zirve şampiyonluğa oynar', () => {
    const g = newGame('politika', 0);
    const club = g.clubs[9]!;
    const size = g.comps[club.comp]!.clubs.length;
    setPosition(g, club, size);
    expect(clubPolicy(g, club)).toBe(POLICY.survive);
    setPosition(g, club, 1);
    expect(clubPolicy(g, club)).toBe(POLICY.win);
  });

  it('aynı iki aday: kümede kalma kulübü tecrübeyi, gelişim kulübü genci seçer', () => {
    const g = newGame('tarti', 0);
    const club = g.clubs[9]!;
    const [veteran, kid] = g.players.filter((p) => p.clubId === 3).slice(0, 2) as [Player, Player];
    setAge(g, veteran, 34);
    setAge(g, kid, 21);
    veteran.ca = 120;
    veteran.pa = 120;
    kid.ca = 117;
    kid.pa = 150;
    club.watch = [{ player: kid.id, know: 100 }];
    const score = (policy: 0 | 1 | 2 | 3, p: Player) => candidateScore(g, club, policy, p, ageOn(p.birth, g.today), 0, 1, 0, 1);
    expect(score(POLICY.survive, veteran)).toBeGreaterThan(score(POLICY.survive, kid));
    expect(score(POLICY.develop, kid)).toBeGreaterThan(score(POLICY.develop, veteran));
    // Yaş arttıkça önerilen süre kısalır.
    expect(yearsFor(34)).toEqual([1, 1]);
    expect(yearsFor(31)).toEqual([1, 2]);
    expect(yearsFor(25)[0]).toBeGreaterThanOrEqual(2);
  });

  it('düşme hattındaki kulüp 34 yaşındaki stoperi bir yıllığına alır', () => {
    const g = newGame('stoper', 0);
    const club = g.clubs[9]!;
    setPosition(g, club, g.comps[club.comp]!.clubs.length);
    expect(clubPolicy(g, club)).toBe(POLICY.survive);
    club.fin.wageBudget = wageBill(g, club) * 2;
    // Stoper eksiği: iki stoper kadrodan ayrılır.
    const backs = squadOf(g, club).filter((p) => groupOf(p) === 1);
    for (const p of backs.slice(0, Math.max(2, backs.length - 2))) {
      detachFromClub(g, p);
      p.contract = null;
    }
    // 34 yaşında, sözleşmesi bitmiş bir stoper (eski kuralda yaş sınırı 32 olduğu için hiç bakılmazdı).
    const veteran = g.players.find((p) => p.clubId !== null && p.clubId !== club.id && groupOf(p) === 1 && p.loan === null)!;
    detachFromClub(g, veteran);
    veteran.contract = null;
    veteran.nation = club.nation;
    veteran.injury = null;
    setAge(g, veteran, 34);
    veteran.ca = Math.round(squadAverage(squadOf(g, club))) + 6;
    veteran.pa = veteran.ca;
    club.watch = [{ player: veteran.id, know: 40 }];
    const before = wageBill(g, club);
    expect(aiBuy(g, deriveRng('stoper', 1), club)).toBe(true);
    expect(veteran.clubId).toBe(club.id);
    expect(veteran.contract!.end).toBe(contractEnd(g, 1));
    expect(wageBill(g, club)).toBeLessThanOrEqual(club.fin.wageBudget);
    expect(wageBill(g, club)).toBeGreaterThan(before);
    expect(g.transfers.history.at(-1)).toMatchObject({ player: veteran.id, to: club.id, kind: 'free' });
    expect(stateProblems(g)).toEqual([]);
  });
});

describe('çok talipli transfer: oyuncu maaşa, forma süresine ve kariyer hedefine göre seçer', () => {
  /** Büyük kulüp (oyuncu yedek kalır) ve küçük kulüp (oyuncu ilk 11) ile, aynı ya da farklı maaşlı iki paket. */
  function scene(seed = 'secim'): { g: GameState; p: Player; big: Club; small: Club; terms: (club: Club, wage: number) => ContractTerms } {
    const g = newGame(seed, 0);
    const league = g.comps[g.clubs[1]!.comp]!.clubs.map((id) => g.clubs[id]!).filter((c) => c.id !== 0).sort((a, b) => b.rep - a.rep);
    const big = league[0]!;
    const small = league.at(-1)!;
    const p = g.players.find((x) => x.clubId === null)!;
    p.ca = Math.round((squadAverage(squadOf(g, big)) + squadAverage(squadOf(g, small))) / 2);
    p.pa = p.ca;
    expect(rankInSquad(squadOf(g, small), p)).toBeLessThan(11);
    expect(rankInSquad(squadOf(g, big), p)).toBeGreaterThanOrEqual(11);
    const terms = (club: Club, wage: number): ContractTerms => ({
      wage, years: 3, role: standardTerms(g, p, club, 3).role, signing: 0, appFee: 0, goalBonus: 0, clause: 0,
    });
    return { g, p, big, small, terms };
  }

  function persona(g: GameState, p: Player, age: number, ambition: number): void {
    setAge(g, p, age);
    p.hidden[H.ambition] = ambition;
    // Kişiliğin seçime giren diğer özellikleri (V3) ortada: senaryo yalnızca yaş ve hırsı ölçer.
    p.hidden[H.moneyFocus] = 11;
    p.hidden[H.benchTolerance] = 11;
  }

  it('kariyer hedefi yaştan ve hırstan gelir', () => {
    const { g, p } = scene();
    persona(g, p, 33, 8);
    expect(careerGoal(g, p)).toBe(GOAL.money);
    persona(g, p, 20, 10);
    expect(careerGoal(g, p)).toBe(GOAL.minutes);
    persona(g, p, 26, 17);
    expect(careerGoal(g, p)).toBe(GOAL.level);
  });

  it('aynı iki paket, üç farklı oyuncu: genç forma süresini, hırslı büyük kulübü, veteran yüksek maaşı seçer', () => {
    const { g, p, big, small, terms } = scene();
    // Paketler: büyük kulüp düşük maaş, küçük kulüp %10 fazlası.
    const bids = [{ club: big.id, terms: terms(big, 40_000) }, { club: small.id, terms: terms(small, 44_000) }];
    persona(g, p, 20, 10);
    expect(choose(g, p, bids)).toMatchObject({ winner: 1, goal: GOAL.minutes });
    persona(g, p, 26, 17);
    expect(choose(g, p, bids)).toMatchObject({ winner: 0, goal: GOAL.level, reason: 2 });
    persona(g, p, 33, 8);
    expect(choose(g, p, bids)).toMatchObject({ winner: 1, goal: GOAL.money });
  });

  it('maaşlar eşitken forma süresi, forma süresi eşitken maaş belirler', () => {
    const { g, p, big, small, terms } = scene();
    persona(g, p, 20, 10);
    const even = choose(g, p, [{ club: big.id, terms: terms(big, 40_000) }, { club: small.id, terms: terms(small, 40_000) }]);
    expect(even).toMatchObject({ winner: 1, reason: 1 });
    // Aynı kulüp düzeyi ve aynı rol: yalnızca maaş farkı kalır.
    const twin = g.clubs.find((c) => c.id !== small.id && c.id !== 0 && c.comp === small.comp && rankInSquad(squadOf(g, c), p) < 11 && c.id !== big.id)!;
    const a = { ...terms(small, 40_000), role: 1 as const };
    const b = { ...terms(small, 46_000), role: 1 as const };
    const paid = choose(g, p, [{ club: small.id, terms: a }, { club: twin.id, terms: b }]);
    expect(paid).toMatchObject({ winner: 1, reason: 0 });
    expect(weeklyEquivalent(p, b)).toBeGreaterThan(weeklyEquivalent(p, a));
    // Büyük kulüp genci ancak belirgin maaş farkıyla ikna eder.
    const rich = choose(g, p, [{ club: big.id, terms: terms(big, 90_000) }, { club: small.id, terms: terms(small, 40_000) }]);
    expect(rich).toMatchObject({ winner: 0, reason: 0 });
  });
});

describe('kullanıcının teklifinde rakip talip', () => {
  /** Kullanıcı orta sıra bir kulüp; hedef serbest oyuncu, rakip olarak izleyen daha büyük bir kulüp var. */
  function contested(seed = 'rakip'): { g: GameState; p: Player; club: Club; rival: Club } {
    const g = newGame(seed, 8);
    const club = g.clubs[8]!;
    club.fin.wageBudget = wageBill(g, club) * 3;
    club.fin.balance = 50_000_000;
    for (const x of squadOf(g, club)) x.nation = club.nation;
    const rival = g.comps[club.comp]!.clubs.map((id) => g.clubs[id]!).filter((c) => c.id !== club.id).sort((a, b) => b.rep - a.rep)[0]!;
    rival.fin.wageBudget = wageBill(g, rival) * 3;
    const p = g.players.find((x) => x.clubId === null)!;
    // Bir süredir kulüpsüz: orta sıra kulübe de açık (yeni serbest kalan bu düzeyde oyuncu masaya oturmazdı).
    p.joined = g.today - 90;
    p.nation = club.nation;
    p.ca = Math.round(squadAverage(squadOf(g, rival))) + 2;
    p.pa = p.ca;
    setAge(g, p, 26);
    p.hidden[H.ambition] = 17; // hedef: üst düzey kulüp
    p.hidden[H.professionalism] = 20;
    p.hidden[H.temperament] = 20;
    // Kişiliğin pazarlığa ve seçime giren diğer özellikleri (V3) ortada.
    p.hidden[H.moneyFocus] = 11;
    p.hidden[H.benchTolerance] = 11;
    p.hidden[H.loyalty] = 11;
    rival.watch = [{ player: p.id, know: 50 }];
    return { g, p, club, rival };
  }

  /** Oyuncunun açılış talebi; haftalık karşılığı rakip paketin altındaysa maaş o düzeye çıkarılır. */
  function matching(g: GameState, p: Player, club: Club, rivalTerms: ContractTerms): ContractTerms {
    const ask = openingAsk(g, p, club, 3);
    const gap = weeklyEquivalent(p, rivalTerms) - weeklyEquivalent(p, ask);
    return gap > 0 ? { ...ask, wage: Math.ceil(ask.wage + gap) } : ask;
  }

  it('bedelde anlaşılınca rakip ortaya çıkar; oyuncu rakibi seçerse nedenini ve gereken paketi söyler', () => {
    const { g, p, club, rival } = contested();
    const offer = makeOffer(g, p.id, 0);
    expect(offer.status).toBe('agreed');
    expect(offer.rivals.map((r) => r.club)).toContain(rival.id);
    expect(g.inbox.some((i) => i.key === 'inbox.rivalInterest')).toBe(true);
    // Oyuncunun talebini karşılayan ve rakibin paketinden düşük kalmayan bir öneri: fark maaşta değil.
    const ask = matching(g, p, club, offer.rivals[0]!.terms);
    const answer = proposeContract(g, offer.id, ask);
    expect(answer).toMatchObject({ accepted: false, reason: 'rival' });
    expect(answer.rival).toMatchObject({ club: rival.id, name: rival.name, why: 2 });
    expect(p.clubId).toBeNull();
    // Gereken paket: maaşı yükseltilmiş karşı öneri; uygulanınca oyuncu bizi seçer.
    expect(answer.ask).not.toBeNull();
    expect(answer.ask!.wage).toBeGreaterThan(ask.wage);
    const again = proposeContract(g, offer.id, answer.ask!);
    expect(again.accepted).toBe(true);
    expect(p.clubId).toBe(club.id);
    expect(stateProblems(g)).toEqual([]);
  });

  it('daha iyi rol vaadi de dengeyi değiştirir', () => {
    const { g, p, club, rival } = contested();
    p.hidden[H.ambition] = 10;
    setAge(g, p, 21); // hedef: forma süresi
    const offer = makeOffer(g, p.id, 0);
    const bid = offer.rivals.find((r) => r.club === rival.id)!;
    // Rakipten %15 fazla kazandıran paket: yedek rolüyle yetmez (forma süresi), yıldız rolüyle yeter.
    const base = matching(g, p, club, bid.terms);
    const wage = Math.round(base.wage * 1.15);
    const bench = chooseAmong(g, p, club.id, { ...base, wage, role: 3 }, offer.rivals);
    expect(bench.winner).not.toBe(0);
    expect(bench.reason).toBe(1);
    expect(chooseAmong(g, p, club.id, { ...base, wage, role: 0 }, offer.rivals).winner).toBe(0);
  });

  it('ikna edemezsek oyuncu rakibe imza atar; teklif bekletilirse de öyle olur', () => {
    const { g, p, club, rival } = contested();
    const offer = makeOffer(g, p.id, 0);
    const ask = matching(g, p, club, offer.rivals[0]!.terms);
    let last = proposeContract(g, offer.id, ask);
    for (let n = 0; n < 8 && last.reason === 'rival'; n++) last = proposeContract(g, offer.id, ask);
    expect(last).toMatchObject({ accepted: false, reason: 'rivalSigned', patience: 0 });
    expect(p.clubId).toBe(rival.id);
    expect(offer.status).toBe('rejected');
    expect(g.inbox.some((i) => i.key === 'inbox.rivalSigned')).toBe(true);
    expect(stateProblems(g)).toEqual([]);

    const second = contested('rakip-bekle');
    const waiting = makeOffer(second.g, second.p.id, 0);
    expect(waiting.rivals.length).toBeGreaterThan(0);
    second.g.today += 11;
    expect(resolveOffers(second.g)).toBe(true);
    expect(waiting.status).toBe('withdrawn');
    expect(second.p.clubId).not.toBeNull();
    expect(second.p.clubId).not.toBe(second.club.id);
  });

  it('bonservisli oyuncuda rakip, satıcıya istenen bedeli öder', () => {
    const { g, club, rival } = contested('rakip-bonservis');
    const seller = g.comps[club.comp]!.clubs.map((id) => g.clubs[id]!).find((c) => c.id !== club.id && c.id !== rival.id)!;
    // Satıcının o mevki grubunda yedeği olan (dar kadro satmaz) en iyi yedinci ya da sonraki oyuncu: kaynaklı
    // kadrolarda 1 Temmuz'dan sonra gelenler başlangıçta yoktur, kimi grup en alt sınırda kalabilir.
    const counts = groupCounts(squadOf(g, seller));
    const target = squadOf(g, seller).sort((a, b) => b.ca - a.ca).slice(6).find((x) => counts[groupOf(x)]! > GROUP_MIN[groupOf(x)]!)!;
    target.nation = club.nation;
    setAge(g, target, 26);
    target.hidden[H.ambition] = 17;
    target.joined = g.today - 400;
    rival.watch = [{ player: target.id, know: 30 }];
    rival.fin.transferBudget = 80_000_000;
    rival.fin.balance = 90_000_000;
    club.fin.transferBudget = 80_000_000;
    club.fin.balance = 90_000_000;
    const price = askingPrice(g, target);
    const offer = makeOffer(g, target.id, price * 2);
    advance(g, { maxDays: 1 });
    expect(offer.status).toBe('agreed');
    if (offer.rivals.some((r) => r.club === rival.id)) {
      const before = seller.fin.balance;
      offer.talks = null;
      g.today += 11;
      resolveOffers(g);
      expect(target.clubId).toBe(rival.id);
      expect(seller.fin.balance).toBeGreaterThan(before);
      expect(g.transfers.history.at(-1)).toMatchObject({ player: target.id, from: seller.id, to: rival.id, kind: 'transfer' });
    } else {
      // Oyuncu rakibin düzeyine uymuyorsa rakip çıkmaz; teklif olağan akışta kalır.
      expect(offer.rivals.every((r) => r.club !== club.id)).toBe(true);
    }
    expect(stateProblems(g)).toEqual([]);
  });
});
