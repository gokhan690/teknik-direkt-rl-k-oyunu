// İş akışları ve KAPILAR (menü 2, 3, 4, 5): her işlemden önce kapsam/tahmini sorgu/süre/bugünkü hak özeti yazılır ve E/H onayı istenir.
//   - Menü 4 (tam indirme): doğrulanmış 12 lig + biten pilot + pilot raporu dosyası + kullanıcının yazdığı onay ifadesi olmadan BAŞLAMAZ.
//   - Menü 5 (devam): yalnız çalışma durumunda (calisma.json) ZATEN BAŞLAMIŞ işi sürdürür; hiçbir şeyi yeni başlatamaz
//     (görev zamanlayıcının çağırdığı komut budur; bu yüzden pilot onayı geçilmeden tam indirme başlayamaz).

import { existsSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { calistir } from './calistir.mjs';
import { Depo } from './depo.mjs';
import { dogrula, dogrulamaMetni, pilotKulupleri, PILOT } from './dogrula.mjs';
import { atomikYaz, jsonOku, veriKlasoru, yol } from './ortak.mjs';
import { planMetni, planOlustur } from './tahmin.mjs';
import { PILOT_TAMAMLA_SEZONLAR, pilotTamamlaHedefleri } from './planlayici.mjs';
import { kimlikCozumle, paketKulupleri, tabloOku } from './kimlik.mjs';
import { cozucuAl, kulupGoster } from './gosterim-ad.mjs';
import { HEDEFSIZ_ONAY_IFADESI, pilotHedefEngeli } from './pilot-hedef.mjs';

/** Tam indirme için kullanıcının yazması gereken onay ifadesi (ASCII; büyük/küçük harf ve baştaki/sondaki boşluk önemsiz). */
export const TAM_ONAY_IFADESI = 'TAM INDIR';
/** Tam indirmenin ön koşulu olan 12 lig. */
export const TAM_LIGLER = ['TUR-1', 'TUR-2', 'ENG-1', 'ENG-2', 'ESP-1', 'ESP-2', 'GER-1', 'GER-2', 'ITA-1', 'ITA-2', 'FRA-1', 'FRA-2'];

export const pilotRaporYolu = (klasor) => yol(klasor, 'rapor', 'pilot.html');
export const pilotRaporuVar = (klasor) => existsSync(pilotRaporYolu(klasor));

/**
 * Terminalden soru sorar. Etkileşimsiz ortamda (stdin terminal değil) soru SORULAMAZ: hata verir.
 * PowerShell'de çıktı boruya (`| Out-Host`) bağlıysa PowerShell satır sonu gelmeyen metni cevap yazılana kadar GÖSTERMEZ
 * (E/H sorusu görünmüyordu): stdout terminal değilse soru satır sonuyla yazılır ve hemen boşaltılır.
 * `cikis` / `giris` yalnız testler içindir.
 */
export function terminalSoru({ giris = process.stdin, cikis = process.stdout, tty = process.stdin.isTTY } = {}) {
  return (metin) => new Promise((coz, red) => {
    if (!tty) { red(new Error('Etkileşimsiz ortamda onay istenemez; bu işlem yalnız terminalde (menüden) başlatılabilir.')); return; }
    const rl = createInterface({ input: giris, output: cikis, terminal: Boolean(cikis.isTTY) });
    const bos = !cikis.isTTY;
    if (bos) cikis.write(`${String(metin).replace(/[ \t]+$/, '')}\n`);
    rl.question(bos ? '' : metin, (c) => { rl.close(); coz(c); });
  });
}

const evetMi = (c) => /^\s*[EeYy]/.test(String(c ?? ''));
const ifade = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i').replace(/İ/g, 'I').trim().replace(/\s+/g, ' ').toUpperCase();

/** Durma nedeni → düz Türkçe açıklama ve çıkış kodu. */
export function durmaMesaji(r) {
  const h = r.harcanan ?? 0;
  const m = {
    kota: `Günlük kota doldu (bugün ${h} sorgu harcandı). Yarın aynı menü maddesiyle (5 — kaldığı yerden devam) sürdürün; ilerleme saklandı.`,
    bitti: `Kuyruk bitti. Bu çalıştırmada ${h} sorgu harcandı.`,
    'en-cok': `--en-cok sınırına ulaşıldı (${h} sorgu).`,
    ag: 'DURDU: ağ hatası, art arda denemeler başarısız. İnternet bağlantısını denetleyin; ilerleme saklandı, 5 ile devam edin.',
    sunucu: 'DURDU: API sunucusu art arda 5 kez hata döndürdü. Biraz sonra 5 ile devam edin; ilerleme saklandı.',
    hiz: 'DURDU: dakikalık hız sınırı tekrarlandı. Birkaç dakika bekleyip 5 ile devam edin; ilerleme saklandı.',
    askida: 'DURDU: HESAP ASKIYA ALINMIŞ (API: errors.access). Yeniden deneme yok. https://dashboard.api-football.com panosunu denetleyin. Sonraki çalıştırma önce tek bir /status ile hesabın etkin olduğunu doğrular.',
    anahtar: 'DURDU: API anahtarı reddedildi (hesap/anahtar sorunu). Menü 10 ile kayıtlı anahtarı silip doğru anahtarı yeniden girin.',
    beklenmedik: `DURDU: API beklenmedik bir hata döndürdü${r.ayrinti ? ` (${String(r.ayrinti).slice(0, 160)})` : ''}. O istek park edildi (yeniden denenmedi), ilerleme saklandı. Hata sürerse durumu (menü 6) ve hatalar.jsonl dosyasını inceleyin.`,
    abonelik: 'DURDU: abonelik etkin görünmüyor. API-Football panosunu denetleyin.',
    'sert-sinir': 'Bu işlem için sorgu sınırına ulaşıldı.',
  }[r.sebep];
  return m ?? `Durdu: ${r.sebep}`;
}

export const cikisKodu = (sebep) => (sebep === 'ag' || sebep === 'sunucu' ? 3 : sebep === 'anahtar' || sebep === 'hiz' || sebep === 'abonelik' ? 4 : sebep === 'askida' ? 5 : sebep === 'beklenmedik' ? 7 : 0);

async function onayAl(soru, evet, metin) {
  if (evet === true) return true;
  return evetMi(await soru(`${metin} (E/H): `));
}

// --- menü 2: doğrulama ---

export async function dogrulaKos({ env = process.env, soru, evet = false, kapsam = 'tum', yeniden = false, log = console.log, ...ek } = {}) {
  const p = planOlustur({ env, mod: 'dogrula', dogrulaKapsam: kapsam, simdi: ek.simdi });
  log(planMetni(p));
  if (p.uyarilar.some((u) => u.startsWith('oyun-paketi.json yok'))) return { sebep: 'paket-yok', basladi: false };
  if (!(await onayAl(soru, evet, '\nDoğrulama başlasın mı?'))) { log('İptal edildi; hiçbir sorgu gönderilmedi.'); return { sebep: 'iptal', basladi: false }; }
  const r = await dogrula({ env, kapsam, yeniden, log: () => {}, ...ek });
  if (r.kayit) log(dogrulamaMetni(r.kayit, { isim: cozucuAl(ek.isim ?? null, env) }));
  log(`Lig doğrulaması bitti: bu işlemde ${r.harcanan} sorgu harcandı. ${r.sebep === 'bitti' ? 'Sonuçlar ligler.json ve ligler-dogrulama.md dosyalarında.' : durmaMesaji(r)}`);
  if (r.sebep !== 'bitti') return { ...r, basladi: true };
  // Kulüp kimlik tablosu: ligler.json eşleşmeleri korunur, kalanlar diskteki veriyle (sorgusuz) yeniden değerlendirilir;
  // ek sorgu gerekirse aşama aşama tahmin gösterilir ve E/H sorulur.
  const k = await kimlikCozumle({ env, kapsam: kapsam === 'tur1' ? { kodlar: ['TUR'], kademe: 1 } : null, soru, evet, log, simdi: ek.simdi, uyku: ek.uyku, fetchImpl: ek.fetchImpl, bekleMs: ek.bekleMs, payYuzde: ek.payYuzde });
  return { ...r, harcanan: r.harcanan + k.harcanan, kimlik: k, ...(k.sebep !== 'bitti' && k.sebep !== 'onay-yok' && k.sebep !== 'iptal' && k.sebep !== 'en-cok' ? { sebep: k.sebep, ayrinti: k.ayrinti } : {}), basladi: true };
}

// --- pilot ---

/**
 * Pilot kulüplerini paket dökümünden seçer; API takım kimliğini KİMLİK TABLOSUNDAN (kimlik-tablosu.json) okur
 * (yalnız durum=dogrulandi). Tablo yoksa eski ligler.json eşleşmesine bakar (geriye uyum).
 */
export function pilotTakimlari(depo, dok, klasor, sayi = PILOT.kulupSayisi) {
  const elle = jsonOku(yol(klasor, 'pilot-kulupler-elle.json'), null);
  const kulupler = pilotKulupleri(dok, elle, sayi);
  const lig = depo.ligler()?.ligler?.find((l) => l.anahtar === `${PILOT.kod}-${PILOT.kademe}`);
  const tablo = tabloOku(klasor);
  const anahtarlar = new Map(paketKulupleri(dok, { kodlar: [PILOT.kod], kademe: PILOT.kademe }).map((k) => [k.kimlik, k.anahtar]));
  const sonuc = kulupler.map((c) => {
    const t = tablo?.kulupler?.[anahtarlar.get(c.kimlik) ?? `${PILOT.kod}|${PILOT.kademe}|${c.ad}`];
    const e = t ?? lig?.kulupler?.find((k) => k.paketKimlik === c.kimlik || k.paketKulup === c.ad);
    const tamam = e?.durum === 'dogrulandi' && e.apiTakimId;
    return { paketKulup: c.ad, paketKimlik: c.kimlik, apiTakimId: tamam ? e.apiTakimId : null, skor: e?.toplam ?? e?.skor ?? 0, durum: e?.durum ?? 'bulunamadi' };
  });
  return { lig, kulupler: sonuc, tamam: sonuc.length === (Array.isArray(elle) && elle.length > 0 ? elle.length : sayi) && sonuc.every((k) => k.apiTakimId) && lig?.durum === 'dogrulandi' };
}

export async function pilotKos({ env = process.env, soru, evet = false, log = console.log, pilotEk = 0, ...ek } = {}) {
  const klasor = veriKlasoru(env);
  const dok = jsonOku(yol(klasor, 'oyun-paketi.json'), null);
  if (!dok) { log('oyun-paketi.json bulunamadı (veri-ham\\api-football\\ içinde olmalı; ZIP ile gelir).'); return { sebep: 'paket-yok', basladi: false }; }
  const depo = new Depo(klasor, ek.simdi);
  const mevcut = depo.calisma().pilot;
  const sayi = Math.max(PILOT.kulupSayisi + Math.max(0, Math.floor(pilotEk) || 0), mevcut?.spec?.teams?.length ?? 0);
  // Eklenen kulüplerle pilot genişliyorsa (pilotEk) kaydedilmiş spec yeniden kurulur; indirilmiş veri yeniden sorulmaz.
  const p = pilotEk > 0 ? planOlustur({ env, mod: 'pilot-ek', pilotEk, simdi: ek.simdi }) : planOlustur({ env, mod: 'pilot', pilot: mevcut?.spec ?? null, simdi: ek.simdi });
  log(planMetni(p));
  if (!(await onayAl(soru, evet, '\nPilot çalışma başlasın mı?'))) { log('İptal edildi; hiçbir sorgu gönderilmedi.'); return { sebep: 'iptal', basladi: false }; }

  let harcanan = 0;
  const kayit = depo.ligler();
  if (!kayit?.ligler?.some((l) => l.anahtar === 'TUR-1' && l.durum === 'dogrulandi')) {
    log('Önce Türkiye 1. kademe doğrulanıyor...');
    const d = await dogrula({ env, kapsam: 'tur1', log: () => {}, ...ek });
    harcanan += d.harcanan;
    if (d.sebep !== 'bitti') { log(durmaMesaji(d)); return { ...d, harcanan, basladi: true }; }
  }
  let sd = new Depo(klasor, ek.simdi);
  let t = pilotTakimlari(sd, dok, klasor, sayi);
  if (t.lig?.durum === 'dogrulandi' && (!t.tamam || !tabloOku(klasor))) {
    // Kimlik tablosu yoksa kurulur (ligler.json eşleşmeleri taşınır); pilot kulüpleri çözülmemişse onayla birkaç ek sorguyla çözülür.
    // Ek sorgu/seçim yalnız PİLOT kulüpleri içindir (diğer kulüpler menü 2'de çözülür).
    if (!t.tamam) log('Pilot kulüplerinin tamamı kimlik tablosunda doğrulanmamış; kulüp kimliği çözülüyor...');
    const anahtarlar = paketKulupleri(dok, { kodlar: [PILOT.kod], kademe: PILOT.kademe }).filter((k) => t.kulupler.some((x) => x.paketKimlik === k.kimlik)).map((k) => k.anahtar);
    const k = await kimlikCozumle({ env, kapsam: { kodlar: [PILOT.kod], kademe: PILOT.kademe, anahtarlar }, soru, evet, log: t.tamam ? () => {} : log, simdi: ek.simdi, uyku: ek.uyku, fetchImpl: ek.fetchImpl, bekleMs: ek.bekleMs, payYuzde: ek.payYuzde });
    harcanan += k.harcanan;
    sd = new Depo(klasor, ek.simdi);
    t = pilotTakimlari(sd, dok, klasor, sayi);
  }
  if (!t.tamam) {
    log('Pilot durduruldu: Türkiye 1. kademe ya da pilot kulüpleri güvenle doğrulanamadı.');
    log(dogrulamaMetni(sd.ligler() ?? { ligler: [] }, { isim: cozucuAl(ek.isim ?? null, env) }));
    log('Düzeltmek için veri-ham\\api-football\\eslesmeyen-kulupler.csv içindeki "elle_takim_id" sütununu (ya da kulupler-elle.json) doldurup menü 2 ile yeniden çalıştırın; pilot 4 kulübün de çözülmüş olmasını ister.');
    return { sebep: 'dogrulanamadi', harcanan, basladi: true };
  }
  const spec = { league: t.lig.apiId, season: 2025, seasons: [...PILOT.sezonlar], teams: t.kulupler.map((k) => k.apiTakimId), ulke: t.lig.ulke, kademe: PILOT.kademe, injuriesTakim: true, kulupler: t.kulupler.map(({ paketKulup, apiTakimId }) => ({ paketKulup, apiTakimId })) };
  atomikYaz(yol(klasor, 'pilot.json'), spec);
  const c = sd.calisma();
  sd.calismaYaz({ ...c, pilot: { ...(c.pilot ?? {}), basladi: c.pilot?.basladi ?? new Date().toISOString(), bitti: false, spec } });
  const isimC = cozucuAl(ek.isim ?? null, env); // gösterim: gerçek isim modu (V8.1); pilot.json/kimlikler paket adıyla kalır
  log(`Pilot kulüpleri (oyun paketi → API takımı): ${t.kulupler.map((k) => `${kulupGoster(isimC, PILOT.kod, k.paketKulup)} → ${k.apiTakimId}`).join('; ')}`);
  const { sec: ekSec, ...ekKalan } = ek;
  const r = await calistir({ env, durumOnce: true, otoHiz: true, log: () => {}, ilerlemeLog: log, ilerlemeAralik: 25, ...ekKalan, sec: { ...ekSec, pilot: spec } });
  harcanan += r.harcanan;
  const c2 = sd.calisma();
  sd.calismaYaz({ ...c2, pilot: { ...c2.pilot, bitti: r.sebep === 'bitti', ...(r.sebep === 'bitti' ? { bitis: new Date().toISOString() } : {}) }, son: { tarih: new Date().toISOString(), sebep: r.sebep } });
  log(durmaMesaji({ ...r, harcanan }));
  return { ...r, harcanan, basladi: true };
}

// --- pilot tamamlama (isteğe bağlı): eşleşmiş pilot oyuncularının eksik sezonları ---

/** Pilot kadrosundaki eşleşmiş oyuncular için `players?id&season` ile eksik sezonları indirir (önce kesin sayı, E/H). */
export async function pilotTamamlaKos({ env = process.env, soru, evet = false, log = console.log, sezonlar = null, tamSezon = false, ...ek } = {}) {
  const klasor = veriKlasoru(env);
  const depo = new Depo(klasor, ek.simdi);
  const spec = depo.calisma().pilot?.spec ?? jsonOku(yol(klasor, 'pilot.json'), null);
  const p = planOlustur({ env, mod: 'pilot-tamamla', pilot: spec, tamamlaSezonlar: sezonlar, tamSezon, simdi: ek.simdi });
  log(planMetni(p));
  if (!spec?.teams?.length) return { sebep: 'pilot-yok', basladi: false };
  if (p.kalan === 0) { log('Tamamlanacak sorgu yok; hiçbir sorgu gönderilmedi.'); return { sebep: 'is-yok', basladi: false }; }
  if (!(await onayAl(soru, evet, `\nPilot tamamlama başlasın mı (${p.kalan} sorgu)?`))) { log('İptal edildi; hiçbir sorgu gönderilmedi.'); return { sebep: 'iptal', basladi: false }; }
  const hedef = pilotTamamlaHedefleri(depo, klasor, { takimlar: spec.teams, sezonlar: sezonlar ?? PILOT_TAMAMLA_SEZONLAR, tamSezon });
  const { sec: ekSec, ...ekKalan } = ek;
  const r = await calistir({ env, durumOnce: true, otoHiz: true, log: () => {}, ilerlemeLog: log, ilerlemeAralik: 25, ...ekKalan, sec: { ...ekSec, pilotTamamla: { hedefler: hedef.hedefler } } });
  log(durmaMesaji(r));
  if (r.sebep === 'bitti') log('Bitti. Şimdi menü 7 (eşleştir + reyting) ve pilot raporunu yeniden çalıştırın; indirilen veri yeniden sorulmaz.');
  return { ...r, basladi: true };
}

// --- menü 4: tam indirme (kapılı) ---

/** Tam indirme kapıları: boş dizi = hepsi geçti. Her madde düz Türkçe bir engeldir. */
export function tamKapilari(env = process.env, { hedefsizOnay = false } = {}) {
  const klasor = veriKlasoru(env);
  const depo = new Depo(klasor);
  const engel = [];
  const ligler = depo.ligler()?.ligler ?? [];
  const eksik = TAM_LIGLER.filter((a) => !ligler.some((l) => l.anahtar === a && l.durum === 'dogrulandi'));
  if (eksik.length) engel.push(`Lig doğrulaması tamam değil (doğrulanmayan: ${eksik.join(', ')}). Önce menü 2.`);
  const pilot = depo.calisma().pilot;
  if (!pilot?.bitti) engel.push('Dört kulüplük pilot çalışma bitmedi. Önce menü 3.');
  if (!pilotRaporuVar(klasor)) engel.push('Pilot raporu yok (veri-ham\\api-football\\rapor\\pilot.html). Menü 3 raporu üretir; sonuçları değerlendirin.');
  else engel.push(...pilotHedefEngeli(klasor, { bilincliOnay: hedefsizOnay })); // hedef: reytingi hesaplanan ve oyun verisi olan en az 100 oyuncu (eşleşen sayısı değil)
  return engel;
}

export async function tamKos({ env = process.env, soru, evet = false, onay = null, hedefsizOnay = null, log = console.log, ...ek } = {}) {
  // Önce hedef dışındaki kapılar (lig doğrulaması, biten pilot, pilot raporu). Hedef (en az 100 hesaplanan oyuncu) ayrıca değerlendirilir.
  const temel = tamKapilari(env, { hedefsizOnay: true });
  let bilincli = false;
  let engel = temel;
  if (temel.length === 0) {
    engel = tamKapilari(env);
    if (engel.length > 0) {
      // Yalnız pilot hedefi karşılanmadı: sessiz geçiş YOK; ayrı, açık bir onay ifadesi gerekir.
      log('Pilot hedefi karşılanmadığı için bütün veritabanı indirmesi varsayılan olarak BAŞLATILMAZ:');
      for (const e of engel) log(`  - ${e}`);
      let yazilan = hedefsizOnay;
      if (yazilan === null || yazilan === undefined) { try { yazilan = await soru(`Yine de hedefsiz başlatmak için aynen şunu yazın (boş bırakırsanız iptal): ${HEDEFSIZ_ONAY_IFADESI}\n> `); } catch { yazilan = ''; } }
      if (ifade(yazilan) !== HEDEFSIZ_ONAY_IFADESI) { log('Hedefsiz başlatma onayı verilmedi; indirme BAŞLATILMADI (hiçbir sorgu gönderilmedi).'); return { sebep: 'kapi', engel, basladi: false }; }
      bilincli = true;
      engel = [];
    }
  }
  if (engel.length) {
    log('Bütün veritabanı indirmesi BAŞLATILMADI (hiçbir sorgu gönderilmedi):');
    for (const e of engel) log(`  - ${e}`);
    return { sebep: 'kapi', engel, basladi: false };
  }
  const p = planOlustur({ env, mod: 'tam', simdi: ek.simdi });
  log(planMetni(p));
  if (!(await onayAl(soru, evet, '\nBütün veritabanı indirilsin mi?'))) { log('İptal edildi; hiçbir sorgu gönderilmedi.'); return { sebep: 'iptal', basladi: false }; }
  const yazilan = onay ?? await soru(`Pilot sonuçlarını değerlendirdiğinizi ve bütün veritabanının indirilmesini onayladığınızı belirtmek için aynen şunu yazın: ${TAM_ONAY_IFADESI}\n> `);
  if (ifade(yazilan) !== TAM_ONAY_IFADESI) { log('Onay ifadesi eşleşmedi; indirme BAŞLATILMADI.'); return { sebep: 'onay-yok', basladi: false }; }
  const depo = new Depo(veriKlasoru(env), ek.simdi);
  const c = depo.calisma();
  depo.calismaYaz({ ...c, tam: { basladi: c.tam?.basladi ?? new Date().toISOString(), onayTarihi: new Date().toISOString(), ...(bilincli || c.tam?.hedefsizOnay ? { hedefsizOnay: true } : {}) } });
  return surdur({ env, mod: 'tam', log, ...ek });
}

async function surdur({ env, mod, log, ...ek }) {
  const klasor = veriKlasoru(env);
  const depo = new Depo(klasor, ek.simdi);
  const { sec: ekSec, ...ekKalan } = ek;
  const sec = { ...ekSec, ...(mod === 'pilot' ? { pilot: depo.calisma().pilot?.spec } : {}) };
  const r = await calistir({ env, durumOnce: true, otoHiz: true, log: () => {}, ilerlemeLog: log, ilerlemeAralik: mod === 'pilot' ? 25 : 100, ...ekKalan, sec });
  const c = depo.calisma();
  const guncel = { ...c, son: { tarih: new Date().toISOString(), sebep: r.sebep } };
  if (mod === 'pilot' && r.sebep === 'bitti') guncel.pilot = { ...c.pilot, bitti: true, bitis: new Date().toISOString() };
  if (mod === 'tam' && r.sebep === 'bitti') guncel.tam = { ...c.tam, bitti: true, bitis: new Date().toISOString() };
  depo.calismaYaz(guncel);
  log(durmaMesaji(r));
  return { ...r, basladi: true };
}

// --- menü 5: devam ---

/** Yalnız çalışma durumunda başlamış işi sürdürür; başlamamış iş yoksa REDDEDER (yeni iş başlatmaz). */
export async function devamKos({ env = process.env, soru, evet = false, log = console.log, ...ek } = {}) {
  const klasor = veriKlasoru(env);
  const depo = new Depo(klasor, ek.simdi);
  const c = depo.calisma();
  let mod = null;
  if (c.tam?.onayTarihi) {
    const engel = tamKapilari(env, { hedefsizOnay: c.tam?.hedefsizOnay === true });
    if (engel.length) { log('Tam indirme sürdürülemiyor (kapı koşulları bozulmuş):'); engel.forEach((e) => log(`  - ${e}`)); return { sebep: 'kapi', engel, basladi: false }; }
    mod = 'tam';
  } else if (c.pilot?.spec && !c.pilot.bitti) mod = 'pilot';
  if (!mod) {
    log('Devam edilecek BAŞLAMIŞ bir iş yok. Önce menü 3 (pilot) ile başlayın; tam indirme pilot değerlendirildikten sonra menü 4 ile başlar. Hiçbir sorgu gönderilmedi.');
    return { sebep: 'is-yok', basladi: false };
  }
  const p = planOlustur({ env, mod, pilot: c.pilot?.spec ?? null, simdi: ek.simdi });
  log(planMetni(p));
  if (!(await onayAl(soru, evet, `\n${mod === 'tam' ? 'Tam indirme' : 'Pilot'} kaldığı yerden sürdürülsün mü?`))) { log('İptal edildi; hiçbir sorgu gönderilmedi.'); return { sebep: 'iptal', basladi: false }; }
  return surdur({ env, mod, log, ...ek });
}

