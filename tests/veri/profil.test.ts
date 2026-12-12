/**
 * Bölüm 7 — oyuncu profili ölçümü (bugünkü maç motoruna karşı; motor kodu değiştirilmez).
 *
 * 1. Aynı genel güçte iki forvet: hava topçusu / savunma arkasına koşucu. 4-3-3'te orta ağırlıklı hücum ile ara paslı
 *    kontra aynı rakiplere karşı denenir. Karşılaştırılan: topa temas bölgeleri (oyuncunun olay bölgeleri), hava topu
 *    girişimi/kazanımı, koşu sonrası şut (karşı karşıya), kafa şutu, şut başına beklenen gol (pozisyon kalitesi).
 * 2. Aynı genel güçte iki orta saha: oyun kurucu / top kazanan. Aynı 4-3-3, aynı rakipler. Karşılaştırılan: pas,
 *    isabet, kilit pas, top kapma + araya girme, takımın ve rakibin beklenen golü, topa sahip olma.
 *
 * Maç motoru başka bir iş parçasında yeniden yazılıyor: bu dosya eşik koymaz, yalnızca ölçer (tek doğrulama, iki
 * oyuncunun görünen genel gücünün aynı olması). Ağır olduğu için yalnız açıkça istendiğinde koşar:
 *
 *   VERI_PROFIL=/tmp/profil.md npx vitest run tests/veri/profil.test.ts
 */
import { writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DEFAULT_PACK } from '../../src/engine/datapack/defaultPack';
import { packKeys, type DataPack, type PackSquadPlayer } from '../../src/engine/datapack/schema';
import { createMatch, playToEnd } from '../../src/engine/match/engine';
import { CT, ENTRY, EV, SHOT, type MatchState } from '../../src/engine/match/types';
import { P } from '../../src/engine/model/attrs';
import type { GameState, Player } from '../../src/engine/model/state';
import { ratingAt } from '../../src/engine/player/rating';
import { shownOverall } from '../../src/engine/player/scale';
import { prepareLineup } from '../../src/engine/sim/matchday';
import { createGame } from '../../src/engine/sim/newGame';
import { pickLineup } from '../../src/engine/tactics/select';
import { cloneTactic, createTactic } from '../../src/engine/tactics/tactic';
import type { Tactic } from '../../src/engine/model/state';
import { squadOf } from '../../src/engine/world/lookup';

const CLUB = 8;
const REPS = 8;
/** 4-3-3 (FORMATIONS sırası). */
const F433 = 2;
const SHOTS = new Set<number>([EV.goal, EV.shotSaved, EV.shotOff, EV.shotBlocked, EV.post]);

interface Scene {
  g: GameState;
  club: number;
  squad: Player[];
  rivals: number[];
  find: (entry: PackSquadPlayer) => Player;
}

function scene(id: string, edit: (team: PackSquadPlayer[]) => void): Scene {
  const pack = JSON.parse(JSON.stringify(DEFAULT_PACK)) as DataPack;
  pack.id = id;
  edit(pack.nations[0]!.leagues[0]!.teams![CLUB]!.players);
  const keys = packKeys(pack);
  const g = createGame({ seed: id, managerName: 'T', clubId: CLUB, pack });
  const club = g.clubs[CLUB]!;
  const squad = squadOf(g, club);
  const rivals = g.clubs.filter((c) => c.comp === club.comp && c.id !== club.id);
  for (const c of rivals) prepareLineup(g, c);
  return { g, club: club.id, squad, rivals: rivals.map((c) => c.id), find: (e) => squad.find((p) => p.data?.key === keys.get(e))! };
}

function run(s: Scene, tactic: Tactic, fixtureBase: number, each: (ms: MatchState) => void): void {
  for (let r = 0; r < REPS; r++) {
    for (const rival of s.rivals) {
      // Aynı maç anahtarı her bileşimde kullanılır: rakip ve zar akışı ortaktır, yalnızca oyuncu ve plan değişir.
      const ms = createMatch({
        fixture: fixtureBase + r * 100 + rival, seed: s.g.meta.seed, season: s.g.season, clubs: [s.club, rival],
        tactics: [cloneTactic(tactic), cloneTactic(s.g.clubs[rival]!.tactic)], coaches: [null, null],
        squads: [s.squad, squadOf(s.g, s.g.clubs[rival]!)], subsAllowed: 5, verbose: true, auto: [false, false], neutral: true,
      });
      playToEnd(ms);
      each(ms);
    }
  }
}

const pct = (a: number, b: number): string => (b === 0 ? '–' : `${Math.round((100 * a) / b)}%`);
const per = (a: number, n: number, d = 2): string => (n === 0 ? '–' : (a / n).toFixed(d));

// ---------------------------------------------------------------------------------------------------------------------
// Forvetler

interface FwdTally {
  matches: number;
  /** Oyuncunun birincil ya da ikincil olduğu olayların bölgeye (dilim 0..5, 5 = rakip ceza sahası önü) dağılımı. */
  bands: number[];
  aerial: number;
  aerialWon: number;
  runs: number;
  offside: number;
  shots: number;
  headers: number;
  oneOnOnes: number;
  xg: number;
  goals: number;
}

function forwards(): { rows: string[]; same: boolean } {
  let air!: PackSquadPlayer;
  let runner!: PackSquadPlayer;
  const s = scene('veri-forvet', (team) => {
    const fw = team.filter((p) => p.pos === 'F' && (p.move === undefined || p.move.date <= '2026-07-01'));
    air = fw[0]!;
    runner = fw[1]!;
    for (const e of [air, runner]) {
      e.p = 'ST';
      e.ovr = 76;
      e.pot = 78;
      delete e.alt;
      delete e.plus;
      delete e.minus;
    }
    air.attrs = { heading: 18, jumping: 18, strength: 17, pace: 9, acceleration: 9, offTheBall: 10 };
    runner.attrs = { pace: 18, acceleration: 18, offTheBall: 17, heading: 9, jumping: 9, strength: 10 };
  });
  const a = s.find(air);
  const b = s.find(runner);
  const base = createTactic(F433);
  pickLineup(base, s.squad, (p) => p.id !== a.id && p.id !== b.id, 9, false);
  const st = base.slots.findIndex((x) => x.pos === P.ST);
  const plan = (kind: 'orta' | 'ara', p: Player): Tactic => {
    const t = cloneTactic(base);
    t.slots[st]!.player = p.id;
    t.bench = t.bench.filter((id) => id !== p.id);
    if (kind === 'orta') {
      t.width = 3;
      t.focus = 1;
    } else {
      t.width = 1;
      t.focus = 2;
      t.counter = 1;
      for (const x of t.slots) if (x.pos === P.MC || x.pos === P.DM) x.ins[2] = 2;
    }
    return t;
  };
  const rows: string[] = [
    '| Forvet | Plan | Maç | Olay bölgesi: kendi yarı / orta / son üçte bir / ceza sahası önü | Hava topu (kazanılan/girişim) | Ara pas koşusu (ulaştı / ofsayt) | Şut/maç | Kafa şutu | Karşı karşıya şut | Şut başına xG | Gol |',
    '|---|---|---:|---|---:|---:|---:|---:|---:|---:|---:|',
  ];
  for (const [name, p] of [['hava topçusu', a], ['koşucu', b]] as const) {
    for (const kind of ['orta', 'ara'] as const) {
      const t: FwdTally = { matches: 0, bands: [0, 0, 0, 0, 0, 0], aerial: 0, aerialWon: 0, runs: 0, offside: 0, shots: 0, headers: 0, oneOnOnes: 0, xg: 0, goals: 0 };
      run(s, plan(kind, p), kind === 'orta' ? 7000 : 8000, (ms) => {
        t.matches++;
        const mp = ms.players.find((x) => x.id === p.id)!;
        t.aerial += mp.c[CT.aerial]!;
        t.aerialWon += mp.c[CT.aerialWon]!;
        for (const e of ms.events) {
          if (e.s !== 0) continue;
          if (e.p === p.id || e.q === p.id) t.bands[Math.floor(e.z / 3)]!++;
          if (e.p !== p.id) continue;
          if (e.t === EV.entry && e.x === ENTRY.through) t.runs++;
          if (e.t === EV.offside) t.offside++;
          if (SHOTS.has(e.t)) {
            t.shots++;
            if (e.x === SHOT.header) t.headers++;
            if (e.x === SHOT.oneOnOne) t.oneOnOnes++;
            t.xg += (e.g ?? 0) / 1000;
            if (e.t === EV.goal) t.goals++;
          }
        }
      });
      const all = t.bands.reduce((x, y) => x + y, 0);
      const zones = [t.bands[0]! + t.bands[1]! + t.bands[2]!, t.bands[3]!, t.bands[4]!, t.bands[5]!].map((x) => pct(x, all)).join(' / ');
      rows.push(
        `| ${name} | ${kind === 'orta' ? 'orta ağırlıklı' : 'ara paslı kontra'} | ${t.matches} | ${zones} | ${t.aerialWon}/${t.aerial} (${pct(t.aerialWon, t.aerial)}) | ${t.runs} / ${t.offside} | ${per(t.shots, t.matches)} | ${t.headers} | ${t.oneOnOnes} | ${per(t.xg, t.shots, 3)} | ${t.goals} |`,
      );
    }
  }
  const shown = (p: Player): number => shownOverall(ratingAt(p.attrs, p.pos, P.ST));
  return { rows, same: shown(a) === shown(b) };
}

// ---------------------------------------------------------------------------------------------------------------------
// Orta sahalar

function midfielders(): { rows: string[]; same: boolean } {
  let maker!: PackSquadPlayer;
  let winner!: PackSquadPlayer;
  const s = scene('veri-orta', (team) => {
    // Başlangıçta kulüpte olan (sonradan gelmeyen) orta sahalar; az kalırsa öbür saha oyuncuları orta sahaya alınır.
    const present = team.filter((p) => p.pos !== 'G' && (p.move === undefined || p.move.date <= '2026-07-01'));
    const mid = [...present.filter((p) => p.pos === 'M'), ...present.filter((p) => p.pos !== 'M')];
    maker = mid[0]!;
    winner = mid[1]!;
    for (const e of [maker, winner]) {
      e.pos = 'M';
      e.p = 'MC';
      e.ovr = 75;
      e.pot = 77;
      delete e.alt;
      delete e.plus;
      delete e.minus;
    }
    maker.attrs = { passing: 18, vision: 18, decisions: 17, firstTouch: 17, tackling: 8, marking: 8 };
    winner.attrs = { tackling: 18, marking: 17, workRate: 18, aggression: 16, passing: 9, vision: 8 };
  });
  const a = s.find(maker);
  const b = s.find(winner);
  const base = createTactic(F433);
  pickLineup(base, s.squad, (p) => p.id !== a.id && p.id !== b.id, 9, false);
  const mc = base.slots.findIndex((x) => x.pos === P.MC);
  const rows: string[] = [
    '| Orta saha | Maç | Pas/maç | İsabet | Kilit pas/maç | Top kapma + araya girme/maç | Kayıp/maç | Takım xG/maç | Rakip xG/maç | Topa sahip olma |',
    '|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|',
  ];
  for (const [name, p] of [['oyun kurucu', a], ['top kazanan', b]] as const) {
    const t = cloneTactic(base);
    t.slots[mc]!.player = p.id;
    t.bench = t.bench.filter((id) => id !== p.id);
    let n = 0;
    let pass = 0;
    let ok = 0;
    let key = 0;
    let win = 0;
    let lost = 0;
    let xg = 0;
    let xga = 0;
    let poss = 0;
    let all = 0;
    run(s, t, 9000, (ms) => {
      n++;
      const mp = ms.players.find((x) => x.id === p.id)!;
      pass += mp.c[CT.pass]!;
      ok += mp.c[CT.passOk]!;
      key += mp.c[CT.key]!;
      win += mp.c[CT.tackle]! + mp.c[CT.intercept]!;
      lost += mp.c[CT.lost]!;
      xg += ms.teams[0].stats.xg;
      xga += ms.teams[1].stats.xg;
      poss += ms.teams[0].stats.poss;
      all += ms.teams[0].stats.poss + ms.teams[1].stats.poss;
    });
    rows.push(`| ${name} | ${n} | ${per(pass, n, 1)} | ${pct(ok, pass)} | ${per(key, n)} | ${per(win, n)} | ${per(lost, n)} | ${per(xg, n)} | ${per(xga, n)} | ${pct(poss, all)} |`);
  }
  const shown = (p: Player): number => shownOverall(ratingAt(p.attrs, p.pos, P.MC));
  return { rows, same: shown(a) === shown(b) };
}

describe.runIf(process.env.VERI_PROFIL)('bölüm 7 — profil ölçümü (bugünkü maç motoru)', () => {
  it('aynı güçte iki forvet ve iki orta saha ölçülür, tablo dosyaya yazılır', () => {
    const f = forwards();
    const m = midfielders();
    expect(f.same).toBe(true);
    expect(m.same).toBe(true);
    writeFileSync(process.env.VERI_PROFIL!, [
      `Bugünkü maç motoru; kulüp ${CLUB}, 4-3-3, ${REPS} tur × 17 rakip; aynı maç anahtarı her bileşimde ortak.`, '',
      ...f.rows, '', ...m.rows, '',
    ].join('\n'));
  }, 900_000);
});
