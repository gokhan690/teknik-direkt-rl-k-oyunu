/**
 * V4.1 D1 — veri kaynak dökümü: yerleşik paketteki her alanın GERÇEK bir kaynağa mı yoksa tahmine mi dayandığı, alan
 * alan ve ayrı ayrı sayılır (yalnız ölçüm; motor davranışı ve paket değişmez). "Gerçek kaynak" tanımı kasıtlı sıkıdır:
 * alana bağlı, doğrulanmış türde (`kap`, `club`, `federation`, `provider`) bir kaynak kimliği vardır. Türetilmiş ya da
 * modellenmiş değer (özellik, ücret tahmini, piyasa değeri) gerçek sayılmaz; basın/ansiklopedi düzeyi ayrı sayılır.
 *
 *  - özellik: doğrudan sayı (`attrs`), istatistikten hesaplanan (`computed`), istatistikle zayıf çekilen (yalnız maç/gol),
 *    kaynakta yönü yazılı (`ct`), geri kalan tahmin; ailelere göre dökümü;
 *  - ücret, piyasa değeri, sözleşme (bitiş, geliş tarihi, bonservis, kiralık, serbest kalma bedeli) ayrı ayrı;
 *  - temel künye (doğum, uyruk, mevki, boy, ayak …);
 *  - oyun tarzı profili: kanıt düzeyleri, uydurma belirtileri (atıf tekilliği, şablonlaşma, çelişki), rastgele örnek;
 *  - oyun içi: yeni oyundan sonra etiketlerin görünüm modeline gerçekten yansıdığının tutarlılık denetimi.
 * Rapor: `KAYNAK_RAPOR=/yol/kaynak.json npx vitest run tests/veri/kaynakDokumu.test.ts` (`npm run audit:provenance`);
 * ham veriyle karşılaştırma için `KAYNAK_HAM=1` örneklemi (sabit tohumlu 30 profil) ve bütün atıfları da yazar.
 * Dosyada gerçek ad yoktur (paket zaten benzetilmiş adlar taşır); rapor yalnız sayı ve tarafsız kimlik içerir.
 */
import { writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DEFAULT_PACK } from '../../src/engine/datapack/defaultPack';
import { citedDirections, citedFamily, packCited } from '../../src/engine/datapack/citedTraits';
import { licenceDistributable, sourceLicence } from '../../src/engine/datapack/licence';
import { PACK_FACTS, PACK_IMPORT_FIELDS, isVerifiedSource, packKeys, packSource, type PackFactField, type PackSquadPlayer } from '../../src/engine/datapack/schema';
import { COUNT_METRICS } from '../../src/engine/datapack/statMethods';
import { packSeasons } from '../../src/engine/datapack/seasonStats';
import { entryPos, familyAttrs, refSeasonFor, statEvidence, STAT_FAMILIES } from '../../src/engine/datapack/statMethods';
import { ATTR_COUNT, ATTR_KEYS } from '../../src/engine/model/attrs';
import { HABIT_CONFLICTS, HABIT_KEYS, KEEPER_HABITS } from '../../src/engine/model/habits';
import { createGame, START_YEAR } from '../../src/engine/sim/newGame';
import { packWageBasis } from '../../src/engine/world/dealCost';
import { playerDataView, playerLabelsView } from '../../src/engine/views/data';

const OUT = process.env.KAYNAK_RAPOR;
/** Örneklem ve bütün atıf listesi (paket anahtarlarıyla) yalnız `KAYNAK_HAM=1` iken rapora girer: ham veriyle karşılaştırma içindir. */
const HAM = process.env.KAYNAK_HAM === '1';
const START_ISO = `${START_YEAR}-07-01`;
const GROUPS = ['TUR1', 'ENG1', 'GER1', 'ESP1', 'ITA1', 'FRA1', 'TOP6', 'TIER2', 'POOL', 'ALL'] as const;
const KEYS = packKeys(DEFAULT_PACK);
const FIELD_VALUE: Record<string, (p: PackSquadPlayer) => boolean> = {
  name: () => true, club: () => true, born: (p) => p.born !== undefined, nat: (p) => p.nat !== undefined, pos: (p) => p.p !== undefined,
  height: (p) => p.h !== undefined, weight: (p) => p.w !== undefined, foot: (p) => p.foot !== undefined,
};

interface Placed {
  p: PackSquadPlayer;
  league: string;
  key: string;
}

function placed(): Placed[] {
  const out: Placed[] = [];
  for (const nation of DEFAULT_PACK.nations) {
    nation.leagues.forEach((league, i) => {
      for (const team of league.teams ?? []) for (const p of team.players) out.push({ p, league: `${nation.code}${i + 1}`, key: KEYS.get(p)! });
    });
    for (const team of nation.light?.teams ?? []) for (const p of team.players ?? []) out.push({ p, league: 'POOL', key: KEYS.get(p)! });
  }
  return out;
}

const groupsOf = (league: string): string[] => {
  const out = ['ALL'];
  if (league === 'POOL') out.push('POOL');
  else if (league.endsWith('1')) out.push(league, 'TOP6');
  else out.push('TIER2');
  return out;
};

type Counter = Record<string, number>;
const bump = (c: Counter, k: string, n = 1): void => {
  c[k] = (c[k] ?? 0) + n;
};
/** Grup → sayaç tablosu; her oyuncu kendi gruplarının hepsine yazılır. */
function table(): Record<string, Counter> {
  return Object.fromEntries(GROUPS.map((g) => [g, {} as Counter]));
}
const add = (t: Record<string, Counter>, league: string, key: string, n = 1): void => {
  for (const g of groupsOf(league)) bump(t[g]!, key, n);
};

const distributable = (src: string): boolean => {
  const s = packSource(DEFAULT_PACK, src);
  return s !== null && licenceDistributable(sourceLicence(s));
};

/** Sabit tohumlu rastgele sayı üretici (örneklem için; motor RNG'si değil). */
function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const list = placed();
const gameRes: Record<string, number> = {};
/** Karşılaştırma tabanı: tohumdan üretilen (paket profili olmayan) oyuncuların alışkanlık kümeleri ve kaynaklı profillerin `ct` atıfları. */
const baseline = { sets: new Map<string, number>(), count: {} as Record<string, number>, players: 0 };
const ctStat = { cites: {} as Record<string, number>, total: 0, bothEqual: 0, bothDiffer: 0, bothOverlap: 0, onlyProf: 0 };

describe('veri kaynak dökümü (paketten, V4.1 D1)', () => {
  const n = table();
  const bio = table(); // alan × durum
  const wage = table();
  const contract = table();
  const attrs = table();
  const profile = table();
  const familyCells = table();
  let cellsTotal = 0;
  const cellKinds: Counter = {};
  const pmap = {
    cites: new Map<string, string[]>(),
    sets: new Map<string, string[]>(),
    habitCount: {} as Counter,
    citesPerProfile: {} as Counter,
    conflicts: 0,
    keeperRule: 0,
    lenMismatch: 0,
    noCite: 0,
    empty: 0,
    readers2: 0,
    withCt: 0,
    withSl: 0,
    srcOk: 0,
  };
  const keysSeen: Counter = {};
  const evidenceCellsByAttr: Counter = {};
  const sourceUse: Record<string, Counter> = {};

  for (const { p, league, key } of list) {
    add(n, league, 'players');
    for (const k of Object.keys(p)) bump(keysSeen, k);

    // --- (e) temel künye ---
    for (const f of [...PACK_FACTS, 'birthday'] as string[]) {
      let state: string;
      if (f === 'birthday') {
        const bornFact = p.facts?.born;
        state = p.bd === undefined ? 'yok(üretilir)' : bornFact !== undefined && isVerifiedSource(DEFAULT_PACK, bornFact.src) ? 'gerçek(resmî)' : p.press?.includes('born') ? 'basın/ansiklopedi' : 'kaynaksız';
      } else {
        const fact = p.facts?.[f as PackFactField];
        if (fact !== undefined && isVerifiedSource(DEFAULT_PACK, fact.src)) {
          state = 'gerçek(resmî)';
          add(bio, league, `${f}.resmî.${distributable(fact.src) ? 'dağıtılabilir' : 'dağıtılamaz'}`);
        } else if (p.press?.includes(f as PackFactField)) state = 'basın/ansiklopedi';
        else if (FIELD_VALUE[f]!(p)) state = 'kaynaksız';
        else state = 'yok(üretilir)';
      }
      add(bio, league, `${f}.${state}`);
    }

    // --- (b) ücret ---
    const d = p.deal;
    const hasWage = d !== undefined && (d.wage !== undefined || (d.wages?.length ?? 0) > 0);
    const dealVerified = d !== undefined && isVerifiedSource(DEFAULT_PACK, d.src);
    if (d !== undefined) bump(sourceUse['deal'] ??= {}, d.src.startsWith('kap-') ? 'kap-*' : d.src);
    add(wage, league, hasWage && dealVerified ? 'gerçek(açıklanmış tutar)' : hasWage ? 'doğrulanmamış tutar' : 'tahmin');
    if (hasWage && dealVerified && distributable(d!.src)) add(wage, league, 'gerçek ve dağıtılabilir');
    if (hasWage && dealVerified) {
      add(wage, league, d!.net === true ? 'net' : d!.net === false ? 'brüt' : 'net/brüt belirtilmemiş');
      if (d!.wages !== undefined && d.wages.length > 0) add(wage, league, 'sezon sezon');
      if (d!.date <= START_ISO) add(wage, league, 'başlangıçta yürürlükte');
      add(wage, league, `para:${d!.cur}`);
      // Dayanak sınıfları (V4.1 W2): kaynağın tutarı ile oyundaki karşılık arasındaki varsayımlar; kesin brüt dışı tahmindir.
      const basis = packWageBasis(DEFAULT_PACK, d!);
      add(wage, league, `dayanak:${basis.kind}`);
      if (basis.exactGross) add(wage, league, 'dayanak: kesin brüt (varsayımsız)');
      if (basis.converted) add(wage, league, 'dayanak: kurla çevrildi');
      if (basis.netAssumed) add(wage, league, 'dayanak: net → brüt varsayımı');
      if (basis.unspecified) add(wage, league, 'dayanak: net/brüt belirtilmemiş (brüt varsayıldı)');
      if (basis.noRate) add(wage, league, 'dayanak: kur yok (çevrilemedi)');
      if (basis.estimate) add(wage, league, 'dayanak: oyundaki karşılık tahmin');
    }
    if (d !== undefined && !hasWage) add(wage, league, 'sözleşme var, tutar yok');

    // --- (d) sözleşme alt alanları ---
    add(contract, league, 'deal.var', d !== undefined ? 1 : 0);
    if (d !== undefined) {
      add(contract, league, `bitiş.${dealVerified ? 'gerçek' : 'doğrulanmamış'}`, d.until !== undefined ? 1 : 0);
      if (dealVerified && d.until !== undefined && distributable(d.src)) add(contract, league, 'bitiş.gerçek ve dağıtılabilir');
      add(contract, league, 'belge/başlangıç tarihi(deal.date).gerçek', dealVerified ? 1 : 0);
      if (d.fee !== undefined) add(contract, league, `bonservis.${dealVerified ? 'gerçek' : 'doğrulanmamış'}`);
      if (d.option !== undefined) add(contract, league, 'opsiyon.gerçek');
      if (d.signing !== undefined) add(contract, league, 'imza parası.gerçek');
      if (d.bonus !== undefined || d.appFee !== undefined || d.goalBonus !== undefined) add(contract, league, 'prim.gerçek');
      if (d.agentPct !== undefined) add(contract, league, 'menajer payı.gerçek');
    }
    if (p.move !== undefined) add(contract, league, `geliş tarihi(move).${isVerifiedSource(DEFAULT_PACK, p.move.src) ? 'gerçek' : 'basın/ansiklopedi'}`);
    if (p.since !== undefined) add(contract, league, 'kulübe katılış(since).basın/ansiklopedi', p.bio !== undefined || p.wiki !== undefined ? 1 : 0);
    if (p.loan !== undefined) {
      add(contract, league, `kiralık.${isVerifiedSource(DEFAULT_PACK, p.loan.src) ? 'gerçek' : 'basın/ansiklopedi'}`);
      if (p.loan.fee !== undefined) add(contract, league, 'kiralık bedeli');
    }

    // --- (a) özellikler ---
    const seasons = packSeasons(p);
    if (seasons.length > 0) add(attrs, league, 'sezon kaydı olan oyuncu');
    if (seasons.some((r) => r.min !== undefined || Object.keys(r.m).some((m) => !(COUNT_METRICS as readonly string[]).includes(m)))) add(attrs, league, 'olay verili sezon kaydı olan oyuncu');
    if (p.stats !== undefined) add(attrs, league, 'tek bloklu maç istatistiği olan oyuncu');
    if (p.attrs !== undefined && Object.keys(p.attrs).length > 0) add(attrs, league, 'doğrudan özellik sayısı olan oyuncu');
    if (p.imp !== undefined && Object.keys(p.imp).length > 0) add(attrs, league, 'içe aktarma künyeli oyuncu');
    const pos = entryPos(p.p, p.pos);
    const ev = seasons.length > 0 ? statEvidence(seasons, pos, refSeasonFor(START_YEAR)) : [];
    const evByAttr = new Map(ev.map((e) => [e.attr, e]));
    const ct = packCited(p);
    const dirs = citedDirections(ct, p.pos === 'G', ATTR_COUNT);
    let computedCells = 0;
    let weakCells = 0;
    let citedCells = 0;
    for (let a = 0; a < ATTR_COUNT; a++) {
      const direct = p.attrs?.[ATTR_KEYS[a]!] !== undefined;
      const e = evByAttr.get(a);
      const computed = e?.computed === true;
      const weak = e !== undefined && !computed && e.cap > 0 && e.conf > 0;
      const cited = dirs[a] !== 0;
      const kind = direct ? 'doğrudan' : computed ? 'hesaplanan' : weak ? (cited ? 'zayıf+yön' : 'zayıf') : cited ? 'yön' : 'tahmin';
      add(attrs, league, `hücre.${kind}`);
      if (e !== undefined) bump(evidenceCellsByAttr, ATTR_KEYS[a]!);
      if (computed) computedCells++;
      if (weak) weakCells++;
      if (cited) citedCells++;
      cellsTotal++;
      bump(cellKinds, kind);
    }
    add(attrs, league, 'hücre.toplam', ATTR_COUNT);
    if (computedCells > 0) add(attrs, league, 'en az bir özelliği hesaplanan oyuncu');
    if (weakCells > 0) add(attrs, league, 'en az bir özelliği zayıf çekilen oyuncu');
    if (citedCells > 0) add(attrs, league, 'en az bir özelliğin yönü kaynakta yazılı oyuncu');
    if (computedCells + weakCells + citedCells === 0 && p.attrs === undefined) add(attrs, league, 'özellikleri tümüyle tahmin oyuncu');
    if (ct !== null) {
      add(attrs, league, 'ct.oyuncu');
      add(attrs, league, `ct.okur${ct.readers}`);
      add(attrs, league, 'ct.sözcük', ct.plus.length + ct.minus.length);
    }
    // Aileler (V3 `aileKapsam` ile aynı tanım): öncelik doğrudan > hesaplanan > zayıf > yön (sözcük ailesine göre) > tahmin.
    const citedFams = new Set<string>();
    for (const w of [...(ct?.plus ?? []), ...(ct?.minus ?? [])]) {
      const f = citedFamily(w, p.pos === 'G');
      if (f !== null) citedFams.add(f);
    }
    STAT_FAMILIES.forEach((family) => {
      const list2 = familyAttrs(family);
      const fe = list2.map((a) => evByAttr.get(a));
      const direct = list2.some((a) => p.attrs?.[ATTR_KEYS[a]!] !== undefined);
      const computed = fe.some((x) => x?.computed === true);
      const weak = fe.some((x) => x !== undefined && !x.computed && x.cap > 0 && x.conf > 0);
      const cited = citedFams.has(family);
      add(familyCells, league, `${family}.${direct ? 'doğrudan' : computed ? 'hesaplanan' : weak ? 'zayıf' : cited ? 'yön' : 'tahmin'}`);
      if (cited) add(familyCells, league, `${family}.yön(her durumda)`);
    });

    // --- profil ---
    const prof = p.prof;
    add(profile, league, prof === undefined ? (p.noStyle === true ? 'profil yok: okundu, kanıt yok' : 'profil yok: tohumdan') : `profil: ${prof.basis}`);
    if (p.noStyle === true) add(profile, league, 'noStyle');
    if (prof?.basis === 'cited') {
      const hasHabits = (prof.habits?.length ?? 0) > 0;
      add(profile, league, hasHabits ? 'kaynaklı: alışkanlıklı' : 'kaynaklı: boş liste (çizgi kalecisi)');
      add(profile, league, prof.conf === 3 ? 'kaynaklı: yüksek' : 'kaynaklı: orta');
      if ((prof.hr ?? []).includes(2)) add(profile, league, 'kaynaklı: en az bir alışkanlık iki okurlu');
      if (hasHabits && (prof.hr?.length ?? 0) === (prof.habits?.length ?? -1) && (prof.hr ?? []).every((r) => r === 2)) add(profile, league, 'kaynaklı: bütün alışkanlıklar iki okurlu');
      if (hasHabits && (prof.hc ?? []).every((c) => c === 3)) add(profile, league, 'kaynaklı: bütün alışkanlıklar yüksek güvenli');
      if (hasHabits && (prof.hc ?? []).every((c) => c === 3) && (prof.hr?.length ?? 0) === (prof.habits?.length ?? -1) && (prof.hr ?? []).every((r) => r === 2)) add(profile, league, 'kaynaklı: hepsi yüksek güvenli ve iki okurlu');
      if (ct !== null) add(profile, league, 'kaynaklı + ct');
      if (p.sl !== undefined) add(profile, league, 'kaynaklı + sezon satırı');
      if (prof.src !== undefined && packSource(DEFAULT_PACK, prof.src) !== null) pmap.srcOk++;
      const cites = prof.cite ?? [];
      if (cites.length === 0) pmap.noCite++;
      bump(pmap.citesPerProfile, String(cites.length));
      for (const [lang, rev] of cites) {
        const id = `${lang}:${rev}`;
        pmap.cites.set(id, [...(pmap.cites.get(id) ?? []), key]);
      }
      const hs = prof.habits ?? [];
      bump(pmap.habitCount, String(hs.length));
      const idx = hs.map((h) => (HABIT_KEYS as readonly string[]).indexOf(h));
      for (const [x, y] of HABIT_CONFLICTS) if (idx.includes(x) && idx.includes(y)) pmap.conflicts++;
      // Oyunun kendi kuralı (`player/habits.ts`): kaleci yalnız kaleci alışkanlığı alır; kaleci olmayan, yalnız kalecilere özgü
      // olanları (süpürücü, hızlı dağıtım, yumruklama) alamaz; geriden çıkma ve hakemle tartışma ikisinde de olabilir.
      for (const i of idx) {
        const keeperOnly = KEEPER_HABITS.includes(i) && HABIT_KEYS[i] !== 'buildsFromBack' && HABIT_KEYS[i] !== 'arguesWithReferee';
        if (p.pos === 'G' ? !KEEPER_HABITS.includes(i) : keeperOnly) pmap.keeperRule++;
      }
      if ((prof.hc?.length ?? 0) !== hs.length || (prof.hr !== undefined && prof.hr.length !== hs.length)) pmap.lenMismatch++;
      const set = [prof.arch ?? '-', ...[...hs].sort()].join('|');
      pmap.sets.set(set, [...(pmap.sets.get(set) ?? []), key]);
      if (hs.length === 0) pmap.empty++;
      if ((prof.hr ?? []).includes(2)) pmap.readers2++;
      if (ct !== null) pmap.withCt++;
      if (p.sl !== undefined) pmap.withSl++;
      if (ct === null) ctStat.onlyProf++;
      else {
        const a = new Set(cites.map(([l, r]) => `${l}:${r}`));
        const b = new Set(ct.cite.map(([l, r]) => `${l}:${r}`));
        const common = [...a].filter((x) => b.has(x)).length;
        if (common === a.size && common === b.size) ctStat.bothEqual++;
        else if (common > 0) ctStat.bothOverlap++;
        else ctStat.bothDiffer++;
      }
    }
    if (ct !== null) {
      for (const [l, r] of ct.cite) {
        ctStat.total++;
        bump(ctStat.cites, `${l}:${r}`);
      }
    }
  }

  it('her oyuncu tek kez sayılır; pakette doğrudan özellik, olay verili istatistik ve içe aktarma yok', () => {
    expect(n['ALL']!['players']).toBe(list.length);
    expect(new Set(list.map((x) => x.key)).size).toBe(list.length);
    // Bu üç anahtar pakette hiçbir oyuncuda bulunmaz: özellik sayısı ya da olay verisi gerçek kaynaklı hiçbir oyuncuya girmedi.
    for (const k of ['attrs', 'stats', 'seasons', 'imp']) expect(keysSeen[k] ?? 0, k).toBe(0);
    expect(attrs['ALL']!['hücre.doğrudan'] ?? 0).toBe(0);
    expect(attrs['ALL']!['hücre.hesaplanan'] ?? 0).toBe(0);
  });

  it('piyasa değerinin kaynağı yoktur: şemada değer alanı ve içe aktarma yolu bulunmaz', () => {
    for (const k of Object.keys(keysSeen)) expect(k, k).not.toMatch(/value|worth|mv$/i);
    expect(PACK_IMPORT_FIELDS.filter((f) => /value|worth/i.test(f))).toEqual([]);
  });

  it('hız ailesinde hiçbir oyuncunun özelliği hesaplanmaz; yalnız bitiricilik zayıf çekme alır', () => {
    for (const f of STAT_FAMILIES) {
      const c = familyCells['ALL']!;
      expect(c[`${f}.hesaplanan`] ?? 0, f).toBe(0);
      if (f !== 'finishing') expect(c[`${f}.zayıf`] ?? 0, f).toBe(0);
    }
  });

  it('kaynaklı profiller: atıf, uzunluk ve kural tutarlılığı', () => {
    expect(pmap.noCite).toBe(0);
    expect(pmap.lenMismatch).toBe(0);
    expect(pmap.conflicts).toBe(0);
    expect(pmap.keeperRule).toBe(0);
    expect(pmap.srcOk).toBe(profile['ALL']!['profil: cited']);
  });

  it('oyun içi: etiketler görünüm modeline yansır (tahmin → tahmin, gerçek → kaynaklı)', () => {
    const g = createGame({ seed: 'istanbul', managerName: 'Denetim', clubId: 0, nations: [0, 1, 2, 3, 4, 5] });
    const res = gameRes;
    for (const p of g.players) {
      if (!p.data) {
        // Üretilen oyuncunun her alanı modeldir.
        const l = playerLabelsView(p, g);
        bump(res, 'üretilen oyuncu');
        if (l.pack || l.fields.some((f) => f.label !== 'model') || l.attrs.some((a) => a !== 'model')) bump(res, 'üretilen: model dışı etiket (HATA)');
        continue;
      }
      bump(res, 'paket oyuncusu');
      if (p.data.prof === undefined) {
        // Tohumdan üretilen alışkanlıklar: şablonlaşma karşılaştırma tabanı (kaynaklı profillerin kümeleriyle kıyaslanır).
        baseline.players++;
        bump(baseline.count, String(p.habits.length));
        if (p.habits.length >= 3) {
          const k = [...p.habits].sort((x, y) => x - y).join(',');
          baseline.sets.set(k, (baseline.sets.get(k) ?? 0) + 1);
        }
      }
      const v = playerDataView(p, g)!;
      const l = playerLabelsView(p, g);
      const f = (name: string): string => l.fields.find((x) => x.field === name)!.label;
      for (const name of ['contractEnd', 'wage', 'clause', 'potential']) bump(res, `${name}.${f(name)}`);
      // Ücret: "açıklanmış" etiketi ancak doğrulanmış sözleşme + kaynak adı + tutar eşleşmesiyle; yoksa terms 'estimate'/'career'.
      if (f('wage') === 'disclosed') {
        if (!(v.terms?.wage === 'verified' && v.deal?.verified === true && v.deal.source.length > 0 && v.deal.wage !== null)) bump(res, 'ücret: açıklanmış ama kaynaksız (HATA)');
        if (v.deal?.url === undefined) bump(res, 'ücret: açıklanmış, bağlantı yok');
        // "Açıklanmış" etiketi yalnız kesin brüt avro tutarda olmalı; çevrilmiş/varsayımlı tutar 'derived' etiketi alır (V4.1 W2).
        if (v.deal !== null && v.dealWage !== null && v.dealWage.basis.estimate) bump(res, 'ücret: açıklanmış etiketli ama çevrilmiş/varsayımlı (HATA)');
        // Etiket "açıklanmış" ama oyundaki haftalık tutar açıklanan tutarın aynen çevrimi mi, yoksa net→brüt tahmini mi?
        bump(res, v.dealWage?.applied === true ? 'ücret açıklanmış: brüt tutar aynen uygulandı' : v.dealWage?.applied === false ? 'ücret açıklanmış: tutar net/kursuz, oyundaki haftalık değer bütçe maliyeti tahmini' : 'ücret açıklanmış: uygulama bilinmiyor');
      } else if (f('wage') === 'derived') {
        if (!(v.terms?.wage === 'verified' && v.dealWage !== null && v.dealWage.basis.estimate)) bump(res, 'ücret: dönüştürülmüş etiketi ama dayanak tahmin değil (HATA)');
        bump(res, `ücret dönüştürülmüş: ${v.dealWage?.basis.kind ?? 'bilinmiyor'}`);
      } else if (v.terms !== null && v.terms.wage === 'verified') bump(res, 'ücret: gerçek ama etiket açıklanmış değil (HATA)');
      if (f('contractEnd') === 'disclosed') {
        if (!(v.terms?.end === 'verified' && v.deal?.verified === true && v.deal.until !== null && v.deal.source.length > 0)) bump(res, 'bitiş: açıklanmış ama kaynaksız (HATA)');
      } else if (v.terms !== null && v.terms.end === 'verified') bump(res, 'bitiş: gerçek ama etiket açıklanmış değil (HATA)');
      if (f('wage') !== 'disclosed' && f('wage') !== 'derived' && f('wage') !== 'editor' && v.terms?.wage === 'estimate') bump(res, 'ücret: tahmin gösterilir');
      if (f('wage') === 'model' || f('wage') === 'unknown') {
        if (v.dealWage?.disclosed != null && v.dealWage.inForce) bump(res, 'ücret: tahmin etiketli ama açıklanmış tutar yürürlükte (HATA)');
      }
      // Özellik etiketleri: "hesaplandı" ⇒ ölçülen listede; "yönü kaynakta" ⇒ görünümün kaynaklı yön listesinde; doğrudan ⇒ ölçülen.
      const citedSet = new Set(v.cited.map((c) => c.attr));
      l.attrs.forEach((label, i) => {
        bump(res, `özellik.${label}`);
        if (label === 'computed' && !v.measured.includes(i)) bump(res, 'özellik: hesaplandı ama ölçülen değil (HATA)');
        if (label === 'cited' && !citedSet.has(i)) bump(res, 'özellik: yönü kaynakta ama listede yok (HATA)');
        if (label === 'model' && (v.measured.includes(i) || citedSet.has(i))) bump(res, 'özellik: model etiketli ama kaynağı var (HATA)');
      });
      // Doğrulanmış künye alanları: etiket "açıklanmış" ise künyede kaynak adı + tarih olmalı.
      for (const name of ['born', 'nat', 'pos', 'height', 'weight', 'foot', 'club']) {
        if (f(name) === 'disclosed' && !v.verified.some((x) => x.field === name && x.source.length > 0 && x.date.length > 0)) bump(res, `künye ${name}: açıklanmış ama kaynaksız (HATA)`);
      }
    }
    // Hiçbir kapıda HATA satırı çıkmamalı.
    expect(Object.keys(res).filter((k) => k.includes('HATA')), JSON.stringify(res)).toEqual([]);
    expect(res['özellik.disclosed'] ?? 0).toBe(0);
    expect(res['özellik.computed'] ?? 0).toBe(0);
    expect(res['clause.model'] ?? 0).toBeGreaterThan(0);
  }, 60_000);

  it('rapor', () => {
    if (!OUT) return;
    const bySet = [...pmap.sets.entries()].sort((a, b) => b[1].length - a[1].length);
    const dupRev = [...pmap.cites.entries()].filter(([, v]) => v.length > 1);
    const setSizes: Counter = {};
    for (const [, v] of bySet) bump(setSizes, String(v.length));
    const cited = list.filter((x) => x.p.prof?.basis === 'cited');
    const rnd = mulberry(4101);
    const pool = [...cited].sort((a, b) => (a.key < b.key ? -1 : 1));
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [pool[i], pool[j]] = [pool[j]!, pool[i]!];
    }
    const sample = pool.slice(0, 30).map((x, i) => ({
      id: `P${String(i + 1).padStart(2, '0')}`, key: x.key, league: x.league, pos: x.p.pos, arch: x.p.prof!.arch ?? null, habits: x.p.prof!.habits ?? [], hc: x.p.prof!.hc ?? [],
      hr: x.p.prof!.hr ?? null, cite: x.p.prof!.cite ?? [], ct: x.p.ct ?? null, src: x.p.prof!.src,
    }));
    const src = (id: string) => {
      const s = packSource(DEFAULT_PACK, id);
      return s === null ? null : { id: s.id, kind: s.kind, lic: sourceLicence(s), verified: isVerifiedSource(DEFAULT_PACK, id), hasUrl: s.url !== undefined };
    };
    writeFileSync(OUT, `${JSON.stringify({
      pack: { id: DEFAULT_PACK.id, version: DEFAULT_PACK.dataVersion, date: DEFAULT_PACK.dataDate }, groups: GROUPS, players: n, bio, wage, contract, attrs, familyCells, profile,
      cells: { total: cellsTotal, kinds: cellKinds, evidenceByAttr: evidenceCellsByAttr, attrCount: ATTR_COUNT }, keysSeen, sourceUse,
      profiles: {
        citedCount: cited.length, habitCount: pmap.habitCount, citesPerProfile: pmap.citesPerProfile, distinctCites: pmap.cites.size, sharedRevisions: dupRev.length,
        sharedRevisionProfiles: dupRev.reduce((s, [, v]) => s + v.length, 0), distinctSets: bySet.length, setSizes, top5Sets: bySet.slice(0, 5).map(([k, v]) => ({ set: k, n: v.length })),
        profilesInSetsOf5Plus: bySet.filter(([, v]) => v.length >= 5).reduce((s, [, v]) => s + v.length, 0), conflicts: pmap.conflicts, keeperRule: pmap.keeperRule,
        emptyLists: pmap.empty, readers2: pmap.readers2, withCt: pmap.withCt, withSl: pmap.withSl, sources: { 'vikipedi-tarz': src('vikipedi-tarz') },
        setsOf3Plus: bySet.filter(([k]) => k.split('|').length - 1 >= 3).reduce((s, [, v]) => s + v.length, 0),
        dupSetsOf3Plus: bySet.filter(([k, v]) => k.split('|').length - 1 >= 3 && v.length > 1).length,
        biggestSetOf3Plus: Math.max(0, ...bySet.filter(([k]) => k.split('|').length - 1 >= 3).map(([, v]) => v.length)),
      },
      ctStat: { distinctCites: Object.keys(ctStat.cites).length, totalCites: ctStat.total, sharedAcrossPlayers: Object.values(ctStat.cites).filter((v) => v > 1).length, profVsCt: { equal: ctStat.bothEqual, overlap: ctStat.bothOverlap, disjoint: ctStat.bothDiffer, noCt: ctStat.onlyProf } },
      generatedHabits: {
        players: baseline.players, habitCount: baseline.count, setsOf3Plus: [...baseline.sets.values()].reduce((a, b) => a + b, 0), distinctSetsOf3Plus: baseline.sets.size,
        dupSetsOf3Plus: [...baseline.sets.values()].filter((v) => v > 1).length, biggestSetOf3Plus: Math.max(0, ...baseline.sets.values()),
      },
      ...(HAM ? { sample, allCites: list.filter((x) => x.p.prof?.basis === 'cited' || x.p.ct !== undefined).map((x) => ({ key: x.key, prof: x.p.prof?.cite ?? null, ct: packCited(x.p)?.cite ?? null })) } : {}),
      sources: (DEFAULT_PACK.sources ?? []).map((s) => ({ id: s.id, kind: s.kind, lic: sourceLicence(s), verified: isVerifiedSource(DEFAULT_PACK, s.id) })),
      game: gameRes,
    }, null, 1)}\n`);
  });
});
