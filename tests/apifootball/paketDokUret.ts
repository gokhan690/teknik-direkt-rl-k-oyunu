/**
 * Oyun paketi dökümü üreticisi (yalnız geliştirici aracı; oyunu değiştirmez). `paketDok.test.ts` dosyaya yazar,
 * `paketDokEsitlik.test.ts` motorla karşılaştırır. Dökümde yalnız paketin (benzetilmiş) adları ve oyun alanları vardır; API verisi yoktur.
 *
 * Şema (`surum: 3`): V4.1 ilk sürümüne YALNIZ alan eklenir (mevcut kimlik alanlarının anlamı değişmedi; araç `surum` alanını okumaz,
 * eski dökümler alansız da yüklenir):
 *  - oyuncu.gameNeden: `game: null` oyuncunun başlangıç dünyasında NEDEN olmadığı ({ kod, ... }; bkz. `nedenHaritasi`). `game` varsa null.
 *  - oyuncu.baslangic: paketin tarihli olgularından okunan 1 Temmuz (oyun başlangıcı) durumu { durum, kulup, katilis, katilisKaynak, ayrilis, ayrilisKaynak,
 *    kiralik, sozlesmeBitisYili, ... } (bkz. `baslangicHaritasi`). Araç bu alanla "başlangıç kadrosu" ile "API'nin güncel 2026/27 kadrosu" ve "geçmiş sezon
 *    istatistiği"ni birbirinden ayırır: geçmiş sezonda kulüpte oynamış olmak güncel/başlangıç kadro üyeliği DEĞİLDİR.
 *  - oyuncu.game.reserve: true → oyuncu A kadroda değil kulübün rezerv (kadro dışı) listesinde başlar; `clubId` = sahibi kulüp, sözleşmeli ve maaşlıdır.
 *  - oyuncu.game.u19: true → oyuncu A kadroda değil kulübün U19 kadrosunda başlar (eski sürümde bu oyuncular yanlışlıkla `game: null` görünürdü).
 *  - oyuncu.game: { id, ca, pa, attrs, clubId, birth } (eski) + posFam, bestPos, foot, height, weight, injuryProne, olculenPaket,
 *    habits, prof, wage, wageKaynak, wageTahmin, value, gridV, gridW (CA farkına göre motor değeri; bkz. `esit.gridDelta`).
 *  - kulüp: { name, city, rep, players } (eski) + key ("ÜLKE|kademe|ad"), id (bu dünyada oyun kulüp kimliği; `gameId` ile aynı).
 *  - üst düzey: esit (CA türetme tablosu, alışkanlık anahtarları, ızgara aralığı), surum.
 */
import { DEFAULT_PACK } from '../../src/engine/datapack/defaultPack';
import { packBase, packJoin, packKeys, type PackSquadPlayer, type PackTeam } from '../../src/engine/datapack/schema';
import { BALANCE } from '../../src/engine/balance';
import { isoDay, startLoanActive, startRoster } from '../../src/engine/world/startRoster';
import { startStatus } from '../../src/engine/world/startStatus';
import { pickNamed } from '../../src/engine/world/worldgen';
import { ATTR_KEYS, H, POS_KEYS, POS_NATURAL, POS_WEIGHTS, POS_WEIGHT_SUMS } from '../../src/engine/model/attrs';
import { HABIT_CONFLICTS, HABIT_KEYS, HABIT_MAX } from '../../src/engine/model/habits';
import { createGame, START_YEAR } from '../../src/engine/sim/newGame';
import { toYmd } from '../../src/engine/core/gameDate';
import { bestPosition } from '../../src/engine/player/rating';
import { BREAKDOWN_KEYS, marketContext, valueBreakdown, valueOf, valueParts, VALUE_PARTS, withHeldMarket } from '../../src/engine/player/value';
import { marketValueV7Neutral } from '../../src/engine/player/valueV7';
import type { MarketContext } from '../../src/engine/player/value';
import { estimateCurrentWage } from '../../src/engine/transfer/wages';
import { EXTERNAL_OWNER, type GameState, type Player } from '../../src/engine/model/state';

/** CA farkı ızgarası: ±15 (reyting `caSinir` = 15). Her tam sayı fark için motor değeri döküme yazılır. */
export const GRID_MIN = -15;
export const GRID_MAX = 15;

export const DOK_SURUM = 3;

/** `deal` kaynaklı mı: açıklanan sözleşme yürürlükte ve tutarı çevrilmiş (aksi hâlde ücret oyunun tahmini). */
export function ucretKaynakli(p: Player): boolean {
  const d = p.data?.deal;
  return p.contract?.disclosed === true && d !== null && d !== undefined && d.verified === true && (d.wage !== null || (d.wages?.length ?? 0) > 0);
}

function oyuncu(p: PackSquadPlayer, key: string) {
  return {
    key, first: p.first, last: p.last, line: p.pos, pos: p.p ?? null, alt: p.alt ?? [], nat: p.nat ?? null, born: p.born ?? null, bd: p.bd ?? null,
    no: p.no ?? null, h: p.h ?? null, w: p.w ?? null, ovr: p.ovr ?? null, pot: p.pot ?? null,
    givenAttrs: Object.keys(p.attrs ?? {}), profBasis: p.prof?.basis ?? null, imported: Object.keys(p.imp ?? {}),
    hasStats: p.stats !== undefined || p.seasons !== undefined || p.sl !== undefined, deal: p.deal !== undefined, game: null as null | Record<string, unknown>,
    gameNeden: null as null | Record<string, unknown>,
    baslangic: null as null | Record<string, unknown>,
  };
}

/**
 * Başlangıç dünyasında OLMAYAN (`game: null`) paket oyuncularının nedeni, oyunun kendi kurallarından (`startStatus`, `pickNamed`, `startRoster`)
 * okunur; ayrı bir kural yoktur. Kodlar:
 *  - `kadro-boyu-siniri`: kulübün başlangıç kadrosu `squadSize` yuvayı aşıyor; kaynaklı (tahmin işaretsiz) kayıtlar önce alınır, kalan yer güç tahmini
 *    işaretli eklemelere güce göre verilir (`cekirdekDolu`: kaynaklı kayıtlar tek başına yuvayı doldurduğundan hiçbir ekleme giremedi).
 *  - `kaleci-siniri`: kulübün kaleci sayısı sınırı (şablon kaleci yuvası + 1, kaynaklı kaleci sayısından az olamaz) aşıldı.
 *  - `sonradan-geldi`: kulübe başlangıçtan SONRA geldi ve eski kulübü/serbestliği pakette yazılı değil (başlangıçta başka, yüklenmeyen kulüpte).
 *  - `genc-u19`: kadro dışı kalan U19 yaşındaki ekleme (U19 kadrosunda başlar; artık `game.u19`).
 *  - `bilinmiyor`: yukarıdakilerden hiçbiri (olmamalı; denetim için ayrı tutulur).
 * Tarihler paketteki kayıttandır: `katilis` (geliş günü; `move`/`since`), `ayrilis` (başlangıçtan sonraki gerçek ayrılış günü, `left`), kaynak kimlikleri.
 */
function nedenHaritasi(g: GameState): Map<string, Record<string, unknown>> {
  const base = packBase(DEFAULT_PACK);
  const keys = packKeys(base);
  const byKey = new Map<string, PackSquadPlayer>();
  for (const [e, k] of keys) byKey.set(k, e);
  const year = toYmd(g.meta.startDay).year;
  const onceki = startRoster(base, g.meta.startDay);
  const boy = BALANCE.world.squadSize;
  const out = new Map<string, Record<string, unknown>>();
  for (const s of startStatus(DEFAULT_PACK, g.meta.startDay)) {
    if (s.reason === 'squad' || s.reason === 'oldClub' || s.reason === 'free') continue;
    const e = byKey.get(s.key)!;
    const katilis = packJoin(e, year);
    const ortak = {
      ovr: e.ovr ?? null, born: e.born ?? null, durum: s.reason, kulup: s.at ?? `${s.nation}|${s.club}`,
      katilis: katilis.date, katilisYil: katilis.date === null ? (e.since ?? null) : null, katilisKaynak: e.move?.src ?? null, since: e.since ?? null,
      ayrilis: e.left?.date ?? null, ayrilisKaynak: e.left?.src ?? null, tahminli: e.est !== undefined,
    };
    if (s.reason === 'capped') {
      const liste = onceki.squads.get(s.at!) ?? [];
      // Yalnız kaleci sınırı: kadro boyu sonsuzmuş gibi `pickNamed` (boy ≥ liste ise yalnız kaleci kesimi yapılır).
      const kaleciSonrasi = new Set(pickNamed(liste, liste.length, keys));
      const kalan = pickNamed(liste, boy, keys);
      const kalanSaha = kalan.filter((x) => (x.pos === 'G') === (e.pos === 'G')).map((x) => x.ovr ?? 50);
      const cekirdek = liste.filter((x) => x.est === undefined).length;
      out.set(s.key, {
        kod: kaleciSonrasi.has(e) ? 'kadro-boyu-siniri' : 'kaleci-siniri', ...ortak, kadroOnce: liste.length, cekirdek, cekirdekDolu: cekirdek >= boy, boy,
        ovrSira: liste.filter((x) => (x.pos === 'G') === (e.pos === 'G') && (x.ovr ?? 50) > (e.ovr ?? 50)).length + 1,
        tutulanEnZayifOvr: kalanSaha.length > 0 ? Math.min(...kalanSaha) : null,
      });
    } else if (s.reason === 'abroad') out.set(s.key, { kod: 'sonradan-geldi', ...ortak });
    else out.set(s.key, { kod: s.reason === 'youth' ? 'genc-u19' : 'bilinmiyor', ...ortak });
  }
  return out;
}

/**
 * Her paket oyuncusunun 1 Temmuz (oyun başlangıcı) durumu; paketin kendi alanlarından (`move`, `since`, `left`, `loan`, `deal`) ve dünya üretiminin kadro
 * kararından (`startStatus`) okunur, ayrı kural yoktur. `durum` kodları:
 *  - `kadro`: kulübünün kadro planında (geliş günü başlangıçtan önce ya da yalnız yıl); `rezerv`: kadro planının dışında, yedek (kadro dışı) listede başlar.
 *  - `u19`: kulübün U19 kadrosunda; `eski-kulupte`: kulübüne başlangıçtan sonra gelecek, başlangıçta paketteki eski kulübünde (`kulup` = eski kulüp).
 *  - `serbest`: sonradan serbest gelen, başlangıçta serbest oyuncu; `sonradan-katilir`: sonradan geldi, eski kulübü pakette yok (başlangıçta dünyada değil).
 *  - `kiralikta`: başlangıçta yürüyen kiralık (kulüp = kiralayan, `kiralik.sahip` = bonservis sahibi); `kiraliktan-dondu`: kiralığı başlangıçtan önce bitmiş.
 *  - `ayrildi`: pakette başlangıçtan ÖNCE ayrıldığı yazılı (ayrılış tarihi ≤ başlangıç); pakette bu tarihli olgu yoksa hiç görülmez.
 *  - `bilinmiyor`: yukarıdakilerden hiçbiri.
 * `sozlesmeBitisYili`: açıklanan sözleşmenin bitiş yılı başlangıç yılına eşit ya da öncesiyse (30 Haziran) bilgi olarak yazılır; oyuncu yine de kadrodadır
 * (pakette başlangıçtan sonra okunan kadro listesinde yer aldığı için yenilenmiş ya da kaydın eski olduğu varsayılır).
 */
function baslangicHaritasi(g: GameState): Map<string, Record<string, unknown>> {
  const base = packBase(DEFAULT_PACK);
  const keys = packKeys(base);
  const asOf = isoDay(g.meta.startDay);
  const year = toYmd(g.meta.startDay).year;
  const entries = new Map<string, PackSquadPlayer>();
  for (const [e, k] of keys) entries.set(k, e);
  const out = new Map<string, Record<string, unknown>>();
  for (const s of startStatus(DEFAULT_PACK, g.meta.startDay)) {
    const e = entries.get(s.key)!;
    const katilis = packJoin(e, year);
    let durum: string = ({ squad: 'kadro', reserve: 'rezerv', youth: 'u19', oldClub: 'eski-kulupte', free: 'serbest', abroad: 'sonradan-katilir', capped: 'bilinmiyor' } as Record<string, string>)[s.reason] ?? 'bilinmiyor';
    const ayrildi = e.left !== undefined && e.left.date <= asOf;
    const loan = e.loan;
    let kiralik: Record<string, unknown> | null = null;
    if (loan !== undefined) {
      const aktif = startLoanActive(loan, asOf, g.meta.startDay);
      kiralik = { sahip: loan.owner ?? null, baslangic: loan.date, bitisYili: loan.until, pay: loan.share ?? null, kaynak: loan.src, aktif, sonradan: loan.date > asOf };
      if (aktif) durum = 'kiralikta';
      else if (loan.date <= asOf) durum = 'kiraliktan-dondu';
    }
    if (ayrildi) durum = 'ayrildi';
    const bitis = e.deal?.until;
    out.set(s.key, {
      durum, kulup: s.at, katilis: katilis.date, katilisKaynak: e.move?.src ?? null, katilisTahmin: katilis.est, since: e.since ?? null,
      ayrilis: e.left?.date ?? null, ayrilisKaynak: e.left?.src ?? null, kiralik,
      sozlesmeBitisYili: bitis !== undefined && bitis <= year ? bitis : null, sozlesmeKaynak: bitis !== undefined && bitis <= year ? (e.deal?.src ?? null) : null,
    });
  }
  return out;
}

/** `vParts` için bağlam: dökümde bir kez kurulur (valueOf'un tuttuğu bağlamla aynı). */
let vBaglam: MarketContext | null = null;

function oyunBilgisi(g: GameState, p: Player) {
  const klupte = p.clubId !== null && p.clubId !== undefined;
  const gridV: number[] = [];
  const gridV7: number[] = [];
  const gridW: number[] = [];
  if (klupte) {
    for (let d = GRID_MIN; d <= GRID_MAX; d++) {
      const ca = Math.max(1, Math.min(200, p.ca + d));
      const kopya = ca === p.ca ? p : ({ ...p, ca } as Player);
      gridV.push(valueOf(g, kopya));
      gridV7.push(vBaglam ? marketValueV7Neutral(kopya, g.today, vBaglam) : 0);
      gridW.push(estimateCurrentWage(g, kopya) ?? 0);
    }
  }
  return {
    id: p.id, ca: p.ca, pa: p.pa, attrs: p.attrs, clubId: p.clubId, birth: p.birth,
    // Paketten gelen süre kaydı (`Player.rec`: [sezon, dakika, maç] üçlüleri, −1 bilinmiyor; yoksa null). Menü 18 (`ca-pa-dagilim`) B kuralının kanıtı için okur.
    rec: p.rec ?? null,
    // Başlangıçta kiralık oyuncunun bonservis sahibi oyun kulübü (yoksa null). Paket kiralığı kiralayan kulübün listesindedir: eşleme `clubId` iledir.
    loanFrom: p.loan && p.loan.from !== EXTERNAL_OWNER ? p.loan.from : null,
    posFam: p.pos, bestPos: POS_KEYS[bestPosition(p.attrs, p.pos)], foot: p.foot, height: p.height, weight: p.weight, injuryProne: p.hidden[H.injuryProne] ?? null,
    olculenPaket: p.data?.measured ?? [], habits: p.habits, prof: p.data?.prof ? { basis: p.data.prof.basis, arch: p.data.prof.arch, habits: p.data.prof.habits, hc: p.data.prof.hc ?? null, conf: p.data.prof.conf } : null,
    wage: p.contract?.wage ?? null, wageKaynak: p.contract ? (ucretKaynakli(p) ? 'kaynakli' : 'tahmin') : null,
    wageTahmin: klupte ? estimateCurrentWage(g, p) : null, value: klupte ? valueOf(g, p) : null,
    gridV: klupte ? gridV : null, gridW: klupte ? gridW : null,
    // V8 önce/sonra: `gridV7` = dondurulmuş V7 formülü (nötr süre izi; `player/valueV7.ts`), `gridV` = V8. `vBreak`: V8 değer dökümü (ln ×1000 ve € katkıları, sıra `esit.valueBreakdownKeys`), güven (`dakikaGuveni`) ve algılanan gelişme.
    gridV7: klupte ? gridV7 : null,
    vBreak: klupte && vBaglam ? (() => { const b = valueBreakdown(p, g.today, vBaglam); return { ln: b.ln, eur: b.eur, guven: Number(b.conf.toFixed(3)), gelisme: Number(b.growth.toFixed(2)) }; })() : null,
    // Değerin etken payları (ln ×1000; sıra `esit.valueParts`): geliştirme (yaş + CA + mevki grubu), form, dakika, sözleşme, sakatlık, düzey (lig/kulüp itibarı), milli takım, pazar (talep + doyum). Eklemeli alan.
    vParts: klupte && vBaglam ? valueParts(p, g.today, vBaglam).parts : null,
  };
}

/** Paketi ve oyun durumunu okuyup dökümü (bellekte) üretir. */
export function dokUret(): { out: Record<string, unknown>; g: GameState; nations: ReturnType<typeof ulkeler> } {
  const keys = packKeys(DEFAULT_PACK);
  const nations = ulkeler(keys);
  const idx = DEFAULT_PACK.nations.map((_, i) => i);
  const g = createGame({ seed: 'api-dok', managerName: 'Arac', clubId: 0, nations: idx.filter((i) => DEFAULT_PACK.nations[i]!.leagues.length > 0), light: true });
  const byKey = new Map<string, Player>();
  for (const p of g.players) if (p.data?.key) byKey.set(p.data.key, p);
  // Kadro planına sığmayan adlı gençler kulübün U19 kadrosunda başlar (`g.players` içinde değildir): bunlar da oyunda vardır.
  const u19 = new Set<Player>();
  for (const c of g.clubs) for (const p of c.u19) if (p.data?.key && !byKey.has(p.data.key)) { byKey.set(p.data.key, p); u19.add(p); }
  const rezerv = new Set<Player>();
  for (const c of g.clubs) for (const p of c.reserve) if (p.data?.key && !byKey.has(p.data.key)) { byKey.set(p.data.key, p); rezerv.add(p); }
  const nedenler = nedenHaritasi(g);
  const baslangic = baslangicHaritasi(g);
  let matched = 0;
  let count = 0;
  vBaglam = marketContext(g);
  withHeldMarket(g, () => {
    for (const n of nations) for (const l of n.leagues) for (const c of l.clubs) {
      const ids = new Map<number, number>();
      for (const o of c.players) {
        count += 1;
        o.baslangic = baslangic.get(o.key) ?? null;
        const gp = byKey.get(o.key);
        if (!gp) { o.gameNeden = nedenler.get(o.key) ?? { kod: 'bilinmiyor' }; continue; }
        o.game = oyunBilgisi(g, gp);
        if (u19.has(gp)) o.game.u19 = true;
        if (rezerv.has(gp)) o.game.reserve = true;
        matched += 1;
        if (gp.clubId !== null && gp.clubId !== undefined) ids.set(gp.clubId, (ids.get(gp.clubId) ?? 0) + 1);
      }
      const modal = [...ids.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]?.[0] ?? null;
      c.id = modal;
      c.gameId = modal;
    }
  });
  const out = {
    format: 'td-oyun-paketi-dok', surum: DOK_SURUM, startYear: START_YEAR, startDay: toYmd(g.today), attrKeys: [...ATTR_KEYS], gameMatched: matched, total: count, nations,
    esit: {
      posKeys: [...POS_KEYS], posWeights: POS_WEIGHTS.map((w) => [...w]), posWeightSums: [...POS_WEIGHT_SUMS], posNatural: POS_NATURAL,
      habitKeys: [...HABIT_KEYS], habitConflicts: HABIT_CONFLICTS.map(([a, b]) => [HABIT_KEYS[a], HABIT_KEYS[b]]), habitMax: HABIT_MAX, gridDelta: [GRID_MIN, GRID_MAX], valueParts: [...VALUE_PARTS], valueBreakdownKeys: [...BREAKDOWN_KEYS],
      not: 'CA = en iyi doğal mevkideki ağırlıklı özellik ortalaması (computeCa). gridV/gridW: oyuncunun CA değeri farkla değiştirilip motorun valueOf / estimateCurrentWage işlevleriyle hesaplanmış (tam sayı fark, ızgara dışı yok).',
    },
  };
  return { out, g, nations };
}

function ulkeler(keys: Map<PackSquadPlayer, string>) {
  return DEFAULT_PACK.nations.map((n) => {
    const tiers = n.leagues.map((l, i) => ({
      tier: i + 1, name: l.name,
      clubs: (l.teams ?? []).map((t: PackTeam) => ({
        key: `${n.code}|${i + 1}|${t.name}`, id: null as number | null, gameId: null as number | null, name: t.name, city: t.city, rep: t.rep ?? null,
        players: t.players.map((p) => oyuncu(p, keys.get(p) ?? '')),
      })),
    }));
    const light = n.light
      ? [{ tier: 0, name: n.light.name, clubs: n.light.teams.map((t) => ({ key: `${n.code}|0|${t.name}`, id: null as number | null, gameId: null as number | null, name: t.name, city: t.city, rep: t.rep, players: (t.players ?? []).map((p) => oyuncu(p, keys.get(p) ?? '')) })) }]
      : [];
    return { code: n.code, name: n.name, wealth: n.wealth, leagues: [...tiers, ...light] };
  });
}
