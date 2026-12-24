import { describe, expect, it } from 'vitest';
import { makeOffer } from '../index';
import type { GameState, Player } from '../model/state';
import { ratingAt } from '../player/rating';
import { newGame } from '../testkit';
import { cashDeal } from '../transfer/deal';
import { ROLES } from '../tactics/roles';
import { ownerOf } from '../transfer/owner';
import { replacementReadiness } from '../transfer/readiness';
import { squadOf } from '../world/lookup';
import { toOverall } from './common';
import { intlView } from './intl';
import { offersView } from './money';
import { playerView } from './squad';

/** Az tanınan (gücü aralıkla gösterilen) başka kulüp oyuncusu. */
function foggy(g: GameState): Player {
  return g.players.find((p) => {
    if (ownerOf(p) === null || ownerOf(p) === g.user.clubId || p.loan !== null) return false;
    const v = playerView(g, p.id);
    return v.ovrHi > v.ovr;
  })!;
}

describe('güç gösterimi: aralık her ekranda aralıktır', () => {
  it('giden teklifte ve anlaşılmış geçişte oyuncu ekranındaki aralık taşınır', () => {
    const g = newGame('aralik');
    const p = foggy(g);
    const shown = playerView(g, p.id);
    Object.assign(g.clubs[g.user.clubId]!.fin, { balance: 1e9, transferBudget: 1e9, wageBudget: 1e9 });
    makeOffer(g, p.id, p.value);
    const row = offersView(g).outgoing.find((o) => o.player === p.id)!;
    expect([row.ovr, row.ovrHi]).toEqual([shown.ovr, shown.ovrHi]);
    g.transfers.moves.push({
      id: 1, player: p.id, from: p.clubId!, to: g.user.clubId, kind: 'transfer', agreed: g.today, join: g.today + 5, eligible: g.today + 5,
      deal: cashDeal(0), terms: null, feeAtJoin: false, until: 0, est: false, origin: 0,
    } as unknown as GameState['transfers']['moves'][number]);
    const move = offersView(g).planned.find((m) => m.player === p.id)!;
    expect([move.ovr, move.ovrHi]).toEqual([shown.ovr, shown.ovrHi]);
  });

  it('oyuncu ekranında mevki ve rol gücünün üst ucu 99\'u aşmaz, alt uçtan küçük olmaz; kendi oyuncusunda tek sayıdır', () => {
    const g = newGame('aralik-tavan');
    const best = [...g.players].sort((a, b) => b.ca - a.ca || a.id - b.id).slice(0, 30);
    // Rol uyumu genel güçten yüksek, ölçeğin tepesinde, az tanınan oyuncu: rolün kilit özellikleri gerisinden belirgin iyi.
    const top = best.find((p) => ownerOf(p) !== g.user.clubId && playerView(g, p.id).ovrHi > playerView(g, p.id).ovr)!;
    const role = playerView(g, top.id).roleFits[0]!.role;
    const keys = ROLES.find((r) => r.key === role)!.keyAttrs;
    top.attrs = top.attrs.map((_, i) => (keys.includes(i) ? 190 : 150));
    top.known = 0;
    let capped = 0;
    for (const p of best) {
      const v = playerView(g, p.id);
      const width = v.ovrHi - v.ovr;
      const pairs = [...v.posOvr.map((lo, i) => [lo, v.posOvrHi[i]!]), ...v.roleFits.map((r) => [r.fit, r.hi])];
      for (const [lo, hi] of pairs) {
        expect(hi).toBe(Math.min(99, lo! + width));
        if (lo! + width > 99) capped++;
      }
    }
    expect(capped).toBeGreaterThan(0);
    for (const p of squadOf(g, g.clubs[g.user.clubId]!)) {
      const v = playerView(g, p.id);
      expect(v.posOvrHi).toEqual(v.posOvr);
      for (const r of v.roleFits) expect(r.hi).toBe(r.fit);
    }
  });

  it('milli takım kadrosunda az tanınan oyuncu aralıkla, kendi oyuncusu tek sayıyla görünür', () => {
    const g = newGame('aralik-milli');
    const rows = intlView(g).squad;
    expect(rows.some((r) => r.ovrHi > r.ovr)).toBe(true);
    for (const r of rows) {
      const v = playerView(g, r.id);
      expect([r.ovr, r.ovrHi]).toEqual([v.ovr, v.ovrHi]);
      if (r.mine) expect(r.ovrHi).toBe(r.ovr);
    }
  });

  it('gelen teklifte "yerine kim oynar" gücü 11\'deki mevkinin gücüdür ve mevkisi görünümde yazar', () => {
    const g = newGame('aralik-gelen');
    const club = g.clubs[g.user.clubId]!;
    const p = squadOf(g, club).find((x) => x.loan === null && replacementReadiness(g, club, x).starter)!;
    const buyer = g.clubs.find((c) => c.id !== club.id)!;
    g.transfers.offers.push({
      id: g.transfers.nextOfferId++, kind: 'transfer', player: p.id, from: buyer.id, to: club.id, terms: cashDeal(p.value), contract: null,
      counter: null, talks: null, rivals: [], rounds: 0, status: 'pending', day: g.today, expires: g.today + 7,
    } as unknown as GameState['transfers']['offers'][number]);
    const offer = offersView(g).incoming.find((o) => o.player === p.id)!;
    expect(offer.ovrHi).toBe(offer.ovr);
    expect(offer.cover!.starter).toBe(true);
    expect(offer.cover!.ovr).toBe(toOverall(ratingAt(p.attrs, p.pos, offer.cover!.pos)));
  });
});
