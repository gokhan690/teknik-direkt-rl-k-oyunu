/**
 * Gerçek kalibrasyon katmanlarıyla motor doğrulaması (B4; YALNIZ ÖLÇÜM). Veri klasörü `GERCEK_KATMAN_KLASOR` ortam değişkenidir
 * (kalibrasyon-katmani.json, kalibrasyon-katmani-guncel.json, kulup-ayari.json); yoksa bütün testler atlanır. Gerçek veri depoya girmez.
 * Çıktı klasörü `GERCEK_KATMAN_CIKIS` (ad İÇERMEZ; JSON).
 *
 *   GERCEK_KATMAN_BOLUM=sayim,ayar,sezon   (varsayılan: sayim,ayar)
 *   GERCEK_KATMAN_TOHUMLAR=b4-1,b4-2,b4-3  GERCEK_KATMAN_SEZON=3  GERCEK_KATMAN_KIPLER=temmuz-2026,guncel-2026-27,yok  GERCEK_KATMAN_TAKVIM=1
 *   npx vitest run --config vitest.long.config.ts tests/long/gercekKatman.test.ts
 *
 * Dünya = yeni oyun ekranının varsayılanı: ligi olan bütün ülkeler (kendi ülke tam motor, diğerleri hızlı sonuç), kıta havuzu açık.
 * Katman, `host.ts newGame` ile aynı yoldan (`katmanBirlestir` → `katmanYukle` → `createGame({ calibration })`) verilir.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { acknowledgeSeasonEnd, advance, autoPickUserLineup, createGame, deserializeGame, finishUserMatch, hashGame, serializeGame, stateProblems, takeJob, type GameState } from '../../src/engine';
import { DEFAULT_PACK } from '../../src/engine/datapack/defaultPack';
import { clubKey, parseLocalLayer, playerKey, potentialPlan, type LocalCalibration } from '../../src/engine/datapack/localCalibration';
import { packKeys, type PackSquadPlayer } from '../../src/engine/datapack/schema';
import { clubRoleEstimate, idleEstimate } from '../../src/engine/world/packPlayer';
import { ageOn, fromYmd } from '../../src/engine/core/gameDate';
import { START_YEAR } from '../../src/engine/sim/newGame';
import { layerSkipKeys, seedLayerMoves } from '../../src/engine/transfer/layerMoves';
import { ATTR_KEYS, POS_LINE } from '../../src/engine/model/attrs';
import { bestPosition } from '../../src/engine/player/rating';
import type { Club, Player } from '../../src/engine/model/state';
import { saveSizeBytes, simulateSeasons } from '../balance/harness';
import { ayarliKulupKimligi, cikisKlasoru, en11Ca, f, girdileriOku, ilk11Ca, katmanHazirla, klasor, ort, varsayilanDunya, yuzdelik, type Girdiler, type Kip } from './gercekKatmanYardimci';

const bolumler = (process.env.GERCEK_KATMAN_BOLUM ?? 'sayim,ayar').split(',').map((s) => s.trim());
const var_ = (b: string) => klasor !== undefined && bolumler.includes(b);
const tohumlar = (process.env.GERCEK_KATMAN_TOHUMLAR ?? 'b4-1,b4-2,b4-3').split(',').map((s) => s.trim()).filter(Boolean);
const sezonSayisi = Number(process.env.GERCEK_KATMAN_SEZON ?? 3);
const kipListesi = (process.env.GERCEK_KATMAN_KIPLER ?? 'temmuz-2026,guncel-2026-27,yok').split(',').map((s) => s.trim());
const takvim = process.env.GERCEK_KATMAN_TAKVIM === '1';
const SAYIM_TOHUM = process.env.GERCEK_KATMAN_SAYIM_TOHUM ?? 'b4-sayim';

const girdi: Girdiler | null = klasor === undefined ? null : girdileriOku(klasor);
const yaz = (ad: string, veri: unknown) => {
  if (cikisKlasoru === '') return;
  mkdirSync(cikisKlasoru, { recursive: true });
  writeFileSync(join(cikisKlasoru, ad), JSON.stringify(veri, null, 2));
};

type Kayit = Record<string, unknown>;
const kayitMi = (v: unknown): v is Kayit => v !== null && typeof v === 'object' && !Array.isArray(v);

/** Oyuncu özellikleri değişmemiş, aynı kadro/işlem yapısı: "kalibrasyonsuz" referans (taniDunya.bosKatman ile aynı). */
function bosKatman(katman: unknown, kip: Kip): unknown {
  const raw = katman as Kayit;
  const out: Kayit = { surum: 1, tur: 'kalibrasyon-katmani', kimlikKipi: 'sha256-16', kip };
  if (raw.kadro !== undefined) out.kadro = raw.kadro;
  if (raw.tarihliIslemler !== undefined) out.tarihliIslemler = raw.tarihliIslemler;
  return out;
}

interface DunyaSecenek { calibration: unknown | null; realCalendar?: boolean }
const sn = <T>(fn: () => T): { v: T; sn: number } => { const t0 = Date.now(); const v = fn(); return { v, sn: (Date.now() - t0) / 1000 }; };

function dunyaKur(seed: string, clubId: number, s: DunyaSecenek): GameState {
  const d = varsayilanDunya(seed, clubId);
  return createGame({
    seed, managerName: 'B4', clubId, nations: d.nations, active: d.active, light: d.light, realCalendar: s.realCalendar === true,
    ...(s.calibration === null ? {} : { calibration: s.calibration }),
  });
}

interface Yer { p: Player; konum: 'kadro' | 'rezerv' | 'u19'; club: Club | null }
function dizinle(g: GameState): Map<string, Yer> {
  const dizin = new Map<string, Yer>();
  for (const p of g.players) if (p.data?.key) dizin.set(p.data.key, { p, club: p.clubId === null ? null : g.clubs[p.clubId] ?? null, konum: 'kadro' });
  for (const c of g.clubs) {
    for (const p of c.reserve) if (p.data?.key && !dizin.has(p.data.key)) dizin.set(p.data.key, { p, club: c, konum: 'rezerv' });
    for (const p of c.u19) if (p.data?.key && !dizin.has(p.data.key)) dizin.set(p.data.key, { p, club: c, konum: 'u19' });
  }
  return dizin;
}
const farkSayisi = (a: readonly number[], b: readonly number[]): number => { let n = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) n++; return n; };
const adayUyumu = (attrs: readonly number[], flat: readonly number[]): { aday: number; esit: number } => {
  let esit = 0;
  for (let j = 0; j < flat.length; j += 2) if (attrs[flat[j]!] === flat[j + 1]) esit++;
  return { aday: flat.length / 2, esit };
};
const paketAnahtar = new Map<string, string>(); // h-özeti → paket kimliği
for (const k of packKeys(DEFAULT_PACK).values()) paketAnahtar.set(playerKey(k), k);

/** Maçta ya da sonrasında hedef kulübü bulur: kulüp kimliği (previewClubs) = hedef; yoksa 0. */
const hedefKulup = (seed: string): { clubId: number; ad: string; ulke: string } => {
  if (girdi === null) return { clubId: 0, ad: '', ulke: '' };
  const k = ayarliKulupKimligi(girdi, seed);
  return k ?? { clubId: 0, ad: '(ayar kulübü bulunamadı)', ulke: '' };
};

// ---------------------------------------------------------------------------------------------------------------------------------
// 1) Kip başına sayım

describe.skipIf(!var_('sayim'))('gerçek katman: kip başına sayım', () => {
  it.each(['temmuz-2026', 'guncel-2026-27'] as Kip[])('%s', (kip) => {
    const hedef = hedefKulup(SAYIM_TOHUM);
    const katman = katmanHazirla(girdi!, kip, false);
    const cal: LocalCalibration = parseLocalLayer(katman, START_YEAR);
    const raw = katman as Kayit;
    const hamOyuncu = kayitMi(raw.oyuncular) ? Object.keys(raw.oyuncular) : [];
    const k0 = sn(() => dunyaKur(SAYIM_TOHUM, hedef.clubId, { calibration: bosKatman(katman, kip) }));
    const k2 = sn(() => dunyaKur(SAYIM_TOHUM, hedef.clubId, { calibration: katman }));
    const w0 = dizinle(k0.v); const w2 = dizinle(k2.v);
    const say = { katmanKayit: hamOyuncu.length, adayTasiyan: cal.players.size, adaysiz: 0, paketDisi: 0, dunyadaYok: 0, dunyadaVar: 0, uygulandi: 0, degismedi: 0, caPaIhlal: 0 };
    const neden = new Map<string, number>();
    const pa = { artan: 0, azalan: 0, ayni: 0, artisToplam: 0, artanYas23Alti: 0, artanYas24Ust: 0, enBuyukArtis: 0 };
    const caFark: number[] = [];
    const genc = { aday: 0, guclu: 0, planPaArtisi: 0 };
    for (const h of hamOyuncu) {
      const key = paketAnahtar.get(h) ?? '';
      const flat = cal.players.get(h);
      if (flat === undefined) { say.adaysiz++; continue; }
      if (key === '') { say.paketDisi++; continue; }
      const y0 = w0.get(key); const y2 = w2.get(key);
      if (!y0 || !y2) { say.dunyadaYok++; continue; }
      say.dunyadaVar++;
      if (y2.p.ca > y2.p.pa) say.caPaIhlal++;
      const d = y2.p.pa - y0.p.pa;
      if (d > 0) {
        pa.artan++; pa.artisToplam += d; pa.enBuyukArtis = Math.max(pa.enBuyukArtis, d);
        if (ageOn(y2.p.birth, k2.v.today) <= 23) pa.artanYas23Alti++; else pa.artanYas24Ust++;
      } else if (d < 0) pa.azalan++; else pa.ayni++;
      if (ageOn(y0.p.birth, k2.v.today) <= 23) {
        genc.aday++;
        const plan = potentialPlan(y0.p, y0.p.ca, y0.p.pa, Math.max(y2.p.ca, y0.p.ca), ageOn(y0.p.birth, k2.v.today), cal.sure?.get(h));
        if (plan.strength >= 450) genc.guclu++;
        if (plan.pa > y0.p.pa) genc.planPaArtisi++;
      }
      if (farkSayisi(y0.p.attrs, y2.p.attrs) > 0) { say.uygulandi++; caFark.push(y2.p.ca - y0.p.ca); } else {
        say.degismedi++;
        const u = adayUyumu(y0.p.attrs, flat);
        const n = u.esit === u.aday ? 'aday-degerler-zaten-esit' : y0.p.ca >= y0.p.pa ? 'ca-pa-siniri(CA=PA)' : 'bilinmiyor';
        neden.set(n, (neden.get(n) ?? 0) + 1);
      }
    }
    // Katmanda ne özellik ne doğum kaydı olan paket oyuncusu kalibre edilmez (özellikleri kalibrasyonsuz dünyayla aynı olmalı). Tek istisna
    // kulübün 18. oyuncusuna göre konan başlangıç tavanıdır (kanıtsız ya da uzun süredir oynamayan tahmin; tavan kulübün o kipteki kadrosundan
    // gelir): bunlar ayrı sayılır, PA'ları değişemez (kullanıcı onayı, 22 Aralık).
    const paketKaydi = new Map<string, PackSquadPlayer>();
    for (const [entry, key] of packKeys(DEFAULT_PACK)) paketKaydi.set(key, entry);
    let katmansizDegisen = 0; let katmansizSayi = 0; let dogumDegisen = 0; let tavanDegisen = 0;
    for (const [key, y2] of w2) {
      if (cal.players.has(playerKey(key))) continue;
      const y0 = w0.get(key);
      if (!y0) continue;
      katmansizSayi++;
      if (farkSayisi(y0.p.attrs, y2.p.attrs) === 0) continue;
      const entry = paketKaydi.get(key);
      if (cal.births?.has(playerKey(key))) dogumDegisen++;
      else if (entry && y0.p.pa === y2.p.pa && y0.p.ca !== y2.p.ca && (clubRoleEstimate(entry) || idleEstimate(entry, START_YEAR, ageOn(y2.p.birth, fromYmd(START_YEAR, 7, 1))))) tavanDegisen++;
      else katmansizDegisen++;
    }
    // Dünyada olup kalibrasyonsuz dünyada olmayan katman oyuncusu (0 olmalı).
    let yalnizKalibreli = 0;
    for (const key of w2.keys()) if (!w0.has(key)) yalnizKalibreli++;
    // Kadro tablosu (güncel kip): katmanda kadro kaydı olup dünyada olmayan.
    const kadroKayit = cal.squad?.size ?? 0;
    let kadroDunyaDisi = 0; let kadroHedefYok = 0;
    if (cal.squad) for (const [h, kulup] of cal.squad) { const key = paketAnahtar.get(h) ?? ''; if (key === '' || !w2.has(key)) kadroDunyaDisi++; if (kulup === null) kadroHedefYok++; }

    // Tarihli işlemler: gerçek takvim açıkken planlanan / atlanan / işlenen.
    let moves: Record<string, unknown> | null = null;
    if (cal.moves !== null && cal.moves.length > 0) {
      const gT = dunyaKur(SAYIM_TOHUM, hedef.clubId, { calibration: katman, realCalendar: true });
      const planlanan = gT.transfers.moves.length;
      const klon = structuredClone(gT);
      klon.transfers.moves = [];
      klon.transfers.nextMoveId = 1;
      const rapor = seedLayerMoves(klon, cal);
      void layerSkipKeys;
      const dizinT0 = dizinle(gT);
      const fromNull = cal.moves.filter((m) => m.from === null && m.to !== null);
      let fromNullDunyada = 0; let fromNullKalibre = 0;
      for (const m of fromNull) {
        const key = paketAnahtar.get(m.player) ?? '';
        const y = key === '' ? undefined : dizinT0.get(key);
        const y0 = key === '' ? undefined : w0.get(key);
        if (y) { fromNullDunyada++; if (y0 && farkSayisi(y0.p.attrs, y.p.attrs) > 0) fromNullKalibre++; }
      }
      const sonGun = fromYmd(2026, 12, 2);
      const t0 = Date.now();
      const histBas = gT.transfers.history.length;
      let gun = 0;
      while (gT.today < sonGun && gun < 400) {
        const r = advance(gT, { maxDays: 1 });
        gun += r.daysAdvanced;
        if (r.stop === 'match') { autoPickUserLineup(gT); finishUserMatch(gT); } else if (r.stop === 'seasonEnd') acknowledgeSeasonEnd(gT);
        else if (r.stop === 'fired') takeJob(gT, gT.user.offers[0]!);
        else if (r.daysAdvanced === 0) break;
      }
      const kalan = gT.transfers.moves.length;
      moves = {
        katmandaIslem: cal.moves.length, planlanan, rapor, islenen: planlanan - kalan, kalan, simGunSayisi: gun, simSn: (Date.now() - t0) / 1000,
        histEklenen: gT.transfers.history.length - histBas, cikanNullGirenKulup: fromNull.length, cikanNullDunyada: fromNullDunyada, cikanNullKalibre: fromNullKalibre,
        sonGunBugun: gT.today, problems: stateProblems(gT, 5),
      };
    }
    const sonuc = {
      kip, hedefKulup: hedef, dunyaKurSn: { kalibrasyonsuz: k0.sn, kalibrasyonlu: k2.sn }, paketOyuncuDunyada: w2.size, oyuncuDunyada: k2.v.players.length,
      say, nedenDegismedi: Object.fromEntries(neden), pa, genc23: genc, caFarkOrt: ort(caFark), caFarkMed: yuzdelik(caFark, 0.5),
      katmanDisiPaketOyuncusu: { sayi: katmansizSayi, degisen: katmansizDegisen, dogumlaDegisen: dogumDegisen, tavanlaDegisen: tavanDegisen }, yalnizKalibreliDunyadaOlan: yalnizKalibreli,
      kadro: { kayit: kadroKayit, dunyaDisi: kadroDunyaDisi, hedefKulupYok: kadroHedefYok }, sureOzet: cal.counts, moves,
    };
    yaz(`sayim-${kip}.json`, sonuc);
    console.log(`SAYIM ${kip}: ${JSON.stringify(sonuc)}`);
    expect(say.caPaIhlal).toBe(0);
    expect(yalnizKalibreli).toBe(0);
    expect(katmansizDegisen).toBe(0);
  }, 3_600_000);
});

// ---------------------------------------------------------------------------------------------------------------------------------
// 2) Editör kulüp ayarı

describe.skipIf(!var_('ayar'))('gerçek katman: editör kulüp ayarı', () => {
  it.each(['temmuz-2026', 'guncel-2026-27'] as Kip[])('%s', (kip) => {
    const hedef = hedefKulup(SAYIM_TOHUM);
    const ayarsiz = katmanHazirla(girdi!, kip, false);
    const ayarli = katmanHazirla(girdi!, kip, true);
    const cal = parseLocalLayer(ayarli, START_YEAR);
    const wA = sn(() => dunyaKur(SAYIM_TOHUM, hedef.clubId, { calibration: ayarsiz }));
    const wB = sn(() => dunyaKur(SAYIM_TOHUM, hedef.clubId, { calibration: ayarli }));
    const dA = dizinle(wA.v); const dB = dizinle(wB.v);
    const oyuncular: unknown[] = [];
    let paDegisen = 0;
    const kazanc: number[] = [];
    const kulupAdlari = new Map<string, number>();
    for (const h of [...(cal.adjust?.keys() ?? [])].sort()) {
      const key = paketAnahtar.get(h) ?? '';
      const a = key === '' ? undefined : dA.get(key); const b = key === '' ? undefined : dB.get(key);
      if (!a || !b) { oyuncular.push({ h, dunyada: false }); continue; }
      const paFark = b.p.pa - a.p.pa;
      if (paFark !== 0) paDegisen++;
      kazanc.push(b.p.ca - a.p.ca);
      const kn = b.club ? `${b.club.name} / ${wB.v.nations[b.club.nation]!.code}` : '-';
      kulupAdlari.set(kn, (kulupAdlari.get(kn) ?? 0) + 1);
      oyuncular.push({ h, kulup: kn, caOnce: a.p.ca, caSonra: b.p.ca, paOnce: a.p.pa, paSonra: b.p.pa, artanOzellik: ATTR_KEYS.filter((_, i) => a.p.attrs[i] !== b.p.attrs[i]).length, ilk11deMi: null });
    }
    // Hedef kulübün ilk 11'i (oyunun kendi YZ seçimi) ve en yüksek 11 CA ortalaması: ayarsız ↔ ayarlı.
    const sira = (g: GameState, clubId: number) => {
      const c = g.clubs[clubId]!;
      const lig = g.comps[c.comp]!;
      const guc = lig.clubs.map((id) => ({ id, v: ilk11Ca(g, id) })).sort((x, y) => y.v - x.v || x.id - y.id);
      const dunya = g.clubs.map((k) => ({ id: k.id, v: ilk11Ca(g, k.id) })).sort((x, y) => y.v - x.v || x.id - y.id);
      return { lig: guc.findIndex((x) => x.id === clubId) + 1, ligKulup: guc.length, dunya: dunya.findIndex((x) => x.id === clubId) + 1, dunyaKulup: dunya.length, ligAd: lig.name };
    };
    const kulupOlcum = (g: GameState) => ({ ilk11: ilk11Ca(g, hedef.clubId), en11: en11Ca(g, hedef.clubId), sira: sira(g, hedef.clubId) });
    const ligTop = (g: GameState) => g.comps[g.clubs[hedef.clubId]!.comp]!.clubs.map((id) => ({ id, v: ilk11Ca(g, id) })).sort((x, y) => y.v - x.v).slice(0, 4).map((x) => ({ benKendim: x.id === hedef.clubId, ilk11: x.v }));
    const katmansiz = kip === 'temmuz-2026' ? dunyaKur(SAYIM_TOHUM, hedef.clubId, { calibration: null }) : dunyaKur(SAYIM_TOHUM, hedef.clubId, { calibration: bosKatman(ayarsiz, kip) });
    const ayarlanmisKulupler = [...kulupAdlari.keys()];
    // Ayarlı oyuncuların bulunduğu her kulüp için de ölç (temmuz kipinde oyuncular başka kulüplerde olabilir).
    const kulupBazli: Record<string, unknown> = {};
    const idOf = (g: GameState, kn: string) => g.clubs.find((c) => `${c.name} / ${g.nations[c.nation]!.code}` === kn)?.id;
    for (const kn of ayarlanmisKulupler) {
      const id = idOf(wB.v, kn);
      if (id === undefined) continue;
      kulupBazli[kn] = { ayarsiz: { ilk11: ilk11Ca(wA.v, id), en11: en11Ca(wA.v, id), sira: sira(wA.v, id) }, ayarli: { ilk11: ilk11Ca(wB.v, id), en11: en11Ca(wB.v, id), sira: sira(wB.v, id) } };
    }
    const sonuc = {
      kip, hedefKulup: hedef, ayarKaydi: cal.adjust?.size ?? 0, ayarliOyuncuDunyada: kazanc.length, paDegisen, caKazancOrt: ort(kazanc), caKazanclar: kazanc,
      ayarliOyuncuKulupleri: Object.fromEntries(kulupAdlari), hedefKulupKatmansiz: kulupOlcum(katmansiz), hedefKulupAyarsiz: kulupOlcum(wA.v), hedefKulupAyarli: kulupOlcum(wB.v), ligIlk4: { katmansiz: ligTop(katmansiz), ayarsiz: ligTop(wA.v), ayarli: ligTop(wB.v) }, kulupBazli, oyuncular,
      ayarliOyuncuHedefKulupte: [...(cal.adjust?.keys() ?? [])].filter((h) => { const key = paketAnahtar.get(h) ?? ''; return dB.get(key)?.club?.id === hedef.clubId; }).length,
      dunyaKurSn: wA.sn + wB.sn,
    };
    yaz(`ayar-${kip}.json`, sonuc);
    console.log(`AYAR ${kip}: ${JSON.stringify({ ...sonuc, oyuncular: undefined, caKazanclar: undefined })}`);
    expect(paDegisen).toBe(0);
    void clubKey;
  }, 3_600_000);
});

// ---------------------------------------------------------------------------------------------------------------------------------
// 3) Çok sezonlu koşu

interface SezonOlcum {
  sezon: number; nanSayisi: number; tamSayiIhlali: number; tamAlan: Record<string, number>; sinif: Record<string, unknown>; kadroMin: number; kadroMax: number; kadroSinirDisi: number; kalecisiz: number; dizilisEksik: number;
  tamamlanmayanFikstur: number; sampiyonsuzKupa: number; kupaSayisi: number; ligSayisi: number;
  transferSezon: number; kiralikSezon: number; kulupBasinaEnCok: number; kulupBasinaOrt: number;
  deger: { genc: number; yasli: number; gencN: number; yasliN: number; mevki: Record<string, number> };
  bakiye: { negatif: number; enZengin: number; enYoksul: number; medyan: number; toplam: number };
  dizilis: { farkliFormasyon: number; enSikPay: number; farkliTaktikImzasi: number; kulup: number };
  serbest: number; altyapi: { u19Ort: number; terfi: number };
  kayit: { esit: boolean; bayt: number; sn: number };
  problems: string[];
}

function sezonOlc(g: GameState): Omit<SezonOlcum, 'sezon' | 'kayit' | 'problems' | 'transferSezon' | 'kiralikSezon' | 'serbest' | 'altyapi'> & { kulupBasi: Map<number, number> } {
  let nan = 0; let tam = 0;
  const tamAlan: Record<string, number> = {};
  const kontrol = (v: unknown, tamSayi: boolean, ad: string) => {
    if (typeof v !== 'number' || !Number.isFinite(v)) nan++;
    else if (tamSayi && !Number.isInteger(v)) { tam++; tamAlan[ad] = (tamAlan[ad] ?? 0) + 1; }
  };
  for (const p of g.players) {
    kontrol(p.ca, true, 'ca'); kontrol(p.pa, true, 'pa'); kontrol(p.value, true, 'value'); kontrol(p.morale, false, 'morale');
    for (const a of p.attrs) kontrol(a, true, 'attrs');
    if (p.contract) { kontrol(p.contract.wage, true, 'contract.wage'); kontrol(p.contract.end, true, 'contract.end'); }
  }
  for (const c of g.clubs) { kontrol(c.fin.balance, true, 'fin.balance'); kontrol(c.fin.debt, true, 'fin.debt'); for (const l of c.fin.ledger) kontrol(l, true, 'fin.ledger'); }
  const gkMi = (p: Player) => POS_LINE[bestPosition(p.attrs, p.pos)] === 0;
  // `players` dizisi kimlikle indekslenmez (emekli olanlar çıkar): kimlik tablosu.
  const byId = new Map<number, Player>();
  for (const p of g.players) byId.set(p.id, p);
  const hafif = new Set(g.world.light);
  const bg = new Set(g.world.background);
  const sinif = { oynanan: { kulup: 0, kalecisiz: 0, dizilisEksik: 0, kadroSinirDisi: 0, kadroMin: Infinity, kadroMax: 0 }, hafif: { kulup: 0, kalecisiz: 0, dizilisEksik: 0, kadroSinirDisi: 0, kadroMin: Infinity, kadroMax: 0 } };
  for (const c of g.clubs) {
    const o = hafif.has(c.nation) || bg.has(c.nation) ? sinif.hafif : sinif.oynanan;
    const oy = c.squad.map((id) => byId.get(id)).filter((p): p is Player => p !== undefined);
    o.kulup++;
    o.kadroMin = Math.min(o.kadroMin, oy.length); o.kadroMax = Math.max(o.kadroMax, oy.length);
    if (oy.length < 18 || oy.length > 40) o.kadroSinirDisi++;
    if (!oy.some(gkMi)) o.kalecisiz++;
    const ids = c.tactic.slots.map((x) => x.player);
    if (ids.length !== 11 || ids.some((x) => x === null) || new Set(ids).size !== 11) o.dizilisEksik++;
  }
  const kalecisiz = sinif.oynanan.kalecisiz + sinif.hafif.kalecisiz;
  const dizilisEksik = sinif.oynanan.dizilisEksik + sinif.hafif.dizilisEksik;
  const kadroSinirDisi = sinif.oynanan.kadroSinirDisi + sinif.hafif.kadroSinirDisi;
  const kadroMin = Math.min(sinif.oynanan.kadroMin, sinif.hafif.kadroMin);
  const kadroMax = Math.max(sinif.oynanan.kadroMax, sinif.hafif.kadroMax);
  const lig = g.comps.filter((c) => c.kind === 'league');
  const tamam = g.fixtures.filter((x) => !x.played).length;
  const kupalar = g.cups;
  const sampiyonsuz = kupalar.filter((c) => !(c.winner >= 0)).length;
  // Transfer / kiralık kulüp başına (bu sezonun geçmişi)
  const kulupBasi = new Map<number, number>();
  for (const t of g.transfers.history) {
    if (t.kind !== 'transfer' && t.kind !== 'free' && t.kind !== 'loan') continue;
    for (const id of new Set([t.from, t.to])) if (id !== null) kulupBasi.set(id, (kulupBasi.get(id) ?? 0) + 1);
  }
  // Piyasa değeri medyanları: genç ≤21 ve PA üst çeyrek ↔ yaşlı ≥31 ve CA alt yarı; mevki satırı (ortalama CA ≥ …): mevki başına medyan değer.
  const imzali = g.players.filter((p) => p.clubId !== null);
  const paEsik = yuzdelik(imzali.map((p) => p.pa), 0.75);
  const caMed = yuzdelik(imzali.map((p) => p.ca), 0.5);
  const genc = imzali.filter((p) => ageOn(p.birth, g.today) <= 21 && p.pa >= paEsik).map((p) => p.value);
  const yasli = imzali.filter((p) => ageOn(p.birth, g.today) >= 31 && p.ca <= caMed).map((p) => p.value);
  const mevki: Record<string, number> = {};
  for (const hat of [0, 1, 2, 3]) mevki[`hat${hat}`] = yuzdelik(imzali.filter((p) => POS_LINE[bestPosition(p.attrs, p.pos)] === hat && p.ca >= caMed).map((p) => p.value), 0.5);
  const bak = g.clubs.map((c) => c.fin.balance).sort((a, b) => a - b);
  const formasyon = new Map<number, number>();
  const imza = new Set<string>();
  for (const c of g.clubs) {
    formasyon.set(c.tactic.formation, (formasyon.get(c.tactic.formation) ?? 0) + 1);
    const t = c.tactic;
    imza.add([t.formation, t.variant, t.plan, t.mentality, t.tempo, t.width, t.pressing, t.defLine, t.passing, t.focus].join('.'));
  }
  const enSik = Math.max(...formasyon.values());
  return {
    nanSayisi: nan, tamSayiIhlali: tam, tamAlan, sinif, kadroMin, kadroMax, kadroSinirDisi, kalecisiz, dizilisEksik, tamamlanmayanFikstur: tamam, sampiyonsuzKupa: sampiyonsuz, kupaSayisi: kupalar.length, ligSayisi: lig.length,
    kulupBasinaEnCok: Math.max(0, ...kulupBasi.values()), kulupBasinaOrt: ort([...g.clubs.map((c) => kulupBasi.get(c.id) ?? 0)]),
    deger: { genc: yuzdelik(genc, 0.5), yasli: yuzdelik(yasli, 0.5), gencN: genc.length, yasliN: yasli.length, mevki },
    bakiye: { negatif: bak.filter((b) => b < 0).length, enZengin: bak[bak.length - 1]!, enYoksul: bak[0]!, medyan: yuzdelik(bak, 0.5), toplam: bak.reduce((s, b) => s + b, 0) },
    dizilis: { farkliFormasyon: formasyon.size, enSikPay: enSik / g.clubs.length, farkliTaktikImzasi: imza.size, kulup: g.clubs.length },
    kulupBasi,
  };
}

describe.skipIf(!var_('sezon'))('gerçek katman: çok sezonlu koşu', () => {
  const kombinasyon = kipListesi.flatMap((kip) => tohumlar.map((tohum) => ({ kip, tohum })));
  it.each(kombinasyon)('$kip $tohum', ({ kip, tohum }) => {
    const hedef = hedefKulup(tohum);
    const katman = kip === 'yok' ? null : katmanHazirla(girdi!, kip as Kip, true);
    const d = varsayilanDunya(tohum, hedef.clubId);
    // Harness `createGame({ seed, managerName, clubId, ...world })` çağırır: katman ve takvim `world` ile geçer.
    const dunya = { nations: d.nations, active: d.active, light: d.light, ...(katman === null ? {} : { calibration: katman }), ...(takvim ? { realCalendar: true } : {}) } as { nations: number[] };
    const olcumler: SezonOlcum[] = [];
    const t0 = Date.now();
    const run = simulateSeasons(tohum, sezonSayisi, hedef.clubId, true, dunya, {
      onSeasonEnd: (g) => {
        const o = sezonOlc(g);
        const tr = g.transfers.history.filter((t) => t.kind === 'transfer' || t.kind === 'free').length;
        const kr = g.transfers.history.filter((t) => t.kind === 'loan').length;
        const serbest = g.players.filter((p) => p.clubId === null);
        const ts = Date.now();
        const h1 = hashGame(g);
        const ser = serializeGame(g);
        const g2 = deserializeGame(ser);
        const h2 = hashGame(g2);
        const kayitSn = (Date.now() - ts) / 1000;
        const { kulupBasi, ...rest } = o;
        void kulupBasi;
        olcumler.push({
          ...rest, sezon: g.season, transferSezon: tr, kiralikSezon: kr, serbest: serbest.length,
          altyapi: { u19Ort: ort(g.clubs.map((c) => c.u19.length)), terfi: g.transfers.history.filter((t) => t.kind === 'youth').length },
          kayit: { esit: h1 === h2, bayt: 0, sn: kayitSn }, problems: stateProblems(g, 3),
        });
      },
    });
    const toplamSn = (Date.now() - t0) / 1000;
    const kayitBayt = saveSizeBytes(run.game);
    if (olcumler.length > 0) olcumler[olcumler.length - 1]!.kayit.bayt = kayitBayt;
    const tt = run.totals;
    const sonuc = {
      kip, tohum, sezonSayisi, hedefKulup: hedef, takvim, toplamSn, simSn: run.elapsedMs / 1000, hafta: run.weeks, enYavasHaftaMs: run.slowestWeekMs, enYavasNormalHaftaMs: run.slowestNormalWeekMs,
      devirHaftaMs: run.rolloverWeekMs, ortHaftaMs: run.elapsedMs / Math.max(1, run.weeks), kayitBayt,
      toplamlar: { mac: tt.matches, golMac: tt.goals / Math.max(1, tt.matches), beraberlik: tt.draw / Math.max(1, tt.matches), evSahibi: tt.home / Math.max(1, tt.matches), deplasman: tt.away / Math.max(1, tt.matches), golsuz: tt.nilNil / Math.max(1, tt.matches), kirmizi: tt.reds / Math.max(1, tt.matches), sari: tt.yellows / Math.max(1, tt.matches) },
      anlik: run.seasons.map((s) => ({ sezon: s.season, hash: s.hash, sampiyonPpg: s.championPpg, sonPpg: s.bottomPpg, golKrali: s.topScorer, korelasyon: s.strengthCorrelation, ortCa: s.avgCa, ortYas: s.avgAge, kadroMin: s.squadMin, kadroMax: s.squadMax, maasGelir: s.wageToIncome, degerMedyan: s.valueMedian, iflas: s.bankrupt, oyuncu: s.players, serbest: s.freeAgents, transfer: s.transfers, kiralik: s.loans, genc: s.youthPromoted, u19: s.u19Size, u19Ca: s.u19Ca, menajerDegisim: s.managerChanges, moralOrt: s.moraleAvg, kovuldu: s.userFired, hizliGol: s.quickGoals, hizliEv: s.quickHome, sorun: s.problems })),
      baslangic: run.start,
      olcumler,
    };
    yaz(`sezon-${kip}-${tohum}${takvim ? "-takvim" : ""}.json`, sonuc);
    console.log(`SEZON ${kip} ${tohum}: ${sezonSayisi} sezon ${toplamSn.toFixed(0)} sn, gol/maç ${f(sonuc.toplamlar.golMac)}, beraberlik ${f(sonuc.toplamlar.beraberlik)}, ev ${f(sonuc.toplamlar.evSahibi)}, kayıt ${(kayitBayt / 1e6).toFixed(1)} MB, sorun ${olcumler.flatMap((x) => x.problems).length}, nan ${olcumler.reduce((s, x) => s + x.nanSayisi, 0)}`);
    expect(olcumler.length).toBe(sezonSayisi);
    // Sert değişmezler (ölçüm raporuna ek): NaN yok, bütünlük sorunu yok, kalecisiz/sınır dışı kadro yok, kayıt gidiş-dönüş özeti eşit, tamamlanan yarışmalar.
    for (const o of olcumler) {
      expect(o.nanSayisi).toBe(0);
      expect(o.problems).toEqual([]);
      expect(o.kalecisiz).toBe(0);
      expect(o.kadroSinirDisi).toBe(0);
      expect(o.kayit.esit).toBe(true);
      expect(o.tamamlanmayanFikstur).toBe(0);
      expect(o.sampiyonsuzKupa).toBe(0);
      expect(Object.keys(o.tamAlan).filter((k) => k !== 'pa')).toEqual([]); // PA hariç para/özellik alanları tam sayı (PA kesirli: bkz. rapor)
    }
    expect(kayitBayt).toBeLessThan(20_000_000);
  }, 7_200_000);
});

// ---------------------------------------------------------------------------------------------------------------------------------
// 4) Maç başına 11'er oyuncu (tek sezon; harness'ın onMatch'i dışa açık olmadığından kendi döngüsüyle)

describe.skipIf(!var_('mac'))('gerçek katman: maç başına 11 oyuncu', () => {
  it.each(kipListesi)('%s', (kip) => {
    const tohum = tohumlar[0]!;
    const hedef = hedefKulup(tohum);
    const katman = kip === 'yok' ? null : katmanHazirla(girdi!, kip as Kip, true);
    const g = dunyaKur(tohum, hedef.clubId, { calibration: katman });
    const sayac = { mac: 0, baslangicEksik: 0, kopyaOyuncu: 0, kulupDisi: 0, tamam: 0 };
    const ornek: string[] = [];
    const bit = g.today + 365;
    while (g.today < bit) {
      const r = advance(g, {
        maxDays: 1,
        onMatch: (ms) => {
          sayac.mac++;
          let eksik = false;
          for (const side of [0, 1]) {
            const ilk = ms.players.filter((p) => p.side === side && p.onAt === 0);
            if (ilk.length !== 11) eksik = true;
            if (new Set(ilk.map((p) => p.id)).size !== ilk.length) sayac.kopyaOyuncu++;
          }
          if (new Set(ms.players.map((p) => p.id)).size !== ms.players.length) sayac.kopyaOyuncu++;
          if (eksik) { sayac.baslangicEksik++; if (ornek.length < 3) ornek.push(`maç ${ms.fixture} kulüpler ${ms.clubs.join('-')} gün ${g.today}`); }
        },
      });
      if (r.stop === 'match') { autoPickUserLineup(g); finishUserMatch(g); } else if (r.stop === 'seasonEnd') acknowledgeSeasonEnd(g);
      else if (r.stop === 'fired') takeJob(g, g.user.offers[0]!);
      else if (r.daysAdvanced === 0) break;
    }
    sayac.tamam = sayac.mac - sayac.baslangicEksik;
    yaz(`mac-${kip}.json`, { kip, tohum, ...sayac, ornek, problems: stateProblems(g, 5) });
    console.log(`MAC ${kip}: ${JSON.stringify({ ...sayac, ornek })}`);
    expect(sayac.mac).toBeGreaterThan(300);
  }, 3_600_000);
});
