/**
 * Kaleci kararları (V4.1 / M2). Beş durum ayrı karar olarak işlenir; her biri kalecinin kendi becerilerine (bileşik
 * beceriler `SK`, bkz. match/prepare.ts), alışkanlıklarına (`sweeperKeeper`, `quickDistribution`, `punchesBall`,
 * `buildsFromBack`), rolüne (libero kaleci) ve takımın savunma hattı / oyun kurma talimatlarına bakar:
 *
 * a. Savunma arkasına atılan top (`rushChance`, `rushWin`, `rushOutside`, `rushFoul`): kaleci çıkar mı, topa önce
 *    ulaşır mı, ceza sahası dışında mı, kaybederse faul mü yapar yoksa açıkta mı kalır.
 * b. Ceza sahasına gelen yüksek top (`airCome`, `airPunch`, `airSuccess`): çıkıp tutma, yumruklama ya da çizgide kalma.
 * c. Karşı karşıya pozisyon (`oneClose`, `oneRound`): çizgide büyük kalma ya da açıyı kapatmak için çıkma.
 * d. Geri pas ve oyun kurma (`buildShort`): baskı altında kısa pasla kurma ya da uzun vuruş.
 * e. Kurtarış / top tutma sonrası dağıtım (`distQuick`, `distOk`): kontrayı başlatan hızlı atış ya da yavaş başlatma.
 *
 * Fonksiyonlar saftır: olasılık döndürür, zar atmaz. Zarlar motorda her karar için ayrı adlandırılmış akıştan
 * (`GK_STREAMS`) çekilir; kaleci kararına zar eklemek maçın ana akışını kaydırmaz. Katsayılar `balance.ts`
 * içinde (`match.gk`). Ortalama kalecide (beceriler 100, alışkanlık yok, olağan rol, orta hat) her karar V4 motorunun
 * ortalama davranışına yakın kalacak biçimde ayarlıdır.
 */

import { BALANCE as BALANCE_i } from '../balance';
import { sigmoid as sigmoid_i } from '../core/detMath';
import { A as A_i } from '../model/attrs';

const BALANCE = BALANCE_i;
const sigmoid = sigmoid_i;
const A = A_i;

const G = BALANCE.match.gk;

/** Kaleci kararlarının adlandırılmış RNG akışları (sırası `MatchState.gkRng` düzenidir: akış başına 4 sayı). */
export const GK_STREAMS = ['gk.rush', 'gk.air', 'gk.one', 'gk.build', 'gk.dist', 'gk.chip'] as const;
export const GKS = { rush: 0, air: 1, one: 2, build: 3, dist: 4, chip: 5 } as const;

/**
 * Takım başına kaleci ve yenen gol sayaçları (`MatchTeam.gk`; savunan / kalecinin takımı açısından). Sonucu
 * değiştirmez; zar atmaz. `errAt` / `quickAt` iç işaretlerdir (oyun içi adım ve saniye).
 */
export const GKC = {
  /** a: arkaya atılan topa çıkış, topa önce ulaşma, ceza sahası dışında süpürme, açıkta kalma, faul. */
  rush: 0, rushWon: 1, rushOutside: 2, rushBeaten: 3, rushFoul: 4,
  /** a: arkaya atılan topa rakip forvetin ulaşması (kaleci çıkmadı ya da kaybetti). */
  behindLost: 5,
  /** b: yüksek topa çıkış (tutma denemesi), başarılı tutma, yumruk, başarılı yumruk, çizgide kalma, ıska. */
  airClaim: 6, airClaimOk: 7, airPunch: 8, airPunchOk: 9, airStay: 10, airMiss: 11,
  /** c: karşı karşıya pozisyon, açıyı kapatma, çalımlanma, bu pozisyonlardan yenen gol. */
  oneFaced: 12, oneClose: 13, oneRounded: 14, oneGoal: 15,
  /** d: kalecinin aldığı geri pas, kısa kurma pası (deneme / isabet), uzun vuruş, kendi üçüncü bölgede kaybedilen top. */
  backRecv: 16, buildShort: 17, buildShortOk: 18, kickLong: 19, buildLost: 20,
  /** e: hızlı oyuna sokma (deneme / isabet), ardından ceza sahasına giriş ve şut, yavaş başlatma. */
  quick: 21, quickOk: 22, quickBox: 23, quickShot: 24, slow: 25,
  /** İç işaretler: kendi üçüncü bölgede top kaybının adımı (+1), hızlı başlatmanın saniyesi (+1). */
  errAt: 26, quickAt: 27,
  /** Yenen gol türü: yakın şut, uzak şut, kafa (orta ve duran top), karşı karşıya, serbest vuruş, penaltı. */
  goalClose: 28, goalLong: 29, goalHeader: 30, goalOne: 31, goalFree: 32, goalPen: 33,
  /** Yenen golün kaynağı: kendi üçüncü bölgede top kaybı (kurma hatası), kalecinin açıkta kalması. */
  goalBuildErr: 34, goalStranded: 35,
  /** Takımın kendi üçüncü bölgesinde (dilim 0–1) denediği ve isabet ettirdiği pas (kurma). */
  ownThirdPass: 36, ownThirdPassOk: 37,
  /** Kalecinin oynadığı bütün pas ve uzun top (oyun kurucu kaleci). */
  keeperPass: 38,
  /** c': karşı karşıyada forvetin aşırtma denemesi ve aşırtmadan yenen gol (M2b). */
  chip: 39, chipGoal: 40,
} as const;
export const GKC_COUNT = 41;

/**
 * Oyuncu başına eylem sayaçları (`MatchPlayer.x`; V4.1 / M2). Alışkanlık ve rol senaryolarının ölçtüğü futbol
 * hareketleri. Sonucu değiştirmez; zar atmaz. Eski kayıttaki süren maçta dizi yoksa sayılmaz.
 */
export const AX = {
  /** Top sahibi olarak eylem: hepsi, son iki dilimde, son üçte birde merkezde / kanatta, kendi yarısında. */
  touch: 0, final: 1, central: 2, wide: 3, deep: 4,
  /** Orta (deneme, ceza sahasına ulaşan), çizgiye inip (dilim 4, kanat) açılan orta. */
  cross: 5, crossOk: 6, byline: 7,
  /** Uzak şut, ceza sahası içi şut, karşı karşıya şut. */
  longShot: 8, boxShot: 9, oneShot: 10,
  /** Ofsayta düşme (ara pasının hedefi olarak). */
  offside: 11,
  /** Rakip yarı sahada baskı (pasın ya da driplingin karşısına çıkan savunmacı) ve orada kazanılan top. */
  press: 12, highWin: 13,
  /** Driplinge karşı müdahale denemesi (savunmacı olarak). */
  duel: 14,
  /** Ara pası, uzun top, riskli pas (son iki dilime ileri pas, ara pası, uzun top) denemesi; uzun topun hedefi olma. */
  thru: 15, long: 16, risky: 17, longRecv: 18,
  /** Top kaybında açıkta kalma payı toplamı (geri dönemeyen oyuncu). */
  caught: 19,
  /** Pas alma (kısa pasla). */
  recv: 20,
  /** Karşı karşıyada aşırtma denemesi ve aşırtmayla gol (M2b). */
  chip: 21, chipGoal: 22,
} as const;
export const AX_COUNT = 23;

/**
 * Maç raporunda saklanan kaleci satırı (M2b; takım başına 10 tam sayı, yalnızca kullanıcının son maçında): arkaya
 * atılan topa çıkış ve topa önce ulaşma; yüksek topta tutma, yumruk, ıska; karşı karşıya pozisyon ve durdurulan;
 * kısa ve uzun dağıtım; hızlı oyuna sokma.
 */
export const GK_LINE = {
  out: 0, outWon: 1, claim: 2, punch: 3, miss: 4, oneFaced: 5, oneSaved: 6, short: 7, long: 8, quick: 9,
} as const;
export const GK_LINE_COUNT = 10;

/** Takımın kaleci sayaçlarından rapor satırı (sayaç yoksa null). */
export function keeperLine(g: readonly number[] | undefined): number[] | null {
  if (!g || g.length < GKC_COUNT - 2) return null;
  const v = (k: number): number => g[k] ?? 0;
  return [
    v(GKC.rush), v(GKC.rushWon), v(GKC.airClaimOk), v(GKC.airPunch), v(GKC.airMiss), v(GKC.oneFaced),
    Math.max(0, v(GKC.oneFaced) - v(GKC.oneGoal)), v(GKC.buildShort), v(GKC.kickLong), v(GKC.quick),
  ];
}

const dev = (v: number): number => (v - 100) / 100;
const clamp = (x: number, lo: number, hi: number): number => (x < lo ? lo : x > hi ? hi : x);

/** Kalecinin karar girdileri: bileşik beceriler (ortalama 100), birkaç tekil özellik ve eğilimler. */
export interface KeeperIn {
  /** Kaleden çıkış (`SK.gkOut`), karşı karşıya (`SK.gkOne`), şut kurtarma (`SK.gkShot`), hava topu (`SK.gkAir`), kısa pas (`SK.pass`). */
  out: number;
  one: number;
  shot: number;
  air: number;
  pass: number;
  /** Özellik dizisi (ATTR sırası; iç ölçek 10..200). */
  attrs: readonly number[];
  /** Alışkanlıklar: süpürücü, hızlı oyuna sokan, yumruklayan, geriden kuran. Rol: libero kaleci. */
  sweeper: boolean;
  quick: boolean;
  puncher: boolean;
  builder: boolean;
  liberoRole: boolean;
}

/** Ortalama kaleci (testler ve varsayılanlar için). */
export function averageKeeper(attrs: readonly number[]): KeeperIn {
  return { out: 100, one: 100, shot: 100, air: 100, pass: 100, attrs, sweeper: false, quick: false, puncher: false, builder: false, liberoRole: false };
}

// ---------------------------------------------------------------------------------------------
// a. Savunma arkasına atılan top

/**
 * Kalecinin arkaya atılan topa çıkma olasılığı. Hat yükseldikçe arkadaki boşluk kalecinindir (taban hatla artar);
 * süpürücü alışkanlığı ve libero rolü erken çıkar; çıkış becerisi (kaleden çıkış, önsezi, karar) payı büyütür.
 * `line`: savunan takımın savunma hattı (1 derin, 2 orta, 3 yüksek).
 */
export function rushChance(k: KeeperIn, line: number): number {
  const R = G.rush;
  const base = R.base[clamp(line, 1, 3) - 1]!;
  const lean = (k.sweeper ? R.sweeper : 0) + (k.liberoRole ? R.role : 0);
  return clamp(base + lean + R.attr * dev(k.out), R.clamp[0]!, R.clamp[1]!);
}

/**
 * Çıkan kalecinin topa forvetten önce ulaşma olasılığı: kalecinin çıkış becerisi (hızlanma, önsezi, çıkış) ile
 * koşanın arkaya koşu becerisi (hız, hızlanma, topsuz oyun) yarışır. Yüksek hatta top daha uzağa düşer: kalecinin yolu
 * uzar (taban düşer). `runner`: koşanın `SK.run` becerisi.
 */
export function rushWin(k: KeeperIn, line: number, runner: number): number {
  const R = G.rush;
  return clamp(R.win[clamp(line, 1, 3) - 1]! + R.spread * (sigmoid((k.out - runner) / R.scale) - 0.5) * 2, 0.05, 0.97);
}

/** Kalecinin topa ceza sahası dışında müdahale etme payı (hat yükseldikçe top kaleden uzağa düşer). */
export function rushOutside(line: number): number {
  return G.rush.outside[clamp(line, 1, 3) - 1]!;
}

/**
 * Yarışı kaybeden kalecinin forveti düşürme olasılığı: kararlı ve soğukkanlı kaleci geri çekilir, saldırgan ve
 * cesur kaleci düşürür.
 */
export function rushFoul(k: KeeperIn): number {
  const R = G.rush;
  const a = k.attrs;
  return clamp(R.foul * (1 + R.foulAttr * (dev(a[A.aggression]!) + 0.5 * dev(a[A.bravery]!) - dev(a[A.decisions]!) - 0.5 * dev(a[A.composure]!))), 0.02, 0.6);
}

/**
 * Kaleci çıkmadan arkaya atılan topu alan forvetin fırsat kalitesi çarpanı: yüksek hatta forvet boş alanda kaleye kadar
 * koşar (temiz karşı karşıya), derin hatta top ceza sahasında, savunmacılar yakınken alınır.
 */
export function behindQuality(line: number): number {
  return G.rush.home[clamp(line, 1, 3) - 1]!;
}

// ---------------------------------------------------------------------------------------------
// b. Ceza sahasına gelen yüksek top

/**
 * Kalecinin yüksek topa çıkma olasılığı (tutma ya da yumruk). Alan hakimiyeti, hava topu ve karar belirler; korner
 * kalabalığı çıkışı azaltır; süpürücü ve yumruklayan kaleci daha sık çıkar. `delivery`: ortayı yapanın beceri
 * sapması (orta / korner becerisi, ortalama 100): iyi orta kaleciyi çizgide tutar. `defLine` (1 derin, 3 yüksek):
 * süpürücü kalecinin çizgiden uzaklığı hattın arkasındaki boşlukla büyür; yüksek hatta topa daha yakın durur, derin
 * hatta çizgi kalecisi gibi geride bekler (M2b). Kornerde herkes ceza sahasındadır: orta değer okunur.
 */
export function airCome(k: KeeperIn, corner: boolean, delivery: number, defLine = 2): number {
  const R = G.air;
  const a = k.attrs;
  const skill = 0.45 * dev(a[A.commandCrosses]!) + 0.3 * dev(k.air) + 0.25 * dev(a[A.decisions]!);
  const sweep = R.sweeper[corner ? 1 : Math.max(0, Math.min(2, defLine - 1))]!;
  const lean = (k.sweeper ? sweep : 1) * (k.puncher ? R.puncher : 1) * (corner ? R.corner : 1);
  return clamp(R.come * (1 + R.attr * skill - R.delivery * dev(delivery)) * lean, R.clamp[0]!, R.clamp[1]!);
}

/** Çıkan kalecinin yumruklamayı seçme payı (tutmak yerine): yumruklayan alışkanlığı, zayıf top tutma ve korner kalabalığı artırır. */
export function airPunch(k: KeeperIn, corner: boolean): number {
  const R = G.air;
  return clamp(R.punch[0]! + (k.puncher ? R.punch[1]! : 0) + (corner ? R.punch[2]! : 0) - R.punch[3]! * dev(k.attrs[A.handling]!), 0.03, 0.95);
}

/**
 * Çıkışın başarısı: tutma için top tutma, hava topu, sıçrama ve alan hakimiyeti; yumruk için hava topu, sıçrama ve
 * cesaret. Kornerdeki kalabalık iki işi de zorlaştırır. Başarısız çıkış (ıska) kaleyi boş bırakır.
 */
export function airSuccess(k: KeeperIn, punch: boolean, corner: boolean): number {
  const R = G.air;
  const a = k.attrs;
  const skill = punch
    ? 0.4 * dev(k.air) + 0.35 * dev(a[A.jumping]!) + 0.25 * dev(a[A.bravery]!)
    : 0.4 * dev(a[A.handling]!) + 0.3 * dev(k.air) + 0.15 * dev(a[A.jumping]!) + 0.15 * dev(a[A.commandCrosses]!);
  return clamp((punch ? R.punchOk : R.claimOk) + R.spread * skill - (corner ? R.crowd : 0), 0.3, 0.99);
}

// ---------------------------------------------------------------------------------------------
// c. Karşı karşıya pozisyon

/**
 * Kalecinin açıyı kapatmak için çıkma olasılığı (aksi halde çizgide büyük kalır). Süpürücü daha erken çıkar; çıkış
 * becerisi ve cesaret artırır; yüksek hatta kaleci zaten öndedir.
 */
export function oneClose(k: KeeperIn, line: number): number {
  const R = G.one;
  const a = k.attrs;
  const lean = (k.sweeper ? R.sweeper : 0) + (k.liberoRole ? R.role : 0) + R.line[clamp(line, 1, 3) - 1]!;
  return clamp(R.close + lean + R.attr * (0.6 * dev(k.out) + 0.4 * dev(a[A.bravery]!)), 0.05, 0.95);
}

/**
 * Açıyı kapatan kaleciyi forvetin çalımla geçme olasılığı: forvetin dripling becerisi ile kalecinin karşı karşıya
 * becerisi yarışır.
 */
export function oneRound(k: KeeperIn, dribble: number): number {
  const R = G.one;
  return clamp(R.round + R.roundSpread * (sigmoid((dribble - k.one) / R.scale) - 0.5) * 2, 0.02, 0.5);
}

/**
 * Pozisyonun kalecinin şut becerisine ve fırsat kalitesine etkisi: [kaleci becerisi, kalite çarpanı]. Açıyı kapatan
 * kaleci karşı karşıya becerisiyle ve dar açıyla oynar; çizgide kalan kaleci refleks ve yerleşimle (şut kurtarma)
 * karşılar, forvet daha rahat vurur.
 */
export function oneShot(k: KeeperIn, close: boolean): [number, number] {
  const R = G.one;
  return close ? [k.one, R.closeQ] : [R.stayMix * k.one + (1 - R.stayMix) * k.shot, R.stayQ];
}

// ---------------------------------------------------------------------------------------------
// d. Geri pas ve oyun kurma

/**
 * Topu ayağında tutan kalecinin kısa pasla kurma olasılığı (aksi halde uzun vurur). Takımın pas talimatı (1 kısa,
 * 3 uzun), geriden kurma alışkanlığı ve libero rolü kısa oyunu, kalecinin ayakla oyunu, top dağıtımı ve soğukkanlılığı
 * güveni artırır; rakibin presi ve topun çevresindeki baskı (`pressure`: bölgedeki savunma payı, 0..1) uzun vuruşa iter.
 * `oppPress`: rakibin pres ayarı (1..3).
 */
export function buildShort(k: KeeperIn, passing: number, oppPress: number, pressure: number): number {
  const R = G.build;
  const a = k.attrs;
  const skill = 0.4 * dev(a[A.footwork]!) + 0.3 * dev(a[A.distribution]!) + 0.3 * dev(a[A.composure]!);
  const lean = (k.builder ? R.builder : 0) + (k.liberoRole ? R.role : 0) - (k.quick ? R.quick : 0);
  return clamp(
    R.base[clamp(passing, 1, 3) - 1]! + lean + R.attr * skill - R.press * (oppPress - 2) - R.pressure * (pressure - 0.5),
    0.03, 0.97,
  );
}

// ---------------------------------------------------------------------------------------------
// e. Kurtarış / top tutma sonrası dağıtım

/**
 * Topu elinde tutan kalecinin hızlı oyuna sokma olasılığı (kontrayı başlatan atış): hızlı oyuna sokma alışkanlığı,
 * takımın kontra talimatı, top dağıtımı, karar ve oyun görüşü artırır; geriden kurma alışkanlığı yavaşlatır.
 */
export function distQuick(k: KeeperIn, counter: boolean): number {
  const R = G.dist;
  const a = k.attrs;
  const skill = 0.4 * dev(a[A.distribution]!) + 0.3 * dev(a[A.decisions]!) + 0.3 * dev(a[A.vision]!);
  const lean = (k.quick ? R.quickHabit : 0) + (counter ? R.counter : 0) - (k.builder ? R.builder : 0);
  return clamp(R.base + lean + R.attr * skill, 0.02, 0.95);
}

/** Hızlı atışın isabeti (top dağıtımı ve oyun görüşü). */
export function distOk(k: KeeperIn): number {
  const R = G.dist;
  const a = k.attrs;
  return clamp(R.ok + R.spread * (0.7 * dev(a[A.distribution]!) + 0.3 * dev(a[A.vision]!)), 0.4, 0.98);
}

// ---------------------------------------------------------------------------------------------
// c'. Karşı karşıyada aşırtma (forvetin kararı; M2b)

/**
 * Aşırtma alışkanlığı olan forvetin karşı karşıyada aşırtmayı deneme olasılığı: kaleci açıyı kapatmak için çıktıysa
 * (kaleyle arası açık) sık, çizgide kaldıysa seyrek dener.
 */
export function chipTry(close: boolean): number {
  return G.chip.try[close ? 1 : 0]!;
}

/**
 * Aşırtmanın gol olma olasılığı: vuruş tekniği, soğukkanlılık ve bitiricilik ile kalecinin yerleşimi (kaleci
 * yerleşimi ve karşı karşıya becerisi) yarışır. Çıkan kaleciye karşı taban yüksek, çizgideki kaleciye karşı düşüktür.
 */
export function chipGoal(shooter: readonly number[], k: KeeperIn, close: boolean): number {
  const R = G.chip;
  const skill = 0.4 * dev(shooter[A.technique]!) + 0.3 * dev(shooter[A.composure]!) + 0.3 * dev(shooter[A.finishing]!);
  const keeper = 0.6 * dev(k.attrs[A.gkPositioning]!) + 0.4 * dev(k.one);
  return clamp(R.goal[close ? 1 : 0]! + R.spread * (skill - keeper), 0.03, 0.85);
}
