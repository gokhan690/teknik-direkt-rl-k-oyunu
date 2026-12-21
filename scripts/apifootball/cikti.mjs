// `rate`, `pilot`, `report` komutları: ham veriden aday katman, değer girdileri, pilot karşılaştırma ve teslim tablosu.
// Çıktıların hepsi Git dışı klasöre yazılır. Pakete yazan hiçbir komut YOKTUR (lisans netleşmeden yasak).

import { Depo, Kota } from './depo.mjs';
import { ligKesfet } from './planlayici.mjs';
import { apiYukle } from './eslestir.mjs';
import { gorunenAd } from './isim-paketi.mjs';
import { csvYaz } from './metin.mjs';
// Toplama modülü yalnız teslim tablosunun kota/kuyruk satırları için gerekir; yüklenemezse (ya da bağımsız çalışmada) `match`/`rate`/rapor yine çalışır.
const durumOzeti = (await import('./calistir.mjs').catch(() => ({}))).durumOzeti ?? null;
import { caHam, caHesapla, degerMaasTahmini } from './deger-tahmin.mjs';
import { aliskanlikAdaylari } from './aliskanlik.mjs';
import {
  AYAR, ATTR_KEYS, GIZLI_GORUNUM, KOKEN, bedelAyikla, bedelTuru, dagilimKur, degerGirdisi, dolulukAyarla, grupOf, hamSayilar, kokenSayilari, oranlar, oyuncuReyting, ozellikSayilari, paOnerisi, referansKur, topla,
} from './reyting.mjs';
import { SERT_DAKIKA, SERT_GUNLUK, atomikYaz, jsonOku, ortalama, veriKlasoru, yol } from './ortak.mjs';
import { ULKE_ADI, ligSinifi, ulkeSade } from './ulkeler.mjs';
import { sapmaTablosu } from './sapma.mjs';
import { takimFaktoru } from './taban.mjs';
import { dolulukSayaci, dolulukYaz } from './doluluk.mjs';
import { kanitKaynaklariKur, kulupKanitiDegerlendir, sayfaToplayici } from './kulup-kaniti.mjs';
import { kadroKaynaklariKur, oyuncuKadroDurumu } from './kadro-durumu.mjs';
import { ayniVektorKararla, kaynakKisaltma, kayitOzeti, mukerrerDenetimiKur, mukerrerDenetimiYaz } from './mukerrer.mjs';
import { KURGUSAL_COZUCU } from './isim-coz.mjs';
import { cozucuAl, kulupGoster } from './gosterim-ad.mjs';

const UYARI = 'YALNIZ YEREL GELİŞTİRME VE DEĞERLENDİRME. API verisinden türetilmiştir; lisans izni netleşmeden oyun paketine, GitHub\'a ya da yayımlanan pakete EKLENMEZ. PA bu dosyada yoktur.';

const n0dakika = (s) => Number(s.games?.minutes ?? 0);

/**
 * Kıta kupası (UEFA kulüp yarışmaları): kimlik ve sınıf ADLA bulunmaz. Kaynaklar: `ligler.json avrupaKupalari.kupalar[]` (`id`, `sinif` KA/KB/KC;
 * `dogrula` komutu ad kullanmadan, katılan oyun kulüplerinin ortalama itibarıyla yazar) ve elle `kita-ligleri.json` ({"<kimlik>": "KA"|"KB"|"KC"}; önceliklidir).
 * Sınıfı bilinmeyen bir kıta kupası satırı "bilinmeyen düzey" sayılır: o dakikalardan aday ÜRETİLMEZ, raporda işaretlenir; sınıf adından tahmin edilmez.
 */
export function kitaHaritasi(depo, klasor) {
  const m = new Map(); // kimlik → sınıf | null (kupa biliniyor, sınıfı bilinmiyor)
  const kupalar = depo.ligler?.()?.avrupaKupalari?.kupalar ?? [];
  for (const c of kupalar) {
    const id = c.id ?? c.apiId;
    if (!Number.isInteger(id)) continue;
    m.set(id, ['KA', 'KB', 'KC'].includes(c.sinif) ? c.sinif : null);
  }
  const elle = jsonOku(yol(klasor, 'kita-ligleri.json'), {});
  for (const [id, sn] of Object.entries(elle ?? {})) if (['KA', 'KB', 'KC'].includes(sn)) m.set(Number(id), sn);
  return m;
}

/** Bir istatistik satırının yarışma türü ve sınıfı: tam lig → ulusal sınıf; kıta kupası → KA/KB/KC (bilinmiyorsa `sinif: null`, tur 'kita'); öbürü 'diger' (aşağıda `yarismaTuru` ile ayrılır). */
export function satirSinifi(lig, ligBilgi, kita) {
  const lb = ligBilgi.get(lig?.id);
  if (lb) return { tur: 'lig', sinif: lb.sinif };
  if (kita.has(lig?.id)) return { tur: 'kita', sinif: kita.get(lig.id) };
  return { tur: 'diger', sinif: null };
}

/** İngilizce ortak ad "friendl" (Friendlies / Club Friendlies): özel ad değildir. Ayrıca çalışma zamanında yazılan `hazirlik-ligleri.json` ([kimlik,…]) ve `leagues` verisindeki tür kullanılır. */
const HAZIRLIK_ORTUSU = /friendl/i;
const ULKE_ADLARI = new Set(Object.values(ULKE_ADI).map((a) => ulkeSade(a)));
const YAS_TAKIMI = /\bu-?(1[5-9]|2[0-3])\b/i;

/**
 * Yarışma türü (veriyle; ad yalnız son çare): 'hazirlik' (hazırlık maçı), 'milli' (milli takım ya da "World" yarışması), 'lig', 'kita', 'diger' (ulusal kupa ya da kapsam dışı lig).
 * `lig`/`takim`: istatistik satırındaki nesneler; `ek`: { hazirlikIds:Set, ligTur:Map(id→{type,name,country}) }.
 */
export function yarismaTuru(lig, takim, ligBilgi, kita, ek = {}) {
  if (ligBilgi.has(lig?.id)) return 'lig';
  if (kita.has(lig?.id)) return 'kita';
  const kay = ek.ligTur?.get(lig?.id);
  if (ek.hazirlikIds?.has(lig?.id) || HAZIRLIK_ORTUSU.test(String(lig?.name ?? '')) || (kay && HAZIRLIK_ORTUSU.test(String(kay.name ?? '')))) return 'hazirlik';
  const tAd = ulkeSade(takim?.name);
  if (ULKE_ADLARI.has(tAd) || YAS_TAKIMI.test(String(takim?.name ?? '')) || lig?.country === 'World') return 'milli';
  return 'diger';
}

/**
 * 'Cup' belirleyen YALNIZ genel (özel ad olmayan) sözcükler: tür verisi (`leagues` uç noktasındaki `type`) YOKSA son çare. Bu yolla bulunan satır "ad ile tahmin" etiketlenir.
 * "League/Liga" gibi lig sözcükleri ve özel adlar burada yoktur; ad bir lig kanıtı sayılmaz, yalnız kupa tahminini destekler.
 */
const KUPA_ORTAK_SOZCUK = /\b(cup|coupe|copa|coppa|pokal|beker|kupa|kupasi|taca|ta[cç]a|shield|trophy|troph[eé]e|trofeo|supercopa|supercoppa|supercup)\b/i;

/**
 * Pakette olmayan, kıta kupası olmayan bir yarışmanın TÜRÜ. Öncelik: (1) `leagues` verisindeki `type` ('League' | 'Cup'; kaynak 'veri');
 * (2) tür verisi yoksa genel kupa sözcüğü ('Cup'; kaynak 'ad' = "ad ile tahmin"); (3) hiçbiri: 'bilinmiyor' (kaynak 'yok').
 * Dönüş: { tip: 'League'|'Cup'|'bilinmiyor', kaynak: 'veri'|'ad'|'yok' }.
 */
export function yarismaTipi(lig, ek = {}) {
  const kay = ek.ligTur?.get(lig?.id);
  if (kay?.type === 'League' || kay?.type === 'Cup') return { tip: kay.type, kaynak: 'veri' };
  if (KUPA_ORTAK_SOZCUK.test(String(lig?.name ?? '')) || KUPA_ORTAK_SOZCUK.test(String(kay?.name ?? ''))) return { tip: 'Cup', kaynak: 'ad' };
  return { tip: 'bilinmiyor', kaynak: 'yok' };
}

/**
 * İstatistik parmak izi: YALNIZ sayım alanları. `games.rating` (ondalık, kopyada 7.3 / 7.29 gibi oynayabilir), `position`, `number`, `captain`, yüzde ve `accuracy` alanları
 * parmak izine GİRMEZ; yoksa aynı satırın küçük farklı kopyası (gerçek pilotta aynı 1324 dk / 15 maç) "özdeş değil" sayılıp çift sayılıyordu.
 */
export const SAYIM_ALT_ALANLAR = [
  ['games', ['minutes', 'appearences', 'lineups']], ['substitutes', ['in', 'out', 'bench']], ['goals', ['total', 'assists', 'conceded', 'saves']], ['shots', ['total', 'on']],
  ['passes', ['total', 'key']], ['tackles', ['total', 'blocks', 'interceptions']], ['duels', ['total', 'won']], ['dribbles', ['attempts', 'success', 'past']],
  ['fouls', ['drawn', 'committed']], ['cards', ['yellow', 'yellowred', 'red']], ['penalty', ['won', 'commited', 'scored', 'missed', 'saved']],
];
export const parmakIzi = (s) => JSON.stringify(SAYIM_ALT_ALANLAR.map(([a, alt]) => alt.map((k) => s[a]?.[k] ?? null)));
const ulkeSinifiAltSinir = (ulke) => {
  const ad = Object.values(ULKE_ADI).find((a) => ulkeSade(a) === ulkeSade(ulke));
  if (!ad) return 'E';
  const s1 = ligSinifi(ad, 1);
  const s2 = ligSinifi(ad, 2);
  return s1 > s2 ? s1 : s2; // 'A'<'B'<…: kademesi bilinmeyen lig için daha düşük sınıf (muhafazakâr)
};

/** Takım istatistiklerinden (teams/statistics) takım gücü: `${takim}|${sezon}|${lig}` → { oynanan, atilan, yenilen }. Veri yoksa boş harita. */
export function takimGucuYukle(depo) {
  const m = new Map();
  for (const kay of depo.hamHepsi('teams/statistics')) {
    const x = kay.response;
    if (!x || Array.isArray(x)) continue;
    const oynanan = Number(x.fixtures?.played?.total);
    const atilan = Number(x.goals?.for?.total?.total);
    const yenilen = Number(x.goals?.against?.total?.total);
    const takim = x.team?.id ?? kay.istek?.params?.team;
    const sezon = x.league?.season ?? kay.istek?.params?.season;
    const lig = x.league?.id ?? kay.istek?.params?.league;
    if (!takim || !sezon || !(oynanan >= 5) || !Number.isFinite(atilan) || !Number.isFinite(yenilen)) continue;
    m.set(`${takim}|${sezon}|${lig}`, { oynanan, atilan, yenilen });
  }
  return m;
}

/**
 * Ham API verisinden oyuncu → sezon kayıtları. Önce HER oyuncu için tekilleştirme (aynı satır birden çok takım sorgusundan gelir):
 *  - kanonik anahtar = oyuncu + sezon + takım + lig; aynı anahtar → biri sayılır (en çok dakikalı, eşitse en yeni alınan);
 *  - aynı oyuncu + sezon + lig + ÖZDEŞ istatistik vektörü + farklı takım + ≥ 90 dakika → "şüpheli kopya": dakika TEK kez sayılır; doğru kulüp KANITLA belirlenir
 *    (`kulup-kaniti.mjs`: kadro, transfer tarihi, takım geçmişi, takım-lig üyeliği; kayıt alınma tarihi ve takım kimliği kanıt DEĞİLDİR). Kanıt tek kulübü gösteriyorsa o tutulur ve gerekçe
 *    `denetim.supheli[].kanit`ta yazılır; çelişki ya da kanıt yoksa satır HİÇBİR takıma yazılmaz ("kulüp belirsiz": `denetim.belirsiz`, takım gücü düzeltmesi nötr).
 *    Gerçek sezon içi transfer farklı istatistik taşır, bu yüzden korunur;
 *  - hazırlık maçı, milli takım satırı: ana hesaptan çıkar (`hazirlikDahil` ile hazırlık eklenebilir), dakikaları denetimde görünür.
 * Özdeş vektör (parmak izi = yalnız sayım alanları): aynı oyuncu + FARKLI sezon/yarışma de kopya sayılır (2b adımı, `mukerrer.mjs`): dakika tek kez, gerçek kayıt yarışma türü makullüğü + kanıtla; belirsizse işaretli.
 * Sınıf: tam lig satırı ulusal sınıf; kıta kupası KA/KB/KC; kapsam dışı yarışma TÜRÜ VERİDEN (`leagues.type`): League → ülkeden muhafazakâr lig sınıfı, Cup → kupa (aynı takımın lig sınıfı), tür yok →
 * genel kupa sözcüğü varsa kupa ("ad ile tahmin") yoksa 'bilinmiyor' (kupa ağırlığı, lig DEĞİL, raporlanır; `lig-turleri` komutu tek sorguyla doldurur).
 * Dönüş: { oyuncular: Map(id → { id, ad, dogum, uyruk, kayitlar: Map, kitaBilinmeyenDk, denetim }), sezonBitis, ligBilgi, kita, takimAdlari, kulupTakimlari, doluluk (alan doluluğu özeti, ad içermez) }.
 */
export function kayitlariYukle(depo, ligler, { klasor = depo.klasor, hazirlikDahil = false } = {}) {
  const ligBilgi = new Map();
  for (const [ulke, v] of Object.entries(ligler.ulkeler)) {
    for (const [k, id] of Object.entries(v.kademe)) {
      const ad = v.adaylar.find((a) => a.id === id);
      ligBilgi.set(id, { ulke, kademe: Number(k), sinif: ligSinifi(ulke, Number(k)), sezonlar: ad?.sezonlar ?? [] });
    }
  }
  const kita = kitaHaritasi(depo, klasor);
  const ek = { hazirlikIds: new Set((jsonOku(yol(klasor, 'hazirlik-ligleri.json'), []) ?? []).map(Number)), ligTur: new Map() };
  for (const kay of depo.hamHepsi('leagues')) for (const x of kay.response ?? []) if (x.league?.id) ek.ligTur.set(x.league.id, { type: x.league.type, name: x.league.name, country: x.country?.name });
  const takimGucu = takimGucuYukle(depo);
  const takimGucuDuz = takimGucu; // mukerrer denetimi: takımın o lig-sezondaki oynadığı maç sayısı (oyuncu maçı bunu aşamaz)
  const tipBilgi = (s) => {
    const id = s.league?.id;
    if (ligBilgi.has(id)) return { tip: 'League', kaynak: 'paket', ligBenzeri: true, kupaBenzeri: false };
    if (kita.has(id)) return { tip: 'Cup', kaynak: 'kita', ligBenzeri: false, kupaBenzeri: true };
    const y = yarismaTipi(s.league, ek);
    return { tip: y.tip, kaynak: y.kaynak, ligBenzeri: y.tip === 'League', kupaBenzeri: y.tip === 'Cup' };
  };
  const mukerrerGruplar = []; // denetim dosyası (rapor/mukerrer-denetim.json): özdeş vektörlü her şüpheli grup, ham kayıtlar yan yana
  const takimAdlari = new Map();
  const oyuncular = new Map();
  const sezonBitis = {};
  const denetimYeni = () => ({ tekrar: [], supheli: [], hazirlik: [], milli: [], hazirlikDk: 0, hazirlikSatir: 0, disiDk: 0, disiSatir: 0, tekrarDk: 0, supheliDk: 0, belirsiz: [], belirsizDk: 0, mukerrer: [], mukerrerDk: 0, mukerrerBelirsiz: [], mukerrerBelirsizDk: 0, onceDk: 0, sonraDk: 0, dakikaSupheli: [] });
  // 1) Tekilleştirme için ham girdiler (dosya adı sırasıyla; aynı anahtarda en çok dakika, eşitse en yeni `alindi`).
  const secili = new Map(); // `${oyuncu}|${sezon}|${takim}|${lig}` → {s, alindi, id}
  const tumKopyaIzi = new Map(); // aynı anahtarın görüldüğü sayı
  const kaynakIzi = new Map(); // kanonik anahtar → bu satırın geldiği sorgular (ham dosya izi; denetim dosyası için)
  const sayfaT = sayfaToplayici();
  for (const kay of depo.hamHepsi('players')) {
    sayfaT.ekle(kay);
    for (const x of kay.response ?? []) {
      const id = x.player?.id;
      if (!id) continue;
      const o = oyuncular.get(id) ?? { id, ad: null, first: null, last: null, dogum: null, uyruk: null, mevki: null, kayitlar: new Map(), kitaBilinmeyenDk: 0, denetim: denetimYeni() };
      if (x.player.birth?.date) o.dogum = x.player.birth.date;
      if (x.player.nationality) o.uyruk = x.player.nationality;
      o.ad = x.player.name ?? o.ad ?? (`${x.player.firstname ?? ''} ${x.player.lastname ?? ''}`.trim() || null);
      o.first = x.player.firstname ?? o.first ?? null; // raporlarda tam görünen ad için (kısaltmalı `name` yerine)
      o.last = x.player.lastname ?? o.last ?? null;
      oyuncular.set(id, o);
      for (const s of x.statistics ?? []) {
        const sezon = s.league?.season;
        if (typeof sezon !== 'number') continue;
        const lb = ligBilgi.get(s.league?.id);
        const bitis = lb?.sezonlar.find((q) => q.yil === sezon)?.bitis ?? null;
        if (bitis) sezonBitis[sezon] = !sezonBitis[sezon] || bitis > sezonBitis[sezon] ? bitis : sezonBitis[sezon];
        if (s.team?.id && s.team?.name) takimAdlari.set(s.team.id, s.team.name);
        const dk = n0dakika(s);
        o.mevki = s.games?.position ?? o.mevki;
        o.denetim.onceDk += dk;
        if (!(dk > 0)) continue; // 0 dakikalı / dakikası boş satırlar atlanır
        const a = `${id}|${sezon}|${s.team?.id}|${s.league?.id}`;
        tumKopyaIzi.set(a, (tumKopyaIzi.get(a) ?? 0) + 1);
        { const ki = kaynakIzi.get(a) ?? []; const q = kaynakKisaltma(kay); if (ki.length < 8 && !ki.includes(q)) ki.push(q); kaynakIzi.set(a, ki); }
        const eski = secili.get(a);
        if (!eski) { secili.set(a, { s, alindi: kay.alindi ?? '', id }); continue; }
        // Aynı kanonik anahtar: başka takım/lig sorgusundan tekrar gelmiş.
        const yeniDk = dk;
        const eskiDk = n0dakika(eski.s);
        // Aynı anahtar (aynı takım): en çok dakika; eşitlikte en yeni alınan; o da eşitse içerik sırası. Diske yazılma sırasına bağlı değildir.
        const yeniDaha = yeniDk > eskiDk || (yeniDk === eskiDk && (String(kay.alindi ?? '') > String(eski.alindi) || (String(kay.alindi ?? '') === String(eski.alindi) && parmakIzi(s) > parmakIzi(eski.s))));
        o.denetim.tekrar.push({ sezon, ligId: s.league?.id, takimId: s.team?.id, dakika: Math.min(yeniDk, eskiDk), ayniVektor: parmakIzi(s) === parmakIzi(eski.s) });
        o.denetim.tekrarDk += Math.min(yeniDk, eskiDk);
        if (yeniDaha) secili.set(a, { s, alindi: kay.alindi ?? '', id });
      }
    }
  }
  // 2) Şüpheli kopya: aynı oyuncu + sezon + lig + özdeş vektör, farklı takım. Doğru kulüp KANITLA belirlenir (kulup-kaniti.mjs); kanıt yoksa/çelişiyorsa satır hiçbir takıma yazılmaz.
  const vektorGrubu = new Map();
  for (const [a, v] of secili) {
    const [id, sezon, , ligId] = a.split('|');
    const dk = n0dakika(v.s);
    if (dk < 90) continue;
    const g = `${id}|${sezon}|${ligId}|${parmakIzi(v.s)}`;
    if (!vektorGrubu.has(g)) vektorGrubu.set(g, []);
    vektorGrubu.get(g).push(a);
  }
  const kopyaAnahtarlari = new Set();
  for (const liste of vektorGrubu.values()) if (liste.length >= 2) for (const a of liste) kopyaAnahtarlari.add(a);
  // Süreklilik kanıtı için: oyuncunun şüpheli olmayan satırlarındaki sezon → takımlar.
  const sezonTakim = new Map(); // oyuncu → Map(sezon → Set(takım))
  for (const [a, v] of secili) {
    if (kopyaAnahtarlari.has(a)) continue;
    const t = v.s.team?.id;
    if (!t) continue;
    const m = sezonTakim.get(v.id) ?? new Map();
    const k = m.get(v.s.league?.season) ?? new Set();
    k.add(t);
    m.set(v.s.league?.season, k);
    sezonTakim.set(v.id, m);
  }
  const atilan = new Set();
  let kanitKaynagi = null; // tembel: yalnız şüpheli grup varsa kurulur
  const ad = (x) => x?.name ?? x?.id ?? null;
  for (const [, liste] of [...vektorGrubu.entries()].sort((p, q) => (p[0] < q[0] ? -1 : p[0] > q[0] ? 1 : 0))) {
    if (liste.length < 2) continue;
    const girdi = liste.map((a) => ({ a, v: secili.get(a), takim: Number(a.split('|')[2]) })).sort((p, q) => p.takim - q.takim);
    const o = oyuncular.get(girdi[0].v.id);
    const sezon = girdi[0].v.s.league?.season;
    const ligId = girdi[0].v.s.league?.id;
    const komsu = new Set();
    for (const y of [sezon - 1, sezon + 1]) for (const t of sezonTakim.get(girdi[0].v.id)?.get(y) ?? []) komsu.add(t);
    kanitKaynagi ??= kanitKaynaklariKur(depo, sayfaT.tamla());
    const k = kulupKanitiDegerlendir({ oyuncu: girdi[0].v.id, sezon, lig: ligId, adaylar: girdi.map((x) => x.takim), komsuTakimlar: komsu }, kanitKaynagi);
    const adaylarAd = girdi.map((x) => ad(x.v.s.team));
    const dk = n0dakika(girdi[0].v.s);
    const grupAyrinti = (tutulanA) => girdi.map((x) => ({ ...kayitOzeti({ a: x.a, id: x.v.id, s: x.v.s, sezon, ligId, takim: x.takim, ...(() => { const b = tipBilgi(x.v.s); return { tip: b.tip, tipKaynak: b.kaynak }; })(), kaynaklar: kaynakIzi.get(x.a), alindi: x.v.alindi }, parmakIzi(x.v.s)), tutuldu: x.a === tutulanA, sebep: x.a === tutulanA ? 'tutuldu' : 'ayni-lig-farkli-takim-kopyasi', kanit: x.a === tutulanA || tutulanA === null ? k.kanit : [] }));
    if (k.karar === 'secildi') {
      const tut = girdi.find((x) => x.takim === k.takim);
      mukerrerGruplar.push({ oyuncu: girdi[0].v.id, tur: 'ayni-lig-farkli-takim', karar: 'secildi', belirsizTur: null, gerekce: [`takım kanıtla seçildi (${k.neden})`], sayilanDk: dk, atilanDk: girdi.reduce((a, x) => a + (x === tut ? 0 : n0dakika(x.v.s)), 0), kayitlar: grupAyrinti(tut.a) });
      for (const x of girdi) {
        if (x === tut) continue;
        atilan.add(x.a);
        o.denetim.supheli.push({ sezon, ligId, dakika: n0dakika(x.v.s), karar: 'secildi', neden: k.neden, kanit: k.kanit, sayilanTakim: ad(tut.v.s.team), atilanTakim: ad(x.v.s.team) });
        o.denetim.supheliDk += n0dakika(x.v.s);
      }
    } else {
      const temsil = girdi[0]; // dakikası tek kez sayılan kayıt; takım kimliği ATANMAZ
      mukerrerGruplar.push({ oyuncu: girdi[0].v.id, tur: 'ayni-lig-farkli-takim', karar: 'belirsiz', belirsizTur: 'kulup', gerekce: [`kulüp kanıtla belirlenemedi (${k.neden}); dakika tek kez sayıldı, takıma yazılmadı`], sayilanDk: dk, atilanDk: girdi.slice(1).reduce((a, x) => a + n0dakika(x.v.s), 0), kayitlar: grupAyrinti(temsil.a) });
      secili.set(temsil.a, { ...temsil.v, belirsiz: { adaylar: girdi.map((x) => x.takim), neden: k.neden } });
      for (const x of girdi.slice(1)) {
        atilan.add(x.a);
        o.denetim.supheli.push({ sezon, ligId, dakika: n0dakika(x.v.s), karar: 'belirsiz', neden: k.neden, kanit: k.kanit, sayilanTakim: `kulüp belirsiz (${adaylarAd.join(' / ')})`, atilanTakim: ad(x.v.s.team) });
        o.denetim.supheliDk += n0dakika(x.v.s);
      }
      o.denetim.belirsiz.push({ sezon, ligId, dakika: dk, adaylar: girdi.map((x) => ({ takimId: x.takim, ad: ad(x.v.s.team) })), neden: k.neden, kanit: k.kanit });
      o.denetim.belirsizDk += dk;
    }
  }
  // 2b) Özdeş vektör FARKLI sezon ya da FARKLI yarışmada (aynı oyuncu): dakika TEK kez sayılır; gerçek kayıt yarışma türü makullüğü + kanıtla seçilir, karar mukerrerGruplar'a yazılır.
  {
    const vektor2 = new Map(); // `${oyuncu}|${parmak}` → [kanonik anahtar]
    for (const [a, v] of secili) {
      if (atilan.has(a) || n0dakika(v.s) < 90) continue;
      const t0 = yarismaTuru(v.s.league, v.s.team, ligBilgi, kita, ek);
      if (t0 === 'hazirlik' || t0 === 'milli') continue;
      const g = `${v.id}|${parmakIzi(v.s)}`;
      if (!vektor2.has(g)) vektor2.set(g, []);
      vektor2.get(g).push(a);
    }
    for (const [, liste] of [...vektor2.entries()].sort((p, q) => (p[0] < q[0] ? -1 : p[0] > q[0] ? 1 : 0))) {
      if (liste.length < 2) continue;
      const girdiler = liste.map((a) => { const v = secili.get(a); const b = tipBilgi(v.s); return { a, id: v.id, s: v.s, sezon: v.s.league.season, ligId: v.s.league.id, takim: v.s.team?.id ?? 0, tip: b.tip, tipKaynak: b.kaynak, ligBenzeri: b.ligBenzeri, kupaBenzeri: b.kupaBenzeri, kaynaklar: kaynakIzi.get(a) ?? [], alindi: secili.get(a).alindi };
      });
      const o = oyuncular.get(girdiler[0].id);
      kanitKaynagi ??= kanitKaynaklariKur(depo, sayfaT.tamla());
      const r = ayniVektorKararla(girdiler, { takimGucu: takimGucuDuz, dogumYili: Number(String(o.dogum ?? '').slice(0, 4)) || null, kanit: () => kanitKaynagi });
      const sayilanDk = n0dakika(r.tutulan.s);
      let atilanDk = 0;
      for (const x of r.atilan) { atilan.add(x.g.a); const d = n0dakika(x.g.s); atilanDk += d; o.denetim.mukerrer.push({ sezon: x.g.sezon, ligId: x.g.ligId, takimId: x.g.takim || null, dakika: d, sebep: x.sebep, tutulanSezon: r.tutulan.sezon, tutulanLigId: r.tutulan.ligId }); }
      o.denetim.mukerrerDk += atilanDk;
      if (r.belirsiz) {
        secili.set(r.tutulan.a, { ...secili.get(r.tutulan.a), mukerrerBelirsiz: { tur: r.belirsizTur } });
        o.denetim.mukerrerBelirsiz.push({ tur: r.belirsizTur, sezon: r.tutulan.sezon, ligId: r.tutulan.ligId, dakika: sayilanDk, adaylar: girdiler.map((x) => ({ sezon: x.sezon, ligId: x.ligId, takimId: x.takim || null })) });
        o.denetim.mukerrerBelirsizDk += sayilanDk;
      }
      mukerrerGruplar.push({
        oyuncu: o.id, tur: r.tur, karar: r.belirsiz ? 'belirsiz' : 'secildi', belirsizTur: r.belirsizTur, gerekce: r.gerekce, sayilanDk, atilanDk,
        kayitlar: girdiler.map((g) => ({ ...kayitOzeti(g, parmakIzi(g.s)), tutuldu: g === r.tutulan, sebep: g === r.tutulan ? (r.belirsiz ? 'tutuldu-belirsiz' : 'tutuldu') : (r.atilan.find((x) => x.g === g)?.sebep ?? 'kopya'), kanit: r.kanit.get(g.a)?.notlar ?? [] })),
      });
    }
  }
  // 3) Satırları sınıflandır, hazırlık / milli takım ayıkla, kayıtları kur.
  const dolulukS = dolulukSayaci();
  const bilinmeyenYarisma = new Map(); // tür verisi olmayan yarışmalar (kimlik → satır/dakika/oyuncu): tür verisi gelince lig/kupa olarak kesinleşir
  const kulupTakimlari = new Set();
  for (const v of secili.values()) if (ligBilgi.has(v.s.league?.id) && v.s.team?.id) kulupTakimlari.add(v.s.team.id);
  for (const kay of depo.hamHepsi('teams')) for (const x of kay.response ?? []) if (x.team?.id) kulupTakimlari.add(x.team.id);
  const lizeSahip = new Set(); // `${oyuncu}|${sezon}|${takim}`: o takımla ulusal lig satırı var
  for (const [a, v] of secili) if (!atilan.has(a) && !v.belirsiz && ligBilgi.has(v.s.league?.id)) lizeSahip.add(`${v.id}|${v.s.league?.season}|${v.s.team?.id}`);
  for (const [a, v] of secili) {
    if (atilan.has(a)) continue;
    const { id } = v;
    // Kulüp belirsiz satır: dakikası tek kez sayılır ama HİÇBİR takıma yazılmaz (takım kimliği/adı yok, takım gücü düzeltmesi nötr).
    const s = v.belirsiz ? { ...v.s, team: { id: null, name: null } } : v.s;
    const o = oyuncular.get(id);
    const sezon = s.league.season;
    const dk = n0dakika(s);
    const tur0 = yarismaTuru(s.league, s.team, ligBilgi, kita, ek);
    if (tur0 === 'hazirlik' && !hazirlikDahil) { o.denetim.hazirlikDk += dk; o.denetim.hazirlikSatir += 1; o.denetim.hazirlik.push({ sezon, takim: s.team?.name ?? null, dakika: dk }); continue; }
    if (tur0 === 'milli') { o.denetim.disiDk += dk; o.denetim.disiSatir += 1; o.denetim.milli.push({ sezon, takim: s.team?.name ?? null, dakika: dk }); continue; }
    let tur = tur0;
    let sinif = null;
    let sinifYedek = null;
    const tb = tipBilgi(s);
    if (tb.tip === 'bilinmiyor' && tur0 === 'diger') {
      const bu = bilinmeyenYarisma.get(s.league?.id) ?? { ligId: s.league?.id, ulke: s.league?.country ?? null, satir: 0, dakika: 0, oyuncu: new Set() };
      bu.satir += 1; bu.dakika += dk; bu.oyuncu.add(id);
      bilinmeyenYarisma.set(s.league?.id, bu);
    }
    if (tur0 === 'lig') sinif = ligBilgi.get(s.league.id).sinif;
    else if (tur0 === 'kita') {
      sinif = kita.get(s.league.id);
      if (sinif === null || sinif === undefined) { o.kitaBilinmeyenDk = (o.kitaBilinmeyenDk ?? 0) + dk; o.denetim.sonraDk += 0; continue; } // bilinmeyen düzey: hesaba girmez, raporda işaretlenir
    } else if (tur0 === 'diger') {
      // Pakette olmayan, kıta kupası olmayan yarışma. Tür ADLA değil VERİYLE (leagues.type) belirlenir:
      //  - aynı takımın aynı sezon ulusal lig satırı var → ulusal kupa/süper kupa (kupa);
      //  - veri 'League' → kapsam dışı lig: ülkeden muhafazakâr sınıf;
      //  - veri 'Cup' (ya da tür verisi yokken genel kupa sözcüğü = "ad ile tahmin") → kupa;
      //  - tür bilinmiyor → LİG SAYILMAZ: kupa ağırlığı + muhafazakâr sınıf, `yarismaTipi: 'bilinmiyor'` ile işaretlenir ve raporlanır (tür verisini `lig-turleri` komutu tek sorguyla doldurur).
      if (lizeSahip.has(`${id}|${sezon}|${s.team?.id}`)) tur = 'kupa';
      else if (tb.tip === 'League') { tur = 'lig'; sinif = ulkeSinifiAltSinir(s.league?.country); }
      else tur = 'kupa';
      if (tur === 'kupa') sinifYedek = ulkeSinifiAltSinir(s.league?.country);
    }
    const gf = v.belirsiz ? null : (takimGucu.get(`${s.team?.id}|${sezon}|${s.league?.id}`) ?? [...takimGucu.entries()].find(([k]) => k.startsWith(`${s.team?.id}|${sezon}|`))?.[1]);
    const takimF = gf ? takimFaktoru(gf.atilan / gf.oynanan, gf.yenilen / gf.oynanan) : null;
    o.kayitlar.set(`${s.league?.id}|${sezon}|${v.belirsiz ? 'kulup-belirsiz' : s.team?.id}`, {
      sezon, ligId: s.league?.id, sinif, tur, grupApi: s.games?.position ?? null, ham: hamSayilar(s), takimAdi: s.team?.name ?? null, takimId: s.team?.id ?? null, ligAdi: s.league?.name ?? null, takimF,
      yarismaTipi: tb.tip, tipKaynak: tb.kaynak, sinifYedek,
      ...(v.belirsiz ? { kulupBelirsiz: true, adayTakimlar: v.belirsiz.adaylar } : {}),
      ...(v.mukerrerBelirsiz ? { mukerrerBelirsiz: v.mukerrerBelirsiz.tur } : {}),
    });
    dolulukS.ekle(s, { sinif: sinif ?? 'kupa', sezon });
    o.denetim.sonraDk += dk;
  }
  // 4) Kupa satırı sınıfı: aynı takımın aynı sezon lig satırı.
  for (const o of oyuncular.values()) {
    const kayit = [...o.kayitlar.values()];
    for (const k of kayit) {
      if (k.sinif !== null) continue;
      const ayniTakim = kayit.filter((q) => q.tur === 'lig' && q.sezon === k.sezon && q.takimId === k.takimId).sort((a, b) => b.ham.min - a.ham.min)[0];
      k.sinif = ayniTakim?.sinif ?? k.sinifYedek ?? 'E';
    }
    // Sezon dakikası imkânsız mı (> 5400)?
    const sez = new Map();
    for (const k of kayit) sez.set(k.sezon, (sez.get(k.sezon) ?? 0) + k.ham.min);
    for (const [y, d] of sez) if (d > AYAR.sezonDakikaUst) o.denetim.dakikaSupheli.push({ sezon: y, dakika: d });
  }
  // Takım adı: resmî liste (`teams`, `players/squads`) istatistik satırındaki adın önüne geçer.
  for (const tur of ['players/squads', 'teams']) for (const kay of depo.hamHepsi(tur)) for (const x of kay.response ?? []) if (x.team?.id && x.team?.name) takimAdlari.set(x.team.id, x.team.name);
  const bilinmeyen = [...bilinmeyenYarisma.values()].sort((x, y) => y.dakika - x.dakika || x.ligId - y.ligId).map((x) => ({ ligId: x.ligId, ulke: x.ulke, satir: x.satir, dakika: x.dakika, oyuncu: x.oyuncu.size }));
  return { oyuncular, sezonBitis, ligBilgi, kita, takimAdlari, kulupTakimlari, doluluk: dolulukS.ozetle(), mukerrerGruplar, bilinmeyenYarisma: bilinmeyen, ligTurVeri: ek.ligTur.size };
}

export function sakatliklariYukle(depo) {
  const sayac = new Map(); // `${oyuncu}|${sezon}` → Set(maç)
  const kapsam = new Set(); // `${lig}|${sezon}` verisi gelen
  for (const kay of depo.hamHepsi('injuries')) {
    const { league, season } = kay.istek.params;
    if ((kay.response ?? []).length > 0) kapsam.add(`${league}|${season}`);
    for (const x of kay.response ?? []) {
      const a = `${x.player?.id}|${x.league?.season ?? season}`;
      if (!sayac.has(a)) sayac.set(a, new Set());
      sayac.get(a).add(x.fixture?.id ?? x.fixture?.date ?? `${a}-${sayac.get(a).size}`);
    }
  }
  return { sayac, kapsam };
}

function transferleriYukle(depo, baslangicGun) {
  const m = new Map();
  for (const kay of depo.hamHepsi('transfers')) {
    for (const x of kay.response ?? []) {
      const id = x.player?.id;
      if (!id) continue;
      const l = m.get(id) ?? [];
      for (const t of x.transfers ?? []) {
        if (baslangicGun && t.date && t.date > baslangicGun) continue; // kariyer başlangıcından sonrası geçmişe uygulanmaz
        const b = bedelAyikla(t.type);
        l.push({ tarih: t.date ?? null, tur: t.type ?? null, bedelMetni: b.metin, bedelEUR: b.eur, bedelTuru: bedelTuru(t.type), giren: t.teams?.in?.name ?? null, cikan: t.teams?.out?.name ?? null });
      }
      m.set(id, l);
    }
  }
  return m;
}

/** Bir oyuncunun sezonlarını sınıfa göre parçalar (referans kurmak için): [{grup, sinif, oranlar}]. */
export function referansParcalari(kayitlar, startY) {
  const out = [];
  const sezonlar = new Map();
  for (const k of kayitlar) {
    if (k.sezon >= startY || k.tur === 'hazirlik') continue; // referans yalnız tamamlanmış sezonlardan
    const a = `${k.sezon}|${k.sinif}`;
    if (!sezonlar.has(a)) sezonlar.set(a, []);
    sezonlar.get(a).push(k);
  }
  for (const liste of sezonlar.values()) {
    const t = topla(liste.map((k) => k.ham));
    const ana = [...liste].sort((a, b) => b.ham.min - a.ham.min)[0];
    const grup = grupOf(ana.grupApi, null);
    const or = oranlar(t);
    if (grup && or) out.push({ grup, sinif: ana.sinif, oranlar: or, takimId: ana.takimId ?? null, sezon: ana.sezon }); // sezon: takım tempo vekili `takimId|sezon` anahtarıyla kurulur
  }
  return out;
}

export const KIP_TEMMUZ = 'temmuz-2026';
export const KIP_GUNCEL = 'guncel-2026-27';

/**
 * Reyting hesabı. `kip`:
 *  - `temmuz-2026` (varsayılan): kariyer başlangıcı 1 Temmuz 2026; 2026/27 ve sonrası HİÇ kullanılmaz; çıktı reyting-sonuc.json, aday-katman.json, deger-girdileri.json.
 *  - `guncel-2026-27`: 2026/27 (süren sezon) en az `AYAR.guncelMin` dakikayla kullanılır; çıktı reyting-sonuc-guncel.json.
 * Her sonuç satırı: reyting (adaylar, CA adayı), p90 (seçilen sezonların toplam 90 dakika değerleri; veri yoksa null), zler (mevki/sınıf içi z), istatistik (sezon satırları).
 */
export function reytingHesapla({ env = process.env, kip = KIP_TEMMUZ, hazirlikDahil = env.API_HAZIRLIK_DAHIL === '1' } = {}) {
  const klasor = veriKlasoru(env);
  const dok = jsonOku(yol(klasor, 'oyun-paketi.json'), null);
  const esleme = jsonOku(yol(klasor, 'esleme.json'), null);
  if (!dok || !esleme) throw new Error('oyun-paketi.json ve esleme.json gerekli: önce `npm run api:paket` ve `npm run api:match`.');
  const guncel = kip === KIP_GUNCEL;
  const depo = new Depo(klasor);
  const ligler = ligKesfet(depo, jsonOku(yol(klasor, 'ligler-elle.json'), {}));
  const { oyuncular: api, sezonBitis, takimAdlari, doluluk, mukerrerGruplar } = kayitlariYukle(depo, ligler, { klasor, hazirlikDahil });
  if (!guncel) mukerrerDenetimiYaz(mukerrerDenetimiKur(mukerrerGruplar, { uretim: new Date().toISOString() }), klasor); // özdeş satır denetimi (ad içermez; hiçbir ham dosya silinmez)
  // Alan doluluğu bu çalıştırmada indirilen GERÇEK veriden ölçülür; "seyrek mi" kararı (etkinKoken) bunu kullanır. Ölçüm yoksa temkinli yedek.
  dolulukAyarla(doluluk.olculdu ? { ...doluluk, tarih: new Date().toISOString() } : null);
  if (doluluk.olculdu) dolulukYaz({ ...doluluk, tarih: new Date().toISOString() }, klasor);
  const startY = dok.startYear;
  const baslangicTemmuz = new Date(Date.UTC(dok.startDay.year, dok.startDay.month - 1, dok.startDay.day));
  const baslangic = guncel ? new Date(Date.UTC(startY + 1, dok.startDay.month - 1, dok.startDay.day)) : baslangicTemmuz;
  const baslangicGun = baslangicTemmuz.toISOString().slice(0, 10);
  const suren = guncel ? { sezon: startY, enAz: AYAR.guncelMin } : null;

  // Referans: kullanılabilir (tamamlanmış) sezonlardaki oyuncu-sezon-sınıf parçaları.
  const kayitlar = [];
  for (const o of api.values()) kayitlar.push(...referansParcalari([...o.kayitlar.values()], startY));
  const ref = referansKur(kayitlar);
  const tumOyun = [];
  const oyunByKey = new Map();
  for (const n of dok.nations) for (const l of n.leagues) for (const c of l.clubs) for (const p of c.players) {
    const o = { ...p, kulup: c.name, kulupKey: c.key ?? null, ulke: n.code, tier: l.tier, sinif: ligSinifi(ULKE_ADI[n.code] ?? n.code, l.tier === 0 ? 1 : l.tier) };
    tumOyun.push(o);
    oyunByKey.set(p.key, o);
  }
  const dag = dagilimKur(tumOyun.map((o) => ({ line: o.line, bestPos: o.game?.bestPos ?? null, sinif: o.sinif, kulupKey: o.kulupKey ?? o.kulup, game: o.game })));
  const kulupApi = new Map((esleme.kulupler ?? []).map((k) => [k.oyunKulupKey ?? k.oyunKulup, k]));
  const kimlikTablo = jsonOku(yol(klasor, 'kimlik-tablosu.json'), null)?.kulupler ?? {}; // yerel, ADLI tablo: yalnız rapor için; katmana/ZIP'e girmez
  const sak = sakatliklariYukle(depo);
  const kadroKaynak = kadroKaynaklariKur(depo); // üç veri grubu ayrı: paket başlangıç kadrosu / API güncel kadrosu / geçmiş sezon satırları
  const transfer = transferleriYukle(depo, guncel ? null : baslangicGun);
  const esit = dok.esit ?? null;

  const sonuc = [];
  for (const e of esleme.oyuncular) {
    const g = oyunByKey.get(e.oyunKimlik);
    const a = api.get(e.apiId) ?? { kayitlar: new Map(), uyruk: null }; // istatistiği olmayan eşleşmiş oyuncu: 'yetersiz-veri', değişiklik yok
    if (!g) continue;
    const yas = g.born ? startY - g.born : 26;
    const sezonlar = {};
    for (const k of a.kayitlar.values()) {
      const ak = sak.kapsam.has(`${k.ligId}|${k.sezon}`);
      if (ak) sezonlar[k.sezon] = sak.sayac.get(`${e.apiId}|${k.sezon}`)?.size ?? 0;
    }
    const oyun = {
      line: g.line, bestPos: g.game?.bestPos ?? null, attrs: g.game?.attrs ?? null, ca: g.game?.ca ?? null, pa: g.game?.pa ?? null, profBasis: g.profBasis,
      givenAttrs: g.givenAttrs ?? [], imported: g.imported ?? [], olculenPaket: g.game?.olculenPaket ?? [], injuryProne: g.game?.injuryProne ?? null,
    };
    const tumKayit = [...a.kayitlar.values()];
    const r = oyuncuReyting({ kayitlar: tumKayit, yas, oyun, baslangic, sezonBitis, sakatlik: { sezonlar }, suren, denetim: a.denetim ?? null, hazirlikAgirlik: hazirlikDahil ? AYAR.hazirlikDahilAgirlik : 0 }, ref, dag);
    const kullanilan = tumKayit.filter((k) => (guncel ? k.sezon <= startY : k.sezon < startY));
    const yeni = esit && g.game?.attrs ? yeniDegerler({ g, r, esit }) : null;
    const kEsle = kulupApi.get(g.kulupKey ?? g.kulup) ?? null;
    const apiTakimlar = [...new Set(tumKayit.map((k) => k.takimAdi).filter(Boolean))];
    sonuc.push({
      oyunKimlik: e.oyunKimlik, apiId: e.apiId, eslesmeGuveni: e.guven ?? null, eslesmeGerekce: e.gerekce ?? null, apiGuncelTakim: e.apiGuncelTakim ?? null, ad: `${g.first} ${g.last}`, kulup: g.kulup, kulupKey: g.kulupKey, ulke: g.ulke, tier: g.tier, yas, uyruk: a.uyruk ?? null,
      kategori: g.game ? 'normal' : 'oyun-verisi-yok', // `game: null` oyuncu: paket özellik/CA taşımaz, "hesaplandı" sayılmaz
      // Yalnız YEREL rapor: gerçek (API) adlar oyundaki benzetilmiş adlarla yan yana. Dağıtım paketi bu adları taşımaz; aday-katman.json'a YAZILMAZ.
      kimlik: {
        oyuncu: { oyunAd: `${g.first} ${g.last}`, apiAd: gorunenAd({ first: a.first ?? null, last: a.last ?? null, name: a.ad ?? '' }) ?? a.ad ?? null, apiId: e.apiId, oyunDogum: g.born ?? null, apiDogum: a.dogum ?? null, oyunMevki: g.game?.bestPos ?? g.line ?? null, oyunHat: g.line ?? null, apiMevki: a.mevki ?? null, apiTakimlar, apiGuncelTakim: e.apiGuncelTakim ?? null },
        kulup: { oyunAd: g.kulup, apiAd: kimlikTablo[g.kulupKey]?.apiAd ?? (kEsle?.apiTakimId ? (takimAdlari.get(kEsle.apiTakimId) ?? null) : null), apiTakimId: kEsle?.apiTakimId ?? null, skor: kimlikTablo[g.kulupKey]?.toplam ?? kEsle?.skor ?? null, sehir: kimlikTablo[g.kulupKey]?.sehir ?? null, kaynak: kEsle?.kaynak ?? null },
      },
      denetim: a.denetim ?? null,
      kadro: oyuncuKadroDurumu({ apiId: e.apiId, takimId: kEsle?.apiTakimId ?? null, kayitlar: tumKayit, baslangic: baslangicGun, paketBaslangicDurum: g.baslangic ?? null }, kadroKaynak),
      reyting: r, pa: paOnerisi({ yas, ca: g.game?.ca, pa: g.game?.pa }), pa0: g.game?.pa ?? null, yeni,
      deger: degerGirdisi({ reyting: r, kayitlar: kullanilan, transferler: transfer.get(e.apiId) ?? [], sakatlik: sezonlar, uyruk: a.uyruk }),
      p90: r.durum === 'tamam' ? toplamP90(tumKayit, r.sezonlar) : null, kitaBilinmeyenDk: a.kitaBilinmeyenDk ?? 0,
      aliskan: r.durum === 'tamam' && g.game ? aliskanlikAdaylari({ r, p90: toplamP90(tumKayit, r.sezonlar), ref, oyun: { habits: g.game.habits, prof: g.game.prof }, esit }) : null,
      istatistik: istatistikSatirlari(tumKayit, { startY, guncel, enAz: AYAR.guncelMin }),
    });
  }

  // Çıktılar. aday-katman.json PA içermez.
  const ek = guncel ? '-guncel' : '';
  if (!guncel) {
    const katman = {
      surum: 1, uyari: UYARI, tarih: new Date().toISOString(), baslangicYili: startY, baslangicGunu: baslangicGun,
      kokenTablosu: Object.fromEntries(Object.entries(KOKEN).map(([k, v]) => [k, v.k])),
      oyuncular: sonuc.map((s) => ({
        oyunKimlik: s.oyunKimlik, apiId: s.apiId, durum: s.reyting.durum, dakika: s.reyting.dakika, sezonlar: s.reyting.sezonlar, dislananSezonlar: s.reyting.dislananSezonlar, eskiVeri: s.reyting.eskiVeri,
        adaylar: s.reyting.adaylar, ca: s.reyting.ca,
      })),
    };
    atomikYaz(yol(klasor, 'aday-katman.json'), katman);
    atomikYaz(yol(klasor, 'deger-girdileri.json'), { surum: 1, uyari: UYARI, etiket: 'tahmin', oyuncular: sonuc.map((s) => ({ oyunKimlik: s.oyunKimlik, apiId: s.apiId, ...s.deger })) });
  }
  atomikYaz(yol(klasor, `reyting-sonuc${ek}.json`), { surum: 2, kip, uyari: `${UYARI} (Bu dosyada gizli PA önerisi vardır: yalnız geliştirici.)`, sonuc });
  const ozet = ozetle(sonuc, { eslesmeyenOyun: esleme.eslesmeyenOyun?.length ?? null, hazirlikDahil });
  atomikYaz(yol(klasor, `reyting-ozet${ek}.json`), ozet);
  return ozet;
}

// --- rapor için sezon satırları, 90 dakika toplamları ve motor sayıları ---

/** Alan sütunları (sıra sabit): [anahtar (ham toplam), varlık anahtarı, dolu-dakika anahtarı]. Alan hiç dolu değilse değer "veri yok" (null), sıfır DEĞİLDİR. */
export const ISTATISTIK_ALANLARI = [
  ['gol', 'dk_gol', 'dk_gol'], ['asist', 'dk_asist', 'dk_asist'], ['sut', 'dk_sut', 'dk_sut'], ['isabetliSut', 'dk_sutOn', 'dk_sutOn'], ['pas', 'dk_pas', 'dk_pas'],
  ['kilitPas', 'dk_kilit', 'dk_kilit'], ['mudahale', 'dk_mud', 'dk_mud'], ['pasArasi', 'dk_int', 'dk_int'], ['blok', 'dk_blok', 'dk_blok'], ['ikili', 'dk_ikili', 'dk_ikili'],
  ['ikiliKazanilan', 'p_ikT', 'dk_ikili'], ['calimDeneme', 'dk_calimD', 'dk_calimD'], ['calimBasarili', 'dk_calimB', 'dk_calimB'], ['faulYapilan', 'dk_faulY', 'dk_faulY'],
  ['faulAlinan', 'dk_faulA', 'dk_faulA'], ['sari', 'dk_kart', 'dk_kart'], ['kirmizi', 'dk_kart', 'dk_kart'], ['kurtaris', 'dk_save', 'dk_save'], ['yenilen', 'dk_conc', 'dk_conc'],
];

/**
 * Sezon × yarışma türü satırları (en yeniden eskiye). Eksik alan null'dır; 90 dakika değeri alanın kendi dolu dakikasından hesaplanır.
 * `kullanildi`: bu satırın sezonunun hesaba girip girmediği (`temmuz-2026`: kariyer başlangıcından sonra biten sezon false; `guncel-2026-27`: süren sezon
 * oyuncunun o sezondaki toplam dakikası `enAz` ve üstüyse true).
 * Satır (HER yarışma ayrı satırdır; anahtar sezon+tür+sınıf+takım+yarışma kimliği): { sezon, tur: 'lig'|'kita'|'kupa'|'bilinmiyor', sinif, ligId, yarismaTipi, tipKaynak, takim, lig, min, mac, ilk11, puan, a: [değer|null …], p: [90 dk değeri|null …], kullanildi }.
 */
export function istatistikSatirlari(kayitlar, { startY, guncel = false, enAz = 0 } = {}) {
  const gruplar = new Map();
  for (const k of kayitlar) {
    // Yarışma kimliği anahtarda: farklı yarışmalar (lig + ulusal kupa + süper kupa …) TEK satırda toplanmaz; aksi halde etiket ilk yarışmanın adı, maç/dakika hepsinin toplamı olurdu.
    const a = `${k.sezon}|${k.tur}|${k.sinif}|${k.takimId ?? ''}|${k.ligId ?? ''}`;
    if (!gruplar.has(a)) gruplar.set(a, []);
    gruplar.get(a).push(k);
  }
  const out = [];
  for (const liste of gruplar.values()) {
    const t = topla(liste.map((k) => k.ham));
    const f = liste[0];
    const a = ISTATISTIK_ALANLARI.map(([alan, varlik]) => (t[varlik] > 0 ? t[alan] : null));
    const p = ISTATISTIK_ALANLARI.map(([, , dkAd], i) => (a[i] !== null && t[dkAd] >= AYAR.metrikMin ? Number(((a[i] / t[dkAd]) * 90).toFixed(2)) : null));
    out.push({
      sezon: f.sezon, tur: f.tur === 'kupa' && f.yarismaTipi === 'bilinmiyor' ? 'bilinmiyor' : f.tur, sinif: f.sinif, takim: f.takimAdi, lig: f.ligAdi, ligId: f.ligId ?? null, yarismaTipi: f.yarismaTipi ?? null, tipKaynak: f.tipKaynak ?? null, ...(f.mukerrerBelirsiz ? { mukerrerBelirsiz: f.mukerrerBelirsiz } : {}), min: t.min, mac: t.mac, ilk11: t.ilk11, puan: t.puanDakika > 0 ? Number((t.puanToplam / t.puanDakika).toFixed(2)) : null,
      a, p, kullanildi: f.sezon < startY || (guncel && f.sezon === startY),
    });
  }
  // Süren sezon (guncel kip): oyuncunun o sezondaki toplam dakikası enAz'ın altındaysa kullanılmaz.
  const sezonMin = new Map();
  for (const r of out) sezonMin.set(r.sezon, (sezonMin.get(r.sezon) ?? 0) + r.min);
  for (const r of out) if (guncel && r.sezon === startY) r.kullanildi = (sezonMin.get(r.sezon) ?? 0) >= enAz;
  return out.sort((x, y) => y.sezon - x.sezon || x.tur.localeCompare(y.tur) || y.min - x.min);
}

/** Seçilen sezonların toplam 90 dakika değerleri (metrik → sayı|null). Eksik alan null'dır. */
export function toplamP90(kayitlar, sezonlar) {
  const sec = kayitlar.filter((k) => sezonlar.includes(k.sezon));
  if (sec.length === 0) return null;
  const o = oranlar(topla(sec.map((k) => k.ham)));
  if (!o) return null;
  const sade = {};
  for (const [m, v] of Object.entries(o)) sade[m] = typeof v === 'number' ? Number(v.toFixed(3)) : null;
  return sade;
}

/**
 * Motor sayıları: aday özellikler uygulanırsa (yalnız `uygulanir: true`) yeni özellik dizisi, motorun formülüyle yeni CA (alt/üst %80 aralıkla) ve
 * değer/maaş tahmini. `esit` ve oyuncunun `game` alanı dökümden gelir. Hepsi "tahmin" etiketlidir; PA kullanılmaz.
 */
export function yeniDegerler({ g, r, esit }) {
  const attrs = g.game.attrs;
  const posFam = g.game.posFam;
  if (!Array.isArray(posFam)) return null;
  const yeniAttrs = [...attrs];
  const altAttrs = [...attrs];
  const ustAttrs = [...attrs];
  const degisen = [];
  for (const [ad, a] of Object.entries(r.adaylar ?? {})) {
    const i = ATTR_KEYS.indexOf(ad);
    if (i < 0 || a.olcek !== undefined || a.uygulanir !== true || typeof a.deger !== 'number') continue;
    yeniAttrs[i] = a.deger;
    altAttrs[i] = a.aralik ? a.aralik[0] : a.deger;
    ustAttrs[i] = a.aralik ? a.aralik[1] : a.deger;
    degisen.push(ad);
  }
  const caOnce = caHesapla(attrs, posFam, esit);
  const caYeni = caHesapla(yeniAttrs, posFam, esit);
  const caHamOnce = caHam(attrs, posFam, esit);
  const caHamYeni = caHam(yeniAttrs, posFam, esit);
  const caAlt = Math.min(caHesapla(altAttrs, posFam, esit), caYeni);
  const caUst = Math.max(caHesapla(ustAttrs, posFam, esit), caYeni);
  const tahmin = degerMaasTahmini(g.game, caYeni, esit, caOnce);
  const pa = g.game.pa;
  // CA neden değişmedi / değişti: motor CA'yı özellik ağırlıklı ortalamasından hesaplar; birkaç özelliğin ±2..3'lük kayması bir tam sayıya yuvarlanınca kaybolabilir.
  const caHamFark = Number((caHamYeni - caHamOnce).toFixed(3));
  const caNeden = degisen.length === 0 ? 'uygulanan-ozellik-degisikligi-yok'
    : caYeni !== caOnce ? 'degisti'
      : Math.abs(caHamFark) < 0.5 ? 'degisiklikler-yuvarlamada-kayboldu-ya-da-birbirini-dengeledi' : 'yuvarlama-sinirinda';
  // Değer / maaş tutarlılığı: CA yönü ile piyasa değeri yönü aynı olmalı; maaş yönü yalnız kaynaklı olmayan maaşta okunur.
  const dCA = caYeni - caOnce;
  const dDeger = tahmin ? tahmin.deger.sonra - tahmin.deger.once : 0;
  const dMaas = tahmin && tahmin.maas.degisti ? tahmin.maas.sonra - tahmin.maas.tahminOnce : 0;
  const tutarlilik = {
    degerYonuTutarli: dCA === 0 ? dDeger === 0 : Math.sign(dDeger) === Math.sign(dCA) || dDeger === 0,
    maasYonuTutarli: dCA === 0 ? dMaas === 0 : Math.sign(dMaas) === Math.sign(dCA) || dMaas === 0,
    kaynakliMaasKorundu: tahmin ? tahmin.maas.kaynak === 'kaynakli' : null,
    tarifeBasamagi: tahmin ? tahmin.maas.tarifeBasamagi === true : false,
  };
  return {
    caOnce, caYeni, caHamOnce: Number(caHamOnce.toFixed(2)), caHamYeni: Number(caHamYeni.toFixed(2)), caHamFark, caNeden, caAralik: [caAlt, caUst], caAraligiNokta: caAlt === caUst,
    degisenOzellik: degisen.length, etiket: 'tahmin', tahmin, tutarlilik,
    // PA dökümde biliniyorsa yalnız bayrak (değer sızdırılmaz): türetilen CA (ya da bileşik CA adayı) PA'yı aşıyor mu?
    caAsiyorPA: typeof pa === 'number' ? (caYeni > pa || (r.ca && r.ca.uygulanir === true && r.ca.aday > pa)) : null,
  };
}

const sirala = (liste) => liste.map((v, i) => ({ v, i })).sort((x, y) => x.v - y.v).reduce((m, x, k) => { m[x.i] = k; return m; }, []);
/** Spearman sıra korelasyonu (bağ yok varsayımıyla kaba; n<3 için null). */
function siraKorelasyonu(x, y) {
  if (x.length < 3) return null;
  const rx = sirala(x); const ry = sirala(y);
  const n = x.length;
  let d2 = 0;
  for (let i = 0; i < n; i++) d2 += (rx[i] - ry[i]) ** 2;
  return Number((1 - (6 * d2) / (n * (n * n - 1))).toFixed(3));
}

const say = (liste, f) => { const m = {}; for (const x of liste) { const k = f(x); if (k === null || k === undefined) continue; m[k] = (m[k] ?? 0) + 1; } return m; };
const YAPISAL = new Set(['olculemez', 'mevkiye-uygun-degil', 'veri-seyrek']);

/**
 * Özet + "neden" tabloları. `ek`: { eslesmeyenOyun, hazirlikDahil }. `game: null` oyuncular ("oyun-verisi-yok") AYRI kategoridir, "hesaplandı" sayılmaz.
 */
export function ozetle(sonuc, ek = {}) {
  const normal = sonuc.filter((s) => s.kategori !== 'oyun-verisi-yok');
  const oyunYok = sonuc.length - normal.length;
  const tamam = normal.filter((s) => s.reyting.durum === 'tamam');
  const turler = new Set();
  let adet = 0;
  const koken = { olculen: 0, dolayli: 0 };
  const korumaKarar = {};
  let engellenen = 0;
  for (const s of tamam) {
    for (const [ad, a] of Object.entries(s.reyting.adaylar)) {
      turler.add(ad); adet += 1; koken[a.koken] += 1;
      const k = a.koruma?.karar ?? (a.uygulanir ? 'uygulanir' : 'korundu');
      korumaKarar[k] = (korumaKarar[k] ?? 0) + 1;
      if (a.uygulanir === false) engellenen += 1;
    }
  }
  const uygulananOyuncu = (s) => Object.values(s.reyting.adaylar).filter((a) => a.uygulanir === true && a.olcek === undefined && a.onceki !== null && a.deger !== a.onceki).length;
  const degisenOyuncu = tamam.filter((s) => uygulananOyuncu(s) > 0);
  const degismeyenOyuncu = tamam.filter((s) => uygulananOyuncu(s) === 0);
  // Özellik düzeyi: her (oyuncu, özellik) için değişmeme nedeni, ve yapısal olmayan baskın neden (oyuncu başına).
  const ozellikNeden = {};
  const oyuncuNeden = {};
  for (const s of tamam) {
    const nedenler = Object.values(s.reyting.degismeyen ?? {}).map((d) => d.neden);
    for (const n of nedenler) ozellikNeden[n] = (ozellikNeden[n] ?? 0) + 1;
  }
  for (const s of degismeyenOyuncu) {
    const engelli = Object.values(s.reyting.adaylar).filter((a) => a.uygulanir === false).length;
    const ay = say(Object.values(s.reyting.degismeyen ?? {}).filter((d) => !YAPISAL.has(d.neden)), (d) => d.neden);
    const ana = Object.entries(ay).sort((x, y) => y[1] - x[1])[0]?.[0] ?? 'yalniz-yapisal';
    const k = engelli > 0 ? 'korumayla-engellendi' : ana;
    oyuncuNeden[k] = (oyuncuNeden[k] ?? 0) + 1;
  }
  const yeni = tamam.filter((s) => s.yeni);
  const caDegisen = yeni.filter((s) => s.yeni.caYeni !== s.yeni.caOnce);
  const caNeden = say(yeni.filter((s) => s.yeni.caYeni === s.yeni.caOnce), (s) => s.yeni.caNeden);
  const deg = yeni.filter((s) => s.yeni.tahmin?.deger);
  const korelasyon = siraKorelasyonu(deg.map((s) => s.yeni.caYeni - s.yeni.caOnce), deg.map((s) => s.yeni.tahmin.deger.sonra - s.yeni.tahmin.deger.once));
  const dk = (f) => sonuc.reduce((a, s) => a + (s.denetim?.[f] ?? 0), 0);
  return {
    esleseOyuncu: sonuc.length, oyunVerisiYok: oyunYok, hesaplanan: tamam.length, yetersizVeri: normal.length - tamam.length,
    adayOzellikSayisi: adet, adayOzellikTuru: turler.size, koken, kokenTablosu: kokenSayilari(), ozellikSayilari: ozellikSayilari(),
    caAdayi: tamam.filter((s) => s.reyting.ca).length,
    sapma: sapmaTablosu(tamam, (s) => ligSinifi(ULKE_ADI[s.ulke] ?? s.ulke, s.tier === 0 ? 1 : s.tier)), // ad içermeyen sistematik sapma tablosu (mevki, topa sahiplik, lig sınıfı, başka ligden istatistik)
    degisenOyuncu: degisenOyuncu.length, degismeyenOyuncu: degismeyenOyuncu.length,
    uygulananOzellikDegisikligi: tamam.reduce((a, s) => a + uygulananOyuncu(s), 0), korumaEngelledi: engellenen, korumaKarar,
    caDegisenOyuncu: caDegisen.length, caDegismeyenOyuncu: yeni.length - caDegisen.length, caAraligiNoktaOyuncu: yeni.filter((s) => s.yeni.caAraligiNokta).length,
    neden: {
      eslesmeyenOyun: ek.eslesmeyenOyun ?? null,
      yetersiz: say(normal.filter((s) => s.reyting.durum !== 'tamam'), (s) => s.reyting.yetersizNeden ?? 'bilinmiyor'),
      degismeyenOyuncuBaskinNeden: oyuncuNeden, degismeyenOzellikNedenleri: ozellikNeden, caDegismedi: caNeden,
    },
    denetim: {
      hazirlikDahil: ek.hazirlikDahil === true, tekrarKaydi: sonuc.reduce((a, s) => a + (s.denetim?.tekrar?.length ?? 0), 0), tekrarDakika: dk('tekrarDk'),
      supheliKayit: sonuc.reduce((a, s) => a + (s.denetim?.supheli?.length ?? 0), 0), supheliDakika: dk('supheliDk'),
      belirsizKayit: sonuc.reduce((a, s) => a + (s.denetim?.belirsiz?.length ?? 0), 0), belirsizDakika: dk('belirsizDk'),
      hazirlikSatir: dk('hazirlikSatir'), hazirlikDakika: dk('hazirlikDk'), milliSatir: dk('disiSatir'), milliDakika: dk('disiDk'),
      dakikaOnce: dk('onceDk'), dakikaSonra: dk('sonraDk'), sezonDakikaUstAsan: sonuc.filter((s) => (s.denetim?.dakikaSupheli?.length ?? 0) > 0).length,
    },
    tutarlilik: {
      degerCaSiraKorelasyonu: korelasyon, degerYonuCelisen: yeni.filter((s) => s.yeni.tutarlilik && !s.yeni.tutarlilik.degerYonuTutarli).length,
      maasYonuCelisen: yeni.filter((s) => s.yeni.tutarlilik && !s.yeni.tutarlilik.maasYonuTutarli).length,
      tarifeBasamagi: yeni.filter((s) => s.yeni.tutarlilik?.tarifeBasamagi).length, kaynakliMaasKorundu: yeni.filter((s) => s.yeni.tutarlilik?.kaynakliMaasKorundu).length,
    },
  };
}

// --- pilot ---


const TL = (v) => (v === undefined || v === null ? 'veri yok' : Math.round(v).toLocaleString('tr'));

/** Bir oyuncunun pilot ayrıntısı: CA, değer, maaş (tahmin) ve değişen her özellik için kaynak istatistik. */
function oyuncuAyrinti(s, deger, isim = KURGUSAL_COZUCU) {
  const L = [`### ${isim.oyuncu(s.oyunKimlik, s.ad)} (${kulupGoster(isim, s.ulke, s.kulup)}, ${s.yas} yaş) — ${s.reyting.durum === 'tamam' ? 'veri yeterli' : 'veri yetersiz (değişiklik yok)'}${s.reyting.karsilastirmaGrubu && !s.reyting.karsilastirmaGrubu.yeterli ? '; karşılaştırma grubu yetersiz (mevki yüzdeliği üretilmedi)' : ''}`, ''];
  L.push(`- CA: ${s.reyting.ca?.onceki ?? s.pa?.ca ?? '—'} → ${s.reyting.ca?.aday ?? 'değişmez'}${s.reyting.ca && !s.reyting.ca.uygulanir ? ` (uygulanmaz: ${s.reyting.ca.neden})` : ''}`);
  L.push(`- Piyasa değeri (tahmin): ${TL(deger?.degerOnce)} → ${TL(deger?.degerSonra)}; haftalık maaş istemi (tahmin): ${TL(deger?.maasIstemiOnce)} → ${TL(deger?.maasIstemiSonra)}`);
  const ad = Object.entries(s.reyting.adaylar).filter(([, a]) => a.olcek === undefined && a.onceki !== null);
  if (ad.length === 0) L.push('- Değişen özellik yok.');
  for (const [k, a] of ad) {
    const g = a.gerekce ?? {};
    const kaynak = (g.metrikler ?? []).map((m) => `${m.ad}[${(m.apiAlan ?? []).join('+')}] ${(m.sezonlar ?? []).map((z) => `${z.sezon}: ${z.deger90}/90 (z ${z.z})`).join(', ')}`).join('; ');
    L.push(`- ${k}: ${a.onceki / 10} → ${a.deger / 10} (${a.koken}${a.uygulanir ? '' : `, uygulanmaz: ${a.neden}`}); mevki yüzdeliği ${g.yuzdelik ?? '—'}; hedef ${g.hedef !== undefined ? g.hedef / 10 : '—'}; adım sınırı ±${g.adimSiniri !== undefined ? g.adimSiniri / 10 : '—'}; bayatlık ×${g.bayatlikCarpani ?? '—'}${(g.kisitlar ?? []).length ? `; kısıt: ${g.kisitlar.join(', ')}` : ''}. Kaynak: ${kaynak}`);
  }
  L.push('');
  return L;
}

export function pilot({ env = process.env, adet = 100, isim = null } = {}) {
  const klasor = veriKlasoru(env);
  const cozucu = cozucuAl(isim, env); // gerçek isim modu (V8.1): md/CSV'de ana ad çözümleyiciden; reyting-sonuc.json değişmez
  const r = jsonOku(yol(klasor, 'reyting-sonuc.json'), null);
  if (!r || r.sonuc.length === 0) {
    atomikYaz(yol(klasor, 'pilot-100.md'), '# Pilot (ilk 100 oyuncu)\n\nVeri yok, önce `run` (veri toplama), sonra `match` ve `rate` çalıştırın.\n');
    return { veriYok: true };
  }
  const pilotDosya = jsonOku(yol(klasor, 'pilot.json'), null);
  const esleme = jsonOku(yol(klasor, 'esleme.json'), null);
  const degerDosya = jsonOku(yol(klasor, 'pilot-deger.json'), null);
  const degerMap = new Map((degerDosya?.oyuncular ?? []).map((x) => [x.oyunKimlik, x]));
  let secilen;
  if (pilotDosya && esleme) {
    // Pilot: yalnız verilen takımlara eşleşen kulüplerin oyuncuları (veri yetersiz olanlar da listelenir, durumu belirtilir).
    const kulupAdlari = new Set(esleme.kulupler.filter((k) => (pilotDosya.teams ?? []).includes(k.apiTakimId)).map((k) => k.oyunKulup));
    secilen = r.sonuc.filter((s) => kulupAdlari.has(s.kulup));
  } else {
    secilen = r.sonuc.filter((s) => s.tier === 1 && s.ulke === 'TUR' && s.reyting.durum === 'tamam').slice(0, adet);
  }
  if (secilen.length === 0) {
    atomikYaz(yol(klasor, 'pilot-100.md'), '# Pilot (ilk 100 oyuncu)\n\nVeri yok: Türkiye 1. kademeden eşleşmiş ve yeterli dakikalı oyuncu bulunamadı. Önce `run`, `match`, `rate`.\n');
    return { veriYok: true };
  }
  const satirlar = [];
  const sapma = [];
  const kokenToplam = { olculen: 0, dolayli: 0 };
  for (const s of secilen) {
    const ad = Object.entries(s.reyting.adaylar).filter(([, a]) => a.onceki !== null && a.olcek === undefined);
    const farklar = ad.map(([k, a]) => ({ k, fark: a.deger - a.onceki, a }));
    const degisen = farklar.filter((f) => f.fark !== 0).length;
    const ort = farklar.length ? ortalama(farklar.map((f) => Math.abs(f.fark))) / 10 : 0;
    for (const f of farklar) sapma.push({ oyuncu: cozucu.oyuncu(s.oyunKimlik, s.ad), ozellik: f.k, onceki: f.a.onceki / 10, sonra: f.a.deger / 10, fark: f.fark / 10, koken: f.a.koken, uygulanir: f.a.uygulanir });
    for (const a of Object.values(s.reyting.adaylar)) kokenToplam[a.koken] += 1;
    satirlar.push({
      oyunKimlik: s.oyunKimlik, ad: cozucu.oyuncu(s.oyunKimlik, s.ad), kurgusalAd: s.ad, adKaynagi: cozucu.oyuncuBilgi(s.oyunKimlik, s.ad).gercek ? 'gercek' : 'kurgusal', kulup: kulupGoster(cozucu, s.ulke, s.kulup), kurgusalKulup: s.kulup, caOnce: s.reyting.ca?.onceki ?? '', caSonra: s.reyting.ca?.aday ?? '', degisen, ortMutlakFark: Number(ort.toFixed(2)), aday: Object.keys(s.reyting.adaylar).length,
      egilim: s.deger.performansEgilimi ?? '', transfer: s.deger.transferler.length, pa: s.pa0 ?? '', paOneri: s.pa?.oneri ?? '',
    });
  }
  sapma.sort((a, b) => Math.abs(b.fark) - Math.abs(a.fark));
  atomikYaz(yol(klasor, 'pilot-100.csv'), csvYaz([
    ['oyunKimlik', 'ad', 'kulup', 'caOnce', 'caSonra', 'degisenOzellik', 'ortMutlakFark_1_20', 'adayOzellik', 'performansEgilimi', 'transferSayisi', 'kurgusal_ad', 'paket_kimligi', 'ad_kaynagi', 'kurgusal_kulup'],
    ...satirlar.map((x) => [x.oyunKimlik, x.ad, x.kulup, x.caOnce, x.caSonra, x.degisen, x.ortMutlakFark, x.aday, x.egilim, x.transfer, x.kurgusalAd, x.oyunKimlik, x.adKaynagi, x.kurgusalKulup]),
  ]));
  const md = [
    '# Pilot: ilk 100 eşleşmiş oyuncu (Türkiye 1. kademe)', '', UYARI, '',
    `Oyuncu sayısı: ${secilen.length}; ortalama değişen özellik/oyuncu: ${ortalama(satirlar.map((x) => x.degisen)).toFixed(1)}; ortalama mutlak fark (1-20 ölçeği): ${ortalama(satirlar.map((x) => x.ortMutlakFark)).toFixed(2)}`,
    `Köken dağılımı (aday sayısı): ölçülen ${kokenToplam.olculen}, dolaylı ${kokenToplam.dolayli}`, '',
    '## En büyük 10 sapma', '', '| Oyuncu | Özellik | Önce | Sonra | Fark | Köken | Uygulanır |', '|---|---|---|---|---|---|---|',
    ...sapma.slice(0, 10).map((x) => `| ${x.oyuncu} | ${x.ozellik} | ${x.onceki} | ${x.sonra} | ${x.fark.toFixed(1)} | ${x.koken} | ${x.uygulanir ? 'evet' : 'hayır'} |`), '',
    '## Oyuncu başına', '', '| Oyuncu | Kulüp | CA önce | CA sonra | Değişen | Ort. mutlak fark | Eğilim | Transfer |', '|---|---|---|---|---|---|---|---|',
    ...satirlar.map((x) => `| ${x.ad} | ${x.kulup} | ${x.caOnce} | ${x.caSonra} | ${x.degisen} | ${x.ortMutlakFark} | ${x.egilim} | ${x.transfer} |`), '',
    '## Oyuncu ayrıntısı (hangi değişiklik hangi istatistikten)', '',
    'Değer ve maaş sütunları, oyunun kendi işlevleriyle hesaplanan TAHMİNdir (`tests/apifootball/pilot-deger.test.ts`); verilmemişse "veri yok". Doğrulanmış maaş ve sözleşme değişmez.', '',
    ...secilen.flatMap((s) => oyuncuAyrinti(s, degerMap.get(s.oyunKimlik), cozucu)),
    '## Gizli (yalnız geliştirici; hiçbir kullanıcıya dönük çıktıya girmez)', '',
    'PA performanstan türetilmez. Aşağıdaki öneri yaş ve CA\'dan, "tahmin" etiketiyle; mevcut PA\'nın altına inmez, +10\'u aşmaz.', '',
    '| Oyuncu | PA önce | PA önerisi |', '|---|---|---|', ...satirlar.map((x) => `| ${x.ad} | ${x.pa} | ${x.paOneri} |`), '',
  ].join('\n');
  atomikYaz(yol(klasor, 'pilot-100.md'), md);
  return { oyuncu: secilen.length };
}

// --- teslim raporu ---

export function teslimRaporu({ env = process.env } = {}) {
  const klasor = veriKlasoru(env);
  const durum = durumOzeti ? durumOzeti({ env }) : { kullanilan: '?', bugunKalanHak: '?', apiKalan: null, oyuncu: '?', takim: '?', kalanSorgu: '?', tahminiGun: '?' };
  const probe = jsonOku(yol(klasor, 'probe-ozet.json'), null);
  const esleme = jsonOku(yol(klasor, 'esleme.json'), null);
  const ozet = jsonOku(yol(klasor, 'reyting-ozet.json'), null);
  const dok = jsonOku(yol(klasor, 'oyun-paketi.json'), null);
  const ligler = new Depo(klasor).ligler ? ligKesfet(new Depo(klasor), jsonOku(yol(klasor, 'ligler-elle.json'), {})) : null;
  const hedefKulup = 306;
  const hedefOyuncu = 9489;
  const sayilar = kokenSayilari();
  const kota = new Kota(klasor);
  const erisilen = probe ? Object.entries(probe.sezon).filter(([, v]) => v === 'tamam').map(([y]) => `${y}/${String(Number(y) + 1).slice(2)}`) : null;
  const reddedilen = probe ? Object.entries(probe.sezon).filter(([, v]) => v === 'erisilemez').map(([y]) => `${y}/${String(Number(y) + 1).slice(2)}`) : null;
  const erisilenLigler = ligler ? Object.entries(ligler.ulkeler).filter(([, v]) => Object.keys(v.kademe).length > 0).map(([u, v]) => `${u} (${Object.keys(v.kademe).length} kademe)`) : [];
  const L = [
    '# V4.1 API-Football teslim tablosu', '', `Gün (UTC): ${kota.d.gun}`, '',
    '| Başlık | Değer |', '|---|---|',
    `| Kullanılan sorgu (bugün) | ${durum.kullanilan} |`,
    `| Kalan günlük hak (günlük güvenlik sınırı ${SERT_GUNLUK} sorguya göre) | ${durum.bugunKalanHak} (API başlığındaki kalan: ${durum.apiKalan ?? 'bilinmiyor'}) |`,
    `| Erişilebilen sezonlar | ${erisilen === null ? 'probe çalıştırılmadı' : erisilen.length ? erisilen.join(', ') : 'yok'}${reddedilen?.length ? `; reddedilen: ${reddedilen.join(', ')}` : ''} |`,
    `| Erişilebilen ligler | ${erisilenLigler.length ? erisilenLigler.join('; ') : 'veri yok (önce probe/run)'} |`,
    `| Toplanan futbolcu sayısı | ${durum.oyuncu} (takım: ${durum.takim}) |`,
    `| Eşleştirilen futbolcu sayısı | ${esleme ? `${esleme.oyuncular.length} / ${hedefOyuncu} (%${((esleme.oyuncular.length / hedefOyuncu) * 100).toFixed(1)}); kulüp ${esleme.kulupler.length} / ${hedefKulup}` : 'eşleştirme yapılmadı'} |`,
    `| Gerçek istatistikle hesaplanan özellik | ${ozet ? `${ozet.adayOzellikTuru} özellik türü, ${ozet.adayOzellikSayisi} aday değer, ${ozet.hesaplanan} oyuncu (ölçülen ${ozet.koken.olculen}, dolaylı ${ozet.koken.dolayli})` : 'reyting hesaplanmadı'}; tasarım üst sınırı: ${sayilar.olculen.toplam} ölçülen + ${sayilar.dolayli.toplam} dolaylı özellik türü |`,
    `| Tahmin olarak kalan özellikler | ${sayilar.tahmin.toplam} / 54 tür (mevcut değerinde kalır): ${Object.entries(KOKEN).filter(([, v]) => v.k === 'tahmin').map(([k]) => k).join(', ')} |`,
    `| Kalan iş / tahmini gün | ${durum.kalanSorgu} sorgu; ~${durum.tahminiGun} gün (günde en çok ${SERT_GUNLUK} sorgu, dakikada ${SERT_DAKIKA}) |`, '',
    '## Eksik veriler (API\'nin sağlamadığı ya da probe ile doğrulanacak alanlar)', '',
    '- Piyasa değeri ve maaş: API sağlamaz (kaynak uydurulmaz).', '- Sözleşme bitişi: API sağlamaz (paketteki korunur).',
    '- Hız, ivme, zıplama, çeviklik, denge: API ölçmez (tahmin).', '- Zihinsel özellikler (karar, soğukkanlılık, liderlik vb.): API ölçmez (tahmin).',
    '- Hava topu kazanma ayrıntısı, kaleci çıkışları/orta tutma: API vermez.', '- Sakatlık süresi (gün): API maç bazlı kayıt verir, gün vermez.', '',
    '## Ücretli pakete gerek var mı (yalnız bilgi; satın alma önerilmez)', '',
    reddedilen && reddedilen.length
      ? `- Ücretsiz paket şu sezonlara erişimi reddetti: ${reddedilen.join(', ')}. Reyting, erişilen sezonlarla çalışır ama en yeni sezon eksikse veri bir sezon geride kalır.`
      : '- Probe çalıştırılmadı ya da sezon reddi gözlenmedi.',
    `- Süre: ${durum.tahminiGun} gün sürecek tahmin; günde en çok ${SERT_GUNLUK} sorguyla tamamlanır (Pro paket varsayımı; gerçek veriyle teyit edilmedi).`,
    '- Lisans: ücretli pakete geçmek lisans/dağıtım izninin sorununu çözmez; bkz. docs/V41-API-FOOTBALL.md "Lisans".', '',
    dok ? '' : 'Not: oyun-paketi.json yok; hedef sayılar (306 kulüp / 9.489 oyuncu) paket dökümüyle doğrulanamadı.',
  ];
  const md = `${L.join('\n')}\n`;
  atomikYaz(yol(klasor, 'teslim-raporu.md'), md);
  return md;
}

export { apiYukle, GIZLI_GORUNUM, ATTR_KEYS };

/**
 * `doluluk` komutu: İNDİRİLEN yerel veriden API alan doluluğunu ölçer (sorgu yok). Tekilleştirme/hazırlık/milli ayıklaması `reytingHesapla` ile aynıdır.
 * Çıktı ad içermez (doluluk.json + doluluk.md). Ölçüm çalışma zamanına yüklenir (`etkinKoken`).
 */
export function dolulukOlc({ env = process.env, hazirlikDahil = env.API_HAZIRLIK_DAHIL === '1' } = {}) {
  const klasor = veriKlasoru(env);
  const depo = new Depo(klasor);
  const ligler = ligKesfet(depo, jsonOku(yol(klasor, 'ligler-elle.json'), {}));
  const { doluluk } = kayitlariYukle(depo, ligler, { klasor, hazirlikDahil });
  const d = { ...doluluk, tarih: new Date().toISOString() };
  dolulukAyarla(d.olculdu ? d : null);
  return d;
}
