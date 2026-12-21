import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { ageOn, fromYmd } from '../core/gameDate';
import { deriveRng } from '../core/rng';
import type { Club, GameState, Player } from '../model/state';
import { groupOf } from '../player/groups';
import { deserializeGame, serializeGame } from '../save/save';
import { advance } from '../sim/advance';
import { newGame, resolveStop } from '../testkit';
import { cashDeal } from '../transfer/deal';
import { aiPotential, estimatePa } from '../transfer/insight';
import { startLoan } from '../transfer/market';
import { wageBill } from '../finance/finance';
import { demoteToReserve } from './reserve';
import { ROLE, squadPlan, unpackWhy, WHY, WHY_STRIDE } from '../transfer/squadPlan';
import { findPlayer, squadOf } from '../world/lookup';
import { squadLevel } from '../transfer/outgrow';
import { aiRenewal, clubWageCap, RENEW, suitorWage } from '../transfer/renewal';
import { aiYouthLoan, promotionNeeds, weakestFocus, youthBoosts, youthCareWeek, youthLens } from './aiDevelop';

const YC = BALANCE.youthCare;

function clone(g: GameState): GameState {
  return deserializeGame(serializeGame(g));
}

function aiClubs(g: GameState): Club[] {
  return g.clubs.filter((c) => c.id !== g.user.clubId);
}

function young(g: GameState, p: Player, age: number): boolean {
  return ageOn(p.birth, g.today) <= age;
}

/** Kış dönemi açılana kadar oynar. */
function toWinterWindow(g: GameState): void {
  for (let guard = 0; guard < 80 && g.transfers.window !== 2; guard++) resolveStop(g, advance(g, { maxDays: 7 }).stop);
  expect(g.transfers.window).toBe(2);
}

/** YZ kararlarının izi: genç kararları (odak, mevki eğitimi, kiralık, sözleşme) ve gerekçe satırları. */
function decisions(g: GameState): string {
  const rows: (string | number)[] = [];
  for (const p of g.players) {
    rows.push(p.id, p.focus, p.retrain, p.clubId ?? -1, p.loan?.from ?? -1, p.contract?.end ?? -1, p.contract?.wage ?? -1);
  }
  for (const c of g.clubs) rows.push(c.id, c.loanedOut.join('.'), promotionNeeds(g, c).join('.'));
  rows.push((g.transfers.why ?? []).join('.'));
  return rows.join(',');
}

describe('C8.3 — YZ genç oyuncu yönetimi', () => {
  it('odak oyuncunun öngörülen mevkisindeki en zayıf gruba, mevki eğitimi kulüp başına en çok bir gence verilir', () => {
    const g = newGame('t2-genc');
    youthCareWeek(g);
    let checked = 0;
    for (const club of aiClubs(g)) {
      const squad = squadOf(g, club);
      for (const p of squad) {
        if (p.loan !== null || !young(g, p, YC.age)) continue;
        expect(p.focus).toBe(weakestFocus(p));
        checked++;
      }
      expect(squad.filter((p) => p.retrain >= 0).length).toBeLessThanOrEqual(1);
    }
    expect(checked).toBeGreaterThan(20);
    // Kullanıcının oyuncularına dokunulmaz.
    const user = newGame('t2-genc');
    for (const p of squadOf(user, user.clubs[user.user.clubId!]!)) {
      expect(findPlayer(g, p.id)!.focus).toBe(p.focus);
      expect(findPlayer(g, p.id)!.retrain).toBe(p.retrain);
    }
  });

  it('süre hedefinin gerisindeki genç kadro seçiminde öne alınır; kullanıcı kulübü ve kapalı ayar etkilenmez', () => {
    const g = newGame('t2-genc');
    const club = aiClubs(g).find((c) => squadOf(g, c).some((p) => young(g, p, YC.lensAge)))!;
    const squad = squadOf(g, club);
    // Kulüp 10 maç oynamış, genç hiç oynamamış.
    squad[0]!.stats.mins = 900;
    const kid = squad.find((p) => young(g, p, YC.lensAge) && p !== squad[0])!;
    kid.stats.mins = 0;
    const lensed = youthLens(g, club, squad);
    const i = squad.indexOf(kid);
    expect(lensed[i]!.cond).toBeGreaterThan(kid.cond === 100 ? 99 : kid.cond);
    expect(squad[i]!.cond).toBe(kid.cond); // kopya; oyuncu değişmez
    const boosts = youthBoosts(g, club, squad)!;
    expect(boosts[i]).toBeGreaterThan(0);
    expect(boosts[i]).toBeLessThanOrEqual(YC.lensCap);
    const userClub = g.clubs[g.user.clubId!]!;
    const userSquad = squadOf(g, userClub);
    expect(youthLens(g, userClub, userSquad)).toBe(userSquad);
    expect(youthBoosts(g, userClub, userSquad)).toBeNull();
  });

  it('kiralık: gelecek vaat eden genç ilk 14ünde oynayacağı, itibarı bandda bir kulübe gider ve gerekçesi saklanır', () => {
    const g = newGame('t2-kiralik');
    // Kulüplerin sezona başlaması ve gençlerin katılış süresinin dolması için on hafta oynanır.
    for (let i = 0; i < 10; i++) resolveStop(g, advance(g, { maxDays: 7 }).stop);
    const loans: string[] = [];
    const before = (g.transfers.why ?? []).length;
    for (const club of aiClubs(g)) {
      const rng = deriveRng(g.meta.seed, 'test-kiralik', club.id);
      const out = [...club.loanedOut];
      if (!aiYouthLoan(g, rng, club)) continue;
      const id = club.loanedOut.find((x) => !out.includes(x))!;
      const p = findPlayer(g, id)!;
      const dest = g.clubs[p.clubId!]!;
      expect(p.loan!.from).toBe(club.id);
      expect(young(g, p, BALANCE.squadPlan.prospectAge + 1)).toBe(true);
      expect(aiPotential(g, club, p) - p.ca).toBeGreaterThanOrEqual(BALANCE.squadPlan.prospectUpside);
      expect(dest.rep).toBeLessThanOrEqual(club.rep * YC.loanRep[1]!);
      expect(dest.rep).toBeGreaterThanOrEqual(club.rep * YC.loanRep[0]!);
      const rank = squadOf(g, dest).filter((q) => q.id !== p.id && q.ca > p.ca).length;
      expect(rank).toBeLessThan(14);
      loans.push(`${p.id}->${dest.id}#${rank}`);
    }
    expect(loans.length).toBeGreaterThan(0);
    const rows = (g.transfers.why ?? []).slice(before);
    expect(rows.length).toBe(loans.length * WHY_STRIDE);
    for (let i = 0; i < rows.length; i += WHY_STRIDE) expect(unpackWhy(rows[i]!, rows[i + 1]!).buy).toBe(WHY.loan);
  }, 120_000);

  it('kiralık: hedef taraması bütün kulüplere bakar; tek uygun kulüp hangi çekilişte olursa olsun bulunur ve ücret payı bütçeye sığar', () => {
    const base = newGame('t2-tarama');
    for (let i = 0; i < 10; i++) resolveStop(base, advance(base, { maxDays: 7 }).stop);
    let probe: { club: number; dest: number } | null = null;
    for (const club of aiClubs(base)) {
      const g = clone(base);
      const c = g.clubs[club.id]!;
      if (!aiYouthLoan(g, deriveRng(g.meta.seed, 'test-tarama', club.id), c)) continue;
      probe = { club: club.id, dest: findPlayer(g, c.loanedOut[c.loanedOut.length - 1]!)!.clubId! };
      break;
    }
    expect(probe).not.toBeNull();
    // Hedef dışındaki bütün kulüpler itibar bandının dışına çıkarılır: yalnız bir kulüp uygundur.
    for (let draw = 0; draw < 6; draw++) {
      const g = clone(base);
      for (const c of g.clubs) if (c.id !== probe!.club && c.id !== probe!.dest) c.rep = g.clubs[probe!.club]!.rep * 100;
      g.today += draw; // tarama başlangıç noktası (adlandırılmış akış) gün sayısına bağlıdır
      const club = g.clubs[probe!.club]!;
      const ok = aiYouthLoan(g, deriveRng(g.meta.seed, 'test-tarama', draw), club);
      expect(ok).toBe(true);
      const moved = findPlayer(g, club.loanedOut[club.loanedOut.length - 1]!)!;
      expect(moved.clubId).toBe(probe!.dest);
      const to = g.clubs[probe!.dest]!;
      expect(wageBill(g, to)).toBeLessThanOrEqual(to.fin.wageBudget);
    }
  }, 120_000);

  it('kiralık: rezervdeki genç ancak kiralık kesinleşince dünyaya alınır; hedef yoksa rezervde kalır', () => {
    const g = newGame('t2-rezerv-kira');
    for (let i = 0; i < 10; i++) resolveStop(g, advance(g, { maxDays: 7 }).stop);
    let done = 0;
    let kept = 0;
    for (const club of aiClubs(g)) {
      if (done >= 3 && kept >= 1) break;
      const kid = squadOf(g, club).find((p) => young(g, p, BALANCE.squadPlan.prospectAge) && p.loan === null && p.injury === null && p.pre === null);
      if (!kid) continue;
      kid.pa = 190;
      demoteToReserve(g, club, kid);
      const oldId = kid.id;
      expect(findPlayer(g, oldId)).toBeUndefined();
      // Rezervdeki aday potansiyel payına göre başa geçer (pa 190); yine de kadrodaki bir aday kiralanırsa o deneme atlanır.
      const reserveBefore = club.reserve.length;
      const squadBefore = club.squad.length;
      const worldBefore = g.players.length;
      const ok = aiYouthLoan(g, deriveRng(g.meta.seed, 'test-rezerv-kira', club.id), club);
      if (ok) {
        const moved = findPlayer(g, club.loanedOut[club.loanedOut.length - 1]!)!;
        if (club.reserve.includes(kid)) continue; // kiralanan başka (kadrodaki) aday: bu denemede rezerv sınanmadı
        expect(club.reserve.length).toBe(reserveBefore - 1);
        expect(moved).toBe(kid);
        expect(moved.loan!.from).toBe(club.id);
        expect(moved.clubId).not.toBe(club.id);
        expect(club.squad.length).toBe(squadBefore); // geçici A takım üyeliği kiralıkla biter
        expect(g.players.length).toBe(worldBefore + 1);
        const to = g.clubs[moved.clubId!]!;
        expect(wageBill(g, to)).toBeLessThanOrEqual(to.fin.wageBudget);
        done++;
      } else {
        expect(club.reserve.length).toBe(reserveBefore);
        expect(club.reserve.includes(kid)).toBe(true);
        expect(findPlayer(g, kid.id)).toBeUndefined();
        kept++;
      }
    }
    expect(done).toBeGreaterThan(0);
  }, 120_000);

  it('kış döneminde sakatlık krizindeki kulüp kiralıktaki gencini geri çağırır', () => {
    const g = newGame('t2-geri');
    toWinterWindow(g);
    const club = aiClubs(g).find((c) => squadOf(g, c).some((p) => groupOf(p) === 1 && young(g, p, 21)))!;
    const kid = squadOf(g, club).find((p) => groupOf(p) === 1 && young(g, p, 21))!;
    const dest = aiClubs(g).find((c) => c.id !== club.id && c.squad.length < BALANCE.transfer.squadMax)!;
    startLoan(g, kid, dest, { ...cashDeal(0), share: 100 });
    expect(kid.clubId).toBe(dest.id);
    // Ana kulübün bütün stoperleri sakat.
    for (const p of squadOf(g, club)) if (groupOf(p) === 1) p.injury = { kind: 1, until: g.today + 30 };
    youthCareWeek(g);
    expect(kid.clubId).toBe(club.id);
    expect(kid.loan).toBeNull();
    const rows = g.transfers.why ?? [];
    let found: ReturnType<typeof unpackWhy> | null = null;
    for (let i = 0; i < rows.length; i += WHY_STRIDE) {
      const row = unpackWhy(rows[i]!, rows[i + 1]!);
      if (row.player === kid.id && row.buy === WHY.recall) found = row;
    }
    expect(found).not.toBeNull();
    expect(found!.to).toBe(club.id);
    expect(found!.param).toBe(1); // kriz
  }, 300_000);

  it('rakip kulübün kararları gizli gerçek potansiyeli okumaz: potansiyeli çok farklı üç dünya aynı kararı verir; gözlenebilir veri (yaş) değişince karar değişir', () => {
    const base = newGame('t2-gizli');
    toWinterWindow(base);
    // Deneme oyuncusu: YZ kulübünde, kadro planında "gelecek vaat eden" sayılan genç (algılanan potansiyeli bugünkü yeteneğinin üstünde).
    let probe: Player | null = null;
    for (const club of aiClubs(base)) {
      const plan = squadPlan(base, club);
      for (const p of squadOf(base, club)) {
        if (!young(base, p, BALANCE.squadPlan.prospectAge) || ageOn(p.birth, base.today) < 19 || p.loan !== null || plan.roles.get(p.id) !== ROLE.prospect) continue;
        probe ??= p;
      }
    }
    expect(probe).not.toBeNull();
    const id = probe!.id;
    const owner = probe!.clubId!;
    // Gerçek PA çok farklı üç dünya: bugünkü yetenekten 1, 15 ve 40 puan yukarıda (kulübün gürültülü `estimatePa` tahmini bunları ayırırdı).
    const worlds = [1, 15, 40].map((k) => {
      const w = clone(base);
      const p = findPlayer(w, id)!;
      p.pa = p.ca + k;
      return w;
    });
    const [a, b, c] = worlds as [GameState, GameState, GameState];
    const est = (w: GameState) => estimatePa(w, w.clubs[owner]!, findPlayer(w, id)!);
    const perceived = (w: GameState) => aiPotential(w, w.clubs[owner]!, findPlayer(w, id)!);
    expect(est(c)).toBeGreaterThan(est(a));
    expect(perceived(a)).toBe(perceived(b));
    expect(perceived(a)).toBe(perceived(c));
    for (const w of worlds) {
      youthCareWeek(w);
      for (const club of aiClubs(w)) aiYouthLoan(w, deriveRng(w.meta.seed, 'test-gizli', club.id), club);
    }
    // Gerçek potansiyeli farklı, gözlenebilir verisi aynı: bütün genç kararları (odak, mevki eğitimi, kiralık, geri çağırma,
    // yenileme, altyapı önceliği, gerekçeler) ve kadro planı aynı.
    expect(decisions(b)).toBe(decisions(a));
    expect(decisions(c)).toBe(decisions(a));
    const role = (w: GameState) => squadPlan(w, w.clubs[findPlayer(w, id)!.loan?.from ?? owner]!).roles.get(id);
    expect(role(b)).toBe(role(a));
    expect(role(c)).toBe(role(a));
    // Olumlu denetim: gözlenebilir veri değişince karar değişir. Aynı oyuncu üç yaş büyük görünürse algılanan potansiyeli düşer
    // (yaş beklentiyi biçer) ve gelecek vaat eden sayılmaz.
    const older = clone(base);
    findPlayer(older, id)!.birth -= 1095;
    expect(perceived(older)).toBeLessThan(perceived(base));
    expect(squadPlan(older, older.clubs[owner]!).roles.get(id)).not.toBe(ROLE.prospect);
    expect(squadPlan(base, base.clubs[owner]!).roles.get(id)).toBe(ROLE.prospect);
  }, 300_000);
});

describe('bahar yenilemesi ve ayrılmak isteyen yıldız (V4.1 / DEGER)', () => {
  /** Mart başı; kulübün en iyi oyuncusu 25 yaşında, sözleşmesi sezon sonunda biter. */
  function spring(seed: string, pick: 'rich' | 'poor'): { g: GameState; star: Player; end: number } {
    const g = newGame(seed);
    g.today = fromYmd(g.season, 3, 2);
    const ai = aiClubs(g);
    const club = [...ai].sort((a, b) => (pick === 'rich' ? b.rep - a.rep : a.rep - b.rep) || a.id - b.id)[0]!;
    const star = [...squadOf(g, club)].sort((a, b) => b.ca - a.ca || a.id - b.id)[0]!;
    star.birth = g.today - 25 * 365;
    const end = fromYmd(g.season + 1, 6, 30);
    star.contract!.end = end;
    star.contract!.option = 0;
    star.wantAway = true;
    return { g, star, end };
  }

  it('ayrılmak isteyen ama kulübün tutabildiği yıldız bahar yenilemesine girer (sezon sonu kararıyla aynı)', () => {
    const { g, star, end } = spring('deger-bahar-1', 'rich');
    const club = g.clubs[star.clubId!]!;
    const decision = aiRenewal(g, club, star, { wanted: true, years: 2, budgetAlways: false, level: 0, allowOption: false });
    // Kendi yetenek düzeyine göre karar: kulüp ücret sınırını aşan rakip teklif yoksa yenileme kararı "tamam" çıkar.
    expect(decision.reason === RENEW.ok || decision.terms !== null).toBe(true);
    youthCareWeek(g);
    expect(star.contract!.end).toBeGreaterThan(end);
  });

  it('kulübün tutamayacağı yıldız yenilenmez (oyuncunun tarafı ret verir)', () => {
    const { g, star, end } = spring('deger-bahar-2', 'poor');
    // Kulübünü belirgin aşmış, rakip teklifi küçük kulübün ücret sınırını aşan yıldız (renewal.test.ts ile aynı kurgu).
    const club = g.clubs[star.clubId!]!;
    star.ca = Math.round(squadLevel(squadOf(g, club))) + BALANCE.outgrow.gap + 30;
    expect(suitorWage(g, star, club)!).toBeGreaterThan(clubWageCap(g, club));
    youthCareWeek(g);
    expect(star.contract!.end).toBe(end);
  });
});
