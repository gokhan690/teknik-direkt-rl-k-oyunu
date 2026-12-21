/**
 * Yarışma başına oynama hakkı ve yetişmiş oyuncu kotası (V4.1 / A1.2, D9.1). Maç günü seçimi (`canPlay`), YZ ve
 * kullanıcı ekranı (`blockReasons`) aynı kuralları okur; kıta listesi kapandıktan sonra gelen oyuncu ligde oynar, kıta
 * kupasında oynamaz. Kota: kıta listesi (25, en az 8 yerel yetişmiş, bunların en az 4'ü kulüpte) ve kuralı kaynaklı
 * lig listesi (birinci İngiltere ligi: 25, en az 8 yetişmiş; 21 yaş altı liste dışı).
 */
import { describe, expect, it } from 'vitest';
import { continentalCupOf, refreshEuroList, setEuroList } from './cup';
import { EngineError } from '../model/errors';
import type { Club, GameState, Player } from '../model/state';
import { createGame, previewClubs } from '../sim/newGame';
import { blockReasons } from '../views/eligibility';
import { canPlay, findPlayer, isListYouth, squadOf } from '../world/lookup';
import { setLeagueList, syncRegistrations } from './lists';
import {
  buildList, countList, euroLockDay, leagueRuleOf, listCap, listValid, regBlock, REG_CONT, REG_CUP, REG_LEAGUE,
  TRAINED_ASSOC, TRAINED_CLUB, TRAINED_NONE, trainedFor,
} from './registration';
import { contListRule, type ListRule } from './ruleBook';

const fit = (p: Player): void => {
  p.injury = null;
  p.away = 0;
  p.susp = [0, 0, 0];
  delete p.eligible;
};

function reason(fn: () => void): string | null {
  try {
    fn();
    return null;
  } catch (e) {
    return e instanceof EngineError ? String(e.params.reason ?? e.message) : 'x';
  }
}

/** Oyuncuyu başka kulübe bugünkü tarihle taşır (transferin kadro etkisi). */
function move(g: GameState, p: Player, to: Club): void {
  const from = p.clubId === null ? null : g.clubs[p.clubId]!;
  if (from) from.squad = from.squad.filter((id) => id !== p.id);
  to.squad.push(p.id);
  p.deals.push({ day: g.today, from: from?.id ?? null, to: to.id, fee: 0, kind: 'transfer', value: 0, later: 0, months: 0, bonus: 0, sellOn: 0 });
  p.clubId = to.id;
  p.joined = g.today;
  fit(p);
}

/** Kıta listesini kilitler: lig aşamasının ilk maçı oynanmış, yaz dönemi kapanmış, bugün kilitten sonra. */
function lockEuro(g: GameState, club: Club): void {
  const cup = continentalCupOf(g, club.id)!;
  const first = g.fixtures.find((f) => f.cup === cup.id && f.round >= 1)!;
  first.played = true;
  g.transfers.window = 0;
  g.today = Math.max(g.today, first.day) + 40;
  expect(euroLockDay(g, club)).toBeGreaterThanOrEqual(0);
  expect(euroLockDay(g, club)).toBeLessThanOrEqual(g.today);
}

describe('kota hesabı', () => {
  const rule: ListRule = { max: 25, local: 8, club: 4, status: 0 };
  it('listCap: yetişmemiş oyuncu en çok 17 yer tutar; federasyonda yetişmiş en çok 4 yerel yer doldurur', () => {
    expect(listCap(rule, 0, 0)).toBe(17);
    expect(listCap(rule, 0, 10)).toBe(21);
    expect(listCap(rule, 4, 4)).toBe(25);
    expect(listCap(rule, 8, 0)).toBe(25);
    expect(listCap(rule, 2, 6)).toBe(23);
    expect(listCap({ max: 25, local: 0, club: 0, status: 0 }, 0, 0)).toBe(25);
    // Lig listesi (kulüp payı yok): 8 federasyonda yetişmiş yeterli.
    expect(listCap({ max: 25, local: 8, club: 0, status: 0 }, 0, 8)).toBe(25);
  });
});

describe('yetişmiş oyuncu', () => {
  const g = createGame({ seed: 'yetisme', managerName: 'Test Menajer', clubId: 0 });
  it('kariyer başında kendi ülkesindeki ilk kulübünde 24 yaş ve altı oyuncu kulüpte yetişmiş sayılır (tahmin işaretli olabilir)', () => {
    const club = g.clubs[0]!;
    const young = squadOf(g, club).find((p) => p.deals.length === 0 && p.nation === club.nation && g.today - p.birth < 22 * 365 && g.today - p.birth > 19 * 365);
    expect(young).toBeDefined();
    expect(trainedFor(g, young!, club.id).level).toBe(TRAINED_CLUB);
    // Aynı ülkenin başka kulübü için federasyonda yetişmiş.
    expect(trainedFor(g, young!, g.clubs[1]!.id).level).toBe(TRAINED_ASSOC);
  });
  it('yabancı uyruklu oyuncu (kariyer öncesi geçmişi kendi ülkesinde) yetişmiş sayılmaz', () => {
    const club = g.clubs[0]!;
    const foreign = g.players.find((p) => p.clubId !== null && p.nation !== club.nation && g.today - p.birth > 25 * 365 && p.deals.length === 0);
    expect(foreign).toBeDefined();
    expect(trainedFor(g, foreign!, club.id).level).toBe(TRAINED_NONE);
  });
});

describe('kıta kupası: liste kapandıktan sonra gelen oyuncu', () => {
  const g = createGame({ seed: 'a12-kayit', managerName: 'Test Menajer', clubId: 0, background: [1, 2, 3, 4, 5] });
  const userClub = g.clubs[0]!;
  const ai = g.clubs.find((c) => c.id !== 0 && continentalCupOf(g, c.id) !== undefined)!;
  for (const club of [userClub, ai]) refreshEuroList(g, club);
  lockEuro(g, userClub);
  lockEuro(g, ai);
  const donor = g.clubs.find((c) => c.comp === userClub.comp && c.id !== 0 && c.id !== ai.id && continentalCupOf(g, c.id) === undefined)!;

  for (const [label, club] of [['kullanıcı', userClub], ['YZ', ai]] as const) {
    it(`${label}: ligde ve ulusal kupada oynar, kıta kupasında sonraki liste dönemine kadar oynamaz; neden maçtan önce görünür`, () => {
      const p = squadOf(g, donor).filter((x) => !isListYouth(g, x)).sort((a, b) => b.ca - a.ca)[0]!;
      move(g, p, club);
      syncRegistrations(g);
      expect(club.euro.includes(p.id)).toBe(false);
      expect(canPlay(g, club, p, REG_LEAGUE)).toBe(true);
      expect(canPlay(g, club, p, REG_CUP)).toBe(true);
      expect(canPlay(g, club, p, REG_CONT)).toBe(false);
      expect(blockReasons(g, club, p, REG_LEAGUE)).toEqual([]);
      expect(blockReasons(g, club, p, REG_CUP)).toEqual([]);
      expect(blockReasons(g, club, p, REG_CONT)).toEqual(['euroLate']);
      // Listedeki eski oyuncu için liste kapalı ama engel yok.
      const listed = squadOf(g, club).find((x) => club.euro.includes(x.id))!;
      fit(listed);
      expect(canPlay(g, club, listed, REG_CONT)).toBe(true);
    });
  }

  it('kış dönemi açılınca: YZ listesini yeniden kurar, kullanıcı ekleyebilir; liste geçerli kalır', () => {
    g.transfers.window = 2;
    const late = squadOf(g, ai).find((p) => p.joined === g.today && !isListYouth(g, p))!;
    syncRegistrations(g);
    const count = countList(g, ai.id, squadOf(g, ai).filter((p) => ai.euro.includes(p.id) && !isListYouth(g, p)), contListRule());
    expect(listValid(count)).toBe(true);
    expect(ai.euro.length).toBeLessThanOrEqual(25);
    expect(late).toBeDefined();
    const mine = squadOf(g, userClub).find((p) => p.joined === g.today && !isListYouth(g, p))!;
    const why = reason(() => setEuroList(g, mine.id, true));
    if (why === null) expect(canPlay(g, userClub, mine, REG_CONT)).toBe(true);
    else expect(['euroListFull', 'euroListLocal']).toContain(why);
  });
});

describe('YZ kulüplerinin listeleri geçerli; kullanıcının geçersiz listesi gönderilemez', () => {
  it('kıta listesi: kuralı bozan ekleme euroListLocal ile reddedilir; regBlock aynı nedeni (euroLocal) verir', () => {
    const g = createGame({ seed: 'kota-kita', managerName: 'Test Menajer', clubId: 0, background: [1, 2, 3, 4, 5] });
    const club = g.clubs[0]!;
    g.transfers.window = 1;
    // Liste: 17 yetişmemiş (kota tam dolu), başka yetişmemiş eklenemez.
    const none = squadOf(g, club).filter((p) => !isListYouth(g, p) && trainedFor(g, p, club.id).level === TRAINED_NONE);
    const foreign = g.players.filter((p) => p.clubId !== null && p.clubId !== club.id && p.nation !== club.nation && !isListYouth(g, p) && p.deals.length === 0);
    const pool = [...none, ...foreign].slice(0, 18);
    for (const p of pool) if (p.clubId !== club.id) move(g, p, club);
    club.euro = pool.slice(0, 17).map((p) => p.id).sort((a, b) => a - b);
    const extra = pool[17]!;
    expect(trainedFor(g, extra, club.id).level).toBe(TRAINED_NONE);
    expect(reason(() => setEuroList(g, extra.id, true))).toBe('euroListLocal');
    expect(regBlock(g, club, extra, REG_CONT, (id) => findPlayer(g, id))).toBe('euroLocal');
    expect(blockReasons(g, club, extra, REG_CONT)).toEqual(['euroLocal']);
    // Kulüpte yetişmiş biri eklenebilir.
    const home = squadOf(g, club).find((p) => !isListYouth(g, p) && trainedFor(g, p, club.id).level === TRAINED_CLUB && !club.euro.includes(p.id));
    if (home) expect(reason(() => setEuroList(g, home.id, true))).toBeNull();
    // YZ listeleri: her kıta kulübünde kotaya uygun, en çok 25, en az iki kaleci.
    syncRegistrations(g);
    for (const c of g.clubs) {
      if (c.id === club.id || c.euro.length === 0) continue;
      const listed = squadOf(g, c).filter((p) => c.euro.includes(p.id) && !isListYouth(g, p));
      expect(listValid(countList(g, c.id, listed, contListRule()))).toBe(true);
      expect(c.euro.length).toBeLessThanOrEqual(25);
      expect(squadOf(g, c).filter((p) => c.euro.includes(p.id) && p.pos[0]! >= 15).length).toBeGreaterThanOrEqual(2);
    }
  });

  it('lig listesi (kuralı kaynaklı lig): YZ listeleri geçerli; kullanıcı kapalı dönemde değiştiremez, kotayı bozamaz; ligde liste dışı yetişkin oynamaz, kupada oynar', () => {
    const eng = previewClubs('lig-listesi').find((c) => c.nationCode === 'ENG' && c.tier === 1)!;
    const g = createGame({ seed: 'lig-listesi', managerName: 'Test Menajer', clubId: eng.id, nations: [eng.nation] });
    const club = g.clubs[g.user.clubId]!;
    const rule = leagueRuleOf(g, club)!;
    expect(rule).toMatchObject({ max: 25, local: 8, club: 0 });
    syncRegistrations(g);
    for (const c of g.clubs) {
      const r = leagueRuleOf(g, c);
      if (!r) {
        expect(c.lg).toBeUndefined();
        continue;
      }
      const listed = squadOf(g, c).filter((p) => c.lg!.includes(p.id) && !isListYouth(g, p));
      expect(listValid(countList(g, c.id, listed, r))).toBe(true);
      expect(c.lg!.length).toBeLessThanOrEqual(r.max);
    }
    // Ligde liste dışı yetişkin: ligde oynamaz (neden görünür), ulusal kupada oynar.
    const out = squadOf(g, club).find((p) => !club.lg!.includes(p.id) && !isListYouth(g, p));
    if (out) {
      fit(out);
      expect(canPlay(g, club, out, REG_LEAGUE)).toBe(false);
      expect(blockReasons(g, club, out, REG_LEAGUE)).toHaveLength(1);
      expect(blockReasons(g, club, out, REG_LEAGUE)[0]).toMatch(/^league/);
      expect(canPlay(g, club, out, REG_CUP)).toBe(true);
    }
    // Liste dışı genç ligde listesiz oynar.
    const youth = squadOf(g, club).find((p) => isListYouth(g, p))!;
    fit(youth);
    expect(canPlay(g, club, youth, REG_LEAGUE)).toBe(true);
    // Kapalı dönem.
    const window = g.transfers.window;
    g.transfers.window = 0;
    expect(reason(() => setLeagueList(g, club.lg![0]!, false))).toBe('leagueListClosed');
    if (out) expect(blockReasons(g, club, out, REG_LEAGUE)).toEqual(['leagueClosed']);
    g.transfers.window = window || 1;
    // Kotayı bozan liste: yetişmemiş 17 + 1.
    const none = squadOf(g, club).filter((p) => !isListYouth(g, p) && trainedFor(g, p, club.id).level === TRAINED_NONE);
    const foreign = g.players.filter((p) => p.clubId !== null && p.clubId !== club.id && p.nation !== club.nation && !isListYouth(g, p) && p.deals.length === 0);
    const pool = [...none, ...foreign].slice(0, 18);
    for (const p of pool) if (p.clubId !== club.id) move(g, p, club);
    club.lg = pool.slice(0, 17).map((p) => p.id).sort((a, b) => a - b);
    expect(reason(() => setLeagueList(g, pool[17]!.id, true))).toBe('leagueListLocal');
    expect(blockReasons(g, club, pool[17]!, REG_LEAGUE)).toEqual(['leagueLocal']);
    // En az on bir.
    club.lg = club.lg.slice(0, 11);
    expect(reason(() => setLeagueList(g, club.lg![0]!, false))).toBe('leagueListMin');
    // Listesi olmayan ligde komut reddedilir.
    const tur = createGame({ seed: 'lig-listesi', managerName: 'Test Menajer', clubId: 0 });
    syncRegistrations(tur);
    expect(tur.clubs[0]!.lg).toBeUndefined();
    expect(reason(() => setLeagueList(tur, tur.clubs[0]!.squad[0]!, true))).toBe('noLeagueList');
  });

  it('buildList: korunan liste kotayı bozuyorsa önce yetişmemiş en zayıflar çıkar; sonuç kimlik sıralı ve geçerli', () => {
    const g = createGame({ seed: 'kota-kur', managerName: 'Test Menajer', clubId: 0 });
    const club = g.clubs[0]!;
    const rule: ListRule = { max: 25, local: 8, club: 4, status: 0 };
    const squad = squadOf(g, club);
    const ids = buildList(g, club.id, squad, rule, squad.map((p) => p.id));
    expect([...ids].sort((a, b) => a - b)).toEqual(ids);
    const listed = squad.filter((p) => ids.includes(p.id) && !isListYouth(g, p));
    expect(listValid(countList(g, club.id, listed, rule))).toBe(true);
    expect(ids.length).toBeLessThanOrEqual(25);
  });
});

describe('kayıt listesi ilk günden hazırdır', () => {
  it('yeni oyunda, ilk gün ilerlemeden: liste kuralı olan ligin her kulübünün dolu ve kurala uyan lig listesi vardır', () => {
    const eng = previewClubs('kayit-ilk-gun').find((c) => c.nationCode === 'ENG' && c.tier === 1)!;
    const g = createGame({ seed: 'kayit-ilk-gun', managerName: 'Test Menajer', clubId: eng.id, nations: [eng.nation] });
    const ruled = g.clubs.filter((c) => leagueRuleOf(g, c));
    expect(ruled.length).toBeGreaterThan(0);
    expect(ruled.some((c) => c.id === g.user.clubId)).toBe(true);
    for (const club of ruled) {
      const rule = leagueRuleOf(g, club)!;
      expect(club.lg, club.name).toBeDefined();
      expect(club.lg!.length, club.name).toBeGreaterThan(0);
      const listed = squadOf(g, club).filter((p) => club.lg!.includes(p.id) && !isListYouth(g, p));
      expect(listed.length, club.name).toBeLessThanOrEqual(rule.max);
    }
  });
});
