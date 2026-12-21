import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { COLLAPSE, offerStage, STAGE } from '../career/pressDesk';
import { wageBill } from '../finance/finance';
import { L } from '../finance/ledger';
import { H } from '../model/attrs';
import { EngineError } from '../model/errors';
import { stateProblems } from '../model/integrity';
import type { ContractTerms, GameState, Offer, Player } from '../model/state';
import { advance } from '../sim/advance';
import { newGame } from '../testkit';
import { squadOf } from '../world/lookup';
import { reservationFor, standardTerms } from './contract';
import { askingPrice } from './market';
import { aiMedicalFails, MED_FINDING, MED_FLAG, medicalReport } from './medical';
import { MED_CHOICE, makeOffer, medicalDecision, proposeContract } from './offers';

const M = BALANCE.transfer.medical;

const reasonOf = (fn: () => unknown): string => {
  try {
    fn();
  } catch (e) {
    if (e instanceof EngineError) return String(e.params.reason);
    throw e;
  }
  return '';
};

/** Kullanıcı en itibarlı kulüpte, bütçesi bol; hedef aynı ligde bir kulübün orta sırada oyuncusu. */
function setup(seed: string, pick = 8): { g: GameState; target: Player } {
  const probe = newGame(seed);
  const top = [...probe.clubs].sort((a, b) => b.rep - a.rep)[0]!;
  const g = newGame(seed, top.id);
  const club = g.clubs[top.id]!;
  club.fin.transferBudget = 50_000_000;
  club.fin.balance = 80_000_000;
  club.fin.wageBudget = wageBill(g, club) + 500_000;
  for (const p of squadOf(g, club)) p.nation = club.nation;
  const seller = g.clubs.find((c) => c.id !== top.id && c.comp === club.comp)!;
  const target = squadOf(g, seller).sort((a, b) => a.ca - b.ca || a.id - b.id)[pick]!;
  // Sağlam başlar: sakatlık yok, yakın geçmişte sakatlık yok, yatkınlık düşük.
  target.injury = null;
  target.back = 0;
  target.hidden[H.injuryProne] = 5;
  return { g, target };
}

function generous(g: GameState, player: Player): ContractTerms {
  const club = g.clubs[g.user.clubId]!;
  const base = standardTerms(g, player, club, 3);
  return { ...base, wage: reservationFor(g, player, club, base) * 2 };
}

/** Bedelde anlaşılmış teklif (satıcı bir günde yanıtlar). */
function agreed(g: GameState, target: Player): Offer {
  const offer = makeOffer(g, target.id, askingPrice(g, target) * 2);
  advance(g, { maxDays: 1 });
  expect(offer.status).toBe('agreed');
  return offer;
}

function money(g: GameState): number[] {
  const club = g.clubs[g.user.clubId]!;
  return [club.fin.balance, club.fin.transferBudget, club.fin.ledger[L.purchases]!];
}

describe('D10.2 — kullanıcının alımında sağlık kontrolü', () => {
  it('rapor sakatlıktan, yakın geçmişten ve yatkınlıktan nitel bulgu olarak çıkar; aynı durum aynı raporu verir', () => {
    const { g, target: p } = setup('t2-saglik');
    expect(medicalReport(g, p)).toEqual({ finding: MED_FINDING.clean, flags: 0 });
    p.back = g.today - 30;
    expect(medicalReport(g, p)).toEqual({ finding: MED_FINDING.minor, flags: MED_FLAG.recent });
    p.back = g.today - BALANCE.transfer.medicalUser.historyDays - 1;
    expect(medicalReport(g, p).finding).toBe(MED_FINDING.clean);
    p.injury = { kind: 1, until: g.today + M.doubtDays + 2 };
    expect(medicalReport(g, p)).toEqual({ finding: MED_FINDING.concern, flags: MED_FLAG.injured });
    p.injury = { kind: 1, until: g.today + M.failDays + 2 };
    expect(medicalReport(g, p).finding).toBe(MED_FINDING.fail);
    p.injury = null;
    p.hidden[H.injuryProne] = M.proneFrom;
    const r = medicalReport(g, p);
    expect(r.flags & MED_FLAG.prone).toBe(MED_FLAG.prone);
    // Yatkınlık sayı olarak değil, yalnızca bulgu olarak görünür.
    expect(Object.keys(r).sort()).toEqual(['finding', 'flags']);
    expect(medicalReport(g, p)).toEqual(r);
  });

  it('temiz muayene: şartlar uzlaşınca imza hemen olur', () => {
    const { g, target } = setup('t2-saglik');
    const offer = agreed(g, target);
    const answer = proposeContract(g, offer.id, generous(g, target));
    expect(answer.accepted).toBe(true);
    expect(offer.med).toBeUndefined();
    expect(target.clubId).toBe(g.user.clubId);
  });

  it('bulgu: imza kararı bekler, para el değiştirmez, haber zinciri muayene aşamasında; yine de imzalanabilir', () => {
    const { g, target } = setup('t2-saglik');
    const seller = target.clubId;
    const offer = agreed(g, target);
    target.injury = { kind: 1, until: g.today + M.doubtDays + 2 };
    const before = money(g);
    const answer = proposeContract(g, offer.id, generous(g, target));
    expect(answer).toMatchObject({ accepted: false, reason: 'medical' });
    expect(offer.status).toBe('agreed');
    expect(offer.med).toEqual([MED_FINDING.concern, MED_FLAG.injured, 0]);
    expect(target.clubId).toBe(seller);
    expect(money(g)).toEqual(before);
    expect(g.inbox.some((i) => i.key === 'inbox.medicalReport' && i.ref?.id === offer.id)).toBe(true);
    expect(offerStage(g, offer).stage).toBe(STAGE.medical);
    // Rapor açıkken sözleşme yeniden görüşülmez.
    expect(reasonOf(() => proposeContract(g, offer.id, generous(g, target)))).toBe('medicalPending');
    expect(medicalDecision(g, offer.id, MED_CHOICE.sign)).toBe('signed');
    expect(target.clubId).toBe(g.user.clubId);
    expect(offer.status).toBe('done');
    expect(offer.med).toBeUndefined();
    expect(g.clubs[g.user.clubId]!.fin.ledger[L.purchases]).toBe(before[2]! + offer.terms.fee);
    expect(offerStage(g, offer).stage).toBe(STAGE.signed);
    expect(stateProblems(g)).toEqual([]);
  });

  it('vazgeçme: teklif çekilir, oyuncu kalır, para el değiştirmez; haber "sağlık kontrolü" ile kapanır', () => {
    const { g, target } = setup('t2-saglik');
    const seller = target.clubId;
    const offer = agreed(g, target);
    target.injury = { kind: 1, until: g.today + M.failDays + 5 };
    const before = money(g);
    expect(proposeContract(g, offer.id, generous(g, target)).reason).toBe('medical');
    expect(offer.med![0]).toBe(MED_FINDING.fail);
    expect(medicalDecision(g, offer.id, MED_CHOICE.withdraw)).toBe('withdrawn');
    expect(offer.status).toBe('withdrawn');
    expect(target.clubId).toBe(seller);
    expect(money(g)).toEqual(before);
    expect(offerStage(g, offer)).toEqual({ stage: STAGE.collapsed, why: COLLAPSE.medical });
    expect(reasonOf(() => medicalDecision(g, offer.id, MED_CHOICE.sign))).toBe('offerState');
  });

  it('yeniden yapılandırma: bedelin payı forma başı ödemeye taşınır ya da satıcı reddeder; bir kez denenir', () => {
    let restructured = 0;
    let refused = 0;
    for (const pick of [4, 6, 8, 10, 12]) {
      const { g, target } = setup('t2-saglik', pick);
      const offer = agreed(g, target);
      target.injury = { kind: 1, until: g.today + M.doubtDays + 2 };
      expect(proposeContract(g, offer.id, generous(g, target)).reason).toBe('medical');
      const terms = { ...offer.terms };
      const before = money(g);
      const out = medicalDecision(g, offer.id, MED_CHOICE.restructure);
      const share = BALANCE.transfer.medicalUser.restructure[MED_FINDING.concern - 1]!;
      if (out === 'restructured') {
        restructured++;
        expect(offer.terms.fee + offer.terms.bonus).toBe(terms.fee + terms.bonus);
        expect(offer.terms.fee).toBeLessThan(terms.fee);
        // Pay para birimine yuvarlanır (roundMoney).
        expect(Math.abs(terms.fee - offer.terms.fee - terms.fee * share)).toBeLessThanOrEqual(terms.fee * share * 0.05);
        expect(target.clubId).toBe(g.user.clubId);
        expect(offer.status).toBe('done');
      } else {
        expect(out).toBe('refused');
        refused++;
        expect(offer.terms).toEqual(terms);
        expect(offer.med![2]).toBe(1);
        expect(money(g)).toEqual(before);
        expect(g.inbox.some((i) => i.key === 'inbox.medicalRestructureRefused')).toBe(true);
        expect(reasonOf(() => medicalDecision(g, offer.id, MED_CHOICE.restructure))).toBe('offerState');
        expect(medicalDecision(g, offer.id, MED_CHOICE.sign)).toBe('signed');
      }
    }
    expect(restructured + refused).toBe(5);
    expect(restructured).toBeGreaterThan(0);
  });

  it('YZ alımında sadeleştirilmiş muayene: temiz oyuncu geçer; uzun sakat oyuncu kalır ve haber olur', () => {
    const { g, target } = setup('t2-saglik');
    const buyer = g.clubs.find((c) => c.id !== g.user.clubId && c.id !== target.clubId)!;
    expect(aiMedicalFails(g, target, buyer)).toBe(false);
    target.injury = { kind: 1, until: g.today + M.failDays + 5 };
    const news = g.news.length;
    expect(aiMedicalFails(g, target, buyer)).toBe(true);
    expect(g.news.length).toBe(news + 1);
    expect(g.news[g.news.length - 1]!.key).toBe('news.medicalCollapsed');
  });
});
