/**
 * Yönetim beklentisi ve işten çıkarma (V4.1 inceleme). İki katman:
 *  1. Kural testleri: tabloyu elle kurup yönetimin aylık/sezon sonu kararını sınar (bugünkü kuraldan türeyen değişmezler:
 *     hedefi tutturan hoca kovulmaz, güven sıranın kötüleşmesiyle hiç artmaz, hedefin altında kalan favori güven kaybeder).
 *  2. Pasif sezon: e2e "tam sezon" testinin eski kulübü (`TAM-SEZON` tohumu, kulüp sırası 0), kullanıcı hiçbir şeye
 *     dokunmadan oynarken; güven eğrisi, hedef ve kadro gücü sırası kaydedilir.
 * Motor kaynağı bu testte değişmez; bulgular raporda.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { MAX_BOARD_NOTES, type GameState } from '../model/state';
import { advance } from '../sim/advance';
import { newGame, resolveStop } from '../testkit';
import { squadAverage } from '../transfer/rivals';
import { squadOf } from '../world/lookup';
import { BOARD_NOTE } from './board';
import { boardMonth, boardSeasonEnd } from './managers';

const B = BALANCE.board;
const USER = 0;

/** Kullanıcının lig tablosunda `pos`. sıraya yerleştirildiği, hedefin `target` olduğu, bütçe/kıta etkisi kapalı sahne. */
function scene(target: number, pos: number, confidence: number, played = 34): GameState {
  const g = newGame('kovulma-kural', USER);
  const club = g.clubs[USER]!;
  const table = g.comps[club.comp]!.table;
  const row = table.splice(table.findIndex((r) => r.club === USER), 1)[0]!;
  table.splice(pos - 1, 0, row);
  for (const r of table) r.p = played;
  club.board.target = target;
  club.board.confidence = confidence;
  club.board.wageGoal = 0; // bütçe değerlendirmesi yok
  club.board.euroCup = -1;
  club.board.euroGoal = -1;
  g.user.since = g.today - 400; // alışma süresi (grace) geçti
  return g;
}

describe('yönetimin lig beklentisi: kural', () => {
  it('sezon sonunda hedefi tutturan (ya da aşan) hoca, güven sınırın hemen üstünde bile olsa kovulmaz', () => {
    for (const [target, pos] of [[1, 1], [3, 3], [5, 2], [8, 8]] as const) {
      const g = scene(target, pos, B.fireAtSeason + 1);
      expect(boardSeasonEnd(g)).toBe(false);
      expect(g.user.fired).toBe(false);
      expect(g.clubs[USER]!.board.confidence).toBeGreaterThanOrEqual(B.fireAtSeason + 1);
    }
  });

  it('sezon sonu güven değişimi sıra kötüleştikçe hiçbir zaman artmaz (monoton) ve hedefin altı kayıptır', () => {
    let previous = Infinity;
    for (let pos = 1; pos <= 18; pos++) {
      const g = scene(3, pos, 60);
      boardSeasonEnd(g);
      const after = g.clubs[USER]!.board.confidence;
      expect(after).toBeLessThanOrEqual(previous);
      if (pos > 3) expect(after).toBeLessThan(60);
      previous = after;
    }
  });

  it('hedefin iki sıra altında kalan favori sezon sonunda güven kaybeder ve sınırın altındaysa kovulur', () => {
    const g = scene(1, 3, 40);
    const before = g.clubs[USER]!.board.confidence;
    const fired = boardSeasonEnd(g);
    expect(g.clubs[USER]!.board.confidence).toBeLessThan(before);
    expect(g.clubs[USER]!.board.confidence).toBe(before + (1 - 3) * B.seasonPerPlace);
    expect(fired).toBe(g.clubs[USER]!.board.confidence < B.fireAtSeason);
    expect(g.user.fired).toBe(fired);
  });

  it('alışma süresi (grace) dolmadan sezon sonunda kovulmaz', () => {
    const g = scene(1, 9, 20);
    g.user.since = g.today - (B.grace - 10);
    expect(boardSeasonEnd(g)).toBe(false);
    expect(g.user.fired).toBe(false);
  });

  it('aylık değerlendirme: aynı sıra farkı için sıra kötüleştikçe değişim azalır, hedefin üç altı güveni düşürür', () => {
    let previous = Infinity;
    const deltas: number[] = [];
    for (let pos = 1; pos <= 12; pos++) {
      const g = scene(1, pos, 50, B.minGames);
      boardMonth(g);
      const delta = g.clubs[USER]!.board.confidence - 50;
      deltas.push(delta);
      expect(delta).toBeLessThanOrEqual(previous);
      previous = delta;
    }
    // Hedefin üç ve daha fazla sıra altı güveni düşürür; hedefte küçük artı, bir-iki sıra altında değişim yok (hedefin altı
    // hiçbir ay güveni artırmaz).
    expect(deltas[0]).toBeGreaterThan(0);
    expect(deltas[1]).toBe(0);
    expect(deltas[2]).toBe(0);
    expect(deltas[3]!).toBeLessThan(0);
  });

  it('ay kontrolü, en az `minGames` maç oynanmadan güveni oynatmaz', () => {
    const g = scene(1, 9, 50, B.minGames - 1);
    boardMonth(g);
    expect(g.clubs[USER]!.board.confidence).toBe(50);
  });
});

interface Season {
  seed: string;
  target: number;
  repRank: number;
  strengthRank: number;
  start: number;
  /** Gün → güven (değiştiği günler). */
  curve: { day: number; confidence: number; pos: number }[];
  pos: number;
  end: number;
  fired: boolean;
  firedInSeason: boolean;
  noteSum: number;
  /** Lig notlarının (aylık + sezon sonu) ve bütçe notlarının toplamı. */
  leagueSum: number;
  budgetSum: number;
  /** Sezon başında kullanıcının `since` günü (alışma süresi hesabı) ve durma günü. */
  since: number;
  endDay: number;
  /** Güven defteri (gün, tür, istenen değişim): motorun `logBoard` kaydı, sırayla. */
  notes: { day: number; kind: number; delta: number }[];
}

/** Kullanıcı hiçbir şeye dokunmadan bir sezon oynar (e2e "tam sezon" ile aynı: yalnız hızlı sonuç). */
function passiveSeason(seed: string, club = USER): Season {
  const g = newGame(seed, club);
  const c = g.clubs[club]!;
  const comp = g.comps[c.comp]!;
  const rank = (f: (id: number) => number) => [...comp.clubs].sort((a, b) => f(b) - f(a) || a - b).indexOf(club) + 1;
  const out: Season = {
    seed, target: c.board.target, repRank: rank((id) => g.clubs[id]!.rep),
    strengthRank: rank((id) => squadAverage(squadOf(g, g.clubs[id]!))),
    start: c.board.confidence, curve: [], pos: 0, end: 0, fired: false, firedInSeason: false, noteSum: 0, leagueSum: 0, budgetSum: 0,
    since: g.user.since, endDay: 0, notes: [],
  };
  const season = g.season;
  let last = c.board.confidence;
  for (let k = 0; k < 2000 && g.season === season; k++) {
    const r = advance(g, { maxDays: 1 });
    const cc = g.clubs[club]!;
    const pos = g.comps[cc.comp]!.table.findIndex((x) => x.club === club) + 1;
    if (cc.board.confidence !== last) {
      last = cc.board.confidence;
      out.curve.push({ day: g.today, confidence: last, pos });
    }
    if (r.stop === 'fired') {
      out.firedInSeason = true;
      break;
    }
    if (r.stop === 'seasonEnd') break;
    resolveStop(g, r.stop);
  }
  const cc = g.clubs[club]!;
  out.pos = g.comps[cc.comp]!.table.findIndex((x) => x.club === club) + 1;
  out.end = cc.board.confidence;
  out.fired = g.user.fired;
  out.noteSum = cc.board.notes.reduce((s, n) => s + n.delta, 0);
  out.leagueSum = cc.board.notes.filter((n) => n.kind <= 1).reduce((a, n) => a + n.delta, 0);
  out.budgetSum = cc.board.notes.filter((n) => n.kind === 4).reduce((a, n) => a + n.delta, 0);
  out.endDay = g.today;
  out.notes = cc.board.notes.map((n) => ({ day: n.day, kind: n.kind, delta: n.delta }));
  return out;
}

/**
 * Hedefi gerçekten tutturamayacak kulüp: ligde güç sırası, hedefinden (itibar sırası) en çok geride olan kulüp (eşitlikte küçük kimlik).
 * Seçim sezon sonucuna bakılmadan yalnızca kurulumdan (hedef ve kadro gücü sırası) yapılır. V4'ün dünya değişiklikleriyle (güce göre
 * kesilen kadro, güçlenen veri) en güçlü kulüp artık pasif oynarken de 1.–2. bitiyor; "pasif hoca hedefin altında kalır ve kovulur"
 * iddiası bu yüzden, hedefi güçle uyumsuz kulüpte sınanır (iddia aynı).
 */
function overrated(seed: string): number {
  const g = newGame(seed, USER);
  const comp = g.comps[g.clubs[USER]!.comp]!;
  const power = (id: number) => squadAverage(squadOf(g, g.clubs[id]!));
  const order = [...comp.clubs].sort((a, b) => power(b) - power(a) || a - b);
  let best = comp.clubs[0]!;
  let gap = -Infinity;
  for (const id of [...comp.clubs].sort((a, b) => a - b)) {
    const d = order.indexOf(id) + 1 - g.clubs[id]!.board.target;
    if (d > gap) {
      gap = d;
      best = id;
    }
  }
  return best;
}

/**
 * Güven defterini motorun kuralıyla yeniden oynatır (`career/managers.ts`): aylık not tek başına uygulanıp 0..100'e kırpılır;
 * sezon sonunda lig, kupa, kıta kupası ve bütçe bileşenleri toplanıp bir kez kırpılır. Aynı günün notları bu yüzden toplanır ve
 * her günden sonra kırpılır. Defter, motorun UYGULADIĞI değişimi değil İSTENEN değişimi saklar (`logBoard(…, delta)` kırpmadan
 * önceki değer); kırpılan bir adımda `start + noteSum` bu yüzden `end`'e eşit olmaz, yeniden oynatma olur.
 */
function replayLedger(start: number, notes: { day: number; delta: number }[]): { value: number; clipped: boolean } {
  let value = start;
  let clipped = false;
  for (let i = 0; i < notes.length; ) {
    let sum = 0;
    const day = notes[i]!.day;
    for (; i < notes.length && notes[i]!.day === day; i++) sum += notes[i]!.delta;
    const raw = value + sum;
    if (raw < 0 || raw > 100) clipped = true;
    value = Math.min(100, Math.max(0, raw));
  }
  return { value, clipped };
}

describe('güven defteri: kırpılan adımlarda yeniden oynatma motorla birebir', () => {
  it('sezon sonu toplamı 100\'ü aşınca ve 0\'ın altına inince defter istenen değişimi saklar, yeniden oynatma uygulanan sonucu verir', () => {
    // Artı taraf: hedefin 4 sıra üstünde bitiş (+12) 95'in üstünü 100'e kırpar; defterin toplamı 107 verir, güven 100'dür.
    const up = scene(5, 1, 95);
    const upStart = up.clubs[USER]!.board.confidence;
    boardSeasonEnd(up);
    const upNotes = up.clubs[USER]!.board.notes.map((n) => ({ day: n.day, delta: n.delta }));
    expect(up.clubs[USER]!.board.confidence).toBe(100);
    expect(upStart + upNotes.reduce((a, n) => a + n.delta, 0)).toBeGreaterThan(100);
    expect(replayLedger(upStart, upNotes)).toEqual({ value: 100, clipped: true });
    // Eksi taraf: en kötü sezon sonu değişimi (−25) 10'u 0'a kırpar.
    const down = scene(1, 18, 10);
    const downStart = down.clubs[USER]!.board.confidence;
    boardSeasonEnd(down);
    const downNotes = down.clubs[USER]!.board.notes.map((n) => ({ day: n.day, delta: n.delta }));
    expect(down.clubs[USER]!.board.confidence).toBe(0);
    expect(replayLedger(downStart, downNotes)).toEqual({ value: 0, clipped: true });
  });
});

/**
 * Zayıf kulüp (hedefi güçle uyumsuz) iddiaları 72 tohumda ORAN olarak sınanır; tohumlar `TAM-SEZON`, `S1`..`S71`.
 * Kullanıcı onayı (19 Aralık): eski tek tohumlu hâl (TAM-SEZON'da hedefin 2+ altı VE kovulma) maç gürültüsüne bağlıydı; V8'den
 * sonra bu tohumda kulüp 6. bitirip kovulmuyor. 24 tohum ölçümü, aynı kurulum (ortalama sıra / hedefin 2+ altı / kovulan):
 * V8 öncesi (taban) 14,46 / 22/24 (%92) / 20/24 (%83); V8 şimdi 13,75 / 19/24 (%79) / 17/24 (%71). Fark anlamlı değil
 * (ortalama sıra eşli t = −0,92; Fisher p = 0,42 ve 0,49), rakip kulüplerin gücü yerinde. Eşikler: hedefin 2+ altı ≥ %60,
 * kovulan ≥ %50 (taban ve şimdi ikisini de geçer). Oranların paydası 72 tohumun hepsidir. Güven eğrisi, kovulan tohum kuralı,
 * `fired` kararı ve not muhasebesi gevşetilmeden HER tohumda sınanır.
 * 24 Aralık: 24 → 72 tohum (aynı kuralın devamı, S24..S71; eşikler aynı). Oyuncu özellik dağılımı düzelince ilk 24 tohumda sezonu
 * tamamlayıp ayların çoğunu hedefin altında geçiren tohum 1'e indi (koşul 3 ister); 72 tohumda 13. Hedefin 2+ altı 64/72, kovulan 55/72.
 */
describe('pasif sezon: e2e "tam sezon" testinin eski kulübü', () => {
  const SEEDS = ['TAM-SEZON', ...Array.from({ length: 71 }, (_, i) => `S${i + 1}`)];
  let main: Season;
  let weaks: Season[];
  beforeAll(() => {
    main = passiveSeason('TAM-SEZON');
    weaks = SEEDS.map((seed) => passiveSeason(seed, overrated(seed)));
  }, 600_000);

  it('hedef kulübün gücüne göre makul: kulüp hem itibarda hem kadro gücünde lig birincisi, hedef 1. sıra', () => {
    // (a) Hedef itibar sırasıdır (`setTargets`); bu kulüp itibarda da kadro ortalamasında da 1. sırada, yani hedef 1. sıra
    // güç sırasıyla tutarlıdır. Makullüğün öteki yarısı, favorinin şampiyon olma olasılığıdır (raporda: 12 tohumda 2).
    expect(main.target).toBe(1);
    expect(main.repRank).toBe(1);
    expect(main.strengthRank).toBe(1);
  });

  it('72 tohumda: zayıf kulüplerin en az %60\'ı pasif sezonda hedefin iki sıra altında biter', () => {
    expect(weaks.map((w) => w.seed)).toEqual(SEEDS);
    const below = weaks.filter((w) => w.pos >= w.target + 2);
    expect(below.length / weaks.length, `hedefin 2+ altı ${below.length}/${weaks.length}`).toBeGreaterThanOrEqual(0.6);
  });

  it('72 tohumda: zayıf kulüplerin en az %50\'si pasif sezonda kovulur (payda 72 tohumun hepsi)', () => {
    const fired = weaks.filter((w) => w.fired);
    expect(fired.length / weaks.length, `kovulan ${fired.length}/${weaks.length}`).toBeGreaterThanOrEqual(0.5);
  });

  it('her tohumda: hedefin 2+ altında bitip sezonu tamamlayan zayıf kulüpte aylık değerlendirmeler düzenlidir ve sezon sonu notu eksidir; ayların çoğunu hedefin altında geçirende güven başlangıcın altına iner', () => {
    const done = weaks.filter((w) => w.pos >= w.target + 2 && !w.firedInSeason);
    expect(done.length, 'hedefin 2+ altında bitip sezonu tamamlayan tohum sayısı').toBeGreaterThanOrEqual(3);
    const monthly = (w: Season) => w.notes.filter((n) => n.kind === BOARD_NOTE.leagueMonth);
    for (const w of done) {
      const days = w.curve.map((c) => c.day);
      expect([...days].sort((a, b) => a - b), w.seed).toEqual(days);
      // Değerlendirme her ay yapılır; hedefin bir-iki sıra altında geçen ay "değişim yok" (0) olarak yazılır.
      expect(monthly(w).length, w.seed).toBeGreaterThanOrEqual(5);
      expect(w.notes.find((n) => n.kind === BOARD_NOTE.leagueSeason)?.delta ?? 0, w.seed).toBeLessThan(0);
    }
    // Sezonun çoğunu hedefte geçirip sonunda düşen kulübün güveni başlangıcın üstünde kalabilir (kullanıcı onayı, 22 Aralık):
    // düşüş iddiası, aylarının yarısından çoğunu hedefin altında geçirenlerde sınanır.
    const below = done.filter((w) => monthly(w).filter((n) => n.delta <= 0).length * 2 > monthly(w).length);
    expect(below.length, 'aylarının çoğunu hedefin altında geçiren tohum sayısı').toBeGreaterThanOrEqual(3);
    for (const w of below) expect(w.end, w.seed).toBeLessThan(w.start);
  });

  it('her tohumda: güvenin son hâli, defterin motor kuralıyla yeniden oynatılmasıdır (kayıtsız değişim yok); kırpılmayan tohumda start + toplam', () => {
    for (const season of [main, ...weaks]) {
      expect(season.notes.length, `${season.seed}: defter kırpılmamış`).toBeLessThan(MAX_BOARD_NOTES);
      const replay = replayLedger(season.start, season.notes);
      expect(replay.value, season.seed).toBe(season.end);
      if (!replay.clipped) expect(season.start + season.noteSum, season.seed).toBe(season.end);
    }
    // Kırpma varsa o tohumda yeniden oynatma `start + toplam`dan farklı bir değerde de olsa eşit olmak zorundadır (üstte).
    // `main` kırpmasız olduğu için ana kulüpte eski eşitlik aynen geçer.
    const mainReplay = replayLedger(main.start, main.notes);
    expect(mainReplay.clipped).toBe(false);
    expect(main.start + main.noteSum).toBe(main.end);
  });

  it('her tohumda: `fired` karar kuralına uyar; ana kulüp sezon içinde kovulmaz; sezon içi kovulma kuralı (güven < fireAt, alışma süresi) denetlenir', () => {
    expect(main.fired).toBe(main.end < B.fireAtSeason);
    expect(main.firedInSeason).toBe(false);
    for (const w of weaks) {
      if (w.firedInSeason) {
        // Aylık kontrolde: güven fireAt'in altına inmiş ve alışma süresi dolmuş olmalı.
        expect(w.end, `${w.seed} (sezon içi)`).toBeLessThan(B.fireAt);
        expect(w.endDay - w.since, `${w.seed} (sezon içi)`).toBeGreaterThanOrEqual(B.grace);
        expect(w.fired, w.seed).toBe(true);
      } else {
        expect(w.fired, w.seed).toBe(w.end < B.fireAtSeason);
        // Sezon içinde kovulmayan tohumda, alışma süresi dolduktan sonra güven fireAt'in altına hiç inmemiştir
        // (sezon sonu notu bu denetimin dışındadır: sezon sonu eşiği fireAtSeason).
        const monthly = w.notes.filter((n) => n.kind === 0).map((n) => n.day);
        const lastMonthly = monthly.length ? monthly[monthly.length - 1]! : -1;
        for (const c of w.curve) {
          if (c.day <= lastMonthly && c.day - w.since >= B.grace) expect(c.confidence, `${w.seed} gün ${c.day}`).toBeGreaterThanOrEqual(B.fireAt);
        }
      }
    }
  });

  it('her tohumda: kovulan zayıf kulüpte güven sınırın altındadır; nedeni lig sırasıdır (kupada zayıfa elenmek yalnız ekler), bütçe değil', () => {
    const fired = weaks.filter((w) => w.fired);
    expect(fired.length, 'kovulan tohum sayısı').toBeGreaterThanOrEqual(1);
    for (const w of fired) {
      expect(w.end, w.seed).toBeLessThan(B.fireAtSeason);
      // Düşüş aylık ve sezon sonu lig değerlendirmesinden gelir; bütçe notu artıdır (kasa/maaş kuralı ihlali yok). Kupada zayıf takıma elenmenin
      // notu (`cupUpset`, 24 Aralık'ta eklendi; bu testten sonra) ligin düşürdüğü güvene eklenir: 58 kovulmanın 10'unda vardır, yalnız birinde (S70)
      // lig tek başına sınıra yetmez (31, sınır 30). O yüzden kupa notu olan kovulmada ölçü, ligin kupadan çok düşürmesidir (kullanıcı onayı,
      // 28 Aralık); kupa notu yoksa lig güveni tek başına sınıra indirmelidir. Lig notları olmasa hiçbiri kovulmazdı.
      const upset = w.notes.filter((n) => n.kind === BOARD_NOTE.cupUpset).reduce((a, n) => a + n.delta, 0);
      expect(w.leagueSum, w.seed).toBeLessThan(0);
      expect(w.budgetSum, w.seed).toBeGreaterThanOrEqual(0);
      if (upset === 0) expect(w.start + w.leagueSum, w.seed).toBeLessThanOrEqual(B.fireAtSeason);
      else expect(-w.leagueSum, w.seed).toBeGreaterThan(-upset);
      expect(w.start + w.leagueSum + upset, w.seed).toBeLessThan(B.fireAtSeason);
      expect(w.start + w.noteSum - w.leagueSum, w.seed).toBeGreaterThanOrEqual(B.fireAtSeason);
    }
  });

  it('sekiz tohumluk pasif sezon: hedefi tutturan hiçbir hoca kovulmaz; kovulanların güveni sınırın altındadır', () => {
    const seeds = ['TAM-SEZON', ...Array.from({ length: 7 }, (_, i) => `S${i + 1}`)];
    const seasons = seeds.map((s) => (s === 'TAM-SEZON' ? main : passiveSeason(s)));
    for (const s of seasons) {
      if (s.pos <= s.target) expect(s.fired, s.seed).toBe(false);
      if (s.fired) expect(s.end, s.seed).toBeLessThan(B.fireAtSeason);
      expect(s.start + s.noteSum, s.seed).toBe(s.end);
    }
  }, 600000);
});
