/**
 * Oyunla gelen gerçek veri yeni kariyerde (varsayılan dünya: bütün ligler): değeri, sözleşmesinin bitişi ve ayağı bilinen HER oyuncu tam o bilgiyle
 * başlar, hiçbir açıklanmış ücret değişmez, kiralık oyuncu kiralıktır ve sezon sonunda döner, düzey adımı gücü yalnız sınırları içinde değiştirir,
 * potansiyel yaşın ve değerin olağan aralığındadır, bu sezon düzenli oynayan oyuncu oynamayan yedeğin ardında kalmaz, bütün kulüplerin teknik
 * direktörü gerçek adıyla görünür, Fenerbahça ile Galatasaroy'ın ilk 11'i eşit güçtedir (kullanıcı kararları). Oyuncu adı yazdırılmaz.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createGame, OUTER_ALL, OUTER_NATIONS, parseLocalLayer, previewClubs, START_YEAR, validateNamePack, withOuter, type GameState } from '../../src/engine';
import { BALANCE } from '../../src/engine/balance';
import { ageOn, fromYmd } from '../../src/engine/core/gameDate';
import { DEFAULT_PACK } from '../../src/engine/datapack/defaultPack';
import { clubKey, playerKey } from '../../src/engine/datapack/localCalibration';
import { isVerifiedSource, packKeys, type PackSquadPlayer } from '../../src/engine/datapack/schema';
import { stateProblems } from '../../src/engine/model/integrity';
import { EXTERNAL_OWNER, type Club, type Player } from '../../src/engine/model/state';
import { NameBook } from '../../src/engine/names/book';
import { leagueShiftCa, levelTarget, startPotential } from '../../src/engine/player/levelStep';
import { caToOvr } from '../../src/engine/player/scale';
import { ratingAt } from '../../src/engine/player/rating';
import { roundMoney } from '../../src/engine/player/value';
import { FORMATIONS } from '../../src/engine/tactics/formations';
import { dealCost } from '../../src/engine/world/dealCost';
import { clubRoleEstimate } from '../../src/engine/world/packPlayer';
import { isRegular, seasonApps } from '../../src/engine/world/regulars';
import { createTactic } from '../../src/engine/tactics/tactic';
import { pickLineup } from '../../src/engine/tactics/select';
import { returnLoans } from '../../src/engine/transfer/market';
import { playerDataView } from '../../src/engine/views/data';

const katman = JSON.parse(readFileSync(join(__dirname, '../../src/worker/veri/guncel-kadro.json'), 'utf8')) as Record<string, unknown>;
const cal = parseLocalLayer(katman, START_YEAR);
const seed = 'gercek-deger';
const nations = [...new Set(previewClubs(seed).filter((c) => !c.outside).map((c) => c.nation))].sort((a, b) => a - b);
const kur = (calibration: unknown): GameState => createGame({ seed, managerName: 'Denetim', clubId: 1, nations, active: [0], light: true, calibration });
const game = kur(katman);
/** Avrupa dışı liglerin ve onların kıta kupasına gelen havuz kulüplerinin oyuncuları: ligi açılmayan dünyada yokturlar; açık dünyada ayrıca denetlenir (dosyanın sonu). */
const DIS_PAKET = withOuter(OUTER_ALL);
const disTakimlar = (n: number) => DIS_PAKET.nations[n]!.leagues[0]?.teams ?? DIS_PAKET.nations[n]!.light!.teams;
const anaAnahtar = new Set([...packKeys(DEFAULT_PACK).values()].map(playerKey));
const disAnahtar = new Set([...packKeys(DIS_PAKET).values()].map(playerKey).filter((key) => !anaAnahtar.has(key)));
const disKulup = new Set(OUTER_ALL.flatMap((n) => disTakimlar(n).map((t) => clubKey(DIS_PAKET.nations[n]!.code, t.name))));
/** Aynı dünya, düzey adımı (`guc`) ve kulüp güç ayarı olmadan: yalnız değer kuralı işler. */
const orta = kur({ ...katman, guc: undefined, kulupAyari: undefined });
/** Aynı dünya, piyasa değerleri, düzey adımı ve kulüp güç ayarı olmadan. */
const once = kur({ ...katman, deger: undefined, eski: undefined, guc: undefined, kulupAyari: undefined });
/** Paket kaydı ve gücünün dayanağı: elle yazılmış, yalnız kulüp + rol tahmini ya da oyuncunun kendi kaydı. */
const kayit = new Map<string, PackSquadPlayer>([...packKeys(DEFAULT_PACK)].map(([entry, key]) => [playerKey(key), entry]));
const kendiKaydi = (key: string): boolean => kayit.get(key)!.est !== undefined && !clubRoleEstimate(kayit.get(key)!);

const adli = (g: GameState): Map<string, Player> => {
  const out = new Map<string, Player>();
  for (const list of [g.players, ...g.clubs.flatMap((c) => [c.u19, c.reserve])]) for (const p of list) if (p.data?.key) out.set(playerKey(p.data.key), p);
  return out;
};
const simdi = adli(game);
const ortadaki = adli(orta);
const onceki = adli(once);

/** Oyuncunun ligi: ülke kodu + kademe ("TUR2"), ligi oynanmayan ülkede kod + "h", kulübü yoksa boş (motorun `startMarket` kuralı). */
const lig = (g: GameState, p: Player): string => {
  const club = p.clubId === null ? undefined : g.clubs[p.clubId];
  if (!club) return '';
  const nation = DEFAULT_PACK.nations[club.nation]!;
  if (nation.light !== undefined) return `${nation.code}h`;
  return `${nation.code}${Math.max(1, nation.leagues.findIndex((l) => (l.teams ?? []).some((t) => t.name === club.name)) + 1)}`;
};

/**
 * Kulübün gücü üç ölçüyle: en güçlü 11 oyuncusunun ortalama genel gücü (`ust`); bütün dizilişler içinde en iyi ilk 11'inin mevkisindeki puanı
 * (`yer`, maç motorunun kullandığı) ve o 11'in ortalama genel gücü (`genel`, kadro ekranındaki sayı).
 */
function guc(club: Club): { ust: number; yer: number; genel: number } {
  const byId = new Map(game.players.map((p) => [p.id, p]));
  const kadro = club.squad.map((id) => byId.get(id)!);
  let best = { at: 0, ca: 0 };
  for (let f = 0; f < FORMATIONS.length; f++) {
    const t = createTactic(f);
    pickLineup(t, kadro, () => true, 0);
    const xi = t.slots.map((s) => ({ p: byId.get(s.player!)!, pos: s.pos }));
    const at = xi.reduce((a, x) => a + ratingAt(x.p.attrs, x.p.pos, x.pos), 0) / 11;
    if (at > best.at) best = { at, ca: xi.reduce((a, x) => a + x.p.ca, 0) / 11 };
  }
  const ust = [...kadro].sort((x, y) => y.ca - x.ca).slice(0, 11).reduce((a, p) => a + p.ca, 0) / 11;
  return { ust: caToOvr(ust), yer: caToOvr(best.at), genel: caToOvr(best.ca) };
}

describe('güncel piyasa değerleri (yeni kariyer)', () => {
  it('değeri bilinen her oyuncu oyundadır ve tam o değerle başlar', () => {
    let eksik = 0;
    const sapan: string[] = [];
    for (const [key, w] of cal.worth!) {
      if (disAnahtar.has(key)) continue;
      const p = simdi.get(key);
      if (!p) eksik++;
      // Oyunun para yuvarlaması (iki anlamlı basamak) dışında sapma yoktur.
      else if (Math.abs(p.value - roundMoney(w.value)) > roundMoney(w.value) * 0.03) sapan.push(`${key}: ${p.value} / ${w.value}`);
    }
    expect(cal.worth!.size).toBeGreaterThan(7900);
    expect(eksik).toBe(0);
    expect(sapan).toEqual([]);
  });

  it('değer kuralı: potansiyel yalnız gerçek değeri gücünün çok üstünde olan ve gücü kendi kaydından gelmeyen oyuncuda, güç artışı kadar yükselir', () => {
    let kural = 0;
    for (const [key, p] of ortadaki) {
      const o = onceki.get(key);
      expect(o, key).toBeDefined();
      if (p.pa === o!.pa) continue;
      kural++;
      expect(p.pa, key).toBeGreaterThan(o!.pa);
      expect(p.pa - o!.pa, key).toBeLessThanOrEqual(p.ca - o!.ca);
      expect(p.pa, key).toBe(p.ca); // tavan yalnız gücün yettiği yere kadar açılır
      expect(cal.worth!.has(key) && !kendiKaydi(key), key).toBe(true);
      expect(p.pa - o!.pa, key).toBeLessThanOrEqual(BALANCE.valuePower.lift.maxRise); // en çok 6 puan
    }
    expect(kural).toBeGreaterThan(50);
    expect(kural).toBeLessThanOrEqual(180);
  });

  it('düzey adımı: potansiyel ligin payı kadar kayar, sonra yaşının ve değerinin olağan aralığına gelir; değeri bilinmeyende ve 24 yaşından sonra yalnız iner', () => {
    const Q = BALANCE.levelStep.potential;
    let kayan = 0;
    const genc = { cikan: 0, inen: 0 };
    const yasli = { inen: 0 };
    for (const [key, p] of simdi) {
      const o = ortadaki.get(key);
      expect(o, key).toBeDefined();
      const pay = leagueShiftCa(lig(game, p) || 'yok') * (p.clubId === null ? 0 : 1);
      if (pay !== 0) kayan++;
      const once = Math.min(200, Math.max(p.ca, o!.pa + pay));
      const yas = ageOn(p.birth, game.today);
      const deger = cal.worth!.get(key)?.value;
      if (deger !== undefined) expect(p.pa, key).toBe(startPotential(p.ca, once, yas, deger, true));
      else expect(p.pa, key).toBeLessThanOrEqual(once);
      expect(p.pa, key).toBeGreaterThanOrEqual(p.ca);
      if (yas > Q.youngMax) {
        // Güçten farkı en çok yaş grubunun payı; `min` puandan küçük fazlalığa dokunulmaz.
        expect(caToOvr(p.pa) - caToOvr(p.ca), key).toBeLessThan(Q.room[Q.ages.filter((x) => yas > x).length]! + Q.min + 0.01);
        expect(p.pa, key).toBeLessThanOrEqual(once);
        if (p.pa < once) yasli.inen++;
      } else if (p.pa > once) genc.cikan++;
      else if (p.pa < once) genc.inen++;
    }
    expect(kayan).toBeGreaterThan(4000);
    expect(genc.cikan).toBeGreaterThan(400);
    expect(genc.cikan).toBeLessThan(800);
    expect(genc.inen).toBeGreaterThan(100);
    expect(genc.inen).toBeLessThan(300);
    expect(yasli.inen).toBeGreaterThan(200);
    expect(yasli.inen).toBeLessThan(600);
  });

  it('düzey adımı: her güç formülün verdiği yerdedir; 82 ve üstünde yalnız ligin payı, altında en çok 6 puan değişir', () => {
    const L = BALANCE.levelStep;
    const sapan: string[] = [];
    let yildiz = 0;
    for (const [key, p] of simdi) {
      if (cal.adjust!.has(key)) continue;
      const o = ortadaki.get(key)!;
      const league = lig(game, p);
      const tek = cal.level!.get(key);
      if (league === '' && tek === undefined) {
        expect(p.ca, key).toBe(o.ca); // kulüpsüz oyuncuya formül işlemez
        continue;
      }
      const hedef = tek ?? levelTarget(o.ca, ageOn(p.birth, game.today), cal.worth!.get(key)?.value, league);
      if (Math.abs(p.ca - hedef) > 1) sapan.push(`${key}: ${p.ca} / ${hedef}`);
      if (tek !== undefined) continue;
      const pay = leagueShiftCa(league);
      expect(Math.abs(caToOvr(p.ca) - caToOvr(o.ca + pay)), key).toBeLessThanOrEqual(L.max + 0.5);
      if (caToOvr(o.ca + pay) < L.fade[1]) continue;
      yildiz++;
      expect(p.ca, key).toBe(o.ca + pay);
    }
    // Özellikler tam sayıdır ve 1–200 aralığındadır: hedefin tam tutmadığı oyuncu yok denecek kadar azdır.
    expect(sapan.length, sapan.slice(0, 5).join('; ')).toBeLessThanOrEqual(10);
    expect(yildiz).toBeGreaterThan(100);
    expect(cal.level!.size).toBeGreaterThan(100);
  });

  it('yaşı sonradan bulunan oyuncunun potansiyeli aynı kalır', () => {
    const yassiz = adli(kur({ ...katman, dogumEk: undefined, deger: undefined, eski: undefined, guc: undefined, kulupAyari: undefined }));
    let yas = 0;
    const oynayan: string[] = [];
    for (const [key, p] of onceki) {
      const o = yassiz.get(key);
      expect(o, key).toBeDefined();
      if (p.birth !== o!.birth) yas++;
      if (p.pa !== o!.pa) oynayan.push(key);
    }
    expect(yas).toBeGreaterThan(400);
    expect(oynayan).toEqual([]);
  });

  it('kaynaklı ücretler aynıdır: tutarı açıklanmış her sözleşme iki dünyada da kaynağındaki tutardadır', () => {
    let n = 0;
    for (const [entry, key] of packKeys(DEFAULT_PACK)) {
      const d = entry.deal;
      const weekly = d && isVerifiedSource(DEFAULT_PACK, d.src) ? dealCost(DEFAULT_PACK, d, START_YEAR).weekly : null;
      const o = onceki.get(playerKey(key));
      if (weekly === null || !o?.contract?.disclosed) continue;
      n++;
      expect(o.contract.wage, key).toBe(weekly);
      expect(simdi.get(playerKey(key))!.contract!.wage, key).toBe(weekly);
    }
    expect(n).toBeGreaterThan(30);
  });

  it('değer kuralı: inişler ve çıkışlar sınırlıdır, değeri bulunamayan yükselmez, elle yazılmış güçlerin çoğuna dokunulmaz', () => {
    const V = BALANCE.valuePower;
    let elle = 0;
    let degisen = 0;
    for (const [key, p] of ortadaki) {
      const fark = p.ca - onceki.get(key)!.ca;
      if (kayit.get(key)!.est === undefined) {
        elle++;
        if (Math.abs(fark) >= 2.5) degisen++; // ekranda en az 1 puan
      }
      if (fark === 0) continue;
      expect(fark, key).toBeGreaterThanOrEqual(-V.maxDrop - 2);
      if (!cal.worth!.has(key)) {
        // Değeri bulunamayan oyuncu yükselmez: ya kanıtsız tahmindir ya da eski gerçek değeri vardır.
        expect(fark, key).toBeLessThan(0);
        expect(kayit.get(key)!.est !== undefined || cal.past!.has(key), key).toBe(true);
      } else expect(fark, key).toBeLessThanOrEqual((kendiKaydi(key) ? V.maxRise : V.lift.maxRise) + 2);
    }
    expect(elle).toBeGreaterThan(4500);
    expect(degisen).toBeLessThan(elle * 0.2);
  });

  it('küçük liglerde güçlü ama çok ucuz oyuncu yığılması yok; büyük liglerin kulüpleri aynı güçte kalır', () => {
    // Ligi oynanmayan ülkelerin kulüpleri kadro değerlerine göre fazla güçlü başlıyordu: 125+ güçte, 30 yaşın altında ve 2 milyonun altında 95
    // oyuncu vardı (`valuePower.light` ile 16). Oyuncuya özel ayar yoktur; sınır ölçülenin iki katıdır.
    const ucuz = game.players.filter((p) => p.ca >= 125 && p.value < 2_000_000 && game.today - p.birth < 30 * 365);
    expect(ucuz.length).toBeLessThanOrEqual(32);
    const ort = (g: GameState, light: boolean): number => {
      const set = new Set(g.world.light);
      const byId = new Map(g.players.map((p) => [p.id, p]));
      const list = g.clubs.filter((c) => set.has(c.nation) === light)
        .map((c) => c.squad.map((id) => byId.get(id)!.ca).sort((x, y) => y - x).slice(0, 14).reduce((x, y) => x + y, 0) / 14);
      return list.reduce((x, y) => x + y, 0) / list.length;
    };
    expect(Math.abs(ort(orta, false) - ort(once, false))).toBeLessThan(0.5);
    const inis = ort(once, true) - ort(orta, true);
    expect(inis).toBeGreaterThan(1);
    expect(inis).toBeLessThan(5);
  });

  it('bu sezon düzenli oynayan oyuncu, aynı hattaki hiç oynamamış zayıf yedeğin ardında kadro dışında kalmaz', () => {
    const W = BALANCE.world;
    const byId = new Map(game.players.map((p) => [p.id, p]));
    let disarida = 0;
    let duzenli = 0;
    for (const club of game.clubs) {
      const oku = (p: Player) => {
        const entry = p.data?.key ? kayit.get(playerKey(p.data.key)) : undefined;
        return entry ? { p, line: entry.pos, loan: entry.loan !== undefined, apps: cal.apps!.get(playerKey(p.data!.key)) ?? seasonApps(entry, club.name, START_YEAR) } : null;
      };
      const kadro = club.squad.map((id) => oku(byId.get(id)!)).filter((x) => x !== null);
      const yedek = [...kadro].sort((a, b) => b.p.ca - a.p.ca).slice(W.regularCore).filter((x) => x.apps === 0 && !x.loan);
      duzenli += kadro.filter((x) => isRegular(x.apps)).length;
      for (const x of [...club.reserve, ...club.u19].map(oku)) {
        if (x === null || !isRegular(x.apps)) continue;
        disarida++;
        expect(yedek.filter((y) => y.line === x.line && y.p.ca <= x.p.ca + W.regularGap - 5), playerKey(x.p.data!.key)).toEqual([]);
      }
    }
    // Yer bulunamayanlar (başka hattı en az sayıda, yabancı sınırı, kendinden çok güçlü yedekler): düzenli oyuncuların en çok yüzde ikisi.
    expect(duzenli).toBeGreaterThan(2500);
    expect(disarida).toBeLessThan(duzenli * 0.02);
  });

  it('bütün kulüplerin teknik direktörü gerçek adıyla görünür; gösterimden sonra kurgusal ad yerine gelir', () => {
    const paket = validateNamePack(JSON.parse(readFileSync(join(__dirname, '../../src/worker/veri/isimler.json'), 'utf8'))).pack;
    const defter = new NameBook(paket, DEFAULT_PACK);
    const hocalar = game.clubs.map((c) => ({ m: game.managers.find((m) => m.clubId === c.id && m.id === c.manager), anahtar: clubKey(DEFAULT_PACK.nations[c.nation]!.code, c.name), user: c.id === game.user.clubId }));
    const kurgusal = hocalar.map((x) => (x.m ? `${x.m.first} ${x.m.last}` : ''));
    expect(hocalar.length).toBe(312);
    // 312 kulüp + Avrupa dışı liglerin 68 ve kupa havuzunun 32 kulübü; ikisinin hocası kaynakta yoktur (adı yazılmaz).
    expect(Object.keys(paket.hocalar).length).toBe(410);
    const yanlis: string[] = [];
    defter.withDisplay(game, () => {
      for (const x of hocalar) {
        if (x.user) continue; // kullanıcının kulübünde hoca kullanıcının kendisidir
        const ad = paket.hocalar[x.anahtar];
        if (!x.m || !ad || x.m.last !== ad.soyad || x.m.first !== (ad.ad ?? '')) yanlis.push(x.anahtar);
      }
    });
    expect(yanlis).toEqual([]);
    expect(hocalar.map((x) => (x.m ? `${x.m.first} ${x.m.last}` : ''))).toEqual(kurgusal);
  });

  it('federasyonun Türk vatandaşı olarak tescil ettiği çift uyruklu oyuncu yerli sayılır, öteki ülkesi ikinci uyruğudur; kimliği değişmez', () => {
    const turkiye = DEFAULT_PACK.nations.findIndex((n) => n.code === 'TUR');
    const cift = [...packKeys(DEFAULT_PACK)].filter(([entry, key]) => entry.id !== undefined && !key.startsWith('tur:') && (entry.nat ?? '') === 'TUR');
    expect(cift.length).toBe(17);
    for (const [entry, key] of cift) {
      const p = simdi.get(playerKey(key));
      expect(p?.nation, key).toBe(turkiye);
      expect(entry.nat2, key).toBeDefined();
      expect(entry.nat2, key).not.toBe('TUR');
      // Uyruk düzelirken kimlik (ve onunla gelen ad, değer, kadro satırı) aynı kaldı: anahtar öteki ülkenin koduyla başlar.
      expect(key.startsWith(`${entry.nat2!.toLowerCase()}:`), key).toBe(true);
      // Oyuncu ekranı ikinci uyruğu gösterir; eski kariyerde hâlâ o ülkenin adına kayıtlıysa aynı uyruk iki kez yazılmaz.
      const ulke = DEFAULT_PACK.nations.findIndex((n) => n.code === entry.nat2);
      const ikinci = (q: Player) => playerDataView(q, game)?.bio?.nat2;
      expect(ikinci(p!), key).toBe(DEFAULT_PACK.nations[ulke]!.name);
      expect(ikinci({ ...p!, nation: ulke }), key).toBeNull();
    }
  });

  it('güncel kadro tablosundaki herkes kendi kulübünde başlar (A takım, rezerv ya da U19); kulübünden ayrılanlar oyunda değildir', () => {
    const yer = new Map<string, string>();
    for (const club of game.clubs) {
      const anahtar = clubKey(DEFAULT_PACK.nations[club.nation]!.code, club.name);
      const kadro = new Set(club.squad);
      for (const p of [...game.players.filter((q) => kadro.has(q.id)), ...club.reserve, ...club.u19]) if (p.data?.key) yer.set(playerKey(p.data.key), anahtar);
    }
    const yanlis: string[] = [];
    // Kiralık oyuncu da oynadığı (tablodaki) kulüptedir; sahibine kiralık kaydıyla bağlıdır.
    for (const [key, club] of cal.squad!) if ((yer.get(key) ?? null) !== club) yanlis.push(key);
    expect(yanlis).toEqual([]);
    expect(cal.squad!.size).toBeGreaterThan(7500);
  });

  it('sözleşmesinin bitişi, ayağı ve boyu bilinen herkes o bilgiyle başlar', () => {
    let sozlesmeli = 0;
    let ayakli = 0;
    for (const [key, yil] of cal.ends!) {
      const p = simdi.get(key);
      if (!p?.contract) continue; // U19'daki gencin kulüp sözleşmesi yoktur
      sozlesmeli++;
      expect(p.contract.end, key).toBe(fromYmd(yil, 6, 30));
    }
    for (const [key, beden] of cal.body!) {
      const p = simdi.get(key);
      if (!p) continue;
      if (beden.foot !== undefined) {
        ayakli++;
        expect(p.foot, key).toBe(beden.foot);
      }
      if (beden.height !== undefined && kayit.get(key)!.h === undefined) expect(p.height, key).toBe(beden.height);
    }
    expect(sozlesmeli).toBeGreaterThan(5000);
    expect(ayakli).toBeGreaterThan(3500);
  });

  it('bilinen her kiralık kiralık başlar; sezon bitince sahibine döner, sahibi oyunda olmayan ayrılır, kiralayan kulüpte yalnız satın alınan kalır', () => {
    const kiralik = new Map([...simdi].filter(([, p]) => p.loan !== null).map(([key, p]) => [key, { id: p.id, loan: p.loan!, at: p.clubId }]));
    for (const [key, l] of cal.loans!) {
      if (disAnahtar.has(key)) continue;
      const k = kiralik.get(key);
      expect(k, key).toBeDefined();
      expect(k!.loan.until, key).toBe(fromYmd(l.until, 6, 30));
      if (l.owner !== null && disKulup.has(l.owner)) expect(k!.loan.from, key).toBe(EXTERNAL_OWNER); // sahibinin ligi kapalı
      else if (l.owner !== null) {
        const sahibi = game.clubs[k!.loan.from];
        expect(sahibi && clubKey(DEFAULT_PACK.nations[sahibi.nation]!.code, sahibi.name), key).toBe(l.owner);
      }
    }
    const yazi = structuredClone(game);
    yazi.today = fromYmd(START_YEAR + 1, 7, 1);
    returnLoans(yazi);
    const sonra = new Map(yazi.players.map((p) => [p.id, p]));
    let donen = 0;
    let ayrilan = 0;
    let alinan = 0;
    for (const [key, k] of kiralik) {
      if (k.loan.until >= yazi.today) continue;
      const p = sonra.get(k.id);
      if (!p) {
        expect(k.loan.from, key).toBe(EXTERNAL_OWNER);
        ayrilan++;
        continue;
      }
      expect(p.loan, key).toBeNull();
      if (p.clubId === k.at) alinan++;
      else {
        expect(p.clubId, key).toBe(k.loan.from);
        donen++;
      }
    }
    expect(donen + ayrilan + alinan).toBeGreaterThan(550);
    expect(donen).toBeGreaterThan(400);
    expect(alinan).toBeLessThanOrEqual([...kiralik.values()].filter((k) => k.loan.option > 0).length);
    expect(stateProblems(game)).toEqual([]);
    expect(stateProblems(yazi)).toEqual([]);
  });

  it('aynı oyuncu oyunda iki kez yoktur (gerçek adı ve doğum günü aynı iki oyuncu)', () => {
    const adlar = (JSON.parse(readFileSync(join(__dirname, '../../src/worker/veri/isimler.json'), 'utf8')) as { oyuncular: Record<string, { ad?: string; soyad: string }> }).oyuncular;
    const gorulen = new Map<string, string>();
    const cift: string[] = [];
    for (const [key, p] of simdi) {
      const ad = adlar[key];
      if (!ad) continue;
      const kimlik = `${ad.ad ?? ''}|${ad.soyad}|${p.birth}`.toLocaleLowerCase('tr');
      if (gorulen.has(kimlik)) cift.push(`${gorulen.get(kimlik)} = ${key}`);
      else gorulen.set(kimlik, key);
    }
    expect(gorulen.size).toBeGreaterThan(8000);
    expect(cift).toEqual([]);
  });

  it('Fenerbahça ile Galatasaroy eşit güçte başlar: en güçlü 11, sahadaki en iyi 11 ve onun genel gücü en çok 0,2 puan ayrıdır; ayar potansiyele dokunmaz', () => {
    const bul = (bas: string): Club => game.clubs.find((c) => c.nation === 0 && c.name.startsWith(bas))!;
    const fb = guc(bul('Fenerbah'));
    const gs = guc(bul('Galatasar'));
    for (const olcu of ['ust', 'yer', 'genel'] as const) expect(Math.abs(fb[olcu] - gs[olcu]), olcu).toBeLessThanOrEqual(0.2);
    // Eşitlik, iki takım da Süper Lig'in zirvesindeyken sağlanır (Galatasaroy'ın iki yıldızı düzey adımında indi, Fenerbahça ona göre ayarlandı).
    expect(fb.genel).toBeGreaterThan(80);
    expect([...cal.adjust!.values()].every((a) => a.pa === 0)).toBe(true);
  });
});

describe('Avrupa dışı ligler açık dünya', () => {
  const dunya = createGame({ seed, managerName: 'Denetim', clubId: 1, nations: [...nations, ...OUTER_NATIONS], active: [0], light: true, calibration: katman });
  const herkes = adli(dunya);

  it('bu liglerin her oyuncusu oyundadır; bilinen değeri, sözleşme bitişi, ayağı ve kiralığı katmandaki gibidir', () => {
    expect(disAnahtar.size).toBe(1935 + 839);
    const say = { deger: 0, bitis: 0, ayak: 0, kira: 0 };
    const sapan: string[] = [];
    for (const key of disAnahtar) {
      const p = herkes.get(key);
      expect(p, key).toBeDefined();
      const w = cal.worth!.get(key);
      if (w) {
        say.deger++;
        if (Math.abs(p!.value - roundMoney(w.value)) > roundMoney(w.value) * 0.03) sapan.push(`${key}: ${p!.value} / ${w.value}`);
      }
      const yil = cal.ends!.get(key);
      if (yil !== undefined && p!.contract) {
        say.bitis++;
        expect(p!.contract.end, key).toBe(fromYmd(yil, 6, 30));
      }
      const foot = cal.body!.get(key)?.foot;
      if (foot !== undefined) {
        say.ayak++;
        expect(p!.foot, key).toBe(foot);
      }
      const l = cal.loans!.get(key);
      if (l) {
        say.kira++;
        expect(p!.loan?.until, key).toBe(fromYmd(l.until, 6, 30));
        const sahibi = l.owner === null ? undefined : dunya.clubs[p!.loan!.from];
        expect(sahibi && clubKey(DIS_PAKET.nations[sahibi.nation]!.code, sahibi.name), key).toBe(l.owner ?? undefined);
      }
    }
    expect(sapan).toEqual([]);
    expect(say.deger).toBe(1739 + 771);
    expect(say.bitis).toBeGreaterThan(1300);
    expect(say.kira).toBe(151 + 58);
    expect(stateProblems(dunya)).toEqual([]);
  });

  it('ana dünyanın oyuncuları bu ligler açılınca da aynı kulüpte ve aynı değerdedir; kimse iki kez yoktur', () => {
    const adlar = (JSON.parse(readFileSync(join(__dirname, '../../src/worker/veri/isimler.json'), 'utf8')) as { oyuncular: Record<string, { ad?: string; soyad: string }> }).oyuncular;
    const gorulen = new Map<string, string>();
    const cift: string[] = [];
    let farkli = 0;
    let disSahipli = 0;
    for (const [key, p] of herkes) {
      const ad = adlar[key];
      const kimlik = ad ? `${ad.ad ?? ''}|${ad.soyad}|${p.birth}`.toLocaleLowerCase('tr') : key;
      if (gorulen.has(kimlik)) cift.push(`${gorulen.get(kimlik)} = ${key}`);
      else gorulen.set(kimlik, key);
      const o = simdi.get(key);
      if (!o) continue;
      const kulup = (g: GameState, x: Player) => (x.clubId === null ? '' : g.clubs[x.clubId]!.name);
      // Kiralığın değeri sahibinin ligine göredir: sahibi yeni liglerde olan 11 oyuncunun değeri, ligi açılınca o lige göre hesaplanır.
      const sahibiDista = p.loan !== null && p.loan.from >= 0 && OUTER_ALL.includes(dunya.clubs[p.loan.from]!.nation);
      if (kulup(game, o) !== kulup(dunya, p) || (o.value !== p.value && !sahibiDista)) farkli++;
      if (sahibiDista) disSahipli++;
    }
    expect(cift).toEqual([]);
    expect(farkli).toBe(0);
    expect(disSahipli).toBe(11);
  });

  it('ana pakette de kaydı olan oyuncu bir kez başlar: güncel kadroda bugünkü kulübünde, 1 Temmuz kadrosunda o günkü kulübünde', () => {
    const adlar = (JSON.parse(readFileSync(join(__dirname, '../../src/worker/veri/isimler.json'), 'utf8')) as { oyuncular: Record<string, { ad?: string; soyad: string }> }).oyuncular;
    const kisi = (key: string, p: Player) => `${adlar[key]?.ad ?? ''}|${adlar[key]?.soyad ?? key}|${p.birth}`.toLocaleLowerCase('tr');
    const temmuz = adli(createGame({ seed, managerName: 'Denetim', clubId: 1, nations: [...nations, ...OUTER_NATIONS], active: [0], light: true }));
    const ikizler = [...packKeys(DIS_PAKET).keys()].filter((e) => e.twin !== undefined);
    const paketAnahtari = packKeys(DIS_PAKET);
    expect(ikizler.length).toBe(54 + 10);
    for (const e of ikizler) {
      const dis = playerKey(paketAnahtari.get(e)!);
      const ana = playerKey(e.twin!);
      expect(anaAnahtar.has(ana), e.twin).toBe(true);
      expect(herkes.has(dis), e.twin).toBe(true);
      expect(herkes.has(ana), e.twin).toBe(false);
      expect(temmuz.has(dis) && temmuz.has(ana), e.twin).toBe(false);
    }
    expect(ikizler.filter((e) => temmuz.has(playerKey(e.twin!))).length).toBeGreaterThan(40);
    const gorulen = new Set<string>();
    const cift: string[] = [];
    for (const [key, p] of temmuz) {
      if (gorulen.has(kisi(key, p))) cift.push(key);
      gorulen.add(kisi(key, p));
    }
    expect(cift).toEqual([]);
  });

  it('bu liglerin paketinde hiçbir oyuncu, kulüp ve lig gerçek adıyla yazılmaz', () => {
    const isim = JSON.parse(readFileSync(join(__dirname, '../../src/worker/veri/isimler.json'), 'utf8')) as Record<'oyuncular' | 'kulupler' | 'ligler', Record<string, { ad?: string; soyad?: string }>>;
    const duz = (x: string) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
    const ayni: string[] = [];
    let oyuncu = 0;
    let kulup = 0;
    for (const [e, id] of packKeys(DIS_PAKET)) {
      const key = playerKey(id);
      if (!disAnahtar.has(key)) continue;
      oyuncu++;
      const g = isim.oyuncular[key]!;
      if (duz(`${e.first} ${e.last}`) === duz(`${g.ad ?? ''} ${g.soyad}`)) ayni.push(id);
    }
    for (const n of OUTER_ALL) {
      const nation = DIS_PAKET.nations[n]!;
      const lig = nation.leagues[0]?.name ?? nation.light!.name;
      expect(duz(lig)).not.toBe(duz(isim.ligler[`${nation.code}|${nation.leagues.length > 0 ? 1 : 0}`]!.ad!));
      for (const team of disTakimlar(n)) {
        kulup++;
        if (duz(team.name) === duz(isim.kulupler[clubKey(nation.code, team.name)]!.ad!)) ayni.push(team.name);
      }
    }
    expect([oyuncu, kulup]).toEqual([1935 + 839, 68 + 32]);
    expect(ayni).toEqual([]);
  });

  it('sahibi bilinen kiralık, ligler açıkken sahibine bağlıdır ve dönem bitince ona döner; iki dünyada da olmayan kulübün kiralığı ayrılır', () => {
    const adi = (id: number) => clubKey(DIS_PAKET.nations[dunya.clubs[id]!.nation]!.code, dunya.clubs[id]!.name);
    const yazi = structuredClone(dunya);
    yazi.today = fromYmd(START_YEAR + 1, 7, 1);
    returnLoans(yazi);
    const sonra = new Map(yazi.players.map((p) => [p.id, p]));
    const say = { disaDonen: 0, distanDonen: 0, ikizDonen: 0, ayrilan: 0 };
    const ikiz = new Set([...packKeys(DIS_PAKET)].filter(([e]) => e.twin !== undefined).map(([, id]) => playerKey(id)));
    for (const [key, l] of cal.loans!) {
      const p = herkes.get(key);
      expect(p?.loan, key).toBeTruthy();
      const dista = disAnahtar.has(key);
      if (l.owner === null) {
        if (dista) {
          expect(p!.loan!.from, key).toBe(EXTERNAL_OWNER);
          expect(sonra.has(p!.id), key).toBe(false);
          say.ayrilan++;
        }
        continue;
      }
      expect(adi(p!.loan!.from), key).toBe(l.owner);
      if (p!.loan!.option > 0 || l.until !== START_YEAR + 1) continue;
      expect(adi(sonra.get(p!.id)!.clubId!), key).toBe(l.owner);
      if (disKulup.has(l.owner) && !dista) say.disaDonen++;
      if (dista && !disKulup.has(l.owner)) say.distanDonen++;
      if (ikiz.has(key)) say.ikizDonen++;
    }
    // Avrupa'daki kiralığı biten 11 oyuncu yeni liglerdeki kulübüne, yeni liglerdeki 29 ve kupa havuzundaki 6 oyuncu Avrupa'daki kulübüne
    // döner; sahibi oyunda olmayan 45 ve 36 oyuncu ayrılır.
    expect(say).toEqual({ disaDonen: 11, distanDonen: 29 + 6, ikizDonen: 18 + 4, ayrilan: 45 + 36 });
  });

  it('Avrupa liglerinden yeni liglere giden oyuncunun ölçülmüş özellikleri yeni kulübünde de aynıdır', () => {
    let say = 0;
    for (const [e, id] of packKeys(DIS_PAKET)) {
      const eski = e.twin === undefined ? undefined : cal.players.get(playerKey(e.twin));
      if (!eski) continue;
      expect(cal.players.get(playerKey(id)), id).toEqual(eski);
      say++;
    }
    expect(say).toBe(41 + 9);
  });

  it('teknik direktörler gerçek adıyla görünür; hocası kaynakta olmayan iki kulübünki üretilmiş kalır', () => {
    const paket = validateNamePack(JSON.parse(readFileSync(join(__dirname, '../../src/worker/veri/isimler.json'), 'utf8'))).pack;
    const defter = new NameBook(paket, DIS_PAKET);
    const hocalar = dunya.clubs.filter((c) => DIS_PAKET.nations[c.nation]!.outside).map((c) => ({ m: dunya.managers.find((m) => m.id === c.manager), ad: paket.hocalar[clubKey(DIS_PAKET.nations[c.nation]!.code, c.name)], kulup: c.name }));
    const yanlis: string[] = [];
    defter.withDisplay(dunya, () => {
      for (const x of hocalar) if (x.ad && (!x.m || x.m.last !== x.ad.soyad || x.m.first !== (x.ad.ad ?? ''))) yanlis.push(x.kulup);
    });
    expect(hocalar.length).toBe(68 + 32);
    expect(hocalar.filter((x) => !x.ad).length).toBe(2);
    expect(yanlis).toEqual([]);
  });
});
