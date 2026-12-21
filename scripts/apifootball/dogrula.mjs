// Lig ve kulüp doğrulama (`cli.mjs dogrula`, menü 2). Lig kademesi KİMLİK BÜYÜKLÜĞÜNE BAKILARAK TAHMİN EDİLMEZ; kanıtla belirlenir:
//   1) ülke: `/leagues?country=` yanıtı; yalnız türü "League" olanlar ve kadın/genç/yedek/kupa adı taşımayanlar aday olur;
//   2) takım kanıtı: aday ligin `/teams?league=&season=` takım listesi, oyun paketindeki o ligin (benzetilmiş adlı) kulüpleriyle bulanık eşleştirilir
//      (normalize ad, jeton örtüşmesi, düzenleme uzaklığı; şehir ek kanıttır);
//   3) kademe: paketin 1. kademe kulüplerinin çoğunu içeren lig 1., 2. kademe kulüplerinin çoğunu içeren lig 2. kademedir (iki kademe farklı lig olmalıdır).
// Sonuç ligler.json'dur: lig başına API kimliği/adı/türü/ülkesi, eşleşen/toplam kulüp, kulüp başına eşleşme (paket kulübü ↔ API takımı, skor) ve
// durum `dogrulandi | supheli | bulunamadi`. Gerçek lig ve kulüp adları yalnız çalışma anında API'den gelir ve Git dışı veri klasöründe kalır.
// Elle düzeltme: ligler-elle.json ({"Ülke": {"1": id, "2": id}}) ve kulupler-elle.json ({"<paket kulüp adı>": apiTakimId}).

import { baglamKur, ilkDurum } from './calistir.mjs';
import { kulupBenzerlik } from './eslestir.mjs';
import { ligAdaylari } from './planlayici.mjs';
import { atomikYaz, benzerlik, jsonOku, normalize, yol } from './ortak.mjs';
import { ULKE_ADI } from './ulkeler.mjs';
import { dogrulamaUlkeleri } from './tahmin.mjs';
import { KURGUSAL_COZUCU } from './isim-coz.mjs';
import { cozucuAl, kulupGoster } from './gosterim-ad.mjs';

/** Eşik gerekçeleri: pakettaki adlar gerçeğinden 1-2 harf farklıdır (CLAUDE.md) → 10 harfli adda 2 harf farkı benzerlik 0,80 verir. */
export const ESIK = {
  kulupKabul: 0.8, // bu ve üstü: tek başına yeterli kulüp kanıtı
  kulupSupheli: 0.62, // bu ile kabul arası: yalnız şehir da uyuyor ve en yakın rakipten ≥ fark kadar öndeyse kabul
  fark: 0.15,
  sehir: 0.85,
  ligDogrulandi: 0.75, // lig: paket kulüplerinin en az %75'i (en az 2 kulüp) güvenle eşleşmeli
  ligSupheli: 0.45,
  enAzTakim: 8, // bir lig adayında en az bu kadar takım olmalı
  erkenDur: 0.85, // aday ligde oran bu ve üstüyse diğer adaylar sorgulanmaz (sorgu tasarrufu)
  enCokAday: 6,
  kupaItibarFark: 150, // komşu iki yarışmanın ortalama oyun itibarı en az bu kadar ayrışmalı (itibar 0-10000 ölçeğinde); aksi halde sınıf kullanıcıya sorulur
  kupaEnAzKulup: 5, // bir UEFA yarışması adayında oyun paketinden en az bu kadar kulüp katılmalı
};

export const DOGRULAMA_SEZONU = 2025;
export const KUPA_SEZONLARI = [2023, 2024, 2025];

/** Pilot: Türkiye 1. kademenin oyun paketindeki en yüksek itibarlı kulüpleri (ad kodda YOKTUR; paket dökümünden kurala göre seçilir). */
export const PILOT = { kod: 'TUR', kademe: 1, kulupSayisi: 4, sezonlar: [2026, 2025, 2024, 2023] };

export const kulupKimlik = (c) => String(c.key ?? c.id ?? c.name);

/** Paket dökümünden doğrulama hedefleri: her lig için paket kulüpleri. Havuz ligi (kademe 0) API'de ülkenin üst ligi olarak aranır. */
export function paketHedefleri(dok, kapsam = 'tum') {
  const ulkeler = dogrulamaUlkeleri(dok, kapsam);
  const izin = new Set(ulkeler.map((u) => u.kod));
  const h = [];
  for (const n of dok?.nations ?? []) {
    if (!izin.has(n.code)) continue;
    for (const l of n.leagues) {
      if (l.tier < 0 || l.tier > 2) continue;
      if (kapsam === 'tur1' && l.tier !== 1) continue;
      h.push({
        anahtar: `${n.code}-${l.tier}`, kod: n.code, ulke: ULKE_ADI[n.code], kademe: l.tier, havuz: l.tier === 0,
        kulupler: (l.clubs ?? []).map((c) => ({ ad: c.name, sehir: c.city ?? null, rep: c.rep ?? null, kimlik: kulupKimlik(c) })),
      });
    }
  }
  return h;
}

/** Pilot kulüpleri: Türkiye 1. kademede itibarı en yüksek N kulüp (eşitlikte ada göre). Elle: pilot-kulupler-elle.json (paket kulüp adları dizisi). */
export function pilotKulupleri(dok, elle = null, sayi = PILOT.kulupSayisi) {
  const lig = dok?.nations?.find((n) => n.code === PILOT.kod)?.leagues?.find((l) => l.tier === PILOT.kademe);
  const hepsi = (lig?.clubs ?? []).map((c) => ({ ad: c.name, sehir: c.city ?? null, rep: c.rep ?? 0, kimlik: kulupKimlik(c) }));
  if (Array.isArray(elle) && elle.length > 0) return elle.map((ad) => hepsi.find((c) => c.ad === ad)).filter(Boolean);
  return hepsi.sort((a, b) => (b.rep - a.rep) || a.ad.localeCompare(b.ad)).slice(0, sayi);
}

const apiTakim = (x) => ({ id: x.team?.id, ad: x.team?.name ?? '', sehir: x.venue?.city ?? null, ulke: x.team?.country ?? null, ulusal: x.team?.national === true });

/**
 * Paket kulüpleri ↔ API takımları: ad benzerliği (+ şehir ek kanıt), her takım en çok bir kulübe (açgözlü, skora göre).
 * @returns Map kimlik → { apiTakimId, apiAd, skor, durum: 'dogrulandi'|'supheli'|'bulunamadi', elle?, enIyi }
 */
export function kulupEsle(kulupler, takimlar, elle = {}) {
  const cift = [];
  for (const k of kulupler) {
    for (const t of takimlar) {
      const ad = kulupBenzerlik(k.ad, t.ad);
      const sh = k.sehir && t.sehir ? benzerlik(normalize(k.sehir), normalize(t.sehir)) : 0;
      cift.push({ k, t, ad, sh, skor: Math.min(1, ad + (sh >= ESIK.sehir && ad >= 0.5 ? 0.05 : 0)) });
    }
  }
  cift.sort((a, b) => b.skor - a.skor || a.t.id - b.t.id);
  const sonuc = new Map();
  const kullanilanT = new Set();
  for (const k of kulupler) {
    const id = elle[k.ad];
    if (Number.isInteger(id)) {
      sonuc.set(k.kimlik, { apiTakimId: id, apiAd: takimlar.find((t) => t.id === id)?.ad ?? null, skor: 1, durum: 'dogrulandi', elle: true });
      kullanilanT.add(id);
    }
  }
  for (const c of cift) {
    if (sonuc.has(c.k.kimlik) || kullanilanT.has(c.t.id)) continue;
    if (c.skor < ESIK.kulupSupheli) continue;
    const rakip = cift.find((x) => x.k === c.k && x.t.id !== c.t.id && !kullanilanT.has(x.t.id));
    const fark = c.skor - (rakip?.skor ?? 0);
    const kesin = c.skor >= ESIK.kulupKabul || (c.sh >= ESIK.sehir && fark >= ESIK.fark);
    sonuc.set(c.k.kimlik, { apiTakimId: c.t.id, apiAd: c.t.ad, skor: Number(c.skor.toFixed(3)), durum: kesin ? 'dogrulandi' : 'supheli' });
    kullanilanT.add(c.t.id);
  }
  for (const k of kulupler) {
    if (sonuc.has(k.kimlik)) continue;
    const en = cift.find((x) => x.k === k);
    sonuc.set(k.kimlik, { apiTakimId: null, apiAd: null, skor: en ? Number(en.skor.toFixed(3)) : 0, durum: 'bulunamadi', enIyi: en ? { apiTakimId: en.t.id, apiAd: en.t.ad } : null });
  }
  return sonuc;
}

/** Eşleşen kulüp sayısından lig durumu (eşik gerekçeleri ESIK'te). */
export function ligDurumu(guvenle, toplam, takimSayisi) {
  if (toplam === 0 || takimSayisi < ESIK.enAzTakim) return 'bulunamadi';
  const oran = guvenle / toplam;
  if (oran >= ESIK.ligDogrulandi && guvenle >= Math.min(2, toplam)) return 'dogrulandi';
  return oran >= ESIK.ligSupheli ? 'supheli' : 'bulunamadi';
}

/** Kapsam puanı: dört sezondan kaçında oyuncu istatistiği + sakatlık kapsamı var (adayları sorgulama SIRASI içindir; kademe kararı DEĞİL). */
export function kapsamPuani(aday) {
  let p = 0;
  for (const s of aday.sezonlar) {
    if (s.yil < 2023 || s.yil > 2026) continue;
    if (s.kapsam?.players === true) p += 2;
    if (s.kapsam?.injuries === true) p += 1;
    if (s.kapsam?.standings === true) p += 1;
  }
  return p;
}

export class DogrulamaDurdu extends Error {
  constructor(neden, ileti) {
    super(neden);
    this.neden = neden;
    this.ileti = ileti;
  }
}

/** Bir isteği (ham dosya varsa sorgusuz) getirir. Durdurucu hatada DogrulamaDurdu fırlatır; erişilemezse null. */
export async function getir(b, endpoint, params, tur) {
  const var_ = b.depo.hamOku(endpoint, params);
  if (var_) return var_;
  for (let i = 0; i < 3; i++) {
    const r = await b.yur.calistir({ endpoint, params, tur });
    if (r.durum === 'tamam') return b.depo.hamOku(endpoint, params);
    if (r.durum === 'dur') throw new DogrulamaDurdu(r.neden, r.ileti);
    if (r.durum === 'erisilemez' || r.durum === 'bekleyen') return null;
  }
  return null;
}

const sezonSec = (aday, tercih = DOGRULAMA_SEZONU) => {
  const yillar = aday.sezonlar.map((s) => s.yil);
  if (yillar.includes(tercih)) return tercih;
  return yillar.includes(tercih + 1) ? tercih + 1 : null;
};

/**
 * Bir ülkenin hedef liglerini (1. ve 2. kademe ya da havuz üst ligi) doğrular. En olası adaydan başlar, güvenli eşleşme bulununca durur.
 * @returns { ligler: [ligKaydi], adaylar }
 */
export async function ulkeDogrula(b, ulkeAdi, hedefler, elleLig = {}, elleKulup = {}, log = () => {}) {
  const lg = await getir(b, 'leagues', { country: ulkeAdi }, 'lig-kapsam');
  const adaylar = ligAdaylari(lg).map((a) => ({ ...a, puan: kapsamPuani(a) }));
  const sirali = adaylar.map((a, i) => ({ a, i })).sort((x, y) => (y.a.puan - x.a.puan) || (x.i - y.i)).map((x) => x.a);
  const degerlendirilen = new Map(); // aday id → { aday, takimlar, sonuclar: Map(hedefAnahtar → {esleme, guvenle, oran}) }
  const elleId = (h) => elleLig?.[ulkeAdi]?.[String(h.havuz ? 1 : h.kademe)];

  const degerlendir = async (a) => {
    if (degerlendirilen.has(a.id)) return degerlendirilen.get(a.id);
    const sezon = sezonSec(a);
    if (sezon === null) { const bos = { aday: a, takimlar: [], sezon: null, sonuclar: new Map() }; degerlendirilen.set(a.id, bos); return bos; }
    const kay = await getir(b, 'teams', { league: a.id, season: sezon }, 'dogrulama-takim');
    const takimlar = (kay?.response ?? []).map(apiTakim).filter((t) => t.id && !t.ulusal);
    const sonuclar = new Map();
    for (const h of hedefler) {
      const esleme = kulupEsle(h.kulupler, takimlar, elleKulup);
      const guvenle = [...esleme.values()].filter((x) => x.durum === 'dogrulandi').length;
      sonuclar.set(h.anahtar, { esleme, guvenle, oran: h.kulupler.length ? guvenle / h.kulupler.length : 0 });
    }
    const d = { aday: a, takimlar, sezon, sonuclar };
    degerlendirilen.set(a.id, d);
    log(`  aday lig ${a.id}: ${takimlar.length} takım${hedefler.map((h) => `; ${h.anahtar} ${sonuclar.get(h.anahtar).guvenle}/${h.kulupler.length}`).join('')}`);
    return d;
  };

  // Elle verilmiş ligler her zaman değerlendirilir (aday listesinde olmasa da kimlikle).
  for (const h of hedefler) {
    const id = elleId(h);
    if (Number.isInteger(id) || /^\d+$/.test(String(id ?? ''))) {
      const a = adaylar.find((x) => x.id === Number(id)) ?? { id: Number(id), ad: null, tur: null, ulke: ulkeAdi, sezonlar: [{ yil: DOGRULAMA_SEZONU, kapsam: null }], puan: 0 };
      await degerlendir(a);
    }
  }
  const serbestHedef = hedefler.filter((h) => elleId(h) === undefined);
  const yeterli = () => serbestHedef.every((h) => {
    const id = bestKimlik(degerlendirilen, h);
    const d = id === null ? null : degerlendirilen.get(id);
    return d !== null && d.takimlar.length >= ESIK.enAzTakim && (d.sonuclar.get(h.anahtar)?.oran ?? 0) >= ESIK.erkenDur;
  }) && ayrik(degerlendirilen, serbestHedef);
  for (const a of sirali.slice(0, ESIK.enCokAday)) {
    if (yeterli()) break;
    await degerlendir(a);
  }

  // Kademe ataması: her hedef için en iyi aday; iki kademe farklı lig olmalı.
  const secim = atama(degerlendirilen, hedefler, elleId);
  const ligler = hedefler.map((h) => {
    const id = secim.get(h.anahtar);
    const d = id !== null && id !== undefined ? degerlendirilen.get(id) : null;
    const s = d?.sonuclar.get(h.anahtar);
    const kulupler = h.kulupler.map((k) => {
      const e = s?.esleme.get(k.kimlik);
      return { paketKulup: k.ad, paketKimlik: k.kimlik, apiTakimId: e?.apiTakimId ?? null, apiAd: e?.apiAd ?? null, skor: e?.skor ?? 0, durum: e?.durum ?? 'bulunamadi', ...(e?.elle ? { elle: true } : {}), ...(e?.enIyi ? { enIyi: e.enIyi } : {}) };
    });
    const elleVar = elleId(h) !== undefined;
    const durum = elleVar && d ? 'dogrulandi' : d ? ligDurumu(s.guvenle, h.kulupler.length, d.takimlar.length) : 'bulunamadi';
    return {
      anahtar: h.anahtar, kod: h.kod, ulke: ulkeAdi, kademe: h.kademe, paketLigi: h.havuz ? 'havuz' : `${h.kademe}. kademe`,
      apiId: d?.aday.id ?? null, apiAd: d?.aday.ad ?? null, tur: d?.aday.tur ?? null, apiUlke: d?.aday.ulke ?? null, sezon: d?.sezon ?? null,
      durum, ...(elleVar ? { elle: true } : {}), eslesen: s?.guvenle ?? 0, toplam: h.kulupler.length, oran: Number((s?.oran ?? 0).toFixed(3)), takimSayisi: d?.takimlar.length ?? 0,
      kulupler,
      gerekce: d ? `${s.guvenle}/${h.kulupler.length} paket kulübü güvenle eşleşti (eşik %${ESIK.ligDogrulandi * 100}); aday lig ${d.takimlar.length} takımlı${elleVar ? '; elle verilen kimlik' : ''}` : 'Hiçbir aday lig paket kulüpleriyle eşleşmedi',
    };
  });
  return { ligler, adaylar: sirali.map((a) => ({ id: a.id, ad: a.ad, eslesen: Object.fromEntries(hedefler.map((h) => [h.anahtar, degerlendirilen.get(a.id)?.sonuclar.get(h.anahtar)?.guvenle ?? null])) })) };
}

function bestKimlik(deg, h) {
  let en = null;
  let enOran = -1;
  for (const [id, d] of deg) {
    const o = d.sonuclar.get(h.anahtar)?.oran ?? -1;
    if (o > enOran) { en = id; enOran = o; }
  }
  return en;
}

/** Hedeflerin en iyi adayları birbirinden farklı mı (iki kademe aynı lige düşmesin)? */
function ayrik(deg, hedefler) {
  const k = hedefler.map((h) => bestKimlik(deg, h));
  return new Set(k).size === k.length;
}

/** Hedef → aday lig kimliği: elle verilen önceliklidir; kalanlar için toplam oranı en yüksek, birbirinden farklı atama (en çok iki hedef: tüm çiftler denenir). */
function atama(deg, hedefler, elleId) {
  const sonuc = new Map();
  const serbest = hedefler.filter((h) => elleId(h) === undefined);
  for (const h of hedefler) if (elleId(h) !== undefined) sonuc.set(h.anahtar, Number(elleId(h)));
  const ids = [...deg.keys()].filter((id) => ![...sonuc.values()].includes(id));
  const oran = (h, id) => (id === null ? 0 : (deg.get(id)?.sonuclar.get(h.anahtar)?.oran ?? 0));
  let en = null;
  let enPuan = -1;
  const dene = (i, secili, puan) => {
    if (i === serbest.length) { if (puan > enPuan) { enPuan = puan; en = [...secili]; } return; }
    for (const id of [...ids, null]) {
      if (id !== null && secili.includes(id)) continue;
      dene(i + 1, [...secili, id], puan + oran(serbest[i], id));
    }
  };
  dene(0, [], 0);
  (en ?? []).forEach((id, i) => { if (id !== null && oran(serbest[i], id) > 0) sonuc.set(serbest[i].anahtar, id); });
  for (const h of serbest) if (!sonuc.has(h.anahtar)) sonuc.set(h.anahtar, null);
  return sonuc;
}

/**
 * UEFA kulüp yarışmalarını (üç güncel yarışma) YAPISAL kuralla bulur; gerçek adlar koda yazılmaz:
 *   `/leagues?country=World` → türü Cup, 2023-2025 sezonlarının hepsinde oyuncu + puan durumu kapsamı olan adaylar →
 *   her adayın 2025 takım listesinde oyun paketinin doğrulanmış kulüplerinden en az 5'i bulunmalı, ulusal takım içermemeli.
 *   Tam üç yarışma çıkarsa `dogrulandi`; aksi halde `supheli` (adaylar listelenir; ligler-elle.json içinde "_uefa": [id, id, id] ile elle verilebilir).
 */
export async function kupalariBul(b, esleyenTakimlar, elleUefa = null, log = () => {}, itibar = null) {
  const lg = await getir(b, 'leagues', { country: 'World' }, 'lig-kapsam');
  const adaylar = (lg?.response ?? [])
    .filter((x) => x?.league?.type === 'Cup' && KUPA_SEZONLARI.every((y) => (x.seasons ?? []).some((s) => s.year === y && s.coverage?.players === true && s.coverage?.standings === true)))
    .map((x) => ({ id: x.league.id, ad: x.league.name, tur: x.league.type, ulke: x.country?.name ?? null, sezonlar: (x.seasons ?? []).map((s) => ({ yil: s.year, kapsam: s.coverage ?? null })) }));
  const sirali = adaylar.map((a, i) => ({ a, i, p: kapsamPuani(a) })).sort((x, y) => (y.p - x.p) || (x.i - y.i)).slice(0, 12).map((x) => x.a);
  const sonuc = [];
  for (const a of sirali) {
    const kay = await getir(b, 'teams', { league: a.id, season: DOGRULAMA_SEZONU }, 'dogrulama-takim');
    const takimlar = (kay?.response ?? []).map(apiTakim).filter((t) => t.id);
    if (takimlar.some((t) => t.ulusal)) continue;
    const katilan = takimlar.filter((t) => esleyenTakimlar.has(t.id)).length;
    log(`  aday yarışma ${a.id}: ${takimlar.length} takım, oyundan ${katilan} kulüp`);
    // Ad kullanmadan sınıf kanıtı: katılan oyun kulüplerinin ortalama itibarı (en yüksek = KA, sonra KB, KC).
    const itibarlar = itibar ? takimlar.filter((t) => itibar.has(t.id)).map((t) => itibar.get(t.id)) : [];
    sonuc.push({ id: a.id, ad: a.ad, tur: a.tur, ulke: a.ulke, takimSayisi: takimlar.length, katilanPaketKulubu: katilan, ortItibar: itibarlar.length ? Math.round(itibarlar.reduce((x, y) => x + y, 0) / itibarlar.length) : null });
  }
  const secilen = sonuc.filter((x) => x.katilanPaketKulubu >= ESIK.kupaEnAzKulup).sort((x, y) => y.katilanPaketKulubu - x.katilanPaketKulubu || x.id - y.id);
  if (Array.isArray(elleUefa) && elleUefa.length > 0) {
    const kupalar = [];
    for (const id of elleUefa) kupalar.push(sonuc.find((x) => x.id === id) ?? adaylar.find((x) => x.id === id) ?? { id, ad: null });
    return { durum: 'dogrulandi', elle: true, kupalar, adaylar: sonuc, gerekce: 'Elle verilen yarışma kimlikleri (ligler-elle.json _uefa)' };
  }
  const durum = secilen.length === 3 ? 'dogrulandi' : secilen.length === 0 ? 'bulunamadi' : 'supheli';
  const sinifDurum = kupaSiniflari(secilen);
  return {
    durum, sinifDurum, kupalar: secilen, adaylar: sonuc,
    gerekce: `Yapısal kural (tür Cup, 2023-2025 hepsinde oyuncu+puan durumu kapsamı, ulusal takım yok, oyundan ≥${ESIK.kupaEnAzKulup} kulüp): ${secilen.length} yarışma bulundu${durum === 'dogrulandi' ? ' (beklenen: 3)' : '; tam 3 olmadığı için indirme yapılmaz — ligler-elle.json içinde "_uefa": [id, id, id] ile belirtin'}`,
  };
}

/**
 * Üç yarışmaya ad kullanmadan KA/KB/KC sınıfı yazar (yerinde): ortalama oyun itibarı en yüksek = KA. Üçü de itibar kanıtı taşımıyorsa ya da komşu
 * ortalamalar arasındaki fark `ESIK.kupaItibarFark`ın altındaysa sınıf YAZILMAZ ve durum 'supheli' olur (kullanıcı menü 2'de API adlarını görüp
 * `kita-ligleri.json` ile {"<kimlik>": "KA"|"KB"|"KC"} belirler). @returns 'dogrulandi' | 'supheli'
 */
export function kupaSiniflari(kupalar) {
  if (kupalar.length !== 3 || kupalar.some((k) => k.ortItibar === null || k.ortItibar === undefined)) return 'supheli';
  const sira = [...kupalar].sort((x, y) => y.ortItibar - x.ortItibar);
  if (sira[0].ortItibar - sira[1].ortItibar < ESIK.kupaItibarFark || sira[1].ortItibar - sira[2].ortItibar < ESIK.kupaItibarFark) return 'supheli';
  ['KA', 'KB', 'KC'].forEach((sn, i) => { sira[i].sinif = sn; });
  return 'dogrulandi';
}

/** ligler.json kayıtlarını birleştirir (anahtar bazlı); eski `ulkeler` görünümünü (eşleştirme/reyting uyumu) yeniden kurar. */
export function liglerBirlestir(eski, yeniLigler, kupalar, sezon) {
  const harita = new Map((eski?.ligler ?? []).map((l) => [l.anahtar, l]));
  for (const l of yeniLigler) harita.set(l.anahtar, l);
  const ligler = [...harita.values()].sort((a, b) => a.anahtar.localeCompare(b.anahtar));
  const ulkeler = {};
  for (const l of ligler) {
    const u = (ulkeler[l.ulke] ??= { adaylar: [], kademe: {} });
    if (l.durum === 'dogrulandi' && l.apiId) u.kademe[l.kademe === 0 ? 1 : l.kademe] = l.apiId;
  }
  return {
    surum: 2, tarih: new Date().toISOString(), sezon, ligler,
    avrupaKupalari: kupalar ?? eski?.avrupaKupalari ?? null,
    ulkeler,
    not: 'Kademe KANITLA belirlenir (ülke + tür + takım listesi ↔ oyun paketi kulüpleri); kimlik büyüklüğüne bakılmaz. Elle düzeltme: ligler-elle.json, kulupler-elle.json.',
  };
}

/** Okunabilir tablo (konsol ve ligler-dogrulama.md): API lig/kulüp adları burada görünür (Git dışı). */
export function dogrulamaMetni(kayit, { isim = KURGUSAL_COZUCU } = {}) {
  const L = ['Lig doğrulama sonucu', ''];
  const satirlar = [['Anahtar', 'Durum', 'Eşleşen', 'API lig', 'Tür/Ülke', 'Kimlik']];
  for (const l of kayit.ligler) satirlar.push([l.anahtar, l.durum + (l.elle ? ' (elle)' : ''), `${l.eslesen}/${l.toplam}`, l.apiAd ?? '-', `${l.tur ?? '-'}/${l.apiUlke ?? '-'}`, String(l.apiId ?? '-')]);
  const g = satirlar[0].map((_, i) => Math.max(...satirlar.map((s) => String(s[i]).length)));
  for (const s of satirlar) L.push(s.map((x, i) => String(x).padEnd(g[i])).join('  '));
  const sorunlu = kayit.ligler.filter((l) => l.durum !== 'dogrulandi');
  if (sorunlu.length) L.push('', 'Doğrulanamayan ligler (bunlar indirilmez; ligler-elle.json ile düzeltin):', ...sorunlu.map((l) => `  ${l.anahtar}: ${l.durum} — ${l.gerekce}`));
  const kulupSorun = kayit.ligler.flatMap((l) => l.kulupler.filter((k) => k.durum !== 'dogrulandi').map((k) => `  ${l.anahtar}  ${kulupGoster(isim, l.kod, k.paketKulup)}  → ${k.apiAd ?? k.enIyi?.apiAd ?? '?'} (${k.durum}, skor ${k.skor}; kulupler-elle.json: {"${k.paketKulup}": <takım kimliği>})`));
  if (kulupSorun.length) L.push('', `Eşleşmeyen/şüpheli kulüpler (${kulupSorun.length}; indirilmez):`, ...kulupSorun);
  const k = kayit.avrupaKupalari;
  if (k) L.push('', `UEFA kulüp yarışmaları: ${k.durum}`, ...(k.kupalar ?? []).map((x) => `  ${x.ad ?? '?'} (kimlik ${x.id}; oyundan ${x.katilanPaketKulubu ?? '?'} kulüp)`), `  ${k.gerekce}`);
  return `${L.join('\n')}\n`;
}

/**
 * Ana doğrulama. kapsam: 'tum' (12 lig + havuz ülkeleri + UEFA yarışmaları) | 'tur1' (yalnız Türkiye 1. kademe; pilot için).
 * Zaten `dogrulandi` olan ülkeler ve inmiş ham listeler yeniden sorgulanmaz (`yeniden: true` ile zorlanır).
 */
export async function dogrula({ env = process.env, kapsam = 'tum', yeniden = false, log = () => {}, uyku, simdi, fetchImpl, bekleMs, payYuzde } = {}) {
  const b = baglamKur({ env, uyku, simdi, fetchImpl, otoHiz: true, bekleMs, payYuzde, log });
  const dok = jsonOku(yol(b.klasor, 'oyun-paketi.json'), null);
  if (!dok) throw new Error('oyun-paketi.json bulunamadı (veri-ham\\api-football\\ içinde olmalı; ZIP ile gelir). Doğrulama paket kulüplerine ihtiyaç duyar.');
  const onceki = b.depo.ligler();
  const elleLig = jsonOku(yol(b.klasor, 'ligler-elle.json'), {});
  const elleKulup = jsonOku(yol(b.klasor, 'kulupler-elle.json'), {});
  const hedefler = paketHedefleri(dok, kapsam);
  const baslangic = b.kota.d.kullanilan;
  let sebep = 'bitti';
  let ayrinti;
  let yeniLigler = [];
  let kupalar;
  try {
    const d = await ilkDurum(b, { log, eskiyse: true });
    if (d) return { harcanan: b.kota.d.kullanilan - baslangic, sebep: d.sebep, ayrinti: d.ayrinti, kayit: onceki };
    const ulkeler = dogrulamaUlkeleri(dok, kapsam);
    for (const u of ulkeler) {
      const h = hedefler.filter((x) => x.kod === u.kod);
      const eskiler = (onceki?.ligler ?? []).filter((l) => l.kod === u.kod);
      if (!yeniden && h.length > 0 && h.every((x) => eskiler.some((l) => l.anahtar === x.anahtar && l.durum === 'dogrulandi'))) { log(`${u.ad}: zaten doğrulandı, atlandı`); continue; }
      log(`${u.ad}: ${h.map((x) => x.anahtar).join(', ')} doğrulanıyor`);
      const s = await ulkeDogrula(b, u.ad, h, elleLig, elleKulup, log);
      yeniLigler.push(...s.ligler);
      // Her ülkeden sonra kaydet: kesinti olursa o ana kadarki doğrulama saklanır.
      b.depo.liglerYaz(liglerBirlestir(b.depo.ligler() ?? onceki, s.ligler, null, DOGRULAMA_SEZONU));
    }
    if (kapsam !== 'tur1') {
      const guncel = b.depo.ligler();
      const eskiKupa = guncel?.avrupaKupalari;
      if (yeniden || !eskiKupa || eskiKupa.durum !== 'dogrulandi') {
        const esleyen = new Set((guncel?.ligler ?? []).flatMap((l) => l.kulupler.filter((k) => k.durum === 'dogrulandi' && k.apiTakimId).map((k) => k.apiTakimId)));
        log('UEFA kulüp yarışmaları aranıyor');
        const repAd = new Map(dok.nations.flatMap((n) => n.leagues.flatMap((l) => l.clubs.map((c) => [c.name, c.rep]))));
        const itibar = new Map((guncel?.ligler ?? []).flatMap((l) => l.kulupler.filter((k) => k.durum === 'dogrulandi' && k.apiTakimId && typeof repAd.get(k.paketKulup) === 'number').map((k) => [k.apiTakimId, repAd.get(k.paketKulup)])));
        kupalar = await kupalariBul(b, esleyen, elleLig._uefa ?? null, log, itibar);
        b.depo.liglerYaz(liglerBirlestir(b.depo.ligler(), [], kupalar, DOGRULAMA_SEZONU));
      }
    }
  } catch (e) {
    if (!(e instanceof DogrulamaDurdu)) throw e;
    sebep = e.neden;
    ayrinti = e.ileti;
  }
  const kayit = b.depo.ligler();
  if (kayit) atomikYaz(yol(b.klasor, 'ligler-dogrulama.md'), dogrulamaMetni(kayit, { isim: cozucuAl(null, env) }));
  return { harcanan: b.kota.d.kullanilan - baslangic, sebep, ayrinti, kayit };
}
