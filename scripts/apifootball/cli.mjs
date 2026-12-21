#!/usr/bin/env node
// API-Football veri toplama ve reyting aracı (YALNIZ geliştirici aracı; oyuna/pakete veri girmez).
//   node scripts/apifootball/cli.mjs <test|dogrula|plan|run|status|match|doluluk|rate|pilot-rapor|karsilastir|import|isim|report|ligler|probe|kulup-ayari|ayrilis-denetim|dusuk-dakika|isim-modu|plan-calistir>
// Anahtar yalnız API_FOOTBALL_KEY ortam değişkeninden okunur. Ayrıntı: docs/V41-API-FOOTBALL.md

import { Depo } from './depo.mjs';
import { kipCoz, KIP_GUNCEL } from './katman-oku.mjs';
import { AnahtarYok, atomikYaz, veriKlasoru, yol } from './ortak.mjs';

function secenekler(argv) {
  const o = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const ad = a.slice(2);
      const sonraki = argv[i + 1];
      if (sonraki !== undefined && !sonraki.startsWith('--')) { o[ad] = sonraki; i++; } else o[ad] = true;
    } else o._.push(a);
  }
  return o;
}

const YARDIM = `Kullanım: node scripts/apifootball/cli.mjs <komut>
  test      Pro bağlantı testi (en çok 20 sorgu): paket/limit, 2023-2026 sezonları, 3. sayfa sonrası, kadro, sakatlık, transfer, teknik direktör.  [--pay-yuzde N] [--bekle <sn>]
  dogrula   Lig ve kulüp doğrulama (menü 2): ülke + tür + takım listesi ↔ oyun paketi kulüpleri; ligler.json yazar. Önce plan gösterir, E/H sorar.  [--tur1] [--yeniden] [--evet]
  kimlik    Kulüp kimlik tablosunu (kimlik-tablosu.json) günceller: diskteki veriyle sorgusuz değerlendirir, gerekirse aşama aşama ek sorgu önerir (E/H), çözülmemişler için ilk 3 adayı sorar. API_FOOTBALL_SORGUSUZ=1 iken (V8.3 beta) hiç soru sormaz ve hiçbir istek göndermez: yalnız yeniden değerlendirir ve tabloyu yazar.  [--tur1] [--evet] [--en-cok N]
  kulup-inceleme   Çözülmemiş kulüpler için SORGUSUZ toplu inceleme dosyası: kulup-inceleme.csv (Excel; ";" ve UTF-8 BOM) + kulup-inceleme.html. Her kulüp için adaylar ve bütün kanıtlar, karar sütunu boş.  [--aday N (1-5)] [--hepsi]
  kulup-ice-aktar  Doldurulmuş karar dosyasını (CSV) doğrular, özet gösterir, E/H sorar ve kulupler-elle.json dosyasına yazar: kulup-ice-aktar <dosya.csv>  [--listede-olmayani-onayla] [--degistir] [--evet]
  kulup-duzelt  Kulüp eşleşme denetimi (SORGUSUZ) + ONAYLI düzeltme: argümansız şüpheli kulüpleri listeler; seçileni YALNIZ yazılı onayla ("DUZELT <takım kimliği>") kulupler-elle.json ve kimlik tablosuna yazar (yedekli). Doğrudan: kulup-duzelt "<kulüp anahtarı>" <takım kimliği> [--evet]. Sorgu yok. --otomatik (V8.3 beta, etkileşimsiz): YALNIZ çok sıkı kanıt koşullarının hepsi sağlanan şüpheli kulüpleri düzeltir (kilitli kayıt, yedekli), kalanını veri-yerel\\raporlar\\kulup-oto-duzeltme.md/.json dosyasına raporlar; hiçbiri uygulanmasa da çıkış kodu 0.
  isim-modu Gerçek isim modunu gösterir ya da değiştirir (yerel veri-yerel\\isimler\\mod.json): isim-modu [durum | gercek | kurgusal | degistir]. Sorgu yok.
  Genel bayrak: --isim gercek|kurgusal (her komutta; ortam API_FOOTBALL_ISIM_MODU aynı işi görür). Paket varsa varsayılan AÇIK; yoksa kurgusal ad + tek uyarı.
  plan      Sorgu GÖNDERMEDEN kapsam, tahmini sorgu, süre ve bugünkü hak (anahtar gerekmez).  [--pilot-oto | --tam | --dogrula | --kimlik | --isim | --pilot-tamamla [--tam-sezon] | --pilot-ek N]
            --isim: gerçek isim paketinde bugün neyin üretilebildiğini, neyin eksik kaldığını ve eksikleri kapatmanın tahmini sorgu maliyetini yazar (sorgu atmaz).
  run       İndirme. Seçenekler:
              --pilot-oto            Dört kulüplük pilot (menü 3): doğrula → kulüpleri eşle → indir. E/H sorar.
              --pilot-ek N           Pilota N kulüp daha ekler (önce "plan --pilot-ek N" ile maliyeti görün); --pilot-oto ile birlikte.
              --pilot-tamamla        Pilot oyuncularının eksik sezonlarını (players?id&season) indirir; kesin sorgu sayısı gösterilir, E/H sorar.  [--sezonlar 2025,2024,2023] [--tam-sezon]
              --tam                  Bütün veritabanı (menü 4): doğrulanmış 12 lig + biten pilot + pilot raporu + pilot hedefi (en az 100 reytingi HESAPLANAN oyuncu) + onay ifadesi şart.  [--onay "TAM INDIR"] [--hedefsiz-onay "HEDEFSIZ BASLA": hedef karşılanmadan bilerek başlatma]
              (hiçbiri) / --devam    Yalnız ZATEN BAŞLAMIŞ işi kaldığı yerden sürdürür (menü 5; yeni iş başlatamaz).
            Ortak: --en-cok N, --bekle <sn> (bekleme yalnız UZATILABİLİR; en az 334 ms, dakikada en çok 180, günde en çok 7000 sorgu), --evet (soru sormadan; yalnız devam için anlamlıdır),
                   --pay-yuzde N, --sezonlar 2026,2025,2024,2023, --strateji lig|takim|oto, --ilerleme N, --refresh-older-than <gün>, --bekleyenleri-dene, --yalniz-eksik-sezonlar
  status    Kota, kuyruk ve ilerleme (menü 6).
  match     API oyuncularını oyun paketiyle eşleştirir (esleme.json, inceleme.csv, eslesmeyen.csv).
  doluluk   İNDİRİLEN yerel veriden API istatistik alanlarının doluluğunu ölçer (sorgu atmaz; ad içermeyen doluluk.json + okunur tablo). etkin özellik sayısı bu ölçüme dayanır.  [--hazirlik-dahil]
  rate      Reyting adayları (aday-katman.json, deger-girdileri.json). Pakete YAZMAZ.  [--tablo: 54 özellik tablosunu (tasarım ve ETKİN sayılar, ölçülen doluluk) yazdırır]
  pilot-rapor  Pilot HTML raporu (rapor/pilot.html).  [--en-az 100] [--kip baslangic|temmuz|guncel]  (güncel: reyting-sonuc-guncel.json okunur, çıktılar "-guncel" ekiyle yazılır, pilot-ozet.json DEĞİŞMEZ)
  karsilastir  Eski ve yeni oyuncu özellikleri karşılaştırma raporu (rapor/karsilastirma.html).  [--kip baslangic|temmuz|guncel]  (güncel: reyting-sonuc-guncel.json; çıktı karsilastirma-guncel.html)
  import    İçe aktarma: AD İÇERMEYEN yerel kalibrasyon katmanları üretir (veri-yerel/kalibrasyon, Git dışı). Pakete YAZMAZ. İki katman da HER ZAMAN yazılır.  [--en-az 100] [--kip baslangic|temmuz|guncel: yalnız konsol özetini o kadroya daraltır]
  isim      Gerçek isim paketi (veri-yerel/isimler/gercek-isimler.json; Git dışı, GERÇEK AD İÇERİR): diskteki doğrulanmış eşleşmelerden oyuncu/kulüp/stadyum/hoca/lig/kıta kupası adları. Sorgu ATMAZ. Eşleşmeyen/şüpheli kayıt yazılmaz.  [--zayif-dahil]
            İki paket her zaman yazılır: gercek-isimler-baslangic.json ve gercek-isimler-guncel.json; gercek-isimler.json = tercih edilen kipin kopyası.
            Hoca kipi: API_FOOTBALL_HOCA_KIPI=baslangic|guncel verilirse tercih KALICI olarak veri-yerel/isimler/tercih.json'a yazılır; verilmezse kayıtlı tercih (yoksa başlangıç). Menü 9 bunu sorar; güncelleme tercihe dokunmaz.
  report    Teslim tablosu (teslim-raporu.md).
  ligler    ligler.json doğrulama tablosunu yazdırır (sorgu yok).
  ca-dokum  Oyuncu başına CA değişiminin özellik ve istatistik bazında dökümü (sorgu maliyeti: 0; rapor/ca-dokum.csv + .html, AD İÇERMEZ; pilot raporunda en çok değişen oyuncular katlanmış bölüm olarak da gömülüdür).  [--oyuncu <ad|kimlik>[,..]] [--en-cok N] [--hepsi] [--sirala kayip|mutlak]
  ca-pa-dagilim  CA/PA dağılım denetimi (sorgu maliyeti: 0): yaş grubu × mevki grubu başına CA, PA, gelişim alanı (PA−CA), CA=PA ve PA−CA<3 oranı; paket / eski kural (V7: CA PA'da durur) / B kuralı (V8, motorun uyguladığı). veri-yerel/ca-pa-dagilim.csv + .txt (TOPLU tablo; ad, kulüp ve oyuncu anahtarı YOK).
  deger-denetim  CA değişiminin piyasa değerine/maaşa etkisi (sorgu maliyeti: 0; rapor/deger-denetim.csv + .json, AD İÇERMEZ). Motor değer modeli değişmez.
  mukerrer  Özdeş istatistik denetimi (sorgu maliyeti: 0): aynı oyuncunun birebir aynı satırı farklı sezon/yarışmada tekrarlıyorsa gruplar, ham kayıtlar yan yana, karar + kanıt (rapor/mukerrer-denetim.json + .csv, AD İÇERMEZ); tür verisi olmayan yarışmaları listeler.  [--hazirlik-dahil]
  kulup-ayari  AYRI editör kulüp ayarı (sorgu yok; API kalibrasyonundan bağımsız, geri alınabilir): seçilen kulübün ilk 11 ortalama CA değerini küçük miktarda (varsayılan +2,5; izinli 2,0-3,0) artırır; oyuncu bazında mevkisine uygun birkaç özellik. veri-yerel/kalibrasyon/kulup-ayari.json + rapor/kulup-ayari.html/.csv.
            kulup-ayari --kulup "<kulüp adı: gerçek ad, paket adı, kısaltma, takma ad>" [--takma-ad-kaydet <ad>] [--hedef 2.5] [--pa-artir] [--ayrilisi-yok-say <anahtar,anahtar>] [--kip baslangic|temmuz|guncel] [--kalibrasyonsuz-evet] [--evet]      ayarı hesaplar: önce önce/sonra tablosunu gösterir, E/H sorar. PA (potansiyel) VARSAYILAN olarak DEĞİŞMEZ (CA artışı PA'da durur); --pa-artir yalnız açık seçenek (PA, CA ≤ PA için gereken kadar yükselir, raporda ayrı gösterilir). 1 Temmuz'dan sonra tarihli ayrılışı olan oyuncular ilk 11 adayı olmaz ve güçlendirilmez (yakinda-ayrilacak / ayrilis-dogrulanmadi); --ayrilisi-yok-say bir oyuncuyu tek tek dahil eder (anahtarlar raporda).
            kulup-ayari --kaldir [--kulup "<ad>"] [--evet]                                            ayarı geri alır (kulüp verilirse yalnız o kulüp; verilmezse dosyanın tamamı silinir).
  ayrilis-denetim  [--kip baslangic|temmuz|guncel: güncel kipte her olayın bugünkü kadro kaydındaki durumu eklenir, dosyalar -guncel ekiyle yazılır]  Tarihli ayrılış/geliş KAYNAK denetimi (sorgu maliyeti: 0; diskteki ham transfers + players/squads + players kayıtları ve oyun paketi): her olay için ham kaydın alındığı an, tarihi, türü, giren/çıkan takım, güncel kadro ve geçmiş sezon tutarlılığı, güven (dogrulanmis | tek-kaynak | celiskili | eski-tarihli | tarih-dogrulanamadi), yakın tarihli mükerrer transferlerin tekilleştirilmesi (rapor/ayrilis-mukerrer.csv). rapor/ayrilis-denetim.csv + .html + .json. GERÇEK ad yalnız yerel CSV/HTML'de.
  dusuk-dakika  Düşük dakikalı ama yüksek CA/değerli oyuncu denetimi (sorgu maliyeti: 0): son üç sezonun her birinde dakikası düşük oyuncuların CA ve değerinin neye dayandığı (rapor/dusuk-dakika-denetim.csv + .json).  [--esik 900] [--en-cok N] [--kip baslangic|temmuz|guncel: güncel = reyting-sonuc-guncel.json, süren sezon dahil son üç sezon, çıktı -guncel ekiyle]
  guncelle  V8.1 tek tıkla güncelleme (SORGUSUZ): mevcut V8 klasörünü bulur, yedekler, yeni araç dosyalarını kurar, yerel raporları yeniden üretir, tek HTML kontrol ekranı yazar (veri-yerel/raporlar/kontrol.html).  [--yeni <klasör>] [--eski <klasör>] [--ara "<klasör;klasör>"] [--evet]
  tani      V8.2 TANI PAKETİ (SORGUSUZ): tanı/denetim dosyalarını TEK ZIP'te toplar (veri-yerel/tani/teknik-direktor-tani-<tarih>.zip); anahtar ve ham API yanıtı ZIP'e girmez (sızıntı kapısı). Eksik veri için ek sorgu maliyet planı OZET.md içindedir, hiçbiri çalıştırılmaz.  [--cikis <yol.zip>]
  plan-calistir  V8.2 ONAYLI maliyet planı yürütücüsü: veri-yerel/tani altındaki en yeni maliyet/plan.json'daki SOMUT sorguları çalıştırır. Varsayılan KURU ÇALIŞMA (sorgu sayısı, aşama, süre, bugünkü kota; hiçbir istek gitmez). Gerçek çalıştırma yalnız --calistir ile ve terminalde "PLAN <özetin ilk 8 karakteri>" yazılırsa; en çok 180/dk, 7.000/gün, paralel yok, hata/kota durumunda durur, diskte olan atlanır. API_FOOTBALL_SORGUSUZ=1 iken ağ çağrısı yoktur.  [--plan <yol>] [--asama 0|1|2 (varsayılan 1; 0 = örnek)] [--en-cok N] [--calistir]
  geri-al   Son (ya da --yedek <ad>) güncelleme yedeğini geri yükler; ham veriye dokunmaz.  [--eski <klasör>] [--yedek <ad>] [--zorla] [--evet]
  lig-turleri  İSTEĞE BAĞLI, maliyeti TEK sorgu (/leagues): yarışma türleri (League/Cup). Önce maliyet gösterilir, E/H sorar.  [--evet]
  probe     Eski ilk bağlantı testi (en çok 10 sorgu).  [--team-search "<takım adı>"] [--bekle <sn>]
Kadro kipi (--kip): baslangic | temmuz = 1 Temmuz başlangıç kadrosu (reyting-sonuc.json; varsayılan, bayrak yoksa eski davranış), guncel = güncel kadro (reyting-sonuc-guncel.json). Bilinmeyen değer hata verir.
Veri klasörü: API_FOOTBALL_DIR (varsayılan veri-ham/api-football, Git dışı). Katman klasörü: API_FOOTBALL_YEREL (varsayılan veri-yerel/kalibrasyon, Git dışı).
Anahtar yalnız API_FOOTBALL_KEY ortam değişkeninden okunur (Windows başlatıcı bunu şifreli saklar ve yalnız süreç ortamına verir).`;

/**
 * Genel `--isim gercek|kurgusal` bayrağı (merkezi isim çözümleyici, isim-coz.mjs): değer verilmişse argümanlardan ayıklanır ve ortama (API_FOOTBALL_ISIM_MODU) yazılır;
 * böylece her komut (ve alt süreçler) aynı modu görür. Değersiz `--isim` (plan --isim) dokunulmaz.
 */
function genelIsimBayragi(argv, env = process.env) {
  const cikti = [];
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--isim' && ['gercek', 'kurgusal'].includes(String(argv[i + 1] ?? '').toLowerCase())) { env.API_FOOTBALL_ISIM_MODU = String(argv[i + 1]).toLowerCase(); i++; continue; }
    cikti.push(argv[i]);
  }
  return cikti;
}

async function main() {
  const [komut, ...geri0] = genelIsimBayragi(process.argv.slice(2));
  const geri = geri0;
  const o = secenekler(geri);
  const bekleMs = o.bekle !== undefined ? Number(o.bekle) * 1000 : 7000;
  const otoHiz = o.bekle === undefined; // --bekle verilmediyse bekleme dakikalık sınırdan (başlık/ayar) hesaplanır
  const payYuzde = typeof o['pay-yuzde'] === 'string' ? o['pay-yuzde'] : undefined;
  try {
    switch (komut) {
      case 'test': {
        const { baglantiTesti } = await import('./baglanti.mjs');
        const r = await baglantiTesti({ bekleMs, payYuzde, log: () => {} });
        console.log(r.metin);
        process.exitCode = r.askida ? 5 : r.durdu ? 4 : 0;
        break;
      }
      case 'probe': {
        const { probe } = await import('./probe.mjs');
        const r = await probe({ aranan: typeof o['team-search'] === 'string' ? o['team-search'] : (process.env.API_TEAM_SEARCH ?? ''), bekleMs, log: (s) => console.log(s) });
        console.log(`Probe tamam: ${r.kullanilan} sorgu harcandı. Rapor: ${r.raporYolu}`);
        if (r.askida) {
          console.log('HESAP ASKIYA ALINMIŞ (API: errors.access). Probe durduruldu; https://dashboard.api-football.com panosunu denetleyin.');
          process.exitCode = 5;
        }
        break;
      }
      case 'run': {
        const kos = await import('./kosu.mjs');
        const soru = kos.terminalSoru();
        const sezonlar = typeof o.sezonlar === 'string' ? o.sezonlar.split(',').map((x) => Number(x.trim())).filter((x) => Number.isInteger(x) && x >= 2000 && x <= 2100) : null;
        if (typeof o.sezonlar === 'string' && (!sezonlar || sezonlar.length === 0)) throw new Error('--sezonlar örn. 2026,2025,2024,2023');
        const strateji = typeof o.strateji === 'string' ? o.strateji : 'oto';
        if (!['oto', 'takim', 'lig'].includes(strateji)) throw new Error('--strateji takim | lig | oto olmalı');
        const ek = {
          bekleMs, otoHiz, payYuzde, enCok: o['en-cok'] ? Number(o['en-cok']) : Infinity, taze: o['refresh-older-than'] ? Number(o['refresh-older-than']) : null,
          bekleyenleriDene: o['bekleyenleri-dene'] === true, yalnizEksikSezonlar: o['yalniz-eksik-sezonlar'] === true,
          sec: { strateji, ...(sezonlar ? { sezonlar } : {}) }, ...(o.ilerleme !== undefined ? { ilerlemeAralik: Number(o.ilerleme) } : {}),
        };
        const evet = o.evet === true;
        let r;
        if (o['pilot-tamamla'] === true) r = await kos.pilotTamamlaKos({ soru, evet, sezonlar, tamSezon: o['tam-sezon'] === true, ...ek });
        else if (o['pilot-oto'] === true) r = await kos.pilotKos({ soru, evet, pilotEk: o['pilot-ek'] ? Number(o['pilot-ek']) : 0, ...ek });
        else if (o.tam === true) r = await kos.tamKos({ soru, evet, onay: typeof o.onay === 'string' ? o.onay : null, hedefsizOnay: typeof o['hedefsiz-onay'] === 'string' ? o['hedefsiz-onay'] : null, ...ek });
        else if (o.pilot === true) {
          // Geliştirici yolu (elle pilot): kimlikler komut satırından verilir. Kullanıcı menüsü bunu KULLANMAZ (menü 3 = --pilot-oto).
          const takimlar = String(o.teams ?? '').split(',').map((x) => Number(x.trim())).filter((x) => Number.isInteger(x) && x > 0);
          if (!o.league || !o.season || takimlar.length === 0) throw new Error('Elle pilot için: run --pilot --league <id> --season <yıl> --teams <id,id,id,id>');
          const pilot = { league: Number(o.league), season: Number(o.season), teams: takimlar, ulke: typeof o.country === 'string' ? o.country : 'Turkey', kademe: Number(o.tier ?? 1) };
          atomikYaz(yol(veriKlasoru(), 'pilot.json'), pilot);
          const { calistir } = await import('./calistir.mjs');
          r = await calistir({ ilerlemeAralik: 25, ...ek, sec: { ...ek.sec, pilot }, durumOnce: true, ilerlemeLog: (x) => console.log(x) });
          console.log(kos.durmaMesaji(r));
        } else r = await kos.devamKos({ soru, evet, ...ek });
        // Pilot (menü 3) yarım kaldıysa (iptal, kota, kesinti) 6 döner: başlatıcı eşleştirme/rapora geçmez.
        process.exitCode = o['pilot-oto'] === true && r.sebep !== 'bitti' ? 6 : kos.cikisKodu(r.sebep);
        break;
      }
      case 'dogrula': {
        const kos = await import('./kosu.mjs');
        const r = await kos.dogrulaKos({ soru: kos.terminalSoru(), evet: o.evet === true, kapsam: o.tur1 === true ? 'tur1' : 'tum', yeniden: o.yeniden === true, bekleMs, payYuzde });
        process.exitCode = kos.cikisKodu(r.sebep);
        break;
      }
      case 'kimlik': {
        const kos = await import('./kosu.mjs');
        const { kimlikCozumle } = await import('./kimlik.mjs');
        const { sorgusuzMu } = await import('./istemci.mjs');
        if (sorgusuzMu()) {
          // V8.3 beta: API_FOOTBALL_SORGUSUZ=1 → yalnız diskteki veriyle yeniden değerlendirir ve tabloyu yazar; onay sorulmaz (soru=null, evet=false), hiçbir istek gönderilmez, çıkış kodu 0.
          const k = await kimlikCozumle({ soru: null, evet: false, secim: false, log: (x) => console.log(x), kapsam: o.tur1 === true ? { kodlar: ['TUR'], kademe: 1 } : null });
          console.log(`KIMLIK-SORGUSUZ dogrulandi=${k.sayim.dogrulandi} supheli=${k.sayim.supheli} bulunamadi=${k.sayim.bulunamadi} ek-sorgu=${k.harcanan}`);
          process.exitCode = 0;
          break;
        }
        const k = await kimlikCozumle({ soru: kos.terminalSoru(), evet: o.evet === true, log: (x) => console.log(x), kapsam: o.tur1 === true ? { kodlar: ['TUR'], kademe: 1 } : null, ...(o['en-cok'] ? { enCok: Number(o['en-cok']) } : {}), bekleMs, payYuzde });
        process.exitCode = ['bitti', 'onay-yok', 'iptal', 'en-cok'].includes(k.sebep) ? 0 : kos.cikisKodu(k.sebep);
        break;
      }
      case 'isim-modu': {
        // Gerçek isim modunu gösterir / değiştirir (yerel veri-yerel/isimler/mod.json; başka dosyaya yazılmaz). Sorgu yok.  isim-modu [durum | gercek | kurgusal | degistir]
        const m = await import('./isim-coz.mjs');
        const istek = String(o._[0] ?? 'durum').toLowerCase();
        const mevcut = m.isimCozucu({ env: process.env });
        let sonuc = mevcut;
        if (istek === 'degistir' || istek === 'gercek' || istek === 'kurgusal') {
          if (!mevcut.paketVar) { console.log(`${mevcut.durumMetni()}. Mod değiştirilemez: önce menü 9 ile gerçek isim paketini üretin.`); process.exitCode = 1; break; }
          const yeni = istek === 'degistir' ? (mevcut.etkin ? 'kurgusal' : 'gercek') : istek;
          m.modDosyasiYaz(mevcut.klasor, yeni);
          delete process.env.API_FOOTBALL_ISIM_MODU;
          sonuc = m.isimCozucu({ env: process.env });
          console.log(`İsim modu kaydedildi: ${yeni === 'gercek' ? 'GERÇEK isimler' : 'KURGUSAL (paket) isimler'} (yerel dosya: ${m.MOD_DOSYASI}).`);
        } else if (istek !== 'durum') throw new Error('isim-modu: durum | gercek | kurgusal | degistir');
        console.log(sonuc.durumMetni() + (sonuc.modKaynagi === 'ortam' ? ' [ortam değişkeni belirliyor]' : ''));
        break;
      }
      case 'kulup-inceleme': {
        const m = await import('./kulup-inceleme.mjs');
        const n = Math.min(5, Math.max(1, Number(o.aday) || 3));
        console.log(m.incelemeOzetMetni(m.incelemeYaz({ enCokAday: n, hepsi: o.hepsi === true })));
        break;
      }
      case 'kulup-ice-aktar': {
        const m = await import('./kulup-inceleme.mjs');
        const kos = await import('./kosu.mjs');
        const dosya = o._[0];
        if (!dosya) { console.log('Kullanım: kulup-ice-aktar <karar-dosyası.csv> [--listede-olmayani-onayla] [--degistir] [--evet]'); process.exitCode = 1; break; }
        const r = await m.kararlariIceAktar({ dosya, soru: kos.terminalSoru(), evet: o.evet === true, listedeOlmayanOnayla: o['listede-olmayani-onayla'] === true, degistir: o.degistir === true, log: (x) => console.log(x) });
        process.exitCode = r.durum === 'yazildi' || r.durum === 'iptal' || r.durum === 'bos' ? 0 : 1;
        break;
      }
      case 'kulup-duzelt': {
        // V8.3: kulüp eşleşme denetimi + ONAYLI düzeltme (SORGUSUZ). Kimlik tablosu yalnız kullanıcının yazılı onayıyla değişir. Ayrıntı: kulup-denetim.mjs.
        process.env.API_FOOTBALL_SORGUSUZ = '1';
        const m = await import('./kulup-denetim.mjs');
        if (o.otomatik === true) {
          // V8.3 beta: etkileşimsiz, kanıtlı otomatik düzeltme (yalnız çok sıkı koşullar; kalanı raporlanır). Hiç uygulanmasa da çıkış kodu 0.
          const r = m.kulupOtoDuzelt({ log: (x) => console.log(x) });
          console.log(`KULUP-OTO-DUZELTME uygulanan=${r.uygulanan} raporlanan=${r.atlanan} durum=${r.durum}`);
          break;
        }
        const kos = await import('./kosu.mjs');
        const [anahtar, takimId] = o._;
        if ((anahtar === undefined) !== (takimId === undefined)) { console.log('Kullanım: kulup-duzelt  (şüphelileri listeler)  ya da  kulup-duzelt "<kulüp anahtarı>" <takım kimliği> [--evet]'); process.exitCode = 1; break; }
        const r = await m.kulupDuzeltKomutu({ anahtar: anahtar ?? null, takimId: takimId ?? null, evet: o.evet === true, soru: kos.terminalSoru(), log: (x) => console.log(x) });
        process.exitCode = r.durum === 'yazildi' || r.durum === 'iptal' || r.durum === 'bos' ? 0 : 1;
        break;
      }
      case 'plan': {
        if (o.isim === true) {
          const { isimPlani, isimPlanMetni } = await import('./isim-paketi.mjs');
          console.log(isimPlanMetni(isimPlani({ zayifKanitDahil: o['zayif-dahil'] === true })));
          break;
        }
        if (o.kimlik === true) {
          const { kimlikPlaniMetni } = await import('./kimlik.mjs');
          console.log(kimlikPlaniMetni({ kapsam: o.tur1 === true ? { kodlar: ['TUR'], kademe: 1 } : null }));
          break;
        }
        const { planOlustur, planMetni } = await import('./tahmin.mjs');
        const pEk = o['pilot-ek'] ? Number(o['pilot-ek']) : 0;
        const mod = o['pilot-tamamla'] === true ? 'pilot-tamamla' : pEk > 0 ? 'pilot-ek' : o['pilot-oto'] === true ? 'pilot' : o.dogrula === true ? 'dogrula' : 'tam';
        console.log(planMetni(planOlustur({ mod, dogrulaKapsam: o.tur1 === true ? 'tur1' : 'tum', payYuzde, pilotEk: pEk, tamSezon: o['tam-sezon'] === true, ...(typeof o.sezonlar === 'string' ? { tamamlaSezonlar: o.sezonlar.split(',').map(Number).filter(Number.isInteger) } : {}) })));
        break;
      }
      case 'status': {
        const { durumMetni, durumOzeti } = await import('./calistir.mjs');
        console.log(durumMetni(durumOzeti({ payYuzde })));
        break;
      }
      case 'match': {
        const { eslestir } = await import('./eslestir.mjs');
        const r = eslestir();
        console.log(`Eşleştirme: ${r.kulup} kulüp, ${r.eslesen} oyuncu eşleşti; incelemeye ${r.inceleme}; eşleşmeyen oyun oyuncusu ${r.eslesmeyenOyun}, eşleşmeyen API oyuncusu ${r.eslesmeyenApi} (API oyuncusu ${r.apiOyuncu}). Ayrıntı: esleme.json, inceleme.csv, eslesmeyen.csv. Pakete YAZILMADI.`);
        const sat = (m) => Object.entries(m ?? {}).filter(([, v]) => v > 0).map(([k, v]) => `${k} ${v}`).join(', ') || 'yok';
        console.log(`Doğum tarihi tam eşleşmesiyle kabul: ${r.dogumTamKabul ?? 0} (görünüm: ${sat(r.dogumTamGorunum)}); kabul edilmeyen hedeflerin nedeni: ${sat(r.dogumTamRed)}.`);
        break;
      }
      case 'rate': {
        if (o.tablo === true) {
          // Tasarım ve ETKİN sayı birlikte; etkin sayı diskteki ölçülmüş doluluktan (rapor/docs ile aynı işlev). Ölçüm yoksa "ölçülmedi" notu.
          const { ozellikTablosu } = await import('./reyting.mjs');
          const { dolulukHazirla } = await import('./doluluk.mjs');
          dolulukHazirla(veriKlasoru());
          console.log(ozellikTablosu());
          break;
        }
        const { reytingHesapla, KIP_GUNCEL, KIP_TEMMUZ } = await import('./cikti.mjs');
        const secenek = o['hazirlik-dahil'] === true ? { hazirlikDahil: true } : {};
        const t = reytingHesapla({ kip: KIP_TEMMUZ, ...secenek });
        const g = reytingHesapla({ kip: KIP_GUNCEL, ...secenek });
        console.log(`Reyting (1 Temmuz 2026): ${t.hesaplanan}/${t.esleseOyuncu} oyuncu hesaplandı (veri yetersiz ${t.yetersizVeri}, oyunda kadro yok ${t.oyunVerisiYok}), ${t.adayOzellikSayisi} aday özellik; özelliği değişen oyuncu ${t.degisenOyuncu}, CA değişen ${t.caDegisenOyuncu}, korumayla engellenen ${t.korumaEngelledi}. Güncel 2026/27: ${g.hesaplanan}/${g.esleseOyuncu}. Pakete YAZILMADI.`);
        console.log(`Veri denetimi: mükerrer ${t.denetim.tekrarKaydi} satır (${t.denetim.tekrarDakika} dk), şüpheli kopya ${t.denetim.supheliKayit} (${t.denetim.supheliDakika} dk), hazırlık ${t.denetim.hazirlikSatir} satır (${t.denetim.hazirlikDakika} dk${t.denetim.hazirlikDahil ? ', DAHİL' : ', hesap dışı'}), milli takım ${t.denetim.milliSatir} satır; dakika ${t.denetim.dakikaOnce} → ${t.denetim.dakikaSonra}.`);
        break;
      }
      case 'import': {
        const { iceAktar } = await import('./iceaktar.mjs');
        // --kip yalnız KONSOL ÖZETİNİ daraltır: iki katman (başlangıç ve güncel) her zaman birlikte üretilir (kip yoksa ikisi de yazdırılır, eski davranış).
        const kipVar = o.kip !== undefined;
        const kip = kipVar ? kipCoz(o.kip) : null;
        const r = iceAktar({ enAz: o['en-az'] ? Number(o['en-az']) : 100 });
        const guncelMi = kip === KIP_GUNCEL;
        if (!guncelMi) console.log(`Katman (1 Temmuz 2026): ${r.yol}`);
        if (!kipVar || guncelMi) console.log(`Katman (güncel 2026/27): ${r.yolGuncel}`);
        const temmuzOzet = `Temmuz katmanı: ${r.ozet.katmandakiOyuncu} oyuncu, ${r.ozet.adayOzellik} aday özellik, yetersiz veri ${r.ozet.yetersizVeri}.`;
        const guncelOzet = `Güncel katman: ${r.ozetGuncel.katmandakiOyuncu} oyuncu, kadro kaydı ${r.ozetGuncel.kadroKaydi ?? 0} (oyun dışına giden ${r.ozetGuncel.kadroDisinda ?? 0}).`;
        console.log(!kipVar ? `${temmuzOzet} ${guncelOzet}` : guncelMi ? `Kadro kipi: GÜNCEL. ${guncelOzet}` : `Kadro kipi: BAŞLANGIÇ. ${temmuzOzet}`);
        console.log(`Karşılaştırma örneklemi: ${r.karsilastirma.ornekAdet} oyuncu (hedef ${o['en-az'] ?? 100}: ${r.karsilastirma.hedefKarsilandi ? 'karşılandı' : 'KARŞILANMADI'}). Rapor: karsilastirma.md (aynı klasörde).`);
        console.log(`Oyun motoru uyumu: başlangıç katmanı ${r.motorUyumu.kabul ? 'KABUL' : 'RED'}, güncel katman ${r.motorUyumuGuncel.kabul ? 'KABUL' : 'RED'}; motor sınırını aşan sezon: başlangıç ${r.ozet.sureSinirDisi.sezon} (${r.ozet.sureSinirDisi.oyuncu} oyuncu), güncel ${r.ozetGuncel.sureSinirDisi.sezon} (${r.ozetGuncel.sureSinirDisi.oyuncu} oyuncu) — bu sezonlar bilinmiyor (-1) yazıldı.`);
        console.log('Katman Git dışıdır ve oyun paketine YAZILMADI. Gerçek veriyle doğrulanmadan tamamlanmış sayılmaz.');
        break;
      }
      case 'isim': {
        const { isimUret, isimOzetMetni } = await import('./isim-paketi.mjs');
        const r = isimUret({ zayifKanitDahil: o['zayif-dahil'] === true });
        console.log(isimOzetMetni(r.ozet, { dosya: r.dosya, boyut: r.boyut }));
        console.log(`Adlı ayrıntı yalnız yerel rapordadır: ${r.rapor}`);
        console.log('Bu dosya gerçek adlar içerir; yalnız kendi cihazınızda kullanın, paylaşmayın, depoya eklemeyin. Oyunda: Ayarlar → gerçek isim paketi yükle.');
        break;
      }
      case 'pilot-rapor': {
        const { pilotRaporu } = await import('./raporlar.mjs');
        const { pilotHedefMetni, pilotEksikMetni } = await import('./pilot-hedef.mjs');
        const kip = kipCoz(o.kip);
        const r = pilotRaporu({ enAz: o['en-az'] ? Number(o['en-az']) : 100, kip });
        for (const u of r.uyarilar) console.log(u);
        console.log(`Pilot raporu: ${r.yol} (eşleşen ${r.oyuncu} oyuncu; reytingi hesaplanan ${r.hesaplanan}; hedef ${r.hedefKarsilandi ? 'KARŞILANDI' : 'KARŞILANMADI'}). ${kip === KIP_GUNCEL ? 'CSV aynı klasörde (-guncel eki; pilot-ozet.json DEĞİŞMEDİ).' : 'CSV ve pilot-ozet.json aynı klasörde.'}`);
        console.log(r.hedefKarsilandi ? pilotHedefMetni(r.hedef) : pilotEksikMetni(r.hedef));
        break;
      }
      case 'doluluk': {
        const { dolulukMetni, dolulukYaz } = await import('./doluluk.mjs');
        const { dolulukOlc } = await import('./cikti.mjs');
        const { ozellikSayilari, kokenOzetSatirlari } = await import('./reyting.mjs');
        const d = dolulukOlc({ hazirlikDahil: o['hazirlik-dahil'] === true });
        console.log(dolulukMetni(d));
        if (d.olculdu) {
          const yolJson = dolulukYaz(d, veriKlasoru());
          console.log(`AD İÇERMEYEN dosyalar: ${yolJson} (+ doluluk.md)`);
          console.log(kokenOzetSatirlari(ozellikSayilari(d)).join('\n'));
        }
        break;
      }
      case 'karsilastir': {
        const { karsilastirmaRaporu } = await import('./raporlar.mjs');
        const r = karsilastirmaRaporu({ kip: kipCoz(o.kip) });
        console.log(`Karşılaştırma raporu${r.kip === KIP_GUNCEL ? ' (GÜNCEL kadro)' : ''}: ${r.yol} (${r.oyuncu} oyuncu, ${r.grup} grup). CSV aynı klasörde.`);
        break;
      }
      case 'pilot': {
        const { pilot } = await import('./cikti.mjs');
        console.log(JSON.stringify(pilot(), null, 2));
        break;
      }
      case 'report': {
        const { teslimRaporu } = await import('./cikti.mjs');
        console.log(teslimRaporu());
        break;
      }
      case 'mukerrer': {
        // Sorgusuz: yerel ham veriden özdeş istatistik denetimi (rapor/mukerrer-denetim.json + .csv; AD İÇERMEZ) ve tür verisi eksik yarışmalar.
        const { mukerrerKos } = await import('./mukerrer-kos.mjs');
        console.log(mukerrerKos({ hazirlikDahil: o['hazirlik-dahil'] === true }).metin);
        break;
      }
      case 'ca-dokum': {
        // Sorgusuz: oyuncu başına CA değişiminin özellik/istatistik bazında dökümü (rapor/ca-dokum.csv + .html; AD İÇERMEZ).
        const { caDokumYaz } = await import('./ca-dokum.mjs');
        const r = caDokumYaz({ oyuncu: typeof o.oyuncu === 'string' ? o.oyuncu : null, enCok: o['en-cok'] ? Number(o['en-cok']) : 20, hepsi: o.hepsi === true, sirala: o.sirala === 'mutlak' ? 'mutlak' : 'kayip' });
        console.log(`CA dökümü: ${r.oyuncu} oyuncu → ${r.csv} ve ${r.html}`);
        break;
      }
      case 'ca-pa-dagilim': {
        // Sorgusuz: yaş × mevki CA/PA dağılımı (veri-yerel/ca-pa-dagilim.csv + .txt; toplu tablo, AD İÇERMEZ).
        const { caPaDagilimYaz } = await import('./ca-pa-dagilim.mjs');
        const r = caPaDagilimYaz();
        console.log(r.metin);
        console.log(`Yazıldı: ${r.csv} ve ${r.txt}`);
        break;
      }
      case 'deger-denetim': {
        // Sorgusuz: CA değişiminin piyasa değerine/maaşa etkisi (rapor/deger-denetim.csv + .json; AD İÇERMEZ). Motor değer modeli değişmez.
        const { degerDenetimiYaz } = await import('./deger-denetim.mjs');
        const r = degerDenetimiYaz();
        console.log(`Değer denetimi: ${r.ozet.n} oyuncu; CA değişen ${r.ozet.caDegisen}; ortanca yerel yarı-esneklik ${r.ozet.ortancaYerelYariEsneklik} (ln/CA); araç≠motor ${r.ozet.aracMotoraEsitDegil}; kaynaklı maaş değişen ${r.ozet.kaynakliMaasDegisen}/${r.ozet.kaynakliMaasSayisi} → ${r.csv}`);
        break;
      }
      case 'ayrilis-denetim': {
        // Sorgusuz: tarihli ayrılış/geliş kaynak denetimi (rapor/ayrilis-denetim.csv + .html + .json). GERÇEK ad yalnız yerel CSV/HTML'de.
        const { ayrilisDenetimiYaz } = await import('./ayrilis-denetim.mjs');
        const r = ayrilisDenetimiYaz({ kip: kipCoz(o.kip) });
        console.log(r.metin);
        console.log(`CSV: ${r.csv}\nHTML: ${r.html}`);
        break;
      }
      case 'dusuk-dakika': {
        // Sorgusuz: düşük dakikalı oyuncuların CA/değer dayanağı (rapor/dusuk-dakika-denetim.csv + .json).
        const { dusukDakikaYaz } = await import('./dusuk-dakika.mjs');
        const r = dusukDakikaYaz({ esik: o.esik ? Number(o.esik) : undefined, enCok: o['en-cok'] ? Number(o['en-cok']) : undefined, kip: kipCoz(o.kip) });
        console.log(r.metin);
        console.log(`CSV: ${r.csv}`);
        break;
      }
      case 'kulup-ayari': {
        // Sorgusuz: AYRI editör kulüp ayarı (veri-yerel/kalibrasyon/kulup-ayari.json; API kalibrasyonuna dokunmaz). Kaldırmak: --kaldir.
        // Bayrakları (--kip, --kalibrasyon-denetle, --kalibrasyonsuz-evet) kulup-ayari.mjs `komutSatiri` çözer; Windows menüsü de aynı yolu kullanır (tek çözümleme).
        const { komutSatiri } = await import('./kulup-ayari.mjs');
        process.exitCode = await komutSatiri(geri);
        break;
      }
      case 'lig-turleri': {
        // İsteğe bağlı TEK sorgu (/leagues, parametresiz): yarışma türleri. Önce maliyet gösterilir, E/H sorulur.
        const kos = await import('./kosu.mjs');
        const { ligTurleriDoldur } = await import('./lig-turleri.mjs');
        const r = await ligTurleriDoldur({ soru: kos.terminalSoru(), evet: o.evet === true, bekleMs, payYuzde });
        process.exitCode = r.sebep === 'bitti' || r.sebep === 'zaten-var' || r.sebep === 'iptal' ? 0 : 1;
        break;
      }
      case 'guncelle':
      case 'geri-al': {
        // V8.1 tek tıkla güncelleme / geri alma (SORGUSUZ; anahtar kullanılmaz). Windows: GUNCELLE.cmd / GERI-AL.cmd. Ayrıntı: guncelle.mjs.
        const { komutSatiri } = await import('./guncelle.mjs');
        process.exitCode = await komutSatiri(komut, geri);
        break;
      }
      case 'plan-calistir': {
        // V8.2 onaylı maliyet planı yürütücüsü (varsayılan KURU ÇALIŞMA; gerçek çalıştırma anahtar ister ve terminalde onay ifadesi bekler). Ayrıntı: plan-calistir.mjs.
        const kos = await import('./kosu.mjs');
        const { komutSatiri } = await import('./plan-calistir.mjs');
        process.exitCode = await komutSatiri({ ...o, 'pay-yuzde': payYuzde }, { soru: kos.terminalSoru() });
        break;
      }
      case 'tani': {
        // V8.2 tanı paketi (SORGUSUZ; anahtar gerekmez, varsa yalnız sızıntı taramasında kullanılır). Windows: TANI.cmd. Ayrıntı: tani-paketi.mjs.
        process.env.API_FOOTBALL_SORGUSUZ = '1';
        const { komutSatiri } = await import('./tani-paketi.mjs');
        process.exitCode = await komutSatiri(o);
        break;
      }
      case 'ligler': {
        const kayit = new Depo(veriKlasoru()).ligler();
        if (!kayit) console.log('ligler.json yok: önce doğrulama (menü 2 / cli.mjs dogrula).');
        else {
          const { dogrulamaMetni } = await import('./dogrula.mjs');
          const { cozucuAl } = await import('./gosterim-ad.mjs');
          console.log(dogrulamaMetni(kayit, { isim: cozucuAl(null, process.env) }));
        }
        break;
      }
      default:
        console.log(YARDIM);
        process.exitCode = komut ? 1 : 0;
    }
  } catch (e) {
    if (e instanceof AnahtarYok) {
      console.error(e.message);
      process.exitCode = 2;
    } else {
      console.error(`Hata: ${e?.message ?? e}`);
      process.exitCode = 1;
    }
  }
}

main();
