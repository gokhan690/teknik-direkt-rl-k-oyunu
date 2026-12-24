import { beforeAll, describe, expect, it } from 'vitest';
import { injuryGaps, isFinished, sendOff, stepMatch, substitute } from '../match/engine';
import type { MatchState } from '../match/types';
import { P } from '../model/attrs';
import type { Club, GameState } from '../model/state';
import { fixtureDisc } from '../player/stats';
import { deserializeGame, serializeGame } from '../save/save';
import { FORMATIONS } from '../tactics/formations';
import { PLAN } from '../tactics/plans';
import { cloneTactic } from '../tactics/tactic';
import { newGame, play, playToFirstMatch } from '../testkit';
import { detachFromClub } from '../transfer/market';
import { matchView } from '../views/matchView';
import { tacticView } from '../views/tacticView';
import { canPlay, findPlayer, playerOf, squadOf } from '../world/lookup';
import { advance } from './advance';
import { prepareLineup, simulateFixture } from './matchday';
import { hashGame } from './queries';
import { finishUserMatch, loadPreset, savePreset, setUserPlan, startUserMatch, userMatchPlan, userMatchShape, userSide, userSubstitute } from './userMatch';

let base: string;
beforeAll(() => {
  const g = newGame('maclik-kadro', 3);
  // Hazırlık maçı sakatlıkları kurguya karışmasın: kadro ilk maça eksiksiz gelir.
  g.friendlies = [];
  playToFirstMatch(g);
  base = JSON.stringify(serializeGame(g));
}, 120_000);

const fresh = (): GameState => deserializeGame(JSON.parse(base));
const mine = (g: GameState): Club => g.clubs[g.user.clubId]!;
const xiOf = (club: Club) => club.tactic.slots.map((s) => s.player);
const pendingOf = (g: GameState) => g.fixtures[(g.pending as { fixture: number }).fixture]!;
const discOf = (g: GameState) => fixtureDisc(g, pendingOf(g));
const hurt = (g: GameState, id: number, days: number) => (playerOf(g, id).injury = { kind: 3, until: g.today + days });

function liveXi(g: GameState, ms: MatchState): number[] {
  const team = ms.teams[userSide(g, g.fixtures[ms.fixture]!)]!;
  return team.xi.map((i) => (i < 0 ? -1 : ms.players[i]!.id));
}

function nextMatch(g: GameState): void {
  for (let i = 0; i < 60 && g.pending === null; i++) advance(g, { maxDays: 30 });
  if (g.pending?.kind !== 'match') throw new Error('maç yok');
}

describe('kullanıcının ilk 11i: maçlık değişiklik kalıcı taktiğe yazılmaz', () => {
  it('sakat asıl oyuncunun yerine yalnız o maç başkası girer; öteki on kişi yerinde kalır, iyileşince döner', () => {
    const g = fresh();
    const club = mine(g);
    const xi = xiOf(club);
    const bench = [...club.tactic.bench];
    const out = xi[5]!;
    hurt(g, out, 5);
    expect(tacticView(g).swaps).toMatchObject([{ out, reason: 'injury' }]);
    const ms = startUserMatch(g);
    const live = liveXi(g, ms);
    expect(live.filter((id, i) => id !== xi[i])).toHaveLength(1);
    expect(live[5]).not.toBe(out);
    expect(ms.players.some((p) => p.id === out)).toBe(false);
    const view = matchView(g)!;
    expect(view.swaps).toEqual([{ out, outName: expect.any(String), in: live[5], inName: expect.any(String), reason: 'injury' }]);
    expect(view.swaps[0]!.outName.length * view.swaps[0]!.inName.length).toBeGreaterThan(0);
    expect(view.vacant).toEqual([]);
    finishUserMatch(g);
    expect(xiOf(club)).toEqual(xi);
    expect(club.tactic.bench).toEqual(bench);
    // Sonraki maçta iyileşmiştir: kullanıcı bir şey yapmadan ilk 11'dedir.
    nextMatch(g);
    playerOf(g, out).injury = null;
    playerOf(g, out).away = 0;
    expect(canPlay(g, club, playerOf(g, out), discOf(g))).toBe(true);
    expect(liveXi(g, startUserMatch(g))[5]).toBe(out);
  });

  it('cezalı oyuncu bir maç sonra kendiliğinden döner', () => {
    const g = fresh();
    const club = mine(g);
    const id = xiOf(club)[7]!;
    const disc = discOf(g);
    playerOf(g, id).susp[disc] = 1;
    startUserMatch(g);
    expect(matchView(g)!.swaps).toMatchObject([{ out: id, reason: 'suspension' }]);
    finishUserMatch(g);
    expect(playerOf(g, id).susp[disc]).toBe(0);
    nextMatch(g);
    const p = playerOf(g, id);
    p.injury = null;
    expect(liveXi(g, startUserMatch(g))[7]).toBe(id);
  });

  it('ayrılan oyuncunun yerine geçen kalıcıdır; aynı anda sakat olan yerini korur', () => {
    const g = fresh();
    const club = mine(g);
    const xi = xiOf(club);
    const gone = playerOf(g, xi[3]!);
    hurt(g, xi[8]!, 60);
    detachFromClub(g, gone);
    const ms = startUserMatch(g);
    const now = xiOf(club);
    expect(now[3]).not.toBeNull();
    expect(now[3]).not.toBe(gone.id);
    expect(now.filter((id, i) => id !== xi[i])).toHaveLength(1);
    expect(liveXi(g, ms)[3]).toBe(now[3]);
    expect(liveXi(g, ms)[8]).not.toBe(xi[8]);
    finishUserMatch(g);
    expect(xiOf(club)).toEqual(now);
  });

  it('kaptan ve duran topçu sakatken görev maçta boşta kalır, kalıcı taktikte durur; maç içi kalıcı plan ve diziliş yedeği sızdırmaz', () => {
    const g = fresh();
    const club = mine(g);
    const xi = xiOf(club);
    const id = xi[6]!;
    Object.assign(club.tactic, { captain: id, pens: id, corners: xi[7]!, freeKicks: xi[7]! });
    hurt(g, id, 20);
    const ms = startUserMatch(g);
    const side = userSide(g, pendingOf(g));
    expect(ms.teams[side]!.tactic).toMatchObject({ captain: null, pens: null, corners: xi[7]!, freeKicks: xi[7]! });
    userMatchPlan(g, PLAN.attack, true);
    expect(xiOf(club)).toEqual(xi);
    const other = club.tactic.formation === 0 ? 1 : 0;
    userMatchShape(g, other, 0, true);
    finishUserMatch(g);
    expect(club.tactic).toMatchObject({ formation: other, captain: id, pens: id, corners: xi[7]! });
    expect(new Set(xiOf(club))).toEqual(new Set(xi));
  });

  it('yalnız bu maçlık plan sakat yüzünden düşmez: aynı dizilişte de başka dizilişte de kopyası doldurulur', () => {
    for (const shift of [false, true]) {
      const g = fresh();
      const club = mine(g);
      setUserPlan(g, PLAN.attack, true);
      const once = g.user.oneOff!;
      if (shift) {
        const formation = FORMATIONS.findIndex((f, i) => i !== club.tactic.formation && f.slots.length === 11);
        const g2 = cloneTactic(club.tactic);
        g2.formation = formation;
        g2.variant = 0;
        g2.slots = FORMATIONS[formation]!.slots.map((s, i) => ({ ...cloneTactic(club.tactic).slots[i]!, pos: s.pos }));
        // Rol yeni mevkide geçerli olsun diye diziliş komutundan geçirilir.
        const probe = fresh();
        probe.user.oneOff = null;
        startUserMatch(probe);
        userMatchShape(probe, formation, 0, true);
        Object.assign(once, cloneTactic(mine(probe).tactic));
      }
      const id = once.slots[5]!.player!;
      hurt(g, id, 20);
      const ms = startUserMatch(g);
      const team = ms.teams[userSide(g, pendingOf(g))]!;
      expect(team.tactic.formation).toBe(once.formation);
      expect(team.tactic.plan).toBe(once.plan);
      expect(liveXi(g, ms)).not.toContain(id);
      expect(liveXi(g, ms).filter((x, i) => x !== once.slots[i]!.player)).toHaveLength(1);
    }
  });

  it('kayıtlı düzen yüklenince sakat asıl oyuncu yerinde kalır; ayrılanın yeri dolar', () => {
    const g = fresh();
    const club = mine(g);
    const xi = xiOf(club);
    savePreset(g, 0);
    hurt(g, xi[5]!, 20);
    detachFromClub(g, playerOf(g, xi[3]!));
    loadPreset(g, 0);
    const now = xiOf(club);
    expect(now.filter((id, i) => id !== xi[i])).toHaveLength(1);
    expect(now[3]).not.toBeNull();
    expect(canPlay(g, club, playerOf(g, now[3]!), discOf(g))).toBe(true);
    const ms = startUserMatch(g);
    expect(liveXi(g, ms)).not.toContain(xi[5]);
    expect(new Set(liveXi(g, ms)).size).toBe(11);
    expect(xiOf(club)).toEqual(now);
  });

  it('uç durumlar: kaleci sakat, bütün 11 sakat, 14 kişilik kadroda dördü sakat; maç hep 11 ayrı oyuncuyla oynanır', () => {
    // Kaleci sakat: yerine yedek kaleci geçer.
    let g = fresh();
    let club = mine(g);
    const keeper = xiOf(club)[0]!;
    hurt(g, keeper, 30);
    let ms = startUserMatch(g);
    const stand = playerOf(g, liveXi(g, ms)[0]!);
    expect(stand.id).not.toBe(keeper);
    expect(stand.pos[P.GK]).toBeGreaterThanOrEqual(15);
    finishUserMatch(g);
    expect(xiOf(club)[0]).toBe(keeper);

    // Bütün 11 sakat: ilerleme takılmaz, kalıcı 11 durur.
    g = fresh();
    club = mine(g);
    const xi = xiOf(club);
    for (const id of xi) hurt(g, id!, 10);
    ms = startUserMatch(g);
    expect(new Set(liveXi(g, ms)).size).toBe(11);
    expect(liveXi(g, ms).filter((id) => xi.includes(id)).length).toBeLessThan(11);
    finishUserMatch(g);
    expect(xiOf(club)).toEqual(xi);
    expect(() => play(g, 20)).not.toThrow();

    // 14 kişilik kadro, ilk 11'den dördü sakat: on kişi sağlam, eksik kalan yere sakat biri kendi yerinde çıkar.
    g = fresh();
    club = mine(g);
    const eleven = xiOf(club) as number[];
    const extra = club.squad.filter((id) => !eleven.includes(id) && playerOf(g, id).pos[P.GK]! < 15).slice(0, 3);
    for (const p of squadOf(g, club)) if (!eleven.includes(p.id) && !extra.includes(p.id)) detachFromClub(g, p);
    expect(club.squad).toHaveLength(14);
    for (const id of extra) Object.assign(playerOf(g, id), { injury: null, away: 0 });
    const down = [eleven[1]!, eleven[4]!, eleven[6]!, eleven[9]!];
    for (const id of down) hurt(g, id, 10);
    ms = startUserMatch(g);
    const live = liveXi(g, ms);
    expect(new Set(live).size).toBe(11);
    expect(live).not.toContain(-1);
    const back = down.filter((id) => live.includes(id));
    expect(back).toHaveLength(1);
    expect(live.indexOf(back[0]!)).toBe(eleven.indexOf(back[0]!));
    expect(matchView(g)!.swaps).toHaveLength(3);
    finishUserMatch(g);
    expect(xiOf(club)).toEqual(eleven);
  });

  it('YZ kulübü eskisi gibi her maç baştan seçer (taktiğinde sakat oyuncu kalmaz)', () => {
    const g = fresh();
    const club = g.clubs[(g.user.clubId + 1) % 2]!;
    const id = xiOf(club)[5]!;
    hurt(g, id, 10);
    prepareLineup(g, club);
    expect(xiOf(club)).not.toContain(id);
    const f = g.fixtures.find((x) => !x.played && x.home === club.id)!;
    expect(() => simulateFixture(g, f, () => 1)).not.toThrow();
  });

  it('aynı tohum iki koşuda aynı özet; arada kaydedip yüklemek de değiştirmez', () => {
    const run = (reload: boolean): string => {
      let g = fresh();
      play(g, 30);
      if (reload) g = deserializeGame(JSON.parse(JSON.stringify(serializeGame(g))));
      play(g, 30);
      return hashGame(g);
    };
    const first = run(false);
    expect(run(false)).toBe(first);
    expect(run(true)).toBe(first);
  }, 180_000);
});

/** Kullanıcının maçı: `slot`taki oyuncu sakatlanana dek denenir; motorun kendi yolu işler. */
function injureNow(g: GameState, ms: MatchState, slot: number, side = userSide(g, g.fixtures[ms.fixture]!)): number {
  const team = ms.teams[side]!;
  const index = team.xi[slot]!;
  // Sakatlık olasılığı yalnız bu oyuncuda kesine çekilir; bütün ötekilerde sıfırlanır.
  const keep = ms.players.map((p) => [p.injuryProne, p.relapse, p.cond] as const);
  ms.players.forEach((p, i) => (p.relapse = i === index ? 1e6 : 0));
  for (let i = 0; i < 400 && team.xi.includes(index) && !isFinished(ms); i++) {
    stepMatch(ms, ms.sec + 15);
    // Darbe (tür 0) oyundan çıkarmaz: gerçek sakatlık gelene dek yeniden denenir.
    if (ms.players[index]!.injury === 0) ms.players[index]!.injury = -1;
  }
  ms.players.forEach((p, i) => (p.relapse = keep[i]![1]));
  expect(ms.players[index]!.injury).toBeGreaterThan(0);
  return ms.players[index]!.id;
}

describe('sakatlanıp çıkanın yerine oyuncu sokma', () => {
  function started(): { g: GameState; ms: MatchState; side: number } {
    const g = fresh();
    const ms = startUserMatch(g);
    return { g, ms, side: userSide(g, pendingOf(g)) };
  }
  const benchId = (ms: MatchState, side: number) => ms.players.find((p) => p.side === side && p.slot === -1 && p.fam[P.GK]! < 15)!.id;
  const men = (ms: MatchState, side: number) => ms.teams[side]!.xi.filter((i) => i >= 0).length;

  it('boş yer görünümde çıkar, "sub" komutuyla dolar ve takım 11 kişiye döner', () => {
    const { g, ms, side } = started();
    const out = injureNow(g, ms, 6);
    expect(men(ms, side)).toBe(10);
    const pos = ms.teams[side]!.tactic.slots[6]!.pos;
    expect(matchView(g)!.vacant).toEqual([{ slot: 6, pos, player: out }]);
    const left = ms.teams[side]!.subsLeft;
    const id = benchId(ms, side);
    userSubstitute(g, 6, id);
    expect(men(ms, side)).toBe(11);
    expect(ms.teams[side]!.subsLeft).toBe(left - 1);
    expect(liveXi(g, ms)[6]).toBe(id);
    expect(matchView(g)!.vacant).toEqual([]);
  });

  it('kırmızı kartla eksilen yere oyuncu sokulamaz; sakatlık yeri ondan ayrı durur', () => {
    const { g, ms, side } = started();
    stepMatch(ms, 60);
    sendOff(ms, side, 3, false);
    expect(matchView(g)!.vacant).toEqual([]);
    expect(() => userSubstitute(g, 3, benchId(ms, side))).toThrow();
    injureNow(g, ms, 8);
    expect(matchView(g)!.vacant.map((v) => v.slot)).toEqual([8]);
    expect(() => userSubstitute(g, 3, benchId(ms, side))).toThrow();
    userSubstitute(g, 8, benchId(ms, side));
    expect(men(ms, side)).toBe(10);
    expect(() => userSubstitute(g, 3, benchId(ms, side))).toThrow();
  });

  it('ilk boşluk dolmadan ikinci oyuncu da sakatlanırsa iki yere de girilir', () => {
    const { g, ms, side } = started();
    const a = injureNow(g, ms, 5);
    const b = injureNow(g, ms, 9);
    const vacant = matchView(g)!.vacant;
    expect(vacant.map((v) => [v.slot, v.player]).sort((x, y) => x[0]! - y[0]!)).toEqual([[5, a], [9, b]]);
    userSubstitute(g, 9, benchId(ms, side));
    expect(matchView(g)!.vacant.map((v) => v.slot)).toEqual([5]);
    userSubstitute(g, 5, benchId(ms, side));
    expect(men(ms, side)).toBe(11);
  });

  it('hak ya da yedek kalmayınca liste boştur; maç bitince de', () => {
    const { g, ms, side } = started();
    injureNow(g, ms, 6);
    const left = ms.teams[side]!.subsLeft;
    ms.teams[side]!.subsLeft = 0;
    expect(matchView(g)!.vacant).toEqual([]);
    ms.teams[side]!.subsLeft = left;
    expect(matchView(g)!.vacant).toHaveLength(1);
    const kept = ms.players.map((p) => p.slot);
    for (const p of ms.players) if (p.side === side && p.slot === -1) p.slot = -2;
    expect(matchView(g)!.vacant).toEqual([]);
    ms.players.forEach((p, i) => (p.slot = kept[i]!));
    ms.period = 4;
    expect(matchView(g)!.vacant).toEqual([]);
  });

  it('kaleci sakatlanınca yedek kaleci doğrudan onun yerine girer, takım 11 kişi kalır', () => {
    const { g, ms, side } = started();
    const left = ms.teams[side]!.subsLeft;
    injureNow(g, ms, 0);
    expect(men(ms, side)).toBe(11);
    expect(ms.players[ms.teams[side]!.xi[0]!]!.fam[P.GK]).toBeGreaterThanOrEqual(15);
    expect(ms.teams[side]!.subsLeft).toBe(left - 1);
    expect(matchView(g)!.vacant).toEqual([]);
  });

  it('YZ takımında da aynı kural: kaleci sakatlanınca saha oyuncusu feda edilmez, yedek kaleci girer', () => {
    const { g, ms, side } = started();
    const ai = 1 - side;
    const field = ms.teams[ai]!.xi.slice(1).sort((a, b) => a - b);
    const left = ms.teams[ai]!.subsLeft;
    // Yalnız kalecinin sakatlığı ölçülsün: hocanın kendi değişiklikleri kapalı.
    ms.auto = [false, false];
    injureNow(g, ms, 0, ai);
    expect(men(ms, ai)).toBe(11);
    expect(ms.players[ms.teams[ai]!.xi[0]!]!.fam[P.GK]).toBeGreaterThanOrEqual(15);
    expect(ms.teams[ai]!.xi.slice(1).sort((a, b) => a - b)).toEqual(field);
    expect(ms.teams[ai]!.subsLeft).toBe(left - 1);
    expect(ms.teams[ai]!.vacant).toBe(-1);
  });

  it('yedek kaleci yoksa saha oyuncusu kaleye geçer, onun yerine oyuncu sokulabilir', () => {
    const { g, ms, side } = started();
    ms.players = ms.players.filter((p) => !(p.side === side && p.slot === -1 && p.fam[P.GK]! >= 15));
    // Filtre sıraları kaydırır: ilk 11 dizini yeniden kurulur.
    for (const s of [0, 1]) ms.teams[s]!.xi = ms.teams[s]!.tactic.slots.map((slot) => ms.players.findIndex((p) => p.side === s && p.id === slot.player));
    injureNow(g, ms, 0);
    expect(men(ms, side)).toBe(10);
    expect(ms.teams[side]!.xi[0]).toBeGreaterThanOrEqual(0);
    const [gap] = matchView(g)!.vacant;
    expect(gap).toBeDefined();
    userSubstitute(g, gap!.slot, benchId(ms, side));
    expect(men(ms, side)).toBe(11);
  });

  it('boşluğu doldurmadan maçı yardımcıya bırakınca iki yer de dolar', () => {
    const { g, ms, side } = started();
    injureNow(g, ms, 5);
    injureNow(g, ms, 9);
    ms.auto = [true, true];
    for (let i = 0; i < 120 && men(ms, side) < 11 && !isFinished(ms); i++) stepMatch(ms, ms.sec + 15);
    expect(men(ms, side)).toBe(11);
  });

  it('YZ tarafında kural değişmedi: yalnız son sakatlığın yeri dolar', () => {
    const { ms, side } = started();
    const ai = 1 - side;
    stepMatch(ms, 60);
    const team = ms.teams[ai]!;
    const index = team.xi[4]!;
    ms.players[index]!.slot = -2;
    ms.players[index]!.injury = 3;
    team.xi[4] = -1;
    const sub = ms.players.findIndex((p) => p.side === ai && p.slot === -1);
    expect(injuryGaps(ms, ai)).toHaveLength(1);
    expect(substitute(ms, ai, 4, sub)).toBe(false);
    team.vacant = 4;
    expect(substitute(ms, ai, 4, sub)).toBe(true);
  });
});

it('kayıt: maçlık değişiklikle süren maç kaydedilip yüklenince aynı kalır', () => {
  const g = fresh();
  hurt(g, xiOf(mine(g))[5]!, 9);
  startUserMatch(g);
  const h = deserializeGame(JSON.parse(JSON.stringify(serializeGame(g))));
  expect(hashGame(h)).toBe(hashGame(g));
  expect(matchView(h)!.swaps).toEqual(matchView(g)!.swaps);
  expect(findPlayer(h, xiOf(mine(h))[5]!)).toBeDefined();
});
