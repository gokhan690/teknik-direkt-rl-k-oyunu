/**
 * C13 – yönetim sezon başı hedeflerini (lig, kıta kupası, maaş bütçesi) ayrı ayrı değerlendirir ve güven
 * değişiminin gerekçesini yazar. Senaryo oyunun kendi akışıyla (altı ülkeli dünya, tam bir sezon) oynanır.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { continentalCupOf, isContinental } from '../comp/cup';
import { wageBill, wageRatio } from '../finance/finance';
import { stateProblems } from '../model/integrity';
import { MAX_BOARD_NOTES, type BoardNote, type GameState } from '../model/state';
import { deserializeGame, serializeGame } from '../save/save';
import { advance } from '../sim/advance';
import { runQuery } from '../sim/queries';
import { newWorldGame, resolveStop } from '../testkit';
import { BOARD_NOTE, BUDGET, budgetResult, europeGoal, europeOut, europeReached, europeResult, logBoard, stageCode, STAGE_WINNER } from './board';
import { boardMonth } from './managers';

const B = BALANCE.board;
const clone = (state: GameState): GameState => JSON.parse(JSON.stringify(state)) as GameState;
const review = (state: GameState) => state.inbox.filter((x) => x.key === 'inbox.boardReview');

interface Run {
  /** Sezon başı (ilk gün). */
  start: GameState;
  /** Son lig maçından önce alınan kopya. */
  late: GameState;
  /** Sezon sonu durağında (sezon arşivlendi, yenisi başlamadı). */
  end: GameState;
  /** Yeni sezonun ilk ayının sonunda. */
  next: GameState;
}

/** Kullanıcının sezonunu oynar; durakları kopyalar. */
function playSeason(seed: string, clubId: number): Run {
  const state = newWorldGame(seed, clubId, [0, 1, 2, 3, 4, 5], [0]);
  const start = clone(state);
  const season = state.season;
  let late: GameState | null = null;
  let end: GameState | null = null;
  for (let guard = 0; guard < 4000 && state.season === season; guard++) {
    const result = advance(state, { maxDays: 1 });
    if (late === null) {
      const left = state.fixtures.filter((f) => !f.played && f.cup < 0 && (f.home === clubId || f.away === clubId)).length;
      if (left === 1 && result.stop === 'match') late = clone(state);
    }
    if (result.stop === 'seasonEnd') end = clone(state);
    resolveStop(state, result.stop);
  }
  for (let guard = 0; guard < 40 && state.today < end!.today + 45; guard++) resolveStop(state, advance(state, { maxDays: 5 }).stop);
  return { start, late: late!, end: end!, next: state };
}

/** Sezonun kalanını (sezon sonu durağına kadar) oynar. */
function finish(state: GameState): GameState {
  for (let guard = 0; guard < 200; guard++) {
    const result = advance(state, { maxDays: 1 });
    if (result.stop === 'seasonEnd') return state;
    resolveStop(state, result.stop);
  }
  throw new Error('sezon bitmedi');
}

describe('C13 yönetim: hedefler ayrı ayrı değerlendirilir, güvenin gerekçesi yazılır', () => {
  let run: Run;
  beforeAll(() => {
    // Tohum eskiden Avrupa sonucunun hedeften ayrıştığı bir sezon verdiği için seçilmişti; V4'te önkoşul aşağıda kurulur.
    // Veri 2026.12.4 (V3: 54 özellik, kulüp/rol tahmini düzeltmesi): `yonetim-1`…`12` içinde kulüp 0'ın hedefi hep
    // aşama 1; `-3`, `-5`, `-8`, `-9`, `-11` tam hedefte kaldı, ötekiler aştı (aşama 2 ya da 3); bütçe hepsinde tutuldu.
    run = playSeason('yonetim-1', 0);
    // Önkoşul (V4): sezon sonu Avrupa kalemi sıfırdan farklı olmalı (beklenen aşama ≠ ulaşılan aşama). Bunu tohumun
    // şansına bırakmamak için doğal sezonda hedef tam tutturulduysa, son lig maçından önceki kopyada yalnız yönetimin
    // Avrupa beklentisi bir basamak kaydırılır ve sezon oradan bitirilir. Beklenti yalnız sezon sonu değerlendirmesinde
    // okunur (`career/board.ts`), maçları ve aylık notları değiştirmez; V4'te `yonetim-1` hedefi tam tutturuyor.
    const natural = europeResult(run.end, run.end.clubs[0]!)!;
    if (natural.level === natural.goal) {
      const late = clone(run.late);
      late.clubs[0]!.board.euroGoal = natural.goal > 0 ? natural.goal - 1 : natural.goal + 1;
      run = { ...run, late, end: finish(clone(late)) };
    }
  }, 120_000);

  it('sezon başında lig, kıta kupası ve maaş bütçesi hedefi ayrı ayrı konur ve kariyer ekranına gider', () => {
    const state = run.start;
    const club = state.clubs[0]!;
    const cup = continentalCupOf(state, 0)!;
    expect(club.board.target).toBeGreaterThan(0);
    expect(club.board.euroCup).toBe(cup.kind);
    expect(club.board.euroGoal).toBe(europeGoal(state, cup, 0));
    expect(club.board.wageGoal).toBe(club.fin.wageBudget);
    expect(club.board.notes).toEqual([]);
    const view = runQuery(state, 'career').board;
    expect(view.europe).toEqual({ cup: cup.kind, goal: stageCode(cup, club.board.euroGoal), nowCup: cup.kind, now: stageCode(cup, europeReached(cup, 0)), out: false });
    expect(view.wages).toEqual({ goal: club.board.wageGoal, bill: wageBill(state, club) });
    expect(view.notes).toEqual([]);
    // Kıta kupası olmayan kulüpte hedef de yoktur; kupadaki her kulübün hedefi vardır ve güçlüden beklenti yüksektir.
    for (const c of state.clubs) expect(c.board.euroCup < 0).toBe(c.board.euroGoal < 0);
    const ranked = [...cup.clubs].sort((a, b) => state.clubs[b]!.rep - state.clubs[a]!.rep || a - b);
    const goals = ranked.map((id) => state.clubs[id]!.board.euroGoal);
    expect(goals[0]).toBeGreaterThan(goals[goals.length - 1]!);
    // Ön elemeden başlayanın beklentisi girdiği basamaktır; aynı basamaktan başlayanlarda sıra itibarı izler.
    const direct = ranked.filter((id) => !cup.qual || cup.qual.ties.every((t) => t.home !== id && t.away !== id)).map((id) => state.clubs[id]!.board.euroGoal);
    expect([...direct].sort((a, b) => b - a)).toEqual(direct);
    expect(Math.min(...direct)).toBeGreaterThanOrEqual(1);
    const outsider = state.clubs.find((c) => state.cups.every((x) => !isContinental(x) || !x.clubs.includes(c.id)))!;
    expect(outsider.board.euroCup).toBe(-1);
    expect(runQuery({ ...state, user: { ...state.user, clubId: outsider.id } }, 'career').board.europe).toBeNull();
  });

  it('elenen kulüp kariyer ekranında elenmiş görünür: sezon başında kimse, sezon sonunda şampiyon dışında herkes', () => {
    const continental = (state: GameState) => state.cups.filter((c) => isContinental(c));
    for (const cup of continental(run.start)) for (const id of cup.clubs) expect(europeOut(cup, id), `kupa ${cup.kind} kulüp ${id}`).toBe(false);
    for (const cup of continental(run.end)) {
      expect(cup.winner).toBeGreaterThanOrEqual(0);
      for (const id of cup.clubs) expect(europeOut(cup, id), `kupa ${cup.kind} kulüp ${id}`).toBe(id !== cup.winner);
    }
    // Final henüz oynanmamışken: lig aşamasında kalan elenmiştir, sıradaki turda eşleşmesi olan elenmemiştir.
    for (const cup of continental(run.end)) {
      const open = clone(run.end).cups.find((c) => c.id === cup.id)!;
      open.winner = -1;
      const final = open.rounds[open.rounds.length - 1]!.ties[0]!;
      final.winner = -1;
      const left = open.clubs.filter((id) => !europeOut(open, id)).sort((a, b) => a - b);
      expect(left).toEqual([final.home, final.away].sort((a, b) => a - b));
    }
  });

  it('sezon içinde her ayın lig değerlendirmesi gerekçesiyle yazılır', () => {
    const club = run.end.clubs[0]!;
    const monthly = club.board.notes.filter((n) => n.kind === BOARD_NOTE.leagueMonth);
    expect(monthly.length).toBeGreaterThanOrEqual(5);
    for (const n of monthly) {
      expect(n.a).toBe(club.board.target);
      expect(n.b).toBeGreaterThanOrEqual(1);
      const diff = n.a - n.b;
      expect(n.delta).toBe(diff >= 0 && diff <= 2 ? 1 : diff < 0 && diff >= -2 ? 0 : Math.max(-B.maxDrop, Math.min(B.maxGain, Math.round(diff * B.perPlace))));
    }
    expect(club.board.notes.length).toBeLessThanOrEqual(MAX_BOARD_NOTES);
  });

  it('sezon sonunda lig, Avrupa ve bütçe ayrı ayrı tartılır; güven toplamı kadar değişir ve gerekçe bildirilir', () => {
    const { late, end } = run;
    const club = end.clubs[0]!;
    const notes = club.board.notes.filter((n) => n.day === end.today);
    const by = (kind: number) => notes.find((n) => n.kind === kind);
    const league = by(BOARD_NOTE.leagueSeason)!;
    const europe = by(BOARD_NOTE.europe)!;
    const budget = by(BOARD_NOTE.budget)!;
    const row = end.archive[end.archive.length - 1]!;
    expect(row.season).toBe(end.season);
    // Lig: hedef ile bitirilen sıra.
    const pos = league.b;
    expect(league).toMatchObject({ a: club.board.target, delta: Math.max(-B.seasonMax, Math.min(B.seasonMax, Math.round((club.board.target - pos) * B.seasonPerPlace))) });
    expect(end.user.history[end.user.history.length - 1]).toMatchObject({ pos, target: club.board.target });
    // Avrupa: beklenen aşama ile ulaşılan aşama; her basamak farkı `euroPerStage`, en çok `euroMax`.
    const result = europeResult(end, club)!;
    expect(europe).toEqual({ day: end.today, kind: BOARD_NOTE.europe, delta: result.delta, a: result.goalStage, b: result.reachedStage, c: result.startKind * 10 + result.finalKind });
    expect(result.delta).toBe(Math.max(-B.euroMax, Math.min(B.euroMax, (result.level - result.goal) * B.euroPerStage)));
    expect(result.level).not.toBe(result.goal);
    expect(result.delta).not.toBe(0);
    // Bütçe: maaş faturası sezon başında tanınan bütçenin içinde.
    const money = budgetResult(end, club)!;
    expect(budget).toMatchObject({ delta: money.delta, a: money.status, b: money.pct });
    expect(money).toMatchObject({ status: BUDGET.kept, delta: B.budgetKept });
    expect(money.pct).toBeLessThanOrEqual(100);
    // Güven: son ayın değerinden tam olarak üç kalemin toplamı kadar değişir (basın notları ayrıca yazılır).
    const cupNote = by(BOARD_NOTE.cup);
    const total = league.delta + europe.delta + budget.delta + (cupNote ? cupNote.delta : 0);
    const before = finish(clone(late));
    expect(before.today).toBe(end.today);
    const item = review(end)[0]!;
    expect(review(end)).toHaveLength(1);
    expect(item.params).toMatchObject({
      target: club.board.target, pos, league: league.delta, euro: 1, europe: europe.delta, euroCup: result.startKind, goal: result.goalStage,
      reached: result.reachedStage, endCup: result.finalKind, budget: budget.delta, status: BUDGET.kept, pct: money.pct, total, confidence: club.board.confidence,
    });
    expect(item.params.total).toBe(Number(item.params.league) + Number(item.params.cupBonus) + Number(item.params.europe) + Number(item.params.budget));
    expect(item.ref).toEqual({ t: 'board', id: 0 });
    // Avrupa başarısı ligdeki kaybı dengeler: yalnız lig sayılsaydı güven daha düşük kalırdı.
    const sum = club.board.notes.reduce((s, n) => s + n.delta, 0);
    expect(club.board.confidence).toBe(Math.max(0, Math.min(100, run.start.clubs[0]!.board.confidence + sum)));
    // Kariyer ekranı: en yeni not en üstte, kalemler ayrı satırlarda.
    const view = runQuery(end, 'career').board;
    expect(view.notes.slice(0, notes.length).map((n) => n.kind).sort()).toEqual(notes.map((n) => n.kind).sort());
    expect(view.notes[0]!.date.dayNumber).toBe(end.today);
    expect(view.confidence).toBe(club.board.confidence);
    expect(stateProblems(end, 5)).toEqual([]);
    // Kayıt: notlar ve hedefler korunur.
    const again = deserializeGame(serializeGame(end));
    expect(again.clubs[0]!.board).toEqual(club.board);
  }, 60_000);

  it('maaş bütçesi aşılırsa ya da kasa eksiye düşerse bütçe ayrı bir eksi kalem olur; başka kalemler değişmez', () => {
    const base = run.end.clubs[0]!.board.notes.filter((n) => n.day === run.end.today);
    const note = (state: GameState, kind: number) => state.clubs[0]!.board.notes.find((n) => n.day === state.today && n.kind === kind)!;
    // Maaş faturası sezon başı bütçesinin üstünde.
    const over = clone(run.late);
    over.clubs[0]!.board.wageGoal = Math.round(wageBill(over, over.clubs[0]!) * 0.8);
    finish(over);
    const budget = note(over, BOARD_NOTE.budget);
    expect(budget).toMatchObject({ delta: B.budgetOver, a: BUDGET.over });
    expect(budget.b).toBeGreaterThan(100);
    for (const kind of [BOARD_NOTE.leagueSeason, BOARD_NOTE.europe]) expect(note(over, kind)).toEqual(base.find((n) => n.kind === kind));
    const params = review(over)[0]!.params;
    expect(params).toMatchObject({ budget: B.budgetOver, status: BUDGET.over });
    expect(Number(params.total)).toBe(Number(review(run.end)[0]!.params.total) - B.budgetKept + B.budgetOver);
    expect(over.clubs[0]!.board.confidence).toBe(Math.max(0, run.end.clubs[0]!.board.confidence - B.budgetKept + B.budgetOver));
    // Kasa eksideyse bütçe tutulmuş sayılmaz; maaş/gelir kuralı çiğnenmişse ceza en ağırıdır.
    const state = clone(run.end);
    const club = state.clubs[0]!;
    club.fin.balance = -1;
    expect(budgetResult(state, club)).toMatchObject({ status: BUDGET.over, delta: B.budgetOver });
    club.fin.balance = 1;
    const rule = clone(state);
    const ledger = rule.clubs[0]!.fin.ledger;
    const wages = ledger.findIndex((v, i) => {
      const probe = [...ledger];
      probe[i] = v + 1_000_000;
      return wageRatio(probe) > wageRatio(ledger);
    });
    ledger[wages] = 1e12;
    expect(wageRatio(ledger)).toBeGreaterThan(BALANCE.finance.wageRule);
    expect(budgetResult(rule, rule.clubs[0]!)).toMatchObject({ status: BUDGET.rule, delta: B.budgetRule });
    club.board.wageGoal = 0;
    expect(budgetResult(state, club)).toBeNull();
  }, 60_000);

  it('Avrupa değerlendirmesi beklenen aşamaya göredir: aynı sonuç yüksek beklentide eksi, düşük beklentide artı yazar', () => {
    const state = clone(run.end);
    const club = state.clubs[0]!;
    const reached = europeResult(state, club)!;
    club.board.euroGoal = reached.level;
    expect(europeResult(state, club)!.delta).toBe(0);
    club.board.euroGoal = reached.level + 1;
    expect(europeResult(state, club)!.delta).toBe(-B.euroPerStage);
    club.board.euroGoal = reached.level + 5;
    expect(europeResult(state, club)!.delta).toBe(-B.euroMax);
    club.board.euroGoal = Math.max(0, reached.level - 1);
    expect(europeResult(state, club)!.delta).toBe(Math.min(B.euroMax, (reached.level - club.board.euroGoal) * B.euroPerStage));
    // Kupayı kazanan en üst basamaktadır.
    const cup = continentalCupOf(state, club.id)!;
    expect(stageCode(cup, europeReached(cup, cup.winner))).toBe(STAGE_WINNER);
    // Kıta kupası olmayan kulüp için Avrupa kalemi hiç oluşmaz.
    club.board.euroCup = -1;
    club.board.euroGoal = -1;
    expect(europeResult(state, club)).toBeNull();
  });

  it('biten sezonun tablosu sezon arasında ikinci kez tartılmaz; yeni sezonda hedefler yeniden konur', () => {
    const { end, next } = run;
    // Sezon sonu durağında aylık değerlendirme çalışsa bile (1 Haziran) hiçbir kulübün güveni değişmez.
    const idle = clone(end);
    const before = idle.clubs.map((c) => c.board.confidence);
    expect(boardMonth(idle)).toBe(false);
    expect(idle.clubs.map((c) => c.board.confidence)).toEqual(before);
    // Normal akış: sezon sonu ile yeni sezonun ilk maçları arasında aylık not yok.
    expect(next.season).toBe(end.season + 1);
    const club = next.clubs[next.user.clubId]!;
    const gap = club.board.notes.filter((n) => n.kind === BOARD_NOTE.leagueMonth && n.day > end.today);
    expect(gap).toEqual([]);
    expect(review(next)).toHaveLength(1);
    // Yeni sezonun hedefleri: maaş hedefi yeni bütçe, kıta kupası yeni katılıma göre.
    expect(club.board.wageGoal).toBe(club.fin.wageBudget);
    const cup = continentalCupOf(next, club.id);
    expect(club.board.euroCup).toBe(cup ? cup.kind : -1);
    expect(club.board.euroGoal).toBe(cup ? europeGoal(next, cup, club.id) : -1);
    expect(stateProblems(next, 5)).toEqual([]);
  });

  it('gerekçe defteri yalnız kullanıcının kulübünde tutulur ve sınırlıdır', () => {
    const state = clone(run.end);
    for (const c of state.clubs) if (c.id !== state.user.clubId) expect(c.board.notes).toEqual([]);
    const club = state.clubs[0]!;
    const other = state.clubs[1]!;
    logBoard(state, other, BOARD_NOTE.press, 2);
    expect(other.board.notes).toEqual([]);
    club.board.notes = [];
    for (let i = 0; i < MAX_BOARD_NOTES + 5; i++) logBoard(state, club, BOARD_NOTE.leagueMonth, 1, 1, i + 1);
    expect(club.board.notes).toHaveLength(MAX_BOARD_NOTES);
    expect(club.board.notes[0]!.b).toBe(6);
    // Aynı günün basın notları tek satırda toplanır; sıfırlanırsa satır kalkar.
    logBoard(state, club, BOARD_NOTE.press, 2);
    logBoard(state, club, BOARD_NOTE.press, 1);
    const last: BoardNote = club.board.notes[club.board.notes.length - 1]!;
    expect(last).toMatchObject({ kind: BOARD_NOTE.press, delta: 3 });
    logBoard(state, club, BOARD_NOTE.press, -3);
    expect(club.board.notes[club.board.notes.length - 1]!.kind).toBe(BOARD_NOTE.leagueMonth);
  });
});
