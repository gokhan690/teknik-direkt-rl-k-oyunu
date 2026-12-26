import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { fromYmd } from '../core/gameDate';
import { scheduleFixtures, startSeason } from '../comp/season';
import type { EngineError } from '../model/errors';
import { stateProblems } from '../model/integrity';
import type { GameState } from '../model/state';
import { runQuery } from '../sim/queries';
import { newGame, newWorldGame, play, playUntilSeason } from '../testkit';
import { cashDeal } from '../transfer/deal';
import { makeOffer } from '../transfer/offers';
import { canPay, spendableNow } from '../transfer/rivals';
import { ownerOf } from '../transfer/market';
import { L } from './ledger';
import { prizeShareOf, rolloverFinance, wageRatio } from './finance';
import { closePenaltyWindow, PENALTY, penaltyNews, penaltyPoints, penaltyRisk, penaltyStep, ratioForecast, settlePenalty } from './penalty';

const F = BALANCE.finance;
const OVER = F.wageRule + 0.05;

function reason(fn: () => unknown): unknown {
  try {
    fn();
  } catch (error) {
    return (error as EngineError).params?.reason;
  }
  return null;
}

/** Kulübün biten sezon defteri `ratio` maaş/gelir oranıyla. */
function ledgerAt(g: GameState, id: number, ratio: number): void {
  const led = g.clubs[id]!.fin.ledger;
  led.fill(0);
  led[L.sponsor] = 50_000_000;
  led[L.wages] = Math.round(50_000_000 * ratio);
}

describe('mali ceza basamakları', () => {
  it('uyarı → yasak → yasak ve puan; kriz tek başına yasak; sınırın altındaki sezon hepsini sıfırlar', () => {
    expect([0, 1, 2, 3, 4].map((n) => penaltyStep(n, 0))).toEqual([PENALTY.none, PENALTY.warn, PENALTY.ban, PENALTY.points, PENALTY.points]);
    expect(penaltyStep(0, 2)).toBe(PENALTY.ban);
    expect(penaltyStep(0, 1)).toBe(PENALTY.none);
    const g = newGame('ceza');
    const club = g.clubs[0]!;
    const seen: number[][] = [];
    for (const ratio of [OVER, OVER, OVER, OVER, F.wageRule, OVER]) {
      settlePenalty(club, ratio);
      seen.push([club.fin.breach, club.fin.ban, club.fin.points]);
    }
    expect(seen).toEqual([[1, 0, 0], [2, 1, 0], [3, 1, 3], [4, 1, 6], [0, 0, 0], [1, 0, 0]]);
    club.fin.stress = 2;
    settlePenalty(club, 0.5);
    expect(club.fin).toMatchObject({ breach: 0, ban: 1, points: 0 });
  });

  it('silinen puan aşımla ve süreyle artar, 3 ile 9 arasındadır', () => {
    expect(penaltyPoints(OVER, 2)).toBe(0);
    expect(penaltyPoints(F.wageRule + F.penaltyStep * 1.01, 3)).toBe(6);
    expect(penaltyPoints(5, 3)).toBe(9);
    expect(penaltyPoints(OVER, 9)).toBe(9);
  });

  it('sezon devri: üçüncü aşımda kulüp yeni tabloya eksi puanla ve en altta başlar; kural kullanıcı ve YZ için aynıdır', () => {
    const g = newGame('ceza-tablo');
    const user = g.user.clubId;
    const rival = g.clubs.find((c) => c.comp === g.clubs[user]!.comp && c.id !== user)!.id;
    for (const id of [user, rival]) {
      g.clubs[id]!.fin.breach = 2;
      ledgerAt(g, id, OVER);
    }
    rolloverFinance(g);
    scheduleFixtures(g);
    expect(g.clubs[user]!.fin).toMatchObject({ breach: 3, ban: 1, points: 3, warned: true });
    expect(g.clubs[rival]!.fin).toMatchObject({ breach: 3, ban: 1, points: 3, warned: true });
    const table = g.comps[g.clubs[user]!.comp]!.table;
    expect(table.slice(-2).map((r) => r.club).sort((a, b) => a - b)).toEqual([user, rival].sort((a, b) => a - b));
    expect(table.map((r) => r.pts).filter((pts) => pts !== 0)).toEqual([-3, -3]);
    expect(stateProblems(g)).toEqual([]);
    const row = runQuery(g, 'table', {}).rows.find((r) => r.club.id === user)!;
    expect(row).toMatchObject({ pts: -3, ded: 3 });
    expect(runQuery(g, 'finance').penalty).toMatchObject({ breach: 3, ban: 1, points: 3, next: PENALTY.points });
  });

  it('ceza iletisi: ilk aşım uyarı ve sıradaki basamak, ikinci yasak, üçüncü puan; ülkedeki öbür kulübün cezası haber olur', () => {
    const keys = (breach: number, rivalBreach = 0) => {
      const g = newGame('ceza-ileti');
      const user = g.clubs[g.user.clubId]!;
      const rival = g.clubs.find((c) => c.nation === user.nation && c !== user)!;
      user.fin.breach = breach;
      rival.fin.breach = rivalBreach;
      ledgerAt(g, user.id, OVER);
      if (rivalBreach > 0) ledgerAt(g, rival.id, OVER);
      startSeason(g);
      return { inbox: g.inbox.map((i) => i.key).filter((k) => k.startsWith('inbox.penalty') || k === 'inbox.wageRule'), news: g.news.map((n) => n.key).filter((k) => k.startsWith('news.penalty')) };
    };
    expect(keys(0)).toEqual({ inbox: ['inbox.wageRule'], news: [] });
    expect(keys(1, 1)).toEqual({ inbox: ['inbox.penaltyBan'], news: ['news.penaltyBan'] });
    expect(keys(2, 2)).toEqual({ inbox: ['inbox.penaltyPoints'], news: ['news.penaltyPoints'] });
  });

  it('kuralı aşmadan krizle yasaklanan rakibin haberi nedeni doğru yazar', () => {
    const g = newGame('kriz-haber');
    const user = g.clubs[g.user.clubId]!;
    const rival = g.clubs.find((c) => c.nation === user.nation && c !== user)!;
    Object.assign(rival.fin, { ban: 1, breach: 0, points: 0, stress: 2 });
    penaltyNews(g, 0);
    expect(g.news.filter((n) => n.key.startsWith('news.penalty')).map((n) => n.key)).toEqual(['news.penaltyCrisis']);
  });
});

describe('transfer yasağı', () => {
  it('kullanıcı: bonservis ve kiralık kapalı, serbest oyuncu açık; dönem kapanınca biter', () => {
    const g = newGame('yasak');
    const club = g.clubs[g.user.clubId]!;
    club.fin.transferBudget = 1_000_000_000;
    g.transfers.window = 1;
    const target = g.players.find((p) => p.clubId !== null && p.clubId !== club.id && !p.loan && ownerOf(p) !== null)!;
    club.fin.ban = 1;
    expect(reason(() => makeOffer(g, target.id, { kind: 'transfer', terms: { fee: target.value } }))).toBe('transferBan');
    expect(reason(() => makeOffer(g, target.id, { kind: 'loan', terms: { share: 100 } }))).toBe('transferBan');
    expect(runQuery(g, 'player', { id: target.id }).deal.blocks).toContain('transferBan');
    const free = g.players.filter((p) => p.clubId === null);
    expect(free.some((p) => reason(() => makeOffer(g, p.id)) === null)).toBe(true);
    closePenaltyWindow(g);
    expect(club.fin.ban).toBe(0);
    expect(reason(() => makeOffer(g, target.id, { kind: 'transfer', terms: { fee: target.value } }))).not.toBe('transferBan');
  });

  it('YZ: yasaklı kulüplerin hiçbiri yaz dönemi boyunca bedelli ya da kiralık oyuncu almaz, serbest oyuncu ve satış sürer; dönem kapanınca yasak biter', () => {
    // İlk yaz bonservisli geçiş olmaz (kadrolar güncel): ikinci yaza kadar oynanır.
    const g = newWorldGame('yasak-yz', 0, [0, 1]);
    playUntilSeason(g, g.season + 1);
    const banned = new Set(g.clubs.filter((c) => c.id !== g.user.clubId && c.id % 2 === 0).map((c) => c.id));
    for (const id of banned) {
      const club = g.clubs[id]!;
      club.fin.ban = 1;
      expect(spendableNow(g, club)).toBe(0);
      expect(canPay(g, club, cashDeal(0))).toBe(false);
    }
    const from = g.today;
    let sold = 0;
    let bought = 0;
    let others = 0;
    while (g.transfers.window !== 0) play(g, 1);
    for (const p of g.players) for (const d of p.deals) {
      if (d.day <= from) continue;
      if (d.from !== null && banned.has(d.from)) sold++;
      if (d.to === null || d.from === null || (d.kind !== 'transfer' && d.kind !== 'loan')) continue;
      if (banned.has(d.to)) bought++;
      else others++;
    }
    expect(bought).toBe(0);
    expect(others).toBeGreaterThan(0);
    expect(sold).toBeGreaterThan(0);
    for (const id of banned) expect(g.clubs[id]!.fin.ban).toBe(0);
  }, 60000);
});

describe('önceden uyarı', () => {
  it('ara dönemdeki tahmin sezon sonunun gerçek oranına yakındır', () => {
    const g = newGame('tahmin');
    while (g.transfers.window !== 2) play(g, 1);
    const guess = g.clubs.map((c) => ratioForecast(g, c).ratio);
    const season = g.season;
    let real: number[] = [];
    while (g.season === season) {
      real = g.clubs.map((c) => wageRatio(c.fin.ledger));
      play(g, 1);
    }
    const miss = guess.map((x, i) => Math.abs(x - real[i]!)).sort((a, b) => a - b);
    expect(miss[Math.floor(miss.length / 2)]!).toBeLessThan(0.05);
    expect(miss[Math.floor(miss.length * 0.9)]!).toBeLessThan(0.12);
  }, 120000);

  it('tahmin yılın her ayında tutar: ikinci sezonun ilk ayında, ilk iç saha maçından önce ve ödül ödendikten sonra', () => {
    const g = newGame('tahmin-ay');
    // İlk sezonun ilk ayı: henüz yayın geliri yokken de tahmin gerçekçidir.
    while (g.today < fromYmd(g.season, 7, 25)) play(g, 1);
    const early = g.clubs.map((c) => ratioForecast(g, c).ratio);
    playUntilSeason(g, g.season + 1);
    const season = g.season;
    const checks = [[7, 2], [8, 10], [11, 20], [15, 2], [18, 10]] as const;
    const seen: number[][] = [];
    let real: number[] = [];
    for (const [month, day] of checks) {
      while (g.today < fromYmd(season + (month > 12 ? 1 : 0), month > 12 ? month - 12 : month, day)) play(g, 1);
      seen.push(g.clubs.map((c) => ratioForecast(g, c).ratio));
    }
    // 10 Haziran: aylık ödemeler ve lig ödülü tamam; tahmin defterin kendisidir.
    seen[4]!.forEach((ratio, i) => expect(ratio).toBeCloseTo(wageRatio(g.clubs[i]!.fin.ledger), 6));
    while (g.season === season) {
      real = g.clubs.map((c) => wageRatio(c.fin.ledger));
      play(g, 1);
    }
    const mid = (list: readonly number[]) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)]!;
    seen.forEach((guess, k) => {
      const miss = guess.map((x, i) => x - real[i]!);
      expect(Math.abs(mid(miss)), `sapma ${k}`).toBeLessThan(0.06);
      expect(mid(miss.map(Math.abs)), `hata ${k}`).toBeLessThan(0.08);
    });
    expect(mid(early)).toBeGreaterThan(mid(real) - 0.12);
    expect(mid(early)).toBeLessThan(mid(real) + 0.12);
  }, 120000);

  it('ilk maçtan önce beklenen ödül kulübün itibar sırasıyla ölçülür, kimlik sırasıyla değil; maç oynanınca tablo geçerlidir', () => {
    const g = newGame('tahmin-odul');
    const comp = g.comps[g.clubs[g.user.clubId]!.comp]!;
    const last = g.clubs[Math.max(...comp.clubs)]!;
    const low = prizeShareOf(g, last);
    last.rep = Math.max(...comp.clubs.map((id) => g.clubs[id]!.rep)) + 100;
    const top = prizeShareOf(g, last);
    expect(top).toBeGreaterThan(low);
    for (const id of comp.clubs) if (id !== last.id) expect(prizeShareOf(g, g.clubs[id]!)).toBeLessThan(top);
    const total = comp.clubs.reduce((n, id) => n + prizeShareOf(g, g.clubs[id]!), 0);
    comp.table = [...comp.table.filter((r) => r.club !== last.id), comp.table.find((r) => r.club === last.id)!];
    comp.table[0]!.p = 1;
    expect(prizeShareOf(g, last)).toBeLessThan(top);
    expect(comp.clubs.reduce((n, id) => n + prizeShareOf(g, g.clubs[id]!), 0)).toBe(total);
  });

  it('gidiş sınırı aşıyorsa sıradaki basamağı ve gereken maaş azalmasını yazar; o kadar azalırsa sınırda kalır; aşmıyorsa susar', () => {
    const g = newGame('risk');
    const club = g.clubs[g.user.clubId]!;
    penaltyRisk(g);
    expect(g.inbox.some((i) => i.key.startsWith('inbox.penaltyRisk'))).toBe(false);
    const own = g.players.filter((p) => p.clubId === club.id && p.contract);
    for (const p of own) p.contract!.wage *= 4;
    const { ratio, cut } = ratioForecast(g, club);
    expect(ratio).toBeGreaterThan(F.wageRule);
    for (const [breach, key] of [[0, 'inbox.penaltyRisk1'], [1, 'inbox.penaltyRisk2'], [2, 'inbox.penaltyRisk3'], [5, 'inbox.penaltyRisk3']] as const) {
      club.fin.breach = breach;
      penaltyRisk(g);
      const item = g.inbox[g.inbox.length - 1]!;
      expect(item.key).toBe(key);
      expect(item.params.amount).toBe(cut);
    }
    let rest = cut;
    for (const p of own) {
      const less = Math.min(rest, p.contract!.wage);
      p.contract!.wage -= less;
      rest -= less;
    }
    expect(rest).toBe(0);
    expect(ratioForecast(g, club).ratio).toBeLessThanOrEqual(F.wageRule + 0.002);
    expect(ratioForecast(g, club).cut).toBeLessThan(cut * 0.02);
  });
});
