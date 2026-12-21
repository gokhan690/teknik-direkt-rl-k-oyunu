import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { H } from '../model/attrs';
import type { Club, GameState, Offer, Player } from '../model/state';
import { deserializeGame, serializeGame } from '../save/save';
import { hashGame } from '../sim/queries';
import { newGame, play } from '../testkit';
import { squadOf } from '../world/lookup';
import { makeContract, negotiate, reservationFor, standardTerms, validTerms } from './contract';
import { cashDeal } from './deal';
import { simpleTerms } from './offers';
import {
  clauseAnswer, clauseLimit, clausePremium, relegationRisk, seedRelegationClauses, validRelCut, wantedRelCut, withRelClause,
} from './relClause';

const R = BALANCE.relClause;

/** Bir ligin kulüpleri itibar sırasıyla (en yüksek başta); üst kademe (altında lig olan) ilk ülkeden. */
function upper(g: GameState): Club[] {
  const comp = g.comps.find((c) => g.comps.some((o) => o.nation === c.nation && o.tier === c.tier + 1))!;
  return comp.clubs.map((id) => g.clubs[id]!).sort((a, b) => b.rep - a.rep || a.id - b.id);
}

function setup(seed = 'madde'): { g: GameState; ranked: Club[]; bottom: Club; top: Club; player: Player; offer: (to: Club) => Offer } {
  const g = newGame(seed, 0);
  const ranked = upper(g);
  const bottom = ranked[ranked.length - 1]!;
  const top = ranked[0]!;
  const player = g.players.filter((p) => p.clubId === null).sort((a, b) => b.ca - a.ca)[Math.floor(g.players.length / 100)] ?? g.players.find((p) => p.clubId === null)!;
  const offer = (to: Club): Offer => {
    const o: Offer = {
      id: g.transfers.nextOfferId++, kind: 'transfer', player: player.id, from: to.id, to: null, terms: cashDeal(0), counter: null,
      rounds: 0, contract: null, talks: null, rivals: [], day: g.today, status: 'agreed',
    };
    g.transfers.offers.push(o);
    return o;
  };
  return { g, ranked, bottom, top, player, offer };
}

describe('küme düşme maddesi: risk ve oyuncunun tutumu', () => {
  it('madde değeri: 0..en çok, adımın katı tam sayı', () => {
    expect(validRelCut(0)).toBe(true);
    expect(validRelCut(R.step)).toBe(true);
    expect(validRelCut(R.max)).toBe(true);
    expect(validRelCut(R.max + R.step)).toBe(false);
    expect(validRelCut(R.step + 1)).toBe(false);
    expect(validRelCut(-R.step)).toBe(false);
    expect(validRelCut(2.5)).toBe(false);
  });

  it('düşme riski alt sıradaki kulüpte yüksek, lider kulüpte sıfır; alt kademesi olmayan kulüpte sıfır', () => {
    const { g, bottom, top } = setup();
    expect(relegationRisk(g, top)).toBe(0);
    expect(relegationRisk(g, bottom)).toBeGreaterThan(0.5);
    const lowest = g.comps.filter((c) => !g.comps.some((o) => o.nation === c.nation && o.tier === c.tier + 1))[0]!;
    for (const id of lowest.clubs) expect(relegationRisk(g, g.clubs[id]!)).toBe(0);
  });

  it('mali baskı ve yeni yükselme riski artırır', () => {
    const { g, ranked } = setup();
    const mid = ranked[Math.floor(ranked.length / 2)]!;
    const base = relegationRisk(g, mid);
    mid.fin.stress = 1;
    expect(relegationRisk(g, mid)).toBeGreaterThan(base);
    mid.fin.stress = 0;
    const comp = g.comps[mid.comp]!;
    const lowerComp = g.comps.find((c) => c.nation === comp.nation && c.tier === comp.tier + 1)!;
    mid.history.push({ season: g.season - 1, comp: lowerComp.id, pos: 2, pts: 70 });
    expect(relegationRisk(g, mid)).toBeGreaterThan(base);
  });

  it('yıldız oyuncunun kabul sınırı yedekten düşük; hırs sınırı düşürür, sadakat yükseltir', () => {
    const { g, player } = setup();
    expect(clauseLimit(player, 0)).toBeLessThan(clauseLimit(player, 3));
    const calm = { ...player, hidden: player.hidden.slice() };
    const ambitious = { ...player, hidden: player.hidden.slice() };
    calm.hidden[H.ambition] = 10;
    ambitious.hidden[H.ambition] = 20;
    expect(clauseLimit(ambitious, 2)).toBeLessThanOrEqual(clauseLimit(calm, 2));
    const loyal = { ...player, hidden: player.hidden.slice() };
    loyal.hidden[H.loyalty] = 20;
    const fickle = { ...player, hidden: player.hidden.slice() };
    fickle.hidden[H.loyalty] = 1;
    expect(clauseLimit(loyal, 2)).toBeGreaterThanOrEqual(clauseLimit(fickle, 2));
    expect(g).toBeDefined();
  });

  it('karşılık: madde büyüdükçe ve kulübün riski arttıkça ücret primi artar; riski olmayan kulüpte prim yok', () => {
    const { g, bottom, top, player } = setup();
    expect(clausePremium(g, player, bottom, 0)).toBe(0);
    expect(clausePremium(g, player, bottom, 10)).toBeGreaterThan(0);
    expect(clausePremium(g, player, bottom, 30)).toBeGreaterThan(clausePremium(g, player, bottom, 10));
    expect(clausePremium(g, player, bottom, 30)).toBeGreaterThan(clausePremium(g, player, top, 30));
    expect(clausePremium(g, player, top, 30)).toBe(0);
  });

  it('pazarlık cevabı: sınırın altı kabul (primle), sınırın üstü ve geçersiz madde red', () => {
    const { g, bottom, player } = setup();
    const limit = clauseLimit(player, 2);
    const ok = clauseAnswer(g, player, bottom, limit, 2);
    expect(ok.ok).toBe(true);
    expect(ok.premium).toBeGreaterThanOrEqual(0);
    if (limit + R.step <= R.max) expect(clauseAnswer(g, player, bottom, limit + R.step, 2).ok).toBe(false);
    expect(clauseAnswer(g, player, bottom, limit + 1, 2).ok).toBe(false);
  });
});

describe('küme düşme maddesi: sözleşme görüşmesi', () => {
  it('madde oyuncunun beklentisini yükseltir; maddesiz şart değişmez', () => {
    const { g, bottom, player } = setup();
    const role = 2;
    const plain = simpleTerms(10_000, 3, role);
    const cut = Math.min(20, clauseLimit(player, role));
    expect(cut).toBeGreaterThan(0);
    const without = reservationFor(g, player, bottom, plain);
    const withCut = reservationFor(g, player, bottom, { ...plain, relCut: cut });
    expect(withCut).toBeGreaterThan(without);
    expect(reservationFor(g, player, bottom, { ...plain, relCut: 0 })).toBe(without);
  });

  it('sınırı aşan madde reddedilir ve karşı öneride sınıra indirilir; bir ret turu sayılır', () => {
    const { g, bottom, player, offer } = setup();
    const role = 3;
    const limit = clauseLimit(player, role);
    if (limit + R.step > R.max) return;
    const o = offer(bottom);
    const terms = { ...simpleTerms(10_000_000, 3, role), relCut: limit + R.step };
    const answer = negotiate(g, o, player, bottom, terms);
    expect(answer.accepted).toBe(false);
    expect(answer.reason).toBe('relCut');
    expect(answer.ask?.relCut ?? 0).toBeLessThanOrEqual(limit);
    expect(answer.rounds).toBe(1);
  });

  it('kabul edilen şartta madde sözleşmeye yazılır; maddesiz teklif maddesiz sözleşme verir', () => {
    const { g, bottom, player, offer } = setup();
    const role = 2;
    const cut = Math.min(15, clauseLimit(player, role));
    const o = offer(bottom);
    const rich = { ...simpleTerms(50_000_000, 3, role), relCut: cut };
    const answer = negotiate(g, o, player, bottom, rich);
    expect(answer.accepted).toBe(true);
    expect(o.talks!.ask.relCut ?? 0).toBe(cut);
    expect(makeContract(g, o.talks!.ask).relCut).toBe(cut);
    expect(makeContract(g, simpleTerms(1000, 2)).relCut).toBe(0);
    expect(validTerms({ ...simpleTerms(1000, 3), relCut: 7 })).toBe(false);
    expect(validTerms({ ...simpleTerms(1000, 3), relCut: R.max + R.step })).toBe(false);
    expect(validTerms({ ...simpleTerms(1000, 3), relCut: R.step })).toBe(true);
  });
});

describe('küme düşme maddesi: kullanıcı ve YZ aynı kurallara bağlıdır', () => {
  it('aynı girdi aynı sonucu verir: kulübün kullanıcıya ait olması maddeyi, karşılığı ve pazarlığı değiştirmez', () => {
    const run = (asUser: boolean) => {
      const { g, ranked, player } = setup('simetri');
      const club = ranked[ranked.length - 1]!;
      g.user.clubId = asUser ? club.id : ranked[0]!.id;
      const sample = g.players.filter((p) => p.clubId !== null).slice(0, 60);
      const cuts = sample.map((p) => wantedRelCut(g, club, p, p.contract?.role ?? 2));
      const priced = sample.slice(0, 20).map((p) => withRelClause(g, club, p, standardTerms(g, p, club, 3)));
      const ask = reservationFor(g, player, club, { ...simpleTerms(10_000, 3, 2), relCut: 10 });
      const risk = relegationRisk(g, club);
      return { cuts, priced, ask, risk, answer: clauseAnswer(g, player, club, 20, 2) };
    };
    expect(run(true)).toEqual(run(false));
  });

  it('YZ kulübü maddeyi durumuna göre ister: alt sıradaki kulüp lidere göre çok daha sık; çekiliş sabittir', () => {
    const { g, bottom, top } = setup('istek');
    const players = g.players.filter((p) => p.clubId !== null).slice(0, 600);
    const asks = (club: Club) => players.filter((p) => wantedRelCut(g, club, p, 2) > 0).length;
    const lowAsks = asks(bottom);
    expect(lowAsks).toBeGreaterThan(players.length * 0.2);
    expect(asks(top)).toBe(0);
    expect(asks(bottom)).toBe(lowAsks);
    for (const p of players.slice(0, 100)) {
      const cut = wantedRelCut(g, bottom, p, 2);
      expect(validRelCut(cut)).toBe(true);
      expect(cut).toBeLessThanOrEqual(clauseLimit(p, 2));
    }
  });

  it('YZ imzasında madde ücret primiyle gelir; zaten maddeli şart ve istemeyen kulüp değişmez', () => {
    const { g, bottom, top } = setup('imza');
    const players = g.players.filter((p) => p.clubId !== null).slice(0, 300);
    let withClause = 0;
    for (const p of players) {
      const base = standardTerms(g, p, bottom, 3);
      const signed = withRelClause(g, bottom, p, base);
      if ((signed.relCut ?? 0) > 0) {
        withClause++;
        expect(signed.wage).toBeGreaterThanOrEqual(base.wage);
        expect(withRelClause(g, bottom, p, signed)).toBe(signed);
      } else expect(signed).toEqual(base);
      const safe = standardTerms(g, p, top, 3);
      expect(withRelClause(g, top, p, safe)).toEqual(safe);
    }
    expect(withClause).toBeGreaterThan(0);
  });
});

describe('küme düşme maddesi: dünya üretimi ve kayıt', () => {
  it('başlangıçta üretilmiş sözleşmelerin bir kısmında madde vardır, kaynaklı sözleşmede ve kiralıkta yoktur; aynı tohum aynı dünya', () => {
    const a = newGame('uretim', 0);
    const b = newGame('uretim', 0);
    const withClause = a.players.filter((p) => (p.contract?.relCut ?? 0) > 0);
    expect(withClause.length).toBeGreaterThan(0);
    for (const p of a.players) {
      if (p.contract?.disclosed) expect(p.contract.relCut).toBe(0);
      if ((p.contract?.relCut ?? 0) > 0) expect(validRelCut(p.contract!.relCut)).toBe(true);
    }
    // Madde yalnız düşme riski olan kulüplerde: lider kulüpte yok.
    const top = upper(a)[0]!;
    expect(squadOf(a, top).filter((p) => (p.contract?.relCut ?? 0) > 0)).toHaveLength(0);
    expect(hashGame(a)).toBe(hashGame(b));
    // Çağrı yeniden çalıştırılırsa sonuç aynı kalır (tohumdan, kaydırma yok).
    const before = a.players.map((p) => p.contract?.relCut ?? 0);
    seedRelegationClauses(a);
    expect(a.players.map((p) => p.contract?.relCut ?? 0)).toEqual(before);
  });

  it('kayıt-açma turu maddeyi korur', () => {
    const g = newGame('kayit', 0);
    const p = g.players.find((x) => (x.contract?.relCut ?? 0) > 0)!;
    expect(p).toBeDefined();
    const back = deserializeGame(serializeGame(g));
    expect(back.players.find((x) => x.id === p.id)!.contract!.relCut).toBe(p.contract!.relCut);
    expect(hashGame(back)).toBe(hashGame(g));
  });

  it('determinizm: aynı tohum ve aynı komutlarla bir yıl sonra durum özeti aynıdır; imzalanan sözleşmelerde madde oluşur', () => {
    const run = () => {
      const g = newGame('madde-belirlenim', 0);
      play(g, 400);
      return g;
    };
    const a = run();
    const b = run();
    expect(hashGame(a)).toBe(hashGame(b));
    // Yeni imzalanan (bu oyunda başlayan) sözleşmeler arasında maddeli olanlar var ve hepsi geçerli.
    const signed = a.players.filter((p) => p.contract && p.contract.start > a.meta.startDay && !p.contract.disclosed);
    expect(signed.length).toBeGreaterThan(50);
    expect(signed.some((p) => p.contract!.relCut > 0)).toBe(true);
    for (const p of signed) expect(validRelCut(p.contract!.relCut)).toBe(true);
  }, 120_000);
});
