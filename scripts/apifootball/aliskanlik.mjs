// Oyuncu alışkanlığı (oyun tarzı etiketi) ADAYLARI: yalnız API istatistiğinin gerçekten desteklediği alışkanlıklar için (saf fonksiyonlar, dosya/ağ yok).
//
// İlke: aday = kanıt sayıları (90 dakika değeri, mevkideki ortalama, z) + güven + mevcut etiketle ilişki. Alışkanlık oyun tarzıdır: z, oyuncunun kendi
// mevkisinin ve lig sınıfının içinde okunur (sınıf kayması yok). Kaynaklı (editör/atıflı) etiketin ÜZERİNE YAZILMAZ; otomatik uygulama (`uygulanir: true`)
// yalnız yüksek güvende, çelişki yokken ve etiket kaynaklı değilken önerilir. Aksi hâlde yalnız rapordadır.
// API'nin DESTEKLEMEDİĞİ alışkanlıklar `DESTEKLENMEYEN` listesindedir (uydurulmaz).

/** Kural: z bileşiği = Σ ağırlık × (yön × z_metrik) / Σ ağırlık (yalnız verisi olan metrikler). `yon` -1: düşük değer alışkanlığı destekler. */
export const KURALLAR = [
  { k: 'tightDribble', ad: 'Dar alanda dripling yapar', gruplar: ['D', 'M', 'F'], yon: 1, metrikler: [['calimDeneme90', 1]], not: 'çalım denemesi/90' },
  { k: 'shootsEarly', ad: 'İlk fırsatta şut çeker', gruplar: ['M', 'F'], yon: 1, metrikler: [['sut90', 1]], not: 'şut/90 (şut hacmi; mesafe ya da erken-geç ayrımı API\'de yok)' },
  { k: 'pressesHard', ad: 'Rakibe yoğun baskı uygular', gruplar: ['D', 'M', 'F'], yon: 1, metrikler: [['ikili90', 0.4], ['mudahale90', 0.3], ['pasArasi90', 0.3]], not: 'ikili mücadele + müdahale + pas arası /90' },
  { k: 'divesIn', ad: 'Aceleci, sert müdahaleye girer', gruplar: ['D', 'M'], yon: 1, metrikler: [['faulYapilan90', 0.6], ['kart90', 0.4]], not: 'yapılan faul + kart /90' },
  { k: 'arguesWithReferee', ad: 'Hakemle tartışır', gruplar: ['D', 'M', 'F', 'G'], yon: 1, metrikler: [['kart90', 1]], not: 'kart/90 (itiraz kartı ayrı verilmez: zayıf vekil, güven en çok 2)', enCokGuven: 2 },
  { k: 'dictatesTempo', ad: 'Oyunun temposunu belirler', gruplar: ['M'], yon: 1, metrikler: [['pas90', 1]], not: 'pas sayısı/90' },
  { k: 'buildsFromBack', ad: 'Topla geriden çıkar', gruplar: ['D'], yon: 1, metrikler: [['pas90', 1]], not: 'pas sayısı/90 (savunmada)' },
  { k: 'getsForward', ad: 'Fırsat buldukça hücuma katılır', gruplar: ['D'], yon: 1, metrikler: [['sut90', 0.35], ['kilitPas90', 0.35], ['calimDeneme90', 0.3]], not: 'savunmacıda şut + kilit pas + çalım /90' },
  { k: 'staysBack', ad: 'Hücuma çıkmaz, geride kalır', gruplar: ['D'], yon: -1, metrikler: [['sut90', 0.35], ['kilitPas90', 0.35], ['calimDeneme90', 0.3]], not: 'savunmacıda düşük hücum katkısı (olumsuz kanıt; güven en çok 2)', enCokGuven: 2 },
];

/** API'nin istatistik olarak VERMEDİĞİ için aday üretilemeyen alışkanlıklar (anahtar → neden). */
export const DESTEKLENMEYEN = {
  cutsInside: 'dripling yönü API\'de yok', hugsLine: 'orta/çizgi hareketi API\'de yok', runsBehind: 'ofsayt ve koşu verisi yok', backToGoal: 'top alma konumu yok',
  shootsFromDistance: 'şut mesafesi API\'de yok', chipsKeeper: 'şut türü API\'de yok', oneTouch: 'dokunuş sayısı API\'de yok', riskyPasses: 'pas riski/uzunluğu API\'de yok (kilit pas yaratıcılıktır, risk değil)',
  overlaps: 'bindirme verisi yok', lateRuns: 'koşu verisi yok', tightMarking: 'markaj verisi yok', slidingTackles: 'müdahale türü API\'de yok', changesDirection: 'hareket verisi yok',
  holdsBall: 'topa sahip olma süresi yok', switchesPlay: 'pas uzunluğu/yönü yok', sweeperKeeper: 'kaleci çıkışı API\'de yok', runsWithBall: 'topla taşıma verisi yok',
  crossesEarly: 'orta sayısı API\'de yok', attacksAerial: 'hava topu ayrımı yok', placesShots: 'şut türü API\'de yok', powerShots: 'şut hızı/türü API\'de yok',
  dropsDeep: 'konum verisi yok', driftsWide: 'konum verisi yok', quickDistribution: 'kaleci dağıtımı API\'de yok', punchesBall: 'kaleci hareketi API\'de yok', triesTricks: 'gösteri hareketi API\'de yok',
  playsSimple: 'pas isabeti çoğunlukla boş, risk verisi yok',
};

/** Güven düzeyi: 3 yüksek, 2 orta, 1 düşük, 0 aday değil. Etkin dakika ve en az iki metrik/sezon desteği aranır. */
export function guvenDuzeyi(zBil, etkinDakika, metrikAdet, enCok = 3) {
  const a = Math.abs(zBil);
  let g = 0;
  if (a >= 1.5 && etkinDakika >= 1800 && metrikAdet >= 2) g = 3;
  else if (a >= 1.8 && etkinDakika >= 2400 && metrikAdet === 1) g = 3;
  else if (a >= 1.0 && etkinDakika >= 900) g = 2;
  else if (a >= 0.7 && etkinDakika >= 540) g = 1;
  return Math.min(g, enCok);
}

/**
 * @param r      reyting sonucu (`oyuncuReyting` çıktısı: durum, mevkiGrubu, zler, etkinDakika)
 * @param p90    seçilen sezonların toplam 90 dakika değerleri (metrik → sayı | null)
 * @param ref    referans (`referansKur` çıktısı): mevki ortalaması için
 * @param oyun   { habits: sayı[] (indeksler), prof: {basis, habits, hc}|null }
 * @param esit   dökümdeki `esit` ({habitKeys, habitConflicts, habitMax})
 */
export function aliskanlikAdaylari({ r, p90, ref, oyun, esit }) {
  const bos = { adaylar: [], celisenMevcut: [], not: null };
  if (!r || r.durum !== 'tamam' || !r.zler) return { ...bos, not: 'veri-yetersiz' };
  const anahtarlar = esit?.habitKeys ?? [];
  const mevcut = new Set((oyun?.habits ?? []).map((i) => anahtarlar[i]).filter(Boolean));
  const catisma = (esit?.habitConflicts ?? []).map(([a, b]) => [a, b]);
  const cakisir = (k) => catisma.some(([a, b]) => (a === k && mevcut.has(b)) || (b === k && mevcut.has(a)));
  const kaynak = oyun?.prof?.basis ?? null; // 'editor' | 'cited' | 'stats' | null (tohumdan üretilmiş model tahmini)
  const kaynakli = kaynak === 'editor' || kaynak === 'cited';
  const grup = r.mevkiGrubu ?? r.grup;
  const max = esit?.habitMax ?? 4;
  const adaylar = [];
  const celisen = [];
  for (const kural of KURALLAR) {
    if (!kural.gruplar.includes(grup)) continue;
    let top = 0;
    let wt = 0;
    const kanit = [];
    for (const [metrik, w] of kural.metrikler) {
      const zz = r.zler[metrik];
      if (typeof zz !== 'number') continue; // veri yok: sıfır sayılmaz
      top += w * kural.yon * zz;
      wt += w;
      kanit.push({ metrik, z: zz, deger90: p90?.[metrik] ?? null, mevkiOrtalamasi: ref?.grup?.[grup]?.[metrik]?.ort !== undefined ? Number(ref.grup[grup][metrik].ort.toFixed(3)) : null });
    }
    if (wt === 0) continue;
    const zBil = top / wt;
    const guven = guvenDuzeyi(zBil, r.etkinDakika ?? 0, kanit.length, kural.enCokGuven ?? 3);
    const varMi = mevcut.has(kural.k);
    if (varMi && zBil <= -0.7) { celisen.push({ k: kural.k, ad: kural.ad, z: Number(zBil.toFixed(2)), kanit, kaynak }); continue; } // mevcut etiketi API desteklemiyor
    if (guven === 0 || zBil <= 0) continue;
    let uyum = varMi ? 'uyumlu' : cakisir(kural.k) ? 'celisir' : 'yeni';
    let uygulanir = false;
    let neden = null;
    if (uyum !== 'yeni') neden = uyum === 'uyumlu' ? 'zaten-var' : 'mevcut-aliskanlikla-celisir';
    else if (kaynakli) neden = 'editor-ya-da-atifli-etiket';
    else if (guven < 3) neden = 'guven-yeterli-degil';
    else if (mevcut.size >= max) neden = 'alisanlik-siniri-dolu';
    else uygulanir = true;
    adaylar.push({ k: kural.k, ad: kural.ad, z: Number(zBil.toFixed(2)), guven, uyum, kaynak, uygulanir, neden, dayanak: kural.not, kanit });
  }
  adaylar.sort((a, b) => b.guven - a.guven || b.z - a.z);
  return { adaylar, celisenMevcut: celisen, not: null };
}
