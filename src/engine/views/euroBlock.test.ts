/**
 * Kıta kupası listesi (V4 / D9): kullanıcı, listeye almadığı oyuncunun neden oynayamadığını maçtan önce görür.
 * Taktik ekranının görünümü oynayamayan her oyuncu için neden kodu taşır; otomatik seçim ve maça çıkış listede
 * olmayan oyuncuyu sahaya sürmez (kullanıcı da YZ kulüpleri de).
 */

import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { continentalCupOf, euroListOpen, isContinental, setEuroList } from '../comp/cup';
import type { Club, GameState, Player } from '../model/state';
import { fixtureDisc } from '../player/stats';
import { advance } from '../sim/advance';
import { prepareLineup } from '../sim/matchday';
import { createGame } from '../sim/newGame';
import { runQuery } from '../sim/queries';
import { autoPickUserLineup, finishUserMatch, startUserMatch } from '../sim/userMatch';
import { canPlay, isListYouth, squadOf } from '../world/lookup';
import { BLOCK_REASONS, blockReasons, euroBlock } from './eligibility';
import { tacticView } from './tacticView';

const C = BALANCE.cup;
const copy = (g: GameState): GameState => JSON.parse(JSON.stringify(g)) as GameState;

/** Kullanıcının sıradaki maçı `want` koşulunu sağlayana kadar ilerler (aradaki maçlar yardımcıyla geçilir). */
function toMatch(g: GameState, want: (g: GameState) => boolean): void {
  for (let guard = 0; guard < 400; guard++) {
    if (g.pending === null) {
      if (want(g)) return;
      advance(g, { maxDays: 1 });
      continue;
    }
    if (g.pending.kind !== 'match') throw new Error(`beklenmeyen durak: ${g.pending.kind}`);
    if (want(g)) return;
    finishUserMatch(g);
  }
  throw new Error('aranan an gelmedi');
}

const pendingContinental = (g: GameState): boolean => {
  if (g.pending?.kind !== 'match') return false;
  const f = g.fixtures[g.pending.fixture]!;
  return f.cup >= 0 && isContinental(g.cups[f.cup]!) && f.round >= 1;
};

const fit = (p: Player): void => {
  p.injury = null;
  p.away = 0;
  p.susp = [0, 0, 0];
  delete p.eligible;
};

/** Listedeki yetişkinlerden (genç hakkı olmayan) en güçlü saha oyuncuları. */
function listedAdults(g: GameState, club: Club): Player[] {
  return squadOf(g, club).filter((p) => club.euro.includes(p.id) && !isListYouth(g, p)).sort((a, b) => b.ca - a.ca || a.id - b.id);
}

/** Yalnız Türkiye yüklü, beş ülke kıta kupası rakibi: kulüp 0 üst kupanın lig aşamasına doğrudan girer. */
const base = (() => {
  const g = createGame({ seed: 'd9-liste', managerName: 'Test Menajer', clubId: 0, background: [1, 2, 3, 4, 5] });
  // Yaz transfer dönemi kapanınca listeler onarılır (boş yerler dolar): kullanıcının çıkardığı oyuncu ancak dönem
  // kapandıktan sonra çıkarıldıysa liste dışında kalır. Senaryolar bu andan (dönem kapalı, liste hâlâ açık) başlar.
  toMatch(g, (x) => x.clubs[0]!.euro.length > 0 && x.transfers.window === 0);
  return g;
})();

describe('kıta kupası listesi: oynayamama nedeni maçtan önce görünür', () => {
  it('neden listesi `canPlay` ile her kapsamda tutarlıdır: boşsa oynar, doluysa oynamaz', () => {
    const g = copy(base);
    const club = g.clubs[0]!;
    const squad = squadOf(g, club);
    // Karışık durumlar: sakat, cezalı (yalnız kıta kupasında), izinde, hakkı başlamamış, liste dışı.
    squad[0]!.injury = { kind: 1, until: g.today + 9 } as Player['injury'];
    squad[1]!.susp = [0, 0, 2];
    squad[2]!.away = g.today + 4;
    squad[3]!.eligible = g.today + 3;
    const adult = listedAdults(g, club)[0]!;
    club.euro = club.euro.filter((id) => id !== adult.id);
    for (const p of squad) {
      for (const disc of [0, 1, 2]) {
        const reasons = blockReasons(g, club, p, disc);
        expect(reasons.length === 0, `${p.id}/${disc}: ${reasons.join(',')}`).toBe(canPlay(g, club, p, disc));
        for (const r of reasons) expect(BLOCK_REASONS).toContain(r);
      }
    }
    // Ceza müsabakaya özeldir: kıta kupasında cezalı oyuncu ligde oynar.
    expect(blockReasons(g, club, squad[1]!, 2)).toContain('suspended');
    expect(blockReasons(g, club, squad[1]!, 0)).not.toContain('suspended');
    // Liste nedeni yalnızca kıta maçında vardır.
    expect(euroBlock(g, club, adult, 2)).not.toBeNull();
    expect(euroBlock(g, club, adult, 0)).toBeNull();
    expect(euroBlock(g, club, adult, 1)).toBeNull();
  });

  it('liste açıkken: yer varsa "listede değil", doluysa "liste dolu"; genç oyuncu listesiz oynar', () => {
    const g = copy(base);
    const club = g.clubs[0]!;
    expect(continentalCupOf(g, club.id)).toBeDefined();
    expect(euroListOpen(g, club)).toBe(true);
    const adults = listedAdults(g, club);
    const target = adults[0]!;
    fit(target);
    setEuroList(g, target.id, false);
    expect(blockReasons(g, club, target, 2)).toEqual(['euroOff']);
    expect(canPlay(g, club, target, 2)).toBe(false);
    // Liste dolu: kadrodaki başka oyuncularla (gençler dahil) üst sınıra tamamlanır.
    const others = squadOf(g, club).filter((p) => p.id !== target.id).map((p) => p.id);
    if (others.length >= C.listSize) {
      club.euro = others.slice(0, C.listSize).sort((a, b) => a - b);
      expect(blockReasons(g, club, target, 2)).toEqual(['euroFull']);
      expect(() => setEuroList(g, target.id, true)).toThrow();
    }
    // Listesiz oynayabilen genç: listede olmasa da nedeni yoktur.
    const youth = squadOf(g, club).find((p) => isListYouth(g, p));
    if (youth) {
      fit(youth);
      club.euro = club.euro.filter((id) => id !== youth.id);
      expect(blockReasons(g, club, youth, 2)).toEqual([]);
      expect(canPlay(g, club, youth, 2)).toBe(true);
    }
  });

  it('kıta maçı öncesi taktik ekranı: liste dışı oyuncunun nedeni görünür; otomatik seçim ve maça çıkış onu sahaya sürmez', () => {
    const g = copy(base);
    const club = g.clubs[0]!;
    const [target, second] = listedAdults(g, club);
    setEuroList(g, target!.id, false);
    setEuroList(g, second!.id, false);
    toMatch(g, pendingContinental);
    const pending = g.pending;
    if (pending?.kind !== 'match') throw new Error('kıta maçı beklenmiyor');
    const fixture = g.fixtures[pending.fixture]!;
    expect(fixtureDisc(g, fixture)).toBe(2);
    fit(target!);
    fit(second!);
    const open = euroListOpen(g, club);
    const view = tacticView(g);
    expect(view.scope).toBe(2);
    expect(view.euro).toEqual({ count: club.euro.filter((id) => club.squad.includes(id)).length, max: C.listSize, open, cup: fixture.cup });
    const row = view.players.find((p) => p.id === target!.id)!;
    expect(row.available).toBe(false);
    expect(row.blocks).toEqual([open ? 'euroOff' : 'euroClosed']);
    // Sorgu katmanı (arayüzün gördüğü) aynı görünümü verir.
    expect(runQuery(g, 'tactic', {}).players.find((p) => p.id === target!.id)!.blocks).toEqual(row.blocks);
    // Görünümdeki her satır: neden yoksa oynar, varsa oynamaz.
    for (const p of view.players) expect(p.available).toBe(p.blocks.length === 0);
    // Otomatik seçim: ilk 11 ve yedekler yalnızca oynayabilenlerden.
    autoPickUserLineup(g);
    const picked = [...club.tactic.slots.map((s) => s.player), ...club.tactic.bench];
    expect(picked).not.toContain(target!.id);
    expect(picked).not.toContain(second!.id);
    for (const id of picked) expect(canPlay(g, club, g.players.find((p) => p.id === id)!, 2)).toBe(true);
    // Kullanıcı onu elle ilk 11'e yazarsa ekran uyarır; maça çıkarken yerine oynayabilen biri seçilir.
    club.tactic.slots[5]!.player = target!.id;
    expect(tacticView(g).problems).toContain('unavailable');
    const ms = startUserMatch(g);
    const side = fixture.home === club.id ? 0 : 1;
    const fielded = ms.players.filter((p) => p.side === side).map((p) => p.id);
    expect(fielded.length).toBeGreaterThanOrEqual(11);
    expect(fielded).not.toContain(target!.id);
    expect(fielded).not.toContain(second!.id);
    // Maçtan sonra (transfer dönemi kapalıyken) liste kilitlenir: neden "liste kapalı" olur; sonradan katılan "süre geçti".
    finishUserMatch(g);
    toMatch(g, (x) => x.transfers.window === 0 && !euroListOpen(x, x.clubs[0]!));
    expect(blockReasons(g, club, target!, 2).filter((r) => r.startsWith('euro'))).toEqual(['euroClosed']);
    second!.joined = g.today;
    expect(blockReasons(g, club, second!, 2).filter((r) => r.startsWith('euro'))).toEqual(['euroLate']);
    expect(() => setEuroList(g, target!.id, true)).toThrow();
  }, 120_000);

  it('YZ kulüpleri de kıta maçına listede olmayan yetişkinle çıkmaz', () => {
    const g = copy(base);
    let clubs = 0;
    for (const club of g.clubs) {
      if (club.id === g.user.clubId || club.euro.length === 0) continue;
      // Listenin dışında yetişkin kalsın diye listenin en güçlü iki yetişkini çıkarılır.
      const out = listedAdults(g, club).slice(0, 2);
      club.euro = club.euro.filter((id) => !out.some((p) => p.id === id));
      for (const p of out) fit(p);
      prepareLineup(g, club, 2);
      const picked = [...club.tactic.slots.map((s) => s.player), ...club.tactic.bench];
      for (const p of out) expect(picked).not.toContain(p.id);
      for (const id of picked) {
        const p = g.players.find((x) => x.id === id)!;
        expect(club.euro.includes(p.id) || isListYouth(g, p)).toBe(true);
      }
      clubs++;
    }
    expect(clubs).toBeGreaterThanOrEqual(20);
  });
});
