import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { H } from '../model/attrs';
import type { Club, GameState, Player } from '../model/state';
import { newGame } from '../testkit';
import { squadOf } from '../world/lookup';
import { standardTerms } from './contract';
import { squadLevel } from './outgrow';
import { aiRenewal, clubWageCap, RENEW, suitorWage, wantsBiggerClub, type RenewalAsk } from './renewal';

const OG = BALANCE.outgrow;
const RN = BALANCE.renewal;

/** Kullanıcının olmayan en düşük itibarlı kulüp ve onun en iyi oyuncusu (kulübünü belirgin aşacak kadar güçlü). */
function setup(seed: string): { g: GameState; club: Club; star: Player; level: number } {
  const g = newGame(seed);
  const ai = g.clubs.filter((c) => c.id !== g.user.clubId);
  const club = [...ai].sort((a, b) => a.rep - b.rep || a.id - b.id)[0]!;
  const squad = squadOf(g, club);
  const star = [...squad].sort((a, b) => b.ca - a.ca || a.id - b.id)[0]!;
  star.birth = g.today - 25 * 365;
  const level = squadLevel(squad);
  star.ca = Math.round(level) + OG.gap + 30;
  star.contract!.option = 0;
  return { g, club, star, level };
}

const ask = (level: number, extra: Partial<RenewalAsk> = {}): RenewalAsk => ({ wanted: true, years: 2, budgetAlways: false, level, allowOption: true, ...extra });

describe('YZ sözleşme yenileme kararı (V4.1 / P1c)', () => {
  it('huzursuz yıldız: büyük kulübün ücretini küçük kulüp karşılayamaz, yenilemez; yatışınca yeniler', () => {
    const { g, club, star, level } = setup('p1c-yenile');
    star.wantAway = true;
    const market = suitorWage(g, star, club);
    expect(market).not.toBeNull();
    expect(market!).toBeGreaterThan(clubWageCap(g, club));
    const d = aiRenewal(g, club, star, ask(level));
    expect(d.terms).toBeNull();
    expect(d.reason).toBe(RENEW.unsettled);
    star.wantAway = false;
    star.hidden[H.ambition] = 5;
    const calm = aiRenewal(g, club, star, ask(level));
    expect(calm.reason).toBe(RENEW.ok);
    expect(calm.terms).not.toBeNull();
  });

  it('kulübünü aşmış hırslı oyuncu ayrılmak ister; hırssız olan kalır', () => {
    const { g, star, level } = setup('p1c-hirs');
    star.wantAway = false;
    star.hidden[H.ambition] = RN.ambition;
    expect(wantsBiggerClub(g, star, level)).toBe(RENEW.ambition);
    star.hidden[H.ambition] = RN.ambition - 1;
    expect(wantsBiggerClub(g, star, level)).toBe(RENEW.ok);
    // Kadro düzeyinde oyuncu kulübünü aşmamıştır.
    star.hidden[H.ambition] = 20;
    expect(wantsBiggerClub(g, star, star.ca)).toBe(RENEW.ok);
  });

  it('veteran eski maaşının tabanını taşımaz; pahalı opsiyon kullanılmaz', () => {
    const g = newGame('p1c-veteran');
    const club = g.clubs.find((c) => c.id !== g.user.clubId)!;
    const vet = [...squadOf(g, club)].sort((a, b) => b.ca - a.ca || a.id - b.id)[0]!;
    vet.birth = g.today - 33 * 366;
    vet.wantAway = false;
    const fresh = standardTerms(g, vet, club, 1, vet.contract!.role, false, false).wage;
    // Tepe ücreti: bugünkü düzeyin karşılığının iki katı.
    vet.contract!.wage = fresh * 2;
    vet.contract!.option = 0;
    const level = squadLevel(squadOf(g, club));
    const d = aiRenewal(g, club, vet, ask(level, { years: 1 }));
    expect(d.terms).not.toBeNull();
    expect(d.terms!.wage).toBeLessThan(vet.contract!.wage * 0.75);
    // Eski kural (taban) aynı oyuncuya daha yüksek ücret verirdi.
    expect(standardTerms(g, vet, club, 1, vet.contract!.role).wage).toBeGreaterThan(d.terms!.wage);
    vet.contract!.option = 1;
    expect(aiRenewal(g, club, vet, ask(level, { years: 1 })).option).toBe(false);
    vet.contract!.wage = fresh;
    expect(aiRenewal(g, club, vet, ask(level, { years: 1 })).option).toBe(true);
  });

  it('kulüp istemezse ya da mali baskıda bütçe yetmezse yenilenmez; opsiyon oyuncuya sorulmaz', () => {
    const { g, club, star, level } = setup('p1c-kulup');
    expect(aiRenewal(g, club, star, ask(level, { wanted: false })).reason).toBe(RENEW.club);
    star.wantAway = true;
    star.contract!.option = 1;
    expect(aiRenewal(g, club, star, ask(level)).option).toBe(true);
    star.contract!.option = 0;
    star.wantAway = false;
    star.hidden[H.ambition] = 1;
    club.fin.wageBudget = 0;
    expect(aiRenewal(g, club, star, ask(level, { budgetAlways: true })).reason).toBe(RENEW.budget);
  });
});
