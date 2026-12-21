/**
 * Bölüm 6 — sahibi yüklenmemiş kulüpten kiralık: oyuncu başlangıçta kiralayan kulüpte oynar ama transfer hakkı o
 * kulübe geçmez. Satılamaz, yenilenemez, serbest bırakılamaz; kiralama bitince dünyadan ayrılır. Satın alma opsiyonu
 * varsa bedel dünyadan çıkar (hiçbir yüklü kulüp tahsil etmez).
 */

import { describe, expect, it } from 'vitest';
import { fromYmd } from '../core/gameDate';
import { DEFAULT_PACK } from '../datapack/defaultPack';
import { packKeys, validatePack, type DataPack, type PackLoan, type PackSquadPlayer } from '../datapack/schema';
import { L } from '../finance/ledger';
import { EngineError } from '../model/errors';
import { stateProblems } from '../model/integrity';
import { EXTERNAL_OWNER, type GameState, type Player } from '../model/state';
import { createGame } from '../sim/newGame';
import { play } from '../testkit';
import { reservationFor, standardTerms } from '../transfer/contract';
import { contractClubOf, isExternalLoan, ownerOf } from '../transfer/market';
import { makeOffer, openRenewal, proposeContract, releaseOwnPlayer, setForLoan, setListed } from '../transfer/offers';
import { playerView } from '../views/squad';

const CLUB = 'Galatasaroy';
const clone = (): DataPack => JSON.parse(JSON.stringify(DEFAULT_PACK)) as DataPack;
const reasonOf = (fn: () => unknown): string => {
  try {
    fn();
  } catch (e) {
    if (e instanceof EngineError) return String(e.params.reason);
    throw e;
  }
  return '';
};

/** Kullanıcının kulübündeki bir paket oyuncusunu başlangıçta yürüyen kiralık yapar ve oyunu kurar. */
function borrowed(id: string, loan: Partial<PackLoan>): { g: GameState; player: Player; entry: PackSquadPlayer; pack: DataPack } {
  const pack = clone();
  pack.id = id;
  const teams = pack.nations[0]!.leagues[0]!.teams!;
  const index = teams.findIndex((t) => t.name === CLUB);
  // Gelişi ve kiralığı olmayan en güçlü oyuncu: kadro planına kesin girer (en alttakiler U19'da ya da kesilmiş başlayabilir).
  // Kulübün hemen her oyuncusunun federasyon sözleşme kaydı var (2026.12.3); kiralık kaydı tek başına sınansın diye kaldırılır.
  const entry = teams[index]!.players.filter((x) => !x.move && !x.loan && !x.left).sort((a, b) => (b.ovr ?? 0) - (a.ovr ?? 0))[0]!;
  delete entry.deal;
  const src = pack.sources!.find((s) => s.kind === 'federation')!.id;
  entry.loan = { until: 2027, src, date: '2026-06-20', ...loan };
  expect(() => validatePack(pack)).not.toThrow();
  const g = createGame({ seed: id, managerName: 'Test Menajer', clubId: index, pack });
  const player = g.players.find((x) => x.data?.key === packKeys(pack).get(entry))!;
  return { g, player, entry, pack };
}

describe('sahibi yüklenmemiş kulüpten kiralık', () => {
  // Öbür ülkenin kulübü: yalnızca Türkiye açıkken dünyada yoktur.
  const abroad = DEFAULT_PACK.nations[1]!.leagues[0]!.teams![0]!.name;

  it('başlangıçta kiralıktır: transfer hakkı kiralayan kulübe geçmez', () => {
    const { g, player } = borrowed('dis-kiralik', { owner: abroad, share: 60 });
    const club = g.clubs[g.user.clubId]!;
    expect(club.name).toBe(CLUB);
    expect(g.clubs.some((c) => c.name === abroad)).toBe(false);
    expect(player.clubId).toBe(club.id);
    expect(player.loan).toEqual({ from: EXTERNAL_OWNER, owner: abroad, until: fromYmd(2027, 6, 30), share: 60, option: 0 });
    expect(isExternalLoan(player)).toBe(true);
    expect(ownerOf(player)).toBeNull();
    expect(contractClubOf(player)).toBe(club.id);
    expect(player.contract!.end).toBeGreaterThanOrEqual(player.loan!.until);
    expect(stateProblems(g)).toEqual([]);
    // Kullanıcı onu kendi oyuncusu gibi satamaz, kiralayamaz, yenileyemez, bırakamaz; opsiyon yoksa satın da alamaz.
    expect(reasonOf(() => setListed(g, player.id, true))).toBe('onLoan');
    expect(reasonOf(() => setForLoan(g, player.id, true))).toBe('onLoan');
    expect(reasonOf(() => openRenewal(g, player.id))).toBe('onLoan');
    expect(reasonOf(() => releaseOwnPlayer(g, player.id))).toBe('onLoan');
    expect(reasonOf(() => makeOffer(g, player.id))).toBe('ownPlayer');
    const view = playerView(g, player.id);
    expect(view.loan).toMatchObject({ from: null, owner: abroad, share: 60, option: 0 });
  });

  it('sahibi adı bilinmeyen kiralık da kiralayan kulübün oyuncusu olmaz', () => {
    const { g, player } = borrowed('dis-kiralik-adsiz', {});
    expect(player.loan).toMatchObject({ from: EXTERNAL_OWNER, owner: null, share: 100 });
    expect(playerView(g, player.id).loan).toMatchObject({ from: null, owner: null });
    expect(stateProblems(g)).toEqual([]);
  });

  it('başka kulüp sahibi dünyada olmayan kiralığa teklif yapamaz (serbest oyuncu sayılmaz)', () => {
    const pack = clone();
    pack.id = 'dis-kiralik-rakip';
    const teams = pack.nations[0]!.leagues[0]!.teams!;
    const other = teams.find((t) => t.name !== CLUB)!;
    const entry = other.players.find((x) => !x.move && !x.loan)!;
    entry.loan = { owner: abroad, until: 2027, src: pack.sources!.find((s) => s.kind === 'federation')!.id, date: '2026-06-20' };
    const g = createGame({ seed: 'dis-kiralik-rakip', managerName: 'Test Menajer', clubId: teams.findIndex((t) => t.name === CLUB), pack });
    const player = g.players.find((x) => x.data?.key === packKeys(pack).get(entry))!;
    expect(player.loan?.from).toBe(EXTERNAL_OWNER);
    expect(reasonOf(() => makeOffer(g, player.id, 1_000))).toBe('onLoan');
    expect(reasonOf(() => makeOffer(g, player.id, { kind: 'loan' }))).toBe('onLoan');
    expect(reasonOf(() => makeOffer(g, player.id, { kind: 'pre' }))).toBe('onLoan');
  });

  it('kiralama bitince oyuncu sahibine döner: dünyadan ayrılır, kulüpte ve serbest havuzda kalmaz', () => {
    // Önkoşul (kullanıcı sezon boyunca kulüpte kalır: dönüş mesajı kulübün menajerine gider) tohum aranarak değil, kurulumla
    // sağlanır: yönetim güveni her hafta tavana çekilir, maç sonuçlarına bağlı kovulma senaryoyu bozmaz. Bu yüzden testin
    // özgün tohumu ('dis-kiralik-donus'; V3 kadrolarıyla orada kullanıcı kovuluyordu ve test '-1' tohumuna taşınmıştı) geri
    // geldi. Bu test yönetimin sabrını değil, kiralığın dönüşünü ölçer.
    const { g, player } = borrowed('dis-kiralik-donus', { owner: abroad });
    const club = g.clubs[g.user.clubId]!;
    const id = player.id;
    const name = `${player.first} ${player.last}`;
    const season = g.season + 1;
    while (g.season < season) {
      club.board.confidence = 100;
      play(g, 7);
    }
    expect(g.user.clubId).toBe(club.id);
    expect(g.players.some((p) => p.id === id)).toBe(false);
    expect(club.squad).not.toContain(id);
    expect(club.tactic.slots.some((s) => s.player === id) || club.tactic.bench.includes(id)).toBe(false);
    expect(g.transfers.history.find((t) => t.player === id)).toMatchObject({ kind: 'loanEnd', from: club.id, to: null, fee: 0, name });
    expect(g.inbox.some((i) => i.key === 'inbox.loanReturnedOwner' && i.params.club === abroad)).toBe(true);
    expect(stateProblems(g)).toEqual([]);
  });

  it('satın alma opsiyonu kullanılırsa bedel dünyadan çıkar ve oyuncu kulübün olur', () => {
    const { g, player } = borrowed('dis-kiralik-opsiyon', { owner: abroad, buy: 2_000_000, cur: 'EUR' });
    const club = g.clubs[g.user.clubId]!;
    const option = player.loan!.option;
    expect(option).toBeGreaterThan(0);
    club.fin.transferBudget = Math.max(club.fin.transferBudget, option * 2);
    club.fin.wageBudget *= 2;
    const offer = makeOffer(g, player.id);
    expect(offer).toMatchObject({ kind: 'transfer', status: 'agreed', to: null });
    expect(offer.terms.fee).toBe(option);
    const base = standardTerms(g, player, club, 3);
    const balances = g.clubs.map((c) => c.fin.balance);
    const spent = club.fin.ledger[L.purchases] ?? 0;
    const answer = proposeContract(g, offer.id, { ...base, wage: reservationFor(g, player, club, base) * 2 });
    expect(answer.accepted).toBe(true);
    expect(player.loan).toBeNull();
    expect(player.clubId).toBe(club.id);
    expect(club.squad).toContain(player.id);
    expect((club.fin.ledger[L.purchases] ?? 0) - spent).toBe(option);
    // Hiçbir yüklü kulüp bedeli tahsil etmez.
    g.clubs.forEach((c, i) => {
      if (c.id !== club.id) expect(c.fin.balance).toBe(balances[i]);
    });
    expect(g.transfers.history.at(-1)).toMatchObject({ player: player.id, kind: 'transfer', from: null, to: club.id, fee: option });
    expect(stateProblems(g)).toEqual([]);
    // Artık kulübün kendi oyuncusudur.
    expect(reasonOf(() => setListed(g, player.id, true))).toBe('');
  });
});
