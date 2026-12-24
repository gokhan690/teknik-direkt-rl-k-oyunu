import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { ageOn, fromYmd, toYmd } from '../core/gameDate';
import { deriveRng } from '../core/rng';
import { DEFAULT_PACK } from '../datapack/defaultPack';
import type { PackSquadPlayer } from '../datapack/schema';
import { clubMood, moodFactors } from '../dynamics/dynamics';
import { arrivedOn, marketTenure } from '../player/deals';
import { newGame, newWorldGame } from '../testkit';
import { startLoan } from '../transfer/market';
import { cashDeal } from '../transfer/deal';
import { dynamicsView } from '../views/dynamics';
import { namedJoinDay, rolledJoinDay } from './joinDay';
import { squadOf } from './lookup';

const START = fromYmd(2026, 7, 1);
const BIRTH = fromYmd(1998, 3, 5);
const END = fromYmd(2028, 6, 30);
const entry = (over: Partial<PackSquadPlayer>): PackSquadPlayer => ({ first: 'A', last: 'B', pos: 'M', ...over }) as PackSquadPlayer;
const rng = () => deriveRng('katilim-testi', 'x');
const named = (over: Partial<PackSquadPlayer>, home = true, loan?: string) => namedJoinDay(rng(), entry(over), 'Kulüp', home, BIRTH, END, START, loan);

describe('başlangıç kadrosunun katılım günü', () => {
  it('paketteki tam gün aynen kullanılır; başlangıçtan sonraki geliş kariyerin ilk günüdür', () => {
    expect(named({ since: '2025-09-02' })).toBe(fromYmd(2025, 9, 2));
    expect(named({ since: '2026-08-14' })).toBe(START);
    expect(named({ since: '2026', move: { date: '2026-08-12', src: 'x' } as PackSquadPlayer['move'] })).toBe(START);
    expect(named({}, true, '2026-02-01')).toBe(fromYmd(2026, 2, 1));
  });

  it('yalnız yılı bilinen geliş o yılın transfer dönemine düşer; kariyer yılında kış dönemidir', () => {
    for (let i = 0; i < 40; i++) {
      const day = namedJoinDay(deriveRng('yil', i), entry({ since: '2023' }), 'Kulüp', true, BIRTH, END, START);
      const { year, month } = toYmd(day);
      expect(year).toBe(2023);
      expect([1, 7, 8]).toContain(month);
      expect(toYmd(namedJoinDay(deriveRng('yil', i), entry({ since: '2026' }), 'Kulüp', true, BIRTH, END, START))).toMatchObject({ year: 2026, month: 1 });
    }
  });

  it('güncel kadroda paketteki kulübünden başka kulüpte başlayan oyuncu yeni gelendir; eski kulübünde başlayan değildir', () => {
    expect(named({ since: '2019' }, false)).toBe(START);
    const car = [{ y: 2021, c: 'Kulüp' }] as PackSquadPlayer['car'];
    expect(toYmd(named({ move: { date: '2026-08-12', src: 'x', from: 'Kulüp' } as PackSquadPlayer['move'], car }, false)).year).toBe(2021);
    // Eskiden oynayıp ayrıldığı kulübün satırı sayılmaz.
    expect(named({ car: [{ y: 2019, to: 2021, c: 'Kulüp' }] as PackSquadPlayer['car'] }, false)).toBe(START);
  });

  it('kiradan dönüş ya da yenileme günü geliş sayılmaz: aynı kulüpte daha eski ve süren kariyer satırı varsa o yıldır', () => {
    type Car = PackSquadPlayer['car'];
    const year = (over: Partial<PackSquadPlayer>) => toYmd(named(over)).year;
    // Kirada geçen yıldan sonra 30 Haziran'da dönen oyuncu.
    const back = [{ y: 2021, c: 'Kulüp' }, { y: 2024, to: 2026, c: 'Öteki', l: 1 }] as Car;
    expect(year({ since: '2026-06-30', car: back })).toBe(2021);
    // İkinci takımdan çıkan (iki süren satır, yalnız yıl) ve adı verilmeyen ikinci takımda oynayan.
    expect(year({ since: '2026', car: [{ y: 2024, c: 'Kulüp' }, { y: 2026, c: 'Kulüp' }] as Car })).toBe(2024);
    expect(year({ since: '2026-06-18', car: [{ y: 2023, c: 'Kulüp' }, { y: 2024, to: 2025 }] as Car })).toBe(2023);
    // Satır daha yeni ya da aynı yılsa, kiralıksa, bitmişse ya da oyuncu başka kulübe gidip döndüyse gün aynen kalır.
    const day = fromYmd(2025, 9, 2);
    for (const car of [
      [{ y: 2025, c: 'Kulüp' }],
      [{ y: 2023, c: 'Kulüp', l: 1 }],
      [{ y: 2019, to: 2022, c: 'Kulüp' }],
      [{ y: 2019, c: 'Kulüp' }, { y: 2022, to: 2025, c: 'Öteki' }],
    ] as Car[]) expect(named({ since: '2025-09-02', car })).toBe(day);
    // Eski kulübü yazılı geliş kaydı gerçek transferdir.
    expect(named({ move: { date: '2026-08-12', src: 'x', from: 'Öteki' } as PackSquadPlayer['move'], car: [{ y: 2021, c: 'Kulüp' }] as Car })).toBe(START);
  });

  it('verisiz oyuncuda gün yaştan ve sözleşmeden gelir: hep geçmişte, en erken altyapı yaşında; uzun sözleşme yakın geliş demektir', () => {
    const mean = (birth: number, end: number) => {
      let sum = 0;
      for (let i = 0; i < 300; i++) {
        const day = rolledJoinDay(deriveRng('verisiz', birth, i), birth, end, START);
        expect(day).toBeLessThan(START - 120);
        expect(ageOn(birth, day)).toBeGreaterThanOrEqual(BALANCE.world.join.minAge);
        sum += START - day;
      }
      return sum / 300 / 365;
    };
    expect(mean(BIRTH, fromYmd(2030, 6, 30))).toBeLessThan(mean(BIRTH, fromYmd(2027, 6, 30)));
    expect(mean(fromYmd(2008, 1, 1), END)).toBeGreaterThan(1);
    expect(rolledJoinDay(rng(), BIRTH, END, START)).toBe(rolledJoinDay(rng(), BIRTH, END, START));
  });
});

describe('yeni oyun: başlangıç kadrosu yeni gelen sayılmaz', () => {
  const g = newWorldGame('katilim', 0, [0, 1], [0]);
  const user = g.clubs[g.user.clubId]!;

  it('bütün kulüplerde aynı kural: kadronun çoğu eski oyuncudur, serbest oyuncunun boşta kaldığı gün bugündür', () => {
    let fresh = 0;
    let total = 0;
    for (const club of g.clubs) {
      const squad = squadOf(g, club);
      total += squad.length;
      fresh += squad.filter((p) => g.today - p.joined < 120).length;
      for (const p of [...squad, ...club.reserve]) {
        expect(p.joined).toBeLessThanOrEqual(g.today);
        expect(ageOn(p.birth, p.joined)).toBeGreaterThanOrEqual(BALANCE.world.join.minAge);
      }
    }
    expect(fresh / total).toBeLessThan(0.2);
    for (const p of g.players) if (p.clubId === null) expect(p.joined).toBe(g.today);
  });

  it('pakette aynı kulüpte önceki yıllardan süren kariyeri olan oyuncu hiçbir kulüpte yeni gelen değildir', () => {
    let seen = 0;
    for (const nation of DEFAULT_PACK.nations.slice(0, 2)) {
      for (const team of nation.leagues.flatMap((l) => l.teams ?? [])) {
        const club = g.clubs.find((c) => c.name === team.name);
        if (!club) continue;
        const squad = squadOf(g, club);
        for (const e of team.players ?? []) {
          const spell = (e.car ?? []).find((s) => s.c === team.name && s.l === undefined && s.to === undefined && s.y < 2026);
          const p = spell && e.move?.from === undefined ? squad.find((x) => x.first === e.first && x.last === e.last) : undefined;
          if (!p) continue;
          seen++;
          expect(p.joined, `${team.name} ${e.last}`).toBeLessThan(fromYmd(2026, 1, 1));
        }
      }
    }
    expect(seen).toBeGreaterThan(50);
  });

  it('uyum ve moral: takım kaynaşmış başlar, "yeni gelenler" kadronun küçük bir bölümüdür', () => {
    const view = dynamicsView(g);
    expect(view.cohesion).toBeGreaterThan(30);
    expect(view.groups.find((x) => x.key === 'new')?.count ?? 0).toBeLessThan(user.squad.length / 2);
    const mood = clubMood(g, user);
    const settling = squadOf(g, user).filter((p) => moodFactors(g, mood, p).some((f) => f.key === 'settling'));
    for (const p of settling) expect(g.today - p.joined).toBeLessThan(BALANCE.personality.settleDays);
  });

  it('YZ pazarının bekleme kuralı kariyerin başından sayılır: ilk yaz sakin kalır', () => {
    const p = squadOf(g, g.clubs[1]!).find((x) => g.today - x.joined > 400)!;
    expect(marketTenure(g, p)).toBe(0);
  });

  it('kiralık oyuncu kiralandığı gün gelmiş sayılır, dönünce eski kulübündeki günü geçerlidir', () => {
    const h = newGame('katilim-kira');
    const p = squadOf(h, h.clubs[1]!).find((x) => h.today - x.joined > 400 && x.loan === null)!;
    const joined = p.joined;
    h.today += 3;
    startLoan(h, p, h.clubs[2]!, cashDeal(0));
    expect(p.joined).toBe(joined);
    expect(arrivedOn(p)).toBe(h.today);
    p.loan = null;
    expect(arrivedOn(p)).toBe(joined);
  });
});
