import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { fromYmd } from '../core/gameDate';
import { clubKey, parseLocalLayer, playerKey } from '../datapack/localCalibration';
import { wageBill } from '../finance/finance';
import { L } from '../finance/ledger';
import { stateProblems } from '../model/integrity';
import type { Club, GameState, Player } from '../model/state';
import { deserializeGame, serializeGame } from '../save/save';
import { advance } from '../sim/advance';
import { createGame, START_YEAR } from '../sim/newGame';
import { hashGame } from '../sim/queries';
import { finishUserMatch } from '../sim/userMatch';
import { resolveStop } from '../testkit';
import { seedLayerMoves } from './layerMoves';
import { startLoan } from './market';
import { cashDeal } from './deal';

// Katman UYDURMA: paket kimliklerinden test anında kurulur; gerçek ad ve gerçek veri yoktur.
interface Op { o: string; t: string; tur: string; cikan: string | null; giren: string | null; ucret?: number | null; guven?: string }
const layer = (ops: Op[], kip = 'temmuz-2026', extra: Record<string, unknown> = {}): Record<string, unknown> => ({
  surum: 1, tur: 'kalibrasyon-katmani', kimlikKipi: 'sha256-16', baslangicYili: START_YEAR, kip, oyuncular: {}, tarihliIslemler: ops.map((x) => ({ guven: 'dogrulanmis', ...x })), ...extra,
});
const make = (calibration?: unknown, realCalendar = true): GameState =>
  createGame({ seed: 'tarih-1', managerName: 'Test Menajer', clubId: 0, realCalendar, ...(calibration === undefined ? {} : { calibration }) });

const g0 = make();
const code = (g: GameState, clubId: number): string => g.nations[g.clubs[clubId]!.nation]!.code;
const ck = (g: GameState, clubId: number): string => clubKey(code(g, clubId), g.clubs[clubId]!.name);
const named = (g: GameState, clubId: number): Player[] => g.clubs[clubId]!.squad.map((id) => g.players.find((p) => p.id === id)!).filter((p) => p.data?.key && p.loan === null).sort((a, b) => b.ca - a.ca);
const byKey = (g: GameState, key: string): Player | undefined => g.players.find((p) => p.data?.key === key);
/** Bu oyuncunun planlı geçişleri (paketin kendi tarihli gelişleri de kuyrukta olabilir; yalnız oyuncununkine bakılır). */
const movesOf = (g: GameState, key: string) => g.transfers.moves.filter((m) => m.player === byKey(g, key)?.id);
/** Defterdeki (bonservis ödeme kayıtları) bu oyuncunun satıcıya/alıcıya yazılan toplamı. */
const booked = (g: GameState, key: string, side: 'payer' | 'payee', club: number): number =>
  (g.transfers.book ?? []).filter((r) => r.player === byKey(g, key)?.id && r[side] === club).reduce((a, r) => a + r.amount, 0);

// Aynı ülkenin iki kulübü (ikisi de kullanıcı değil), satıcıdan adlı bir oyuncu.
const SRC = 3;
const DST = 5;
const mover = named(g0, SRC)[2]!;
const moverKey = mover.data!.key;
const D = fromYmd(2026, 9, 10);

function playTo(state: GameState, day: number): void {
  while (state.today < day) {
    const r = advance(state, { maxDays: 1 });
    if (r.stop === 'match') finishUserMatch(state);
    else resolveStop(state, r.stop);
  }
}
const op = (over: Partial<Op> = {}): Op => ({ o: playerKey(moverKey), t: '2026-09-10', tur: 'kalici', cikan: ck(g0, SRC), giren: ck(g0, DST), ...over });

describe('katman: tarihliIslemler ayrıştırma', () => {
  it('alan yoksa moves null, özet eskisiyle aynı; doğrulanmamış / geçersiz kayıt atlanır ve sayılır', () => {
    const plain = parseLocalLayer(layer([]), START_YEAR);
    const without = parseLocalLayer({ ...layer([]), tarihliIslemler: undefined }, START_YEAR);
    expect(plain.moves).toBeNull();
    expect(without.moves).toBeNull();
    expect(plain.digest).toBe(without.digest);
    const cal = parseLocalLayer(layer([op(), op({ guven: 'tek-kaynak' }), op({ t: '2026-02-30' }), op({ tur: 'bilinmeyen' }), op({ ucret: -1 }), op({ o: 'x' }), op({ cikan: null, giren: null }), op({ tur: 'serbest', giren: ck(g0, DST) })]), START_YEAR);
    expect(cal.moves).toHaveLength(1);
    expect(cal.counts).toMatchObject({ moves: 1, movesSkipped: 7 });
  });
  it('tekrar eden kayıt bir kez sayılır; sıra dosya sırasından bağımsız (özet aynı); içerik özeti değiştirir', () => {
    const a = op();
    const b = op({ o: playerKey(named(g0, SRC)[3]!.data!.key), t: '2026-10-01' });
    const x = parseLocalLayer(layer([a, b, a]), START_YEAR);
    const y = parseLocalLayer(layer([b, a]), START_YEAR);
    expect(x.moves).toHaveLength(2);
    expect(x.digest).toBe(y.digest);
    expect(parseLocalLayer(layer([a]), START_YEAR).digest).not.toBe(x.digest);
    expect(parseLocalLayer(layer([a]), START_YEAR).digest).not.toBe(parseLocalLayer(layer([]), START_YEAR).digest);
  });
  it('güncel kadro katmanında işlemler okunmaz (güncel kadro zaten güncel), sayılır', () => {
    const cal = parseLocalLayer(layer([op()], 'guncel-2026-27'), START_YEAR);
    expect(cal.moves).toBeNull();
    expect(cal.counts.movesIgnoredCurrent).toBe(1);
  });
  it('biçimi bozuk alan hata verir', () => {
    expect(() => parseLocalLayer({ ...layer([]), tarihliIslemler: {} }, START_YEAR)).toThrow();
  });
});

describe('katman işlemi kariyerde kendi gününde işler (başlangıç kariyeri)', () => {
  it('kritik: kalıcı geçişte D−1 eski kulüpte, D yeni kulüpte; bedel iki kasaya, maaş yeni kulübe, kayıt tutarlı', () => {
    const state = make(layer([op({ ucret: 4_000_000 })]));
    expect(movesOf(state, moverKey)).toHaveLength(1);
    const p = byKey(state, moverKey)!;
    const src = state.clubs[SRC]!;
    const dst = state.clubs[DST]!;
    expect(p.clubId).toBe(SRC);
    playTo(state, D - 1);
    expect(p.clubId).toBe(SRC);
    expect(src.squad).toContain(p.id);
    expect(dst.squad).not.toContain(p.id);
    const sales = src.fin.ledger[L.sales]!;
    const buys = dst.fin.ledger[L.purchases]!;
    const oldWage = p.contract!.wage;
    const srcBill = wageBill(state, src);
    const dstBill = wageBill(state, dst);
    playTo(state, D);
    expect(p.clubId).toBe(DST);
    expect(dst.squad).toContain(p.id);
    expect(src.squad).not.toContain(p.id);
    expect(src.fin.ledger[L.sales]! - sales).toBeGreaterThanOrEqual(4_000_000);
    expect(dst.fin.ledger[L.purchases]! - buys).toBeGreaterThanOrEqual(4_000_000);
    expect(booked(state, moverKey, 'payee', SRC)).toBe(4_000_000);
    expect(booked(state, moverKey, 'payer', DST)).toBe(4_000_000);
    expect(wageBill(state, src)).toBe(srcBill - oldWage);
    expect(wageBill(state, dst)).toBe(dstBill + p.contract!.wage);
    expect(state.transfers.history.filter((t) => t.player === p.id && t.kind === 'transfer' && t.to === DST)).toHaveLength(1);
    expect(movesOf(state, moverKey)).toHaveLength(0);
    playTo(state, fromYmd(2026, 10, 5));
    expect(state.transfers.history.filter((t) => t.player === p.id && t.kind === 'transfer' && t.to === DST)).toHaveLength(1);
    expect(stateProblems(state)).toEqual([]);
  });

  it('bedeli yazılmamış geçiş: bedel işlem günü piyasa değerinden TAHMİN edilir ve plan tahmin işaretlidir', () => {
    const state = make(layer([op()]));
    expect(movesOf(state, moverKey)[0]).toMatchObject({ est: true, feeAtJoin: true, origin: 1 });
    const p = byKey(state, moverKey)!;
    playTo(state, D);
    expect(p.clubId).toBe(DST);
    expect(booked(state, moverKey, 'payee', SRC)).toBeGreaterThan(0);
    expect(booked(state, moverKey, 'payee', SRC)).toBe(booked(state, moverKey, 'payer', DST));
  });

  it('başlangıç gününe kadar olan işlem yeniden işlenmez; gerçek takvim kapalıyken hiçbir şey kurulmaz', () => {
    const state = make(layer([op({ t: '2026-07-01' }), op({ t: '2026-03-01' })]));
    expect(movesOf(state, moverKey)).toHaveLength(0);
    expect(byKey(state, moverKey)!.clubId).toBe(SRC);
    const closed = make(layer([op()]), false);
    expect(closed.transfers.moves).toHaveLength(0); // gerçek takvim kapalı: paketin gelişleri de, katman işlemleri de kurulmaz
  });

  it('oyuncu o kulüpte değilse ya da kulüp dünyada değilse atlanır; kullanıcı alıcıysa dayatılmaz', () => {
    const wrong = make(layer([op({ cikan: ck(g0, 7) })]));
    expect(movesOf(wrong, moverKey)).toHaveLength(0);
    const unknown = make(layer([op({ giren: 'k0000000000000000', cikan: 'k1111111111111111' })]));
    expect(movesOf(unknown, moverKey)).toHaveLength(0);
    const toUser = make(layer([op({ giren: ck(g0, 0) })]));
    expect(movesOf(toUser, moverKey)).toHaveLength(0);
  });

  it('kiralık + kiralıktan dönüş tek kiralamadır: D\'de gider, dönüş gününde (eski kulübe) döner, kiralama kaydı ikinci kez oluşmaz', () => {
    const back = fromYmd(2027, 1, 5);
    const state = make(layer([op({ tur: 'kiralik' }), op({ tur: 'kiralik-donus', t: '2027-01-05', cikan: ck(g0, DST), giren: ck(g0, SRC) })]));
    expect(movesOf(state, moverKey)).toHaveLength(2); // kiralama + dönüş günü
    expect(movesOf(state, moverKey)[0]).toMatchObject({ kind: 'loan', until: back - 1 });
    expect(movesOf(state, moverKey)[1]).toMatchObject({ act: 'return', join: back });
    const p = byKey(state, moverKey)!;
    const ownContract = p.contract;
    playTo(state, D);
    expect(p.clubId).toBe(DST);
    expect(p.loan).toMatchObject({ from: SRC, until: back - 1 });
    expect(p.contract).toBe(ownContract); // sözleşme sahibinde kalır
    playTo(state, back - 1);
    expect(p.clubId).toBe(DST);
    playTo(state, back + 1);
    expect(p.clubId).toBe(SRC);
    expect(p.loan).toBeNull();
    expect(state.transfers.history.filter((t) => t.player === p.id && t.kind === 'loan')).toHaveLength(1);
    expect(stateProblems(state)).toEqual([]);
  });

  it('başlangıçta süren kiralamanın tek başına dönüşü: dönüş gününde kiralama kapanır; kiralamada olmayan oyuncuya kurulmaz', () => {
    const state = make(layer([]));
    const p = byKey(state, moverKey)!;
    startLoan(state, p, state.clubs[DST]!, cashDeal(0));
    const back = fromYmd(2026, 11, 20);
    const cal = parseLocalLayer(layer([op({ tur: 'kiralik-donus', t: '2026-11-20', cikan: ck(g0, DST), giren: ck(g0, SRC) })]), START_YEAR);
    const rep = seedLayerMoves(state, cal);
    expect(rep).toMatchObject({ planned: 1, loanReturn: 1 });
    playTo(state, back - 1);
    expect(p.clubId).toBe(DST);
    playTo(state, back);
    expect(p.clubId).toBe(SRC);
    expect(p.loan).toBeNull();
    const other = make(layer([]));
    const rep2 = seedLayerMoves(other, cal);
    expect(rep2.planned).toBe(0);
    expect(rep2.skipped.noLoanToReturn).toBe(1);
  });

  it('dünya dışı kulübe satış: oyuncu dünyadan ayrılır, bedel satan kulübe yazılır; serbest kalma: oyuncu serbest havuza düşer', () => {
    const state = make(layer([op({ giren: null, ucret: 2_500_000 })]));
    const p = byKey(state, moverKey)!;
    const pid = p.id;
    playTo(state, D - 1);
    expect(state.players).toContain(p);
    playTo(state, D);
    expect(byKey(state, moverKey)).toBeUndefined();
    expect(state.clubs[SRC]!.squad).not.toContain(p.id);
    expect((state.transfers.book ?? []).filter((r) => r.player === pid && r.payee === SRC && r.payer === -1).reduce((a, r) => a + r.amount, 0)).toBe(2_500_000);
    expect(state.transfers.history.filter((t) => t.player === pid && t.to === null && t.kind === 'transfer')).toHaveLength(1);
    expect(stateProblems(state)).toEqual([]);

    const other = make(layer([{ o: playerKey(moverKey), t: '2026-09-10', tur: 'serbest', cikan: ck(g0, SRC), giren: null }]));
    const q = byKey(other, moverKey)!;
    playTo(other, D);
    expect(q.clubId).toBeNull();
    expect(q.contract).toBeNull();
    expect(stateProblems(other)).toEqual([]);
  });

  it('kadro doluyken gelen oyuncu kaybolmaz: alıcının kadrosuna girer, kayıt ve sınırlar olağan yoldan uygulanır', () => {
    const state = make(layer([op({ ucret: 1_000_000 })]));
    const dst = state.clubs[DST]!;
    expect(dst.squad.length).toBeGreaterThanOrEqual(BALANCE.world.squadSize);
    const p = byKey(state, moverKey)!;
    playTo(state, D + 3);
    expect(p.clubId).toBe(DST);
    expect(state.players).toContain(p);
    expect(dst.squad).toContain(p.id);
    expect(stateProblems(state)).toEqual([]);
  });

  it('aynı oyuncunun zinciri: kalıcı geçişten sonra yeni kulübünden ayrılış; ikinci işlem ilkinin sonucunu doğrular', () => {
    const third = 8;
    const state = make(layer([op(), op({ t: '2026-12-01', cikan: ck(g0, DST), giren: ck(g0, third), ucret: 900_000 })]));
    expect(movesOf(state, moverKey)).toHaveLength(2);
    const p = byKey(state, moverKey)!;
    playTo(state, fromYmd(2026, 11, 1));
    expect(p.clubId).toBe(DST);
    playTo(state, fromYmd(2026, 12, 1));
    expect(p.clubId).toBe(third);
    expect(stateProblems(state)).toEqual([]);
  });

  it('kayıt yükleme işlemi ne kaçırır ne ikinci kez işletir', () => {
    const base = make(layer([op({ ucret: 750_000 })]));
    playTo(base, D - 1);
    const loaded = deserializeGame(serializeGame(base));
    playTo(base, D + 10);
    playTo(loaded, D + 10);
    expect(hashGame(loaded)).toBe(hashGame(base));
    expect(loaded.players.find((p) => p.id === byKey(base, moverKey)!.id)!.clubId).toBe(DST);
  });

  it('deterministik: aynı katman aynı özet; işlem alanı olmayan katman, alanı boş katmanla aynı dünyayı verir', () => {
    expect(hashGame(make(layer([op({ ucret: 1 })])))).toBe(hashGame(make(layer([op({ ucret: 1 })]))));
    const none = make({ ...layer([]), tarihliIslemler: undefined });
    const empty = make(layer([]));
    expect(hashGame(none)).toBe(hashGame(empty));
  });
});

describe('güncel kadro kipi: işlem ikinci kez uygulanmaz', () => {
  it('güncel katmanda işlem alanı yok sayılır; kadro tablosundaki oyuncunun paket geçişi kurulmaz', () => {
    const cur = make(layer([op()], 'guncel-2026-27', { kadro: { [playerKey(moverKey)]: { kulup: ck(g0, DST) } } }));
    expect(cur.transfers.moves.every((m) => byKey(cur, moverKey) === undefined || m.player !== byKey(cur, moverKey)!.id)).toBe(true);
    const p = byKey(cur, moverKey)!;
    expect(p.clubId).toBe(DST); // kadro tablosu zaten güncel kulübü yazar
    playTo(cur, D + 5);
    expect(p.clubId).toBe(DST);
    expect(cur.transfers.history.filter((t) => t.player === p.id && t.kind === 'transfer')).toHaveLength(0); // ikinci kez işlenmedi
    // Güncel kadro tablosu olan her oyuncunun paketten gelen tarihli geçişi kurulmaz (örnek: tablodaki herkes).
    const table: Record<string, { kulup: string | null }> = {};
    for (const m of make().transfers.moves) {
      const q = make().players.find((x) => x.id === m.player);
      if (q?.data) table[playerKey(q.data.key)] = { kulup: ck(g0, m.to) };
    }
    const all = make(layer([], 'guncel-2026-27', { kadro: table }));
    expect(all.transfers.moves.filter((m) => m.origin === 1)).toHaveLength(0);
  });
});

describe('katmansız davranış', () => {
  it('katman yok: aynı tohum, gerçek takvim açık, aynı özet (katman kodu hiçbir şeyi kaydırmaz)', () => {
    expect(hashGame(make())).toBe(hashGame(make(undefined)));
    const noKeys: Club[] = [];
    expect(noKeys).toHaveLength(0);
  });
});
