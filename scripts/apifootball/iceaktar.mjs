// `import`: toplanan ham veriden (eşleştirme + reyting) AD İÇERMEYEN yerel kalibrasyon katmanı üretir ve Git dışı klasöre yazar.
//  - Oyun paketine, defaultPack'e ya da dağıtım dosyalarına HİÇBİR ŞEY yazılmaz (lisans izni netleşmedi).
//  - Katman: oyuncu (paket kimliği özeti) → özellik adayları + güven + %80 aralık + köken etiketi. PA yoktur.
//  - API'de olmayan alanlar (maaş, piyasa değeri, sözleşme, PA, hız vb.) katmana değer olarak girmez; "tahmin" etiketiyle listelenir.
//  - Eşleştirme kuralları (adaşlar otomatik birleşmez, kariyer sonrası sezon geçmişe uygulanmaz, eksik istatistik sıfır sayılmaz,
//    eski sezon ağırlığı düşer) eslestir.mjs ve reyting.mjs'de uygulanır; bu modül onları değiştirmez.

import { createHash } from 'node:crypto';
import { reytingHesapla } from './cikti.mjs';
import { Depo } from './depo.mjs';
import { ayrilisKanitlari, katmanIslemleri } from './ayrilis-denetim.mjs';
import { csvYaz } from './metin.mjs';
import { KATMAN_DOSYALARI, KATMAN_SURUM, KIP_GUNCEL, KIP_TEMMUZ, kimlikAnahtari, kulupAnahtari } from './katman-oku.mjs';
import { KOKEN, OZELLIKLER } from './reyting.mjs';
import { atomikYaz, jsonOku, ortalama, normalize, veriKlasoru, yerelKlasoru, yol } from './ortak.mjs';

export const UYARI_KATMAN = 'YALNIZ YEREL GELİŞTİRME. API-Football verisinden türetilmiştir; lisans izni netleşmeden oyun paketine, defaultPack\'e, GitHub\'a ya da yayımlanan pakete EKLENMEZ. Ad içermez; PA içermez.';

/** API'nin vermediği, katmana değer olarak girmeyen alanlar (oyundaki mevcut/tahmini değer kalır). API'nin ölçmediği özellikler `kokenTablosu`nda "tahmin" olarak işaretlidir. */
export const TAHMIN_ALANLARI = ['marketValue', 'wage', 'contractEnd', 'potentialAbility'];

const ETIKET = { olculen: 'api-olculen', dolayli: 'api-dolayli' };

/** `sure` alanında en çok sezon (motor `MAX_SURE_SEASONS` ile aynı). */
export const SURE_SEZON = 3;
/** `sure` yalnız lig ve resmi kulüp yarışmalarını sayar: hazırlık ve milli takım satırı zaten `istatistik`te yoktur; türü doğrulanmamış ('bilinmiyor') yarışma ve belirsiz mükerrer satır sayılmaz. */
const SURE_TURLERI = new Set(['lig', 'kita', 'kupa']);

/**
 * Motorun `sure` alanı sınırları (KAYNAK: src/engine/datapack/localCalibration.ts `parseSure`, sabitler `SURE_MAX_MINUTES`, `SURE_MAX_MATCHES`,
 * `SURE_RATING_MIN`, `SURE_RATING_MAX`, `SURE_OLDEST`; motor bunları dışa aktarmaz, değerler elle aynı tutulur ve
 * tests/apifootball/katmanMotorUyumu.test.ts sınır değerlerinde motorla çapraz doğrulanır). Bu sınırı aşan sezon motorda BÜTÜN katmanı reddettirir.
 */
export const MOTOR_SURE_SINIRI = Object.freeze({ dakika: 6000, mac: 100, reytingEnAz: 1000, reytingEnCok: 10000, enEskiSezonFarki: 10 });

/**
 * Oyuncunun oynama kanıtı ve motor sınırı ayrıntısı. Kaynak `istatistik` satırlarıdır (`istatistikSatirlari`: mükerrer ham kayıtlar `kayitlariYukle`de zaten
 * tekilleştirilmiş; burada ikinci kez toplanmaz, satır başına tek sayım). Yalnız TAMAMLANMIŞ sezonlar (`sezon < baslangicYili`, `kullanildi !== false`) ve
 * motorun kabul ettiği en eski sezon (`baslangicYili − 10`) ve sonrası; daha eski sezon dörtlüye girmez (`eskiSezon` sayılır). Bilinmeyen değer −1'dir, sıfır sayılmaz:
 *  - dakika ≤ 0 olan satır dakika sayılmaz; sezonun hiç dakikalı satırı yoksa dakika −1 (maç bilinmiyorsa o da −1);
 *  - reyting = dakika ağırlıklı ortalama, yalnız reytingi olan satırlardan; hiç yoksa −1.
 *  - MOTOR SINIRI: sezon dakikası > 6000, maçı > 100 ya da reytingi 1000..10000 dışındaysa sezon [yıl, −1, −1, −1] yazılır (bilinmiyor); değer KIRPILMAZ ve uydurulmaz.
 *    Bu sezonlar `sinirDisi` listesinde ({ sezon, dakika, mac, reyting, neden:[…] }) döner; kaynak veri kontrolü için ham değerler korunur.
 * Satırı olmayan sezon dörtlüye girmez (bilinmiyor). Hiç sezon yoksa `sure` null (alan yazılmaz).
 */
export function oynamaKanitiAyrinti(istatistik, baslangicYili) {
  const bos = { sure: null, sinirDisi: [], eskiSezon: 0 };
  if (!Array.isArray(istatistik) || !Number.isInteger(baslangicYili)) return bos;
  const S = MOTOR_SURE_SINIRI;
  const enEski = baslangicYili - S.enEskiSezonFarki;
  const sezonlar = new Map();
  const eskiler = new Set();
  for (const r of istatistik) {
    if (!SURE_TURLERI.has(r.tur) || r.kullanildi === false || r.mukerrerBelirsiz || !Number.isInteger(r.sezon) || r.sezon >= baslangicYili) continue;
    if (r.sezon < enEski) { eskiler.add(r.sezon); continue; }
    const t = sezonlar.get(r.sezon) ?? { dk: 0, mac: 0, macBilinen: false, puanTop: 0, puanDk: 0 };
    if (Number.isFinite(r.min) && r.min > 0) {
      t.dk += r.min;
      if (Number.isFinite(r.mac) && r.mac >= 0) { t.mac += r.mac; t.macBilinen = true; }
      if (Number.isFinite(r.puan) && r.puan > 0) { t.puanTop += r.puan * r.min; t.puanDk += r.min; }
    }
    sezonlar.set(r.sezon, t);
  }
  const eskiSezon = eskiler.size;
  const cikti = [];
  const sinirDisi = [];
  for (const yil of [...sezonlar.keys()].sort((a, b) => b - a).slice(0, SURE_SEZON)) {
    const t = sezonlar.get(yil);
    const dk = t.dk > 0 ? Math.round(t.dk) : -1;
    const mac = t.dk > 0 && t.macBilinen ? t.mac : -1;
    const reyting = t.puanDk > 0 ? Math.round((t.puanTop / t.puanDk) * 1000) : -1;
    const neden = [];
    if (dk > S.dakika) neden.push('dakika');
    if (mac > S.mac) neden.push('mac');
    if (reyting !== -1 && (reyting < S.reytingEnAz || reyting > S.reytingEnCok)) neden.push('reyting');
    if (neden.length > 0) { sinirDisi.push({ sezon: yil, dakika: dk, mac, reyting, neden }); cikti.push(yil, -1, -1, -1); } else cikti.push(yil, dk, mac, reyting);
  }
  return { sure: cikti.length > 0 ? cikti : null, sinirDisi, eskiSezon };
}

/** Oyuncunun oynama kanıtı: düz dörtlüler [sezon, dakika, maç, reyting×1000], en yeni sezon önce, en çok `SURE_SEZON` sezon; AD İÇERMEZ. Ayrıntı: `oynamaKanitiAyrinti`. */
export function oynamaKaniti(istatistik, baslangicYili) {
  return oynamaKanitiAyrinti(istatistik, baslangicYili).sure;
}

/**
 * Bir sonuç satırını katman kaydına çevirir (ad, kulüp, API kimliği taşımaz). `baslangicYili` verilirse isteğe bağlı `sure` alanı yazılır.
 * `sayac` verilirse ({ sinirDisi: [], eskiSezon: 0 }) motor sınırını aşan sezonlar ve elenen eski sezon sayısı ona eklenir.
 */
export function oyuncuKaydi(s, baslangicYili = null, sayac = null) {
  const r = s.reyting;
  const ozellikler = {};
  for (const [ad, a] of Object.entries(r.adaylar ?? {})) {
    ozellikler[ad] = {
      deger: a.deger, onceki: a.onceki ?? null, aralik: a.aralik ?? null, guven: a.guven ?? r.guven ?? null, koken: a.koken, etiket: ETIKET[a.koken] ?? 'tahmin',
      uygulanir: a.uygulanir === true, neden: a.neden ?? null, ...(a.olcek ? { olcek: a.olcek } : {}),
    };
  }
  const ca = r.ca ? { deger: r.ca.aday, onceki: r.ca.onceki, aralik: r.ca.aralik ?? null, guven: r.ca.guven ?? r.guven ?? null, koken: r.ca.koken, etiket: ETIKET[r.ca.koken] ?? 'tahmin', uygulanir: r.ca.uygulanir === true, neden: r.ca.neden ?? null } : null;
  const yeni = s.yeni ?? null;
  const adaylar = (s.aliskan?.adaylar ?? []).map((h) => ({ k: h.k, z: h.z, guven: h.guven, uyum: h.uyum, uygulanir: h.uygulanir === true, neden: h.neden ?? null }));
  const kanit = baslangicYili === null ? null : oynamaKanitiAyrinti(s.istatistik, baslangicYili);
  const sure = kanit?.sure ?? null;
  if (sayac && kanit) { sayac.eskiSezon += kanit.eskiSezon; if (kanit.sinirDisi.length > 0) sayac.sinirDisi.push(...kanit.sinirDisi); }
  return {
    ...(yeni ? { caTuretilen: { deger: yeni.caYeni, onceki: yeni.caOnce, aralik: yeni.caAralik, etiket: 'tahmin', not: 'motor-formulu' }, ...(yeni.caAsiyorPA === true ? { caAsiyorPA: true } : {}) } : {}),
    ...(adaylar.length ? { aliskanlikAdaylari: adaylar } : {}),
    durum: r.durum, mevki: r.grup ?? null, dakika: r.dakika, etkinDakika: r.etkinDakika ?? null, guven: r.guven ?? null, sezonlar: r.sezonlar, eskiVeri: r.eskiVeri === true, veriYasi: r.veriYasi ?? null,
    ozellikler, ca,
    ...(sure ? { sure } : {}),
    degerGirdisi: { etiket: 'tahmin', performansEgilimi: s.deger?.performansEgilimi ?? null, sakatlikMacSayisi: s.deger?.sakatlikMacSayisi ?? {}, milliDakika: s.deger?.milliDakika ?? null },
  };
}

/** Katmanı kurar. `sonuc` = reyting-sonuc.json'daki satırlar ({oyunKimlik, reyting, deger}). */
export function katmanUret({ sonuc, baslangicYili, baslangicGunu, tarih, kip = KIP_TEMMUZ, kulupHaritasi = null, tarihliIslemler = null }) {
  const oyuncular = {};
  let yetersiz = 0;
  let adayAdet = 0;
  let caAdet = 0;
  const cakisma = [];
  const sayac = { sinirDisi: [], eskiSezon: 0 };
  const sinirOyuncu = new Set();
  for (const s of sonuc) {
    if (s.reyting.durum !== 'tamam') { yetersiz += 1; continue; }
    const once = sayac.sinirDisi.length;
    const k = oyuncuKaydi(s, baslangicYili, sayac);
    if (Object.keys(k.ozellikler).length === 0 && !k.ca) { sayac.sinirDisi.length = once; continue; } // katmana girmeyen oyuncunun sınır dışı sezonu yazılmadı: sayılmaz
    const anahtar = kimlikAnahtari(s.oyunKimlik);
    if (sayac.sinirDisi.length > once) sinirOyuncu.add(anahtar);
    if (oyuncular[anahtar]) cakisma.push(anahtar);
    oyuncular[anahtar] = k;
    adayAdet += Object.keys(k.ozellikler).length;
    if (k.ca) caAdet += 1;
  }
  // Güncel kip: kadro. Yalnız eşleşmiş oyuncular; API'nin son takımı döküm kulübüyle eşleşiyorsa o kulüp, eşleşmiyorsa null (oyun dünyasının dışına gitti); takım bilinmiyorsa kayıt YOK.
  let kadro = null;
  if (kip === KIP_GUNCEL && kulupHaritasi) {
    kadro = {};
    for (const s of sonuc) {
      if (s.apiGuncelTakim === null || s.apiGuncelTakim === undefined) continue;
      kadro[kimlikAnahtari(s.oyunKimlik)] = { kulup: kulupHaritasi.get(s.apiGuncelTakim) ?? null };
    }
  }
  const katman = {
    surum: KATMAN_SURUM, kip, tur: 'kalibrasyon-katmani', kaynak: 'api-football (yerel toplama)', uyari: UYARI_KATMAN, uretim: tarih, baslangicYili, baslangicGunu, kimlikKipi: 'sha256-16',
    etiketler: { 'api-olculen': 'API istatistiği özelliği doğrudan temsil eder', 'api-dolayli': 'API istatistiğinden dolaylı (0,4 katsayılı) tahmin', tahmin: 'API ölçmez; oyunun mevcut değeri kalır' },
    kokenTablosu: Object.fromEntries(OZELLIKLER.map((a) => [a, KOKEN[a]?.k ?? 'tahmin'])),
    tahminAlanlari: Object.fromEntries(TAHMIN_ALANLARI.map((a) => [a, 'tahmin'])),
    ozet: { eslesmisOyuncu: sonuc.length, yetersizVeri: yetersiz, katmandakiOyuncu: Object.keys(oyuncular).length, adayOzellik: adayAdet, caAdayi: caAdet, anahtarCakismasi: cakisma.length, sureSinirDisi: { oyuncu: sinirOyuncu.size, sezon: sayac.sinirDisi.length }, sureEskiSezon: sayac.eskiSezon, ...(kip === KIP_TEMMUZ && tarihliIslemler?.length ? { tarihliIslem: tarihliIslemler.length } : {}), ...(kadro ? { kadroKaydi: Object.keys(kadro).length, kadroDisinda: Object.values(kadro).filter((x) => x.kulup === null).length } : {}) },
    ...(kadro ? { kadro } : {}),
    // Yalnız 1 Temmuz kipinde: kaynak denetiminde `dogrulanmis` çıkan, başlangıçtan sonra tarihli transferler (motor yalnız bu alanı okur; güncel kadro kipinde yazılmaz).
    ...(kip === KIP_TEMMUZ && tarihliIslemler && tarihliIslemler.length > 0 ? { tarihliIslemler } : {}),
    oyuncular,
  };
  return katman;
}

const IZINLI_ANAHTAR = new Set(['durum', 'mevki', 'dakika', 'etkinDakika', 'guven', 'sezonlar', 'eskiVeri', 'veriYasi', 'ozellikler', 'ca', 'degerGirdisi', 'deger', 'onceki', 'aralik', 'koken', 'etiket', 'uygulanir', 'neden', 'olcek', 'performansEgilimi', 'sakatlikMacSayisi', 'milliDakika', 'kip', 'caTuretilen', 'caAsiyorPA', 'aliskanlikAdaylari', 'sure', 'k', 'z', 'uyum', 'not', 'kulup']);
const KOD = /^[A-Za-z0-9_.-]+$/;

/** Katmanda ad/kimlik sızıntısı denetimi: yalnız izinli anahtarlar; metin değerleri yalnız kısa kodlar; (varsa) paket adlarıyla çakışma yok. */
export function katmanDogrula(katman, dok = null) {
  const sorun = [];
  if (katman.surum !== KATMAN_SURUM) sorun.push(`sürüm ${katman.surum}`);
  if (katman.kip !== KIP_TEMMUZ && katman.kip !== KIP_GUNCEL) sorun.push(`kip ${katman.kip}`);
  if (katman.kip === KIP_TEMMUZ && katman.kadro !== undefined) sorun.push('temmuz-2026 katmanında kadro olamaz');
  // PA hiçbir yerde olmaz (anahtar adı olarak da); katman metninde pa/potentialAbility geçmez.
  const paEsle = /"(pa|potentialAbility|pa0|paOneri)":/.exec(JSON.stringify({ o: katman.oyuncular, k: katman.kadro })); // yalnız ANAHTAR olarak (değer olarak "pa" geçebilir)
  if (paEsle) sorun.push(`PA alanı: ${paEsle[1]}`);
  const kulupAnahtarlari = new Set();
  if (dok) for (const n of dok.nations ?? []) for (const l of n.leagues ?? []) for (const c of l.clubs ?? []) kulupAnahtarlari.add(kulupAnahtari(n.code, c.name));
  if (katman.kadro !== undefined) {
    for (const [h, x] of Object.entries(katman.kadro)) {
      if (!/^h[0-9a-f]{16}$/.test(h)) sorun.push(`kadro.${h}: kimlik biçimi`);
      else if (!x || typeof x !== 'object' || Object.keys(x).some((k) => k !== 'kulup')) sorun.push(`kadro.${h}: yalnız kulup alanı`);
      else if (x.kulup !== null && (typeof x.kulup !== 'string' || !/^k[0-9a-f]{16}$/.test(x.kulup) || (dok && !kulupAnahtarlari.has(x.kulup)))) sorun.push(`kadro.${h}: kulüp anahtarı biçimi/dökümde yok`);
    }
  }
  if (katman.tarihliIslemler !== undefined) {
    if (katman.kip !== KIP_TEMMUZ) sorun.push('güncel katmanda tarihliIslemler olamaz');
    if (!Array.isArray(katman.tarihliIslemler)) sorun.push('tarihliIslemler dizi değil');
    else {
      const IZIN = new Set(['o', 't', 'tur', 'cikan', 'giren', 'ucret', 'guven']);
      const TURLER = new Set(['kalici', 'kiralik', 'kiralik-donus', 'serbest']);
      const kulupOk = (v) => v === null || (typeof v === 'string' && /^k[0-9a-f]{16}$/.test(v) && (!dok || kulupAnahtarlari.has(v)));
      katman.tarihliIslemler.forEach((x, i) => {
        const yer = `tarihliIslemler[${i}]`;
        if (!x || typeof x !== 'object' || Object.keys(x).some((k) => !IZIN.has(k))) { sorun.push(`${yer}: izinli olmayan anahtar`); return; }
        if (!/^h[0-9a-f]{16}$/.test(x.o ?? '')) sorun.push(`${yer}: oyuncu kimliği biçimi`);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(x.t ?? '')) sorun.push(`${yer}: tarih biçimi`);
        if (!TURLER.has(x.tur)) sorun.push(`${yer}: tür`);
        if (!kulupOk(x.cikan) || !kulupOk(x.giren)) sorun.push(`${yer}: kulüp anahtarı biçimi/dökümde yok`);
        if (x.guven !== 'dogrulanmis') sorun.push(`${yer}: yalnız doğrulanmış işlem yazılır`);
        if (x.ucret !== undefined && !(Number.isInteger(x.ucret) && x.ucret > 0)) sorun.push(`${yer}: ücret`);
      });
    }
  }
  // Oynama kanıtı (`sure`): yalnız tam sayı dörtlüleri [sezon, dakika, maç, reyting×1000], en çok SURE_SEZON sezon, en yeni önce; ad ya da metin taşıyamaz.
  for (const [h, o] of Object.entries(katman.oyuncular ?? {})) {
    if (o?.sure === undefined) continue;
    const v = o.sure;
    const dortlu = Array.isArray(v) && v.length > 0 && v.length % 4 === 0 && v.length <= 4 * SURE_SEZON && v.every((x) => Number.isInteger(x));
    const sirali = dortlu && v.every((x, i) => i % 4 !== 0 || i === 0 || x < v[i - 4]);
    if (!dortlu || !sirali) sorun.push(`oyuncular.${h}.sure: tam sayı dörtlüleri, en yeni sezon önce, en çok ${SURE_SEZON} sezon`);
  }
  const adlar = new Set();
  if (dok) {
    for (const n of dok.nations ?? []) for (const l of n.leagues ?? []) for (const c of l.clubs ?? []) {
      adlar.add(normalize(c.name));
      for (const p of c.players ?? []) { adlar.add(normalize(p.last)); adlar.add(normalize(`${p.first} ${p.last}`)); }
    }
    adlar.delete('');
  }
  const gez = (v, yolu, anahtarOgesi) => {
    if (v === null || typeof v === 'number' || typeof v === 'boolean') return;
    if (typeof v === 'string') {
      if (!KOD.test(v)) sorun.push(`${yolu}: kod olmayan metin`);
      else if (adlar.has(normalize(v))) sorun.push(`${yolu}: paket adıyla çakışıyor`);
      return;
    }
    if (Array.isArray(v)) { v.forEach((x, i) => gez(x, `${yolu}[${i}]`, false)); return; }
    for (const [k, x] of Object.entries(v)) {
      // Özellik adları (ATTR_KEYS), oyuncu kimlik özetleri ve sezon yılları anahtar olarak serbesttir; diğer anahtarlar izinli listeden olmalı.
      const serbest = anahtarOgesi || OZELLIKLER.includes(k) || /^h[0-9a-f]{16}$/.test(k) || /^\d{4}$/.test(k);
      if (!serbest && !IZINLI_ANAHTAR.has(k)) sorun.push(`${yolu}.${k}: izinli olmayan anahtar`);
      gez(x, `${yolu}.${k}`, false);
    }
  };
  gez(katman.oyuncular, 'oyuncular', false);
  // Üst düzey alanlar da ad taşımaz (kadro kulüp anahtarı dökümdeki kulüp kimliğidir ve yukarıda ayrıca denetlenir).
  for (const [k, v] of Object.entries(katman)) if (!['oyuncular', 'kadro', 'tarihliIslemler'].includes(k) && typeof v === 'string' && adlar.has(normalize(v))) sorun.push(`${k}: paket adıyla çakışıyor`);
  return { ok: sorun.length === 0, sorunlar: sorun.slice(0, 20), toplam: sorun.length };
}

/**
 * Katmanın OYUN MOTORUNDA kabul edilip edilmeyeceğinin saf JS karşılığı (KAYNAK: src/engine/datapack/localCalibration.ts `parseLocalLayer`, `parseSure`,
 * `parseMoves`, `parseAdjust`). Motor kurala uymayan bütün katmanı `game.invalidOptions` ile REDDEDER ve oyun katmanı sessizce yok sayar; bu işlev aynı
 * kuralları uygular ve ihlal listesi döndürür (oyuncu kimliği h…, ad içermez). Motorun reddetmediği (tek kaydı atlayıp devam ettiği) durumlar ihlal DEĞİLDİR.
 * `baslangicYili`: oyunun kariyer başlangıç yılı (motor `START_YEAR`). Her ihlal: { oyuncu: 'h…'|null, alan, kod (motorun `reason`ı), neden, sezon? }.
 * Motor ilk ihlalde durur; bu işlev bütün sezon ihlallerini listeler, ama karar (kabul = ihlal yok) motorunkiyle aynıdır
 * (tests/apifootball/katmanMotorUyumu.test.ts motorla çapraz doğrular).
 */
export function katmanMotorUyumu(katman, baslangicYili) {
  const ihlaller = [];
  const S = MOTOR_SURE_SINIRI;
  const MAX_OYUNCU = 200_000; // motor MAX_PLAYERS
  const MAX_ISLEM = 200_000; // motor MAX_MOVES
  const kayitMi = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
  const ekle = (oyuncu, alan, kod, neden, sezon) => ihlaller.push({ oyuncu, alan, kod, neden, ...(sezon !== undefined ? { sezon } : {}) });
  const sonuc = () => ({ kabul: ihlaller.length === 0, ihlaller, oyuncuSayisi: new Set(ihlaller.map((x) => x.oyuncu).filter(Boolean)).size, sezonSayisi: ihlaller.filter((x) => x.sezon !== undefined).length });
  if (!kayitMi(katman)) { ekle(null, 'katman', 'notObject', 'katman nesne değil'); return sonuc(); }
  if (katman.surum !== 1) ekle(null, 'surum', 'version', `sürüm ${String(katman.surum)} (motor: 1)`);
  if (katman.tur !== undefined && katman.tur !== 'kalibrasyon-katmani') ekle(null, 'tur', 'type', `tür ${String(katman.tur)}`);
  if (katman.kimlikKipi !== undefined && katman.kimlikKipi !== 'sha256-16') ekle(null, 'kimlikKipi', 'keyMode', `kimlik kipi ${String(katman.kimlikKipi)}`);
  if (katman.baslangicYili !== undefined && katman.baslangicYili !== baslangicYili) ekle(null, 'baslangicYili', 'startYear', `başlangıç yılı ${String(katman.baslangicYili)} (oyun: ${baslangicYili})`);
  const kip = katman.kip ?? 'temmuz-2026';
  if (kip !== 'temmuz-2026' && kip !== 'guncel-2026-27') ekle(null, 'kip', 'kip', `kip ${String(kip)}`);
  const src = katman.oyuncular;
  if (src !== undefined && !kayitMi(src)) { ekle(null, 'oyuncular', 'players', 'oyuncular nesne değil'); return sonuc(); }
  const anahtarlar = Object.keys(src ?? {}).sort();
  if (anahtarlar.length > MAX_OYUNCU) ekle(null, 'oyuncular', 'tooMany', `${anahtarlar.length} oyuncu (üst sınır ${MAX_OYUNCU})`);
  for (const h of anahtarlar) {
    const rec = src[h];
    // Motor: anahtar biçimi bozuk ya da `ozellikler` nesne değilse kayıt ATLANIR (sure okunmaz); aksi hâlde `sure` varsa mutlaka doğrulanır.
    if (!/^h[0-9a-f]{16}$/.test(h) || !kayitMi(rec) || !kayitMi(rec.ozellikler)) continue;
    if (rec.sure === undefined) continue;
    const v = rec.sure;
    if (!Array.isArray(v) || v.length === 0 || v.length % 4 !== 0 || v.length > 4 * SURE_SEZON) { ekle(h, 'sure', 'sure', 'sure biçimi: tam dörtlüler, en çok 3 sezon'); continue; }
    let onceki = baslangicYili;
    for (let i = 0; i < v.length; i += 4) {
      const [y, m, a, r] = [v[i], v[i + 1], v[i + 2], v[i + 3]];
      const sezon = Number.isInteger(y) ? y : undefined;
      if (![y, m, a, r].every((x) => typeof x === 'number' && Number.isInteger(x))) { ekle(h, 'sure', 'sure', 'sure değeri tam sayı değil', sezon); continue; }
      if (y >= onceki || y < baslangicYili - S.enEskiSezonFarki) ekle(h, 'sure.sezon', 'sure', `sezon ${y} aralık dışı (en yeni önce, kesin azalan, ${baslangicYili - S.enEskiSezonFarki}..${baslangicYili - 1})`, y);
      if (m < -1 || m > S.dakika) ekle(h, 'sure.dakika', 'sure', `dakika ${m} (üst sınır ${S.dakika})`, y);
      if (a < -1 || a > S.mac) ekle(h, 'sure.mac', 'sure', `maç ${a} (üst sınır ${S.mac})`, y);
      if (r !== -1 && (r < S.reytingEnAz || r > S.reytingEnCok)) ekle(h, 'sure.reyting', 'sure', `reyting ${r} (−1 ya da ${S.reytingEnAz}..${S.reytingEnCok})`, y);
      onceki = y;
    }
  }
  if (kip === 'guncel-2026-27' && katman.kadro !== undefined && !kayitMi(katman.kadro)) ekle(null, 'kadro', 'squad', 'kadro nesne değil');
  if (katman.tarihliIslemler !== undefined && katman.tarihliIslemler !== null) {
    if (!Array.isArray(katman.tarihliIslemler)) ekle(null, 'tarihliIslemler', 'moves', 'tarihliIslemler dizi değil');
    else if (katman.tarihliIslemler.length > MAX_ISLEM) ekle(null, 'tarihliIslemler', 'movesTooMany', `${katman.tarihliIslemler.length} işlem (üst sınır ${MAX_ISLEM})`);
  }
  if (katman.kulupAyari !== undefined && katman.kulupAyari !== null) {
    const a = katman.kulupAyari;
    if (!kayitMi(a)) ekle(null, 'kulupAyari', 'adjust', 'kulupAyari nesne değil');
    else {
      if (a.surum !== 1) ekle(null, 'kulupAyari.surum', 'adjustVersion', `ayar sürümü ${String(a.surum)}`);
      if (a.tur !== undefined && a.tur !== 'kulup-ayari') ekle(null, 'kulupAyari.tur', 'adjustType', `ayar türü ${String(a.tur)}`);
      if (a.baslangicYili !== undefined && a.baslangicYili !== baslangicYili) ekle(null, 'kulupAyari.baslangicYili', 'adjustStartYear', `ayar başlangıç yılı ${String(a.baslangicYili)}`);
      if (kayitMi(a.oyuncular) && Object.keys(a.oyuncular).length > MAX_OYUNCU) ekle(null, 'kulupAyari.oyuncular', 'adjustTooMany', 'ayarda çok oyuncu');
    }
  }
  return sonuc();
}

/** İhlal listesinin kısa, AD İÇERMEYEN metni (hata iletisi ve rapor için). */
export function motorUyumuMetni(u, enCok = 5) {
  if (u.kabul) return 'Motor katmanı kabul eder.';
  const ornek = u.ihlaller.slice(0, enCok).map((x) => `${x.oyuncu ?? 'katman'}${x.sezon !== undefined ? ` (sezon ${x.sezon})` : ''}: ${x.neden}`);
  return `Motor katmanı REDDEDER: ${u.ihlaller.length} ihlal (${u.oyuncuSayisi} oyuncu, ${u.sezonSayisi} sezon). Örnek: ${ornek.join('; ')}${u.ihlaller.length > enCok ? ' …' : ''}`;
}

/**
 * Eski ↔ yeni karşılaştırma. Örneklem: en az `enAz` oyuncu hedeflenir (değişen özelliği olanlar önce, sonra kalanlar); yeterli oyuncu yoksa rapor bunu açıkça yazar.
 * Ad içermez (oyuncu = kimlik özeti).
 */
export function karsilastirma(sonuc, { enAz = 100 } = {}) {
  const tamam = sonuc.filter((s) => s.reyting.durum === 'tamam' && s.kategori !== 'oyun-verisi-yok'); // hedef = hesaplanan ve oyun verisi olan (pilot-hedef.mjs ile aynı ölçüt)
  const satir = tamam.map((s) => {
    const ad = Object.entries(s.reyting.adaylar ?? {}).filter(([, a]) => a.onceki !== null && a.olcek === undefined);
    const farklar = ad.map(([k, a]) => ({ k, fark: (a.deger - a.onceki) / 10, a }));
    return {
      id: kimlikAnahtari(s.oyunKimlik), ulke: s.ulke, tier: s.tier, yas: s.yas, mevki: s.reyting.grup ?? '', dakika: s.reyting.dakika, guven: s.reyting.guven ?? '', eski: s.reyting.eskiVeri === true,
      caOnce: s.reyting.ca?.onceki ?? '', caSonra: s.reyting.ca?.aday ?? '', caAralik: s.reyting.ca?.aralik ?? null,
      aday: farklar.length, degisen: farklar.filter((f) => f.fark !== 0).length, ortMutlak: farklar.length ? Number(ortalama(farklar.map((f) => Math.abs(f.fark))).toFixed(2)) : 0,
      farklar,
    };
  });
  const sirali = [...satir].sort((a, b) => b.degisen - a.degisen || (a.id < b.id ? -1 : 1));
  const ornek = sirali.slice(0, Math.max(enAz, 0));
  const ozellikBasina = new Map();
  let aralikIcinde = 0;
  let aralikToplam = 0;
  for (const s of tamam) {
    for (const [k, a] of Object.entries(s.reyting.adaylar ?? {})) {
      if (a.olcek !== undefined || a.onceki === null) continue;
      const m = ozellikBasina.get(k) ?? { adet: 0, topMutlak: 0, topFark: 0, koken: a.koken };
      m.adet += 1;
      m.topMutlak += Math.abs(a.deger - a.onceki) / 10;
      m.topFark += (a.deger - a.onceki) / 10;
      ozellikBasina.set(k, m);
      if (a.aralik) { aralikToplam += 1; if (a.onceki >= a.aralik[0] && a.onceki <= a.aralik[1]) aralikIcinde += 1; }
    }
  }
  const caFark = satir.filter((x) => x.caOnce !== '' && x.caSonra !== '').map((x) => x.caSonra - x.caOnce);
  return {
    toplamTamam: tamam.length, ornekAdet: ornek.length, hedefKarsilandi: ornek.length >= enAz, enAz, satir, ornek,
    ozellikler: [...ozellikBasina.entries()].map(([k, m]) => ({ ozellik: k, koken: m.koken, adet: m.adet, ortMutlak: Number((m.topMutlak / m.adet).toFixed(2)), ortYonlu: Number((m.topFark / m.adet).toFixed(2)) })).sort((a, b) => b.adet - a.adet),
    ca: { adet: caFark.length, ortFark: caFark.length ? Number(ortalama(caFark).toFixed(2)) : null, ortMutlak: caFark.length ? Number(ortalama(caFark.map(Math.abs)).toFixed(2)) : null },
    eskiOncekiAralikta: aralikToplam ? { icinde: aralikIcinde, toplam: aralikToplam, oran: Number((aralikIcinde / aralikToplam).toFixed(3)) } : null,
  };
}

export function karsilastirmaMetni(k) {
  const L = ['# Kalibrasyon: eski ↔ yeni karşılaştırma (yerel, Git dışı)', '', UYARI_KATMAN, ''];
  L.push(`Reytingi hesaplanan oyuncu: ${k.toplamTamam}; rapordaki örneklem: ${k.ornekAdet} (hedef en az ${k.enAz}: ${k.hedefKarsilandi ? 'karşılandı' : 'KARŞILANMADI; yeterli sayıda eşleşmiş, dakikası yeterli oyuncu yok'}).`);
  L.push('Not: Bu bir tutarlılık karşılaştırmasıdır; adayların futbol açısından doğruluğu gerçek veriyle ölçülmeden doğrulanmış sayılmaz.', '');
  L.push(`CA: ${k.ca.adet} oyuncuda aday var; ortalama fark ${k.ca.ortFark ?? 'veri yok'}, ortalama mutlak fark ${k.ca.ortMutlak ?? 'veri yok'}.`);
  if (k.eskiOncekiAralikta) L.push(`Eski değer, adayın %80 güven aralığında kalan özellik oranı: %${(k.eskiOncekiAralikta.oran * 100).toFixed(1)} (${k.eskiOncekiAralikta.icinde}/${k.eskiOncekiAralikta.toplam}).`);
  L.push('', '## Özellik başına değişim (1-20 ölçeği)', '', '| Özellik | Köken | Aday | Ort. mutlak fark | Ort. yönlü fark |', '|---|---|---|---|---|');
  for (const o of k.ozellikler) L.push(`| ${o.ozellik} | ${o.koken} | ${o.adet} | ${o.ortMutlak} | ${o.ortYonlu} |`);
  L.push('', '## Örneklem (oyuncu = kimlik özeti; ad yok)', '', '| Oyuncu | Ülke | Kademe | Yaş | Mevki | Dakika | Güven | CA önce→sonra | Değişen/Aday | Ort. mutlak fark |', '|---|---|---|---|---|---|---|---|---|---|');
  for (const x of k.ornek) L.push(`| ${x.id} | ${x.ulke} | ${x.tier} | ${x.yas} | ${x.mevki} | ${x.dakika} | ${x.guven} | ${x.caOnce}→${x.caSonra} | ${x.degisen}/${x.aday} | ${x.ortMutlak} |`);
  return `${L.join('\n')}\n`;
}

/**
 * İçe aktarma. Girdi: oyun-paketi.json + esleme.json (önce `api:paket`, `api:match`). Reytingi iki kipte (temmuz-2026 ve guncel-2026-27) yeniden hesaplar;
 * iki katman dosyasını ve karşılaştırma raporunu yerel klasöre yazar. Pakete HİÇBİR ŞEY yazılmaz.
 * @returns {{yol:string, yolGuncel:string, ozet:object, ozetGuncel:object, dogrulama:object, dogrulamaGuncel:object, karsilastirma:object}}
 */
export function iceAktar({ env = process.env, simdi = () => Date.now(), enAz = 100 } = {}) {
  const klasor = veriKlasoru(env);
  const dok = jsonOku(yol(klasor, 'oyun-paketi.json'), null);
  const esleme = jsonOku(yol(klasor, 'esleme.json'), null);
  if (!dok || !esleme) {
    throw new Error('İçe aktarma için oyun-paketi.json ve esleme.json gerekli: önce `npm run api:paket` ve `npm run api:match` (menü: 7).');
  }
  const baslangicGunu = `${dok.startDay.year}-${String(dok.startDay.month).padStart(2, '0')}-${String(dok.startDay.day).padStart(2, '0')}`;
  const kulupHaritasi = new Map();
  const kodAd = new Map(); // döküm kulüp anahtarı → motorun kulüp anahtarı (k + özet(ülke|ad))
  for (const n of dok.nations) for (const l of n.leagues) for (const c of l.clubs) if (c.key) kodAd.set(c.key, kulupAnahtari(n.code, c.name));
  for (const k of esleme.kulupler ?? []) if (k.oyunKulupKey && kodAd.has(k.oyunKulupKey)) kulupHaritasi.set(k.apiTakimId, kodAd.get(k.oyunKulupKey));
  // Doğrulanmış tarihli transferler (sorgu 0; diskteki ham kayıtlar). Hesaplanamazsa katman bu alan olmadan üretilir (eski davranış).
  const tarihliIslemler = (() => {
    try { return katmanIslemleri(ayrilisKanitlari({ dok, esleme, depo: new Depo(klasor) }), { kulupHaritasi, baslangicGunu }); } catch { return []; }
  })();
  const hedef = yerelKlasoru(env);
  const tarih = new Date(simdi()).toISOString();
  const cikti = {};
  const manifest = {};
  // Önce iki katman da kurulur ve doğrulanır; motor uyumu ihlali varsa HİÇBİR dosya yazılmaz (oyun katmanı bütün olarak reddeder ve sessizce yok sayar).
  const kurulan = {};
  for (const kip of [KIP_TEMMUZ, KIP_GUNCEL]) {
    reytingHesapla({ env, kip });
    const r = jsonOku(yol(klasor, kip === KIP_GUNCEL ? 'reyting-sonuc-guncel.json' : 'reyting-sonuc.json'), null);
    if (!r) throw new Error('reyting-sonuc dosyası üretilemedi.');
    const katman = katmanUret({ sonuc: r.sonuc, baslangicYili: dok.startYear, baslangicGunu, tarih, kip, kulupHaritasi, tarihliIslemler });
    const dogrulama = katmanDogrula(katman, dok);
    if (!dogrulama.ok) throw new Error(`Katman (${kip}) ad/kimlik denetimini geçemedi (${dogrulama.toplam} sorun): ${dogrulama.sorunlar.slice(0, 3).join('; ')}`);
    const motorUyumu = katmanMotorUyumu(katman, dok.startYear);
    if (!motorUyumu.kabul) throw new Error(`Katman (${kip}) oyun motorunda kabul edilmez; YAZILMADI. ${motorUyumuMetni(motorUyumu)}`);
    kurulan[kip] = { katman, dogrulama, motorUyumu, sonuc: r.sonuc };
  }
  for (const kip of [KIP_TEMMUZ, KIP_GUNCEL]) {
    const { katman, dogrulama, motorUyumu, sonuc } = kurulan[kip];
    const metin = JSON.stringify(katman);
    atomikYaz(yol(hedef, KATMAN_DOSYALARI[kip]), metin);
    manifest[kip] = { dosya: KATMAN_DOSYALARI[kip], sha256: createHash('sha256').update(metin).digest('hex'), ozet: katman.ozet };
    cikti[kip] = { yol: yol(hedef, KATMAN_DOSYALARI[kip]), ozet: katman.ozet, dogrulama, motorUyumu, sonuc };
  }
  const k = karsilastirma(cikti[KIP_TEMMUZ].sonuc, { enAz });
  atomikYaz(yol(hedef, 'karsilastirma.md'), karsilastirmaMetni(k));
  atomikYaz(yol(hedef, 'karsilastirma.csv'), csvYaz([
    ['id', 'ulke', 'kademe', 'yas', 'mevki', 'dakika', 'guven', 'caOnce', 'caSonra', 'adayOzellik', 'degisenOzellik', 'ortMutlakFark_1_20'],
    ...k.satir.map((x) => [x.id, x.ulke, x.tier, x.yas, x.mevki, x.dakika, x.guven, x.caOnce, x.caSonra, x.aday, x.degisen, x.ortMutlak]),
  ]));
  atomikYaz(yol(hedef, 'MANIFEST.json'), { surum: KATMAN_SURUM, katmanlar: manifest, uretim: tarih, uyari: UYARI_KATMAN });
  const t = cikti[KIP_TEMMUZ];
  const g = cikti[KIP_GUNCEL];
  return {
    yol: t.yol, yolGuncel: g.yol, ozet: t.ozet, ozetGuncel: g.ozet, dogrulama: t.dogrulama, dogrulamaGuncel: g.dogrulama, motorUyumu: t.motorUyumu, motorUyumuGuncel: g.motorUyumu,
    karsilastirma: { ornekAdet: k.ornekAdet, hedefKarsilandi: k.hedefKarsilandi, toplamTamam: k.toplamTamam },
  };
}
