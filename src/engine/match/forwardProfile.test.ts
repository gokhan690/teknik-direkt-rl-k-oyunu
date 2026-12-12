/**
 * A3 kabul testi: aynı genel güçte iki forvet (hava topçusu / koşucu), aynı
 * rakiplere karşı orta ağırlıklı ve savunma arkasına pas atan iki planla çok
 * maçta denenir. Tek maç skoruna bakılmaz; toplamlar karşılaştırılır.
 *
 * Forvetler paket yolundan gelir: aynı `ovr`, farklı ölçülmüş `attrs`.
 */
import { describe, expect, it } from 'vitest';
import { DEFAULT_PACK } from '../datapack/defaultPack';
import { packKeys, type DataPack } from '../datapack/schema';
import { A, P } from '../model/attrs';
import type { Player } from '../model/state';
import { ratingAt } from '../player/rating';
import { shownOverall } from '../player/scale';
import { prepareLineup } from '../sim/matchday';
import { createGame } from '../sim/newGame';
import { pickLineup } from '../tactics/select';
import { cloneTactic, createTactic } from '../tactics/tactic';
import { squadOf } from '../world/lookup';
import { createMatch, playToEnd } from './engine';
import { CT, ENTRY, EV, SHOT } from './types';

const CLUB = 8;
// Tekrar sayısı (her tekrar 17 rakip). Birleşik dünyanın on birinde 8 tekrar (136 maç) plan etkisini gürültüden
// ayıramıyordu: hava topçusunda ara/orta planı başarılı ara pası oranı 32 tekrarda 846/807 = 1.05 iken 8 tekrarda
// 197/212, 16 tekrarda 407/413 çıkıyor. 24, 32, 40 ve 48 tekrarda bütün sınamalar geçer; eşikler değişmedi.
const REPS = 32;
const ROLE_TARGET = 18;
const ROLE_ADVANCED = 17;

type Plan = 'orta' | 'ara';

interface Tally {
  matches: number;
  aerial: number;
  aerialWon: number;
  through: number;
  offside: number;
  headers: number;
  oneOnOnes: number;
  shots: number;
  crosses: number;
  teamThrough: number;
}

function scene() {
  const pack = JSON.parse(JSON.stringify(DEFAULT_PACK)) as DataPack;
  pack.id = 'test-iki-forvet';
  // Başlangıçta kulüpte olan forvetler (1 Temmuz 2026'dan sonra gelen oyuncu başlangıç kadrosunda yoktur).
  const forwards = pack.nations[0]!.leagues[0]!.teams![CLUB]!.players.filter((p) => p.pos === 'F' && (p.move === undefined || p.move.date <= '2026-07-01'));
  const air = forwards[0]!;
  const run = forwards[1]!;
  for (const e of [air, run]) {
    e.p = 'ST';
    e.ovr = 76;
    e.pot = 78;
    delete e.alt;
    delete e.plus;
    delete e.minus;
  }
  air.attrs = { heading: 18, jumping: 18, strength: 17, pace: 9, acceleration: 9, offTheBall: 10 };
  run.attrs = { pace: 18, acceleration: 18, offTheBall: 17, heading: 9, jumping: 9, strength: 10 };
  const keys = packKeys(pack);
  const g = createGame({ seed: 'iki-forvet', managerName: 'T', clubId: CLUB, pack });
  const club = g.clubs[CLUB]!;
  const squad = squadOf(g, club);
  const byKey = (key: string | undefined) => squad.find((p) => p.data?.key === key)!;
  const aerial = byKey(keys.get(air));
  const runner = byKey(keys.get(run));
  // Aynı on bir: iki forvet dışarıda seçilir, yalnızca forvet yuvası değişir.
  const base = createTactic(3);
  pickLineup(base, squad, (p) => p.id !== aerial.id && p.id !== runner.id, 9, false);
  const stSlot = base.slots.findIndex((s) => s.pos === P.ST);
  // Korner atıcısı dört bileşimde aynı oyuncudur. Tercih boşsa motor her kornerde o anki en iyi orta yapanı seçer;
  // kaynaklı kadroda (veri 2026.12.1) denenen hava topçusu bu sayede kornerlerin yarısını kendisi kullanıp kafa
  // vuramıyordu (186 kornerin 87'si), ölçülen fark profil değil atıcı seçimi oluyordu. Forvet yuvası dışındaki
  // saha oyuncularından en iyi orta yapan (motorun `cross` karışımı) atıcı yapılır.
  const crossValue = (p: Player) => p.attrs[A.crossing]! * 0.6 + p.attrs[A.vision]! * 0.2 + p.attrs[A.decisions]! * 0.2;
  const others = base.slots.filter((s, i) => i !== stSlot && s.pos !== P.GK && s.player !== null).map((s) => squad.find((p) => p.id === s.player)!);
  base.corners = others.reduce((a, b) => (crossValue(b) > crossValue(a) ? b : a)).id;
  const rivals = g.clubs.filter((c) => c.comp === club.comp && c.id !== club.id);
  for (const c of rivals) prepareLineup(g, c);

  function tactic(plan: Plan, striker: Player) {
    const t = cloneTactic(base);
    const slot = t.slots[stSlot]!;
    slot.player = striker.id;
    t.bench = t.bench.filter((id) => id !== striker.id);
    if (plan === 'orta') {
      t.width = 3;
      t.focus = 1;
      slot.role = ROLE_TARGET;
    } else {
      t.width = 1;
      t.focus = 2;
      slot.role = ROLE_ADVANCED;
      for (const s of t.slots) if (s.pos === P.MC || s.pos === P.DM) s.ins[2] = 2;
    }
    return t;
  }

  function play(striker: Player, plan: Plan): Tally {
    const out: Tally = {
      matches: 0,
      aerial: 0,
      aerialWon: 0,
      through: 0,
      offside: 0,
      headers: 0,
      oneOnOnes: 0,
      shots: 0,
      crosses: 0,
      teamThrough: 0,
    };
    for (let r = 0; r < REPS; r++) {
      for (const rival of rivals) {
        // Aynı maç anahtarı dört bileşimde de kullanılır: rakip ve zar akışı ortak.
        const ms = createMatch({
          fixture: 5000 + r * 100 + rival.id,
          seed: g.meta.seed,
          season: g.season,
          clubs: [club.id, rival.id],
          tactics: [tactic(plan, striker), cloneTactic(rival.tactic)],
          coaches: [null, null],
          squads: [squad, squadOf(g, rival)],
          subsAllowed: 5,
          verbose: true,
          auto: [false, false],
          neutral: true,
        });
        playToEnd(ms);
        out.matches++;
        const mp = ms.players.find((p) => p.id === striker.id)!;
        out.aerial += mp.c[CT.aerial]!;
        out.aerialWon += mp.c[CT.aerialWon]!;
        out.shots += mp.c[CT.shot]!;
        for (const e of ms.events) {
          if (e.s !== 0) continue;
          if (e.t === EV.entry && e.x === ENTRY.through) {
            out.teamThrough++;
            if (e.p === striker.id) out.through++;
          }
          if (e.t === EV.entry && e.x === ENTRY.cross) out.crosses++;
          if (e.p !== striker.id) continue;
          if (e.t === EV.offside) out.offside++;
          const shot =
            e.t === EV.goal ||
            e.t === EV.shotSaved ||
            e.t === EV.shotOff ||
            e.t === EV.shotBlocked ||
            e.t === EV.post;
          if (shot && e.x === SHOT.header) out.headers++;
          if (shot && e.x === SHOT.oneOnOne) out.oneOnOnes++;
        }
      }
    }
    return out;
  }

  return { aerial, runner, play };
}

const winRate = (t: Tally) => t.aerialWon / t.aerial;
/** Ara pas koşularında topa ulaşma payı (ofsayta düşmeyen koşular). */
const reach = (t: Tally) => t.through / (t.through + t.offside);

describe('aynı genel güçte iki forvet profili', () => {
  const s = scene();
  const res = {
    airCross: s.play(s.aerial, 'orta'),
    airThrough: s.play(s.aerial, 'ara'),
    runCross: s.play(s.runner, 'orta'),
    runThrough: s.play(s.runner, 'ara'),
  };

  it('iki forvetin görünen genel gücü aynıdır, profilleri ölçülmüş özelliklerden gelir', () => {
    const shown = (p: Player) => shownOverall(ratingAt(p.attrs, p.pos, P.ST));
    expect(shown(s.aerial)).toBe(76);
    expect(shown(s.runner)).toBe(76);
    expect(s.aerial.data?.measured.length).toBe(6);
    expect(s.runner.data?.measured.length).toBe(6);
    expect(res.airCross.matches).toBe(REPS * 17);
  });

  it('hava topçusu iki planda da daha çok hava topu kazanır', () => {
    expect(winRate(res.airCross)).toBeGreaterThan(winRate(res.runCross) + 0.05);
    expect(winRate(res.airThrough)).toBeGreaterThan(winRate(res.runThrough) + 0.05);
  });

  it('koşucu ara pasına daha çok ulaşır, daha az ofsayta düşer', () => {
    expect(reach(res.runCross)).toBeGreaterThan(reach(res.airCross) + 0.12);
    expect(reach(res.runThrough)).toBeGreaterThan(reach(res.airThrough) + 0.12);
    expect(res.runThrough.through).toBeGreaterThan(res.airThrough.through * 1.4);
    expect(res.runThrough.offside).toBeLessThan(res.airThrough.offside);
  });

  it('şut konumu profile göre ayrışır: kafa vuruşu / karşı karşıya', () => {
    const headShare = (t: Tally) => t.headers / t.shots;
    const oneShare = (t: Tally) => t.oneOnOnes / t.shots;
    expect(headShare(res.airCross)).toBeGreaterThan(headShare(res.runCross) + 0.05);
    expect(oneShare(res.runThrough)).toBeGreaterThan(oneShare(res.airThrough) + 0.04);
    expect(res.airCross.headers).toBeGreaterThan(res.runCross.headers * 1.2);
    expect(res.runThrough.oneOnOnes).toBeGreaterThan(res.airThrough.oneOnOnes * 1.4);
  });

  it('plan pozisyon üretimini değiştirir: orta planı orta, ara pas planı ara pas üretir', () => {
    expect(res.airCross.crosses).toBeGreaterThan(res.airThrough.crosses * 1.2);
    expect(res.runCross.crosses).toBeGreaterThan(res.runThrough.crosses * 1.2);
    expect(res.airThrough.teamThrough).toBeGreaterThan(res.airCross.teamThrough);
    expect(res.runThrough.teamThrough).toBeGreaterThan(res.runCross.teamThrough);
    expect(res.airThrough.teamThrough + res.runThrough.teamThrough).toBeGreaterThan(
      (res.airCross.teamThrough + res.runCross.teamThrough) * 1.1,
    );
    // Orta planı hava topçusuna kafa pozisyonu, ara pas planı koşucuya karşı karşıya üretir.
    expect(res.airCross.headers).toBeGreaterThan(res.airThrough.headers * 1.3);
    expect(res.airCross.headers).toBeGreaterThan(res.runThrough.oneOnOnes);
    expect(res.runThrough.oneOnOnes).toBeGreaterThan(res.runThrough.headers);
    expect(res.airCross.headers).toBeGreaterThan(res.airCross.oneOnOnes * 2);
  });
});
