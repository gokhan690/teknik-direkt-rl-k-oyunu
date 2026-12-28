import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { ageOn } from '../core/gameDate';
import type { EngineError } from '../model/errors';
import type { GameState, ScoutFilter } from '../model/state';
import { stateProblems } from '../model/integrity';
import { runQuery } from '../sim/queries';
import { newGame, play } from '../testkit';
import { ovrToCa } from '../player/scale';
import { playerRow, shownAttrs, toStars } from '../views/common';
import { fogWidth, rawExtra } from '../views/fog';
import { bestPosition } from '../player/rating';
import { deserializeGame, serializeGame } from '../save/save';
import { ROLE } from '../staff/staff';
import { newWorldGame } from '../testkit';
import { cancelScouting, SCOUT, scoutCount, scoutDays, scoutWeek, startScouting } from './scouting';

const S = BALANCE.scouting;

function reason(fn: () => unknown): unknown {
  try {
    fn();
  } catch (error) {
    return (error as EngineError).params?.reason;
  }
  return null;
}

describe('scouting', () => {
  it('başlangıç bilgisi: kendi oyuncusu tam, ligdeki rakip iyi, öteki lig ve serbestler az bilinir', () => {
    const g = newGame();
    const user = g.clubs[g.user.clubId]!;
    for (const p of g.players) {
      if (p.clubId === null) expect(p.known).toBe(S.knownFree);
      else if (p.clubId === user.id) expect(p.known).toBe(100);
      else expect(p.known).toBe(g.clubs[p.clubId]!.comp === user.comp ? S.knownLeague : S.knownNation);
    }
  });

  it('sis genişliği bilgiyle daralır, tam bilgide sıfırdır', () => {
    expect(fogWidth(100)).toBe(0);
    expect(fogWidth(S.exact)).toBe(0);
    let last = 99;
    for (let known = 0; known <= 100; known += 5) {
      const w = fogWidth(known);
      expect(w).toBeLessThanOrEqual(last);
      last = w;
    }
    expect(fogWidth(0)).toBeGreaterThanOrEqual(5);
  });

  it('sisli oyuncunun aralığı gerçeği içerir, sorgular arasında değişmez; kendi oyuncusu kesindir', () => {
    const g = newGame();
    const own = g.players.find((p) => p.clubId === g.user.clubId)!;
    const mine = runQuery(g, 'player', { id: own.id });
    expect(mine.known).toBe(100);
    expect(mine.attrs).toEqual(mine.attrsHi);
    expect(mine.ovr).toBe(mine.ovrHi);

    let wide = 0;
    for (const p of g.players.filter((x) => x.clubId !== g.user.clubId).slice(0, 60)) {
      const v = runQuery(g, 'player', { id: p.id });
      // Az maç oynamış gencin aralığı ayrıca genişler (madde 8).
      const w = fogWidth(p.known) + rawExtra(g, p);
      expect(w).toBeGreaterThan(0);
      const shown = shownAttrs(p);
      v.attrs.forEach((lo, i) => {
        const truth = shown[i]!;
        expect(lo).toBeLessThanOrEqual(truth);
        expect(v.attrsHi[i]!).toBeGreaterThanOrEqual(truth);
        expect(v.attrsHi[i]! - lo).toBeLessThanOrEqual(w);
        if (v.attrsHi[i]! > lo) wide++;
      });
      expect(v.ovrHi).toBeGreaterThanOrEqual(v.ovr);
      expect(v.potHi).toBeGreaterThanOrEqual(v.pot);
      expect(runQuery(g, 'player', { id: p.id })).toEqual(v);
    }
    expect(wide).toBeGreaterThan(500);
  });

  it('potansiyel aralığının altı, ekranda yazan güncel gücün yıldızından aşağı inmez', () => {
    const g = newGame();
    let checked = 0;
    for (const p of g.players) {
      if (p.clubId === null || p.clubId === g.user.clubId) continue;
      const row = playerRow(g, p);
      if (row.pot === row.potHi) continue;
      checked++;
      // Tahmin (ortadaki sayı) güncel yeteneğin altına inmediği için sınır en çok bir basamak oynar.
      expect(row.potHi, `oyuncu ${p.id}`).toBeGreaterThanOrEqual(row.pot);
      expect(row.pot, `oyuncu ${p.id}: güç ${row.ovr}`).toBeGreaterThanOrEqual(toStars(ovrToCa(row.ovr)) - 1);
    }
    expect(checked).toBeGreaterThan(500);
  });

  it('görev ekranı raporun gerçekten geleceği günü yazar (raporlar haftada bir işlenir)', () => {
    const g = newGame();
    play(g, 3);
    startScouting(g, SCOUT.free, 0);
    const m = runQuery(g, 'scouting').missions[0]!;
    expect(m.daysLeft).toBeGreaterThanOrEqual(g.scouting.missions[0]!.until - g.today);
    const left = m.daysLeft;
    play(g, left - 1);
    if (g.scouting.missions.length > 0) expect(runQuery(g, 'scouting').missions[0]!.daysLeft).toBeGreaterThan(0);
    play(g, 1);
    expect(g.scouting.missions).toHaveLength(0);
    expect(g.scouting.reports).toHaveLength(1);
  });

  it('oyuncu görevi: süre sonunda tam bilgi ve rapor', () => {
    const g = newGame();
    const target = g.players.find((p) => p.clubId !== null && p.clubId !== g.user.clubId)!;
    const id = startScouting(g, SCOUT.player, target.id);
    expect(g.scouting.missions).toHaveLength(1);
    expect(runQuery(g, 'player', { id: target.id }).scouted).toBe(true);
    expect(reason(() => startScouting(g, SCOUT.player, target.id))).toBe('scoutDuplicate');
    play(g, S.days[0]! + 7);
    expect(g.scouting.missions).toHaveLength(0);
    expect(target.known).toBe(100);
    expect(g.scouting.reports[0]).toMatchObject({ kind: SCOUT.player, target: target.id, players: [target.id] });
    expect(g.scouting.reports[0]!.id).toBeGreaterThan(id);
    expect(g.inbox.some((m) => m.key === 'inbox.scoutReport')).toBe(true);
    const view = runQuery(g, 'player', { id: target.id });
    expect(view.attrs).toEqual(view.attrsHi);
    expect(stateProblems(g)).toEqual([]);
  }, 60000);

  it('lig, genç ve serbest görevleri kapsamındaki oyuncuları tanıtır ve en iyilerini önerir', () => {
    const g = newGame();
    const user = g.clubs[g.user.clubId]!;
    const otherComp = g.comps.find((c) => c.id !== user.comp)!;
    while (scoutCount(g) < 3) user.staff.push({ ...user.staff.find((s) => s.role === 2)!, id: g.nextStaffId++ });
    expect(scoutCount(g)).toBe(3);
    startScouting(g, SCOUT.comp, otherComp.id);
    startScouting(g, SCOUT.young, -1);
    startScouting(g, SCOUT.free, 0);
    expect(reason(() => startScouting(g, SCOUT.comp, 0))).toBe('scoutsBusy');
    for (let week = 0; week < 6; week++) {
      g.today += 7;
      scoutWeek(g);
    }
    expect(g.scouting.missions).toHaveLength(0);
    expect(g.scouting.reports).toHaveLength(3);
    const by = (kind: number) => g.scouting.reports.find((r) => r.kind === kind)!;
    const players = (kind: number) => by(kind).players.map((id) => g.players.find((p) => p.id === id)!);
    expect(players(SCOUT.comp)).toHaveLength(S.reportSize);
    expect(players(SCOUT.comp).every((p) => g.clubs[p.clubId!]!.comp === otherComp.id && p.known > S.knownNation)).toBe(true);
    expect(players(SCOUT.young).every((p) => ageOn(p.birth, g.today) <= 22 && p.clubId !== user.id)).toBe(true);
    expect(players(SCOUT.free).every((p) => p.clubId === null && p.known > S.knownFree)).toBe(true);
    const view = runQuery(g, 'scouting');
    expect(view.reports).toHaveLength(3);
    expect(view.reports.find((r) => r.kind === SCOUT.comp)!.name).toBe(otherComp.name);
    expect(view.busy).toBe(0);
  });

  it('geçersiz görevler reddedilir, görev iptal edilebilir', () => {
    const g = newGame();
    const own = g.players.find((p) => p.clubId === g.user.clubId)!;
    expect(reason(() => startScouting(g, 9, 0))).toBe('scoutKind');
    expect(reason(() => startScouting(g, SCOUT.player, 999999))).toBe('noPlayer');
    expect(reason(() => startScouting(g, SCOUT.player, own.id))).toBe('ownPlayer');
    expect(reason(() => startScouting(g, SCOUT.comp, 99))).toBe('noComp');
    const id = startScouting(g, SCOUT.free, 0);
    expect(reason(() => cancelScouting(g, id + 1))).toBe('noMission');
    cancelScouting(g, id);
    expect(g.scouting.missions).toHaveLength(0);
  });

  const ANY: ScoutFilter = { nation: -1, positions: [], maxAge: 0, maxValue: 0 };
  const setScouts = (g: GameState, attrs: [number, number, number]) => {
    for (const s of g.clubs[g.user.clubId]!.staff) if (s.role === ROLE.scout) s.attrs = [...attrs];
  };
  const run = (g: GameState) => {
    while (g.scouting.missions.length > 0) {
      g.today += 7;
      scoutWeek(g);
    }
    return g.scouting.reports[0]!;
  };

  it('süzgeçli arama: rapordaki herkes ülke, mevki, yaş ve değer ölçütlerine uyar; ölçütler görevde, raporda ve kayıtta durur', () => {
    const g = newWorldGame('suzgec', 0, [0, 1, 2]);
    const away = g.clubs.find((c) => c.nation !== g.clubs[g.user.clubId]!.nation)!.nation;
    const filter: ScoutFilter = { nation: away, positions: [4, 1, 4], maxAge: 26, maxValue: 8_000_000 };
    startScouting(g, SCOUT.filter, 99, filter);
    const clean = { ...filter, positions: [1, 4] };
    expect(g.scouting.missions[0]).toMatchObject({ kind: SCOUT.filter, target: -1, filter: clean });
    expect(stateProblems(g)).toEqual([]);
    expect(deserializeGame(serializeGame(g)).scouting).toEqual(g.scouting);
    const report = run(g);
    expect(report.filter).toEqual(clean);
    expect(report.players.length).toBeGreaterThan(0);
    for (const id of report.players) {
      const p = g.players.find((x) => x.id === id)!;
      expect(g.clubs[p.clubId!]!.nation).toBe(away);
      expect([1, 4]).toContain(bestPosition(p.attrs, p.pos));
      expect(ageOn(p.birth, g.today)).toBeLessThanOrEqual(27);
      expect(p.value).toBeLessThanOrEqual(8_000_000 * 1.5);
      expect(p.known).toBeGreaterThan(S.knownNation);
    }
    const view = runQuery(g, 'scouting');
    expect(view.reports[0]!.filter).toEqual({ nation: g.nations[away]!.name, positions: [1, 4], maxAge: 26, maxValue: 8_000_000 });
    expect(view.nations[0]!.id).toBe(g.clubs[g.user.clubId]!.nation);
  });

  it('süzgeçli arama: görev sürerken ölçütten çıkan oyuncu rapora girmez', () => {
    const start = () => {
      const g = newWorldGame('suzgec', 0, [0, 1, 2]);
      const away = g.clubs.find((c) => c.nation !== g.clubs[g.user.clubId]!.nation)!.nation;
      startScouting(g, SCOUT.filter, 99, { nation: away, positions: [1, 4], maxAge: 26, maxValue: 0 });
      return g;
    };
    const first = run(start()).players;
    expect(first.length).toBeGreaterThan(1);
    const g = start();
    // Aynı dünya: raporun birincisi görev bitmeden 26 yaşını geçer.
    g.players.find((p) => p.id === first[0])!.birth -= 15 * 365;
    const found = run(g).players;
    expect(found).not.toContain(first[0]);
    expect(found).toContain(first[1]);
  });

  it('süzgeç: ölçütsüz ya da geçersiz arama reddedilir; aynı arama iki kez başlamaz, farklısı başlar', () => {
    const g = newGame();
    const go = (f?: Partial<ScoutFilter>) => reason(() => startScouting(g, SCOUT.filter, -1, f && { ...ANY, ...f }));
    expect(go()).toBe('scoutFilter');
    expect(go({})).toBe('scoutFilter');
    expect(go({ positions: [99] })).toBe('scoutFilter');
    expect(go({ nation: 9999 })).toBe('scoutFilter');
    expect(go({ maxAge: -3 })).toBe('scoutFilter');
    expect(go({ maxAge: 21 })).toBe(null);
    expect(go({ maxAge: 21 })).toBe('scoutDuplicate');
    expect(go({ maxAge: 24 })).toBe(scoutCount(g) >= 2 ? null : 'scoutsBusy');
  });

  it('gözlemcinin nitelikleri: çevre süreyi kısaltıp ulaşılan oyuncuyu artırır, güç okuma bulunanın kalitesini yükseltir', () => {
    const base = newWorldGame('gozlemci', 0, [0, 1, 2]);
    const home = base.clubs[base.user.clubId]!.nation;
    setScouts(base, [10, 10, 10]);
    expect(scoutDays(base, SCOUT.filter, home)).toBe(S.days[SCOUT.filter]);
    expect(scoutDays(base, SCOUT.filter)).toBeGreaterThan(scoutDays(base, SCOUT.filter, home));
    setScouts(base, [10, 10, 20]);
    const quick = scoutDays(base, SCOUT.filter);
    setScouts(base, [10, 10, 2]);
    expect(quick).toBeLessThan(scoutDays(base, SCOUT.filter));

    const quality = (attrs: [number, number, number]) => {
      let ca = 0;
      let n = 0;
      for (let i = 0; i < 12; i++) {
        const g = newWorldGame(`kalite${i}`, 0, [0, 1, 2]);
        setScouts(g, attrs);
        startScouting(g, SCOUT.filter, -1, { ...ANY, maxAge: 24 });
        g.today += 7;
        scoutWeek(g);
        for (const id of g.scouting.missions[0]!.found) { ca += g.players.find((p) => p.id === id)!.ca; n++; }
      }
      return { ca: ca / n, n };
    };
    const [weak, strong] = [quality([2, 10, 10]), quality([19, 10, 10])];
    expect(strong.ca).toBeGreaterThan(weak.ca);
    expect(quality([10, 10, 19]).n).toBeGreaterThan(quality([10, 10, 3]).n);
  }, 60000);

  it('kullanıcının maçında oynayan rakipler daha iyi tanınır', () => {
    const g = newGame();
    const user = g.user.clubId;
    play(g, 60);
    const fixture = g.fixtures.find((f) => f.played && (f.home === user || f.away === user))!;
    const rival = fixture.home === user ? fixture.away : fixture.home;
    const known = g.players.filter((p) => p.clubId === rival).map((p) => p.known);
    expect(Math.max(...known)).toBeGreaterThan(S.knownLeague);
    expect(Math.max(...known)).toBeLessThanOrEqual(S.matchCap);
  }, 60000);

  it('izlenen oyuncu bizim kadroya katılınca görev rapor yazmadan biter ve gözlemci boşa çıkar', () => {
    const g = newGame('izlenen-geldi');
    const target = g.players.find((p) => p.clubId !== null && p.clubId !== g.user.clubId)!;
    startScouting(g, SCOUT.player, target.id);
    target.clubId = g.user.clubId;
    const before = g.scouting.reports.length;
    scoutWeek(g);
    expect(g.scouting.missions).toEqual([]);
    expect(g.scouting.reports).toHaveLength(before);
  });
});
