// Tarihli AYRILIŞ / GELİŞ kaynak denetimi (SIFIR sorgu; yalnız diskteki ham veri + oyun-paketi.json + esleme.json).
//
// Soru: oyuncunun 1 Temmuz'dan SONRA tarihli ayrılışı (ya da gelişi) gerçekten var mı, kaynağı ne, hangi ham kayda dayanıyor, güncel kadro ve geçmiş sezon
// satırlarıyla tutarlı mı? Her olay için tek bir kanıt satırı üretilir. Oyun bu tarihleri İŞLEMEZ (paketteki `left` yalnız bilgidir; bkz. docs/V41-API-FOOTBALL.md
// "Tarihli ayrılışın yolu"); bu denetim yalnız kulüp güçlendirmesi (kulup-ayari) ve kullanıcının gözle incelemesi içindir.
//
// Kaynaklar (iki bağımsız grup):
//   paket : oyun paketinin kendi tarihli olgusu (`baslangic.ayrilis` / `baslangic.katilis`; kaynak kimliği ile) — dökümde.
//   api   : `transfers` ham kaydı (kaydın DİSKE ALINDIĞI an, kayıt tarihi, tür, giren/çıkan takım kimliği) ve `players/squads` kaydı (güncel kadro, alındığı an).
// Çelişki işaretleri (herhangi biri varsa güven `celiskili`):
//   guncel-kadroda-hala-var        ayrılış tarihi < kadro kaydının alındığı gün, oysa oyuncu ayrıldığı takımın EN YENİ kadro kaydında hâlâ görünüyor
//   guncel-kadroda-yok-gelis       geliş tarihi < kadro kaydının alındığı gün, oysa oyuncu geldiği takımın kadrosunda yok
//   ayni-gun-iki-hedef             aynı gün aynı takımdan iki FARKLI hedefe transfer kaydı
//   iki-yil-ayni-cift              aynı (giren, çıkan, tür) çifti yaklaşık bir yıl arayla iki kez: eski yıla ait kaydın yanlış yıla taşınmış olabileceği
//   paket-api-tarih-farki          paketin tarihi ile transfer kaydının tarihi 45 günden fazla ayrışıyor
//   ayrildiktan-sonra-ayni-takimda-oynadi   ayrılıştan sonra başlayan sezonda ayrıldığı takımda dakikası olan geçmiş sezon satırı
// Güven düzeyleri: dogrulanmis (transfer kaydı + kaydı olaydan SONRA alınmış kadro kaydı birbirini doğruluyor, çelişki yok), celiskili, eski-tarihli
// (çelişki yok ama kanıt olaydan ESKİ: kayıt/kadro olay gününden önce alınmış, doğrulayamaz), tek-kaynak (tek bağımsız kaynak ya da kadro kaydı yok),
// tarih-dogrulanamadi (ayrılış tarihinin düştüğü sezonda ayrıldığı takımda dakika var, ama `players?team=&season=` SEZON TOPLAMIDIR ve maç tarihi taşımaz:
// o dakikalar ayrılıştan önce oynanmış olabilir. Maç tarihli kanıt (diskte `fixtures` + `fixtures/players` ham kaydı) yoksa çelişki SAYILMAZ).
// Çelişki sayılması için: ayrılıştan SONRA başlayan bir sezonda aynı takımda dakika (sezon sınırı tarih kanıtıdır) ya da maç tarihli kanıt.
// Mükerrer transferler (aynı oyuncu + giren + çıkan + tür, ≤ 2 gün fark) kaynakta (`kadro-durumu.mjs yakinIkizleriBirlestir`) tek işleme indirilir; her grup raporlanır.
// Hiçbir kayıt silinmez ya da değiştirilir; çıktıda GERÇEK ad vardır (yalnız yerel `rapor/` klasörü, Git dışı); `ayrilis-denetim.json` ad içermez.

import { Depo } from './depo.mjs';
import { kadroKaynaklariKur, ucretEuro } from './kadro-durumu.mjs';
import { KIP_GUNCEL, KIP_TEMMUZ, kimlikAnahtari, kipEki } from './katman-oku.mjs';
import { csvYaz } from './metin.mjs';
import { atomikYaz, jsonOku, veriKlasoru, yol } from './ortak.mjs';
import { KURGUSAL_COZUCU } from './isim-coz.mjs';
import { cozucuAl, DENETIM_SUTUNLARI, denetimDegerleri, kulupGoster, oyuncuGosterim } from './gosterim-ad.mjs';

export const GUVENLER = ['dogrulanmis', 'tek-kaynak', 'celiskili', 'eski-tarihli', 'tarih-dogrulanamadi'];
export const TARIH_TOLERANSI_GUN = 45;
const SEZON_SONU_PENCERE_GUN = 45;
const YIL_FARKI = [300, 430];

const gunNo = (t) => {
  const v = Date.parse(`${String(t ?? '').slice(0, 10)}T00:00:00Z`);
  return Number.isFinite(v) ? Math.floor(v / 86400000) : null;
};
/** API sezon yılı: Temmuz ve sonrası o yıl başlayan sezondur. */
const sezonOf = (t) => { const y = Number(String(t).slice(0, 4)); const m = Number(String(t).slice(5, 7)); return m >= 7 ? y : y - 1; };

const KIRALIK = /loan/i;
const KIRALIKTAN_DONUS = /back\s*from\s*loan|loan\s*return/i;
const SERBEST = /^\s*free/i;

/** Transfer türü + yön + hedef takım → sınıf. */
export function turSinifi({ yon, tur, karsiTakim, tarihGun, B }) {
  const t = String(tur ?? '');
  if (yon === 'ayrilis') {
    if (KIRALIKTAN_DONUS.test(t)) return 'kiralik-bitisi';
    if (KIRALIK.test(t)) return 'kiralik-giden';
    if (karsiTakim === null || karsiTakim === undefined) return Math.abs(tarihGun - B) <= SEZON_SONU_PENCERE_GUN ? 'sozlesme-bitisi' : 'serbest';
    return 'kalici';
  }
  if (KIRALIKTAN_DONUS.test(t)) return 'gelis-kiralik-donus';
  if (KIRALIK.test(t)) return 'gelis-kiralik';
  if (SERBEST.test(t) || karsiTakim === null || karsiTakim === undefined) return 'gelis-serbest';
  return 'gelis-kalici';
}

const bos = (x) => (x === null || x === undefined ? '' : x);

/**
 * Kanıt satırlarını kurar. Girdiler (hepsi diskten): `dok` (oyun-paketi.json), `esleme` (esleme.json), `depo` (ham kayıtlar).
 * @returns {{ satirlar: object[], ozet: object }}
 */
export function ayrilisKanitlari({ dok, esleme, depo }) {
  const sd = dok.startDay ?? { year: 2026, month: 7, day: 1 };
  const asOf = `${String(sd.year).padStart(4, '0')}-${String(sd.month).padStart(2, '0')}-${String(sd.day).padStart(2, '0')}`;
  const B = gunNo(asOf);
  const kaynak = kadroKaynaklariKur(depo);
  const apiTakimi = new Map((esleme?.kulupler ?? []).map((k) => [k.oyunKulupKey ?? k.oyunKulup, k.apiTakimId ?? null]));
  const apiIdOf = new Map((esleme?.oyuncular ?? []).map((e) => [e.oyunKimlik, e.apiId]));

  // Oyuncu → paket kaydı (kulüp, başlangıç alanı).
  const oyuncular = [];
  for (const n of dok.nations ?? []) for (const l of n.leagues ?? []) for (const c of l.clubs ?? []) {
    const T = apiTakimi.get(c.key ?? c.name) ?? apiTakimi.get(c.name) ?? null;
    for (const p of c.players ?? []) oyuncular.push({ p, kulup: c.name, ulke: n.code, kulupKey: c.key ?? null, T, apiId: apiIdOf.get(p.key) ?? null });
  }

  // Geçmiş sezon satırları (yalnız ilgilenilen oyuncular için; `players` ham kayıtlarından): apiId → [{ takimId, sezon, dk }]
  const ilgili = new Set();
  for (const o of oyuncular) {
    if (o.apiId === null) continue;
    const b = o.p.baslangic;
    const L = kaynak.transfer.get(o.apiId) ?? [];
    if ((b?.ayrilis && b.ayrilis > asOf) || (b?.katilis && b.katilis > asOf) || L.some((t) => t.gun >= B && (t.cikan === o.T || t.giren === o.T))) ilgili.add(o.apiId);
  }
  const gecmis = new Map();
  if (ilgili.size > 0) {
    for (const kay of depo.hamHepsi('players')) {
      for (const e of kay.response ?? []) {
        const id = e.player?.id;
        if (!ilgili.has(id)) continue;
        const l = gecmis.get(id) ?? [];
        for (const s of e.statistics ?? []) {
          const takimId = s.team?.id ?? null;
          const sezon = s.league?.season ?? kay.istek?.params?.season ?? null;
          const dk = Number(s.games?.minutes ?? 0) || 0;
          if (takimId === null || sezon === null) continue;
          l.push({ takimId, sezon: Number(sezon), dk });
        }
        gecmis.set(id, l);
      }
    }
  }
  const gecmisTopla = (id, takimId, sezonKosul) => (gecmis.get(id) ?? []).filter((r) => r.takimId === takimId && sezonKosul(r.sezon)).reduce((s, r) => s + r.dk, 0);

  // Maç tarihli kanıt (varsa): `fixtures` (fikstür kimliği → gün) + `fixtures/players` (maç başına oyuncu dakikası). Yoksa boş: sezon toplamı tarih kanıtı değildir.
  const macKaniti = macTarihliKanit(depo, ilgili);

  const satirlar = [];
  for (const o of oyuncular) {
    const { p, T, apiId } = o;
    const b = p.baslangic ?? null;
    const L = apiId !== null ? kaynak.transfer.get(apiId) ?? [] : [];
    const S = T !== null ? kaynak.kadro.get(T) ?? null : null;
    const olaylar = [];
    // API olayları: T'den çıkış / T'ye giriş, başlangıç gününden itibaren.
    for (const t of L) {
      if (t.gun < B) continue;
      if (T !== null && t.cikan === T) olaylar.push({ yon: 'ayrilis', gun: t.gun, api: t, paket: null });
      else if (T !== null && t.giren === T) olaylar.push({ yon: 'gelis', gun: t.gun, api: t, paket: null });
    }
    // Paket olayları (oyunun paketindeki tarihli olgu): API olayıyla (aynı yön, ≤ 45 gün) eşleşirse birleştirilir.
    const paketOlay = [];
    if (b?.ayrilis && b.ayrilis > asOf) paketOlay.push({ yon: 'ayrilis', gun: gunNo(b.ayrilis), tarih: b.ayrilis, kaynak: b.ayrilisKaynak ?? null });
    if (b?.katilis && b.katilis > asOf) paketOlay.push({ yon: 'gelis', gun: gunNo(b.katilis), tarih: b.katilis, kaynak: b.katilisKaynak ?? null, tahmin: b.katilisTahmin === true });
    for (const po of paketOlay) {
      if (po.gun === null) continue;
      let en = null;
      for (const ao of olaylar) if (ao.yon === po.yon && ao.paket === null && (en === null || Math.abs(ao.gun - po.gun) < Math.abs(en.gun - po.gun))) en = ao;
      if (en && Math.abs(en.gun - po.gun) <= TARIH_TOLERANSI_GUN) en.paket = po;
      else olaylar.push({ yon: po.yon, gun: po.gun, api: null, paket: po });
    }
    // Aynı yönde hem birleşmemiş bir API olayı hem birleşmemiş bir paket olayı varsa (tarihler > TARIH_TOLERANSI_GUN ayrık): ikisi de çelişkili işaretlenir.
    for (const yon of ['ayrilis', 'gelis']) {
      const apiYalniz = olaylar.filter((x) => x.yon === yon && x.api && !x.paket);
      const paketYalniz = olaylar.filter((x) => x.yon === yon && !x.api && x.paket);
      if (apiYalniz.length > 0 && paketYalniz.length > 0) for (const x of [...apiYalniz, ...paketYalniz]) x.tarihFarki = true;
    }
    for (const ol of olaylar) satirlar.push(satirKur({ o, ol, L, S, kaynak, B, gecmis, gecmisTopla, macKaniti }));
  }
  satirlar.sort((a, b) => (a.kulup < b.kulup ? -1 : a.kulup > b.kulup ? 1 : a.tarih < b.tarih ? -1 : a.tarih > b.tarih ? 1 : a.oyunKimlik < b.oyunKimlik ? -1 : 1));

  const say = (f) => satirlar.reduce((m, x) => { const k = f(x); m[k] = (m[k] ?? 0) + 1; return m; }, {});
  const ozet = {
    baslangicGunu: asOf, satir: satirlar.length, ayrilis: satirlar.filter((x) => x.yon === 'ayrilis').length, gelis: satirlar.filter((x) => x.yon === 'gelis').length,
    guvenSayilari: say((x) => x.guven), turSayilari: say((x) => x.tur), kaynakSayilari: say((x) => x.kaynak),
    celiskiSayilari: satirlar.reduce((m, x) => { for (const c of x.celiskiler) m[c] = (m[c] ?? 0) + 1; return m; }, {}),
    mukerrer: mukerrerOzeti(kaynak.mukerrer ?? [], apiIdOf),
    macTarihliKanitOyuncu: macKaniti.size,
    apiEslesmesiOlmayan: satirlar.filter((x) => x.apiId === null).length,
    kadroKaydiOlmayanKulup: [...new Set(satirlar.filter((x) => x.apiTakimId !== null && x.kadroKaydiAlindi === null).map((x) => x.kulup))].length,
  };
  return { satirlar, ozet, mukerrer: mukerrerSatirlari(kaynak.mukerrer ?? [], apiIdOf, oyuncular, kaynak) };
}

function satirKur({ o, ol, L, S, kaynak, B, gecmis, gecmisTopla, macKaniti }) {
  const { p, T, apiId } = o;
  const ayr = ol.yon === 'ayrilis';
  const a = ol.api;
  const tarih = a ? a.tarih : ol.paket.tarih;
  const gun = ol.gun;
  const karsi = a ? (ayr ? a.giren : a.cikan) : null;
  const celiskiler = [];
  const notlar = [];

  // Kadro kaydı (T'nin en yeni kaydı) ve olay gününe göre konumu.
  const kadroAlindi = S?.alindi ?? null;
  const kadroGun = kadroAlindi ? gunNo(String(kadroAlindi).slice(0, 10)) : null;
  const kadroSonra = S !== null && kadroGun !== null && kadroGun > gun; // kayıt olaydan en az bir gün SONRA alınmış: olayı doğrulayabilir (aynı gün alınan kayıt olaydan önceki durumu gösterebilir)
  const kadroda = apiId !== null && S ? S.oyuncular.has(apiId) : null;
  if (kadroSonra && apiId !== null) {
    if (ayr && kadroda === true) celiskiler.push('guncel-kadroda-hala-var');
    if (!ayr && kadroda === false) celiskiler.push('guncel-kadroda-yok-gelis');
  }
  // Hedef takımın kadrosu (yalnız bilgi).
  let hedefKadroda = null;
  if (a && karsi !== null && apiId !== null) { const H = kaynak.kadro.get(karsi) ?? null; if (H) hedefKadroda = H.oyuncular.has(apiId); }

  // Transfer kaydı iç tutarlılığı.
  if (a) {
    const ayniGun = L.filter((t) => t.gun === a.gun && t.cikan === a.cikan && t.giren !== a.giren && a.cikan !== null);
    if (ayr && ayniGun.length > 0) celiskiler.push('ayni-gun-iki-hedef');
    for (const t of L) {
      if (t === a || t.giren !== a.giren || t.cikan !== a.cikan || String(t.tur ?? '') !== String(a.tur ?? '')) continue;
      const fark = Math.abs(t.gun - a.gun);
      if (fark >= YIL_FARKI[0] && fark <= YIL_FARKI[1]) { celiskiler.push('iki-yil-ayni-cift'); notlar.push(`aynı çift ${t.tarih} tarihinde de kayıtlı`); break; }
    }
    const alindiGun = a.alindi ? gunNo(String(a.alindi).slice(0, 10)) : null;
    if (alindiGun !== null && alindiGun < gun) notlar.push('transfer-kaydi-olaydan-once-alinmis (gelecek tarihli kayıt)');
  }
  if (ol.tarihFarki === true) celiskiler.push('paket-api-tarih-farki'); // paket tarihi ile API tarihi birleşemeyecek kadar ayrık

  // Geçmiş sezon satırlarıyla tutarlılık.
  let gecmisTutarli = 'n/a';
  let tarihBelirsiz = false;
  let sonGecmisTakim = null;
  if (apiId !== null && T !== null) {
    const ss = sezonOf(tarih);
    if (ayr) {
      // (1) Ayrılıştan SONRA başlayan sezon: sezon sınırı tarih kanıtıdır (sezon yılı ≥ ss+1, ayrılış sezonu başlamadan önce) → çelişki.
      const sonra = gecmisTopla(apiId, T, (s) => s > ss);
      // (2) Ayrılışın düştüğü sezonun TOPLAMI: maç tarihi yok, dakikalar ayrılıştan önce oynanmış olabilir → kabul edilmez; yalnız "tarih doğrulanamadı".
      const icinde = gecmisTopla(apiId, T, (s) => s === ss);
      // (3) Maç tarihli kanıt varsa son söz onundur.
      const mac = macKaniti.get(apiId) ?? null;
      const macSonra = mac ? mac.filter((r) => r.takimId === T && r.gun > gun && r.dk > 0).reduce((t, r) => t + r.dk, 0) : 0;
      const macVar = mac !== null && mac.some((r) => r.takimId === T && sezonOfGun(r.gun) === ss);
      if (sonra > 0) { celiskiler.push('ayrildiktan-sonra-ayni-takimda-oynadi'); gecmisTutarli = 'hayir'; notlar.push(`${ss + 1}+ sezonlarında (ayrılıştan sonra başlayan sezon) ayrıldığı takımda ${sonra} dk`); }
      else if (macSonra > 0) { celiskiler.push('ayrildiktan-sonra-ayni-takimda-oynadi'); gecmisTutarli = 'hayir'; notlar.push(`maç tarihli kayıt: ayrılıştan sonra ayrıldığı takımda ${macSonra} dk`); }
      else if (icinde > 0 && !macVar) { tarihBelirsiz = true; gecmisTutarli = 'tarih-dogrulanamadi'; notlar.push(`ayrılış sezonu (${ss}) toplamı ${icinde} dk ayrıldığı takımda: sezon toplamı maç tarihi taşımaz, ayrılıştan sonra oynanmış kabul edilmedi`); }
      // Ayrılıştan önceki son sezonun takımı (dakikaya göre).
      const onceki = (gecmis.get(apiId) ?? []).filter((r) => r.sezon < ss);
      const enSon = onceki.length ? Math.max(...onceki.map((r) => r.sezon)) : null;
      if (enSon !== null) {
        const tk = new Map();
        for (const r of onceki.filter((x) => x.sezon === enSon)) tk.set(r.takimId, (tk.get(r.takimId) ?? 0) + r.dk);
        sonGecmisTakim = [...tk.entries()].sort((x, y) => y[1] - x[1])[0][0];
        if (gecmisTutarli === 'n/a') gecmisTutarli = sonGecmisTakim === T ? 'evet' : 'belirsiz';
        if (sonGecmisTakim !== T) notlar.push(`son geçmiş sezon (${enSon}) satırı başka takımda (${sonGecmisTakim})`);
      }
    } else {
      const var_ = gecmisTopla(apiId, T, (s) => s >= ss);
      gecmisTutarli = var_ > 0 ? 'evet' : 'n/a';
    }
  }

  // Güven.
  const apiVar = a !== null;
  let guven;
  if (celiskiler.length > 0) guven = 'celiskili';
  else if (tarihBelirsiz) guven = 'tarih-dogrulanamadi';
  else if (apiVar && kadroSonra && (ayr ? kadroda === false : kadroda === true)) guven = 'dogrulanmis';
  else if (apiVar && S !== null && kadroGun !== null && kadroGun <= gun) guven = 'eski-tarihli';
  else guven = 'tek-kaynak';
  if (guven === 'tek-kaynak') {
    if (!apiVar) notlar.push('api-transfer-kaydi-yok: yalnız paket tarihi');
    else if (S === null) notlar.push('kadro-kaydi-yok');
    else if (apiId === null) notlar.push('oyuncu-api-eslesmesi-yok');
  }
  if (apiId === null) notlar.push('oyuncu-api-eslesmesi-yok');
  const kaynakAd = apiVar && ol.paket ? 'paket+api' : apiVar ? 'api' : 'paket';
  const tur = a ? turSinifi({ yon: ol.yon, tur: a.tur, karsiTakim: karsi, tarihGun: gun, B }) : ayr ? 'belirsiz' : 'gelis-belirsiz';
  return {
    anahtar: kimlikAnahtari(p.key), oyunKimlik: p.key, oyunAd: `${p.first ?? ''} ${p.last ?? ''}`.trim(), kulup: o.kulup, ulke: o.ulke, apiId, apiTakimId: T,
    yon: ol.yon, tarih, tur, apiTur: a?.tur ?? null, kaynak: kaynakAd,
    apiUcNokta: apiVar ? 'transfers' : null, apiKayitAlindi: a?.alindi ?? null, girenTakim: a?.giren ?? null, cikanTakim: a?.cikan ?? null, girenAd: a?.girenAd ?? null, cikanAd: a?.cikanAd ?? null,
    paketTarih: ol.paket?.tarih ?? null, paketKaynak: ol.paket?.kaynak ?? null,
    kadroKaydiAlindi: kadroAlindi, kadroKaydiKonum: S === null ? 'yok' : kadroSonra ? 'olaydan-sonra' : 'olaydan-once', kadroda, hedefKadroda,
    sonGecmisTakim, gecmisTutarli, celiskiler, notlar, guven, gercekAd: apiId !== null ? kaynak.oyuncuAdlari?.get(apiId) ?? null : null,
  };
}

/** Takvim günü → sezon yılı (Temmuz ve sonrası o yıl başlayan sezon). */
const sezonOfGun = (gun) => sezonOf(new Date(gun * 86400000).toISOString().slice(0, 10));

/**
 * Diskte maç tarihli kanıt varsa onu okur: `fixtures` ham kayıtları (response[].fixture.{id,date}) ve `fixtures/players` (istek parametresi `fixture`, response[].{team.id,
 * players[].{player.id, statistics[].games.minutes}}). Dönüş: oyuncu → [{ takimId, gun, dk }] (yalnız `ilgili` oyuncular). Uç noktalar yoksa boş harita.
 */
export function macTarihliKanit(depo, ilgili) {
  const out = new Map();
  let kayitlar;
  try { kayitlar = depo.hamHepsi('fixtures/players'); } catch { kayitlar = []; }
  if (kayitlar.length === 0) return out;
  const gunler = new Map();
  let fiks;
  try { fiks = depo.hamHepsi('fixtures'); } catch { fiks = []; }
  for (const kay of fiks) for (const f of kay.response ?? []) { const g = gunNo(f.fixture?.date); if (f.fixture?.id !== undefined && g !== null) gunler.set(Number(f.fixture.id), g); }
  for (const kay of kayitlar) {
    const fid = Number(kay.istek?.params?.fixture);
    const gun = gunler.get(fid);
    if (gun === undefined) continue;
    for (const t of kay.response ?? []) {
      for (const e of t.players ?? []) {
        const id = e.player?.id;
        if (!ilgili.has(id)) continue;
        const dk = Number(e.statistics?.[0]?.games?.minutes ?? 0) || 0;
        const l = out.get(id) ?? [];
        l.push({ takimId: t.team?.id ?? null, gun, dk });
        out.set(id, l);
      }
    }
  }
  return out;
}

/** Ad içermeyen mükerrer özeti. */
function mukerrerOzeti(gruplar, apiIdOf) {
  const eslesen = new Set([...apiIdOf.values()]);
  const neden = {};
  let kayit = 0;
  for (const g of gruplar) { kayit += g.kayit; neden[g.neden] = (neden[g.neden] ?? 0) + 1; }
  return { grup: gruplar.length, birlesenKayit: kayit, kalanKayit: gruplar.length, oyunOyuncusuGrup: gruplar.filter((g) => eslesen.has(g.oyuncu)).length, nedenSayilari: neden };
}

/** Mükerrer grup satırları (yerel CSV: gerçek ad; JSON: yalnız oyun anahtarı). */
function mukerrerSatirlari(gruplar, apiIdOf, oyuncular, kaynak) {
  const anahtarOf = new Map();
  for (const o of oyuncular) if (o.apiId !== null) anahtarOf.set(o.apiId, { anahtar: kimlikAnahtari(o.p.key), oyunKimlik: o.p.key, ad: `${o.p.first ?? ''} ${o.p.last ?? ''}`.trim() });
  return gruplar.map((g) => ({
    anahtar: anahtarOf.get(g.oyuncu)?.anahtar ?? null, oyunKimlik: anahtarOf.get(g.oyuncu)?.oyunKimlik ?? null, oyunAd: anahtarOf.get(g.oyuncu)?.ad ?? null, gercekAd: kaynak.oyuncuAdlari?.get(g.oyuncu) ?? null, apiId: g.oyuncu,
    tur: g.tur, giren: g.giren, cikan: g.cikan, kayit: g.kayit, secilen: g.secilen, atilan: g.atilan, neden: g.neden,
  }));
}

const KOLON = ['anahtar', 'oyuncu', 'oyuncu_gercek_ad', 'api_id', 'kulup', 'yon', 'olay_tarihi', 'tur', 'api_tur', 'kaynak', 'api_uc_nokta', 'api_kayit_alindi', 'transfer_giren_takim', 'transfer_cikan_takim', 'giren_takim_adi', 'cikan_takim_adi', 'paket_tarih', 'paket_kaynak', 'kadro_kaydi_alindi', 'kadro_kaydi_konumu', 'oyuncu_kadroda', 'hedef_kadroda', 'son_gecmis_sezon_takimi', 'gecmis_sezon_tutarli', 'celiskiler', 'notlar', 'guven'];
const csvGuv = (v) => { const s = v === null || v === undefined ? '' : String(v); return /^[=+\-@\t\r]/.test(s) ? `'${s}` : s; };
const evetHayir = (v) => (v === null || v === undefined ? '' : v ? 'evet' : 'hayir');

/** Gösterim (V8.1): oyuncu adı ve kulüp çözümleyiciden; kurgusal ad/paket kimliği/ad kaynağı yalnız denetim sütunlarında. Saklanan satır değişmez. */
const gosterim = (x, isim) => {
  const o = oyuncuGosterim(isim, x.oyunKimlik, x.oyunAd);
  return { ad: o.ad, kulup: kulupGoster(isim, x.ulke, x.kulup), denetim: denetimDegerleri(o) };
};

export function ayrilisCsv(satirlar, { guncel = false, isim = KURGUSAL_COZUCU } = {}) {
  const l = satirlar.map((x) => { const d = gosterim(x, isim); return [x.anahtar, d.ad, x.gercekAd, x.apiId, d.kulup, x.yon, x.tarih, x.tur, x.apiTur, x.kaynak, x.apiUcNokta, x.apiKayitAlindi, x.girenTakim, x.cikanTakim, x.girenAd, x.cikanAd, x.paketTarih, x.paketKaynak, x.kadroKaydiAlindi, x.kadroKaydiKonum, evetHayir(x.kadroda), evetHayir(x.hedefKadroda), x.sonGecmisTakim, x.gecmisTutarli, x.celiskiler.join(' '), x.notlar.join('; '), x.guven].concat(guncel ? [x.guncelKadroDurumu ?? ''] : [], d.denetim, [x.kulup]).map((v) => csvGuv(bos(v))); });
  return csvYaz([[...KOLON, ...(guncel ? ['guncel_kadro_durumu'] : []), ...DENETIM_SUTUNLARI, 'kurgusal_kulup'], ...l]);
}

/** Ad İÇERMEYEN makine okunur özet (kulup-ayari bunu okur). */
export function ayrilisJson(r) {
  return {
    surum: 1, tur: 'ayrilis-denetimi', baslangicGunu: r.ozet.baslangicGunu, ozet: r.ozet,
    mukerrer: r.ozet.mukerrer,
    // Birleşen grupların ad içermeyen dökümü (yalnız oyundaki oyuncular; API kimliği yok): seçilen tarih ve atılan tarihler.
    mukerrerGruplar: (r.mukerrer ?? []).filter((g) => g.anahtar !== null).map((g) => ({ anahtar: g.anahtar, tur: g.tur, kayit: g.kayit, secilen: g.secilen, atilan: g.atilan, neden: g.neden })),
    satirlar: r.satirlar.map((x) => ({ anahtar: x.anahtar, oyunKimlik: x.oyunKimlik, kulup: x.kulup, yon: x.yon, tarih: x.tarih, tur: x.tur, kaynak: x.kaynak, guven: x.guven, celiskiler: x.celiskiler })),
  };
}

const MUKERRER_KOLON = ['anahtar', 'oyuncu', 'oyuncu_gercek_ad', 'api_id', 'api_tur', 'giren_takim', 'cikan_takim', 'birlesen_kayit', 'secilen_tarih', 'atilan_tarihler', 'secim_nedeni', ...DENETIM_SUTUNLARI];
export function mukerrerCsv(grup, { isim = KURGUSAL_COZUCU } = {}) {
  return csvYaz([MUKERRER_KOLON, ...grup.map((g) => { const o = oyuncuGosterim(isim, g.oyunKimlik, g.oyunAd ?? ''); return [g.anahtar, o.ad, g.gercekAd, g.apiId, g.tur, g.giren, g.cikan, g.kayit, g.secilen, g.atilan.join(' '), g.neden, ...denetimDegerleri(o)].map((v) => csvGuv(bos(v))); })]);
}

/**
 * Doğrulanmış (güven `dogrulanmis`) ve başlangıçtan SONRA tarihli işlemlerin katman biçimi (`tarihliIslemler`; motor `localCalibration.ts` yalnız bunu okur).
 * Ad ve API kimliği içermez: oyuncu `h…`, kulüp `k…` anahtarı. Kulüp haritasında olmayan takım null (oyun dünyasının dışı ya da serbest). Aynı işlem
 * iki oyun kulübünün satırında geçerse bir kez yazılır. `ucret` yalnız API türünde açık yazılmışsa (ör. "€ 25M"); yoksa alan yok (motor tahmin eder).
 * Kiralık/dönüş/serbest ve kalıcı dışındaki belirsiz sınıflar yazılmaz.
 */
export function katmanIslemleri(r, { kulupHaritasi, baslangicGunu }) {
  const TUR = { kalici: 'kalici', 'gelis-kalici': 'kalici', 'gelis-serbest': 'kalici', 'kiralik-giden': 'kiralik', 'gelis-kiralik': 'kiralik', 'kiralik-bitisi': 'kiralik-donus', 'gelis-kiralik-donus': 'kiralik-donus', 'sozlesme-bitisi': 'serbest', serbest: 'serbest' };
  const kulup = (id) => (id === null || id === undefined ? null : kulupHaritasi.get(id) ?? null);
  const gorulen = new Set();
  const out = [];
  for (const x of r.satirlar) {
    if (x.guven !== 'dogrulanmis' || x.tarih <= baslangicGunu || x.apiId === null) continue;
    const tur = TUR[x.tur];
    if (!tur) continue;
    const cikan = kulup(x.cikanTakim);
    const giren = kulup(x.girenTakim);
    if (cikan === null && giren === null) continue;
    const kayit = { o: x.anahtar, t: x.tarih, tur, cikan, giren, guven: 'dogrulanmis' };
    const ucret = tur === 'kalici' ? ucretEuro(x.apiTur) : null;
    if (ucret !== null) kayit.ucret = ucret;
    const id = `${kayit.o}|${kayit.t}|${tur}|${cikan ?? ''}|${giren ?? ''}`;
    if (gorulen.has(id)) continue;
    gorulen.add(id);
    out.push(kayit);
  }
  out.sort((a, b) => (a.t < b.t ? -1 : a.t > b.t ? 1 : a.o < b.o ? -1 : a.o > b.o ? 1 : 0));
  return out;
}

const h = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/** Rapora gömülecek bölüm (pilot raporu ve bağımsız sayfa). */
export function ayrilisBolumu(r, { tamDosya = 'ayrilis-denetim.html', csvDosya = 'ayrilis-denetim.csv', enCok = 200, isim = KURGUSAL_COZUCU } = {}) {
  if (!r || r.satirlar.length === 0) return '';
  const o = r.ozet;
  const guven = GUVENLER.map((g) => `${g}: <b>${o.guvenSayilari[g] ?? 0}</b>`).join(' · ');
  const gosterilen = r.satirlar.slice(0, enCok);
  const satir = gosterilen.map((x) => { const d = gosterim(x, isim); return `<tr class="g-${h(x.guven)}"><td>${h(d.ad)}<br><small>${h(x.gercekAd ?? '')}</small></td><td>${h(d.kulup)}</td><td>${h(x.yon)}</td><td>${h(x.tarih)}</td><td>${h(x.tur)}${x.apiTur ? `<br><small>${h(x.apiTur)}</small>` : ''}</td><td>${h(x.kaynak)}</td><td><small>${h(x.apiUcNokta ?? '—')} · alındı ${h(x.apiKayitAlindi ?? '—')}<br>giren ${h(bos(x.girenTakim) || '—')} · çıkan ${h(bos(x.cikanTakim) || '—')}${x.paketTarih ? `<br>paket ${h(x.paketTarih)} (${h(x.paketKaynak ?? '—')})` : ''}</small></td><td><small>kayıt ${h(x.kadroKaydiAlindi ?? 'yok')} (${h(x.kadroKaydiKonum)}); oyuncu kadroda: ${h(evetHayir(x.kadroda) || '?')}; geçmiş sezon: ${h(x.gecmisTutarli)}</small></td><td>${h(x.celiskiler.join(', ') || '—')}${x.notlar.length ? `<br><small>${h(x.notlar.join('; '))}</small>` : ''}</td><td><b>${h(x.guven)}</b></td></tr>`; }).join('');
  return `<h2 id="ayrilis-denetim">Tarihli ayrılış / geliş kaynak denetimi (${o.satir} olay)</h2>
<p class="mut">Oyun bu tarihleri İŞLEMEZ: 1 Temmuz başlangıç kadrosundaki oyuncu, sonradan tarihli ayrılışı olsa da oyunda kadroda başlar. Bu tablo her olayın hangi ham kayda dayandığını, güncel kadro kaydı ve geçmiş sezon satırlarıyla tutarlılığını gösterir (sorgusuz, diskteki veriden). Güven: ${guven}. Kulüp güçlendirmesi (menü 14) yalnız <b>dogrulanmis</b> ayrılışı "yakında ayrılacak" sayar; diğerleri güçlendirmeye katılmaz ama ayrılmış da sayılmaz. ${gosterilen.length < r.satirlar.length ? `İlk ${gosterilen.length} olay gösteriliyor. ` : ''}Tam tablo: <a href="${h(tamDosya)}">${h(tamDosya)}</a> · <a href="${h(csvDosya)}">${h(csvDosya)}</a>.</p>
<table><thead><tr><th>Oyuncu</th><th>Kulüp</th><th>Yön</th><th>Tarih</th><th>Tür</th><th>Kaynak</th><th>Ham kayıt</th><th>Kadro / geçmiş sezon</th><th>Çelişki</th><th>Güven</th></tr></thead><tbody>${satir}</tbody></table>`;
}

export function ayrilisHtml(r, { isim = KURGUSAL_COZUCU } = {}) {
  return `<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>Tarihli ayrılış denetimi</title><meta name="viewport" content="width=device-width,initial-scale=1">
<style>body{font:14px/1.45 system-ui,Segoe UI,Arial,sans-serif;margin:16px;color:#1b1f24}table{border-collapse:collapse;width:100%;margin:8px 0}th,td{border-bottom:1px solid #d0d7de;padding:4px 8px;text-align:left;vertical-align:top}th{background:#f3f5f7}.mut{color:#57606a}tr.g-dogrulanmis{background:#e6ffed}tr.g-celiskili{background:#ffebe9}tr.g-eski-tarihli,tr.g-tarih-dogrulanamadi{background:#fff8c5}@media(prefers-color-scheme:dark){body{background:#0f1419;color:#e6edf3}th{background:#18202a}th,td{border-color:#2d3640}.mut{color:#9aa4ae}tr.g-dogrulanmis{background:#12341d}tr.g-celiskili{background:#4a1d1d}tr.g-eski-tarihli,tr.g-tarih-dogrulanamadi{background:#3b3000}}</style></head><body>
<h1>Tarihli ayrılış / geliş kaynak denetimi</h1><p class="mut">Bu dosya GERÇEK adlar içerir; yalnız yerel kullanım içindir, paylaşmayın ve Git'e koymayın.</p>
${r.ozet?.kip === KIP_GUNCEL ? `<p class="mut"><b>Kadro kipi: GÜNCEL.</b> Her olayın bugünkü kadro kaydındaki durumu (${h(Object.entries(r.ozet.guncelKadroSayilari ?? {}).map(([k, v]) => `${k} ${v}`).join(', ') || 'olay yok')}) CSV'deki guncel_kadro_durumu sütunundadır.</p>` : ''}
${ayrilisBolumu(r, { tamDosya: 'ayrilis-denetim.csv', csvDosya: 'ayrilis-denetim.csv', isim })}</body></html>
`;
}

export function ayrilisMetni(r, { isim = KURGUSAL_COZUCU } = {}) {
  const o = r.ozet;
  const L = [`Tarihli ayrılış/geliş denetimi (başlangıç ${o.baslangicGunu}): ${o.satir} olay (${o.ayrilis} ayrılış, ${o.gelis} geliş). SORGU GÖNDERİLMEDİ.`];
  if (o.mukerrer && o.mukerrer.grup > 0) L.push(`Mükerrer transfer: ${o.mukerrer.grup} grup (${o.mukerrer.birlesenKayit} ham kayıt → ${o.mukerrer.kalanKayit} işlem; oyundaki oyuncuda ${o.mukerrer.oyunOyuncusuGrup}); seçim: ${Object.entries(o.mukerrer.nedenSayilari).map(([k, v]) => `${k} ${v}`).join(', ')}. Ayrıntı: ayrilis-mukerrer.csv.`);
  if (o.kip === KIP_GUNCEL) L.push(`Kadro kipi: GÜNCEL. Olayın bugünkü (en yeni) kadro kaydındaki durumu: ${Object.entries(o.guncelKadroSayilari ?? {}).map(([k, v]) => `${k} ${v}`).join(', ') || 'olay yok'}. Dosyalar "-guncel" ekiyle yazıldı; kulüp ayarının okuduğu ayrilis-denetim.json değişmedi.`);
  L.push(`Güven: ${GUVENLER.map((g) => `${g} ${o.guvenSayilari[g] ?? 0}`).join(', ')}.`);
  if (Object.keys(o.celiskiSayilari).length) L.push(`Çelişki işaretleri: ${Object.entries(o.celiskiSayilari).map(([k, v]) => `${k} ${v}`).join(', ')}.`);
  if (o.apiEslesmesiOlmayan) L.push(`${o.apiEslesmesiOlmayan} olay API eşleşmesi olmayan oyuncuya ait (yalnız paket tarihi).`);
  if (o.kadroKaydiOlmayanKulup) L.push(`${o.kadroKaydiOlmayanKulup} kulübün güncel kadro kaydı yok: orada kadro doğrulaması yapılamaz (tek-kaynak).`);
  for (const x of r.satirlar.filter((s) => s.yon === 'ayrilis' && s.guven !== 'dogrulanmis').slice(0, 20)) { const d = gosterim(x, isim); L.push(`  ${x.anahtar} ${d.ad} (${d.kulup}) ${x.tarih} ${x.tur}: ${x.guven}${x.celiskiler.length ? ` [${x.celiskiler.join(', ')}]` : ''}`); }
  return L.join('\n');
}

/**
 * GÜNCEL kadro kipi: her olayın güncel kadro kaydına (`players/squads`, en yeni kayıt) işlenip işlenmediği. Veri kaynağı BAŞLANGIÇ kipiyle aynıdır (ham transfers + squads + paket);
 * fark yalnız sorudur: "bu olay bugünkü kadroda zaten görünüyor mu?". Bu yüzden satırlar ELENMEZ, yalnız sınıflanır:
 *   guncel-kadroya-islenmis   kayıt olaydan sonra alınmış ve oyuncu ayrıldığı takımda yok / geldiği takımda var (olay bugünkü kadroda geçerli)
 *   guncel-kadroda-hala-var   ayrılış olayı, ama oyuncu ayrıldığı takımın en yeni kadro kaydında hâlâ görünüyor (çelişki)
 *   guncel-kadroda-yok        geliş olayı, ama oyuncu geldiği takımın kadro kaydında yok (çelişki)
 *   bekliyor                  kadro kaydı olaydan ÖNCE alınmış: olay henüz kadroya yansımamış olabilir (yakında ayrılacak/gelecek)
 *   kadro-kaydi-yok           kulüp ya da oyuncu için kadro kaydı/eşleşme yok: kadrodan doğrulanamaz
 */
export function guncelKadroDurumu(x) {
  if (x.kadroKaydiKonum === 'yok' || x.kadroda === null || x.kadroda === undefined) return 'kadro-kaydi-yok';
  if (x.kadroKaydiKonum === 'olaydan-once') return 'bekliyor';
  if (x.yon === 'ayrilis') return x.kadroda === false ? 'guncel-kadroya-islenmis' : 'guncel-kadroda-hala-var';
  return x.kadroda === true ? 'guncel-kadroya-islenmis' : 'guncel-kadroda-yok';
}

/** Denetim sonucuna güncel kadro durumunu ekler (yeni nesne; girdi değişmez). */
export function guncelKipUygula(r) {
  const satirlar = r.satirlar.map((x) => ({ ...x, guncelKadroDurumu: guncelKadroDurumu(x) }));
  const sayilar = satirlar.reduce((m, x) => { m[x.guncelKadroDurumu] = (m[x.guncelKadroDurumu] ?? 0) + 1; return m; }, {});
  return { ...r, satirlar, ozet: { ...r.ozet, kip: KIP_GUNCEL, guncelKadroSayilari: sayilar } };
}

/** Komut: diskteki ham veriden denetimi kurar, `rapor/ayrilis-denetim.{csv,html,json}` yazar (güncel kipte `-guncel` ekiyle; kulüp ayarının okuduğu başlangıç dosyası değişmez). Sorgu yok. */
export function ayrilisDenetimiYaz({ env = process.env, kip = KIP_TEMMUZ, isim: isimCozucusu = null } = {}) {
  if (kip !== KIP_TEMMUZ && kip !== KIP_GUNCEL) throw new Error(`Bilinmeyen kadro kipi: ${kip}`);
  const guncel = kip === KIP_GUNCEL;
  const ek = kipEki(kip);
  const klasor = veriKlasoru(env);
  const dok = jsonOku(yol(klasor, 'oyun-paketi.json'), null);
  const esleme = jsonOku(yol(klasor, 'esleme.json'), null);
  if (!dok) throw new Error('Yerel veri yok: oyun-paketi.json gerekli (önce menü 9). Sorgu gönderilmedi.');
  const isim = cozucuAl(isimCozucusu, env); // gerçek isim modu (V8.1): yalnız gösterim; ayrilis-denetim.json (kulup-ayari'nin okuduğu) paket adlarıyla aynı kalır
  const ham = ayrilisKanitlari({ dok, esleme, depo: new Depo(klasor) });
  const r = guncel ? guncelKipUygula(ham) : ham;
  const rapor = yol(klasor, 'rapor');
  atomikYaz(yol(rapor, `ayrilis-denetim${ek}.csv`), ayrilisCsv(r.satirlar, { guncel, isim }));
  atomikYaz(yol(rapor, `ayrilis-denetim${ek}.html`), ayrilisHtml(r, { isim }));
  atomikYaz(yol(rapor, `ayrilis-denetim${ek}.json`), JSON.stringify(guncel ? { ...ayrilisJson(r), kip, guncelKadroSayilari: r.ozet.guncelKadroSayilari } : ayrilisJson(r)));
  atomikYaz(yol(rapor, `ayrilis-mukerrer${ek}.csv`), mukerrerCsv(r.mukerrer ?? [], { isim }));
  return { ...r, kip, csv: yol(rapor, `ayrilis-denetim${ek}.csv`), html: yol(rapor, `ayrilis-denetim${ek}.html`), json: yol(rapor, `ayrilis-denetim${ek}.json`), metin: ayrilisMetni(r, { isim }), esleme: esleme !== null };
}

/** `ayrilis-denetim.json` okur; yoksa null. */
export function ayrilisJsonOku(env = process.env) {
  return jsonOku(yol(veriKlasoru(env), 'rapor', 'ayrilis-denetim.json'), null);
}
