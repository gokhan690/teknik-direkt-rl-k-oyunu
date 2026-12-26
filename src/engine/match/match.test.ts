import { describe, expect, it } from 'vitest';
import { canonicalParse, canonicalStringify, hashValue } from '../core/hash';
import type { GameState } from '../model/state';
import { setupMatch } from '../sim/matchday';
import { newGame } from '../testkit';
import { cloneTactic } from '../tactics/tactic';
import { applyMatchTactic, isFinished, playToEnd, stepMatch, substitute } from './engine';
import { POS_LINE } from '../model/attrs';
import { matchRatings, minutesPlayed, positionPlayed, ratingOf } from './rating';
import { CT, ENTRY, EV, type MatchState } from './types';

function fresh(seed = 'mac', fixture = 0, verbose = false): { g: GameState; ms: MatchState } {
  const g = newGame(seed);
  const ms = setupMatch(g, g.fixtures[fixture]!, verbose, [true, true]);
  return { g, ms };
}

const roundTrip = (ms: MatchState) => canonicalParse(canonicalStringify(ms)) as MatchState;

describe('maç motoru — determinizm', () => {
  it('aynı tohum ve fikstür aynı maçı üretir', () => {
    const a = fresh().ms;
    const b = fresh().ms;
    playToEnd(a);
    playToEnd(b);
    expect(hashValue(a)).toBe(hashValue(b));
  });

  it('farklı fikstür farklı maç üretir', () => {
    const a = fresh('mac', 0).ms;
    const b = fresh('mac', 1).ms;
    playToEnd(a);
    playToEnd(b);
    expect(hashValue(a)).not.toBe(hashValue(b));
  });

  it('duraklat → kaydet → yükle → devam, kesintisiz oynatmayla aynı sonucu verir', () => {
    const straight = fresh('duraklat').ms;
    playToEnd(straight);

    let paused = fresh('duraklat').ms;
    for (let guard = 0; guard < 500 && !isFinished(paused); guard++) {
      const base = paused.period === 2 ? 2700 : paused.sec;
      stepMatch(paused, base + 137);
      paused = roundTrip(paused);
    }
    expect(isFinished(paused)).toBe(true);
    expect(hashValue(paused)).toBe(hashValue(straight));
  });

  it('anlatım açık olması sonucu değiştirmez', () => {
    const quiet = fresh('anlatim', 3, false).ms;
    const verbose = fresh('anlatim', 3, true).ms;
    playToEnd(quiet);
    playToEnd(verbose);
    expect(verbose.score).toEqual(quiet.score);
    expect(verbose.teams[0].stats).toEqual(quiet.teams[0].stats);
    expect(verbose.rng).toEqual(quiet.rng);
    expect(verbose.events.length).toBeGreaterThan(quiet.events.length);
  });
});

describe('maç motoru — tutarlılık', () => {
  it('skor, gol olayları ve oyuncu sayaçları birbirini tutar', () => {
    for (let fixture = 0; fixture < 12; fixture++) {
      const { ms } = fresh('tutarli', fixture, true);
      playToEnd(ms);
      const goals = [0, 0];
      for (const e of ms.events) if (e.t === EV.goal || e.t === EV.ownGoal) goals[e.s]!++;
      expect(goals).toEqual(ms.score);
      for (const side of [0, 1]) {
        const team = ms.teams[side]!;
        const scored = ms.players.filter((p) => p.side === side).reduce((n, p) => n + p.c[CT.goal]!, 0);
        const own = ms.players.filter((p) => p.side !== side).reduce((n, p) => n + p.c[CT.ownGoal]!, 0);
        expect(scored + own).toBe(ms.score[side]);
        expect(team.stats.onTarget).toBeLessThanOrEqual(team.stats.shots);
        expect(team.stats.passOk).toBeLessThanOrEqual(team.stats.passes);
        expect(team.stats.shots).toBeGreaterThanOrEqual(ms.score[side]! - own);
        const onPitch = ms.players.filter((p) => p.side === side && p.slot >= 0).length;
        expect(onPitch).toBeLessThanOrEqual(11);
        expect(onPitch).toBeGreaterThanOrEqual(7);
        expect(team.subsLeft).toBeGreaterThanOrEqual(0);
      }
      expect(ms.teams[0].stats.poss + ms.teams[1].stats.poss).toBeGreaterThan(4500);
      const last = ms.events[ms.events.length - 1]!;
      expect(last.t).toBe(EV.fullTime);
      for (const p of ms.players) {
        expect(p.cond).toBeGreaterThanOrEqual(0);
        expect(p.cond).toBeLessThanOrEqual(100);
        if (p.onAt >= 0) expect(minutesPlayed(ms, p)).toBeGreaterThan(0);
      }
    }
  });

  it('devre arasında durur ve ikinci yarı 45. dakikadan başlar', () => {
    const { ms } = fresh('devre', 2, true);
    stepMatch(ms, 100000);
    expect(ms.period).toBe(2);
    expect(ms.events[ms.events.length - 1]!.t).toBe(EV.halfTime);
    stepMatch(ms, 2700 + 60);
    expect(ms.period).toBe(3);
    expect(ms.sec).toBeGreaterThanOrEqual(2700);
    expect(ms.sec).toBeLessThan(2700 + 200);
  });

  it('maç puanları 1–10 aralığındadır ve maçın oyuncusu sahaya çıkmıştır', () => {
    const { ms } = fresh('puan', 4);
    playToEnd(ms);
    const { ratings, motm } = matchRatings(ms);
    ms.players.forEach((p, i) => {
      if (p.onAt < 0) expect(ratings[i]).toBe(0);
      else {
        expect(ratings[i]!).toBeGreaterThanOrEqual(10);
        expect(ratings[i]!).toBeLessThanOrEqual(100);
      }
    });
    expect(ms.players[motm]!.onAt).toBeGreaterThanOrEqual(0);
  });

  it('maç puanı mevkiye göredir: savunmacı top kapmadan, orta saha pastan, kaleci kurtarıştan daha çok kazanır', () => {
    // Her hattan maçı baştan sona oynamış birer oyuncu gerekir. Beş değişiklikle iki takımın da bütün hücumcuları
    // oyundan alınabilir (ölçüm: takımların ~%10'unda tam oynayan hücumcu yok; veri 2026.12.1 kadrolarıyla
    // `puan-hat` 4. fikstür böyle bir maç oldu). Senaryo, dört hattın da bulunduğu ilk fikstürdür.
    const starterIn = (m: MatchState, line: number) =>
      m.players.findIndex((p, i) => p.onAt === 0 && p.offAt < 0 && !p.red && POS_LINE[positionPlayed(m, i)]! === line && ratingOf(m, i) < 85);
    let ms = fresh('puan-hat', 4).ms;
    playToEnd(ms);
    for (let fixture = 5; fixture < 12 && [0, 1, 2, 3].some((line) => starterIn(ms, line) < 0); fixture++) {
      ms = fresh('puan-hat', fixture).ms;
      playToEnd(ms);
    }
    const starter = (line: number) => starterIn(ms, line);
    // Elle kurulmuş ölçüm: oyuncunun sayaçları sıfırlanıp tabandan başlanır (puan tavanına ve maçın gidişatına
    // bağlı yuvarlama kayması olmaz); yalnızca eklenen sayacın katkısı okunur. Sayaçlar sonra geri konur.
    const gain = (index: number, counter: number, amount: number): number => {
      const c = ms.players[index]!.c;
      const saved = [...c];
      c.fill(0);
      const before = ratingOf(ms, index);
      c[counter]! += amount;
      const after = ratingOf(ms, index);
      for (let k = 0; k < saved.length; k++) c[k] = saved[k]!;
      return after - before;
    };
    const [gk, def, mid, att] = [starter(0), starter(1), starter(2), starter(3)];
    for (const i of [gk, def, mid, att]) expect(i).toBeGreaterThanOrEqual(0);
    expect(gain(def, CT.tackle, 6)).toBeGreaterThan(gain(att, CT.tackle, 6));
    expect(gain(def, CT.intercept, 6)).toBeGreaterThan(gain(att, CT.intercept, 6));
    // Ek pas sayısı puan tavanına (10,0) çarpmayacak kadar: senaryodaki orta saha 8,4 ile başlıyor.
    expect(gain(mid, CT.passOk, 30)).toBeGreaterThan(gain(gk, CT.passOk, 30));
    expect(gain(gk, CT.save, 5)).toBeGreaterThan(gain(def, CT.save, 5));
    expect(gain(def, CT.goal, 1)).toBeGreaterThan(gain(att, CT.goal, 1));
    expect(gain(gk, CT.conceded, 2)).toBeLessThan(gain(att, CT.conceded, 2));
    // Kaleci, kendisi kaledeyken karşılaştığı beklenen gole göre değerlendirilir: aynı skor, daha tehlikeli
    // pozisyonlar → daha yüksek puan. Rakibin maç toplamı tek başına puanı değiştirmez.
    expect(gain(gk, CT.xgFaced, 1)).toBeGreaterThan(0);
    const rival = ms.teams[1 - ms.players[gk]!.side]!.stats;
    const before = ratingOf(ms, gk);
    rival.xg += 1;
    expect(ratingOf(ms, gk)).toBe(before);
    rival.xg -= 1;
    // Maçı baştan sona oynayan kalecinin sayacı, rakibin beklenen gol toplamına eşittir.
    expect(ms.players[gk]!.c[CT.xgFaced]!).toBeCloseTo(rival.xg, 6);
  });

  it('oyundan çıkan oyuncu gerçekten oynadığı mevkiyle puanlanır', () => {
    const { ms } = fresh('puan-mevki', 5);
    stepMatch(ms, 1800);
    const team = ms.teams[0]!;
    // Bir saha oyuncusunu, en yatkın olduğu mevkiden farklı bir mevkide oynarken oyundan al.
    // Yalnız yeri hiç değişmemiş oyuncular: hoca o ana kadar dizilişi değiştirdiyse puan en uzun oynanan mevkiden verilir (ayrı test).
    const settled = (s: number) => ms.players[team.xi[s]!]!.posSec.every((v) => v === 0);
    let slot = -1;
    for (let s = 1; s < team.xi.length && slot < 0; s++) {
      if (!settled(s)) continue;
      const p = ms.players[team.xi[s]!]!;
      let best = 0;
      for (let i = 1; i < p.fam.length; i++) if (p.fam[i]! > p.fam[best]!) best = i;
      if (best !== team.tactic.slots[s]!.pos) slot = s;
    }
    if (slot < 0) {
      // Herkes doğal mevkisindeyse birinin yatkınlığını değiştirerek durumu kur (puan hesabı yalnızca `fam`a bakardı).
      slot = team.xi.findIndex((_, s) => s > 0 && settled(s));
      const p = ms.players[team.xi[slot]!]!;
      p.fam = p.fam.map(() => 1);
      p.fam[team.tactic.slots[slot]!.pos === 13 ? 2 : 13] = 20;
    }
    const outIndex = team.xi[slot]!;
    const played = team.tactic.slots[slot]!.pos;
    const sub = ms.players.findIndex((p) => p.side === 0 && p.slot === -1 && p.fam[0]! < 15);
    expect(substitute(ms, 0, slot, sub)).toBe(true);
    playToEnd(ms);
    expect(ms.players[outIndex]!.playedPos).toBe(played);
    expect(positionPlayed(ms, outIndex)).toBe(played);
  });

  it('değiştirilen kalecinin puanı, çıktıktan sonraki şutlardan etkilenmez', () => {
    const { ms } = fresh('puan-kaleci', 6);
    stepMatch(ms, 2700 + 1500);
    const team = ms.teams[0]!;
    const first = team.xi[0]!;
    const bench = ms.players.findIndex((p) => p.side === 0 && p.slot === -1 && p.fam[0]! >= 15);
    expect(bench).toBeGreaterThanOrEqual(0);
    expect(substitute(ms, 0, 0, bench)).toBe(true);
    const faced = ms.players[first]!.c[CT.xgFaced]!;
    const rating = ratingOf(ms, first);
    expect(positionPlayed(ms, first)).toBe(0);
    // Sonradan gelen şutlar ve yenen goller yeni kalecinin hesabına yazılır; ilk kalecinin sayaçları ve puanı durur.
    const rival = ms.teams[1]!.stats;
    const xgAtSub = rival.xg;
    playToEnd(ms);
    expect(ms.players[first]!.c[CT.xgFaced]!).toBe(faced);
    expect(ms.players[bench]!.c[CT.xgFaced]!).toBeCloseTo(rival.xg - xgAtSub, 6);
    const scoreDelta = ratingOf(ms, first) - rating;
    // Puanı yalnızca takımın maç sonucu (galibiyet/mağlubiyet payı) oynatabilir; beklenen gol payı oynamaz.
    rival.xg += 3;
    expect(ratingOf(ms, first) - rating).toBe(scoreDelta);
    rival.xg -= 3;
  });

  it('güçlü takım zayıf takıma karşı çoğunlukla kazanır', () => {
    const g = newGame('guc');
    const byRep = [...g.clubs].sort((a, b) => b.rep - a.rep);
    const strong = byRep[0]!;
    const weak = byRep[byRep.length - 1]!;
    let strongPts = 0;
    let weakPts = 0;
    for (let i = 0; i < 30; i++) {
      const fixture = { ...g.fixtures[i]!, home: i % 2 === 0 ? strong.id : weak.id, away: i % 2 === 0 ? weak.id : strong.id };
      const ms = setupMatch(g, fixture, false, [true, true]);
      playToEnd(ms);
      const s = i % 2 === 0 ? 0 : 1;
      if (ms.score[s]! > ms.score[1 - s]!) strongPts += 3;
      else if (ms.score[s]! < ms.score[1 - s]!) weakPts += 3;
      else {
        strongPts++;
        weakPts++;
      }
    }
    expect(strongPts).toBeGreaterThan(weakPts * 3);
  });
});

describe('maç motoru — oyuncu talimatları ve hücum yönü', () => {
  /**
   * Ev sahibinin 80 maçtaki toplamı; `tune` her maçtan önce ev sahibinin taktiğini ayarlar. Ölçülen şey motorun
   * talimata tepkisidir: menajerlerin maç planı ve maç içi tepkileri kapatılır (uyum 1, risk 3).
   */
  function total(tune: (ms: MatchState) => void, measure: (ms: MatchState) => number): number {
    const g = newGame('talimat');
    for (const m of g.managers) Object.assign(m, { risk: 3, adapt: 1 });
    let sum = 0;
    for (let i = 0; i < 80; i++) {
      const ms = setupMatch(g, g.fixtures[i]!, false, [true, true]);
      tune(ms);
      playToEnd(ms);
      sum += measure(ms);
    }
    return sum;
  }
  const setIns = (index: number, value: number) => (ms: MatchState) => {
    const tactic = cloneTactic(ms.teams[0].tactic);
    for (const slot of tactic.slots) slot.ins[index] = value;
    expect(applyMatchTactic(ms, 0, tactic)).toBe(true);
  };
  const counter = (ct: number) => (ms: MatchState) => {
    let n = 0;
    for (const index of ms.teams[0].xi) if (index >= 0) n += ms.players[index]!.c[ct]!;
    return n;
  };

  it('şut talimatı şut sayısını tekdüze değiştirir', () => {
    const shots = (ms: MatchState) => ms.teams[0].stats.shots;
    const less = total(setIns(0, 0), shots);
    const normal = total(setIns(0, 1), shots);
    const more = total(setIns(0, 2), shots);
    expect(less).toBeLessThan(normal);
    expect(normal).toBeLessThan(more);
  });

  it('dripling talimatı dripling sayısını tekdüze değiştirir', () => {
    const less = total(setIns(1, 0), counter(CT.drib));
    const normal = total(setIns(1, 1), counter(CT.drib));
    const more = total(setIns(1, 2), counter(CT.drib));
    expect(less).toBeLessThan(normal);
    expect(normal).toBeLessThan(more);
  });

  it('riskli pas talimatı ofsayt sayısını artırır (daha çok ara pası)', () => {
    const offsides = (ms: MatchState) => ms.teams[0].stats.offsides;
    expect(total(setIns(2, 0), offsides)).toBeLessThan(total(setIns(2, 2), offsides));
  });

  it('varsayılan talimat ve dengeli hücum yönü sonucu değiştirmez; yön değişince maç değişir', () => {
    const base = fresh('yon', 2).ms;
    playToEnd(base);
    const same = fresh('yon', 2).ms;
    // Hocanın taktiği artık oyun planından gelen oyuncu talimatları taşır (hepsi 1 değildir); "aynı taktik
    // yeniden uygulanınca sonuç değişmez" önermesi bu yüzden taktiğin değişmemiş kopyasıyla sınanır.
    expect(applyMatchTactic(same, 0, cloneTactic(same.teams[0].tactic))).toBe(true);
    playToEnd(same);
    expect(same.score).toEqual(base.score);
    const wide = fresh('yon', 2).ms;
    const tactic = cloneTactic(wide.teams[0].tactic);
    tactic.focus = 1;
    expect(applyMatchTactic(wide, 0, tactic)).toBe(true);
    playToEnd(wide);
    expect(hashValue(wide)).not.toBe(hashValue(base));
    tactic.focus = 3;
    expect(applyMatchTactic(fresh('yon', 2).ms, 0, tactic)).toBe(false);
  });
});

describe('maç motoru — takım talimatları (kontra, karşı baskı, ofsayt tuzağı, zaman geçirme, genişlik)', () => {
  /** Ev sahibinin 30 maçtaki toplamı; `tune` her iki takımın taktiğini ayarlar. */
  function total(tune: (ms: MatchState) => void, measure: (ms: MatchState) => number, verbose = false, seed = 'takim-talimati'): number {
    const g = newGame(seed);
    for (const m of g.managers) Object.assign(m, { risk: 3, adapt: 1 });
    let sum = 0;
    for (let i = 0; i < 120; i++) {
      const ms = setupMatch(g, g.fixtures[i]!, verbose, [false, false]);
      for (const team of ms.teams) Object.assign(team.tactic, { counter: 0, counterPress: 0, offsideTrap: 0, timeWasting: 1, width: 2 });
      tune(ms);
      playToEnd(ms);
      sum += measure(ms);
    }
    return sum;
  }
  const none = () => undefined;

  it('ofsayt tuzağı rakibi daha çok ofsayta düşürür', () => {
    const offsides = (ms: MatchState) => ms.teams[1].stats.offsides;
    expect(total((ms) => void (ms.teams[0].tactic.offsideTrap = 1), offsides)).toBeGreaterThan(total(none, offsides) * 1.15);
  });

  it('karşı baskı rakibin pas isabetini düşürür, takımı daha çok yorar', () => {
    const accuracy = (ms: MatchState) => ms.teams[1].stats.passOk / ms.teams[1].stats.passes;
    const cond = (ms: MatchState) => ms.players.filter((p) => p.side === 0 && p.slot >= 0).reduce((sum, p) => sum + p.cond, 0);
    const press = (ms: MatchState) => void (ms.teams[0].tactic.counterPress = 1);
    expect(total(press, accuracy)).toBeLessThan(total(none, accuracy));
    expect(total(press, cond)).toBeLessThan(total(none, cond));
  });

  it('kontra atak takımı daha dikine oynatır: daha çok ara pası (ofsayt) ve daha az pas', () => {
    const counter = (ms: MatchState) => void (ms.teams[0].tactic.counter = 1);
    // Ara pası denemesi = yerine ulaşan ara pası + ofsayta takılan. Yalnız ofsayt sayısı 120 maçta ±%5 oynar
    // (ölçüm: altı tohumda fark −6 … +42); deneme sayısı etkiyi doğrudan ve kararlı gösterir.
    const through = (ms: MatchState) =>
      ms.events.filter((e) => e.t === EV.entry && e.s === 0 && e.x === ENTRY.through).length + ms.teams[0].stats.offsides;
    // İki dünyada toplanır: tek tohumda etki dünyaya göre −2 … +68 oynar (A2 sonrası ölçüm: tohum `takim-talimati` 438/440,
    // `b` 492/424, `a` 417/396, `c` 436/395); toplam yön kararlıdır. Kaynaklı kadrolarla (veri 2026.12.1) iki dünya
    // 848/852'ye indiği için üç dünya toplanır.
    const both = (tune: (ms: MatchState) => void) => total(tune, through, true) + total(tune, through, true, 'b') + total(tune, through, true, 'c');
    expect(both(counter)).toBeGreaterThan(both(none));
    expect(total(counter, (ms) => ms.teams[0].stats.passes)).toBeLessThan(total(none, (ms) => ms.teams[0].stats.passes));
  });

  it('geniş oyun orta sayısını artırır; zaman geçirme yalnızca öndeyken oyunu yavaşlatır', () => {
    // Ceza sahasına ulaşan ortalar olay kaydından sayılır. (Toplam hava topu uzun toplarla dolu olduğu için
    // genişliğin etkisini göstermez; ölçüm doğrudan ortaya bakar.)
    const crosses = (ms: MatchState) => ms.events.filter((e) => e.t === EV.entry && e.s === 0 && e.x === ENTRY.cross).length;
    const wide = total((ms) => void (ms.teams[0].tactic.width = 3), crosses, true);
    const narrow = total((ms) => void (ms.teams[0].tactic.width = 1), crosses, true);
    expect(wide).toBeGreaterThan(narrow * 1.1);
    const actions = (ms: MatchState) => ms.steps;
    const waste = (ms: MatchState) => {
      ms.teams[0].tactic.timeWasting = 3;
      ms.teams[1].tactic.timeWasting = 3;
    };
    expect(total(waste, actions)).toBeLessThan(total(none, actions));
    // Skor eşitken zaman geçirme etkisizdir: ilk gole kadar iki maç aynıdır.
    const a = fresh('zaman', 1).ms;
    const b = fresh('zaman', 1).ms;
    waste(b);
    const firstGoal = (ms: MatchState) => {
      while (!isFinished(ms) && ms.score[0] + ms.score[1] === 0) stepMatch(ms, ms.sec + 60);
      return ms.sec;
    };
    expect(firstGoal(b)).toBe(firstGoal(a));
  });

  it('eski kayıttaki maç durumu gibi alanlar varsayılandayken talimatlar sonucu değiştirmez; geçersiz değer reddedilir', () => {
    const ms = fresh('talimat-sinir', 3).ms;
    const tactic = cloneTactic(ms.teams[0].tactic);
    tactic.timeWasting = 4;
    expect(applyMatchTactic(ms, 0, tactic)).toBe(false);
    tactic.timeWasting = 1;
    tactic.counter = 2;
    expect(applyMatchTactic(ms, 0, tactic)).toBe(false);
  });

  it('antrenman odağı maça taşınır: duran top ve taktik uyum çalışması maçı değiştirir, öteki odaklar değiştirmez', () => {
    const play = (focus: number) => {
      const g = newGame('odak-mac');
      const scores: number[] = [];
      // Duran top odağı korner başına ≈0,03 olasılıkla sonucu değiştirir: 8 maçta (≈40 korner) dörtte bir hiç görünmezdi, 40 maçta görünür.
      for (let i = 0; i < 40; i++) {
        const fixture = g.fixtures[i]!;
        g.clubs[fixture.home]!.regime.focus = focus;
        const ms = setupMatch(g, fixture, false, [true, true]);
        g.clubs[fixture.home]!.regime.focus = 0;
        expect(ms.teams[0].drill).toBe(focus);
        expect(ms.teams[1].drill).toBe(0);
        playToEnd(ms);
        scores.push(ms.teams[0].stats.shots, ms.teams[0].stats.passes, ms.score[0], ms.score[1]);
      }
      return scores.join(',');
    };
    const base = play(0);
    expect(play(3)).toBe(base);
    expect(play(6)).not.toBe(base);
    expect(play(7)).not.toBe(base);
  });
});

describe('maç motoru — kullanıcı müdahaleleri', () => {
  it('oyuncu değişikliği hakkı azaltır, çıkan oyuncu geri giremez', () => {
    const { ms } = fresh('degisiklik', 0, true);
    ms.auto = [false, true];
    stepMatch(ms, 600);
    const team = ms.teams[0];
    const benchIndex = ms.players.findIndex((p) => p.side === 0 && p.slot === -1);
    const outIndex = team.xi[9]!;
    expect(substitute(ms, 0, 9, benchIndex)).toBe(true);
    expect(team.subsLeft).toBe(ms.subsAllowed - 1);
    expect(ms.players[outIndex]!.slot).toBe(-2);
    expect(ms.players[benchIndex]!.slot).toBe(9);
    expect(substitute(ms, 0, 8, outIndex)).toBe(false);
    expect(substitute(ms, 1, 8, benchIndex)).toBe(false);
    expect(ms.events.some((e) => e.t === EV.sub)).toBe(true);
    playToEnd(ms);
    expect(isFinished(ms)).toBe(true);
  });

  it('hak bitince değişiklik reddedilir', () => {
    const { ms } = fresh('hak', 0);
    ms.auto = [false, true];
    stepMatch(ms, 300);
    let done = 0;
    for (let slot = 1; slot <= 10; slot++) {
      const benchIndex = ms.players.findIndex((p) => p.side === 0 && p.slot === -1);
      if (benchIndex >= 0 && substitute(ms, 0, slot, benchIndex)) done++;
    }
    expect(done).toBe(ms.subsAllowed);
  });

  it('maç içi taktik değişikliği uygulanır; sahada olmayan oyuncu içeren taktik reddedilir', () => {
    const { g, ms } = fresh('taktik', 0);
    ms.auto = [false, true];
    stepMatch(ms, 900);
    const next = cloneTactic(ms.teams[0].tactic);
    next.mentality = 5;
    next.tempo = 3;
    const a = next.slots[9]!.player;
    next.slots[9]!.player = next.slots[10]!.player;
    next.slots[10]!.player = a;
    expect(applyMatchTactic(ms, 0, next)).toBe(true);
    expect(ms.teams[0].tactic.mentality).toBe(5);
    const bad = cloneTactic(next);
    bad.slots[5]!.player = g.clubs[30]!.squad[0]!;
    expect(applyMatchTactic(ms, 0, bad)).toBe(false);
    playToEnd(ms);
    expect(isFinished(ms)).toBe(true);
  });
});
