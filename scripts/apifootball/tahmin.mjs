// Sorgu sayısı, süre ve kapsam tahmini (SORGU GÖNDERMEZ; anahtar gerekmez). `plan` komutu ve her işlemin öncesindeki özet bunu kullanır.
// Tahminler gerçek yanıtlar gelene kadar VARSAYIMDIR (planlayici.mjs TAHMIN); indirilmiş sayfalar/takım listeleri varsa ölçülen değerler kullanılır.

import { Depo, Kota } from './depo.mjs';
import { MIN_ARALIK_MS, SERT_DAKIKA, SERT_GUNLUK, jsonOku, kotaSiniri, payYuzdeOku, veriKlasoru, yol } from './ortak.mjs';
import { PILOT_TAMAMLA_SEZONLAR, Planlayici, TAHMIN, havuzOku, pilotTamamlaHedefleri, planlayiciYap } from './planlayici.mjs';
import { paketKulupleri, tabloOku } from './kimlik.mjs';
import { PILOT, pilotKulupleri } from './dogrula.mjs';
import { ULKE_ADI } from './ulkeler.mjs';
import { cozucuAl, kulupGoster } from './gosterim-ad.mjs';

export const ASAMA_AD = {
  durum: 'Paket ve limit denetimi (/status)',
  'lig-kapsam': 'Ülke lig listeleri',
  'dogrulama-takim': 'Lig doğrulama: aday lig takım listeleri',
  takimlar: 'Takım listeleri (lig+sezon)',
  kadro: 'Kadrolar',
  'oyuncu-istatistik': 'Oyuncu sezon istatistikleri (1. sayfalar)',
  'oyuncu-istatistik-sayfa': 'Oyuncu sezon istatistikleri (2. ve sonraki sayfalar)',
  'takim-istatistik': 'Takım istatistikleri',
  'teknik-direktor': 'Teknik direktörler',
  transfer: 'Transferler',
  sakatlik: 'Sakatlıklar',
  'kupa-oyuncu': 'UEFA yarışmaları: oyuncu istatistikleri (1. sayfalar)',
  'kupa-oyuncu-sayfa': 'UEFA yarışmaları: oyuncu istatistikleri (diğer sayfalar)',
  'kupa-sakatlik': 'UEFA yarışmaları: sakatlıklar',
  'strateji-yoklama': 'Strateji yoklaması (lig oyuncu sayfa sayısı ölçümü)',
  'eksik-tamamlama': 'Eksik oyuncu tamamlama',
  profil: 'Oyuncu profilleri',
  'pilot-tamamlama': 'Pilot tamamlama: oyuncu başına eksik sezon (players?id&season)',
};

/** Planı (ağsız) sayar: aşama aşama toplam / biten / kalan istek; takım listesi gibi ön koşul inmemişse varsayımla (tahmini) sayılır. */
export function planSay(plan) {
  plan.hepsi = true;
  plan.tahminKipi = true;
  const asama = new Map();
  try {
    for (const it of plan.isler()) {
      const n = it.adet ?? 1;
      const a = asama.get(it.tur) ?? { tur: it.tur, toplam: 0, biten: 0, tahmini: 0 };
      a.toplam += n;
      if (it.tahmin) a.tahmini += n;
      else if (it.bitti) a.biten += n;
      asama.set(it.tur, a);
    }
  } finally {
    plan.hepsi = false;
    plan.tahminKipi = false;
  }
  const liste = [...asama.values()].map((a) => ({ ...a, kalan: a.toplam - a.biten }));
  const topla = (k) => liste.reduce((s, a) => s + a[k], 0);
  return { asamalar: liste, toplam: topla('toplam'), biten: topla('biten'), kalan: topla('kalan'), tahmini: topla('tahmini') };
}

/** Bugünün kota durumu (defter + paket limiti + sert sınırlar). */
export function kotaOzeti({ depo, kota, env = process.env, payYuzde }) {
  const paket = depo.paket();
  const siniri = paket?.limitGun > 0 ? kotaSiniri(paket.limitGun, payYuzdeOku(env, payYuzde)) : { kullan: 95, pay: 5 };
  return { limit: siniri.kullan, pay: siniri.pay, kullanilan: kota.d.kullanilan, bugunHak: kota.kalanTahmin(siniri.kullan, siniri.pay), plan: paket?.plan ?? null, paketLimit: paket?.limitGun ?? null };
}

/** Kalan sorgu sayısından süre ve gün tahmini. Süre en az `aralik` ms × sorgu; ağ gecikmesi (≈0,4 sn/sorgu varsayımı) eklenirse üst değer. */
export function sureTahmini(kalan, kotaOz, aralikMs = MIN_ARALIK_MS) {
  const enAzDk = (kalan * aralikMs) / 60000;
  const tipikDk = (kalan * Math.max(aralikMs, 400)) / 60000;
  const bugun = Math.min(kalan, kotaOz.bugunHak);
  const artan = Math.max(0, kalan - bugun);
  const ekGun = artan === 0 ? 0 : Math.ceil(artan / Math.max(1, kotaOz.limit));
  return { enAzDk, tipikDk, bugunSorgu: bugun, tasar: artan > 0, ekGun, bitisGunu: ekGun + (bugun > 0 || kalan === 0 ? 1 : 0) };
}

const dk = (x) => (x < 1 ? `${Math.max(1, Math.round(x * 60))} sn` : x < 120 ? `${Math.round(x)} dk` : `${(x / 60).toFixed(1)} saat`);

// --- doğrulama tahmini ---

/** Doğrulama için hedef ülkeler: oyun paketi dökümündeki 12 lig ülkesi ve havuz ülkeleri (kapsam 'tur1': yalnız Türkiye 1. kademe). */
export function dogrulamaUlkeleri(dok, kapsam = 'tum') {
  const ulkeler = [];
  for (const n of dok?.nations ?? []) {
    const ad = ULKE_ADI[n.code];
    if (!ad) continue;
    const tier1 = n.leagues.some((l) => l.tier === 1);
    const havuz = n.leagues.some((l) => l.tier === 0);
    if (!tier1 && !havuz) continue;
    if (kapsam === 'tur1' && n.code !== 'TUR') continue;
    ulkeler.push({ kod: n.code, ad, havuz, kademeler: n.leagues.filter((l) => l.tier >= 0).map((l) => l.tier) });
  }
  return ulkeler;
}

/** Doğrulamanın tahmini sorgu sayısı (beklenen ve üst sınır). Zaten doğrulanmış ülkeler/inmiş listeler 0 sayılır. */
export function dogrulamaTahmini(depo, dok, kapsam = 'tum', enCokAday = 6) {
  const ligler = depo.ligler()?.ligler ?? [];
  const asamalar = [];
  let beklenen = 0;
  let ust = 0;
  const ekle = (ad, b, u) => { asamalar.push({ ad, beklenen: b, ust: u }); beklenen += b; ust += u; };
  let ligSorgu = 0;
  let takimB = 0;
  let takimU = 0;
  for (const u of dogrulamaUlkeleri(dok, kapsam)) {
    if (!depo.hamVar('leagues', { country: u.ad })) ligSorgu += 1;
    const hedef = ligler.filter((l) => l.kod === u.kod);
    const tamam = hedef.length > 0 && hedef.every((l) => l.durum === 'dogrulandi');
    if (tamam) continue;
    takimB += u.havuz ? 2 : 4;
    takimU += enCokAday;
  }
  ekle('Ülke lig listeleri (/leagues?country)', ligSorgu, ligSorgu);
  ekle('Aday lig takım listeleri (/teams?league&season)', takimB, takimU);
  if (kapsam !== 'tur1') {
    const k = depo.ligler()?.avrupaKupalari;
    const var_ = k && (k.durum === 'dogrulandi');
    ekle('UEFA yarışmalarını bulma (/leagues?country=World + aday takım listeleri)', var_ ? 0 : 7, var_ ? 0 : 13);
  }
  return { asamalar, beklenen, ust };
}

// --- ana plan ---

/**
 * @param mod 'dogrula' | 'pilot' | 'tam'
 * @returns { baslik, kapsam: string[], asamalar, kalan, tahmini, kota, sure, uyarilar }
 */
export function planOlustur({ env = process.env, isim = null, mod = 'tam', simdi = () => Date.now(), payYuzde, dogrulaKapsam = 'tum', pilot = null, pilotEk = 0, tamamlaSezonlar = null, tamSezon = false } = {}) {
  const klasor = veriKlasoru(env);
  const depo = new Depo(klasor, simdi);
  const kota = new Kota(klasor, simdi);
  const { dok } = havuzOku(klasor);
  const kotaOz = kotaOzeti({ depo, kota, env, payYuzde });
  const uyarilar = [];
  const kapsam = [];
  let asamalar = [];
  let kalan = 0;
  let tahmini = 0;
  let ust = null;
  const ligler = depo.ligler();

  if (mod === 'dogrula') {
    if (!dok) uyarilar.push('oyun-paketi.json yok: doğrulama için oyun paketi dökümü gerekir (ZIP içinde gelir).');
    const t = dogrulamaTahmini(depo, dok, dogrulaKapsam);
    asamalar = t.asamalar.map((a) => ({ ad: a.ad, toplam: a.beklenen, biten: 0, kalan: a.beklenen, ust: a.ust, tahmini: a.beklenen }));
    kalan = t.beklenen;
    tahmini = t.beklenen;
    ust = t.ust;
    for (const u of dogrulamaUlkeleri(dok, dogrulaKapsam)) kapsam.push(`${u.ad} (${u.havuz ? 'Avrupa havuzu: yalnız oyundaki kulüpler' : u.kademeler.filter((x) => x > 0).map((x) => `${x}. kademe`).join(' + ')})`);
    kapsam.push(dogrulaKapsam === 'tur1' ? 'Yalnız Türkiye 1. kademe ve pilot kulüpleri' : 'UEFA kulüp yarışmaları (üç yarışma, yapısal kurala göre)');
  } else {
    let plan;
    if (mod === 'pilot-tamamla') {
      // Eşleşmiş pilot oyuncuları için diskte satırı olmayan sezonlar: oyuncu başına 1 sorgu; sayı KESİN (disk durumundan).
      const spec = pilot ?? depo.calisma().pilot?.spec ?? jsonOku(yol(klasor, 'pilot.json'), null);
      const sezonlar = tamamlaSezonlar ?? PILOT_TAMAMLA_SEZONLAR;
      const h = spec?.teams?.length ? pilotTamamlaHedefleri(depo, klasor, { takimlar: spec.teams, sezonlar, tamSezon }) : { hedefler: [], oyuncuSayisi: 0, eslesen: 0 };
      plan = planlayiciYap(depo, klasor, { pilotTamamla: { hedefler: h.hedefler } });
      kapsam.push(`Pilot tamamlama: pilot kadrosundaki ${h.oyuncuSayisi} eşleşmiş oyuncu için ${sezonlar.join(', ')} sezonlarında diskte HİÇ satırı olmayan sezonlar${tamSezon ? ' (+ satırı olanlar da: başka kulüpteki bölümü için)' : ''}`, 'Her hedef 1 sorgu (players?id&season); diskte olan sorgu yeniden atılmaz; sayı kesindir', `Neden: pilot yalnız dört kulübün kendi sayfalarını indirir; oyuncuların önceki kulüplerdeki sezonları eksik olduğundan reyting "yetersiz veri" kalıyor.`);
      if (!spec?.teams?.length) uyarilar.push('Pilot henüz başlamamış (pilot.json/çalışma kaydı yok): önce menü 3.');
      else if (h.eslesen === 0) uyarilar.push('esleme.json yok ya da boş: önce menü 7 (oyuncuları eşleştir); tamamlama yalnız eşleşmiş oyuncular içindir.');
      else if (h.hedefler.length === 0) uyarilar.push('Eksik sezon yok: tamamlanacak sorgu kalmadı.');
    } else if (mod === 'pilot-ek') {
      // N kulüp daha: SORGU GÖNDERMEDEN maliyet. Sıradaki en yüksek itibarlı kulüpler; bu kulüplerin sorguları kadro + sezon sayfaları + istatistik + sakatlık + TD + transfer.
      const n = Math.max(1, Math.floor(pilotEk) || 1);
      const isimC = cozucuAl(isim, env); // gösterim adı (V8.1)
      const mevcut = depo.calisma().pilot?.spec?.teams?.length ?? PILOT.kulupSayisi;
      const hepsi = dok ? pilotKulupleri(dok, null, mevcut + n) : [];
      const yeni = hepsi.slice(mevcut);
      const tablo = tabloOku(klasor);
      const anahtar = new Map(paketKulupleri(dok, { kodlar: [PILOT.kod], kademe: PILOT.kademe }).map((k) => [k.kimlik, k.anahtar]));
      const durum = (c) => tablo?.kulupler?.[anahtar.get(c.kimlik)]?.durum ?? 'degerlendirilmedi';
      const sahte = Array.from({ length: yeni.length || n }, (_, i) => -(i + 1));
      plan = planlayiciYap(depo, klasor, { pilot: { league: -1, seasons: [2026, 2025, 2024, 2023], teams: sahte, ulke: 'x', kademe: 1, injuriesTakim: true } });
      kapsam.push(`Pilota ${yeni.length || n} kulüp DAHA eklenirse (şu an ${mevcut} kulüp; en yüksek itibardan sıradaki kulüpler; bu bir PLANDIR, hiçbir şey indirilmedi)`);
      for (const c of yeni) kapsam.push(`${kulupGoster(isimC, PILOT.kod, c.ad)} (itibar ${c.rep}) — kimlik durumu: ${durum(c)}`);
      kapsam.push('Yeni kulüplerin kimliği tabloda doğrulanmamışsa önce menü 2 (kulüp kimliği); sezonlar 2026-2023; mevcut dört kulübün indirilmiş verisi yeniden sorulmaz');
      kapsam.push('Eşleşen yeni oyuncuların önceki sezonları için sonradan menü "pilot tamamlama" ayrıca tahmin edilir');
    } else if (mod === 'pilot') {
      const p = pilot ?? jsonOku(yol(klasor, 'pilot.json'), null);
      const takimlar = p?.teams?.length ? p.teams : [-1, -2, -3, -4];
      const spec = { league: p?.league ?? -1, seasons: p?.seasons ?? [2026, 2025, 2024, 2023], teams: takimlar, ulke: p?.ulke ?? 'Turkey', kademe: 1, injuriesTakim: true };
      plan = planlayiciYap(depo, klasor, { pilot: spec });
      kapsam.push(`Pilot: Türkiye 1. kademe, oyun paketindeki en yüksek itibarlı ${takimlar.length} kulüp`, 'Sezonlar: 2026, 2025, 2024, 2023', 'Kadro, oyuncu istatistikleri (takım bazlı; UEFA yarışma satırları dahil), takım istatistikleri, sakatlık, teknik direktör, transfer');
      if (!p?.teams?.length) {
        const dg = dogrulamaTahmini(depo, dok, 'tur1');
        const ek = depo.ligler()?.ligler?.some((l) => l.anahtar === 'TUR-1' && l.durum === 'dogrulandi') ? 0 : dg.beklenen;
        if (ek > 0) { asamalar.push({ ad: 'Önce: Türkiye 1. kademe doğrulama (lig listesi + aday takım listeleri)', toplam: ek, biten: 0, kalan: ek, tahmini: ek }); kalan += ek; tahmini += ek; }
      }
    } else {
      plan = planlayiciYap(depo, klasor, {});
      const tam = plan.tamLigler();
      const hav = plan.havuzLigleri();
      const eksik = (ligler?.ligler ?? []).filter((l) => l.durum !== 'dogrulandi');
      if (!ligler) uyarilar.push('Lig doğrulaması yapılmamış (ligler.json yok): önce menü 2. Şu an hiçbir lig indirilemez.');
      else if (eksik.length) uyarilar.push(`Doğrulanmamış ${eksik.length} lig indirilmez (menü 2 ile bakın): ${eksik.map((l) => l.anahtar).join(', ')}`);
      kapsam.push(`${tam.length} tam lig (${tam.map((l) => l.anahtar).join(', ') || 'yok'}): takım, kadro, oyuncu istatistikleri, takım istatistikleri, teknik direktör, transfer, sakatlık`);
      kapsam.push(`Avrupa havuzu: ${hav.length} ülke, ${hav.reduce((s, l) => s + (l.kulupler ?? []).filter((k) => k.durum === 'dogrulandi').length, 0)} kulüp (yalnız oyundaki kulüpler; takım bazlı)`);
      const k = ligler?.avrupaKupalari;
      kapsam.push(k?.durum === 'dogrulandi' ? `UEFA kulüp yarışmaları: ${(k.kupalar ?? []).length} yarışma (doğrulandı)` : `UEFA kulüp yarışmaları: ${k ? 'doğrulanamadı (menü 2 çıktısına bakın)' : 'henüz bulunmadı (menü 2)'}`);
      const tb = tabloOku(klasor);
      if (tb) {
        const cozulmeyen = Object.values(tb.kulupler ?? {}).filter((k) => k.durum !== 'dogrulandi').length;
        if (cozulmeyen > 0) uyarilar.push(`${cozulmeyen} kulüp kimlik tablosunda çözülmemiş: bu kulüplerin verisi İNDİRİLMEZ (listesi eslesmeyen-kulupler.csv; menü 2 ile çözülür).`);
      } else if (dok) uyarilar.push('Kulüp kimlik tablosu henüz yok (menü 2 kurar); çözülmemiş kulüpler indirilmez.');
      kapsam.push('Sezonlar: 2026, 2025, 2024, 2023');
      const st = plan.stratejiTahmini();
      kapsam.push(`Oyuncu sorgu stratejisi: ${plan.ligStratejisi() === 'lig' ? 'lig+sezon sayfaları + üç UEFA yarışması' : 'takım+sezon sayfaları'} (tahmin: lig ${st.lig} sorgu, takım ${st.takim} sorgu; ${st.varsayim ? 'varsayımlı' : 'ölçülen sayfa ortalamasıyla'})`);
    }
    const s = planSay(plan);
    asamalar = [...asamalar, ...s.asamalar.map((a) => ({ ad: ASAMA_AD[a.tur] ?? a.tur, toplam: a.toplam, biten: a.biten, kalan: a.kalan, tahmini: a.tahmini }))];
    kalan += s.kalan;
    tahmini += s.tahmini;
  }
  const sure = sureTahmini(kalan, kotaOz);
  const sureUst = ust === null ? null : sureTahmini(ust, kotaOz);
  return { mod, kapsam, asamalar, kalan, tahmini, ust, kota: kotaOz, sure, sureUst, uyarilar };
}

export function planMetni(p) {
  const ad = { dogrula: 'LİG VE KULÜP DOĞRULAMA', pilot: 'DÖRT KULÜPLÜK PİLOT ÇALIŞMA', 'pilot-tamamla': 'PİLOT TAMAMLAMA (eksik oyuncu sezonları)', 'pilot-ek': 'PİLOTA EK KULÜP (yalnız maliyet planı)', tam: 'BÜTÜN VERİTABANI İNDİRME' }[p.mod] ?? p.mod;
  const L = [`=== ${ad}: PLAN (henüz hiçbir sorgu gönderilmedi) ===`, '', 'Kapsam:', ...p.kapsam.map((x) => `  - ${x}`), ''];
  const gen = Math.max(14, ...p.asamalar.map((a) => a.ad.length));
  L.push(`${'Aşama'.padEnd(gen)}  ${'Toplam'.padStart(7)}  ${'Biten'.padStart(6)}  ${'Kalan'.padStart(6)}  Not`);
  for (const a of p.asamalar) L.push(`${a.ad.padEnd(gen)}  ${String(a.toplam).padStart(7)}  ${String(a.biten).padStart(6)}  ${String(a.kalan).padStart(6)}  ${a.tahmini > 0 ? `(~${a.tahmini} tahmini)` : ''}`);
  L.push('', `TAHMİNİ KALAN SORGU: ${p.kalan}${p.ust !== null ? ` (en çok ${p.ust})` : ''}${p.tahmini > 0 ? `; bunun ${p.tahmini} kadarı varsayıma dayanır (gerçek yanıtlar geldikçe netleşir)` : ''}`);
  L.push(`TAHMİNİ SÜRE: en az ${dk(p.sure.enAzDk)} (dakikada en çok ${SERT_DAKIKA} sorgu, sorgular sıralı); ağ gecikmesiyle tipik ${dk(p.sure.tipikDk)}${p.sureUst ? `; üst sınırda ${dk(p.sureUst.tipikDk)}` : ''}`);
  const k = p.kota;
  L.push(`BUGÜNKÜ HAK: ${k.bugunHak} sorgu kaldı (bugün ${k.kullanilan} kullanıldı; günlük güvenli sınır ${k.limit}${k.paketLimit ? `, paket ${k.plan ?? ''} ${k.paketLimit}` : ', paket henüz bilinmiyor: önce menü 1'}; mutlak üst sınır ${SERT_GUNLUK}/gün)`);
  if (p.sure.tasar) L.push(`GÜNE SIĞMIYOR: bugün ${p.sure.bugunSorgu} sorgu atılır, kalan ${p.kalan - p.sure.bugunSorgu} sorgu için ${p.sure.ekGun} gün daha gerekir (toplam ${p.sure.bitisGunu} gün). Her gün aynı menü maddesiyle (5) kaldığı yerden devam edin.`);
  else L.push(p.kalan === 0 ? 'Yapılacak sorgu kalmadı.' : 'Bugünkü hak yetiyor: aynı gün içinde biter.');
  for (const u of p.uyarilar) L.push(`UYARI: ${u}`);
  L.push('', 'Not: sayılar tahmindir; gerçek yanıtlar (takım sayısı, sayfa sayısı) geldikçe değişir. Hata, askı, kota ya da hız sınırında araç kendiliğinden durur ve ilerleme saklanır.');
  return L.join('\n');
}

export { Planlayici, TAHMIN };
