// V8.2 TANI (organizasyon): kulüp / hoca / stadyum / lig / ulusal kupa eksiklerinin nedenleri, elle onaylı kulüp kimliklerinin neden reddedildiği ve menü 13 içe aktarma dosyası denetimi.
// SORGU ATMAZ, DOSYA YAZMAZ, KARARLARI DEĞİŞTİRMEZ: isim paketinin karar yolu (isimPaketiKur) aynen kullanılır; çıktılar yalnız ölçüm ve çözüm önerisidir.
// Ham API yanıtı kopyalanmaz: ham `teams` kaydından yalnız takım kimliği ve `venue` ALANLARI (ad uzunluğu/varlığı) okunur.
// API adları gerçektir: bütün CSV'ler `adIcerir: true`; org-ozet.md yalnız sayı içerir.

import { existsSync, readFileSync } from 'node:fs';
import { Depo } from './depo.mjs';
import { apiYukle, kulupBenzerlik } from './eslestir.mjs';
import { KURGUSAL_COZUCU } from './isim-coz.mjs';
import { KADRO_KESIN_ESIK, kullaniciOnayliMi } from './isim-kulup.mjs';
import { HOCA_NEDEN_ACIKLAMA, hocaSec, isimKaynakOku, isimKlasoru, isimPaketiKur, kulupAnahtari, metinTemizle } from './isim-paketi.mjs';
import { kararlariDogrula } from './kulup-inceleme.mjs';
import { DENETIM_CSV, denetimCsv, denetimOzetSatirlari, denetimSirala, kulupDenetimi, takimBilgiKur } from './kulup-denetim.mjs';
import { korpusKur, paketKulupleri } from './kimlik.mjs';
import { csvOku, csvYaz, jsonOkuBom } from './metin.mjs';
import { jsonOku, veriKlasoru, yerelKlasoru, yol } from './ortak.mjs';
import { hamKayitlar } from './tani-isim.mjs';

const VARSAYILAN_SEZON = 2025;

const art = (m, k) => { m[k] = (m[k] ?? 0) + 1; };
const sat = (m) => Object.entries(m ?? {}).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${k}: ${v}`).join(', ') || 'yok';
const E = (b) => (b ? 'evet' : 'hayir');

/** "teams?id=5&season=<yıl> (açıklama)" → { ucNokta, parametre (metin), nesne (somutsa; sayılar sayı), somut } | null. */
function ucAyir(parca) {
  const t = String(parca).replace(/\s*\(.*$/s, '').trim();
  if (t === '' || t.startsWith('(sorgu yok)')) return null;
  const m = /^([a-z]+(?:\/[a-z]+)?)\?(.+)$/.exec(t);
  if (!m) return null;
  const p = m[2].replace(/<yıl>/g, String(VARSAYILAN_SEZON));
  const somut = !p.includes('<');
  const nesne = {};
  for (const kv of p.split('&')) { const i = kv.indexOf('='); if (i > 0) nesne[kv.slice(0, i)] = /^\d+$/.test(kv.slice(i + 1)) ? Number(kv.slice(i + 1)) : kv.slice(i + 1); }
  return { ucNokta: m[1], parametre: p, nesne, somut };
}

/**
 * Yeni sorgu sözleşmesine uygun TEK istek (maliyet-plani.mjs `sorguDogrula`): somut ise parametre NESNE ve adet 1; somutlanamıyorsa (`<…>` yer tutucu) `sablon: true, ustSinir`.
 * `fayda.hedef` yalnız özet anahtarıdır (k…/ülke:…); gerçek ad yoktur.
 */
function sorguYap({ kategori, neden, u, kapsam, fayda, ustSinir = 1 }) {
  const ortak = { kategori, neden, ucNokta: u.ucNokta, kapsam, asama: 1, fayda };
  return u.somut ? { ...ortak, parametre: u.nesne, adet: 1 } : { ...ortak, parametre: u.parametre, adet: 1, sablon: true, ustSinir: Math.max(1, ustSinir) };
}

/** Takım kayıtlarından alanlar: takım kimliği → { ham: bool, venue: 'yok'|'bos'|'var', venueUzunluk, gecerli, kod }. */
function takimVenueIndeksi(depo) {
  const m = new Map();
  for (const kay of hamKayitlar(depo, 'teams')) {
    for (const x of kay.response ?? []) {
      const id = x?.team?.id;
      if (!id) continue;
      let r = m.get(id);
      if (!r) { r = { ham: true, venue: 'yok', venueUzunluk: 0, gecerli: false }; m.set(id, r); }
      const v = x.venue;
      if (v && typeof v === 'object' && Object.prototype.hasOwnProperty.call(v, 'name')) {
        const ad = typeof v.name === 'string' ? v.name.trim() : '';
        if (ad === '') { if (r.venue === 'yok') r.venue = 'bos'; } else { r.venue = 'var'; r.venueUzunluk = ad.length; r.gecerli = metinTemizle(ad, 60) !== null; }
      }
    }
  }
  return m;
}

/**
 * @param isimPaketi isteğe bağlı: hazır `isimPaketiKur()` sonucu (toplayıcı iki tanı modülü için tek hesap paylaşır).
 * @returns { dosyalar, ozet, uyarilar, sorgular }
 */
export function taniOrg({ env = process.env, klasor = veriKlasoru(env), yerel = yerelKlasoru(env), isimPaketi = null } = {}) {
  const uyarilar = [];
  const sorgular = [];
  const dosyalar = [];
  const envK = { ...env, API_FOOTBALL_DIR: klasor, API_FOOTBALL_YEREL: yerel };
  const dok = jsonOku(yol(klasor, 'oyun-paketi.json'), null);
  if (!dok || !Array.isArray(dok.nations)) return { dosyalar, ozet: { kulup: 0 }, uyarilar: ['eksik girdi: oyun-paketi.json (organizasyon tanısı üretilemedi)'], sorgular };
  const tablo = jsonOku(yol(klasor, 'kimlik-tablosu.json'), null);
  if (!tablo) uyarilar.push('eksik girdi: kimlik-tablosu.json (kulüp tanısı boş)');
  let kur = isimPaketi;
  if (!kur) {
    try { kur = isimPaketiKur({ env: envK }); } catch (e) { uyarilar.push(`isim paketi hesaplanamadı (${String(e?.message ?? e).slice(0, 120)}); organizasyon tanısı boş`); }
  }
  if (!kur) return { dosyalar, ozet: { kulup: 0 }, uyarilar, sorgular };
  const depo = new Depo(klasor);
  const venue = takimVenueIndeksi(depo);
  const paket = kur.paket;
  const taniKulup = new Map(kur.tani.kulup.map((x) => [x.anahtar, x]));
  const hocaGrup = new Map();
  for (const x of kur.tani.hoca) if (!hocaGrup.has(x.anahtar)) hocaGrup.set(x.anahtar, x);
  // Hoca kipleri (V8.2): paket tercih edilen (etkin) kipte kurulmuştur; öteki kip ayrıca hesaplanır (ham kaynak bir kez okunur). İki kipin sayıları AYRI raporlanır.
  const etkinKip = paket.hocaKipi === 'guncel' ? 'guncel' : 'baslangic';
  const digerKip = etkinKip === 'guncel' ? 'baslangic' : 'guncel';
  let kurDiger = null;
  try { kurDiger = isimPaketiKur({ env: envK, hocaKipi: digerKip, kaynak: isimKaynakOku(klasor) }); } catch (e) { uyarilar.push(`öteki hoca kipi (${digerKip}) hesaplanamadı (${String(e?.message ?? e).slice(0, 100)}); hoca iki kip karşılaştırması eksik`); }
  const kipKur = { [etkinKip]: kur, ...(kurDiger ? { [digerKip]: kurDiger } : {}) };
  const kipHocaGrup = {};
  for (const kip of ['baslangic', 'guncel']) {
    const m = new Map();
    for (const x of kipKur[kip]?.tani?.hoca ?? []) if (!m.has(x.anahtar)) m.set(x.anahtar, x);
    kipHocaGrup[kip] = m;
  }

  // V8.1 tanı dosyaları (varsa): çapraz kontrol.
  const isimDizini = isimKlasoru(envK);
  const v81 = (ad) => { const p = yol(isimDizini, ad); if (!existsSync(p)) return null; try { return csvOku(readFileSync(p, 'utf8')); } catch { return null; } };
  const v81Kulup = v81('gercek-isimler-kulup-tani.csv');
  const v81Hoca = v81('gercek-isimler-hoca-tani.csv');
  const v81Lig = v81('gercek-isimler-lig-kupa-tani.csv');
  if (!v81Kulup) uyarilar.push('bilgi: gercek-isimler-kulup-tani.csv yok; kulüp tanısı isim paketi hesabından yeniden üretildi');
  if (!v81Hoca) uyarilar.push('bilgi: gercek-isimler-hoca-tani.csv yok; hoca tanısı yeniden üretildi');
  if (!v81Lig) uyarilar.push('bilgi: gercek-isimler-lig-kupa-tani.csv yok; lig/kupa tanısı yeniden üretildi');
  const v81Anahtarlar = (t, sutun, kosul) => { if (!t) return null; const i = t.baslik.indexOf(sutun); const j = kosul ? t.baslik.indexOf(kosul[0]) : -1; return new Set(t.satirlar.filter((r) => !kosul || r[j] === kosul[1]).map((r) => r[i])); };

  // --- kulüp listesi ---
  const kulupBilgi = [];
  for (const n of dok.nations) for (const l of n.leagues ?? []) for (const c of l.clubs ?? []) {
    const ta = String(c.key ?? `${n.code}|${l.tier}|${c.name}`);
    const ka = kulupAnahtari(n.code, c.name);
    const kayit = tablo?.kulupler?.[ta] ?? null;
    kulupBilgi.push({ n, l, c, ta, ka, kayit, dogrulandi: kayit?.durum === 'dogrulandi' && Boolean(kayit.apiTakimId), pakette: Boolean(paket.kulupler[ka]) });
  }
  const dogrulanan = kulupBilgi.filter((k) => k.dogrulandi);
  const ozet = { kulup: {}, hoca: {}, stadyum: {}, lig: {}, kupa: {}, elleOnay: {}, menu13: {} };

  // ---------------- kulup-eksik.csv ----------------
  const kulupBaslik = ['kulup_dokum_anahtari', 'kulup_ozeti', 'ulke', 'kademe', 'kurgusal_ad', 'api_takim_id', 'api_takim_adi', 'ad_benzerligi', 'eslesme_kaynagi', 'kilitli', 'onay_sayisi', 'kullanici_onayli', 'isim_paketi_karar_yolu', 'ayrinti', 'engelleyen_kodlar', 'eksik_bagimsiz_kanit', 'yerelde_teams_kaydi', 'yerelde_kadro_kaydi', 'yerelde_tamamlanabilir', 'cozum_yolu', 'sorgu_gerekir', 'tahmini_sorgu', 'uc_nokta', 'v81_tani_dosyasinda'];
  const kulupSatir = [kulupBaslik];
  const eksikKulup = dogrulanan.filter((k) => !k.pakette);
  const v81KulupEksik = v81Anahtarlar(v81Kulup, 'kulup_anahtari', ['eslesme_durumu', 'dogrulandi']);
  const kulupNeden = {};
  let kulupSorgusuz = 0;
  let kulupSorguGerekir = 0;
  for (const k of eksikKulup) {
    const t = taniKulup.get(k.ka);
    const takimId = k.kayit.apiTakimId;
    const gerekliSorgu = (t?.sorgu ?? 0) > 0;
    art(kulupNeden, t?.neden ?? 'tani-satiri-yok');
    if (gerekliSorgu) kulupSorguGerekir += 1; else kulupSorgusuz += 1;
    const takimKayitli = venue.has(takimId);
    const kadroVar = depo.hamVar('players/squads', { team: takimId });
    kulupSatir.push([k.ta, k.ka, k.n.code, k.l.tier, k.c.name, takimId, t?.apiAd ?? k.kayit.apiAd ?? '', t?.apiAd ? Number(kulupBenzerlik(k.c.name, t.apiAd).toFixed(3)) : '', k.kayit.kaynak ?? '', E(k.kayit.kilitli === true), (k.kayit.onaylar ?? []).length, E(kullaniciOnayliMi(k.kayit)),
      t?.neden ?? 'tani-satiri-yok', t?.ayrinti ?? '', t?.ret ?? '', t?.eksikKanit ?? '', E(takimKayitli), E(kadroVar), gerekliSorgu ? 'hayir (sorgu gerekir)' : (/celiski/.test(t?.ret ?? '') ? 'hayir (bağımsız kanıt çelişiyor)' : 'evet-kullanici-onayiyla (elle onay; sorgusuz)'), t ? `${t.gereken} || sorgusuz: ${t.sorgusuz}` : '', E(gerekliSorgu), t?.sorgu ?? '', t?.uc ?? '', v81KulupEksik ? E(v81KulupEksik.has(k.ka)) : 'dosya-yok']);
    if (t) {
      for (const parca of String(t.uc).split(' | ')) {
        const u = ucAyir(parca);
        if (u) sorgular.push(sorguYap({ kategori: 'org-kulup', neden: t.neden, u, kapsam: `kulup:${k.ka}`, fayda: { tur: 'kulup', hedef: k.ka } }));
      }
    }
  }
  dosyalar.push({ ad: 'org/kulup-eksik.csv', icerik: csvYaz(kulupSatir), adIcerir: true });
  ozet.kulup = { toplam: kulupBilgi.length, dogrulanan: dogrulanan.length, pakette: dogrulanan.filter((k) => k.pakette).length, eksik: eksikKulup.length, nedenler: kulupNeden, sorgusuzCozumYolu: kulupSorgusuz, sorguGerekir: kulupSorguGerekir, paketToplam: Object.keys(paket.kulupler).length };

  // ---------------- elle-onay-denetim.csv ----------------
  const elleBaslik = ['satir_turu', 'tablo_anahtari', 'kulup_ozeti', 'ulke', 'kademe', 'kurgusal_ad', 'kaynak', 'kilitli_ham', 'durum_ham', 'api_takim_id_ham', 'api_takim_id_tip', 'kosul_kaynak_elle', 'kosul_kilitli', 'kosul_dogrulandi', 'kosul_api_takim_id_tam_sayi', 'kullanici_onayli', 'reddeden_kosullar', 'aciklama', 'kabul_olcutu_sinifi', 'pakete_girdi', 'pakete_girmeme_nedeni', 'elle_dosyasi_degeri', 'elle_dosyasi_durumu', 'denetim_sonucu'];
  const elleSatir = [elleBaslik];
  const digerSatir = (o) => { const r = Array(elleBaslik.length).fill(''); for (const [k, v] of Object.entries(o)) r[elleBaslik.indexOf(k)] = v; return r; };
  const elleDosya = jsonOkuBom(yol(klasor, 'kulupler-elle.json'), null);
  if (elleDosya === null && existsSync(yol(klasor, 'kulupler-elle.json'))) uyarilar.push('kulupler-elle.json okunamadı (bozuk JSON)');
  const elleKaydi = (k) => elleDosya?.[k.ta] ?? elleDosya?.[k.c.name];
  const elleDurum = (k) => {
    const v = elleKaydi(k);
    if (v === undefined) return { deger: '', durum: 'elle-dosyasinda-yok' };
    if (typeof v === 'string' && /^yok$/i.test(v.trim())) return { deger: 'yok', durum: 'yok-karari' };
    if (!Number.isInteger(v) || v <= 0) return { deger: JSON.stringify(v), durum: `deger-gecersiz-${typeof v}-sessizce-yok-sayilir` };
    const uygulandi = k.kayit?.kaynak === 'elle' && k.kayit?.apiTakimId === v;
    if (uygulandi) return { deger: String(v), durum: 'tabloya-uygulandi' };
    if (k.kayit?.kaynak === 'elle') return { deger: String(v), durum: `tabloda-baska-takim-id (${k.kayit.apiTakimId ?? 'yok'})` };
    return { deger: String(v), durum: 'tablo-guncellenmemis-(menu-2-ya-da-7-yeniden-calistirilmali)' };
  };
  const elleKayitlar = kulupBilgi.filter((k) => k.kayit?.kaynak === 'elle');
  const reddedenSay = {};
  let elleGirdi = 0;
  let elleGirmedi = 0;
  let elleOnayli = 0;
  for (const k of elleKayitlar) {
    const r = k.kayit;
    const kosul = { kaynak: r.kaynak === 'elle', kilitli: r.kilitli === true, dogrulandi: r.durum === 'dogrulandi', takim: Number.isInteger(r.apiTakimId) };
    const onayli = kullaniciOnayliMi(r);
    if (onayli) elleOnayli += 1;
    const red = Object.entries({ kaynak: kosul.kaynak, kilitli: kosul.kilitli, dogrulandi: kosul.dogrulandi, apiTakimId_tam_sayi: kosul.takim }).filter(([, v]) => !v).map(([a]) => a);
    for (const a of red) art(reddedenSay, a);
    const t = taniKulup.get(k.ka);
    let aciklama;
    if (onayli) aciklama = 'dört koşul sağlandı (kullanıcı onaylı); kabul ölçütü bunu aynen kabul eder';
    else if (r.neden === 'elle-yok') aciklama = 'kullanıcı "karşılığı yok" dedi (durum bulunamadi, takım kimliği yok): bilerek onaylı sayılmaz';
    else aciklama = `reddeden koşul: ${red.join('+')}`;
    const girdi = k.pakette;
    if (girdi) elleGirdi += 1; else elleGirmedi += 1;
    const ed = elleDurum(k);
    elleSatir.push(['tablo-kaydi', k.ta, k.ka, k.n.code, k.l.tier, k.c.name, r.kaynak, String(r.kilitli), r.durum ?? '', r.apiTakimId ?? '', r.apiTakimId === null || r.apiTakimId === undefined ? 'yok' : typeof r.apiTakimId, E(kosul.kaynak), E(kosul.kilitli), E(kosul.dogrulandi), E(kosul.takim), E(onayli), red.join('+'), aciklama,
      'kaynak ligler.json değil → onaylı (kulupKabulOlcutu)', E(girdi), girdi ? '' : (t?.neden ?? (onayli ? 'bilinmiyor' : 'elle-onayli-degil')), ed.deger, ed.durum, onayli ? 'tamam' : 'sorun']);
  }
  // elle dosyasında olup tabloda 'elle' olmayan girişler
  const tabloElle = new Set(elleKayitlar.map((k) => k.ta));
  let elleUygulanmayan = 0;
  if (elleDosya && typeof elleDosya === 'object') {
    for (const [anahtar, deger] of Object.entries(elleDosya)) {
      const k = kulupBilgi.find((x) => x.ta === anahtar || x.c.name === anahtar);
      if (k && tabloElle.has(k.ta)) continue;
      elleUygulanmayan += 1;
      const durum = !k ? 'anahtar-paket-kulupleri-arasinda-yok' : elleDurum(k).durum;
      elleSatir.push(digerSatir({ satir_turu: 'elle-dosyasi', tablo_anahtari: anahtar, kulup_ozeti: k?.ka ?? '', ulke: k?.n.code ?? '', kademe: k?.l.tier ?? '', kurgusal_ad: k?.c.name ?? '', durum_ham: k?.kayit?.durum ?? '', aciklama: `kulupler-elle.json girişi tabloda elle kaydı oluşturmamış: ${durum}`, pakete_girdi: E(Boolean(k?.pakette)), elle_dosyasi_degeri: JSON.stringify(deger), elle_dosyasi_durumu: durum, denetim_sonucu: 'sorun' }));
    }
  }
  // menü 13 içe aktarma dosyası denetimi
  const adaylar = [yol(klasor, 'kulup-kararlari.csv'), yol(klasor, 'kulup-inceleme.csv'), yol(yerel, 'kulup-kararlari.csv')];
  const menu13 = { dosyalar: 0, kabul: 0, reddedilen: 0, bosKarar: 0, alanSorunu: 0 };
  for (const p of adaylar) {
    if (!existsSync(p)) continue;
    menu13.dosyalar += 1;
    let metin;
    try { metin = readFileSync(p, 'utf8'); } catch { continue; }
    const c = csvOku(metin);
    const ad = p.split(/[\\/]/).pop();
    const bekle = ['anahtar', 'karar'];
    const yok = bekle.filter((b) => !c.baslik.includes(b));
    for (const b of yok) {
      const yakin = c.baslik.find((h) => h.trim().toLowerCase() === b);
      menu13.alanSorunu += 1;
      elleSatir.push(digerSatir({ satir_turu: 'menu13-dosya', tablo_anahtari: ad, aciklama: `beklenen alan "${b}" yok${yakin ? ` (alan adı uyuşmazlığı: "${yakin}")` : ''}; menü 13 bu dosyayı okuyamaz`, elle_dosyasi_durumu: 'alan-adi', denetim_sonucu: 'sorun' }));
    }
    if (c.baslik.includes('karar') && c.baslik.includes('aday_idleri') === false) elleSatir.push(digerSatir({ satir_turu: 'menu13-dosya', tablo_anahtari: ad, aciklama: 'aday_idleri sütunu yok: listelenen adaylardan doğrulama yapılamaz; liste yeniden hesaplanır (listede olmayan id reddedilir)', elle_dosyasi_durumu: 'bilgi', denetim_sonucu: 'bilgi' }));
    if (yok.length === 0) {
      try {
        const d = kararlariDogrula({ env: envK, metin, isim: KURGUSAL_COZUCU });
        menu13.kabul += d.kabul.length;
        menu13.reddedilen += d.reddedilen.length;
        menu13.bosKarar += d.atlanan;
        elleSatir.push(digerSatir({ satir_turu: 'menu13-dosya', tablo_anahtari: ad, aciklama: `satır ${d.toplamSatir}; boş karar ${d.atlanan}; kabul ${d.kabul.length}; "yok" ${d.yok.length}; reddedilen ${d.reddedilen.length}`, elle_dosyasi_durumu: 'ozet', denetim_sonucu: d.reddedilen.length === 0 ? 'tamam' : 'sorun' }));
        for (const r of d.reddedilen) elleSatir.push(digerSatir({ satir_turu: 'menu13-ret', tablo_anahtari: r.anahtar, aciklama: r.neden, elle_dosyasi_durumu: 'reddedildi', denetim_sonucu: 'sorun' }));
      } catch (e) { elleSatir.push(digerSatir({ satir_turu: 'menu13-dosya', tablo_anahtari: ad, aciklama: `doğrulama çalışmadı: ${String(e?.message ?? e).slice(0, 120)}`, elle_dosyasi_durumu: 'hata', denetim_sonucu: 'sorun' })); }
    }
  }
  if (menu13.dosyalar === 0) uyarilar.push('bilgi: menü 13 karar dosyası (kulup-kararlari.csv / kulup-inceleme.csv) bulunamadı; içe aktarma denetimi atlandı');
  dosyalar.push({ ad: 'org/elle-onay-denetim.csv', icerik: csvYaz(elleSatir), adIcerir: true });
  ozet.elleOnay = { tabloElleKayit: elleKayitlar.length, kullaniciOnayli: elleOnayli, pakete: elleGirdi, paketeGirmeyen: elleGirmedi, reddedenKosullar: reddedenSay, elleDosyasiUygulanmayan: elleUygulanmayan };
  ozet.menu13 = menu13;

  // ---------------- hoca-eksik.csv ----------------
  const hocaBaslik = ['kulup_dokum_anahtari', 'kulup_ozeti', 'ulke', 'kademe', 'api_takim_id', 'api_takim_adi', 'kulup_pakette', 'neden', 'ayrinti', 'aciklama', 'sinif', 'coachs_kayit_sayisi', 'yerelde_cozulebilir', 'guncel_kipte_karar', 'baslangic_kip_karar', 'baslangic_kip_neden', 'guncel_kip_karar', 'guncel_kip_neden', 'etkin_kip', 'gereken_sorgu', 'v81_tani_dosyasinda'];
  const hocaSatir = [hocaBaslik];
  const hocaYazilirMi = (k, kip) => Boolean(kipKur[kip]?.paket.hocalar[k.ka]);
  const hocaEksik = dogrulanan.filter((k) => !paket.hocalar[k.ka]);
  const hocaKipSatiri = (k, kip) => { const g = kipHocaGrup[kip].get(k.ka); return kipKur[kip] ? [hocaYazilirMi(k, kip) ? 'yazilir' : 'atlanir', hocaYazilirMi(k, kip) ? '' : (g?.neden ?? 'tani-satiri-yok')] : ['hesaplanamadi', '']; };
  const v81Hoca24 = v81Anahtarlar(v81Hoca, 'kulup_anahtari', ['karar', 'atlandi']);
  const hocaNeden = {};
  const hocaCozum = { evet: 0, kismen: 0, hayir: 0, sorgu: 0 };
  for (const k of hocaEksik) {
    const h = hocaGrup.get(k.ka);
    const neden = h?.neden ?? 'tani-satiri-yok';
    art(hocaNeden, neden);
    const takimId = k.kayit.apiTakimId;
    const kayitlar = depo.hamOku('coachs', { team: takimId });
    // Güncel kip (yalnız ÖLÇÜM): coachs yanıtının alındığı günde görevde olan hoca bulunur mu?
    let guncel = '';
    if (kayitlar) {
      const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(kayitlar.alindi ?? ''));
      if (m) { const r = hocaSec([kayitlar], takimId, { y: Number(m[1]), mo: Number(m[2]), d: Number(m[3]) }); guncel = r.neden ? `atlanir:${r.neden}` : 'yazilir'; }
    }
    let cozulebilir;
    let sorgu = '';
    if (neden === 'hoca-indirilmedi' || !kayitlar) {
      cozulebilir = 'hayir-yerelde (coachs kaydı diskte yok)';
      sorgu = `coachs?team=${takimId}`;
      hocaCozum.sorgu += 1;
    } else if (neden === 'kulup-yazilmadi') {
      cozulebilir = 'evet-kulup-cozulunce (coachs kaydı yerelde var; kulüp adı pakete girince hoca kararı yeniden hesaplanır)';
      hocaCozum.evet += 1;
    } else if (neden === 'o-tarihte-gorevde-degil') {
      cozulebilir = guncel === 'yazilir' ? 'kismen-guncel-kipte (API_FOOTBALL_HOCA_KIPI=guncel: başlangıç kadrosu değil güncel hoca yazılır)' : 'hayir-yerelde';
      if (guncel === 'yazilir') hocaCozum.kismen += 1; else hocaCozum.hayir += 1;
    } else { cozulebilir = 'hayir-yerelde (veri/kimlik sorunu; sorgu fayda etmez)'; hocaCozum.hayir += 1; }
    hocaSatir.push([k.ta, k.ka, k.n.code, k.l.tier, takimId, h?.takimAd || taniKulup.get(k.ka)?.apiAd || '', E(k.pakette), neden, h?.ayrinti ?? '', HOCA_NEDEN_ACIKLAMA[neden] ?? '', h?.sinif ?? '', h?.kayitSayisi ?? (kayitlar ? 1 : 0), cozulebilir, guncel, ...hocaKipSatiri(k, 'baslangic'), ...hocaKipSatiri(k, 'guncel'), etkinKip, sorgu, v81Hoca24 ? E(v81Hoca24.has(k.ka)) : 'dosya-yok']);
    if (sorgu) { const u = ucAyir(sorgu); sorgular.push(sorguYap({ kategori: 'org-hoca', neden, u, kapsam: `kulup:${k.ka}`, fayda: { tur: 'hoca', hedef: k.ka } })); }
  }
  dosyalar.push({ ad: 'org/hoca-eksik.csv', icerik: csvYaz(hocaSatir), adIcerir: true });
  const kipSayisi = (kip) => {
    if (!kipKur[kip]) return null;
    const eksikler = dogrulanan.filter((k) => !hocaYazilirMi(k, kip));
    const nedenler = {};
    for (const k of eksikler) art(nedenler, kipHocaGrup[kip].get(k.ka)?.neden ?? 'tani-satiri-yok');
    return { pakette: dogrulanan.length - eksikler.length, eksik: eksikler.length, nedenler };
  };
  ozet.hoca = { dogrulanan: dogrulanan.length, pakette: dogrulanan.length - hocaEksik.length, eksik: hocaEksik.length, nedenler: hocaNeden, yerelde: hocaCozum, etkinKip, kipler: { baslangic: kipSayisi('baslangic'), guncel: kipSayisi('guncel') } };

  // ---------------- stadyum-eksik.csv ----------------
  const stadBaslik = ['kulup_dokum_anahtari', 'kulup_ozeti', 'ulke', 'kademe', 'api_takim_id', 'kulup_pakette', 'ham_teams_kaydi', 'venue_alani', 'venue_ad_uzunlugu', 'neden', 'yerelde_cozulebilir', 'gereken_sorgu'];
  const stadSatir = [stadBaslik];
  const stadNeden = {};
  const stadEksik = dogrulanan.filter((k) => !paket.kulupler[k.ka]?.stadyum);
  let stadSorgu = 0;
  for (const k of stadEksik) {
    const takimId = k.kayit.apiTakimId;
    const v = venue.get(takimId);
    let neden;
    let cozum;
    let sorgu = '';
    if (!k.pakette) { neden = 'kulup-pakette-yok'; cozum = 'kulüp çözülünce (teams kaydı yerelde ' + (v ? 'var' : 'yok') + ')'; }
    else if (!v) { neden = 'teams-ham-kaydi-yok'; cozum = 'hayir-yerelde'; sorgu = `teams?id=${takimId}`; }
    else if (v.venue === 'yok') { neden = 'venue-alani-yok'; cozum = 'hayir (API takım kaydında venue alanı yok; sorgu çoğunlukla fayda etmez, elle ad gerekir)'; }
    else if (v.venue === 'bos') { neden = 'venue-adi-bos'; cozum = 'hayir (API venue adı boş)'; }
    else if (!v.gecerli) { neden = 'venue-adi-gecersiz-ya-da-uzun'; cozum = 'hayir (ad 60 karakteri aşıyor ya da geçersiz; kırpılmaz)'; }
    else { neden = 'bilinmiyor'; cozum = 'incele'; }
    art(stadNeden, neden);
    stadSatir.push([k.ta, k.ka, k.n.code, k.l.tier, takimId, E(k.pakette), E(Boolean(v)), v?.venue ?? 'yok', v?.venueUzunluk ?? '', neden, cozum, sorgu]);
    if (sorgu) { stadSorgu += 1; const u = ucAyir(sorgu); sorgular.push(sorguYap({ kategori: 'org-stadyum', neden, u, kapsam: `kulup:${k.ka}`, fayda: { tur: 'kulup', hedef: k.ka } })); }
  }
  dosyalar.push({ ad: 'org/stadyum-eksik.csv', icerik: csvYaz(stadSatir), adIcerir: true });
  ozet.stadyum = { dogrulanan: dogrulanan.length, var: dogrulanan.length - stadEksik.length, eksik: stadEksik.length, nedenler: stadNeden, sorguGerekir: stadSorgu, paketteStadyumlu: Object.values(paket.kulupler).filter((x) => x.stadyum).length };

  // ---------------- lig-eksik.csv / kupa-eksik.csv ----------------
  const ligKupaBaslik = ['tur', 'anahtar', 'ulke', 'durum', 'kaynak', 'neden', 'kimlik_nedeni', 'api_kimligi', 'api_adi', 'aranan_ham_kayit', 'bulunan_kanit', 'yerelde_cozulebilir', 'gereken_sorgu', 'uc_nokta', 'tahmini_sorgu_alt', 'tahmini_sorgu_ust', 'yapisal_aday_yazilmaz', 'v81_tani_dosyasinda'];
  const YEREL = { 'yetersiz-kulup': 'kulup-cozulunce', 'kapsama-dusuk': 'kulup-cozulunce', 'orta-ortusme': 'hayir (kanıt ince; kulüp eşleşmesi güçlenince)', 'fark-yetersiz': 'hayir (iki aday yakın; kulüp eşleşmesi güçlenince)', 'ayni-lig-iki-kademe': 'hayir (yapısal)', 'eski-kayit-celisiyor': 'hayir (eski kayıt ile kimlik çelişiyor; elle inceleme)', 'takim-sayisi-az': 'hayir (aday ligin takım listesi küçük)', 'ulke-bilinmiyor': 'hayir (ülke kod tablosu)' };
  // Kupada (V8.3) 'kapsama-dusuk' kulüp çözümüne bağlı değildir: kanıtlı sezonlarda gerçekten düşük katılım demektir; 'kisa-yarisma-yok' eksik değildir.
  const YEREL_KUPA = { 'kapsama-dusuk': 'hayir (kanıtlı sezonlarda gerçek düşük katılım; sorgu fayda etmez; gerekirse kupalar-elle.json)', 'kisa-yarisma-yok': "eksik-degil (API'de bu ülkede süper kupa yok)" };
  const v81LigAnahtar = v81Anahtarlar(v81Lig, 'anahtar', ['durum', 'yazilmadi']);
  const ligKupa = (tur) => kur.tani.ligKupa.filter((x) => (tur === 'lig' ? x.tur === 'lig' : x.tur !== 'lig') && x.durum === 'yazilmadi');
  const satirYap = (x) => {
    const sorgu = x.sorguUst > 0;
    const tablo2 = x.tur === 'lig' ? YEREL : { ...YEREL, ...YEREL_KUPA };
    const yerel2 = sorgu ? 'hayir-yerelde (sorgu gerekir)' : (tablo2[x.neden] ?? tablo2[x.kimlikNedeni] ?? 'hayir (sorguyla da çözülmez; kullanıcı seçimi / kulüp eşleşmesi)');
    return [x.tur, x.anahtar, x.ulke, x.durum, x.kaynak, x.neden, x.kimlikNedeni, x.apiId, x.apiAd, x.aranan, x.bulunan, yerel2, x.gereken, x.uc, x.sorguAlt, x.sorguUst, x.yapisalAday, v81LigAnahtar ? E(v81LigAnahtar.has(x.anahtar)) : 'dosya-yok'];
  };
  const sorguEkle = (x, kategori) => {
    const parcalar = String(x.uc).split(' | ').filter((p) => ucAyir(p));
    for (const p of parcalar) {
      const u = ucAyir(p);
      sorgular.push(sorguYap({ kategori, neden: x.neden, u, kapsam: `${x.tur === 'lig' ? 'lig' : 'kupa'}:${String(x.anahtar).replace(/[^A-Za-z0-9_-]/g, '-')}`, fayda: { tur: x.tur === 'lig' ? 'lig' : 'kupa', hedef: `${x.tur === 'lig' ? 'lig' : 'kupa'}:${String(x.anahtar).replace(/[^A-Za-z0-9_-]/g, '-')}` }, ustSinir: Math.ceil(x.sorguUst / parcalar.length) }));
    }
  };
  const ligEksik = ligKupa('lig');
  const ligNeden = {};
  const ligSatir = [ligKupaBaslik];
  for (const x of ligEksik) { art(ligNeden, x.neden); ligSatir.push(satirYap(x)); sorguEkle(x, 'org-lig'); }
  dosyalar.push({ ad: 'org/lig-eksik.csv', icerik: csvYaz(ligSatir), adIcerir: true });
  const kupaEksik = ligKupa('kupa');
  const kupaNeden = {};
  const kupaSatir = [ligKupaBaslik];
  for (const x of kupaEksik) { art(kupaNeden, x.neden); kupaSatir.push(satirYap(x)); sorguEkle(x, 'org-kupa'); }
  // Kimlik satırı hiç üretilmeyen beklenen kupa anahtarları (ülke × {ulusal, süper}).
  const kupaSatirli = new Set(kur.tani.ligKupa.filter((x) => x.tur !== 'lig').map((x) => x.anahtar));
  const beklenen = [];
  for (const n of dok.nations) if ((n.leagues ?? []).some((l) => (l.clubs ?? []).length > 0)) for (const t of [0, 1]) beklenen.push(`${t}|${n.code}`);
  const satirsiz = beklenen.filter((a) => !paket.kupalar[a] && !kupaSatirli.has(a));
  for (const a of satirsiz) { art(kupaNeden, 'kimlik-satiri-yok'); kupaSatir.push([a.startsWith('0|') ? 'ulusal-kupa' : 'super-kupa', a, a.split('|')[1], 'yazilmadi', '', 'kimlik-satiri-yok', '', '', '', '', '', 'hayir (kimlik değerlendirmesine girmemiş)', '', '', '', '', '', '']); }
  dosyalar.push({ ad: 'org/kupa-eksik.csv', icerik: csvYaz(kupaSatir), adIcerir: true });
  const ligToplam = kur.tani.ligKupa.filter((x) => x.tur === 'lig').length;
  ozet.lig = { toplam: ligToplam, yazilan: Object.keys(paket.ligler).length, eksik: ligEksik.length, nedenler: ligNeden, sorguGerekir: ligEksik.filter((x) => x.sorguUst > 0).length };
  const apideYok = kupaEksik.filter((x) => x.neden === 'kisa-yarisma-yok').length;
  ozet.kupa = { beklenen: kur.ozet.ulusalKupa.beklenen, yazilan: kur.ozet.ulusalKupa.yazilan, eksik: kupaEksik.length + satirsiz.length, apideYok, eksikGercek: kupaEksik.length + satirsiz.length - apideYok, nedenler: kupaNeden, sorguGerekir: kupaEksik.filter((x) => x.sorguUst > 0).length };

  // ---------------- kadro-kanit.csv (kulüp başına BAĞIMSIZ kadro kanıtı satırı) ----------------
  const kadroBaslik = ['kulup_ozeti', 'ulke', 'kademe', 'kurgusal_ad', 'api_takim_id', 'api_takim_adi', 'kulup_sinifi', 'pakete_girdi', 'kadro_durumu', 'kadro_eslesen_dogum_kanitli', 'paket_oyuncu', 'api_havuz_oyuncu', 'oran', 'esik_eslesen', 'esik_oran', 'esik_gecti', 'ulke_uyumu', 'sehir_karari', 'engelleyen_kodlar'];
  const kadroSatir = [kadroBaslik];
  const kadroVar = new Set();
  for (const x of kur.tani.kadro ?? []) {
    kadroVar.add(x.anahtar);
    const gecti = x.eslesen >= KADRO_KESIN_ESIK.eslesen && x.oran >= KADRO_KESIN_ESIK.oran;
    kadroSatir.push([x.anahtar, x.ulke, x.kademe, x.paketAd, x.takimId, x.takimAd, x.sinif, x.kabul, 'yerel-havuz', x.eslesen, x.paketOyuncu, x.apiOyuncu, x.oran, KADRO_KESIN_ESIK.eslesen, KADRO_KESIN_ESIK.oran, E(gecti), x.ulkeUyumu, x.sehirKarar, x.engelleyen]);
  }
  for (const k of eksikKulup) if (!kadroVar.has(k.ka)) kadroSatir.push([k.ka, k.n.code, k.l.tier, k.c.name, k.kayit.apiTakimId, taniKulup.get(k.ka)?.apiAd ?? '', 'zayif', 'hayir', 'kadro-verisi-yok', '', k.c.players?.length ?? '', '', '', KADRO_KESIN_ESIK.eslesen, KADRO_KESIN_ESIK.oran, 'hayir', '', '', taniKulup.get(k.ka)?.ret ?? '']);
  dosyalar.push({ ad: 'org/kadro-kanit.csv', icerik: csvYaz(kadroSatir), adIcerir: true });

  // ---------------- sehir-arastirma.csv (şehir çelişkisi/düşük benzerlik olan her kulüp) ----------------
  const sehirBaslik = ['kulup_ozeti', 'ulke', 'kademe', 'kurgusal_ad', 'paket_sehri', 'api_sehri', 'stadyum', 'ham_benzerlik', 'esdegerlik_karari', 'esdegerlik_nedeni', 'son_karar', 'kulup_pakette'];
  const sehirSatir = [sehirBaslik];
  const sehirSay = {};
  for (const x of kur.tani.sehir ?? []) {
    art(sehirSay, x.sonKarar);
    sehirSatir.push([x.anahtar, x.ulke, x.kademe, x.paketAd, x.paketSehir, x.apiSehir, x.stadyum, typeof x.ham === 'number' ? x.ham : '', x.karar, x.neden, x.sonKarar, E(Boolean(paket.kulupler[x.anahtar]))]);
  }
  dosyalar.push({ ad: 'org/sehir-arastirma.csv', icerik: csvYaz(sehirSatir), adIcerir: true });

  // ---------------- kullanici-karar-listesi.csv (otomatik kabul YOK; kullanıcı kararı gerektirenler) ----------------
  const KARAR_NEDEN = new Set(['birden-cok-aday', 'aday-yok', 'orta-ortusme', 'fark-yetersiz', 'eski-kayit-celisiyor', 'takim-sayisi-az', 'ayni-lig-iki-kademe', 'ulke-bilinmiyor', 'dogrulanmadi', 'kimlik-celiski']);
  const kupaAdaylari = new Map();
  for (const sr of kur.satirlar ?? []) if (sr.tur === 'kupa-adayi') { const l = kupaAdaylari.get(sr.ulke) ?? []; l.push(`${String(sr.anahtar).split('|')[1]}=${sr.ad}`); kupaAdaylari.set(sr.ulke, l); }
  const kararBaslik = ['tur', 'anahtar', 'ulke', 'neden', 'adaylar', 'karar_nasil_verilir', 'otomatik_kabul'];
  const kararSatir = [kararBaslik];
  for (const x of [...ligEksik, ...kupaEksik]) {
    if (!(KARAR_NEDEN.has(x.neden) || KARAR_NEDEN.has(x.kimlikNedeni)) || x.sorguUst > 0) continue;
    const adaylar = x.tur === 'lig' ? (x.apiId ? `${x.apiId}=${x.apiAd ?? ''}` : '') : (kupaAdaylari.get(x.ulke) ?? []).join('; ');
    kararSatir.push([x.tur, x.anahtar, x.ulke, x.kimlikNedeni || x.neden, adaylar, x.tur === 'lig' ? 'ligler-elle.json ile lig kimliği verin (menü 2); aday yoksa kulüp eşleşmesi güçlenmeli' : `kupalar-elle.json: {"${x.anahtar}": <API lig kimliği>}; yalnız adayı kendiniz kontrol ederek`, 'hayir']);
  }
  for (const k of eksikKulup) {
    const t = taniKulup.get(k.ka);
    kararSatir.push(['kulup', k.ka, k.n.code, t?.neden ?? 'zayif-kanit', `${k.kayit.apiTakimId}=${t?.apiAd ?? ''}`, 'menü 12 (inceleme dosyası) → menü 13 (içe aktar); çelişki varsa elle onay önerilmez', 'hayir']);
  }
  // ---------------- kulup-denetim.csv (V8.3: bütün kimlik tablosu; paket oyuncularının doğum tarihi TAM eşleşen API adaylarının takımları ↔ bağlı takım; SORGUSUZ, kayıt DEĞİŞMEZ) ----------------
  if (tablo) {
    try {
      const api = apiYukle(depo, jsonOku(yol(klasor, 'ligler-elle.json'), {}));
      const korpus = korpusKur(depo, depo.ligler());
      const denetim = kulupDenetimi({ kulupler: paketKulupleri(dok, null), tablo, api, eslesme: jsonOku(yol(klasor, 'esleme.json'), null), takimBilgi: takimBilgiKur(api, korpus) });
      dosyalar.push({ ad: DENETIM_CSV, icerik: denetimCsv(denetim.satirlar), adIcerir: true });
      ozet.kulupDenetim = { incelenen: denetim.ozet.incelenen, supheli: denetim.ozet.supheli, dusukEslesme: denetim.ozet.dusukEslesme };
      ozet.kulupDenetimAyrinti = denetim.ozet;
      for (const sr of denetimSirala(denetim.satirlar).filter((x) => x.sinif === 'supheli')) {
        kararSatir.push(['kulup-duzeltme', sr.ozet, sr.ulke, 'supheli-baglanti', `${sr.alternatifTakimId}=${sr.alternatifTakimAd}`, `menü 23 (kulup-duzelt "${sr.anahtar}" ${sr.alternatifTakimId}); yazılı onay: DUZELT ${sr.alternatifTakimId}; bağlı takım #${sr.bagliTakimId} kadro oyu ${sr.bagliOy}, önerilen ${sr.alternatifOy}/${sr.dogumTamOyuncu}`, 'hayir']);
      }
    } catch (e) { uyarilar.push(`kulüp eşleşme denetimi hesaplanamadı (${String(e?.message ?? e).slice(0, 120)}); org/kulup-denetim.csv yazılmadı`); }
  }
  dosyalar.push({ ad: 'org/kullanici-karar-listesi.csv', icerik: csvYaz(kararSatir), adIcerir: true });
  ozet.sehir = { arastirilan: (kur.tani.sehir ?? []).length, sonKararlar: sehirSay };
  ozet.kadro = { satir: kadroSatir.length - 1, kadroKanitli: kur.ozet.kulup.kadroKanitli ?? 0, ligBaglami: kur.ozet.kulup.ligBaglami ?? 0 };
  ozet.karar = { kalem: kararSatir.length - 1 };
  const kupaAnahtarlari = Object.keys(paket.kupalar);
  ozet.kupa.paketToplam = kupaAnahtarlari.length;
  ozet.kupa.ulusalSuper = kupaAnahtarlari.filter((a) => /^[015]\|/.test(a)).length;
  ozet.kupa.kita = kupaAnahtarlari.filter((a) => /^[234]\|/.test(a)).length;
  ozet.stadyum.paketteKulupSayisi = Object.keys(paket.kulupler).length;
  dosyalar.push({ ad: 'org/org-ozet.md', icerik: ozetMetni(ozet), adIcerir: false });
  return { dosyalar, ozet, uyarilar, sorgular };
}

function ozetMetni(o) {
  const L = ['# Organizasyon tanısı — özet (sorgu atılmadı; hiçbir karar değişmedi)', ''];
  L.push('| kalem | toplam/doğrulanan | var | eksik | yerelde tamamlanabilir | sorgu gerekir |', '|---|---|---|---|---|---|');
  const k = o.kulup;
  L.push(`| kulüp (isim paketi) | ${k.dogrulanan ?? 0}/${k.toplam ?? 0} | ${k.pakette ?? 0} | ${k.eksik ?? 0} | ${k.sorgusuzCozumYolu ?? 0} (elle onay / menü 2-7; kullanıcı kararı) | ${k.sorguGerekir ?? 0} |`);
  const h = o.hoca;
  L.push(`| hoca (etkin kip: ${h.etkinKip === 'guncel' ? 'güncel' : 'başlangıç'}) | ${h.dogrulanan ?? 0} | ${h.pakette ?? 0} | ${h.eksik ?? 0} | ${(h.yerelde?.evet ?? 0)} kulüp çözülünce + ${(h.yerelde?.kismen ?? 0)} güncel kipte | ${h.yerelde?.sorgu ?? 0} |`);
  for (const kip of ['baslangic', 'guncel']) { const x = h.kipler?.[kip]; if (x) L.push(`| hoca — ${kip === 'guncel' ? 'güncel' : 'başlangıç'} kipi | ${h.dogrulanan ?? 0} | ${x.pakette} | ${x.eksik} | (kip karşılaştırması; ayrı paket) | — |`); }
  const s = o.stadyum;
  L.push(`| stadyum | ${s.dogrulanan ?? 0} | ${s.var ?? 0} | ${s.eksik ?? 0} | ${(s.eksik ?? 0) - (s.sorguGerekir ?? 0)} (kulüp çözülünce / elle) | ${s.sorguGerekir ?? 0} |`);
  const l = o.lig;
  L.push(`| lig | ${l.toplam ?? 0} | ${l.yazilan ?? 0} | ${l.eksik ?? 0} | ${(l.eksik ?? 0) - (l.sorguGerekir ?? 0)} | ${l.sorguGerekir ?? 0} |`);
  const q = o.kupa;
  L.push(`| ulusal/süper kupa | ${q.beklenen ?? 0} | ${q.yazilan ?? 0} | ${q.eksik ?? 0}${q.apideYok ? ` (${q.apideYok} API'de yok, eksik sayılmaz)` : ''} | ${(q.eksik ?? 0) - (q.sorguGerekir ?? 0) - (q.apideYok ?? 0)} | ${q.sorguGerekir ?? 0} |`);
  L.push('', '## Nedenler');
  L.push(`- kulüp (isim paketine girmeyen doğrulanmış kulüpler): ${sat(k.nedenler)}`);
  L.push(`- hoca: ${sat(h.nedenler)}`);
  L.push(`- stadyum: ${sat(s.nedenler)}`);
  L.push(`- lig: ${sat(l.nedenler)}`);
  L.push(`- kupa: ${sat(q.nedenler)}`);
  L.push('', '## Elle onaylı kulüp kimlikleri');
  const e = o.elleOnay;
  L.push(`- tabloda kaynak "elle" kayıt: ${e.tabloElleKayit ?? 0}; kullanıcı onaylı (4 koşul): ${e.kullaniciOnayli ?? 0}; pakete giren: ${e.pakete ?? 0}; pakete girmeyen: ${e.paketeGirmeyen ?? 0}`);
  L.push(`- reddeden koşullar: ${sat(e.reddedenKosullar)}; kulupler-elle.json girişi tabloya uygulanmamış: ${e.elleDosyasiUygulanmayan ?? 0}`);
  const m = o.menu13;
  L.push(`- menü 13 karar dosyası: ${m.dosyalar ?? 0} dosya; kabul ${m.kabul ?? 0}; reddedilen ${m.reddedilen ?? 0}; alan sorunu ${m.alanSorunu ?? 0}`);
  L.push('', '## Yeni bağımsız kanıt: kadro örtüşmesi ve şehir eşdeğerliği');
  if (o.kadro) L.push(`- kulüp kabul sınıfları: kadro kanıtıyla (kadro-kanitli) ${o.kadro.kadroKanitli}; lig bağlamıyla ${o.kadro.ligBaglami}; kadro kanıt satırı (org/kadro-kanit.csv): ${o.kadro.satir}. Eşik değişmedi: eşleşen ≥ ${KADRO_KESIN_ESIK.eslesen}, oran ≥ ${KADRO_KESIN_ESIK.oran}, yalnız doğum kanıtlı çiftler, ülke uyumu şart.`);
  if (o.sehir) L.push(`- şehir araştırması (org/sehir-arastirma.csv): ${o.sehir.arastirilan} kulüp; son karar dağılımı: ${sat(o.sehir.sonKararlar)} (celiski-kalkti = exonim/il-ilçe eşdeğerliği; celiski = gerçekten farklı şehir).`);
  if (o.karar) L.push(`- kullanıcı kararı gerektirenler (otomatik kabul YOK; org/kullanici-karar-listesi.csv): ${o.karar.kalem} kalem.`);
  if (o.kulupDenetimAyrinti) L.push(...denetimOzetSatirlari(o.kulupDenetimAyrinti));
  L.push('', '## Sayı uzlaştırması');
  const bk = h.kipler?.baslangic;
  const gk = h.kipler?.guncel;
  if (bk && gk) L.push(`- hoca: başlangıç kipi ${bk.pakette} yazıldı (${bk.eksik} eksik: ${sat(bk.nedenler)}); güncel kipi ${gk.pakette} yazıldı (${gk.eksik} eksik: ${sat(gk.nedenler)}). Fark ${Math.abs(gk.pakette - bk.pakette)} hoca: "o-tarihte-gorevde-degil" nedeni (başlangıç tarihinde görevde olmayan, sonradan atanan hoca). İki paket ayrı dosyadır; oyunun okuduğu gercek-isimler.json ETKİN kipin kopyasıdır (${h.etkinKip === 'guncel' ? 'güncel' : 'başlangıç'}).`);
  if (q.paketToplam !== undefined) L.push(`- kupa: pakette ${q.paketToplam} kupa = ${q.ulusalSuper} ulusal/süper kupa + ${q.kita} kıta kupası (beklenen ulusal/süper üst sınırı ${q.beklenen ?? 0}).`);
  if (s.paketteKulupSayisi !== undefined) L.push(`- kulüp: pakette ${s.paketteKulupSayisi} kulüp adı; stadyum adı yazılan ${s.paketteStadyumlu ?? 0} (stadyum eksik: ${s.eksik ?? 0}).`);
  return L.join('\n') + '\n';
}
