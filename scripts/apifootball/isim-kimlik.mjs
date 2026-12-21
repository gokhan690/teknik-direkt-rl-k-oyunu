// `isim` için lig / ulusal kupa / süper kupa KİMLİK EŞLEŞTİRME sistemi (oyun kimliği ↔ API yarışma kimliği). SORGU ATMAZ: yalnız diskteki ham veriyi okur.
// Bu modül dosya okumaz ve ağ koduna bağlı değildir; ham kayıtlar çağıran tarafından `diskToplayici` içine verilir (saf işlevler; test edilebilir).
//
// İLKE: ad ile KİMLİK BULUNMAZ. Yarışmanın adı yalnız bulunduktan sonra API'nin kendi kaydından alınır. Kanıt YAPIDAN gelir:
//   LİG ("<ülke kodu>|<kademe>"): ülke (API ülkesi = oyun ülkesi) + API türü (League) + OYUNDAKİ AYNI KADEMENİN DOĞRULANMIŞ kulüplerinin o ligin takım listesinde
//     bulunma oranı (örtüşme) + ikinci adaydan açık fark + takım sayısı + sezon kapsamı. İki kademe aynı API ligine düşerse ikisi de YAZILMAZ.
//   ULUSAL KUPA ("0|<ülke>") ve SÜPER KUPA ("1|<ülke>"): ülke + API türü (Cup) + o yarışmada oynayan doğrulanmış kulüplerin (oyuncu istatistik satırlarından) örtüşmesi
//     + SÜRE (sezon başlangıç-bitiş farkı: süper kupa birkaç gün, ulusal kupa aylar) + katılımcı sayısı (süper kupa en çok 4). Yükselme play-off'u ("5|…") ASLA otomatik yazılmaz.
// Belirsizse YAZILMAZ ve nedeni kodla raporlanır. Eşikler gevşetilmez; başarı oranını yükseltmek için değiştirilmez.

import { ULKE_ADI, ulkeSade } from './ulkeler.mjs';

/** Eşikler. `oran` ve `enAzTakim`, lig doğrulamasındaki (`dogrula.mjs` ESIK.ligDogrulandi = 0,75, ESIK.enAzTakim = 8) değerlerle AYNIDIR; değiştirilmez. */
export const KIMLIK_ESIKLERI = {
  oran: 0.75, // oyundaki kademenin doğrulanmış kulüplerinden en az bu kadarı API ligin takım listesinde olmalı
  enAzKulup: 2, // kimlik kanıtı için en az doğrulanmış kulüp sayısı (tek kulüp lig kimliği kanıtlamaz)
  kapsama: 0.5, // doğrulanmış kulüplerin, kademedeki bütün kulüplere oranı en az bu kadar olmalı (kanıt ince ise yazılmaz)
  fark: 0.25, // en iyi ↔ ikinci aday örtüşme oranı farkı
  enAzTakim: 8, // aday ligin takım listesi en az bu kadar takım içermeli
  kupaKisaGun: 14, // süre bu ve altı: tek maçlık/kısa yarışma (süper kupa türü)
  kupaUzunGun: 45, // süre bu ve üstü: aylara yayılan eleme kupası (ulusal kupa türü)
  superEnCok: 4, // süper kupa katılımcısı en çok bu kadar (oyundaki kulüp sayısı bunu aşarsa çelişki)
  kupaKapsama: 0.6, // ulusal kupa: o sezon verisi olan doğrulanmış kulüplerin en az bu kadarı katılmalı
  kupaEnAz: 2, // en az bu kadar doğrulanmış kulüp o yarışmada oynamış olmalı
};

/** Kapalı neden kümeleri (belgelenir; testler yalnız bu kodların üretildiğini doğrular). */
export const LIG_NEDENLERI = [
  'yetersiz-kulup', 'kapsama-dusuk', 'ulke-bilinmiyor', 'aday-yok', 'aday-meta-diskte-yok', 'orta-ortusme', 'fark-yetersiz', 'takim-sayisi-az', 'sezon-kayitli-degil',
  'ayni-lig-iki-kademe', 'eski-kayit-celisiyor',
];
export const KUPA_NEDENLERI = [
  'yetersiz-kulup', 'ulke-bilinmiyor', 'katilim-kaniti-yok', 'tur-diskte-yok', 'aday-yok', 'sure-diskte-yok', 'sure-belirsiz', 'katilimci-celiski', 'kapsama-dusuk',
  'birden-cok-aday', 'sezonlar-celisiyor', 'ayni-yarisma-iki-sinifta', 'kapsama-verisi-yok', 'kisa-yarisma-yok',
];

const gunFarki = (b, s) => {
  const x = Date.parse(b);
  const y = Date.parse(s);
  return Number.isFinite(x) && Number.isFinite(y) && y >= x ? Math.round((y - x) / 86400000) : null;
};

const kume = (m, k) => { let v = m.get(k); if (!v) { v = new Map(); m.set(k, v); } return v; };

/**
 * Ham kayıtlardan yarışma bilgisini toplar (tek geçiş; oyuncu istatistik satırları için çağıran, kendi okuma döngüsünde `oyuncuKaydi` çağırır).
 *   ligKaydi(kay)      `leagues` yanıtı: yarışma kimliği → { ad, tur, ulke, sezonlar: Map(yıl → {baslangic, bitis}) }
 *   takimListesi(kay)  `teams?league&season` yanıtı: yarışma → sezon → takım kimlikleri
 *   oyuncuKaydi(x, { tamKapsam })  `players` yanıtındaki bir oyuncu kaydı: istatistik satırlarından yarışma → sezon → takım katılımı (+ en çok maç sayısı).
 *                      `tamKapsam`: istek oyuncu kimliği ya da takım bazlıydı (lig bazlı değil) → satır, oyuncunun BÜTÜN yarışmalarını (kupalar dahil) içerir.
 */
export function diskToplayici() {
  const ligMeta = new Map();
  const ligTakim = new Map();
  const katilim = new Map(); // yarışma → { ad, ulke, sezonlar: Map(sezon → Map(takım → enCokMac)) }
  const takimSezon = new Map(); // sezon → Set(takım): o sezon herhangi bir istatistik satırı olan takımlar
  const takimSezonTam = new Map(); // sezon → Set(takım): o sezon TAM kapsamlı (kimlik/takım bazlı) satırı olan takımlar; kupa kapsama paydasının kaynağı
  return {
    ligKaydi(kay) {
      for (const x of kay?.response ?? []) {
        const id = x?.league?.id;
        if (!Number.isInteger(id)) continue;
        const m = ligMeta.get(id) ?? { ad: null, tur: null, ulke: null, sezonlar: new Map() };
        m.ad ||= x.league.name ?? null;
        m.tur ||= x.league.type ?? null;
        m.ulke ||= x.country?.name ?? null;
        for (const s of x.seasons ?? []) if (Number.isInteger(s?.year)) m.sezonlar.set(s.year, { baslangic: s.start ?? null, bitis: s.end ?? null });
        ligMeta.set(id, m);
      }
    },
    takimListesi(kay) {
      const p = kay?.istek?.params ?? {};
      const lig = Number(p.league);
      const sezon = Number(p.season);
      if (!Number.isInteger(lig) || !Number.isInteger(sezon) || p.team !== undefined) return;
      const s = kume(ligTakim, lig);
      const set = s.get(sezon) ?? new Set();
      for (const x of kay.response ?? []) if (Number.isInteger(x?.team?.id)) set.add(x.team.id);
      s.set(sezon, set);
    },
    oyuncuKaydi(x, { tamKapsam = false } = {}) {
      for (const st of x?.statistics ?? []) {
        const lg = st?.league;
        const tm = st?.team;
        if (!Number.isInteger(lg?.id) || !Number.isInteger(tm?.id) || !Number.isInteger(lg?.season)) continue;
        const k = katilim.get(lg.id) ?? { ad: null, ulke: null, sezonlar: new Map() };
        k.ad ||= lg.name ?? null;
        k.ulke ||= lg.country ?? null;
        const t = kume(k.sezonlar, lg.season);
        t.set(tm.id, Math.max(t.get(tm.id) ?? 0, Number(st.games?.appearences) || 0));
        katilim.set(lg.id, k);
        const ts = takimSezon.get(lg.season) ?? new Set();
        ts.add(tm.id);
        takimSezon.set(lg.season, ts);
        if (tamKapsam) {
          const tt = takimSezonTam.get(lg.season) ?? new Set();
          tt.add(tm.id);
          takimSezonTam.set(lg.season, tt);
        }
      }
    },
    sonuc: () => ({ ligMeta, ligTakim, katilim, takimSezon, takimSezonTam }),
  };
}

/**
 * Oyun liginin API lig kimliği. `oyunLigleri`: [{ anahtar: 'TUR|1', kod, kademe, kulupler: [{ apiTakimId|null, guclu: boolean }] }] (`guclu`: bağımsız onaylı doğrulanmış kulüp).
 * `disk`: diskToplayici().sonuc(). @returns kayıt dizisi (her oyun ligi için bir kayıt; yazılacak olanlar `durum: 'dogrulandi'`)
 */
export function ligKimligiKur({ oyunLigleri, disk }) {
  const E = KIMLIK_ESIKLERI;
  const kayitlar = [];
  for (const g of [...oyunLigleri].sort((a, b) => a.anahtar.localeCompare(b.anahtar))) {
    const toplam = g.kulupler.length;
    const guclu = g.kulupler.filter((k) => k.guclu && Number.isInteger(k.apiTakimId));
    const ids = new Set(guclu.map((k) => k.apiTakimId));
    const temel = { anahtar: g.anahtar, kod: g.kod, kademe: g.kademe, tur: 'lig', durum: 'belirsiz', neden: null, apiId: null, ad: null, guven: null, puan: null, kanit: { gucluKulup: guclu.length, toplamKulup: toplam } };
    const ulkeAd = ULKE_ADI[g.kod];
    if (toplam === 0) continue;
    if (!ulkeAd) { kayitlar.push({ ...temel, neden: 'ulke-bilinmiyor' }); continue; }
    if (toplam < E.enAzKulup || guclu.length < E.enAzKulup) { kayitlar.push({ ...temel, neden: 'yetersiz-kulup' }); continue; }
    if (guclu.length / toplam < E.kapsama) { kayitlar.push({ ...temel, neden: 'kapsama-dusuk' }); continue; }
    const adaylar = [];
    let metaYok = 0;
    for (const [id, sezonlar] of disk.ligTakim) {
      const meta = disk.ligMeta.get(id);
      if (!meta) { metaYok += 1; continue; } // tür ve ülke bilinmeden aday olmaz
      if (meta.tur !== 'League' || ulkeSade(meta.ulke) !== ulkeSade(ulkeAd)) continue;
      let en = null;
      for (const [sezon, takimlar] of sezonlar) {
        let eslesen = 0;
        for (const t of ids) if (takimlar.has(t)) eslesen += 1;
        if (eslesen > 0 && (en === null || eslesen > en.eslesen || (eslesen === en.eslesen && sezon > en.sezon))) en = { sezon, eslesen, takimSayisi: takimlar.size };
      }
      if (en) adaylar.push({ id, ad: meta.ad, sezon: en.sezon, eslesen: en.eslesen, oran: Number((en.eslesen / ids.size).toFixed(3)), takimSayisi: en.takimSayisi, sezonKayitli: meta.sezonlar.has(en.sezon) });
    }
    adaylar.sort((a, b) => b.oran - a.oran || b.eslesen - a.eslesen || a.id - b.id);
    const en = adaylar[0];
    if (!en) { kayitlar.push({ ...temel, neden: metaYok > 0 ? 'aday-meta-diskte-yok' : 'aday-yok' }); continue; }
    const ikinci = adaylar[1];
    const fark = Number((en.oran - (ikinci?.oran ?? 0)).toFixed(3));
    const kanit = { ...temel.kanit, ulke: true, turLig: true, oran: en.oran, eslesen: en.eslesen, sezon: en.sezon, takimSayisi: en.takimSayisi, ikinciOran: ikinci?.oran ?? 0, fark, sezonKapsami: en.sezonKayitli, adaylar: adaylar.slice(0, 3).map((a) => ({ id: a.id, oran: a.oran, eslesen: a.eslesen })) };
    const puan = Number((0.5 * en.oran + 0.2 * Math.min(1, fark / 0.5) + 0.2 * Math.min(1, en.eslesen / 6) + 0.1 * (en.sezonKayitli ? 1 : 0)).toFixed(3));
    const rapor = { ...temel, apiId: en.id, ad: en.ad, puan, kanit };
    if (en.oran < E.oran) kayitlar.push({ ...rapor, neden: 'orta-ortusme', guven: 'dusuk' });
    else if (fark < E.fark) kayitlar.push({ ...rapor, neden: 'fark-yetersiz', guven: 'dusuk' });
    else if (en.takimSayisi < E.enAzTakim) kayitlar.push({ ...rapor, neden: 'takim-sayisi-az', guven: 'dusuk' });
    else if (!en.sezonKayitli) kayitlar.push({ ...rapor, neden: 'sezon-kayitli-degil', guven: 'orta' });
    else kayitlar.push({ ...rapor, durum: 'dogrulandi', guven: 'yuksek' });
  }
  // Aynı API ligi iki oyun ligine (ör. 1. ve 2. kademe) düşemez: ikisi de yazılmaz.
  const sahip = new Map();
  for (const r of kayitlar) if (r.durum === 'dogrulandi') (sahip.get(r.apiId) ?? sahip.set(r.apiId, []).get(r.apiId)).push(r);
  for (const liste of sahip.values()) if (liste.length > 1) for (const r of liste) Object.assign(r, { durum: 'belirsiz', neden: 'ayni-lig-iki-kademe', guven: 'dusuk' });
  return kayitlar;
}

/**
 * Ülkenin yarışma listesi diskte var (en az bir kayıt) ve kupa türü yarışmalarının HEPSİNİN bütün sezonları uzun (≥ kupaUzunGun) → API'de bu ülke için süper kupa yok.
 * Kısa, ara (karışık) ya da süresi bilinmeyen tek bir kupa bile yokluğu kanıtlamayı engeller (eski neden kalır).
 */
function kisaYarismaYok(disk, ulkeAd) {
  const ulkedekiler = [...disk.ligMeta.values()].filter((m) => ulkeSade(m.ulke) === ulkeSade(ulkeAd));
  if (ulkedekiler.length === 0) return false;
  return ulkedekiler.filter((m) => m.tur === 'Cup').every((m) => sureSinifi(m) === 'uzun');
}

/**
 * Ulusal kupa ("0|KOD") ve süper kupa ("1|KOD"). `ulkeler`: [{ kod, takimlar: Set(doğrulanmış kulüplerin API takım kimlikleri) }].
 * Aday: API türü Cup + ülkesi oyun ülkesi + doğrulanmış kulüplerin istatistik satırlarında geçen yarışma. @returns kayıt dizisi
 */
export function kupaKimligiKur({ ulkeler, disk }) {
  const E = KIMLIK_ESIKLERI;
  const kayitlar = [];
  for (const u of [...ulkeler].sort((a, b) => a.kod.localeCompare(b.kod))) {
    const ulkeAd = ULKE_ADI[u.kod];
    const temel = (tur, neden) => ({ anahtar: `${tur}|${u.kod}`, kod: u.kod, tur: tur === 0 ? 'ulusal-kupa' : 'super-kupa', durum: 'belirsiz', neden, apiId: null, ad: null, guven: null, puan: null, kanit: { gucluKulup: u.takimlar.size } });
    const iki = (neden) => [temel(0, neden), temel(1, neden)];
    if (!ulkeAd) { kayitlar.push(...iki('ulke-bilinmiyor')); continue; }
    if (u.takimlar.size < E.kupaEnAz) { kayitlar.push(...iki('yetersiz-kulup')); continue; }
    const adaylar = [];
    let turYok = 0;
    let katilimVar = false;
    const kimlikler = new Set([...disk.katilim.keys(), ...disk.ligTakim.keys()]);
    for (const id of [...kimlikler].sort((a, b) => a - b)) {
      const k = disk.katilim.get(id) ?? { ad: null, ulke: null, sezonlar: new Map() };
      const liste = disk.ligTakim.get(id) ?? new Map();
      const sezonKatilan = new Map(); // sezon → katılan doğrulanmış takımlar (oyuncu satırından)
      for (const [sezon, takimlar] of k.sezonlar) sezonKatilan.set(sezon, [...takimlar.keys()].filter((t) => u.takimlar.has(t)));
      const sezonlar = [...new Set([...sezonKatilan.keys(), ...liste.keys()])].sort((a, b) => a - b).map((sezon) => {
        const tl = liste.get(sezon);
        return { sezon, oyuncu: sezonKatilan.get(sezon) ?? [], takimListesi: tl ? [...u.takimlar].filter((t) => tl.has(t)) : null };
      }).filter((s) => s.oyuncu.length > 0 || (s.takimListesi?.length ?? 0) > 0);
      if (sezonlar.length === 0) continue;
      const meta = disk.ligMeta.get(id);
      if (!meta) { if (k.ulke !== null && ulkeSade(k.ulke) === ulkeSade(ulkeAd)) turYok += 1; continue; }
      if (meta.tur !== 'Cup' || ulkeSade(meta.ulke) !== ulkeSade(ulkeAd)) continue;
      katilimVar = true;
      const ozet = sezonlar.map((s) => {
        const sm = meta.sezonlar.get(s.sezon);
        const gun = sm ? gunFarki(sm.baslangic, sm.bitis) : null;
        let katilan;
        let payda;
        let kanitli;
        let kanit;
        if (s.takimListesi) {
          // (T) takım listesi: katılan = listedeki doğrulanmış takımlar; payda = ülkenin BÜTÜN doğrulanmış takımları.
          katilan = s.takimListesi.length;
          payda = u.takimlar.size;
          kanitli = payda > 0;
          kanit = 'takim-listesi';
        } else {
          // (O) oyuncu satırı: payda = o sezon TAM kapsamlı (kimlik/takım bazlı) satırı olan doğrulanmış takımlar ∪ katılanlar. Lig bazlı satırlar kupayı içermez, paydaya girmez.
          katilan = s.oyuncu.length;
          const tam = [...(disk.takimSezonTam?.get(s.sezon) ?? [])].filter((t) => u.takimlar.has(t));
          payda = new Set([...tam, ...s.oyuncu]).size;
          kanitli = tam.length >= E.kupaEnAz; // yalnız katılanlardan oluşan örneklem kapsama kanıtı değildir
          kanit = 'oyuncu-satiri';
        }
        return { sezon: s.sezon, katilimci: katilan, payda, kapsama: payda > 0 ? Number((katilan / payda).toFixed(3)) : 0, gun, kanitli, kanit };
      });
      adaylar.push({ id, ad: meta.ad ?? k.ad, ozet });
    }
    if (adaylar.length === 0) {
      const neden = turYok > 0 ? 'tur-diskte-yok' : katilimVar ? 'aday-yok' : 'katilim-kaniti-yok';
      const cift = iki(neden);
      if (kisaYarismaYok(disk, ulkeAd)) cift[1].neden = 'kisa-yarisma-yok';
      kayitlar.push(...cift);
      continue;
    }
    const sinif = { 0: [], 1: [] };
    const reddedilen = [];
    for (const a of adaylar) {
      const bilinen = a.ozet.filter((o) => o.gun !== null);
      if (bilinen.length === 0) { reddedilen.push({ a, neden: 'sure-diskte-yok' }); continue; }
      const kisa = bilinen.every((o) => o.gun <= E.kupaKisaGun);
      const uzun = bilinen.every((o) => o.gun >= E.kupaUzunGun);
      if (!kisa && !uzun) { reddedilen.push({ a, neden: bilinen.some((o) => o.gun <= E.kupaKisaGun) && bilinen.some((o) => o.gun >= E.kupaUzunGun) ? 'sezonlar-celisiyor' : 'sure-belirsiz' }); continue; }
      if (kisa) {
        if (a.ozet.some((o) => o.katilimci > E.superEnCok)) reddedilen.push({ a, neden: 'katilimci-celiski' });
        else sinif[1].push(a);
      } else {
        const kanitli = a.ozet.filter((o) => o.kanitli);
        if (kanitli.length === 0) reddedilen.push({ a, neden: 'kapsama-verisi-yok' });
        else if (kanitli.every((o) => o.kapsama >= E.kupaKapsama)) sinif[0].push(a);
        else reddedilen.push({ a, neden: 'kapsama-dusuk' });
      }
    }
    for (const tur of [0, 1]) {
      const liste = sinif[tur];
      const r = temel(tur, null);
      if (liste.length === 1) {
        const a = liste[0];
        const kanitliOzet = a.ozet.some((o) => o.kanitli) ? a.ozet.filter((o) => o.kanitli) : a.ozet;
        const en = kanitliOzet.reduce((x, y) => (y.katilimci > x.katilimci ? y : x));
        Object.assign(r, { durum: 'dogrulandi', apiId: a.id, ad: a.ad, guven: 'yuksek', neden: null, puan: Number((0.4 * Math.min(1, en.kapsama) + 0.3 * Math.min(1, en.katilimci / 4) + 0.3 * Math.min(1, a.ozet.length / 2)).toFixed(3)), kanit: { ...r.kanit, ulke: true, turKupa: true, sezonlar: a.ozet.map((o) => ({ sezon: o.sezon, katilimci: o.katilimci, kapsama: o.kapsama, gun: o.gun, kanit: o.kanitli ? o.kanit : 'yok' })) } });
      } else if (liste.length > 1) r.neden = 'birden-cok-aday';
      else {
        // Bu sınıfta aday yok: en açıklayıcı red nedeni (aday var ama ölçütü sağlamadı) ya da aday yok. Uzun adaya özgü nedenler (kapsama) yalnız ulusal kupaya,
        // kısa adaya özgü neden (katılımcı çelişkisi) yalnız süper kupaya yazılır; süre nedenleri ikisine de.
        const yalnizUzun = new Set(['kapsama-verisi-yok', 'kapsama-dusuk']);
        const yalnizKisa = new Set(['katilimci-celiski']);
        const gerekce = reddedilen.map((x) => x.neden).filter((n) => (tur === 0 ? !yalnizKisa.has(n) : !yalnizUzun.has(n)));
        r.neden = gerekce.length === 0 ? 'aday-yok' : [...new Set(gerekce)].sort()[0];
        if (tur === 0 && r.neden === 'kapsama-verisi-yok') {
          // Somut sorgu için: kanıtsız uzun adaylar + her birinin diskteki en yeni sezonu (kupaTaniSatiri `teams?league=<aday>&season=<yıl>` üretir).
          r.kanit.kanitsizAdaylar = reddedilen.filter((x) => x.neden === 'kapsama-verisi-yok').map((x) => ({ id: x.a.id, sezon: Math.max(...x.a.ozet.map((o) => o.sezon)) }));
        }
      }
      kayitlar.push(r);
    }
    // Aynı yarışma iki sınıfa düşemez.
    const ikisi = kayitlar.slice(-2);
    if (ikisi[1].durum !== 'dogrulandi' && kisaYarismaYok(disk, ulkeAd)) ikisi[1].neden = 'kisa-yarisma-yok';
    if (ikisi[0].durum === 'dogrulandi' && ikisi[1].durum === 'dogrulandi' && ikisi[0].apiId === ikisi[1].apiId) for (const r of ikisi) Object.assign(r, { durum: 'belirsiz', neden: 'ayni-yarisma-iki-sinifta', guven: 'dusuk' });
  }
  return kayitlar;
}

// --- tanı satırları (yerel CSV; SORGU YOK) ---
// Her lig/kupa kaydı için: neden kodu, diskte HANGİ ham kayıttan kanıt arandığı, bulunan kanıt, ve kanıtı tamamlayacak sorgu (uç nokta, parametre, tahmini sayı).
// Sorgular yalnız RAPORLANIR; hiçbiri kendiliğinden çalışmaz (kullanıcı onayı gerekir). Aday adları (varsa) yalnız yerel CSV'dedir.

const ulkeYarismalari = (disk, ulkeAd, tur) => [...disk.ligMeta].filter(([, m]) => m.tur === tur && ulkeSade(m.ulke) === ulkeSade(ulkeAd));
const kisaMetin = (o) => Object.entries(o).filter(([, v]) => v !== null && v !== undefined && v !== '').map(([k, v]) => `${k}=${v}`).join(';');

/** Bir ligin süre sınıfı (yalnız yapı: sezon başlangıç-bitiş günü). 'uzun' ≥ 45 gün, 'kisa' ≤ 14 gün, 'ara', 'bilinmiyor'. */
export function sureSinifi(meta) {
  const g = [...(meta?.sezonlar?.values() ?? [])].map((s) => gunFarki(s.baslangic, s.bitis)).filter((x) => x !== null);
  if (g.length === 0) return 'bilinmiyor';
  if (g.every((x) => x >= KIMLIK_ESIKLERI.kupaUzunGun)) return 'uzun';
  if (g.every((x) => x <= KIMLIK_ESIKLERI.kupaKisaGun)) return 'kisa';
  return 'ara';
}

/** Lig tanı satırı. `r`: ligKimligiKur kaydı | null; `eski`: ligler.json kaydı | null; `durum`: 'yazildi' | 'yazilmadi'. */
export function ligTaniSatiri({ anahtar, kod, r, eski, durum, neden, kaynak, ad, disk, ulkeListesiVar }) {
  const ulkeAd = ULKE_ADI[kod] ?? null;
  const ligler = ulkeAd ? ulkeYarismalari(disk, ulkeAd, 'League') : [];
  const takimListesiYok = ligler.filter(([id]) => !disk.ligTakim.has(id));
  const metaYok = [...disk.ligTakim.keys()].filter((id) => !disk.ligMeta.has(id)).length;
  const k = r?.kanit ?? {};
  const aranan = `ham/leagues (ülke listesi ${ulkeListesiVar?.has(kod) ? 'var' : 'yok'}, ${ligler.length} lig adayı); ham/teams?league&season (${disk.ligTakim.size} lig takım listesi, ${ligler.length - takimListesiYok.length} bu ülkede); kimlik tablosu (doğrulanmış kulüp ${k.gucluKulup ?? '?'}/${k.toplamKulup ?? '?'}); ligler.json (${eski ? `eski kayıt: ${eski.durum}` : 'eski kayıt yok'})`;
  const bulunan = kisaMetin({ guclu: k.gucluKulup, toplam: k.toplamKulup, oran: k.oran, eslesen: k.eslesen, ikinciOran: k.ikinciOran, fark: k.fark, takimSayisi: k.takimSayisi, sezon: k.sezon, sezonKapsami: k.sezonKapsami });
  const gereken = [];
  const uc = [];
  let alt = 0;
  let ust = 0;
  const ek = (metin, a, u, nokta) => { gereken.push(metin); uc.push(nokta); alt += a; ust += u; };
  const sebep = durum === 'yazildi' ? null : (r?.neden ?? neden);
  if (sebep === 'aday-yok') {
    if (!ulkeListesiVar?.has(kod)) ek('ülke lig listesi diskte yok', 1, 1, `leagues?country=${ulkeAd ?? '<ülke>'}`);
    if (takimListesiYok.length > 0) ek(`${takimListesiYok.length} aday ligin takım listesi diskte yok`, 0, takimListesiYok.length, 'teams?league=<aday>&season=<yıl> (aday başına 1; kulüp örtüşmesi görülmeden elenemez)');
    if (gereken.length === 0) { gereken.push('diskteki hiçbir ligin takım listesi doğrulanmış kulüplerle örtüşmüyor; sorguyla değil kulüp eşleşmesiyle çözülür'); uc.push('(sorgu yok)'); }
  } else if (sebep === 'aday-meta-diskte-yok') ek(`${metaYok} ligin türü/ülkesi diskte yok`, 1, 1 + metaYok, 'leagues?country=<ülke> (alt) / leagues?id=<lig> (üst)');
  else if (sebep === 'sezon-kayitli-degil') ek('aday ligin sezon kaydı yok', 1, 1, `leagues?id=${r?.apiId ?? '<lig>'}`);
  else if (sebep === 'orta-ortusme' || sebep === 'fark-yetersiz') ek('aday var ama kanıt ince: başka bir sezonun takım listesi kanıtı güçlendirebilir (isteğe bağlı); asıl çözüm kulüp eşleşmelerini güçlendirmek', 0, 1, `teams?league=${r?.apiId ?? '<aday>'}&season=<başka yıl>`);
  else if (sebep === 'ad-yok') ek('lig adı diskte yok', 1, 1, `leagues?id=${r?.apiId ?? '<lig>'}`);
  else if (sebep) { gereken.push(`${sebep}: sorguyla çözülmez (kulüp eşleşmesi, kademe ayrımı ya da kod tablosu)`); uc.push('(sorgu yok)'); }
  return {
    tur: 'lig', anahtar, ulke: kod, durum, neden: durum === 'yazildi' ? '' : (neden ?? ''), kimlikNedeni: r?.neden ?? '', kaynak: kaynak ?? '', apiId: r?.apiId ?? eski?.apiId ?? '', apiAd: ad ?? r?.ad ?? '',
    aranan, bulunan, gereken: gereken.join(' | '), uc: uc.join(' | '), sorguAlt: durum === 'yazildi' ? 0 : alt, sorguUst: durum === 'yazildi' ? 0 : ust, yapisalAday: '',
  };
}

/** Ulusal/süper kupa tanı satırı. `r`: kupaKimligiKur kaydı; `yazildi`: pakete yazıldı mı; `kaynak`: 'elle' | 'otomatik' | ''. */
export function kupaTaniSatiri({ r, disk, yazildi, kaynak, ulkeListesiVar }) {
  const ulkeAd = ULKE_ADI[r.kod] ?? null;
  const kupalar = ulkeAd ? ulkeYarismalari(disk, ulkeAd, 'Cup') : [];
  const sinif = { uzun: [], kisa: [], ara: [], bilinmiyor: [] };
  for (const [id, m] of kupalar) sinif[sureSinifi(m)].push({ id, ad: m.ad });
  let katilimKupa = 0;
  for (const [id, kt] of disk.katilim) if (kupalar.some(([kid]) => kid === id) && kt.sezonlar.size > 0) katilimKupa += 1;
  const ulusal = r.anahtar.startsWith('0|');
  const aranan = `ham/leagues (ülke listesi ${ulkeListesiVar?.has(r.kod) ? 'var' : 'yok'}, ${kupalar.length} kupa türü yarışma); ham/players istatistik satırları (${katilimKupa} yarışma için katılım kaydı); kimlik tablosu (doğrulanmış kulüp ${r.kanit?.gucluKulup ?? '?'})`;
  const bulunan = kisaMetin({ gucluKulup: r.kanit?.gucluKulup, kupaTuruYarisma: kupalar.length, uzunSure: sinif.uzun.length, kisaSure: sinif.kisa.length, araSure: sinif.ara.length, sureBilinmiyor: sinif.bilinmiyor.length, katilimKaydiOlanKupa: katilimKupa });
  // Yapısal öneri (YAZILMAZ): ülkede tek uzun (ulusal) ya da tek kısa (süper) kupa türü yarışma varsa kullanıcının kupalar-elle.json seçimi için aday gösterilir.
  const adayListe = ulusal ? sinif.uzun : sinif.kisa;
  const yapisal = adayListe.length === 1 ? adayListe[0] : null;
  const gereken = [];
  const uc = [];
  let alt = 0;
  let ust = 0;
  const ek = (metin, a, u, nokta) => { gereken.push(metin); uc.push(nokta); alt += a; ust += u; };
  const sebep = yazildi ? null : r.neden;
  if (sebep === 'katilim-kaniti-yok') ek('doğrulanmış kulüplerin kupa katılımını gösteren oyuncu istatistik satırı yok (lig bazlı indirme kupayı içermez)', 4, 6, 'players?team=<doğrulanmış takım>&season=<yıl>&page=N (en az 2–3 takım × ~2 sayfa; takım bazlı)');
  else if (sebep === 'kapsama-verisi-yok') {
    const adaylar = r.kanit?.kanitsizAdaylar ?? [];
    gereken.push('uzun süreli aday kupanın katılım kapsamasını ölçecek kanıt yok (kimlik/takım bazlı oyuncu satırı da, takım listesi de yok); aday başına takım listesi yeter');
    for (const a of adaylar) uc.push(`teams?league=${a.id}&season=${a.sezon}`);
    alt = adaylar.length;
    ust = adaylar.length;
  } else if (sebep === 'kisa-yarisma-yok') { gereken.push("API'de bu ülkede süper kupa yok; eksik sayılmaz"); uc.push('(sorgu yok)'); }
  else if (sebep === 'kapsama-dusuk') { gereken.push("kanıtlı sezonlarda doğrulanmış kulüplerin < %60'ı katılmış; sorgu fayda etmez; gerekirse kupalar-elle.json"); uc.push('(sorgu yok)'); }
  else if (sebep === 'tur-diskte-yok' || (sebep === 'aday-yok' && !ulkeListesiVar?.has(r.kod))) ek('yarışmanın türü/ülkesi diskte yok', 1, 1, `leagues?country=${ulkeAd ?? '<ülke>'}`);
  else if (sebep === 'sure-diskte-yok') ek('yarışmanın sezon başlangıç-bitiş tarihi yok', 1, 1, 'leagues?id=<aday yarışma>');
  else if (sebep) { gereken.push(`${sebep}: sorguyla çözülmez (yapısal belirsizlik); gerekirse kupalar-elle.json ile elle seçim`); uc.push('(sorgu yok)'); }
  return {
    tur: ulusal ? 'ulusal-kupa' : 'super-kupa', anahtar: r.anahtar, ulke: r.kod, durum: yazildi ? 'yazildi' : 'yazilmadi', neden: yazildi ? '' : (r.neden ?? ''), kimlikNedeni: r.neden ?? '', kaynak: kaynak ?? '', apiId: r.apiId ?? '', apiAd: r.ad ?? '',
    aranan, bulunan, gereken: gereken.join(' | '), uc: uc.join(' | '), sorguAlt: yazildi ? 0 : alt, sorguUst: yazildi ? 0 : ust, yapisalAday: yapisal && !yazildi ? `${yapisal.id}:${yapisal.ad ?? ''}` : '',
  };
}
