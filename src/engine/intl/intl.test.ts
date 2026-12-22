import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { fromYmd } from '../core/gameDate';
import { stateProblems } from '../model/integrity';
import { deserializeGame, serializeGame } from '../save/save';
import { advance } from '../sim/advance';
import { runQuery } from '../sim/queries';
import type { GameState } from '../model/state';
import { newGame, newWorldGame, play, playUntilSeason, resolveStop } from '../testkit';
import { isAvailable } from '../world/lookup';
import { packOf } from '../world/pack';
import { callUp, missingLevel, qualifierPlan, qualifierRounds, roundRobin, STAGE } from './intl';

const I = BALANCE.intl;

describe('milli takımlar', () => {
  it('tek devreli lig: herkes herkesle bir kez oynar', () => {
    for (const n of [2, 3, 4, 5, 6]) {
      const rounds = roundRobin(n);
      const pairs = new Set<string>();
      for (const round of rounds) {
        const seen = new Set<number>();
        for (const [a, b] of round) {
          expect(seen.has(a) || seen.has(b)).toBe(false);
          seen.add(a);
          seen.add(b);
          pairs.add(a < b ? `${a}-${b}` : `${b}-${a}`);
        }
      }
      expect(pairs.size).toBe((n * (n - 1)) / 2);
    }
  });

  it('tek etkin ligli oyunda da ligi olan bütün ülkelerin milli takımı vardır; ligsiz ülkeler katılmaz', () => {
    const state = newGame('tek', 0);
    expect(state.nations.length).toBeGreaterThan(6);
    expect(state.intl.table).toHaveLength(6);
    expect(runQuery(state, 'intl', {}).table).toHaveLength(6);
    expect(runQuery(state, 'intl', {}).nations).toHaveLength(6);
  });

  it('ligi yüklenmemiş ülkenin eksik oyuncuları kendi üst liginin düzeyinden sayılır', () => {
    const g = newGame('milli-eksik');
    expect(missingLevel(g, 0)).toBe(BALANCE.intl.missingCa);
    for (let n = 1; n < 6; n++) {
      expect(missingLevel(g, n)).toBeGreaterThan(110);
      expect(missingLevel(g, n)).toBeLessThan(160);
    }
    const all = newWorldGame('milli-eksik', 0, [0, 1, 2, 3, 4, 5]);
    for (let n = 0; n < 6; n++) expect(missingLevel(all, n)).toBe(BALANCE.intl.missingCa);
  });

  it('eleme: az ülkede çift devreli (rövanşta ev sahibi değişir); turlar iki sezona ve turnuvasız yaza dağılır', () => {
    const rounds = qualifierRounds(6);
    expect(rounds).toHaveLength(10);
    const count = new Map<string, number>();
    for (const round of rounds) for (const [h, a] of round) count.set(`${h}-${a}`, (count.get(`${h}-${a}`) ?? 0) + 1);
    expect(count.size).toBe(30);
    expect([...count.values()].every((n) => n === 1)).toBe(true);
    expect(qualifierRounds(8)).toHaveLength(7);
    // 10 tur: sezon başına dört milli ara, kalan iki tur ilk sezonun haziranında; turnuva yazına eleme kalmaz.
    expect(qualifierPlan(10)).toEqual([[4, 2], [4, 0]]);
    expect(qualifierPlan(6)).toEqual([[3, 0], [3, 0]]);
    expect(qualifierPlan(2)).toEqual([[1, 0], [1, 0]]);
    const total = (n: number) => qualifierPlan(n).reduce((sum, [a, b]) => sum + a + b, 0);
    for (const n of [1, 2, 3, 6, 7, 10, 11, 14]) expect(total(n)).toBe(n);
  });

  it('altı ülke: ilk sezon eleme sezonudur; fikstür kulüp maçlarıyla çakışmaz, aday kadro 23 kişidir', () => {
    const state = newWorldGame('milli', 0, [0, 1, 2, 3, 4, 5], [0]);
    const intl = state.intl;
    expect(intl.table).toHaveLength(6);
    expect(intl.cycle).toBe(state.season);
    expect(intl.fixtures.filter((f) => f.stage === STAGE.group)).toHaveLength(18);
    expect(intl.fixtures.filter((f) => f.stage !== STAGE.group)).toHaveLength(0);
    const clubDays = new Set(state.fixtures.map((f) => f.day));
    for (const f of intl.fixtures) expect(clubDays.has(f.day)).toBe(false);
    // Dört maç günü sezon içinde (milli aralar), ikisi kulüp sezonu bittikten sonra haziranda.
    const lastClub = Math.max(...state.fixtures.map((f) => f.day));
    const days = [...new Set(intl.fixtures.map((f) => f.day))].sort((a, b) => a - b);
    expect(days.filter((d) => d < lastClub)).toHaveLength(I.breaks.length);
    expect(days).toHaveLength(6);
    const view = runQuery(state, 'intl', {});
    expect(view.cycle).toEqual({ from: state.season, finalsYear: state.season + 2, phase: 1, phases: 2, finals: false, kind: 0, summer: 0 });
    for (let n = 0; n < 6; n++) {
      const squad = callUp(state, n);
      expect(squad).toHaveLength(I.squad);
      expect(squad.every((p) => p.nation === n && p.clubId !== null && p.injury === null)).toBe(true);
      expect(squad.filter((p) => p.pos[0]! >= 15)).toHaveLength(I.keepers);
    }
  });

  it('milli maçlar ve yorgunluk işlenir; ilk sezon şampiyon çıkmaz, tablo ikinci sezona taşınır', () => {
    const state = newWorldGame('turnuva', 0, [0, 1, 2, 3, 4, 5], [0]);
    const first = state.intl.fixtures[0]!;
    const goals0 = new Map(state.players.map((p) => [p.id, p.intGoals]));
    while (state.today < first.day - 1) resolveStop(state, advance(state, { maxDays: first.day - 1 - state.today }).stop);
    const squad = callUp(state, first.home);
    for (const p of squad) p.cond = 100;
    // Milli maç sayısı pakette bilinen oyuncuda sıfırdan başlamaz: artış sayılır.
    const caps = new Map(squad.map((p) => [p.id, p.caps]));
    play(state, 1);
    expect(state.intl.fixtures[0]!.played).toBe(true);
    expect(squad.filter((p) => p.caps === caps.get(p.id)! + 1)).toHaveLength(11);
    expect(squad.filter((p) => p.caps === caps.get(p.id)!)).toHaveLength(squad.length - 11);
    expect(squad.filter((p) => p.cond < 100).length).toBeGreaterThanOrEqual(11);
    expect(state.intl.squads[first.home]).toHaveLength(I.squad);
    // Sezon içi milli arada izin yoktur: oyuncu kulübüne hemen döner.
    expect(squad.every((p) => p.away === 0)).toBe(true);

    playUntilSeason(state, state.season + 1);
    expect(state.intl.history).toHaveLength(0);
    expect(state.news.some((n) => n.key === 'news.intlChampion')).toBe(false);
    expect(state.intl.season).toBe(state.season);
    expect(state.intl.cycle).toBe(state.season - 1);
    expect(state.intl.table.every((r) => r.p === 6)).toBe(true);
    expect(state.intl.fixtures.every((f) => !f.played)).toBe(true);
    expect(state.intl.fixtures.filter((f) => f.stage === STAGE.semi)).toHaveLength(2);
    expect(state.intl.fixtures.filter((f) => f.stage === STAGE.final)).toHaveLength(1);
    expect(runQuery(state, 'intl', {}).cycle.finals).toBe(true);
    const goals = state.players.reduce((n, p) => n + p.intGoals - (goals0.get(p.id) ?? 0), 0);
    expect(goals).toBeGreaterThan(20);
    const view = runQuery(state, 'intl', { nation: 2 });
    expect(view.nation).toBe(2);
    expect(view.squad).toHaveLength(I.squad);
    const loaded = deserializeGame(serializeGame(state));
    expect(loaded.intl).toEqual(state.intl);
    expect(stateProblems(state)).toEqual([]);
  }, 240000);

  it('dört sezon: eleme yazı, turnuva yazı, izin, kulübe dönüş ve sezon öncesi kampı', () => {
    const state = newWorldGame('dort-sezon', 0, [0, 1, 2, 3, 4, 5], [0]);
    const until = (day: number) => {
      while (state.today < day) resolveStop(state, advance(state, { maxDays: Math.min(7, day - state.today) }).stop);
    };
    const sharpOf = (list: readonly { sharp: number }[]) => list.reduce((sum, p) => sum + p.sharp, 0) / Math.max(1, list.length);
    const checkCalendar = (g: GameState) => {
      const clubDays = new Set(g.fixtures.map((f) => f.day));
      for (const f of g.intl.fixtures) expect(clubDays.has(f.day)).toBe(false);
      // Bir ülkenin iki maçı arasında en az üç gün vardır (turnuva maçlarının takımı sonradan belli olur; günleri ayrıdır).
      const days = [...new Set(g.intl.fixtures.map((f) => f.day))].sort((a, b) => a - b);
      for (let i = 1; i < days.length; i++) expect(days[i]! - days[i - 1]!).toBeGreaterThanOrEqual(3);
      // Her şey yeni sezon açılmadan biter.
      expect(days[days.length - 1]!).toBeLessThan(fromYmd(g.season + 1, 7, 1));
    };
    const first = state.season;
    for (let k = 0; k < 4; k++) {
      const season = first + k;
      expect(state.season).toBe(season);
      const finals = k % 2 === 1;
      checkCalendar(state);
      expect(state.intl.cycle).toBe(first + k - (k % 2));
      expect(state.intl.fixtures.some((f) => f.stage !== STAGE.group)).toBe(finals);
      const kickoff = fromYmd(season, 8, 14);
      const newYear = fromYmd(season + 1, 7, 1);

      if (k > 0) {
        // Sezon başı: önceki yaz turnuva oynandıysa finalistler hâlâ izindedir, kulüp maçında oynayamaz.
        const onLeave = state.players.filter((p) => p.away > state.today);
        if (k % 2 === 0) {
          expect(onLeave.length).toBeGreaterThan(40);
          for (const p of onLeave) expect(isAvailable(p, state.today)).toBe(false);
          const mine = onLeave.filter((p) => p.clubId === state.user.clubId);
          if (mine.length > 0) {
            expect(runQuery(state, 'squad', {}).players.filter((row) => row.away > 0)).toHaveLength(mine.length);
          }
          // Lig başlarken: kampın ilk haftalarını kaçıran turnuva oyuncusu, kampı tam yapan takım arkadaşından hazırlıksızdır.
          const late = new Set(onLeave.map((p) => p.id));
          const clubs = new Set(onLeave.filter((p) => p.clubId !== null).map((p) => p.clubId));
          until(kickoff);
          // Geçen sezondan kırmızı kart cezası taşıyan oyuncu izinden dönse de o cezayı çeker (kart kapsamı); burada
          // sınanan izin olduğu için ceza taşıyanlar ayrı tutulur.
          const back = state.players.filter((p) => late.has(p.id) && p.clubId !== null && p.injury === null && p.susp[0] === 0);
          const mates = state.players.filter((p) => !late.has(p.id) && p.clubId !== null && clubs.has(p.clubId) && p.injury === null);
          expect(back.every((p) => p.away === 0 && isAvailable(p, state.today))).toBe(true);
          expect(sharpOf(mates) - sharpOf(back)).toBeGreaterThan(5);
        } else {
          // Eleme yazından sonra herkes kampın başında kulübündedir ve kampı tam yapar.
          expect(onLeave).toHaveLength(0);
          until(kickoff);
          const camp = state.players.filter((p) => p.clubId !== null && p.injury === null && state.today - p.joined > 60);
          expect(sharpOf(camp)).toBeGreaterThan(70);
        }
      }

      // Yaz: turnuvasız sezonda haziran elemeleri, turnuva sezonunda yarı final ve final.
      until(newYear - 1);
      const played = state.intl.fixtures;
      expect(played.every((f) => f.played)).toBe(true);
      const leave = state.players.filter((p) => p.away > state.today + 1);
      if (!finals) {
        expect(state.intl.table.every((r) => r.p === 6)).toBe(true);
        expect(state.intl.history).toHaveLength((k - (k % 2)) / 2);
        // Haziran elemelerinden sonra verilen izin sezon açılmadan biter.
        expect(leave).toHaveLength(0);
        const june = played.filter((f) => f.day >= fromYmd(season + 1, 6, 1));
        expect(new Set(june.map((f) => f.day)).size).toBe(2);
      } else {
        // Döngü bitti: her ülke 10 eleme maçı oynadı, ilk dört turnuvaya çıktı, şampiyon yazıldı.
        expect(state.intl.table.every((r) => r.p === 10)).toBe(true);
        expect(state.intl.history).toHaveLength((k + 1) / 2);
        const last = state.intl.history[state.intl.history.length - 1]!;
        expect(last.season).toBe(season);
        expect(last.winner).not.toBe(last.runnerUp);
        const semis = played.filter((f) => f.stage === STAGE.semi);
        const quarters = played.filter((f) => f.stage === STAGE.quarter);
        const final = played.find((f) => f.stage === STAGE.final)!;
        const top = [...state.intl.table].sort((a, b) => b.pts - a.pts || b.gf - b.ga - (a.gf - a.ga) || b.gf - a.gf || a.nation - b.nation).slice(0, 4).map((r) => r.nation);
        // Dört sezonluk dönem: ilk döngü kıta turnuvasına (yarı final + final), ikincisi dünya turnuvasına çıkar
        // (ilk dört + kıta dışından dört konuk: çeyrek final, yarı final, final).
        const world = k === 3;
        expect(runQuery(state, 'intl', {}).cycle).toMatchObject({ kind: world ? 1 : 0, summer: world ? 2 : 1 });
        expect(quarters).toHaveLength(world ? 4 : 0);
        const field = [...top];
        if (world) {
          expect(quarters.map((f) => f.home)).toEqual(top);
          const guests = quarters.map((f) => f.away);
          expect(new Set(guests).size).toBe(4);
          for (const guest of guests) {
            expect(guest).toBeGreaterThanOrEqual(6);
            expect(packOf(state).nations[guest]!.coefRank).toBeUndefined();
          }
          field.push(...guests);
          const winners = quarters.map((f) => (f.hg !== f.ag ? (f.hg > f.ag ? f.home : f.away) : f.pens === 1 ? f.away : f.home));
          expect(semis.flatMap((f) => [f.home, f.away]).sort((a, b) => a - b)).toEqual([...winners].sort((a, b) => a - b));
          expect(quarters[0]!.day).toBeLessThan(semis[0]!.day - 2);
          expect(last.season).toBe(season);
        } else expect(semis.flatMap((f) => [f.home, f.away]).sort()).toEqual([...top].sort());
        const rest = world ? I.restWorld : I.restFinals;
        // Turnuva oynayan kadrolar izindedir ve sezon açıldıktan sonra döner; turnuvaya çıkamayan ülkelerin oyuncusu izinde değildir.
        expect(leave.length).toBeGreaterThan(60);
        expect(leave.every((p) => field.includes(p.nation))).toBe(true);
        // Final kadrosundakiler finalden, daha önce elenenler ya da kadrodan çıkanlar (sakatlık) son maçlarından itibaren izinlidir.
        const inFinal = new Set([...state.intl.squads[final.home]!, ...state.intl.squads[final.away]!]);
        const finalists = leave.filter((p) => inFinal.has(p.id));
        expect(finalists.length).toBeGreaterThan(30);
        expect(finalists.every((p) => p.away === final.day + rest)).toBe(true);
        expect(finalists[0]!.away).toBeGreaterThan(newYear + 14);
        const earlier = new Set([semis[0]!.day + rest, ...(world ? [quarters[0]!.day + rest] : [])]);
        expect(leave.filter((p) => !inFinal.has(p.id)).every((p) => earlier.has(p.away))).toBe(true);
      }
      expect(stateProblems(state)).toEqual([]);
      const loaded = deserializeGame(serializeGame(state));
      expect(loaded.players.map((p) => p.away)).toEqual(state.players.map((p) => p.away));
      until(newYear);
    }
    expect(state.news.filter((n) => n.key === 'news.intlChampion').length + state.news.filter((n) => n.key === 'news.intlWorldChampion').length).toBeGreaterThanOrEqual(1);
    expect(state.intl.history.map((h) => h.season)).toEqual([first + 1, first + 3]);
  }, 480000);
});
