// Gerçek performanstan oyunun 54 özelliği için ADAY değer üreten reyting motoru (saf fonksiyonlar, dosya/ağ yok).
//
// V4.1 yeniden tasarım (pilot incelemesi sonrası). Özet:
//  - Taban: mevki grubu (8 ince grup) başına SABİT öncül (`taban.mjs`); indirilen örnek yalnız yeterince büyükse (≥150 satır, ≥12 takım) ölçek düzeltir.
//    Böylece sonuç hangi kulüplerin indirildiğine bağlı değildir (dünya genelinde tutarlı).
//  - Hedef eğri: oyun paketinin aynı mevki grubu × lig sınıfı çekirdek kadrosunun özellik dağılımı (eski sürümde tüm saha oyuncuları tek havuzdu).
//  - Harmanlama: aday = mevcut + R × (kanıtın işaret ettiği değer − mevcut). R = dakika/ölçüm güvenilirliği × vekil geçerliliği × bayatlık.
//    Eski sürümde z sıfıra (nüfus ortalamasına) büzülüyordu: elit oyuncu havuz ortasına çekiliyordu. Şimdi büzme oyuncunun KENDİ mevcut değerine doğrudur.
//  - Koruma özellik bazlıdır (`koruma` alanı); profil (editör/atıflı) özellik değerini korumaz, çünkü pakette özellik değerinin kaynağı yoktur.
// Her özellik: kullanılan istatistik, formül, köken, güvenilirlik seviyesi tek kaynaktan (`KOKEN`) üretilir; ölçülemeyen özelliğe aday uydurulmaz.

import { sinirla } from './ortak.mjs';
import { HUCUM_METRIKLERI, SAVUNMA_METRIKLERI, egriKur, egriYuzdelik, egridenDeger, inceOf, kabaOfInce, olcekKur, tabanDeger } from './taban.mjs';

/** Oyunun özellik adları (src/engine/model/attrs.ts ATTR_KEYS ile aynı sıra; bir testle denetlenir) + 54. gizli görünüm özelliği. */
export const ATTR_KEYS = [
  'finishing', 'longShots', 'passing', 'crossing', 'dribbling', 'firstTouch', 'tackling', 'marking', 'heading', 'setPieces',
  'decisions', 'composure', 'positioning', 'offTheBall', 'vision', 'workRate', 'teamwork', 'aggression',
  'pace', 'acceleration', 'stamina', 'strength', 'jumping', 'agility',
  'reflexes', 'handling', 'oneOnOnes', 'aerial', 'distribution',
  'shotPower', 'ballControl', 'longPassing', 'throughBalls', 'penalties', 'corners', 'slidingTackle', 'technique',
  'balance', 'naturalFitness', 'physicality',
  'concentration', 'leadership', 'flair', 'bravery', 'anticipation', 'determination', 'discipline', 'pressure',
  'commandCrosses', 'gkPositioning', 'rushingOut', 'footwork', 'penaltySaving',
];
export const GIZLI_GORUNUM = 'injuryProne'; // 54. özellik: sakatlığa yatkınlık (yüksek = kötü)
export const OZELLIKLER = [...ATTR_KEYS, GIZLI_GORUNUM];
export const GK_OZELLIKLER = ['reflexes', 'handling', 'oneOnOnes', 'aerial', 'distribution', 'commandCrosses', 'gkPositioning', 'rushingOut', 'footwork', 'penaltySaving'];

export const AYAR = {
  minVeri: 270, // bu kadar (ham toplam) dakikanın altı: yetersiz veri. Bayes harmanlama az dakikayı zaten küçük ağırlıkla taşır; eşik yalnız gürültüyü eler.
  refMin: 450, // örnek ölçeği için sezon kayıtlarının alt dakikası
  dolayliGecerlilik: 0.4, // dolaylı (zayıf vekil) özelliğin kanıt ağırlığı çarpanı
  olculenGecerlilik: 0.9, // ölçülen özelliğin üst sınırı (hiçbir istatistik özelliği birebir ölçmez)
  kaleciOrtak: 0.7, // kaleci özellikleri aynı tek istatistikten (kurtarış oranı) türer: ortak kanıt çarpanı
  sinir: { olculen: 40, dolayli: 20 }, // güvenlik: en çok değişim (10..200 ölçeği); V4.2'de 60/30'dan sıkılaştırıldı (yenilik tabanlı güncelleme zaten küçük adım verir)
  // --- V4.2 yenilik (innovation) tabanlı kalibrasyon ---
  gecerlilikOlculen: 0.4, gecerlilikDolayli: 0.2, // istatistik z'si ile gerçek özellik z'si arasındaki varsayılan korelasyon ρ (elit örnekte ölçülen |r| ≤ 0,45; varsayımdır)
  gecerlilik: { finishing: 0.55, passing: 0.55, dribbling: 0.4, tackling: 0.3, discipline: 0.25, penalties: 0.5, reflexes: 0.35, distribution: 0.35 },
  tauUretilmis: 1.0, tauKaynakli: 0.5, // paket değerinin gerçek düzeyden sapması (σ): üretilmiş değer gürültülü, kaynaklı ölçüm sıkı
  zaSinir: 2.5, // paket yüzdeliğinden türeyen z kırpılır (uçlarda eğri seyrektir)
  metrikButcesi: 0.8, // bir kaynak istatistiğin bütün özelliklere dağıtabileceği toplam kanıt birimi
  dolayliPay: 0.35, // dolaylı özellik bütçeden bu kadar pay ister
  istatistikHareketUst: 0.5, // bir istatistiğin bütün özelliklerdeki toplam z hareketi (σ) bunu aşamaz
  enAzK: 0.01, // kazanç bunun altındaysa aday üretilmez
  degisimEsigi: 2, // |aday − mevcut| bunun altındaysa değişiklik yazılmaz (yuvarlama gürültüsü)
  enAzR: 0.05, // toplam kanıt ağırlığı bunun altındaysa aday üretilmez
  kupaAgirlik: 0.7, // ulusal kupa dakikası, lig dakikasının bu kadarı sayılır (varsayım: kupada rotasyon ve rakip düzeyi farklı)
  hazirlikDahilAgirlik: 0.3, // `API_HAZIRLIK_DAHIL=1` ile hazırlık maçı dahil edilirse dakikanın ağırlığı (varsayım)
  hazirlikAgirlik: 0, // hazırlık maçları varsayılan olarak ana hesaptan çıkar (açık bayrakla `1`e çekilebilir; 0,3 önerilir)
  caKatsayi: 1, caSinir: 15,
  sezonAgirlik: { genc: [0.65, 0.25, 0.1], orta: [0.5, 0.3, 0.2], yasli: [0.45, 0.3, 0.25] },
  metrikMin: 180, // bir metriğin hesaplanabilmesi için o alanın dolu olduğu en az dakika (alan boşsa o dakikalar paydaya GİRMEZ)
  guncelMin: 270, // `guncel-2026-27` kipinde süren sezonun (kariyer başlangıcından sonra) kullanılması için en az dakika
  refEnAz: 30,
  bayatlik: { 1: 1.0, 2: 0.7, 3: 0.5, 4: 0.35 }, // veri yaşı (kariyer başlangıç yılı − en yeni sezon yılı) → kanıt çarpanı; tablo varsayımdır, ölçülmemiştir
  dusurmeMin: 900, // etkin dakika bunun altındaysa aday mevcut değerin altına inmez
  yasGenc: 23, yasYasli: 31, seyrekEsik: 0.3,
  guvenZ: 1.2816, // %80 güven aralığı için z (iki yanlı)
  sezonDakikaUst: 5400, // bir sezonda mümkün olan en çok dakika (60 maç × 90): üstü şüphelidir
};

/** Yarışma türü ağırlıkları (dakikaya çarpan). Sınıf = satırın kendi sınıfı (ulusal lig sınıfı ya da KA/KB/KC). */
export const TUR_AGIRLIK = { lig: 1, kita: 1, kupa: AYAR.kupaAgirlik, hazirlik: AYAR.hazirlikAgirlik };
/** Kıta kupası sınıfından oyun eğrisi sınıfına: KA ve KB en güçlü lig düzeyi (A), KC bir alt (B). Varsayımdır, ölçülmemiştir. */
export const KITA_EGRI = { KA: 'A', KB: 'A', KC: 'B' };

/** Metrik tablosu: yarı-güven dakikası `k` (o kadar etkin dakikada ölçüm güvenilirliği %50), açıklama. `us`: sayım/oran metriği. */
export const METRIK = {
  npGol90: { k: 1800, ad: 'penaltısız gol / 90' }, sut90: { k: 600, ad: 'şut / 90' }, isabetliSut90: { k: 900, ad: 'isabetli şut / 90' },
  donusum: { k: 60, ad: 'penaltısız gol / şut (büzülmüş; k = şut sayısı)', sut: true }, asist90: { k: 2500, ad: 'asist / 90' }, kilitPas90: { k: 900, ad: 'kilit pas / 90' },
  pas90: { k: 300, ad: 'pas / 90' }, pasIsabet: { k: 400, ad: 'pas isabeti %' }, calimDeneme90: { k: 600, ad: 'çalım denemesi / 90' }, calimBasarili90: { k: 800, ad: 'başarılı çalım / 90' },
  calimOrani: { k: 1000, ad: 'çalım başarı oranı' }, mudahale90: { k: 700, ad: 'müdahale / 90' }, pasArasi90: { k: 800, ad: 'pas arası / 90' }, blok90: { k: 1200, ad: 'blok / 90' },
  ikili90: { k: 500, ad: 'ikili mücadele / 90' }, ikiliOrani: { k: 900, ad: 'ikili kazanma oranı' }, faulYapilan90: { k: 800, ad: 'yapılan faul / 90' }, faulAlinan90: { k: 800, ad: 'kazanılan faul / 90' },
  kart90: { k: 1800, ad: 'kart / 90' }, kurtarisOrani: { k: 2500, ad: 'kurtarış oranı' }, yenilenGol90: { k: 1500, ad: 'yenilen gol / 90' }, puan: { k: 600, ad: 'API maç puanı' },
};

const SAHA = ['D', 'M', 'F'];
/**
 * Özellik → köken ve metrik bileşimi. m: [metrik, ağırlık, işaret]; g: 'saha' | 'kaleci' | 'ozel'; uyg: uygulanabilir kaba mevkiler (oyun çizgisi);
 * seviye: güvenilirlik seviyesi (yüksek | orta | düşük | yok); formul: sözle formül; neden: ölçülemezse nedeni.
 */
export const KOKEN = {
  finishing: { k: 'olculen', g: 'saha', uyg: ['M', 'F'], seviye: 'orta', m: [['npGol90', 0.5, 1], ['isabetliSut90', 0.25, 1], ['donusum', 0.25, 1]], formul: 'Penaltısız gol/90 (hacim), isabetli şut/90 ve şut başına penaltısız gol (şut sayısıyla büzülmüş) mevki tabanına göre z; mevkideki yüzdelik oyunun aynı mevki-sınıf eğrisine eşlenir. Penaltı bitiriciliğe girmez (ayrı özellik).' },
  longShots: { k: 'tahmin', g: 'saha', neden: 'API şut mesafesi vermez; şut hacmi uzaktan şut yeteneği değildir.' },
  passing: { k: 'olculen', g: 'saha', uyg: SAHA, seviye: 'orta', m: [['pasIsabet', 0.7, 1], ['kilitPas90', 0.3, 1]], formul: 'Pas isabeti % (mevki tabanı) ve kilit pas/90. Pas SAYISI girmez: takım tarzı ve role bağlıdır, beceri değildir.',
    altYok: 'alternatif savunulamaz: kilit pas pas isabetini/pas becerisini değil yaratıcılığı ve rolü ölçer (savunmacı ve geri oyun kurucuda sistematik yanlış sonuç verir); yalnız pas isabeti uygundur' },
  crossing: { k: 'tahmin', g: 'saha', neden: 'API orta sayısı/isabeti vermez; asist ve kilit pas ortaya özgü değildir.' },
  dribbling: { k: 'olculen', g: 'saha', uyg: SAHA, seviye: 'orta', m: [['calimBasarili90', 0.5, 1], ['calimOrani', 0.5, 1]], formul: 'Başarılı çalım/90 ve çalım başarı oranı; mevki tabanına göre z (kanat/forvet rolü tabanı yükseltir).' },
  firstTouch: { k: 'tahmin', g: 'saha', neden: 'API top kontrolü/ilk dokunuş vermez.' },
  tackling: { k: 'olculen', g: 'saha', uyg: ['D', 'M'], seviye: 'orta', m: [['mudahale90', 0.7, 1], ['ikiliOrani', 0.3, 1]], formul: 'Müdahale/90 (takımın savunma yüküne göre düzeltilmiş) ve ikili kazanma oranı; yalnız savunmacı ve orta saha.' },
  marking: { k: 'dolayli', g: 'saha', uyg: ['D', 'M'], seviye: 'düşük', m: [['pasArasi90', 0.4, 1], ['mudahale90', 0.3, 1], ['ikiliOrani', 0.3, 1]], formul: 'Pas arası, müdahale ve ikili oranı (zayıf vekil; birebir markaj ölçülmez).' },
  heading: { k: 'tahmin', g: 'saha', neden: 'API hava topu ikililerini ayırmaz (ikili toplamı yer + hava).' },
  setPieces: { k: 'tahmin', g: 'saha', neden: 'API duran top verisi vermez.' },
  decisions: { k: 'tahmin', g: 'saha', neden: 'Zihinsel özellik; istatistikle ölçülmez.' },
  composure: { k: 'tahmin', g: 'saha', neden: 'Zihinsel özellik; istatistikle ölçülmez.' },
  positioning: { k: 'dolayli', g: 'saha', uyg: ['D', 'M'], seviye: 'düşük', m: [['pasArasi90', 0.5, 1], ['blok90', 0.5, 1]], formul: 'Pas arası ve blok/90 (savunma yerleşimi için zayıf vekil).' },
  offTheBall: { k: 'dolayli', g: 'saha', uyg: ['M', 'F'], seviye: 'düşük', m: [['sut90', 0.5, 1], ['npGol90', 0.5, 1]], formul: 'Şut/90 ve penaltısız gol/90 (pozisyona girme için zayıf vekil).' },
  vision: { k: 'dolayli', g: 'saha', uyg: SAHA, seviye: 'düşük', m: [['kilitPas90', 0.6, 1], ['asist90', 0.4, 1]], formul: 'Kilit pas/90 ve asist/90 (takımın hücum gücüne göre düzeltilmiş; yaratıcılığın vekili).' },
  workRate: { k: 'dolayli', g: 'saha', uyg: SAHA, seviye: 'düşük', m: [['ikili90', 0.4, 1], ['mudahale90', 0.3, 1], ['pasArasi90', 0.3, 1]], formul: 'İkili, müdahale ve pas arası/90 (savunma çalışma hacmi; role ve takıma bağlı).' },
  teamwork: { k: 'tahmin', g: 'saha', neden: 'Zihinsel özellik; istatistikle ölçülmez.' },
  aggression: { k: 'dolayli', g: 'saha', uyg: SAHA, seviye: 'düşük', m: [['faulYapilan90', 0.5, 1], ['kart90', 0.5, 1]], formul: 'Yapılan faul ve kart/90.' },
  pace: { k: 'tahmin', g: 'saha', neden: 'Fiziksel özellik; istatistik ölçmez.' },
  acceleration: { k: 'tahmin', g: 'saha', neden: 'Fiziksel özellik; istatistik ölçmez.' },
  stamina: { k: 'tahmin', g: 'saha', neden: 'Oynama süresi teknik direktör tercihidir; dayanıklılığı ölçmez.' },
  strength: { k: 'dolayli', g: 'saha', uyg: SAHA, seviye: 'düşük', m: [['ikiliOrani', 1, 1]], formul: 'İkili kazanma oranı (güç için zayıf vekil).' },
  jumping: { k: 'tahmin', g: 'saha', neden: 'Fiziksel özellik; istatistik ölçmez.' },
  agility: { k: 'tahmin', g: 'saha', neden: 'Fiziksel özellik; istatistik ölçmez.' },
  reflexes: { k: 'olculen', g: 'kaleci', uyg: ['G'], seviye: 'düşük', m: [['kurtarisOrani', 1, 1]], formul: 'Kurtarış oranı = kurtarış / (kurtarış + yenilen gol); şut kalitesi ve savunma ölçülmediği için düşük güven.' },
  handling: { k: 'dolayli', g: 'kaleci', uyg: ['G'], seviye: 'düşük', m: [['kurtarisOrani', 1, 1]], formul: 'Kurtarış oranı (reflekslerle aynı kanıt; ortak çarpanla azaltılır).' },
  oneOnOnes: { k: 'tahmin', g: 'kaleci', neden: 'API birebir pozisyon verisi vermez.' },
  aerial: { k: 'tahmin', g: 'kaleci', neden: 'API kaleci hava topu vermez.' },
  distribution: { k: 'olculen', g: 'kaleci', uyg: ['G'], seviye: 'düşük', m: [['pasIsabet', 1, 1]], formul: 'Kalecinin pas isabeti % (alan çoğunlukla boştur).',
    altYok: 'alternatif savunulamaz: kalecinin pas SAYISI ya da kilit pası dağıtım becerisini ölçmez (takım tarzına ve savunma hattına bağlıdır); yalnız pas isabeti uygundur' },
  shotPower: { k: 'tahmin', g: 'saha', neden: 'API şut hızı vermez.' },
  ballControl: { k: 'dolayli', g: 'saha', uyg: SAHA, seviye: 'düşük', m: [['pasIsabet', 0.4, 1], ['calimBasarili90', 0.3, 1], ['calimOrani', 0.3, 1]], formul: 'Pas isabeti ve çalım başarısı (zayıf vekil).',
    alt: { k: 'dolayli', seviye: 'düşük', m: [['calimOrani', 0.6, 1], ['calimBasarili90', 0.4, 1]], formul: 'ALTERNATİF (pas isabeti alanı seyrek): çalım başarı oranı (en az 15 deneme; oran mevki öncülüne büzülür) ve başarılı çalım/90 (baskı altında topu taşıma/koruma becerisinin zayıf vekili); güvenilirlik düşük, 0,4 katsayıyla yaklaşır. Alan yeterince doluysa uygulanır.' } },
  longPassing: { k: 'tahmin', g: 'saha', neden: 'API pas uzunluğu vermez.' },
  throughBalls: { k: 'tahmin', g: 'saha', neden: 'API ara pasını ayırmaz (kilit pas daha geniştir).' },
  penalties: { k: 'olculen', g: 'ozel', uyg: ['D', 'M', 'F'], seviye: 'yüksek', formul: 'Penaltı dönüşümü = (gol + 0,78×6) / (atış + 6) → z = (dönüşüm − 0,78) / 0,10; en az 4 atış. Penaltı atan oyuncu bu özellikte ölçülür.' },
  corners: { k: 'tahmin', g: 'saha', neden: 'API korner verisi vermez.' },
  slidingTackle: { k: 'tahmin', g: 'saha', neden: 'API müdahale türünü ayırmaz.' },
  technique: { k: 'dolayli', g: 'saha', uyg: SAHA, seviye: 'düşük', m: [['kilitPas90', 0.3, 1], ['calimBasarili90', 0.3, 1], ['pasIsabet', 0.4, 1]], formul: 'Kilit pas, çalım ve pas isabeti (zayıf vekil).',
    altYok: 'alternatif savunulamaz: kilit pas ve başarılı çalım iki rol-bağımlı hacim sayısıdır; karışımları teknik beceriyi ölçmez' },
  balance: { k: 'tahmin', g: 'saha', neden: 'Fiziksel özellik; istatistik ölçmez.' },
  naturalFitness: { k: 'dolayli', g: 'ozel', seviye: 'düşük', formul: 'Sezon başına sakatlık kaydı sayısı (/injuries); yalnız o lig-sezonda yanıt doluysa.' },
  physicality: { k: 'dolayli', g: 'saha', uyg: SAHA, seviye: 'düşük', m: [['ikiliOrani', 0.6, 1], ['ikili90', 0.2, 1], ['faulYapilan90', 0.2, 1]], formul: 'İkili kazanma, ikili hacmi ve faul (zayıf vekil).' },
  concentration: { k: 'tahmin', g: 'saha', neden: 'Zihinsel özellik; istatistikle ölçülmez.' },
  leadership: { k: 'tahmin', g: 'saha', neden: 'Zihinsel özellik; kaptanlık sayısı kanıt değildir.' },
  flair: { k: 'dolayli', g: 'saha', uyg: SAHA, seviye: 'düşük', m: [['calimDeneme90', 0.6, 1], ['calimBasarili90', 0.4, 1]], formul: 'Çalım denemesi ve başarılı çalım/90.' },
  bravery: { k: 'dolayli', g: 'saha', uyg: SAHA, seviye: 'düşük', m: [['faulAlinan90', 0.5, 1], ['ikili90', 0.5, 1]], formul: 'Kazanılan faul ve ikili hacmi/90 (zayıf vekil).' },
  anticipation: { k: 'dolayli', g: 'saha', uyg: ['D', 'M'], seviye: 'düşük', m: [['pasArasi90', 0.7, 1], ['ikiliOrani', 0.3, 1]], formul: 'Pas arası/90 ve ikili oranı.' },
  determination: { k: 'tahmin', g: 'saha', neden: 'Zihinsel özellik; istatistikle ölçülmez.' },
  discipline: { k: 'olculen', g: 'saha', uyg: SAHA, seviye: 'orta', m: [['kart90', 0.5, -1], ['faulYapilan90', 0.5, -1]], formul: 'Kart ve yapılan faul/90 (az = yüksek disiplin; yön eksi).' },
  pressure: { k: 'tahmin', g: 'saha', neden: 'Zihinsel özellik; istatistikle ölçülmez.' },
  commandCrosses: { k: 'tahmin', g: 'kaleci', neden: 'API kaleci orta kontrolü vermez.' },
  gkPositioning: { k: 'tahmin', g: 'kaleci', neden: 'Yenilen gol takım savunmasına bağlıdır; şut sayısı verilmez.' },
  rushingOut: { k: 'tahmin', g: 'kaleci', neden: 'API kaleci çıkışı vermez.' },
  footwork: { k: 'tahmin', g: 'kaleci', neden: 'API kaleci ayak oyunu vermez.' },
  penaltySaving: { k: 'tahmin', g: 'kaleci', neden: 'Kalecinin karşılaştığı penaltı sayısı verilmez.' },
  injuryProne: { k: 'dolayli', g: 'ozel', seviye: 'düşük', formul: 'Sezon başına sakatlık kaydı: yatkınlık = 5 + 1,2 × kayıt/sezon (1–20); yalnız sakatlık yanıtı doluysa. Yüksek = kötü.' },
};
for (const k of OZELLIKLER) if (KOKEN[k].k === 'tahmin') KOKEN[k].seviye = 'yok';

/** Köken sayıları: genel ve grup bazlı (belge ve rapor bu fonksiyondan üretilir). */
export function kokenSayilari() {
  const say = (f) => OZELLIKLER.filter(f).length;
  const sinif = (k) => ({
    toplam: say((a) => KOKEN[a].k === k),
    saha: say((a) => KOKEN[a].k === k && KOKEN[a].g !== 'kaleci'),
    kaleci: say((a) => KOKEN[a].k === k && (KOKEN[a].g === 'kaleci' || (KOKEN[a].g === 'ozel' && a !== 'penalties'))),
  });
  return { olculen: sinif('olculen'), dolayli: sinif('dolayli'), tahmin: sinif('tahmin'), toplam: OZELLIKLER.length };
}

// --- istatistik yardımcıları ---

const var1 = (v) => (v !== null && v !== undefined ? 1 : 0);
const n0 = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v)) ? Number(v) : 0);

/** Alan dolu mu (sayı ya da sayısal metin)? null/undefined/boş metin "veri yok"tur, 0 DEĞİLDİR. */
export const alanVar = (v) => (typeof v === 'number' && Number.isFinite(v)) || (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v)));

/** `passes.accuracy` okuma bantları (varsayım değil, futbol sınırı): açık biçim bilgisi yoksa bir okuma ancak bu bantta makulse aday sayılır. */
export const PAS_BANT = { yuzdeAlt: 50, yuzdeAltKaleci: 30, yuzdeEski: 30, sayiAlt: 0.3, macBasiAlt: 0.45, macBasiAltKaleci: 0.25, macBasiUst: 1.02 };

/**
 * `passes.accuracy` üç biçimde gelebilir; üçü de ayrı ayrı tanınır:
 *  - `yuzde`   : yüzde (ör. 84);
 *  - `sayi`    : SEZON toplamı isabetli pas sayısı (ör. 1230 / toplam 1500);
 *  - `macBasi` : MAÇ BAŞINA ortalama isabetli pas sayısı (ör. 44; toplam 1555, 30 maç → 44×30/1555 = %84,9). Bu API'de gerçekte çok sık görülen biçim budur
 *                (gerçek örnek: toplam 1555, 30 maç, accuracy 44). Eski kod bunu "%44" okuyup pas becerisini tabana çakıyordu.
 * `mac` (oynanan maç) verilirse üçüncü okuma da denenir ve yüzde alt bandı 50'ye (kaleci 30) çıkar; verilmezse eski iki okuma (yüzde ≥ 30 / sezon sayısı) çalışır.
 * @returns {{yuzde?:number, sayi?:number, macBasi?:number}} makul okumalar (oran 0–100)
 */
export function pasOkumalari(acc, toplam, mac, kaleci = false) {
  const a = Number(acc);
  const t = Number(toplam);
  const m = Number(mac);
  const out = {};
  const yAlt = m > 0 ? (kaleci ? PAS_BANT.yuzdeAltKaleci : PAS_BANT.yuzdeAlt) : PAS_BANT.yuzdeEski;
  if (a >= yAlt && a <= 100) out.yuzde = a;
  if (a <= t && a / t >= PAS_BANT.sayiAlt) out.sayi = (a / t) * 100;
  if (m > 0) {
    const q = (a * m) / t;
    if (q >= (kaleci ? PAS_BANT.macBasiAltKaleci : PAS_BANT.macBasiAlt) && q <= PAS_BANT.macBasiUst) out.macBasi = Math.min(100, q * 100);
  }
  return out;
}

/** Bir biçimin okuması (`macBasi` için `mac = 1` ise sezon sayısıyla aynıdır). */
const okumaOf = (o, bicim) => o[bicim];

/**
 * Güvenli ayrıştırma. `bicim` biliniyorsa (veri kümesi düzeyinde saptanmış: `doluluk.mjs`) yalnız o okuma geçerlidir; satır o biçimde makul değilse
 * 'belirsiz' ('bicim-disi') olur ve KULLANILMAZ. `bicim` yoksa: tam bir okuma makulse o; ikisi de makulse, hiçbiri değilse ya da pas toplamı yoksa 'belirsiz'.
 * @returns {{tur: null|'yuzde'|'sayi'|'macBasi'|'belirsiz', oran: number|null, neden?: string}} oran: yüzde (0–100) ya da null
 */
export function pasIsabetCoz(acc, toplam, mac, bicim = null, kaleci = false) {
  if (!alanVar(acc)) return { tur: null, oran: null };
  const a = Number(acc);
  if (!(a >= 0)) return { tur: 'belirsiz', oran: null, neden: 'gecersiz-deger' };
  if (!alanVar(toplam) || !(Number(toplam) > 0)) return { tur: 'belirsiz', oran: null, neden: 'pas-toplami-yok' };
  const o = pasOkumalari(a, toplam, mac, kaleci);
  if (bicim) {
    const v = okumaOf(o, bicim);
    return v !== undefined ? { tur: bicim, oran: v } : { tur: 'belirsiz', oran: null, neden: 'bicim-disi' };
  }
  const f = Object.keys(o);
  if (f.length === 1) return { tur: f[0], oran: o[f[0]] };
  if (f.length === 0) return { tur: 'belirsiz', oran: null, neden: 'makul-aralik-disi' };
  return { tur: 'belirsiz', oran: null, neden: f.length === 2 && o.yuzde !== undefined && o.sayi !== undefined ? 'yuzde-mi-sayi-mi-ayirt-edilemedi' : 'bicim-ayirt-edilemedi' };
}

/** Çözümleme için kısa imza (ör. 'macBasi', 'sayi+yuzde'); makul okuma yoksa 'yok'. Veri kümesi düzeyinde biçim saptamada kullanılır (`doluluk.mjs`). */
export function pasImza(acc, toplam, mac, kaleci = false) {
  if (!alanVar(acc) || !alanVar(toplam) || !(Number(toplam) > 0) || !(Number(acc) >= 0)) return null;
  const f = Object.keys(pasOkumalari(acc, toplam, mac, kaleci)).sort();
  return f.length ? f.join('+') : 'yok';
}

/**
 * Hücre (lig × sezon) bazında saptanmış biçim haritası; `dolulukAyarla` ölçümle birlikte yükler (`pasIsabetBicimi.karar`: { 'ligId|sezon': 'yuzde'|'sayi'|'macBasi' }).
 * Bilinmiyorsa null: satır kendi başına çözülür.
 */
export const pasBicimiOf = (ligId, sezon, olcum = OLCUM) => olcum?.pasIsabetBicimi?.karar?.[`${ligId}|${sezon}`] ?? null;

const BICIM_ONEK = { yuzde: 'y', macBasi: 'm', sayi: 's' };

/**
 * Bir sezon kaydındaki pas isabeti alanlarını veri kümesi düzeyindeki biçime göre yeniden seçer. `hamSayilar` üç okumayı da ayrı ayrı tutar
 * (`pa_y_*`, `pa_m_*`, `pa_s_*`); hücrenin biçimi bilindiyse yalnız o okuma `pa_isabetli/pa_pas` olur (satır o biçimde makul değilse 0: kullanılmaz).
 */
export function pasBicimiUygula(k, olcum = OLCUM) {
  const h = k?.ham;
  if (!h || !(h.pa_y_pas > 0 || h.pa_m_pas > 0 || h.pa_s_pas > 0)) return k;
  const f = pasBicimiOf(k.ligId, k.sezon, olcum);
  if (!f) return k;
  const c = BICIM_ONEK[f];
  const isab = h[`pa_${c}_isab`] ?? 0;
  const pas = h[`pa_${c}_pas`] ?? 0;
  return { ...k, ham: { ...h, pa_isabetli: isab, pa_pas: pas, dk_pasAcc: pas > 0 ? h.min : 0, pa_yuzde: f === 'yuzde' && pas > 0 ? 1 : 0, pa_sayi: f === 'sayi' && pas > 0 ? 1 : 0, pa_macBasi: f === 'macBasi' && pas > 0 ? 1 : 0, pa_belirsiz: pas > 0 ? 0 : 1 } };
}

/**
 * API oyuncu istatistiği (statistics[] öğesi) → ham sayılar.
 * Eksik (null) alan sıfır SAYILMAZ: her kaynak alan için `dk_*` o alanın dolu olduğu dakikayı, `p_*` birlikte gereken alan çiftlerinin
 * (ör. çalım denemesi + başarılı çalım) yalnız ikisi de dolu satırlardaki toplamını tutar; 90 dakika oranları kendi alanının dakikasına bölünür.
 */
export function hamSayilar(s) {
  const pasToplam = n0(s.passes?.total);
  const macSayisi = n0(s.games?.appearences ?? s.games?.appearances);
  const gkSatir = s.games?.position === 'Goalkeeper';
  const pasIsabet = pasIsabetCoz(s.passes?.accuracy, s.passes?.total, macSayisi > 0 ? macSayisi : undefined, null, gkSatir);
  const pasIsabetKullan = pasIsabet.oran !== null && pasToplam > 0;
  // Üç okuma ayrı tutulur: hücre (lig × sezon) biçimi sonradan bilinirse `pasBicimiUygula` doğru okumayı seçer (tek satır ayırt edemese de veri kümesi ayırt eder).
  const okumalar = alanVar(s.passes?.accuracy) && pasToplam > 0 && Number(s.passes.accuracy) >= 0 ? pasOkumalari(s.passes.accuracy, pasToplam, macSayisi > 0 ? macSayisi : undefined, gkSatir) : {};
  const okuma = (b) => (okumalar[b] !== undefined ? { isab: (okumalar[b] / 100) * pasToplam, pas: pasToplam } : { isab: 0, pas: 0 });
  const min = n0(s.games?.minutes);
  const dk = (v) => (alanVar(v) ? min : 0);
  const cift = (a, b) => alanVar(a) && alanVar(b);
  const penGol = n0(s.penalty?.scored);
  return {
    min, mac: n0(s.games?.appearences ?? s.games?.appearances), ilk11: n0(s.games?.lineups),
    gol: n0(s.goals?.total), penGol, penKacan: n0(s.penalty?.missed), penKurtaran: n0(s.penalty?.saved),
    asist: n0(s.goals?.assists), kurtaris: n0(s.goals?.saves), yenilen: n0(s.goals?.conceded),
    sut: n0(s.shots?.total), isabetliSut: n0(s.shots?.on),
    pas: pasToplam, kilitPas: n0(s.passes?.key),
    // Pas isabeti: yalnız biçimi ayırt edilebilen satırlar (yüzde ya da sayı) isabetli-pas eşdeğerine çevrilir; belirsiz satır paydaya da girmez.
    pa_isabetli: pasIsabetKullan ? (pasIsabet.oran / 100) * pasToplam : 0, pa_pas: pasIsabetKullan ? pasToplam : 0, pa_yuzde: pasIsabet.tur === 'yuzde' ? 1 : 0, pa_sayi: pasIsabet.tur === 'sayi' ? 1 : 0, pa_macBasi: pasIsabet.tur === 'macBasi' ? 1 : 0, pa_belirsiz: pasIsabet.tur === 'belirsiz' ? 1 : 0,
    pa_y_isab: okuma('yuzde').isab, pa_y_pas: okuma('yuzde').pas, pa_m_isab: okuma('macBasi').isab, pa_m_pas: okuma('macBasi').pas, pa_s_isab: okuma('sayi').isab, pa_s_pas: okuma('sayi').pas,
    mudahale: n0(s.tackles?.total), blok: n0(s.tackles?.blocks), pasArasi: n0(s.tackles?.interceptions),
    ikili: n0(s.duels?.total), ikiliKazanilan: n0(s.duels?.won),
    calimDeneme: n0(s.dribbles?.attempts), calimBasarili: n0(s.dribbles?.success),
    faulAlinan: n0(s.fouls?.drawn), faulYapilan: n0(s.fouls?.committed),
    sari: n0(s.cards?.yellow), sariKirmizi: n0(s.cards?.yellowred), kirmizi: n0(s.cards?.red),
    // Alan bazında dolu dakika (paydalar): dolu değilse 0 → ilgili 90 dakika oranı hesaplanmaz.
    dk_gol: dk(s.goals?.total), dk_asist: dk(s.goals?.assists), dk_sut: dk(s.shots?.total), dk_sutOn: dk(s.shots?.on),
    dk_pas: dk(s.passes?.total), dk_pasAcc: pasIsabetKullan ? min : 0, dk_kilit: dk(s.passes?.key), dk_calimD: dk(s.dribbles?.attempts), dk_calimB: dk(s.dribbles?.success),
    dk_mud: dk(s.tackles?.total), dk_int: dk(s.tackles?.interceptions), dk_blok: dk(s.tackles?.blocks), dk_ikili: dk(s.duels?.total),
    dk_faulY: dk(s.fouls?.committed), dk_faulA: dk(s.fouls?.drawn), dk_kart: cift(s.cards?.yellow, s.cards?.red) ? min : 0,
    dk_conc: dk(s.goals?.conceded), dk_save: dk(s.goals?.saves),
    // Oran metrikleri için çift alanlı toplamlar (ikisi de dolu satırlar).
    p_donGol: cift(s.goals?.total, s.shots?.total) ? Math.max(0, n0(s.goals?.total) - penGol) : 0, p_donSut: cift(s.goals?.total, s.shots?.total) ? n0(s.shots?.total) : 0,
    p_calD: cift(s.dribbles?.attempts, s.dribbles?.success) ? n0(s.dribbles?.attempts) : 0, p_calB: cift(s.dribbles?.attempts, s.dribbles?.success) ? n0(s.dribbles?.success) : 0,
    p_ikT: cift(s.duels?.total, s.duels?.won) ? n0(s.duels?.total) : 0, p_ikW: cift(s.duels?.total, s.duels?.won) ? n0(s.duels?.won) : 0,
    p_kurt: cift(s.goals?.saves, s.goals?.conceded) ? n0(s.goals?.saves) : 0, p_alinan: cift(s.goals?.saves, s.goals?.conceded) ? n0(s.goals?.saves) + n0(s.goals?.conceded) : 0,
    // Eski (uyumluluk) bayrakları: kaynak alan dolu satır sayısı.
    vGol: var1(s.goals?.total), vAsist: var1(s.goals?.assists), vSut: var1(s.shots?.total), vPas: var1(s.passes?.total), vCalim: var1(s.dribbles?.attempts),
    vMud: var1(s.tackles?.total), vIkili: var1(s.duels?.total), vFaul: var1(s.fouls?.committed), vKart: var1(s.cards?.yellow),
    vKal: var1(s.goals?.saves) || var1(s.goals?.conceded),
    puanToplam: Number.isFinite(Number(s.games?.rating)) && Number(s.games?.rating) > 0 ? Number(s.games.rating) * n0(s.games?.minutes) : 0,
    puanDakika: Number.isFinite(Number(s.games?.rating)) && Number(s.games?.rating) > 0 ? n0(s.games?.minutes) : 0,
    kaptan: s.games?.captain === true ? n0(s.games?.appearences) : 0,
  };
}

/** Birden çok kaydı toplar (aynı sezon). */
export function topla(listesi) {
  const t = {};
  for (const h of listesi) for (const [k, v] of Object.entries(h)) t[k] = (t[k] ?? 0) + (typeof v === 'number' ? v : 0);
  return t;
}

/**
 * Toplamlardan 90 dakika oranları ve yüzdeler. Dakika yoksa null. Her metrik KENDİ alanının dolu olduğu dakikaya bölünür
 * (`dk_*`); alan hiç dolu değilse ya da dolu dakika `AYAR.metrikMin` altındaysa metrik null'dır (sıfır değildir).
 */
export function oranlar(t) {
  if (!t || t.min <= 0) return null;
  const p90 = (x, dkAd) => (t[dkAd] >= AYAR.metrikMin ? (x / t[dkAd]) * 90 : null);
  const pasIsabet = t.pa_pas > 0 ? (t.pa_isabetli / t.pa_pas) * 100 : null;
  const kart = t.sari + t.sariKirmizi + 2 * t.kirmizi;
  return {
    min: t.min,
    npGol90: p90(Math.max(0, t.gol - t.penGol), 'dk_gol'), sut90: p90(t.sut, 'dk_sut'), isabetliSut90: p90(t.isabetliSut, 'dk_sutOn'),
    donusum: t.p_donSut >= 15 ? t.p_donGol / t.p_donSut : null, donGol: t.p_donGol, donSut: t.p_donSut,
    asist90: p90(t.asist, 'dk_asist'), kilitPas90: p90(t.kilitPas, 'dk_kilit'), pas90: p90(t.pas, 'dk_pas'), pasIsabet: t.dk_pasAcc > 0 && pasIsabet !== null && pasIsabet >= 30 && pasIsabet <= 99 ? pasIsabet : null,
    calimDeneme90: p90(t.calimDeneme, 'dk_calimD'), calimBasarili90: p90(t.calimBasarili, 'dk_calimB'), calimOrani: t.p_calD >= CALIM_EN_AZ ? t.p_calB / t.p_calD : null, calD: t.p_calD, calB: t.p_calB,
    mudahale90: p90(t.mudahale, 'dk_mud'), pasArasi90: p90(t.pasArasi, 'dk_int'), blok90: p90(t.blok, 'dk_blok'),
    ikili90: p90(t.ikili, 'dk_ikili'), ikiliOrani: t.p_ikT >= 20 ? t.p_ikW / t.p_ikT : null,
    faulYapilan90: p90(t.faulYapilan, 'dk_faulY'), faulAlinan90: p90(t.faulAlinan, 'dk_faulA'), kart90: p90(kart, 'dk_kart'),
    macBasiDakika: t.mac > 0 ? t.min / t.mac : null, ilk11Orani: t.mac > 0 && t.ilk11 > 0 ? t.ilk11 / t.mac : null,
    kurtarisOrani: t.p_alinan >= 10 ? t.p_kurt / t.p_alinan : null, yenilenGol90: p90(t.yenilen, 'dk_conc'), kurtaris90: p90(t.kurtaris, 'dk_save'),
    puan: t.puanDakika > 0 ? t.puanToplam / t.puanDakika : null,
    penAtilan: t.penGol + t.penKacan, penGol: t.penGol,
    dk: { npGol90: t.dk_gol, sut90: t.dk_sut, isabetliSut90: t.dk_sutOn, donusum: t.dk_sut, asist90: t.dk_asist, kilitPas90: t.dk_kilit, pas90: t.dk_pas, pasIsabet: t.dk_pasAcc, calimDeneme90: t.dk_calimD, calimBasarili90: t.dk_calimB, calimOrani: t.dk_calimD, mudahale90: t.dk_mud, pasArasi90: t.dk_int, blok90: t.dk_blok, ikili90: t.dk_ikili, ikiliOrani: t.dk_ikili, faulYapilan90: t.dk_faulY, faulAlinan90: t.dk_faulA, kart90: t.dk_kart, kurtarisOrani: t.dk_save, yenilenGol90: t.dk_conc, puan: t.puanDakika },
  };
}

// --- sezon seçimi ---

/** Bir sezon kariyer başlangıcından önce bitti mi? `bitis` (YYYY-AA-GG) bilinmiyorsa sezon yılı kuralı: yıl < başlangıç yılı. */
export function sezonKullanilabilir(yil, bitis, baslangic) {
  const bas = baslangic.toISOString ? baslangic.toISOString().slice(0, 10) : String(baslangic);
  if (bitis) return String(bitis).slice(0, 10) <= bas;
  return yil < Number(bas.slice(0, 4));
}

export function sezonAgirliklari(yas, n) {
  const t = yas <= 22 ? AYAR.sezonAgirlik.genc : yas >= 31 ? AYAR.sezonAgirlik.yasli : AYAR.sezonAgirlik.orta;
  const w = t.slice(0, n);
  const top = w.reduce((s, x) => s + x, 0);
  return w.map((x) => x / top);
}

// --- dağılım yardımcıları ---

const erf = (x) => {
  const s = x < 0 ? -1 : 1;
  const a = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * a);
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-a * a);
  return s * y;
};
export const normalCdf = (z) => 0.5 * (1 + erf(z / Math.SQRT2));
/** Ters normal dağılım (Acklam yaklaşımı, göreli hata < 1,2e-9). p ∈ (0,1). */
export function normalTers(p) {
  const q = sinirla(p, 1e-9, 1 - 1e-9);
  const a = [-3.969683028665376e1, 2.209460984245205e2, -2.759285104469687e2, 1.38357751867269e2, -3.066479806614716e1, 2.506628277459239];
  const b = [-5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2, 6.680131188771972e1, -1.328068155288572e1];
  const c = [-7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [7.784695709041462e-3, 3.224671290700398e-1, 2.445134137142996, 3.754408661907416];
  const lo = 0.02425;
  if (q < lo) { const r = Math.sqrt(-2 * Math.log(q)); return (((((c[0] * r + c[1]) * r + c[2]) * r + c[3]) * r + c[4]) * r + c[5]) / ((((d[0] * r + d[1]) * r + d[2]) * r + d[3]) * r + 1); }
  if (q > 1 - lo) { const r = Math.sqrt(-2 * Math.log(1 - q)); return -(((((c[0] * r + c[1]) * r + c[2]) * r + c[3]) * r + c[4]) * r + c[5]) / ((((d[0] * r + d[1]) * r + d[2]) * r + d[3]) * r + 1); }
  const r = q - 0.5; const t = r * r;
  return ((((((a[0] * t + a[1]) * t + a[2]) * t + a[3]) * t + a[4]) * t + a[5]) * r) / (((((b[0] * t + b[1]) * t + b[2]) * t + b[3]) * t + b[4]) * t + 1);
}

/** Sıralı diziden yüzdelik (0..1) karşılığı (doğrusal aradeğerleme). */
export function nicelik(sirali, p) {
  if (sirali.length === 0) return null;
  const x = sinirla(p, 0, 1) * (sirali.length - 1);
  const i = Math.floor(x);
  const f = x - i;
  return sirali[i] + (i + 1 < sirali.length ? (sirali[i + 1] - sirali[i]) * f : 0);
}

export function ortSd(liste) {
  const n = liste.length;
  if (n === 0) return { n: 0, ort: 0, sd: 0 };
  const ort = liste.reduce((s, x) => s + x, 0) / n;
  const sd = Math.sqrt(liste.reduce((s, x) => s + (x - ort) ** 2, 0) / n);
  return { n, ort, sd };
}

export function grupOf(apiPozisyon, oyunHatti) {
  const m = { Goalkeeper: 'G', Defender: 'D', Midfielder: 'M', Attacker: 'F', Forward: 'F' };
  return m[apiPozisyon] ?? oyunHatti ?? null;
}


// --- referans (örnek ölçeği) ve oyun eğrileri ---

/**
 * Referans = örnek ölçeği (`taban.mjs olcekKur`): sabit öncüllerin indirilen satırlarla düzeltilmesi. Örnek küçükse (pilot: dört kulüp) öncül aynen kalır.
 * `kayitlar`: [{ grup: 'G'|'D'|'M'|'F', oranlar, takimId }].
 */
export function referansKur(kayitlar) {
  return olcekKur(kayitlar, AYAR.refMin);
}

/**
 * Oyun özellik eğrileri: mevki grubu × lig sınıfı çekirdek kadrosu (bkz. `taban.mjs egriKur`). `oyuncular`: [{ line, bestPos, sinif, kulupKey, game: { attrs, ca } }].
 */
export function dagilimKur(oyuncular) {
  return egriKur(oyuncular, ATTR_KEYS.length);
}

/** Yüzdelik p'nin eğri değeri (null: eğri yok). */
const egriDeger = (dag, konum, indeks, p) => (dag instanceof Map ? egridenDeger(dag, konum, indeks, p) : null);

function ziyaret(parts, f) { for (const x of parts) f(x); }

/** Bir metrik için parça z'leri. Dönüş: { z (sınıf → {top, w}), N, parcalar[] } */
function metrikToplama(metrik, parts, baz, carpanOf, rf) {
  const tb = tabanDeger(baz, metrik, 1);
  if (!tb) return null;
  const carpan = tb.ratio ? 1 : carpanOf(metrik);
  const sinifToplam = {};
  const ayrinti = [];
  let N = 0;
  for (const x of parts) {
    const o = x.o;
    if (!o) continue;
    let deger = o[metrik];
    let maruz = (o.dk?.[metrik] ?? 0) * x.agr;
    let mu = tb.m * carpan;
    let sd = tb.sd * carpan;
    if (metrik === 'donusum') {
      if (!(o.donSut >= 15)) continue; // az şutta dönüşüm anlamsız (gürültü); eski eşik 5 şuttu
      deger = (o.donGol + DONUSUM_K * tb.m) / (o.donSut + DONUSUM_K); // öncüle büzülmüş
      maruz = o.donSut * x.agr;
    }
    if (metrik === 'calimOrani') {
      if (!(o.calD >= CALIM_EN_AZ)) continue; // az denemede oran gürültüdür
      deger = (o.calB + CALIM_K * tb.m) / (o.calD + CALIM_K); // öncüle büzülmüş
    }
    if (typeof deger !== 'number' || !Number.isFinite(deger) || maruz <= 0) continue;
    let takimCarpan = 1;
    let rakipCarpan = 1;
    if (!tb.ratio) {
      takimCarpan = HUCUM_METRIKLERI.has(metrik) ? x.tf.hucum : SAVUNMA_METRIKLERI.has(metrik) ? x.tf.savunma : 1;
      // Savunma sayıları rakibin topa sahipliğiyle orantılıdır (topa sahip takımın ön libero'su az müdahale eder: bu beceri eksikliği değil rol ve oyun biçimidir).
      if (SAVUNMA_METRIKLERI.has(metrik) && x.tempo) rakipCarpan = x.tempo.rakipFaktor;
      mu *= takimCarpan * rakipCarpan; sd *= takimCarpan * rakipCarpan;
    }
    if (!(sd > 0)) continue;
    const z = (deger - mu) / sd;
    const w = maruz * rf[x.si];
    const s = (sinifToplam[x.egriSinif] ??= { top: 0, w: 0 });
    s.top += w * z; s.w += w;
    N += w;
    ayrinti.push({ sezon: x.yil, sinif: x.sinif, tur: x.tur, dakika: Math.round(x.min), deger90: Number(deger.toFixed(3)), z: Number(z.toFixed(3)), beklenen: Number(mu.toFixed(3)), sapma: Number(sd.toFixed(3)), takimCarpani: Number(takimCarpan.toFixed(3)), rakipTopCarpani: Number(rakipCarpan.toFixed(3)), agirlik: Number(w.toFixed(1)) });
  }
  if (N <= 0) return null;
  const zGenel = Object.values(sinifToplam).reduce((a, s) => a + s.top, 0) / N;
  return { sinifToplam, N, zGenel, ayrinti };
}
const DONUSUM_K = 40;
/** Çalım başarı oranı: en az deneme eşiği; oran, mevki öncülüne büzülür (dönüşüm oranındaki gibi). */
const CALIM_EN_AZ = 15;
const CALIM_K = 40;

/** Eğri sınıfı: ulusal sınıf aynen, kıta kupası sınıfı `KITA_EGRI` ile. */
const egriSinifi = (sinif) => KITA_EGRI[sinif] ?? sinif ?? 'E';

/**
 * Bir oyuncu için aday özellikler. Eksik (null) istatistik sıfır sayılmaz: "veri yok" olur, özelliği etkilemez.
 * girdi: { kayitlar: [{sezon, ligId, sinif, tur: 'lig'|'kupa'|'kita'|'hazirlik', grupApi, ham, takimF?}], yas,
 *          oyun: {line, bestPos?, attrs?, ca?, pa?, profBasis, givenAttrs[], imported[], olculenPaket?[], injuryProne?}, baslangic: Date, sezonBitis,
 *          sakatlik: {sezonlar: {yil: sayi|null}}, suren?: {sezon, enAz}, denetim? }
 * `baslangic` kipi belirler: `temmuz-2026` için 1 Temmuz 2026 (2026/27 ve sonrası HİÇ kullanılmaz); `guncel-2026-27` için 1 Temmuz 2027
 * (2026/27 `suren` kuralıyla, en az `AYAR.guncelMin` dakikayla kullanılır). PA hiçbir yerde okunmaz ya da yazılmaz.
 * Çıktı: adaylar (değişen), degismeyen (her özellik için değişmeme nedeni), ca (bilgi amaçlı bileşik), zler, yetersizNeden.
 */
export function oyuncuReyting(girdi, ref, dag) {
  const { yas, oyun, baslangic } = girdi;
  // Ağırlığı 0 olan yarışma türleri (varsayılan: hazırlık maçı) dakikaya, güvene ve sezon seçimine HİÇ girmez.
  const turAgr = { ...TUR_AGIRLIK, hazirlik: girdi.hazirlikAgirlik ?? TUR_AGIRLIK.hazirlik }; // hazırlık: açık bayrakla (`hazirlikAgirlik`) 0'dan büyük olabilir
  const kayitlar = girdi.kayitlar.filter((k) => (turAgr[k.tur ?? 'lig'] ?? 1) > 0).map((k) => pasBicimiUygula(k)); // pas isabeti biçimi veri kümesi düzeyinde saptanmışsa satıra uygulanır
  const sec = sezonlariSec({ kayitlar, baslangic, sezonBitis: girdi.sezonBitis ?? {}, suren: girdi.suren ?? null });
  const ham = sec.secilen.reduce((s, x) => s + x.kayitlar.reduce((a, k) => a + k.ham.min, 0), 0);
  const dg = dakikaGuveniHesapla(kayitlar, Number(String(baslangic.toISOString ? baslangic.toISOString() : baslangic).slice(0, 4)));
  const cikti = { durum: 'tamam', dakika: ham, sezonlar: sec.secilen.map((x) => x.yil), dislananSezonlar: sec.dislanan, eskiVeri: sec.eskiVeri, dakikaGuveni: dg.deger, eksikSezonlar: dg.eksik, adaylar: {}, degismeyen: {}, ca: null, ...(girdi.denetim ? { denetim: girdi.denetim } : {}) };
  if (sec.secilen.length === 0 || ham < AYAR.minVeri) {
    cikti.durum = 'yetersiz-veri';
    const kisitDk = (girdi.denetim?.hazirlikDk ?? 0) + (girdi.denetim?.disiDk ?? 0);
    cikti.yetersizNeden = kayitlar.length === 0 ? (kisitDk > 0 ? 'yalniz-hazirlik-ya-da-milli-takim' : 'api-satiri-yok')
      : sec.secilen.length === 0 ? (sec.dislanan.some((d) => d.neden === 'suren-sezon-az-dakika') ? 'suren-sezon-az-dakika' : 'yalniz-kariyer-sonrasi-sezon')
        : 'dakika-az';
    return cikti;
  }

  const baslangicYili = Number(String(baslangic.toISOString ? baslangic.toISOString() : baslangic).slice(0, 4));
  const veriYasi = Math.max(1, baslangicYili - sec.secilen[0].yil); // en yeni sezonun kariyer başlangıcına göre yaşı (2024 verisi, 2026 başlangıcı → 2)
  const bayat = AYAR.bayatlik[Math.min(veriYasi, 4)];
  cikti.veriYasi = veriYasi;
  cikti.bayatlikCarpani = bayat;

  // --- mevki: API grubu (dakikaya göre) ve oyun paketi (çizgi + en iyi mevki) ---
  const konum = {};
  for (const x of sec.secilen) for (const k of x.kayitlar) if (k.grupApi) konum[k.grupApi] = (konum[k.grupApi] ?? 0) + k.ham.min;
  const enCok = Object.entries(konum).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  const apiKaba = grupOf(enCok, null);
  const paketKaba = oyun?.line ?? null;
  const inceP = inceOf(oyun?.bestPos);
  const gkUyumsuz = apiKaba !== null && paketKaba !== null && (apiKaba === 'G') !== (paketKaba === 'G');
  const kaba = paketKaba ?? apiKaba ?? 'M';
  const baz = inceP && !gkUyumsuz ? inceP : (gkUyumsuz ? apiKaba : kaba);
  const kaleci = kaba === 'G';
  cikti.grup = kaba;
  cikti.bazGrup = baz;
  cikti.mevkiUyumsuz = gkUyumsuz;
  const agirlik = sezonAgirliklari(yas ?? 26, sec.secilen.length);
  const rf = agirlik.map((w) => w / agirlik[0]);

  // --- parçalar: (sezon, sınıf, tür) ---
  const parts = [];
  sec.secilen.forEach((x, si) => {
    const gruplar = new Map();
    for (const k of x.kayitlar) {
      const tur = k.tur === 'kita' ? 'kita' : k.tur === 'hazirlik' ? 'hazirlik' : k.tur === 'kupa' || k.tur === 'diger' ? 'kupa' : 'lig';
      const a = `${k.sinif ?? 'E'}|${tur}`;
      if (!gruplar.has(a)) gruplar.set(a, []);
      gruplar.get(a).push(k);
    }
    for (const [a, liste] of gruplar) {
      const [sinif, tur] = a.split('|');
      const agr = turAgr[tur] ?? 1;
      if (!(agr > 0)) continue;
      const t = topla(liste.map((k) => k.ham));
      const dk = liste.reduce((s, k) => s + k.ham.min, 0);
      const tf = { hucum: 1, savunma: 1 };
      if (dk > 0) for (const y of ['hucum', 'savunma']) tf[y] = liste.reduce((s, k) => s + (k.takimF?.[y] ?? 1) * k.ham.min, 0) / dk;
      // Rakibin topa sahipliği (takım pas hacminden vekil): savunma sayıları (müdahale, pas arası, blok, ikili) bununla orantılı beklenir. Vekil yoksa 1.
      const tempoOf = (k) => ref?.tempo?.get?.(`${k.takimId}|${k.sezon}`) ?? ref?.tempo?.get?.(`${k.takimId}`) ?? null;
      const tempoSatir = liste.map((k) => ({ t: tempoOf(k), dk: k.ham.min }));
      const tempoDk = tempoSatir.filter((q) => q.t).reduce((s, q) => s + q.dk, 0);
      const tempo = tempoDk > 0 ? { rakipFaktor: tempoSatir.filter((q) => q.t).reduce((s, q) => s + q.t.rakipFaktor * q.dk, 0) / tempoDk, sahiplik: tempoSatir.filter((q) => q.t).reduce((s, q) => s + q.t.sahiplik * q.dk, 0) / tempoDk, kapsam: tempoDk / Math.max(1, dk) } : null;
      parts.push({ yil: x.yil, si, sinif, egriSinif: egriSinifi(sinif), tur, agr, t, o: oranlar(t), min: t.min, tf, tempo });
    }
  });
  const toplamMaruz = parts.reduce((s, x) => s + x.min * x.agr * rf[x.si], 0);
  const anaSinif = (() => {
    const yeni = parts.filter((x) => x.si === 0);
    const ulusal = yeni.filter((x) => x.tur !== 'kita');
    return [...(ulusal.length > 0 ? ulusal : yeni.length > 0 ? yeni : parts)].sort((a, b) => b.min - a.min)[0]?.sinif ?? 'E';
  })();
  cikti.sinif = anaSinif;
  cikti.kitaDakika = parts.filter((x) => x.tur === 'kita').reduce((a, x) => a + x.min, 0);
  cikti.kupaDakika = parts.filter((x) => x.tur === 'kupa').reduce((a, x) => a + x.min, 0);
  cikti.takimGucu = parts.some((x) => x.tf.hucum !== 1 || x.tf.savunma !== 1) ? { hucum: Number((parts.reduce((s, x) => s + x.tf.hucum * x.min, 0) / Math.max(1, parts.reduce((s, x) => s + x.min, 0))).toFixed(3)), savunma: Number((parts.reduce((s, x) => s + x.tf.savunma * x.min, 0) / Math.max(1, parts.reduce((s, x) => s + x.min, 0))).toFixed(3)) } : 'veri-yok';
  // Bağlam (ad içermez; sapma tablosu ve dökümü besler): dakika ağırlıklı topa sahiplik vekili, baskın eğri sınıfı, istatistiğin geldiği sınıflar.
  {
    const tp = parts.filter((x) => x.tempo);
    const tdk = tp.reduce((a, x) => a + x.min, 0);
    const sinifDk = {};
    for (const x of parts) sinifDk[x.egriSinif] = (sinifDk[x.egriSinif] ?? 0) + x.min;
    cikti.baglam = {
      sahiplik: tdk > 0 ? Number((tp.reduce((a, x) => a + x.tempo.sahiplik * x.min, 0) / tdk).toFixed(3)) : null,
      rakipTopFaktoru: tdk > 0 ? Number((tp.reduce((a, x) => a + x.tempo.rakipFaktor * x.min, 0) / tdk).toFixed(3)) : null,
      sinifDakika: sinifDk,
      baskinSinif: Object.entries(sinifDk).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null,
    };
  }
  const effMin = sec.secilen.reduce((s2, x, si) => s2 + x.kayitlar.reduce((a, k) => a + k.ham.min, 0) * agirlik[si], 0);
  cikti.etkinDakika = Math.round(effMin);
  const guvenKat = Number(((effMin / (effMin + 900)) * bayat).toFixed(2));
  cikti.guven = guvenKat;
  cikti.zStandartHata = Number((1 / Math.sqrt(1 + effMin / 900)).toFixed(3));
  cikti.referansKaynagi = ref?.durum ?? 'onsel';
  const carpanOf = (m) => ref?.gruplar?.[kabaOfInce(baz) ?? baz]?.carpan?.[m] ?? 1;

  const mevcut = (ad) => {
    const v = oyun?.attrs?.[ATTR_KEYS.indexOf(ad)];
    return typeof v === 'number' ? v : null;
  };
  const verilen = new Set([...(oyun?.givenAttrs ?? []), ...(oyun?.imported ?? []).filter((p) => p.startsWith('attrs.')).map((p) => p.slice(6))]);
  const olculenIdx = new Set(oyun?.olculenPaket ?? []);
  const profil = oyun?.profBasis === 'editor' || oyun?.profBasis === 'cited' ? oyun.profBasis : null;
  const kaynakOf = (ad) => (verilen.has(ad) || olculenIdx.has(ATTR_KEYS.indexOf(ad)) ? 'kaynakli-olcum' : 'uretilmis');

  // --- yardımcılar ---
  const konumEgri = (sinif) => ({ ince: inceP && !gkUyumsuz ? inceP : null, kaba, sinif });
  const egriMap = (indeks, sinifZ, aciklama = {}) => {
    // sınıf başına yüzdelik → eğri değeri; sınıflar maruz kalma paylarıyla birleşir. Eğri yoksa null.
    let top = 0; let wt = 0; const duzey = {};
    for (const [sn, { z, pay }] of Object.entries(sinifZ)) {
      const e = egriDeger(dag, konumEgri(sn), indeks, normalCdf(z));
      if (!e) return null;
      top += pay * e.deger; wt += pay; duzey[sn] = e.duzey;
    }
    return wt > 0 ? { deger: top / wt, duzey, ...aciklama } : null;
  };

  /** Eski tarz harmanlama (yalnız bilgi amaçlı CA bileşiği için): onceki + R × (hedef − onceki). */
  const harmanla = (onceki, hedef, R, sinirMax) => {
    const kisitlar = [];
    let deger = onceki + R * (hedef - onceki);
    deger = sinirla(deger, onceki - sinirMax, onceki + sinirMax);
    if (deger < onceki && effMin < AYAR.dusurmeMin) { deger = onceki; kisitlar.push('az-dakika-dusurme-yok'); }
    if (deger < onceki && yas <= AYAR.yasGenc && veriYasi >= 2) { deger = onceki; kisitlar.push('genc-oyuncu-eski-veriyle-asagi-cekilmez'); }
    if (deger > onceki && yas >= AYAR.yasYasli && veriYasi >= 2) { deger = onceki; kisitlar.push('yasli-oyuncu-eski-veriyle-yukari-cekilmez'); }
    return { deger, kisitlar };
  };

  /** Yeni değerin kısıtları: adım sınırı, az dakikada düşürmeme, yaş/bayatlık kuralları. */
  const kisitla = (onceki, yeni, sinirMax) => {
    const kisitlar = [];
    let deger = sinirla(yeni, onceki - sinirMax, onceki + sinirMax);
    if (deger !== yeni) kisitlar.push('adim-siniri');
    if (deger < onceki && effMin < AYAR.dusurmeMin) { deger = onceki; kisitlar.push('az-dakika-dusurme-yok'); }
    if (deger < onceki && yas <= AYAR.yasGenc && veriYasi >= 2) { deger = onceki; kisitlar.push('genc-oyuncu-eski-veriyle-asagi-cekilmez'); }
    if (deger > onceki && yas >= AYAR.yasYasli && veriYasi >= 2) { deger = onceki; kisitlar.push('yasli-oyuncu-eski-veriyle-yukari-cekilmez'); }
    return { deger, kisitlar };
  };

  const degismedi = (ad, neden, ek = {}) => { cikti.degismeyen[ad] = { neden, onceki: mevcut(ad), ...ek }; };

  const toplamlar = {}; // metrik → toplama (önbellek)
  const topla2 = (m) => (m in toplamlar ? toplamlar[m] : (toplamlar[m] = metrikToplama(m, parts, baz, carpanOf, rf)));

  // --- KALİBRASYON ÇEKİRDEĞİ (V4.2): YENİLİK (innovation) TABANLI GÜNCELLEME ---
  // Model (z uzayı): istatistik z_M = ρ·z_T + gürültü; paket değeri z_A, gerçek düzeyin τ belirsizlikli önselidir. Güncelleme yalnız İSTATİSTİĞİN BEKLENENDEN SAPMASINA
  // dayanır: z_yeni = z_A + K·(z_M − ρ·z_A), K = τ²ρ / (ρ²τ² + (1−ρ²) + s²), s² = ölçüm gürültüsü (az dakika → büyük). Eski formül (onceki + R·(Q(Φ(z_M)) − onceki))
  // istatistiği 1:1 geçerli sayıp nüfus ortalamasına çekiyordu: gerçek düzeyi yüksek bir oyuncunun istatistiği ρ<1 olduğundan "ortalamaya yakın" görünür ve
  // elit oyuncu SİSTEMATİK aşağı çekilirdi (ortalamaya regresyon hatası). Burada beklenen z (ρ·z_A) düşülür; elit oyuncu beklenen elit istatistik üretirse değişmez.
  // Her aday için tek nesne: gerekçe ve ayrıştırma (`ca-dokum`) buradan beslenir.
  const girisler = [];
  const girisEkle = (g) => girisler.push(g);

  for (const ad of ATTR_KEYS) {
    const t = KOKEN[ad];
    if (t.k === 'tahmin') { degismedi(ad, 'olculemez'); continue; }
    if (t.g === 'ozel') continue; // aşağıda
    if (!t.uyg.includes(kaba)) { degismedi(ad, 'mevkiye-uygun-degil'); continue; }
    const etk = etkinTanim(ad); // ölçülen doluluğa göre: seyrekse alternatif tanım (varsa) ya da kapalı
    if (etk.koken === 'seyrek') { degismedi(ad, 'veri-seyrek'); continue; }
    const bilesenler = etk.m ?? t.m;
    const anaMetrik = [...bilesenler].sort((x, y) => y[1] - x[1])[0][0];
    if (!topla2(anaMetrik)) { degismedi(ad, 'ana-metrik-verisi-yok'); continue; }
    const parcalar = [];
    let wTum = 0;
    for (const [metrik, w, isaret] of bilesenler) {
      wTum += w;
      const d = topla2(metrik);
      if (!d) continue;
      parcalar.push({ metrik, w, isaret, d, r: d.N / (d.N + METRIK[metrik].k) });
    }
    if (parcalar.length === 0) { degismedi(ad, 'ana-metrik-verisi-yok'); continue; }
    girisEkle({ ad, kok: etk.koken, seviye: etk.seviye, indeks: ATTR_KEYS.indexOf(ad), parcalar, wTum, ek: etk.alternatif ? { alternatifTanim: true } : {} });
  }

  // Penaltılar: dönüşüm oranı (yüzdelik değil): z = (büzülmüş dönüşüm − 0,78) / 0,10
  if (!kaleci) {
    const atilan = parts.reduce((s, x) => s + (x.o?.penAtilan ?? 0), 0);
    const gol = parts.reduce((s, x) => s + (x.o?.penGol ?? 0), 0);
    if (atilan >= 4) {
      const oran = (gol + 0.78 * 6) / (atilan + 6);
      const z = (oran - 0.78) / 0.1;
      const zSinif = {};
      for (const x of parts) { const s = (zSinif[x.egriSinif] ??= { z, pay: 0 }); s.pay += x.min * x.agr * rf[x.si] / Math.max(1, toplamMaruz); }
      girisEkle({ ad: 'penalties', kok: 'olculen', seviye: KOKEN.penalties.seviye, indeks: ATTR_KEYS.indexOf('penalties'), parcalar: [], wTum: 1, ek: {}, ozel: { Ra: atilan / (atilan + 8), z, zSinif, metrikler: [{ ad: 'penaltiDonusumu', apiAlan: ['penalty.scored', 'penalty.missed'], atilan, gol }] } });
    } else degismedi('penalties', atilan === 0 ? 'ana-metrik-verisi-yok' : 'kanit-cok-zayif', { atilan });
  } else degismedi('penalties', 'mevkiye-uygun-degil');

  // 1) Kanıt bütçesi: her KAYNAK İSTATİSTİK bütün özelliklerine toplam `AYAR.metrikButcesi` birim kanıt dağıtır. Doğrudan (ölçülen) özellik tam pay (1), dolaylı özellik
  //    `AYAR.dolayliPay` ister; talep bütçeyi aşarsa bütün paylar orantılı küçülür. Böylece tek bir düşük istatistik, onu kullanan bütün özellikleri tam güçle cezalandırmaz.
  const talep = new Map();
  for (const g of girisler) for (const b of g.parcalar) talep.set(b.metrik, (talep.get(b.metrik) ?? 0) + b.w * (g.kok === 'olculen' ? 1 : AYAR.dolayliPay));
  const butceCarpani = (m) => { const q = talep.get(m) ?? 0; return q > AYAR.metrikButcesi ? AYAR.metrikButcesi / q : 1; };

  // 2) Her özellik için z, kanıt oranı, geçerlilik, kazanç K ve sınıf bazlı z hareketi.
  for (const g of girisler) {
    const ad = g.ad;
    const onceki = mevcut(ad);
    if (onceki === null) { degismedi(ad, 'mevcut-deger-yok'); g.atla = true; continue; }
    let Ra; let z; let zSinif; let metrikler;
    if (g.ozel) { ({ Ra, z, zSinif, metrikler } = g.ozel); } else {
      let top = 0; let wt = 0;
      const sinifTop = {};
      metrikler = [];
      for (const b of g.parcalar) {
        const f = butceCarpani(b.metrik);
        b.wEf = b.w * f;
        top += b.wEf * b.r * b.isaret * b.d.zGenel; wt += b.wEf * b.r;
        for (const [sn, s] of Object.entries(b.d.sinifToplam)) { const c = (sinifTop[sn] ??= { top: 0, wr: 0 }); c.top += b.wEf * b.r * b.isaret * (s.top / s.w); c.wr += b.wEf * b.r; }
        metrikler.push({ ad: b.metrik, agirlik: b.w, butceCarpani: Number(f.toFixed(3)), isaret: b.isaret, z: Number(b.d.zGenel.toFixed(3)), guvenilirlik: Number(b.r.toFixed(2)), sezonlar: b.d.ayrinti, apiAlan: METRIK_ALAN[b.metrik] });
      }
      Ra = wt / g.wTum;
      z = top / wt;
      zSinif = {};
      for (const [sn, c] of Object.entries(sinifTop)) zSinif[sn] = { z: c.top / c.wr, pay: parts.filter((x) => x.egriSinif === sn).reduce((s2, x) => s2 + x.min * x.agr * rf[x.si], 0) / Math.max(1, toplamMaruz) };
    }
    const kaynak = kaynakOf(ad);
    const rho = (AYAR.gecerlilik[ad] ?? (g.kok === 'olculen' ? AYAR.gecerlilikOlculen : AYAR.gecerlilikDolayli)) * (KOKEN[ad].g === 'kaleci' && g.kok !== 'olculen' ? AYAR.kaleciOrtak : 1);
    const tau = kaynak === 'kaynakli-olcum' ? AYAR.tauKaynakli : AYAR.tauUretilmis;
    const s2 = sinirla((1 - Math.min(Ra, 0.95)) / Math.max(Ra, 0.05), 0, 6); // ölçüm gürültüsü / sinyal (az dakika → büyük)
    const K = ((tau * tau * rho) / (rho * rho * tau * tau + (1 - rho * rho) + s2)) * bayat;
    g.Ra = Ra; g.z = z; g.zSinif = zSinif; g.metrikler = metrikler; g.rho = rho; g.tau = tau; g.s2 = s2; g.K = K; g.kaynak = kaynak; g.onceki = onceki;
    if (K < AYAR.enAzK) { degismedi(ad, 'kanit-cok-zayif', { R: Number(K.toFixed(3)) }); g.atla = true; continue; }
    // Sınıf bazlı: mevcut değerin kendi mevki × sınıf çekirdeğindeki yüzdeliği → z_A; beklenen istatistik z'si ρ·z_A; yenilik ν = z_M − ρ·z_A.
    g.siniflar = [];
    let eksik = false;
    for (const [sn, { z: zm, pay }] of Object.entries(zSinif)) {
      const ya = egriYuzdelik(dag, konumEgri(sn), g.indeks, onceki);
      if (!ya) { eksik = true; break; }
      const zA = sinirla(normalTers(ya.p), -AYAR.zaSinir, AYAR.zaSinir);
      g.siniflar.push({ sn, zm, pay, zA, pA: ya.p, beklenen: rho * zA, yenilik: zm - rho * zA, dz: K * (zm - rho * zA), duzey: ya.duzey });
    }
    if (eksik || g.siniflar.length === 0) { degismedi(ad, 'oyun-egrisi-yok'); g.atla = true; continue; }
  }

  // 3) Tek bir istatistiğin bütün özelliklerdeki TOPLAM hareketi (σ cinsinden) `AYAR.istatistikHareketUst`u aşamaz; aşarsa o istatistiğin payı orantılı kısılır.
  const hareket = new Map(); // metrik → toplam |dz| payı
  const dzOf = (g) => { const w = g.siniflar.reduce((s, c) => s + c.pay, 0) || 1; return g.siniflar.reduce((s, c) => s + c.pay * c.dz, 0) / w; };
  for (const g of girisler) {
    if (g.atla || g.parcalar.length === 0) continue;
    const dz = Math.abs(dzOf(g));
    const toplamPay = g.parcalar.reduce((s, b) => s + b.wEf * b.r, 0) || 1;
    for (const b of g.parcalar) hareket.set(b.metrik, (hareket.get(b.metrik) ?? 0) + dz * ((b.wEf * b.r) / toplamPay));
  }
  const kisma = (m) => { const q = hareket.get(m) ?? 0; return q > AYAR.istatistikHareketUst ? AYAR.istatistikHareketUst / q : 1; };

  // 4) Değere çevir: Δ = Q_sınıf(Φ(z_A + dz)) − Q_sınıf(Φ(z_A)); sınıflar maruz kalma payıyla birleşir.
  for (const g of girisler) {
    if (g.atla) continue;
    const ad = g.ad;
    const onceki = g.onceki;
    const toplamPay = g.parcalar.reduce((s, b) => s + b.wEf * b.r, 0) || 1;
    const olcek = g.parcalar.length === 0 ? 1 : g.parcalar.reduce((s, b) => s + ((b.wEf * b.r) / toplamPay) * kisma(b.metrik), 0);
    const q = (c, zz) => egriDeger(dag, konumEgri(c.sn), g.indeks, normalCdf(zz));
    let fark = 0; let hedef = 0; let alt = 0; let ust = 0; let wt = 0; let ust99 = onceki;
    const duzey = {};
    const se = Math.sqrt(g.s2);
    for (const c of g.siniflar) {
      const e0 = q(c, c.zA);
      const e1 = q(c, c.zA + c.dz * olcek);
      const eh = q(c, c.zm);
      const ea = q(c, c.zA + g.K * (c.zm - AYAR.guvenZ * se - c.beklenen) * olcek);
      const eu = q(c, c.zA + g.K * (c.zm + AYAR.guvenZ * se - c.beklenen) * olcek);
      const e99 = egriDeger(dag, konumEgri(c.sn), g.indeks, 0.995);
      if (!e0 || !e1 || !eh || !ea || !eu) { fark = null; break; }
      fark += c.pay * (e1.deger - e0.deger); hedef += c.pay * eh.deger; alt += c.pay * (ea.deger - e0.deger); ust += c.pay * (eu.deger - e0.deger); wt += c.pay;
      ust99 = Math.max(ust99, e99?.deger ?? onceki);
      duzey[c.sn] = e1.duzey;
      c.dzSon = c.dz * olcek;
      c.egriEgimi = (e1.deger - e0.deger) / (c.dzSon || 1);
    }
    if (fark === null || wt <= 0) { degismedi(ad, 'oyun-egrisi-yok'); continue; }
    fark /= wt; hedef /= wt; alt /= wt; ust /= wt;
    const tavan = Math.max(onceki, ust99); // istatistik, kendi mevki × sınıf çekirdeğindeki en yüksek değerin üstüne çıkarmaz (zaten üstteyse düşmez)
    const yeniHam = Math.min(onceki + fark, tavan);
    const sinirMax = AYAR.sinir[g.kok];
    const h = kisitla(onceki, yeniHam, sinirMax);
    const deger = Math.round(sinirla(h.deger, 10, 200));
    const u = (d0) => Math.round(sinirla(kisitla(onceki, Math.min(onceki + d0, tavan), sinirMax).deger, 10, 200));
    const R = Number(g.K.toFixed(3));
    const gerekceTemel = {
      mevki: baz, sinif: cikti.sinif, metrikler: g.metrikler, zBilesik: Number(g.z.toFixed(3)), yuzdelik: Number(normalCdf(g.z).toFixed(3)), hedef: Math.round(hedef),
      egri: duzey, R, Ra: Number(g.Ra.toFixed(3)), kanitGecerliligi: Number(g.rho.toFixed(2)), bayatlikCarpani: bayat, adimSiniri: sinirMax, kisitlar: h.kisitlar, etkinDakika: cikti.etkinDakika,
      kalibrasyon: {
        model: 'yenilik-tabanli', rho: Number(g.rho.toFixed(3)), tau: g.tau, olcumGurultusu: Number(g.s2.toFixed(3)), kazanc: R, istatistikKirpma: g.parcalar.length ? Number(olcek.toFixed(3)) : 1,
        siniflar: g.siniflar.map((c) => ({ sinif: c.sn, pay: Number(c.pay.toFixed(3)), zIstatistik: Number(c.zm.toFixed(3)), zPaket: Number(c.zA.toFixed(3)), paketYuzdelik: Number(c.pA.toFixed(3)), beklenenZ: Number(c.beklenen.toFixed(3)), yenilik: Number(c.yenilik.toFixed(3)), dz: Number((c.dzSon ?? c.dz).toFixed(3)), egriEgimi: Number((c.egriEgimi ?? 0).toFixed(2)), duzey: c.duzey })),
        degerFarki: Number(fark.toFixed(2)), naifHedef: Math.round(hedef),
      },
      ...g.ek,
    };
    const aday = { deger, onceki, R, Ra: Number(g.Ra.toFixed(3)) };
    if (h.kisitlar.length > 0 && deger === onceki) { degismedi(ad, h.kisitlar.find((x) => x !== 'adim-siniri') ?? h.kisitlar[0], { adayHam: Number(hedef.toFixed(1)), R: aday.R, gerekce: gerekceTemel }); continue; }
    if (Math.abs(deger - onceki) < AYAR.degisimEsigi) { degismedi(ad, 'fark-esigin-altinda', { adayHam: Number(hedef.toFixed(1)), R: aday.R, deger, yenilik: Number((dzOf(g) / (g.K || 1)).toFixed(3)), gerekce: gerekceTemel }); continue; }
    // Koruma kararı
    const kanitAralik = [Math.round(Math.min(onceki + alt, onceki + ust)), Math.round(Math.max(onceki + alt, onceki + ust))];
    let uygulanir = true;
    let neden = null;
    let kararKodu = 'uygulanir';
    if (g.kaynak === 'kaynakli-olcum') {
      if (g.kok !== 'olculen') { uygulanir = false; neden = 'kaynakli-deger-dolayli-aday-gecmez'; kararKodu = 'korundu'; } else if (onceki >= kanitAralik[0] && onceki <= kanitAralik[1]) { uygulanir = false; neden = 'kaynakli-deger-kanitla-celismiyor'; kararKodu = 'korundu'; } else { neden = null; kararKodu = 'kanitla-celisti-guncellendi'; }
    }
    const aralik = [Math.min(u(alt), deger), Math.max(u(ust), deger)];
    cikti.adaylar[ad] = {
      deger, onceki, koken: g.kok, uygulanir, neden, guven: guvenKat, aralik,
      koruma: { kaynak: g.kaynak, profil, karar: kararKodu, neden: neden ?? (g.kaynak === 'uretilmis' ? 'uretilmis-deger-kanitla-degistirilir' : 'kanit-kaynakli-degeri-asti'), kanitAralik },
      seviye: g.seviye ?? KOKEN[ad].seviye,
      gerekce: gerekceTemel,
    };
  }

  // Sakatlık (özel): yalnız /injuries yanıtı doluysa.
  const sk = girdi.sakatlik?.sezonlar ?? {};
  const bilinen = sec.secilen.map((x) => sk[x.yil]).filter((v) => typeof v === 'number');
  if (bilinen.length > 0) {
    const sezBasi = bilinen.reduce((s, v) => s + v, 0) / bilinen.length;
    const yatkin = sinirla(5 + 1.2 * sezBasi, 1, 20);
    cikti.adaylar[GIZLI_GORUNUM] = {
      deger: Math.round(yatkin * 10) / 10, onceki: oyun?.injuryProne ?? null, koken: 'dolayli', uygulanir: true, neden: null, olcek: '1-20', seviye: 'düşük',
      koruma: { kaynak: 'uretilmis', profil, karar: 'uygulanir', neden: 'uretilmis-deger-kanitla-degistirilir' },
      gerekce: { metrikler: [{ ad: 'sezonBasinaSakatlikKaydi', apiAlan: ['/injuries'], deger: Number(sezBasi.toFixed(2)) }], bayatlikCarpani: bayat, kisitlar: [] },
    };
    if (mevcut('naturalFitness') !== null) {
      const zSakat = sezBasi >= 1 ? -1 : 1;
      const onceki = mevcut('naturalFitness');
      const hedef = sinirla(150 - 12 * sezBasi, 40, 180);
      const R = 0.35 * bayat;
      const h = harmanla(onceki, hedef, R, AYAR.sinir.dolayli);
      const deger = Math.round(h.deger);
      if (Math.abs(deger - onceki) < AYAR.degisimEsigi) degismedi('naturalFitness', h.kisitlar[0] ?? 'fark-esigin-altinda');
      else cikti.adaylar.naturalFitness = {
        deger, onceki, koken: 'dolayli', uygulanir: kaynakOf('naturalFitness') === 'uretilmis', neden: kaynakOf('naturalFitness') === 'uretilmis' ? null : 'kaynakli-deger-dolayli-aday-gecmez', guven: guvenKat, aralik: null, seviye: 'düşük',
        koruma: { kaynak: kaynakOf('naturalFitness'), profil, karar: kaynakOf('naturalFitness') === 'uretilmis' ? 'uygulanir' : 'korundu', neden: 'sakatlik-kaydi-zayif-vekil' },
        gerekce: { mevki: baz, metrikler: [{ ad: 'sezonBasinaSakatlikKaydi', apiAlan: ['/injuries'], deger: Number(sezBasi.toFixed(2)) }], hedef: Math.round(hedef), R: Number(R.toFixed(3)), kanitYonu: zSakat, bayatlikCarpani: bayat, kisitlar: h.kisitlar },
      };
    } else degismedi('naturalFitness', 'mevcut-deger-yok');
  } else { degismedi('naturalFitness', 'sakatlik-verisi-yok'); degismedi(GIZLI_GORUNUM, 'sakatlik-verisi-yok'); }

  // Karşılaştırma tabanı: sabit öncül mü, örnekle ölçeklenmiş mi.
  cikti.karsilastirmaGrubu = { kaynak: ref?.durum ?? 'onsel', yeterli: true, bazGrup: baz, not: (ref?.durum ?? 'onsel') === 'onsel' ? 'taban-sabit-oncul-olculmemis-varsayim' : 'taban-ornekle-olceklendi' };

  // CA: performans bileşiği (BİLGİ AMAÇLI; motor CA'yı özelliklerden hesaplar). PA'ya DOKUNULMAZ.
  const bilesik = {
    G: [['kurtarisOrani', 0.7, 1], ['pasIsabet', 0.3, 1]],
    D: [['mudahale90', 0.25, 1], ['pasArasi90', 0.25, 1], ['ikiliOrani', 0.2, 1], ['pasIsabet', 0.15, 1], ['blok90', 0.15, 1]],
    M: [['pasIsabet', 0.15, 1], ['kilitPas90', 0.2, 1], ['mudahale90', 0.15, 1], ['pasArasi90', 0.05, 1], ['asist90', 0.1, 1], ['npGol90', 0.1, 1], ['calimBasarili90', 0.1, 1]],
    F: [['npGol90', 0.3, 1], ['asist90', 0.15, 1], ['isabetliSut90', 0.15, 1], ['kilitPas90', 0.1, 1], ['calimBasarili90', 0.1, 1]],
  }[kaba] ?? [];
  {
    let top = 0; let wt = 0; let wTum = 0;
    const caMetrik = [];
    const sinifTop = {};
    for (const [m, w, s2] of bilesik) {
      if (metrikDoluluk(m, kaba === 'G' ? 'kaleci' : 'saha') !== null && metrikDoluluk(m, kaba === 'G' ? 'kaleci' : 'saha') < AYAR.seyrekEsik) continue; // seyrek alan CA'ya girmez
      wTum += w;
      const d = topla2(m);
      if (!d) continue;
      const r = d.N / (d.N + METRIK[m].k);
      top += w * r * s2 * d.zGenel; wt += w * r;
      for (const [sn, s] of Object.entries(d.sinifToplam)) { const c = (sinifTop[sn] ??= { top: 0, wr: 0 }); c.top += w * r * s2 * (s.top / s.w); c.wr += w * r; }
      caMetrik.push({ ad: m, agirlik: w, isaret: s2, z: Number(d.zGenel.toFixed(3)), sezonlar: d.ayrinti, apiAlan: METRIK_ALAN[m] });
    }
    const mevcutCA = oyun?.ca ?? null;
    if (wt > 0 && mevcutCA !== null) {
      const zt = top / wt;
      const Ra = wt / wTum;
      const zSinif = {};
      for (const [sn, c] of Object.entries(sinifTop)) zSinif[sn] = { z: c.top / c.wr, pay: parts.filter((x) => x.egriSinif === sn).reduce((s2, x) => s2 + x.min * x.agr * rf[x.si], 0) / Math.max(1, toplamMaruz) };
      const hedef = egriMap('ca', zSinif);
      if (hedef) {
        const R = sinirla(Ra, 0, 1) * 0.5 * bayat;
        const h = harmanla(mevcutCA, hedef.deger, R, AYAR.caSinir);
        const aday = Math.round(h.deger);
        cikti.ca = {
          onceki: mevcutCA, aday, koken: 'dolayli', guven: guvenKat, aralik: [aday, aday], uygulanir: false, neden: 'bilgi-amacli-motor-ca-ozelliklerden-hesaplar',
          gerekce: { mevki: baz, sinif: cikti.sinif, metrikler: caMetrik, zBilesik: Number(zt.toFixed(3)), yuzdelik: Number(normalCdf(zt).toFixed(3)), hedef: Math.round(hedef.deger), R: Number(R.toFixed(3)), bayatlikCarpani: bayat, kisitlar: h.kisitlar, etkinDakika: cikti.etkinDakika },
        };
      }
    }
  }

  // Mevki ve sınıf içi z: oyun tarzı (alışkanlık) adayları ve rapor için. metrik → z (veri yoksa yazılmaz; sıfır DEĞİLDİR).
  cikti.zler = {};
  for (const m of Object.keys(METRIK_ALAN)) {
    if (!METRIK[m]) continue;
    const d = topla2(m);
    if (d) cikti.zler[m] = Number(d.zGenel.toFixed(2));
  }
  cikti.mevkiGrubu = kaba;
  ziyaret([], () => {});
  return cikti;
}

/**
 * Piyasa değerinin süre kaydı güveni `dakikaGuveni` 0..1 (motor: `player/value.ts valueConfidence`, `balance.valueModel.confidence`; aynı sayılar,
 * `tests/apifootball/dakikaGuveni.test.ts` motorla eşitliği doğrular). Hedef sezonlar kariyer başlangıcından önceki üç sezondur (t−1, t−2, t−3).
 * Lig satırı olan sezon kanıttır (dakika biliniyorsa tam, yalnız maç sayısı biliniyorsa yarım); satırı OLMAYAN sezon BİLİNMİYOR sayılır:
 * sıfır dakika değildir, yalnız güveni düşürür (`eksik` listesi). Güven = 1 − Π(1 − sezonGüveni × kalite). Eski/eksik veri güveni düşürür.
 */
export const DAKIKA_GUVENI = { sezon: [0.7, 0.5, 0.35], maca: 0.5 };
export function dakikaGuveniHesapla(kayitlar, baslangicYili) {
  let kalan = 1;
  const eksik = [];
  for (let j = 1; j <= DAKIKA_GUVENI.sezon.length; j += 1) {
    const yil = baslangicYili - j;
    const satir = (kayitlar ?? []).filter((k) => k.sezon === yil && (k.tur ?? 'lig') === 'lig');
    if (satir.length === 0) { eksik.push(yil); continue; }
    const q = satir.every((k) => Number.isFinite(k.ham?.min)) ? 1 : DAKIKA_GUVENI.maca;
    kalan *= 1 - DAKIKA_GUVENI.sezon[j - 1] * q;
  }
  return { deger: Number((1 - kalan).toFixed(3)), eksik };
}

/** Oyuncunun sezon kayıtlarından kullanılabilir olanlar, yeniden eskiye gruplanmış (en çok n sezon). */
export function sezonlariSec({ kayitlar, baslangic, sezonBitis = {}, n = 3, suren = null }) {
  const gruplar = new Map();
  for (const k of kayitlar) {
    const yil = k.sezon;
    if (!gruplar.has(yil)) gruplar.set(yil, []);
    gruplar.get(yil).push(k);
  }
  const yillar = [...gruplar.keys()].sort((a, b) => b - a);
  const kullanilan = [];
  const dislanan = [];
  for (const y of yillar) {
    if (!sezonKullanilabilir(y, sezonBitis[y] ?? null, baslangic)) { dislanan.push({ sezon: y, neden: 'kariyer-baslangicindan-sonra' }); continue; }
    // Süren sezon (`guncel-2026-27` kipi): yeterli dakika yoksa o sezon hiç kullanılmaz (küçük örnek gürültüsü).
    if (suren && y === suren.sezon && gruplar.get(y).reduce((a, k) => a + k.ham.min, 0) < suren.enAz) { dislanan.push({ sezon: y, neden: 'suren-sezon-az-dakika' }); continue; }
    kullanilan.push(y);
  }
  const secilen = kullanilan.slice(0, n);
  return { secilen: secilen.map((y) => ({ yil: y, kayitlar: gruplar.get(y) })), dislanan, eskiVeri: secilen.length > 0 && secilen[0] < Number(String(baslangic.toISOString ? baslangic.toISOString() : baslangic).slice(0, 4)) - 1 };
}

/**
 * ESKİ, SABİT yoklama (YEDEK DEĞER; GÜVENİLİR TEMEL DEĞİL): bir kez, 76 istatistik satırlık küçük bir probe örneğinde gözlenen alan doluluğu (dolu satır / 76).
 * Bu sayılar gerçek indirilen verinin doluluğu değildir. Çalışma zamanında doluluk, kullanıcının diskindeki GERÇEK indirilen veriden ölçülür
 * (`cli.mjs doluluk`, `doluluk.mjs`; `reytingHesapla` ölçümü `dolulukAyarla` ile yükler). Ölçüm yoksa (ya da örnek `DOLULUK_EN_AZ_SATIR` altındaysa)
 * bu yedek değerler TEMKİNLİ varsayılan olarak kullanılır ve raporda "ölçülmedi" notu yazılır.
 */
export const PROBE_N = 76;
export const ALAN_DOLULUK = {
  'games.appearences': 75, 'games.minutes': 64, 'games.lineups': 64, 'games.rating': 46, 'goals.total': 54, 'goals.assists': 57, 'shots.total': 36, 'shots.on': 29,
  'passes.total': 45, 'passes.key': 36, 'passes.accuracy': 10, 'passes.accuracy:kullanilabilir': 10, 'tackles.total': 35, 'tackles.interceptions': 29, 'tackles.blocks': 16, 'duels.total': 43, 'duels.won': 42,
  'dribbles.attempts': 33, 'dribbles.success': 29, 'fouls.committed': 33, 'fouls.drawn': 35, 'cards.yellow': 75, 'cards.red': 75, 'penalty.scored': 50, 'penalty.missed': 50,
  'penalty.saved': 6, 'goals.saves': 4, 'goals.conceded': 51,
};
const KALECI_ALANI = new Set(['goals.saves', 'goals.conceded', 'penalty.saved']);
/** `passes.accuracy:kullanilabilir`: alan dolu VE biçimi (yüzde/sayı) `pasIsabetCoz` ile ayırt edilebilen satır. */
export const METRIK_ALAN = {
  npGol90: ['goals.total', 'penalty.scored'], sut90: ['shots.total'], isabetliSut90: ['shots.on'], donusum: ['shots.total', 'goals.total'], asist90: ['goals.assists'],
  kilitPas90: ['passes.key'], pas90: ['passes.total'], pasIsabet: ['passes.total', 'passes.accuracy:kullanilabilir'], calimDeneme90: ['dribbles.attempts'], calimBasarili90: ['dribbles.success'],
  calimOrani: ['dribbles.attempts', 'dribbles.success'], mudahale90: ['tackles.total'], pasArasi90: ['tackles.interceptions'], blok90: ['tackles.blocks'], ikili90: ['duels.total'],
  ikiliOrani: ['duels.total', 'duels.won'], faulYapilan90: ['fouls.committed'], faulAlinan90: ['fouls.drawn'], kart90: ['cards.yellow', 'cards.red'],
  macBasiDakika: ['games.minutes', 'games.appearences'], ilk11Orani: ['games.lineups', 'games.appearences'], kurtarisOrani: ['goals.saves', 'goals.conceded'],
  yenilenGol90: ['goals.conceded'], puan: ['games.rating'],
};
/** Görüntü adı: ":kullanilabilir" gibi ölçüm ekleri API alan adından ayrılır. */
export const alanAdi = (a) => String(a).split(':')[0];

/** Ölçümün güvenilir sayılması için bir mevki grubunda (saha/kaleci) en az dolu satır. Altı: "ölçülmedi", yedek değer kullanılır. */
export const DOLULUK_EN_AZ_SATIR = 200;
/** Bir alanın "seyrek" sayıldığı dakika-ağırlıklı doluluk eşiği (AYAR.seyrekEsik). */
let OLCUM = null;
/**
 * Çalışma zamanı ölçümü: `doluluk.mjs dolulukOzetle` çıktısı ({ gruplar: { saha: { satir, alanlar: { alan: { oran, dakikaOrani } } }, kaleci: {...} } }) ya da null.
 * `reytingHesapla` indirilen veriden ölçüp yükler; testler null ile sıfırlar.
 */
export function dolulukAyarla(olcum) { OLCUM = olcum ?? null; }
export const dolulukOlcumu = () => OLCUM;

/** Bir alanın doluluğu: { oran, kaynak: 'olculdu' | 'varsayilan' }. Ölçüm yoksa/yetersizse eski yoklama (yedek). Dakika-ağırlıklı oran esas alınır. */
export function alanDoluluk(alan, grup = 'saha', olcum = OLCUM) {
  const g = olcum?.gruplar?.[grup];
  const o = g && g.satir >= DOLULUK_EN_AZ_SATIR ? g.alanlar?.[alan] : null;
  if (o && typeof o.dakikaOrani === 'number') return { oran: o.dakikaOrani, satirOrani: o.oran, kaynak: 'olculdu', satir: g.satir };
  // Yedek (eski yoklama) kaleci alanlarında anlamsızdır (tüm satırlar üzerinden sayılmıştı): kaleci alanı ölçülmeden yargılanmaz.
  if (grup === 'kaleci' && KALECI_ALANI.has(alan)) return { oran: null, satirOrani: null, kaynak: 'bilinmiyor', satir: 0 };
  if (ALAN_DOLULUK[alan] !== undefined) return { oran: ALAN_DOLULUK[alan] / PROBE_N, satirOrani: ALAN_DOLULUK[alan] / PROBE_N, kaynak: 'varsayilan', satir: 0 };
  return { oran: null, satirOrani: null, kaynak: 'bilinmiyor', satir: 0 };
}

/** Metrik doluluğu: kullandığı alanların en düşüğü. `grup`: 'saha' | 'kaleci'. null = ölçülemeyen/yalnız kaleci alanı (saha grubunda sayılmaz). */
export function metrikDoluluk(metrik, grup = 'saha', olcum = OLCUM) {
  const alanlar = METRIK_ALAN[metrik] ?? [];
  const f = grup === 'kaleci' ? alanlar : alanlar.filter((a) => !KALECI_ALANI.has(a));
  if (f.length === 0) return null;
  const d = f.map((a) => alanDoluluk(a, grup, olcum).oran);
  if (d.some((x) => x === null)) return null;
  return Math.min(...d);
}
/** Metrik doluluğu ve kaynağı ('olculdu' yalnız TÜM alanlar ölçüldüyse). */
export function metrikDolulukBilgi(metrik, grup = 'saha', olcum = OLCUM) {
  const alanlar = (METRIK_ALAN[metrik] ?? []).filter((a) => grup === 'kaleci' || !KALECI_ALANI.has(a));
  const kaynaklar = alanlar.map((a) => alanDoluluk(a, grup, olcum).kaynak);
  return { oran: metrikDoluluk(metrik, grup, olcum), kaynak: kaynaklar.length && kaynaklar.every((k) => k === 'olculdu') ? 'olculdu' : 'varsayilan' };
}

/** Bir özelliğin en ağır bileşeni (eşitlikte listedeki ilk). */
export const agirMetrik = (ad) => (KOKEN[ad].m ? [...KOKEN[ad].m].sort((x, y) => y[1] - x[1])[0][0] : null);
const dolulukGrubu = (ad) => (KOKEN[ad].g === 'kaleci' ? 'kaleci' : 'saha');

/**
 * Etkin tanım: tasarım sınıfı + (ölçülen) alan doluluğu. En ağır bileşeni seyrek (< `AYAR.seyrekEsik`) olan özellik için:
 *  - güvenilir ALTERNATİF tanım varsa (`KOKEN[ad].alt`) ve alternatifin TÜM bileşenleri yeterince doluysa → alternatif tanım (köken genellikle 'dolayli', `alternatif: true`);
 *  - yoksa 'seyrek' (aday üretilmez; mevcut değer kalır). UYDURMA yok.
 * @returns {{koken:'olculen'|'dolayli'|'tahmin'|'seyrek', m:Array|null, formul:string, seviye:string, alternatif:boolean, doluluk:{metrik:string|null, oran:number|null, kaynak:string}, neden?:string}}
 */
export function etkinTanim(ad, olcum = OLCUM) {
  const t = KOKEN[ad];
  if (t.k === 'tahmin') return { koken: 'tahmin', m: null, formul: t.neden ?? '', seviye: 'yok', alternatif: false, doluluk: { metrik: null, oran: null, kaynak: 'yok' } };
  const grup = dolulukGrubu(ad);
  const ana = agirMetrik(ad);
  if (ana !== null) {
    const b = metrikDolulukBilgi(ana, grup, olcum);
    if (b.oran !== null && b.oran < AYAR.seyrekEsik) {
      if (t.alt) {
        const altOk = t.alt.m.every(([m]) => { const d = metrikDoluluk(m, grup, olcum); return d === null || d >= AYAR.seyrekEsik; });
        if (altOk) return { koken: t.alt.k, m: t.alt.m, formul: t.alt.formul, seviye: t.alt.seviye, alternatif: true, doluluk: { metrik: ana, oran: b.oran, kaynak: b.kaynak } };
      }
      return { koken: 'seyrek', m: t.m, formul: t.formul, seviye: 'yok', alternatif: false, doluluk: { metrik: ana, oran: b.oran, kaynak: b.kaynak }, neden: t.altYok ?? 'en ağır bileşen seyrek; güvenilir alternatif yok' };
    }
    return { koken: t.k, m: t.m, formul: t.formul ?? '', seviye: t.seviye ?? 'yok', alternatif: false, doluluk: { metrik: ana, oran: b.oran, kaynak: b.kaynak } };
  }
  return { koken: t.k, m: null, formul: t.formul ?? '', seviye: t.seviye ?? 'yok', alternatif: false, doluluk: { metrik: null, oran: null, kaynak: 'yok' } };
}

/** Etkin köken (eski arayüz): 'olculen' | 'dolayli' | 'tahmin' | 'seyrek'. */
export const etkinKoken = (ad, olcum = OLCUM) => etkinTanim(ad, olcum).koken;

/**
 * TEK DOĞRULUK KAYNAĞI: sayılar. `tasarim`: KOKEN tasarım sınıfı (doluluktan bağımsız; ölçülen/dolaylı/ölçülemez);
 * `etkin`: doluluğa göre bugün gerçekte hesaplanabilen sınıf; `olcumKaynagi`: etkin sayı gerçek diskten mi ölçüldü, yoksa yedek (ölçülmedi) mi.
 * Rapor, belge ve `rate --tablo` bu işlevden okur.
 */
export function ozellikSayilari(olcum = OLCUM) {
  const tasarim = { olculen: 0, dolayli: 0, tahmin: 0 };
  for (const a of OZELLIKLER) tasarim[KOKEN[a].k] += 1;
  const etkin = { olculen: 0, dolayli: 0, hesaplanamaz: 0, seyrek: 0, alternatif: 0 };
  let olculdu = true;
  for (const a of OZELLIKLER) {
    const e = etkinTanim(a, olcum);
    if (e.koken === 'olculen') etkin.olculen += 1;
    else if (e.koken === 'dolayli') etkin.dolayli += 1;
    else { etkin.hesaplanamaz += 1; if (e.koken === 'seyrek') etkin.seyrek += 1; }
    if (e.alternatif) etkin.alternatif += 1;
    if (e.doluluk.metrik && e.doluluk.kaynak !== 'olculdu') olculdu = false;
  }
  return { tasarim, etkin, olcumKaynagi: olcum && olculdu ? 'olculdu' : 'olculmedi-varsayilan' };
}

/** Eski arayüz: etkin sayılar. */
export function etkinSayilar(olcum = OLCUM) {
  const { etkin } = ozellikSayilari(olcum);
  return { olculen: etkin.olculen, dolayli: etkin.dolayli, hesaplanamaz: etkin.hesaplanamaz, seyrek: etkin.seyrek, alternatif: etkin.alternatif };
}

const SINIF_ADI = { olculen: 'ölçülen', dolayli: 'dolaylı', tahmin: 'ölçülemez (mevcut değer kalır)', seyrek: 'ölçülemez (veri seyrek)' };
const OZEL_ALAN = { penalties: ['penalty.scored', 'penalty.missed'], naturalFitness: ['/injuries'], injuryProne: ['/injuries'] };
const MEVKI_AD = { G: 'kaleci', D: 'savunma', M: 'orta saha', F: 'forvet' };

/** 54 özelliğin yapısal tablosu (tek kaynak: KOKEN + METRIK + ölçülen doluluk). Rapor, belge ve `rate --tablo` bunu kullanır. */
export function ozellikSatirlari(olcum = OLCUM) {
  return OZELLIKLER.map((ad) => {
    const t = KOKEN[ad];
    const et = etkinTanim(ad, olcum);
    const e = et.koken;
    const mm = et.m ?? t.m ?? null;
    const metrikler = mm ? mm.map((x) => x[0]) : [];
    const alanlar = mm ? [...new Set(metrikler.flatMap((m) => (METRIK_ALAN[m] ?? []).map(alanAdi)))] : (OZEL_ALAN[ad] ?? []);
    const k = mm ? Math.round(mm.reduce((s, [m, w]) => s + w * METRIK[m].k, 0) / mm.reduce((s, [, w]) => s + w, 0)) : null;
    let mevkiler = t.uyg ? t.uyg.map((g) => MEVKI_AD[g]).join(', ') : (t.g === 'ozel' && ad !== 'penalties' ? 'tümü' : '—');
    if (ad === 'penalties') mevkiler = 'saha oyuncuları (en az 4 penaltı atışı)';
    let enAz;
    if (e === 'tahmin') enAz = '—';
    else if (e === 'seyrek') enAz = 'aday üretilmez (alan seyrek)';
    else if (ad === 'penalties') enAz = '4 atış; yarı-güven ≈ 8 atış';
    else if (t.g === 'ozel') enAz = '/injuries yanıtı dolu olan her sezon';
    else enAz = `270 ham dakika; kanıtın yarısı ≈ ${k} etkin dakikada`;
    const grup = dolulukGrubu(ad);
    const doluluk = alanlar.filter((a) => ALAN_DOLULUK[a] !== undefined || alanDoluluk(a, grup, olcum).kaynak === 'olculdu').map((a) => {
      const anahtar = METRIK_ALAN && mm && metrikler.some((m) => (METRIK_ALAN[m] ?? []).includes(`${a}:kullanilabilir`)) ? `${a}:kullanilabilir` : a;
      const d = alanDoluluk(anahtar, grup, olcum);
      if (d.oran === null) return `${a}: ölçülmedi`;
      return `${a}: %${Math.round(d.oran * 100)}${d.kaynak === 'olculdu' ? ' (ölçüldü)' : ' (ölçülmedi; yedek)'}`;
    });
    return {
      ad, koken: e, kokenAd: et.alternatif ? `${SINIF_ADI[e]} (ALTERNATİF tanım: ana bileşen seyrek)` : SINIF_ADI[e], tasarim: t.k, alternatif: et.alternatif,
      seviye: e === 'tahmin' || e === 'seyrek' ? 'yok' : et.seviye, alanlar,
      metrikler: mm ? mm.map(([m, w, s]) => `${s < 0 ? '−' : ''}${METRIK[m].ad} (${w})`) : [],
      formul: e === 'seyrek' ? `${t.formul ?? ''} KAPALI: ${et.neden}.`.trim() : (et.alternatif ? et.formul : (t.formul ?? t.neden ?? '')), mevkiler, enAz, doluluk,
    };
  });
}

/** 54 özelliğin tek tek tablosu (Markdown): kullanılan istatistik, formül, köken, güvenilirlik, mevki, en az örnek. Başlıkta tasarım ve ETKİN sayı birlikte, etiketli. */
export function ozellikTablosu(olcum = OLCUM) {
  const L = ozellikSatirlari(olcum);
  const satirlar = L.map((s) => `| ${s.ad} | ${s.alanlar.length ? s.alanlar.join(', ') : '—'} | ${s.formul.replaceAll('|', '/')} | ${s.kokenAd} | ${s.seviye} | ${s.mevkiler} | ${s.enAz} |`);
  const sy = ozellikSayilari(olcum);
  const sey = { yüksek: 0, orta: 0, düşük: 0, yok: 0 };
  for (const s of L) sey[s.koken === 'tahmin' || s.koken === 'seyrek' ? 'yok' : s.seviye] += 1;
  return [
    '| Özellik | API alan(lar)ı | Formül | Köken | Güvenilirlik | Mevki | En az örnek |', '|---|---|---|---|---|---|---|', ...satirlar, '',
    ...kokenOzetSatirlari(sy),
    `Güvenilirlik: yüksek ${sey['yüksek']}, orta ${sey.orta}, düşük ${sey['düşük']}, yok (ölçülemez) ${sey.yok}.`,
  ].join('\n');
}

/** Köken özeti (rapor, belge ve tablo AYNI metni kullanır): TASARIM ve ETKİN sayı birlikte ve etiketli. */
export function kokenOzetSatirlari(sy = ozellikSayilari()) {
  const t = sy.tasarim;
  const e = sy.etkin;
  const kaynak = sy.olcumKaynagi === 'olculdu' ? 'gerçek indirilen veriden ÖLÇÜLDÜ' : 'ÖLÇÜLMEDİ: indirilen veriden doluluk ölçülemedi, temkinli yedek (eski küçük yoklama) kullanıldı';
  return [
    `TASARIM sınıfı (doluluktan bağımsız): ölçülen ${t.olculen}, dolaylı ${t.dolayli}, ölçülemez ${t.tahmin}. Toplam ${t.olculen + t.dolayli + t.tahmin}.`,
    `ETKİN sayı (alan doluluğuna göre bugün gerçekte hesaplanan; ${kaynak}): ölçülen ${e.olculen}, dolaylı ${e.dolayli} (bunun ${e.alternatif} tanesi seyrek ana bileşen yerine ALTERNATİF tanımla), ölçülemez ${e.hesaplanamaz} (bunun ${e.seyrek} tanesi veri seyrek olduğu için; kalanı API'nin ölçmediği özellikler: mevcut değer kalır). Toplam ${e.olculen + e.dolayli + e.hesaplanamaz}.`,
  ];
}

/**
 * PA ÖNERİSİ (yalnız geliştirici pilot raporunda "gizli" başlığıyla): performanstan değil, yaş ve CA'dan; "tahmin".
 * Mevcut PA'nın altına inmez, +10'dan fazla sıçramaz, CA'nın altında kalmaz.
 */
export function paOnerisi({ yas, ca, pa }) {
  if (typeof pa !== 'number' || typeof ca !== 'number') return null;
  const oda = yas <= 23 ? (24 - yas) * 3 : 0;
  const hedef = Math.max(pa, ca + oda);
  return { oneri: Math.round(sinirla(hedef, pa, pa + 10)), koken: 'tahmin' };
}

// --- piyasa değeri / maaş girdileri (motor değiştirilmez; yalnız girdi üretilir) ---

/** "€ 25M", "€ 750K", "Free", "Loan", "N/A" → { metin, eur|null }. Etiket: API'nin bildirdiği. */
export function bedelTuru(metin) {
  const t = String(metin ?? '').toLowerCase();
  if (/back from loan/.test(t)) return 'kiralik-donus';
  if (/loan/.test(t)) return 'kiralik';
  if (/free/.test(t)) return 'serbest';
  if (/€|\$|£/.test(t)) return 'bedelli';
  return 'bilinmiyor';
}

export function bedelAyikla(metin) {
  if (typeof metin !== 'string') return { metin: null, eur: null };
  const m = metin.replace(/,/g, '.').match(/€\s*([\d.]+)\s*([MK]?)/i);
  if (!m) return { metin, eur: null };
  const carpan = m[2]?.toUpperCase() === 'M' ? 1e6 : m[2]?.toUpperCase() === 'K' ? 1e3 : 1;
  const eur = Math.round(Number(m[1]) * carpan);
  return { metin, eur: Number.isFinite(eur) ? eur : null };
}

/** Değerleme motoruna verilebilecek etkenler (hepsi "tahmin" etiketli; doğrulanmış maaş/sözleşme korunur, API vermez). */
export function degerGirdisi({ reyting, kayitlar, transferler = [], sakatlik = {}, uyruk = null }) {
  const sezon = new Map();
  for (const k of kayitlar) {
    const s = sezon.get(k.sezon) ?? { sezon: k.sezon, dakika: 0, puanToplam: 0, puanDakika: 0, milliDakika: 0 };
    s.dakika += k.ham.min;
    s.puanToplam += k.ham.puanToplam;
    s.puanDakika += k.ham.puanDakika;
    if (uyruk && k.takimAdi && String(k.takimAdi).toLowerCase() === String(uyruk).toLowerCase()) s.milliDakika += k.ham.min;
    sezon.set(k.sezon, s);
  }
  const liste = [...sezon.values()].sort((a, b) => b.sezon - a.sezon).map((s) => ({ sezon: s.sezon, dakika: s.dakika, ortPuan: s.puanDakika > 0 ? Number((s.puanToplam / s.puanDakika).toFixed(3)) : null, milliDakika: s.milliDakika }));
  const [son, onceki] = liste;
  const egilim = son?.ortPuan !== null && son?.ortPuan !== undefined && onceki?.ortPuan !== null && onceki?.ortPuan !== undefined && son.dakika >= 450 && onceki.dakika >= 450 ? Number((son.ortPuan - onceki.ortPuan).toFixed(3)) : null;
  return {
    etiket: 'tahmin',
    performansEgilimi: egilim, // motor girdisi: form (track.perf)
    sezonlar: liste, // motor girdisi: minutes (süre payı için dakika; pay hesabı motorda)
    sakatlikMacSayisi: sakatlik, // motor girdisi: injury (maç kaçıran kayıt sayısı; gün değildir)
    milliDakika: liste.reduce((s, x) => s + x.milliDakika, 0) || null, // motor girdisi: intl (API vermiyorsa null)
    transferler: transferler.map((t) => ({ ...t, etiket: 'API-nin-bildirdigi' })), // bilgi: piyasa (market) sinyali; sözleşme API'de yok
    reytingDurumu: reyting?.durum ?? null,
  };
}
