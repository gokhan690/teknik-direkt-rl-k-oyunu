// Tanı (V82A): reyting ↔ kalibrasyon katmanı uzlaşması, reyting dışı kalan beş oyuncu grubu ve mükerrer/şüpheli kopya denetimi.
// SORGU ATMAZ; yalnız diskteki oyun-paketi.json, esleme.json, reyting-sonuc*.json, rapor/mukerrer-denetim.json, katman dosyaları ve (isteğe bağlı) ham/players okunur.
// Eşleştirme kuralı, güven eşiği ve kalibrasyon davranışı DEĞİŞMEZ: yalnız ölçülür ve "öneri" olarak raporlanır.
// HAM API YANITI ÇIKTIYA GİRMEZ: ham/players dosyalarından yalnız gereken sayısal alanlar (takım, sezon, lig, dakika, maç, reyting) tek geçişte okunur.
// Çıktılar gerçek (API) ad İÇERMEZ: oyuncu = paket kimliği + kimlik özeti + kurgusal ad; kulüp = döküm anahtarı (kurgusal ad); API takım adı hiçbir dosyaya yazılmaz.
//
// Sayı tanımları (kullanıcının menü 7 çıktısıyla birebir aynı kod yolu):
//   eşleşmiş            = reyting-sonuc.json `sonuc` satırı (cikti.mjs reytingHesapla: esleme.oyuncular ∩ döküm), `ozetle().esleseOyuncu`
//   reyting hesaplanan  = pilot-hedef.mjs `hesaplananSatir` (durum 'tamam' VE kategori ≠ 'oyun-verisi-yok'), `ozetle().hesaplanan`
//   katmandaki oyuncu   = kalibrasyon-katmani*.json `ozet.katmandakiOyuncu` (iceaktar.mjs katmanUret: durum 'tamam' ve ≥ 1 özellik/CA adayı; kategori BAKILMAZ)

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { csvYaz } from './metin.mjs';
import { KATMAN_DOSYALARI, KIP_GUNCEL, KIP_TEMMUZ, REYTING_SONUC_DOSYALARI, kimlikAnahtari, kulupAnahtari } from './katman-oku.mjs';
import { ATTR_KEYS, AYAR, GIZLI_GORUNUM, dagilimKur, dolulukAyarla, hamSayilar, oyuncuReyting, referansKur } from './reyting.mjs';
import { hesaplananSatir } from './pilot-hedef.mjs';
import { jsonOku, veriKlasoru, yerelKlasoru, yol } from './ortak.mjs';
import { MOTOR_SURE_SINIRI, katmanMotorUyumu, oynamaKanitiAyrinti } from './iceaktar.mjs';
import { SAYIM_ALT_ALANLAR, kayitlariYukle, referansParcalari, sakatliklariYukle, yeniDegerler } from './cikti.mjs';
import { kaynakKisaltma } from './mukerrer.mjs';
import { Depo } from './depo.mjs';
import { ligKesfet } from './planlayici.mjs';
import { ULKE_ADI, ligSinifi } from './ulkeler.mjs';

/** Kullanıcının bildirdiği (menü 7/9, tam veri) sayılar: yalnız KARŞILAŞTIRMA için; hiçbir hesap bunlara dayanmaz. */
export const KULLANICI_SAYILARI = {
  paketOyuncusu: 9489, eslesmis: 8419, reytingBaslangic: 6150, reytingGuncel: 6758, katmanBaslangic: 6319, katmanGuncel: 6998,
  'api-satiri-yok': 482, 'dakika-yetersiz': 705, 'oyun-verisi-yok': 349, 'yalniz-kariyer-sonrasi-sezon': 729, 'yalniz-hazirlik-ya-da-milli-takim': 4,
  mukerrerSatir: 6726, supheliKopya: 78,
};

export const GRUP_DOSYALARI = {
  'api-satiri-yok': 'kalibrasyon/grup-api-satiri-yok.csv',
  'dakika-yetersiz': 'kalibrasyon/grup-dakika-yetersiz.csv',
  'oyun-verisi-yok': 'kalibrasyon/grup-oyun-verisi-yok.csv',
  'yalniz-kariyer-sonrasi-sezon': 'kalibrasyon/grup-yalniz-kariyer-sonrasi-sezon.csv',
  'yalniz-hazirlik-ya-da-milli-takim': 'kalibrasyon/grup-yalniz-hazirlik-milli.csv',
};

/**
 * Kariyer öncesi eleme: bir oyuncu, sezonun 1 Temmuz'unda bu yaştan küçükse o sezon için profesyonel kayıt beklenmez ve sorgu planına girmez.
 * (Doğum yılı ve gün-ay `oyun-paketi.json`daki `born` / `bd` alanlarından; gün-ay yoksa yalnız yıl farkı kullanılır.) Eşik bir KARARDIR, ölçüm değildir:
 * 17 yaş altı oyuncunun üst kademe kulüp yarışması dakikası olması nadirdir; yanlışsa sorgu kaybı yalnız en genç sezonlardır.
 */
export const KARIYER_YAS = 17;
/** Yüksek dakika tanısı: bir sezonda kulüp yarışmaları toplamı bu dakikayı ya da bu maçı aşan oyuncu-sezonlar listelenir (motor sınırları ayrıca işaretlenir). */
export const YUKSEK_DAKIKA = 5000;
export const YUKSEK_MAC = 60;
/** Satır çiftinin "yakın özdeş" sayılması: karşılaştırılabilir (en az biri dolu) sayım alt grubunun en az bu oranı eşit ve en az bu kadar grup karşılaştırılabilir. */
export const YAKIN_ORAN = 0.8;
export const YAKIN_EN_AZ_GRUP = 3;

/** Oyuncunun sezonun 1 Temmuz'undaki yaşı (doğum yılı yoksa null). */
export function sezonYasi(dogum, sezon) {
  if (!dogum || !Number.isInteger(dogum.born)) return null;
  const gunAy = typeof dogum.bd === 'string' && /^\d{2}-\d{2}$/.test(dogum.bd) ? dogum.bd : null;
  return sezon - dogum.born - (gunAy !== null && gunAy > '07-01' ? 1 : 0);
}

/** Grup tanımları (kod yolu): her satır için tek kod ya da null (reytingi hesaplanan). `dakika-az` (reyting.mjs) = `dakika-yetersiz` (isim-huni.mjs YETERSIZ). */
export function grupKodu(kr) {
  if (!kr) return null;
  if (kr.kategori === 'oyun-verisi-yok') return 'oyun-verisi-yok'; // `game: null`: durumdan bağımsız (kategori durumdan önce gelir; ozetle `normal` bunları dışlar)
  if (kr.durum === 'tamam') return null;
  if (kr.neden === 'dakika-az') return 'dakika-yetersiz';
  if (kr.neden in GRUP_DOSYALARI) return kr.neden;
  return kr.neden === 'suren-sezon-az-dakika' ? 'suren-sezon-az-dakika' : 'yetersiz-bilinmeyen';
}

const yasKovasi = (y) => (y <= 18 ? '≤18' : y <= 21 ? '19-21' : y <= 25 ? '22-25' : y <= 29 ? '26-29' : y <= 33 ? '30-33' : '34+');
const dakikaKovasi = (d) => (d <= 0 ? '0' : d < 90 ? '1-89' : d < 270 ? '90-269' : d < 900 ? '270-899' : '900+');
const say = (m, k, n = 1) => { m.set(k, (m.get(k) ?? 0) + n); };
const siraliDizi = (m) => [...m.entries()].sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0])));
const sayi = (n) => Number(n ?? 0).toLocaleString('tr');
const evh = (b) => (b ? 'evet' : 'hayir');

function oku(klasor, ad, uyarilar, { zorunlu = true } = {}) {
  const p = yol(klasor, ad);
  if (!existsSync(p)) { if (zorunlu) uyarilar.push(`eksik girdi: ${ad}`); return null; }
  try { return JSON.parse(readFileSync(p, 'utf8')); } catch (e) { uyarilar.push(`okunamadı (bozuk JSON): ${ad} (${String(e?.message ?? e).slice(0, 80)})`); return null; }
}

/** reyting-sonuc dosyası → oyunKimlik → sıkıştırılmış satır (ad, API ham verisi yok). */
function kipYukle(klasor, kip, uyarilar, denetimTut) {
  const ad = REYTING_SONUC_DOSYALARI[kip];
  const d = oku(klasor, ad, uyarilar);
  if (!d) return null;
  const harita = new Map();
  let yinelenen = 0;
  for (const s of d.sonuc ?? []) {
    const r = s.reyting ?? {};
    const sezonDk = new Map();
    for (const q of s.istatistik ?? []) if (Number.isInteger(q.sezon)) say(sezonDk, q.sezon, Number(q.min) > 0 ? q.min : 0);
    const dn = s.denetim ?? null;
    const k = {
      kategori: s.kategori ?? 'normal', durum: r.durum ?? 'yok', neden: r.yetersizNeden ?? '', dakika: r.dakika ?? 0, sezonlar: r.sezonlar ?? [],
      adayAdet: Object.keys(r.adaylar ?? {}).length, caVar: Boolean(r.ca), yas: s.yas ?? null, apiId: s.apiId ?? null, guven: s.eslesmeGuveni ?? null,
      sezonDk, hazirlikSatir: dn?.hazirlikSatir ?? 0, hazirlikDk: dn?.hazirlikDk ?? 0, disiSatir: dn?.disiSatir ?? 0, disiDk: dn?.disiDk ?? 0,
      onceDk: dn?.onceDk ?? 0, sonraDk: dn?.sonraDk ?? 0,
      denetim: denetimTut ? { tekrar: dn?.tekrar ?? [], supheli: dn?.supheli ?? [], belirsiz: dn?.belirsiz ?? [], mukerrer: dn?.mukerrer ?? [], mukerrerBelirsiz: dn?.mukerrerBelirsiz ?? [], tekrarDk: dn?.tekrarDk ?? 0, supheliDk: dn?.supheliDk ?? 0, belirsizDk: dn?.belirsizDk ?? 0, mukerrerDk: dn?.mukerrerDk ?? 0, mukerrerBelirsizDk: dn?.mukerrerBelirsizDk ?? 0, dakikaSupheli: dn?.dakikaSupheli?.length ?? 0 } : null,
    };
    k.hesaplandi = hesaplananSatir({ durum: k.durum, kategori: k.kategori });
    k.caAday = r.ca?.aday ?? null;
    if (denetimTut) k.istat = (s.istatistik ?? []).map((q) => ({ sezon: q.sezon, tur: q.tur, min: q.min, mac: q.mac, puan: q.puan, ligId: q.ligId ?? null, kullanildi: q.kullanildi, ...(q.mukerrerBelirsiz ? { mukerrerBelirsiz: q.mukerrerBelirsiz } : {}) }));
    if (harita.has(s.oyunKimlik)) yinelenen += 1;
    harita.set(s.oyunKimlik, k);
  }
  const hSay = new Map();
  for (const key of harita.keys()) say(hSay, kimlikAnahtari(key));
  const cakisan = new Set([...hSay.entries()].filter(([, n]) => n > 1).map(([h]) => h));
  return { harita, satirSayisi: (d.sonuc ?? []).length, yinelenen, cakisan, surum: d.surum ?? null };
}

function katmanYukle(yerel, kip, uyarilar) {
  const ad = KATMAN_DOSYALARI[kip];
  const k = oku(yerel, ad, uyarilar);
  if (!k) return null;
  const oyuncular = k.oyuncular ?? {};
  const tarih = new Map(); // h → [{t, tur, giren}] (yalnız temmuz kipinde)
  for (const x of k.tarihliIslemler ?? []) {
    const l = tarih.get(x.o) ?? [];
    l.push({ t: x.t, tur: x.tur, giren: x.giren ?? null });
    tarih.set(x.o, l);
  }
  return { k, oyuncular, ozet: k.ozet ?? {}, tarih, kadro: k.kadro ?? null, adet: Object.keys(oyuncular).length };
}

/** Katman kaydının özeti (motorun okuma kuralına göre: yalnız ATTR_KEYS içindeki `uygulanir: true` sayısal adaylar özellik uygular). */
function kayitOzeti(kat) {
  if (!kat) return null;
  const oz = kat.ozellikler ?? {};
  const adlar = Object.keys(oz);
  let uygulanir = 0;
  let motora = 0;
  for (const [a, v] of Object.entries(oz)) {
    if (v?.uygulanir !== true) continue;
    uygulanir += 1;
    if (ATTR_KEYS.includes(a) && typeof v.deger === 'number') motora += 1;
  }
  return {
    ozellik: adlar.length, uygulanir, motora, yalnizInjury: adlar.length > 0 && adlar.every((a) => a === GIZLI_GORUNUM),
    caVar: Boolean(kat.ca), caUygulanir: kat.ca?.uygulanir === true, sureVar: kat.sure !== undefined, caTuretilenVar: kat.caTuretilen !== undefined,
  };
}

/** Bir kip için oyuncu uzlaşma sınıfı (kod yolundan türetilmiş neden; uydurma yok). */
export function farkSinifi({ eslesti, kr, katmanda, katmanDosyasiVar, cakisma }) {
  if (!kr) return eslesti ? (katmanda ? 'katman-var-reyting-satiri-yok' : 'reyting-satiri-yok') : (katmanda ? 'katman-var-eslesmedi' : 'eslesmedi');
  if (kr.hesaplandi) {
    if (katmanda) return 'uyumlu';
    if (!katmanDosyasiVar) return 'hesaplanan-katman-yok:katman-dosyasi-yok';
    if (kr.adayAdet === 0 && !kr.caVar) return 'hesaplanan-katman-yok:aday-yok';
    if (cakisma) return 'hesaplanan-katman-yok:anahtar-cakismasi';
    return 'hesaplanan-katman-yok:neden-bilinmiyor';
  }
  const neden = kr.kategori === 'oyun-verisi-yok' ? 'oyun-verisi-yok' : kr.durum !== 'tamam' ? 'reyting-yetersiz' : 'bilinmiyor';
  if (katmanda) return `katman-var-hesaplanan-degil:${neden}`;
  return `ikisi-de-yok:${neden === 'reyting-yetersiz' ? (kr.neden === 'dakika-az' ? 'dakika-yetersiz' : kr.neden || 'yetersiz-bilinmeyen') : neden}`;
}

/** ham/players tek geçiş: yalnız hedef oyuncular; yalnız sayısal alanlar saklanır (ham kayıt kopyalanmaz). */
function hamTara(klasor, hedefler, satirAnahtarlari, uyarilar, ek = null) {
  const dizin = yol(klasor, 'ham', 'players');
  if (!existsSync(dizin)) { uyarilar.push('eksik girdi: ham/players (ham tabanlı sütunlar ve sorgu tahmini temkinli: yalnız reyting dosyasındaki sezonlar bilinir)'); return null; }
  const oyuncu = new Map();
  const satirlar = new Map();
  const satir2 = new Map(); // `${id}|${sezon}` → dakikalı ham satırlar (yüksek dakika / mükerrer etkisi hedefleri; yalnız sayılar, ham kayıt değil)
  let dosya = 0;
  let bozuk = 0;
  for (const f of readdirSync(dizin)) {
    if (!f.endsWith('.json')) continue;
    let kay;
    try { kay = JSON.parse(readFileSync(yol(dizin, f), 'utf8')); } catch { bozuk += 1; continue; }
    dosya += 1;
    const p = kay?.istek?.params ?? {};
    const idSorgu = p.id !== undefined && p.id !== null ? Number(p.id) : null;
    const sorguSezon = Number(p.season);
    const o0 = () => { let o = oyuncu.get(idSorgu); if (!o) { o = { satir: 0, sifirDk: 0, dk: 0, sezonlar: new Set(), idSorgu: new Set(), ligler: new Set() }; oyuncu.set(idSorgu, o); } return o; };
    if (idSorgu !== null && hedefler.has(idSorgu) && Number.isFinite(sorguSezon)) o0().idSorgu.add(sorguSezon); // boş yanıtlı id sorgusu da "yapıldı" sayılır
    for (const x of kay?.response ?? []) {
      const id = x?.player?.id;
      if (!hedefler.has(id)) continue;
      let o = oyuncu.get(id);
      if (!o) { o = { satir: 0, sifirDk: 0, dk: 0, sezonlar: new Set(), idSorgu: new Set(), ligler: new Set() }; oyuncu.set(id, o); }
      for (const s of x.statistics ?? []) {
        const sezon = s.league?.season;
        const dk = Number(s.games?.minutes ?? 0) || 0;
        o.satir += 1;
        if (dk <= 0) o.sifirDk += 1;
        o.dk += dk > 0 ? dk : 0;
        if (typeof sezon === 'number') o.sezonlar.add(sezon);
        if (s.league?.id) o.ligler.add(s.league.id);
        if (ek?.satirHedef?.get(id)?.has(sezon) && dk > 0) {
          const k2 = `${id}|${sezon}`;
          const l2 = satir2.get(k2) ?? [];
          l2.push({
            ligId: s.league?.id ?? null, takimId: s.team?.id ?? null, dk, mac: Number(s.games?.appearences ?? s.games?.lineups ?? 0) || 0, ilk11: Number(s.games?.lineups ?? 0) || 0,
            gol: s.goals?.total ?? null, asist: s.goals?.assists ?? null, reyting: s.games?.rating ?? null,
            vektor: SAYIM_ALT_ALANLAR.map(([g, alt]) => alt.map((q) => s[g]?.[q] ?? null)), ham: hamSayilar(s), sorgu: kaynakKisaltma(kay),
          });
          satir2.set(k2, l2);
        }
        const a = `${id}|${sezon}|${s.league?.id}`;
        if (satirAnahtarlari.has(a)) {
          const l = satirlar.get(a) ?? [];
          l.push({ takim: s.team?.id ?? null, dk, mac: Number(s.games?.appearences ?? s.games?.lineups ?? 0) || 0, reyting: s.games?.rating ?? null });
          satirlar.set(a, l);
        }
      }
    }
  }
  return { oyuncu, satirlar, satir2, dosya, bozuk };
}

const kanitKodu = (k) => {
  const s = String(k?.sonuc ?? '');
  const kod = s.startsWith('destek') ? 'destek' : s.startsWith('elendi') ? 'elendi' : s.startsWith('bilgi yok') ? 'bilgi-yok' : 'ayirt-etmez';
  return `${String(k?.tur ?? '?')}:${kod}`;
};

// ---------------------------------------------------------------------------------------------------------------------------------
// Yüksek dakika tanısı (ham satır düzeyi) ve mükerrer etkisi (alternatif kararla reyting)

const GRUP_ADLARI = SAYIM_ALT_ALANLAR.map(([g]) => g);
const KULUP_TURLERI = new Set(['lig', 'kita', 'kupa', 'bilinmiyor']);

/** İki ham satırın sayım alt gruplarını karşılaştırır (yalnız en az birinde dolu gruplar; `games.rating` ve yüzde alanları parmak izinde yoktur: cikti.mjs SAYIM_ALT_ALANLAR). */
export function ciftKarsilastir(a, b) {
  const esit = [];
  const farkli = [];
  for (let i = 0; i < GRUP_ADLARI.length; i++) {
    const va = a.vektor[i];
    const vb = b.vektor[i];
    if (va.every((x) => x === null) && vb.every((x) => x === null)) continue;
    (JSON.stringify(va) === JSON.stringify(vb) ? esit : farkli).push(GRUP_ADLARI[i]);
  }
  const c = esit.length + farkli.length;
  return { esit, farkli, c, oran: c > 0 ? esit.length / c : 0, tam: c > 0 && farkli.length === 0, yakin: c >= YAKIN_EN_AZ_GRUP && farkli.length > 0 && esit.length / c >= YAKIN_ORAN };
}

/** Aynı (takım, lig) anahtarı birden çok sorgudan gelmişse tek satır olur (en çok dakikalı kopya); sorgu izleri ve kopya sayısı korunur. */
export function satirlariBirlestir(ham) {
  const harita = new Map();
  for (const r of ham) {
    const a = `${r.takimId}|${r.ligId}`;
    const m = harita.get(a);
    if (!m) { harita.set(a, { ...r, kopya: 1, sorgular: [r.sorgu], kopyaFarkliDeger: false, kopyalar: [r] }); continue; }
    m.kopya += 1;
    if (!m.sorgular.includes(r.sorgu) && m.sorgular.length < 8) m.sorgular.push(r.sorgu);
    if (JSON.stringify(r.vektor) !== JSON.stringify(m.vektor) || r.dk !== m.dk) m.kopyaFarkliDeger = true;
    m.kopyalar.push(r);
    if (r.dk > m.dk) Object.assign(m, { dk: r.dk, mac: r.mac, ilk11: r.ilk11, gol: r.gol, asist: r.asist, reyting: r.reyting, vektor: r.vektor, ham: r.ham });
  }
  return [...harita.values()].sort((x, y) => (x.ligId ?? 0) - (y.ligId ?? 0) || (x.takimId ?? 0) - (y.takimId ?? 0));
}

/** Aynı ligde bir satırın dakika (ve maç, bilinen golü) toplamı, aynı ligdeki ≥ 2 başka satırın toplamına eşitse o satır "toplam satırı"dır. idx → parça idx listesi. */
function toplamSatirlari(rows) {
  const out = new Map();
  const ligler = new Map();
  rows.forEach((r, i) => ligler.set(r.ligId, [...(ligler.get(r.ligId) ?? []), i]));
  for (const idx of ligler.values()) {
    if (idx.length < 3 || idx.length > 8) continue;
    for (const i of idx) {
      const diger = idx.filter((x) => x !== i);
      let bulunan = null;
      for (let m = 1; m < (1 << diger.length) && bulunan === null; m++) {
        const alt = diger.filter((_, b) => (m >> b) & 1);
        if (alt.length < 2) continue;
        const dk = alt.reduce((t, x) => t + rows[x].dk, 0);
        const mac = alt.reduce((t, x) => t + rows[x].mac, 0);
        const golBilinen = rows[i].gol !== null && alt.every((x) => rows[x].gol !== null);
        if (dk === rows[i].dk && mac === rows[i].mac && (!golBilinen || alt.reduce((t, x) => t + rows[x].gol, 0) === rows[i].gol)) bulunan = alt;
      }
      if (bulunan) out.set(i, bulunan);
    }
  }
  return out;
}

/**
 * Bir oyuncu-sezonun ham satırlarını sınıflar (ad yok). Sınıflar, öncelik sırasıyla:
 *  ayni-lig-toplam-satiri            bir satır, aynı ligdeki ≥ 2 satırın toplamı (API'nin kulüp değiştiren oyuncuya ayrıca "toplam" satırı vermesi)
 *  ayni-lig-farkli-takim-ozdes       aynı lig, farklı takım, sayım alanları tam eşit (cikti.mjs şüpheli kopya kuralı bunu yakalar)
 *  ayni-lig-farkli-takim-yakin-ozdes aynı lig, farklı takım, sayım alanlarının en az %80'i eşit ama tam eşit değil (şüpheli kopya kuralı YAKALAMAZ)
 *  farkli-lig-ozdes / farkli-lig-yakin-ozdes  aynı karşılaştırma, farklı lig/yarışma
 *  gercek-yuksek                     kopya kanıtı yok ve toplam motor sınırı içinde (≤ 6000 dk, ≤ 100 maç)
 *  belirsiz                          kopya kanıtı yok ama toplam motor sınırını aşıyor (kaynak veri kontrolü gerekir)
 * Alternatif karar (`sil`): toplam satırı → o satır; özdeş/yakın çift → çiftin düşük dakikalı satırı; belirsiz → bütün sezon; gercek-yuksek → yok.
 */
export function sezonSiniflandir(rows, motorAsiyor) {
  const bilgi = rows.map(() => ({ rol: '', enYakin: -1, esit: [], farkli: [], oran: '' }));
  if (rows.length === 0) return { sinif: 'ham-yok', bilgi, sil: new Set(), tumSezon: false };
  const toplam = toplamSatirlari(rows);
  let enIyi = null;
  for (let i = 0; i < rows.length; i++) for (let j = i + 1; j < rows.length; j++) {
    const k = ciftKarsilastir(rows[i], rows[j]);
    const ayniLig = rows[i].ligId === rows[j].ligId;
    for (const [a, b] of [[i, j], [j, i]]) {
      if (bilgi[a].enYakin === -1 || k.oran > Number(bilgi[a].oran || 0)) bilgi[a] = { ...bilgi[a], enYakin: b + 1, esit: k.esit, farkli: k.farkli, oran: k.c > 0 ? Number(k.oran.toFixed(2)) : '' };
    }
    const sinif = k.tam ? (ayniLig ? 'ayni-lig-farkli-takim-ozdes' : 'farkli-lig-ozdes') : k.yakin ? (ayniLig ? 'ayni-lig-farkli-takim-yakin-ozdes' : 'farkli-lig-yakin-ozdes') : null;
    if (sinif === null) continue;
    const rank = (ayniLig ? 2 : 0) + (k.tam ? 1 : 0);
    if (!enIyi || rank > enIyi.rank || (rank === enIyi.rank && k.oran > enIyi.k.oran)) enIyi = { i, j, k, rank, sinif };
  }
  const sil = new Set();
  let sinif;
  let tumSezon = false;
  if (toplam.size > 0) {
    sinif = 'ayni-lig-toplam-satiri';
    for (const [i, parcalar] of toplam) { bilgi[i].rol = 'toplam-satiri'; sil.add(i); for (const x of parcalar) if (bilgi[x].rol === '') bilgi[x].rol = 'parca'; }
  } else if (enIyi) {
    sinif = enIyi.sinif;
    const dusuk = rows[enIyi.i].dk <= rows[enIyi.j].dk ? enIyi.i : enIyi.j;
    sil.add(dusuk);
    bilgi[dusuk].rol = 'kopya-adayi';
    bilgi[dusuk === enIyi.i ? enIyi.j : enIyi.i].rol = 'es';
  } else if (motorAsiyor) {
    sinif = 'belirsiz';
    tumSezon = true;
  } else sinif = 'gercek-yuksek';
  return { sinif, bilgi, sil, tumSezon };
}

const kayitDk = (k) => Number(k?.ham?.min) || 0;

/**
 * Alternatif kararla yeniden reyting (BASİTLEŞTİRİLDİ: yalnız başlangıç kipi; cikti.mjs `reytingHesapla` döngüsünün seçili oyuncular için kopyası, aynı saf
 * işlevlerle: `kayitlariYukle`, `referansKur`, `dagilimKur`, `oyuncuReyting`, `yeniDegerler`). Taban sonuç burada da yeniden hesaplanır ve `reyting-sonuc.json`
 * ile karşılaştırılır (`tabanUyumsuz`): sapma varsa bu kod `reytingHesapla`dan ayrışmıştır ve sonuçlar GÜVENİLMEZ.
 * hedefler: Map apiId → { oyunKimlik, h, ad, ulke, kademe, yas, kategoriler: Map(kategori → islem(kayitlarKopyasi) → { degisti, dk, aciklama }) }
 */
function etkiHesapla({ klasor, dok, esleme, env, hedefler, tabanSonuc, uyarilar }) {
  const depo = new Depo(klasor);
  const ligler = ligKesfet(depo, jsonOku(yol(klasor, 'ligler-elle.json'), {}));
  const hazirlikDahil = env.API_HAZIRLIK_DAHIL === '1';
  const { oyuncular: api, sezonBitis, doluluk } = kayitlariYukle(depo, ligler, { klasor, hazirlikDahil });
  dolulukAyarla(doluluk.olculdu ? { ...doluluk, tarih: new Date().toISOString() } : null);
  const startY = dok.startYear;
  const baslangic = new Date(Date.UTC(dok.startDay.year, dok.startDay.month - 1, dok.startDay.day));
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
  const sak = sakatliklariYukle(depo);
  const esit = dok.esit ?? null;
  let tumDk = 0;
  for (const o of api.values()) for (const k of o.kayitlar.values()) if (k.sezon < startY) tumDk += kayitDk(k);
  const hesapla = (e, g, a, kayitMap) => {
    const yas = g.born ? startY - g.born : 26;
    const sezonlar = {};
    for (const k of kayitMap.values()) if (sak.kapsam.has(`${k.ligId}|${k.sezon}`)) sezonlar[k.sezon] = sak.sayac.get(`${e.apiId}|${k.sezon}`)?.size ?? 0;
    const oyun = {
      line: g.line, bestPos: g.game?.bestPos ?? null, attrs: g.game?.attrs ?? null, ca: g.game?.ca ?? null, pa: g.game?.pa ?? null, profBasis: g.profBasis,
      givenAttrs: g.givenAttrs ?? [], imported: g.imported ?? [], olculenPaket: g.game?.olculenPaket ?? [], injuryProne: g.game?.injuryProne ?? null,
    };
    const r = oyuncuReyting({ kayitlar: [...kayitMap.values()], yas, oyun, baslangic, sezonBitis, sakatlik: { sezonlar }, suren: null, denetim: a.denetim ?? null, hazirlikAgirlik: hazirlikDahil ? AYAR.hazirlikDahilAgirlik : 0 }, ref, dag);
    const yeni = esit && g.game?.attrs ? yeniDegerler({ g, r, esit }) : null;
    return { r, yeni };
  };
  const katmandaMi = (r) => r.durum === 'tamam' && (Object.keys(r.adaylar ?? {}).length > 0 || Boolean(r.ca));
  const caOf = (x) => (x.yeni ? { ca: x.yeni.caYeni, kaynak: 'yeni-ca(motor-formulu)' } : x.r.ca ? { ca: x.r.ca.aday, kaynak: 'ca-adayi' } : { ca: null, kaynak: 'yok' });
  const deger = (a) => (a ? (a.olcek === '1-20' ? a.deger * 10 : a.deger) : null);
  const satirlar = [];
  let taban = 0;
  let tabanUyumsuz = 0;
  for (const [apiId, hedef] of [...hedefler.entries()].sort((x, y) => x[0] - y[0])) {
    const e = (esleme.oyuncular ?? []).find((q) => q.apiId === apiId && q.oyunKimlik === hedef.oyunKimlik);
    const g = oyunByKey.get(hedef.oyunKimlik);
    const a = api.get(apiId);
    if (!e || !g || !a) { uyarilar.push(`mükerrer etkisi: oyuncu ${hedef.h} hesaplanamadı (eşleme/paket/api kaydı yok)`); continue; }
    const t0 = hesapla(e, g, a, a.kayitlar);
    taban += 1;
    const kt = tabanSonuc?.get(hedef.oyunKimlik);
    if (kt && (kt.durum !== (t0.r.durum ?? 'yok') || (kt.caAday ?? null) !== (t0.r.ca?.aday ?? null) || kt.adayAdet !== Object.keys(t0.r.adaylar ?? {}).length)) tabanUyumsuz += 1;
    const topDk = [...a.kayitlar.values()].filter((k) => k.sezon < startY).reduce((t, k) => t + kayitDk(k), 0);
    for (const [kategori, islem] of hedef.kategoriler) {
      const alt = new Map(a.kayitlar);
      const sonuc = islem(alt);
      const t1 = sonuc.degisti ? hesapla(e, g, a, alt) : t0;
      const c0 = caOf(t0);
      const c1 = caOf(t1);
      const adaylar = new Set([...Object.keys(t0.r.adaylar ?? {}), ...Object.keys(t1.r.adaylar ?? {})]);
      let degisen = 0;
      let enBuyuk = 0;
      let enBuyukAd = '';
      let ekleCikar = 0;
      for (const ad of [...adaylar].sort()) {
        const d0 = deger(t0.r.adaylar?.[ad]);
        const d1 = deger(t1.r.adaylar?.[ad]);
        if (d0 === d1) continue;
        degisen += 1;
        if (d0 === null || d1 === null) { ekleCikar += 1; continue; }
        const f = Math.abs(d1 - d0) / 10;
        if (f > enBuyuk || enBuyukAd === '') { enBuyuk = f; enBuyukAd = ad; }
      }
      const k0 = katmandaMi(t0.r);
      const k1 = katmandaMi(t1.r);
      satirlar.push({
        kategori, apiId, oyunKimlik: hedef.oyunKimlik, h: hedef.h, ad: hedef.ad, ulke: hedef.ulke, kademe: hedef.kademe, yas: hedef.yas,
        durum0: t0.r.durum, durum1: t1.r.durum, ca0: c0.ca, ca1: c1.ca, caKaynak: c0.kaynak, fark: c0.ca !== null && c1.ca !== null ? c1.ca - c0.ca : null,
        degisen, enBuyuk, enBuyukAd, ekleCikar, katman: k0 === k1 ? 'ayni' : k1 ? 'katmana-girer' : 'katmandan-cikar',
        degisenDk: sonuc.dk, toplamDk: topDk, aciklama: sonuc.aciklama, degisti: sonuc.degisti,
      });
    }
  }
  return { satirlar, tumDk, taban, tabanUyumsuz };
}

/** Kategori özeti: oyuncu sayısı, |ΔCA| ≥ 1 / ≥ 2, en büyük fark, etkilenen dakika payı (değişen dakika / etkilenen oyuncuların sayılan dakikası ve / bütün oyuncuların). */
export function etkiOzeti(satirlar, tumDk) {
  const kat = new Map();
  for (const s of satirlar) kat.set(s.kategori, [...(kat.get(s.kategori) ?? []), s]);
  const out = {};
  for (const [k, l] of kat) {
    const farkli = l.filter((x) => x.fark !== null);
    const oyuncu = new Set(l.map((x) => x.apiId));
    const dk = l.reduce((t, x) => t + x.degisenDk, 0);
    const top = [...new Map(l.map((x) => [x.apiId, x.toplamDk])).values()].reduce((t, x) => t + x, 0);
    out[k] = {
      oyuncu: oyuncu.size, kayit: l.length, caFarkli1: farkli.filter((x) => Math.abs(x.fark) >= 1).length, caFarkli2: farkli.filter((x) => Math.abs(x.fark) >= 2).length,
      enBuyukFark: farkli.reduce((m, x) => Math.max(m, Math.abs(x.fark)), 0), caHesaplanamayan: l.length - farkli.length, degisenDk: dk, oyuncuDkPayi: top > 0 ? dk / top : 0, tumDkPayi: tumDk > 0 ? dk / tumDk : 0,
      katmanaGirer: l.filter((x) => x.katman === 'katmana-girer').length, katmandanCikar: l.filter((x) => x.katman === 'katmandan-cikar').length,
    };
  }
  return out;
}

export function taniKalibrasyon({ env = process.env, klasor = veriKlasoru(env), yerel = yerelKlasoru(env) } = {}) {
  const uyarilar = [];
  const dosyalar = [];
  const sorgular = [];
  const ozet = {};
  const dok = oku(klasor, 'oyun-paketi.json', uyarilar);
  const esleme = oku(klasor, 'esleme.json', uyarilar);
  if (!dok) return { dosyalar, ozet: { uyari: 'oyun-paketi.json yok: kalibrasyon tanısı üretilemedi' }, uyarilar, sorgular };
  const startY = dok.startYear;
  const kipler = {};
  for (const kip of [KIP_TEMMUZ, KIP_GUNCEL]) {
    kipler[kip] = { sonuc: kipYukle(klasor, kip, uyarilar, kip === KIP_TEMMUZ), katman: katmanYukle(yerel, kip, uyarilar) };
  }
  const T = kipler[KIP_TEMMUZ];
  const G = kipler[KIP_GUNCEL];
  const eslemeOyuncu = new Map((esleme?.oyuncular ?? []).map((e) => [e.oyunKimlik, e]));
  const sezonAraligi = jsonOku(yol(klasor, 'sezon-araligi.json'), null);
  const mukerrerDosya = oku(klasor, 'rapor/mukerrer-denetim.json', uyarilar);
  const ayrilis = jsonOku(yol(klasor, 'rapor', 'ayrilis-denetim.json'), null);

  // --- oyuncu tabanı (döküm) ---
  const oyuncular = [];
  for (const n of dok.nations ?? []) for (const l of n.leagues ?? []) for (const c of l.clubs ?? []) for (const p of c.players ?? []) {
    const e = eslemeOyuncu.get(p.key) ?? null;
    oyuncular.push({
      key: p.key, h: kimlikAnahtari(p.key), ad: `${p.first ?? ''} ${p.last ?? ''}`.trim(), ulke: n.code, kademe: l.tier, kulupKey: c.key ?? `${n.code}|${l.tier}|${c.name}`, kulupK: kulupAnahtari(n.code, c.name),
      yas: p.born ? startY - p.born : 26, line: p.line ?? '', game: p.game ? 'var' : 'yok', gameNeden: p.gameNeden?.kod ?? '', baslangic: p.baslangic?.durum ?? '', u19: p.game?.u19 === true,
      eslesti: Boolean(e), apiId: e?.apiId ?? null, guven: e?.guven ?? null, dogum: { born: p.born ?? null, bd: p.bd ?? null },
    });
  }

  // --- kip sütunları ---
  const KIPAD = { [KIP_TEMMUZ]: 't', [KIP_GUNCEL]: 'g' };
  for (const o of oyuncular) {
    for (const kip of [KIP_TEMMUZ, KIP_GUNCEL]) {
      const K = kipler[kip];
      const kr = K.sonuc?.harita.get(o.key) ?? null;
      const kat = K.katman?.oyuncular?.[o.h] ?? null;
      const oz = kayitOzeti(kat);
      o[KIPAD[kip]] = {
        kr, kat, oz, katmanda: Boolean(kat),
        fark: farkSinifi({ eslesti: o.eslesti, kr, katmanda: Boolean(kat), katmanDosyasiVar: Boolean(K.katman), cakisma: K.sonuc?.cakisan.has(o.h) === true }),
      };
    }
    const ti = T.katman?.tarih.get(o.h) ?? [];
    o.tarihliIslem = ti.length;
    o.tarihliGiris = ti.filter((x) => x.giren).sort((a, b) => (a.t < b.t ? -1 : 1))[0] ?? null;
    const gk = G.katman?.kadro?.[o.h];
    o.guncelKadro = !G.katman?.kadro ? '' : gk === undefined ? 'kayit-yok' : gk.kulup === null ? 'oyun-disi' : 'kulup';
  }

  // --- oyuncu-uzlasma.csv ---
  const kolon = (p) => [`${p}_durum`, `${p}_kategori`, `${p}_yetersizNeden`, `${p}_hesaplandi`, `${p}_katmanda`, `${p}_katmanOzellik`, `${p}_uygulanirOzellik`, `${p}_motoraGirenOzellik`, `${p}_yalnizInjuryProne`, `${p}_caVar`, `${p}_caUygulanir`, `${p}_sureVar`, `${p}_caTuretilenVar`, `${p}_farkSinifi`];
  const kipSatiri = (x) => [x.kr?.durum ?? 'satir-yok', x.kr?.kategori ?? '', x.kr?.neden ?? '', evh(x.kr?.hesaplandi === true), evh(x.katmanda), x.oz?.ozellik ?? '', x.oz?.uygulanir ?? '', x.oz?.motora ?? '', x.oz ? evh(x.oz.yalnizInjury) : '', x.oz ? evh(x.oz.caVar) : '', x.oz ? evh(x.oz.caUygulanir) : '', x.oz ? evh(x.oz.sureVar) : '', x.oz ? evh(x.oz.caTuretilenVar) : '', x.fark];
  const uzlasma = [['oyunKimlik', 'h', 'kurgusalAd', 'ulke', 'kademe', 'kulupDokumAnahtari', 'kulupK', 'yas', 'mevki', 'esleme', 'apiId', 'eslesmeGuveni', 'game', 'gameNedenKod', 'baslangicDurumu', 'u19', ...kolon('temmuz'), ...kolon('guncel'), 'tarihliIslemSayisi', 'ilkTarihliGirisTarihi', 'ilkTarihliGirisTuru', 'guncelKadro']];
  for (const o of oyuncular) uzlasma.push([o.key, o.h, o.ad, o.ulke, o.kademe, o.kulupKey, o.kulupK, o.yas, o.line, o.eslesti ? 'eslesti' : 'eslesmedi', o.apiId ?? '', o.guven ?? '', o.game, o.gameNeden, o.baslangic, evh(o.u19), ...kipSatiri(o.t), ...kipSatiri(o.g), o.tarihliIslem, o.tarihliGiris?.t ?? '', o.tarihliGiris?.tur ?? '', o.guncelKadro]);
  dosyalar.push({ ad: 'kalibrasyon/oyuncu-uzlasma.csv', icerik: csvYaz(uzlasma), adIcerir: false });

  // --- sayımlar ---
  const sayim = (kip) => {
    const K = kipler[kip];
    const a = KIPAD[kip];
    const m = {
      paket: oyuncular.length, esleme: oyuncular.filter((o) => o.eslesti).length, reytingSatiri: K.sonuc?.satirSayisi ?? null,
      hesaplanan: oyuncular.filter((o) => o[a].kr?.hesaplandi).length, katmanKayit: K.katman?.adet ?? null, katmanOzetDeklarasyon: K.katman?.ozet?.katmandakiOyuncu ?? null,
      uyumlu: 0, yalnizKatman: 0, yalnizHesaplanan: 0, ikisiDeYok: 0,
    };
    const yalnizKatmanNeden = new Map(); const yalnizHesNeden = new Map(); const yetersiz = new Map(); const tum = new Map();
    for (const o of oyuncular) {
      const x = o[a];
      say(tum, x.fark);
      if (x.fark === 'uyumlu') m.uyumlu += 1;
      else if (x.fark.startsWith('katman-var')) { m.yalnizKatman += 1; say(yalnizKatmanNeden, `${x.fark}${x.kr?.kategori === 'oyun-verisi-yok' ? ` | gameNeden=${o.gameNeden || 'yok'}` : ''}`); }
      else if (x.fark.startsWith('hesaplanan-katman-yok')) { m.yalnizHesaplanan += 1; say(yalnizHesNeden, x.fark); }
      else if (x.fark.startsWith('ikisi-de-yok')) m.ikisiDeYok += 1;
      if (x.kr && x.kr.kategori !== 'oyun-verisi-yok' && x.kr.durum !== 'tamam') say(yetersiz, x.kr.neden || 'yetersiz-bilinmeyen');
    }
    return { m, yalnizKatmanNeden, yalnizHesNeden, yetersiz, tum };
  };
  const St = sayim(KIP_TEMMUZ);
  const Sg = sayim(KIP_GUNCEL);

  // Oyun verisi olmayan oyunculara kalibrasyon uygulanmadığının araç tarafı ölçümü.
  const oyunYokKatman = (a) => oyuncular.filter((o) => o.game === 'yok' && o[a].katmanda);
  const kanit = (a) => {
    const l = oyunYokKatman(a);
    return {
      katmandaOyunVerisiYok: l.length, yalnizInjuryProne: l.filter((o) => o[a].oz.yalnizInjury).length,
      motoraGirenOzellikli: l.filter((o) => o[a].oz.motora > 0).length, caUygulanir: l.filter((o) => o[a].oz.caUygulanir).length, caTuretilen: l.filter((o) => o[a].oz.caTuretilenVar).length,
      ozellikAdlariDisinda: l.filter((o) => !o[a].oz.yalnizInjury).length,
    };
  };
  const Kt = kanit('t');
  const Kg = kanit('g');
  const motorTemmuz = oyuncular.filter((o) => o.t.oz?.motora > 0).length;
  const motorGuncel = oyuncular.filter((o) => o.g.oz?.motora > 0).length;

  // --- tarihli işlem: katmanda olup başlangıçta dünyada olmayan (game: null) oyuncular ---
  const oyunYokT = oyunYokKatman('t');
  const tarihliGirenler = oyunYokT.filter((o) => o.tarihliGiris);
  const tarihAy = new Map();
  for (const o of tarihliGirenler) say(tarihAy, String(o.tarihliGiris.t).slice(0, 7));
  const tarihTur = new Map();
  for (const o of tarihliGirenler) say(tarihTur, o.tarihliGiris.tur);
  const guncelKadroDagilim = new Map();
  for (const o of oyunYokKatman('g')) say(guncelKadroDagilim, o.guncelKadro || 'kadro-bolumu-yok');

  // --- gruplar (başlangıç/temmuz kipi) ---
  const grupOyuncu = new Map(Object.keys(GRUP_DOSYALARI).map((g) => [g, []]));
  const grupDiger = new Map();
  for (const o of oyuncular) {
    const g = grupKodu(o.t.kr);
    if (!g) continue;
    if (grupOyuncu.has(g)) grupOyuncu.get(g).push(o); else say(grupDiger, g);
  }
  // Ham tek geçiş hedefleri: reyting dışı grup oyuncuları (oyun-verisi-yok hariç) + şüpheli kopyası olanlar.
  const hedefler = new Set();
  for (const [g, l] of grupOyuncu) if (g !== 'oyun-verisi-yok') for (const o of l) if (o.apiId !== null) hedefler.add(o.apiId);
  const supheliOyuncu = oyuncular.filter((o) => (o.t.kr?.denetim?.supheli?.length ?? 0) > 0);
  const satirAnahtarlari = new Set();
  for (const o of supheliOyuncu) { hedefler.add(o.apiId); for (const s of o.t.kr.denetim.supheli) satirAnahtarlari.add(`${o.apiId}|${s.sezon}|${s.ligId}`); }
  // Yüksek dakika adayları (başlangıç kipi, istatistik satırları): kulüp yarışmalarında bir sezonda > YUKSEK_DAKIKA dk ya da > YUKSEK_MAC maç, ya da motor `sure` sınırını aşan.
  const yuksekAday = [];
  for (const o of oyuncular) {
    const kr = o.t.kr;
    if (!kr?.istat || o.apiId === null) continue;
    const topl = new Map();
    for (const r of kr.istat) {
      if (!KULUP_TURLERI.has(r.tur) || !Number.isInteger(r.sezon) || r.sezon >= startY) continue;
      const t = topl.get(r.sezon) ?? { dk: 0, mac: 0 };
      if (Number.isFinite(r.min) && r.min > 0) t.dk += r.min;
      if (Number.isFinite(r.mac) && r.mac > 0) t.mac += r.mac;
      topl.set(r.sezon, t);
    }
    const motor = new Map(oynamaKanitiAyrinti(kr.istat, startY).sinirDisi.map((x) => [x.sezon, x]));
    for (const [sezon, t] of [...topl.entries()].sort((a, b) => b[0] - a[0])) {
      if (t.dk > YUKSEK_DAKIKA || t.mac > YUKSEK_MAC || motor.has(sezon)) yuksekAday.push({ o, sezon, dk: Math.round(t.dk), mac: t.mac, motor: motor.get(sezon) ?? null });
    }
  }
  // Mükerrer etkisi hedefleri (denetim kayıtlarından): farklı değerli tekrar, kulüp belirsiz şüpheli kopya, mükerrer-belirsiz grup.
  const tekrarFarkliOyuncu = oyuncular.filter((o) => o.apiId !== null && (o.t.kr?.denetim?.tekrar ?? []).some((x) => !x.ayniVektor));
  const belirsizKulupOyuncu = oyuncular.filter((o) => o.apiId !== null && (o.t.kr?.denetim?.belirsiz?.length ?? 0) > 0);
  const mukerrerBelirsizOyuncu = oyuncular.filter((o) => o.apiId !== null && (o.t.kr?.denetim?.mukerrerBelirsiz?.length ?? 0) > 0);
  const satirHedef = new Map();
  const hedefEkle = (id, sezon) => { hedefler.add(id); if (!satirHedef.has(id)) satirHedef.set(id, new Set()); satirHedef.get(id).add(sezon); };
  for (const o of mukerrerBelirsizOyuncu) hedefler.add(o.apiId); // id sorgusu yapılmış mı bilgisi için
  for (const y of yuksekAday) hedefEkle(y.o.apiId, y.sezon);
  for (const o of tekrarFarkliOyuncu) for (const x of o.t.kr.denetim.tekrar) if (!x.ayniVektor) hedefEkle(o.apiId, x.sezon);
  const ham = hedefler.size > 0 ? hamTara(klasor, hedefler, satirAnahtarlari, uyarilar, { satirHedef }) : { oyuncu: new Map(), satirlar: new Map(), satir2: new Map(), dosya: 0, bozuk: 0 };
  if (ham?.bozuk) uyarilar.push(`ham/players: ${ham.bozuk} dosya okunamadı (atlandı)`);

  const hedefSezonlar = [startY - 1, startY - 2, startY - 3].filter((y) => !sezonAraligi || ((sezonAraligi.ilk === undefined || y >= sezonAraligi.ilk) && (sezonAraligi.son === undefined || y <= sezonAraligi.son)));
  const sorguBilanco = new Map(); // grup → { oyuncu, ham (17 yaş elemesinden önce), yasElenen, kalan, asama1, asama2 }
  const kurtarma = (g, o) => {
    if (g === 'oyun-verisi-yok') return { karar: 'hayir', neden: 'sorgu-oyun-verisini-uretmez', eksik: [] };
    const h = ham?.oyuncu.get(o.apiId) ?? null;
    const kr = o.t.kr;
    const satirSezon = new Set(h ? h.sezonlar : [...kr.sezonDk.keys()]);
    const idSorgu = h ? h.idSorgu : new Set();
    const eksik = hedefSezonlar.filter((y) => !idSorgu.has(y) && (g === 'yalniz-hazirlik-ya-da-milli-takim' || !satirSezon.has(y)));
    if (o.apiId === null) return { karar: 'hayir', neden: 'api-kimligi-yok', eksik: [] };
    if (eksik.length === 0) return { karar: 'hayir', neden: g === 'dakika-yetersiz' ? 'sezonlar-dolu-dakika-gercekten-az' : 'tum-sezonlar-sorgulanmis', eksik };
    if (o.yas < 19) return { karar: 'hayir', neden: 'genc-yas-profesyonel-kayit-beklenmez', eksik };
    return { karar: 'olasi', neden: ham ? 'eksik-sezon-var' : 'eksik-sezon-var-ham-okunamadi', eksik };
  };
  const grupBaslik = ['oyunKimlik', 'h', 'kurgusalAd', 'ulke', 'kademe', 'kulupDokumAnahtari', 'yas', 'mevki', 'apiId', 'eslesmeGuveni', 'temmuz_durum', 'temmuz_neden', 'guncel_durum', 'guncel_neden', 'toplamDakika(istatistik)', 'secilenDakika', 'sezonSayisi', 'sezonDakikalari', 'ilkSezon', 'sonSezon', 'kariyerSonrasiSezonDakika', 'hazirlikSatir', 'hazirlikDakika', 'milliSatir', 'milliDakika', 'hamSatir', 'hamSifirDakikaSatir', 'hamSezonlar', 'idSorgusuYapilanSezonlar', 'eksikSezonlar', 'kurtarilabilir', 'kurtarmaNedeni', 'gameNedenKod', 'baslangicDurumu', 'katmandaT', 'motoraGirenOzellikT', 'tarihliGirisT'];
  const grupBilgi = {};
  for (const [g, liste] of grupOyuncu) {
    const satirlar = [grupBaslik];
    const yasD = new Map(); const kademeD = new Map(); const dkD = new Map(); const ulkeD = new Map(); const kurtD = new Map(); const gNeden = new Map();
    let sorguAdet = 0; let kurtOyuncu = 0;
    for (const o of liste) {
      const kr = o.t.kr;
      const h = ham?.oyuncu.get(o.apiId) ?? null;
      const sez = [...kr.sezonDk.entries()].sort((a, b) => b[0] - a[0]);
      const toplam = sez.reduce((a, [, d]) => a + d, 0);
      const poz = sez.filter(([, d]) => d > 0).map(([y]) => y);
      const k = kurtarma(g, o);
      if (k.karar === 'olasi') {
        kurtOyuncu += 1;
        // Kariyer öncesi eleme: sezonun 1 Temmuz'unda KARIYER_YAS'tan küçük olduğu sezon planlanmaz. Kademe: en YENİ eksik sezon aşama 1, daha eskiler aşama 2 (aşama 1 sonucuna bağlı üst sınır).
        const kalan = k.eksik.filter((y) => { const yas = sezonYasi(o.dogum, y); return yas === null || yas >= KARIYER_YAS; }).sort((a, b) => b - a);
        const b = sorguBilanco.get(g) ?? { oyuncu: 0, ham: 0, yasElenen: 0, kalan: 0, asama1: 0, asama2: 0 };
        b.oyuncu += 1; b.ham += k.eksik.length; b.yasElenen += k.eksik.length - kalan.length; b.kalan += kalan.length; b.asama1 += kalan.length > 0 ? 1 : 0; b.asama2 += Math.max(0, kalan.length - 1);
        sorguBilanco.set(g, b);
        sorguAdet += kalan.length;
        kalan.forEach((y, i) => sorgular.push({ kategori: `kalibrasyon-${g}`, neden: `reytingi hesaplanamayan oyuncu (${g}): diskte olmayan önceki sezon`, ucNokta: 'players', parametre: { id: o.apiId, season: y }, adet: 1, kapsam: `oyuncu:${o.h}`, asama: i === 0 ? 1 : 2, fayda: { tur: 'reyting', hedef: o.h } }));
      }
      say(yasD, yasKovasi(o.yas)); say(kademeD, `kademe ${o.kademe}`); say(dkD, dakikaKovasi(Math.max(toplam, h?.dk ?? 0))); say(ulkeD, o.ulke); say(kurtD, `${k.karar}:${k.neden}`);
      if (g === 'oyun-verisi-yok') say(gNeden, o.gameNeden || 'bilinmiyor');
      satirlar.push([o.key, o.h, o.ad, o.ulke, o.kademe, o.kulupKey, o.yas, o.line, o.apiId ?? '', o.guven ?? '', kr.durum, kr.neden, o.g.kr?.durum ?? 'satir-yok', o.g.kr?.neden ?? '', toplam, kr.dakika, poz.length, sez.map(([y, d]) => `${y}:${d}`).join(' '), poz.length ? Math.min(...poz) : '', poz.length ? Math.max(...poz) : '', sez.filter(([y]) => y >= startY).reduce((a, [, d]) => a + d, 0), kr.hazirlikSatir, kr.hazirlikDk, kr.disiSatir, kr.disiDk, h ? h.satir : '', h ? h.sifirDk : '', h ? [...h.sezonlar].sort().join(' ') : '', h ? [...h.idSorgu].sort().join(' ') : '', k.eksik.join(' '), k.karar, k.neden, o.gameNeden, o.baslangic, evh(o.t.katmanda), o.t.oz?.motora ?? '', o.tarihliGiris?.t ?? '']);
    }
    dosyalar.push({ ad: GRUP_DOSYALARI[g], icerik: csvYaz(satirlar), adIcerir: false });
    grupBilgi[g] = { adet: liste.length, yas: yasD, kademe: kademeD, dakika: dkD, ulke: ulkeD, kurtarma: kurtD, kurtarilabilirOyuncu: kurtOyuncu, sorgu: sorguAdet, gameNeden: gNeden };
  }

  // --- mükerrer / şüpheli kopya ---
  const tdn = (f) => oyuncular.reduce((a, o) => a + (o.t.kr?.denetim?.[f] ?? 0), 0);
  const kd = (f) => oyuncular.reduce((a, o) => a + (o.t.kr?.[f] ?? 0), 0);
  const tekrar = oyuncular.flatMap((o) => o.t.kr?.denetim?.tekrar ?? []);
  const supheli = oyuncular.flatMap((o) => o.t.kr?.denetim?.supheli ?? []);
  const mukerrer = oyuncular.flatMap((o) => o.t.kr?.denetim?.mukerrer ?? []);
  const mukerrerBelirsiz = oyuncular.flatMap((o) => o.t.kr?.denetim?.mukerrerBelirsiz ?? []);
  const belirsiz = oyuncular.flatMap((o) => o.t.kr?.denetim?.belirsiz ?? []);
  const topDk = (l) => l.reduce((a, x) => a + (Number(x.dakika) || 0), 0);
  const tekrarAyni = tekrar.filter((x) => x.ayniVektor);
  const tekrarFark = tekrar.filter((x) => !x.ayniVektor);
  const supheliSecildi = supheli.filter((x) => x.karar === 'secildi');
  const supheliBelirsiz = supheli.filter((x) => x.karar === 'belirsiz');
  const mSebep = new Map(); for (const x of mukerrer) say(mSebep, x.sebep ?? '?');
  const mbTur = new Map(); for (const x of mukerrerBelirsiz) say(mbTur, x.tur ?? '?');
  const sNeden = new Map(); for (const x of supheli) say(sNeden, `${x.karar}:${x.neden ?? '?'}`);
  const hamTurTum = mukerrerDosya?.ozet ?? null;
  const turSatirlari = [['tur', 'sayac', 'adet', 'dakika', 'oyuncuSayisi', 'tanim']];
  const oyuncuSay = (f) => oyuncular.filter((o) => (o.t.kr?.denetim?.[f]?.length ?? 0) > 0).length;
  turSatirlari.push(['ozdes-tekrar-birebir', 'denetim.tekrar (ayniVektor=true)', tekrarAyni.length, topDk(tekrarAyni), new Set(oyuncular.filter((o) => (o.t.kr?.denetim?.tekrar ?? []).some((x) => x.ayniVektor)).map((o) => o.key)).size, 'aynı oyuncu+sezon+takım+lig anahtarı birden çok sorgudan gelmiş, değerler birebir aynı; dakika tek kez sayıldı']);
  turSatirlari.push(['ozdes-tekrar-farkli-deger', 'denetim.tekrar (ayniVektor=false)', tekrarFark.length, topDk(tekrarFark), new Set(oyuncular.filter((o) => (o.t.kr?.denetim?.tekrar ?? []).some((x) => !x.ayniVektor)).map((o) => o.key)).size, 'aynı anahtar, farklı değerler (en çok dakikalı tutuldu); dakika = küçük olanın dakikası']);
  turSatirlari.push(['supheli-kopya-kanitla-secildi', 'denetim.supheli (karar=secildi)', supheliSecildi.length, topDk(supheliSecildi), new Set(oyuncular.filter((o) => (o.t.kr?.denetim?.supheli ?? []).some((x) => x.karar === 'secildi')).map((o) => o.key)).size, 'aynı lig-sezonda özdeş vektör, farklı takım; doğru takım kanıtla seçildi, diğeri sayılmadı']);
  turSatirlari.push(['supheli-kopya-kulup-belirsiz', 'denetim.supheli (karar=belirsiz)', supheliBelirsiz.length, topDk(supheliBelirsiz), new Set(oyuncular.filter((o) => (o.t.kr?.denetim?.supheli ?? []).some((x) => x.karar === 'belirsiz')).map((o) => o.key)).size, 'özdeş vektör, farklı takım; kanıt belirleyemedi: dakika tek kez sayıldı, takıma yazılmadı']);
  turSatirlari.push(['kulup-belirsiz-grup', 'denetim.belirsiz', belirsiz.length, topDk(belirsiz), oyuncuSay('belirsiz'), 'belirsiz karara düşen şüpheli GRUP sayısı (dakika = tek kez sayılan)']);
  turSatirlari.push(['mukerrer-yarisma-sezon-kopyasi', 'denetim.mukerrer', mukerrer.length, topDk(mukerrer), oyuncuSay('mukerrer'), 'özdeş vektör farklı sezon/yarışmada (mukerrer.mjs): kopya satır sayılmadı']);
  turSatirlari.push(['mukerrer-belirsiz', 'denetim.mukerrerBelirsiz', mukerrerBelirsiz.length, topDk(mukerrerBelirsiz), oyuncuSay('mukerrerBelirsiz'), 'gerçek sezon/yarışma kanıtla belirlenemedi: dakika tek kez sayıldı']);
  const hazirlikDk = kd('hazirlikDk'); const disiDk = kd('disiDk');
  turSatirlari.push(['hazirlik-satiri', 'denetim.hazirlikSatir', kd('hazirlikSatir'), hazirlikDk, oyuncular.filter((o) => (o.t.kr?.hazirlikSatir ?? 0) > 0).length, 'hazırlık maçı satırı: hesap dışı (mükerrer değil; ayrı sayaç)']);
  turSatirlari.push(['milli-takim-satiri', 'denetim.disiSatir', kd('disiSatir'), disiDk, oyuncular.filter((o) => (o.t.kr?.disiSatir ?? 0) > 0).length, 'milli takım satırı: hesap dışı (mükerrer değil; ayrı sayaç)']);
  if (ayrilis?.mukerrer) turSatirlari.push(['mukerrer-transfer', 'rapor/ayrilis-denetim.json mukerrer', ayrilis.mukerrer.grup ?? 0, '', ayrilis.mukerrer.oyunOyuncusuGrup ?? '', `transfer kaydı yinelenmesi: ${ayrilis.mukerrer.birlesenKayit ?? '?'} ham kayıt → ${ayrilis.mukerrer.kalanKayit ?? '?'} işlem (dakikayı etkilemez; tarih denetimidir)`]);
  dosyalar.push({ ad: 'kalibrasyon/mukerrer-tur.csv', icerik: csvYaz(turSatirlari), adIcerir: false });

  // şüpheli kopya listesi (78): reyting-sonuc.json denetim.supheli ⨝ rapor/mukerrer-denetim.json grupları
  const grupIndeks = new Map(); // apiId|sezon|lig → grup
  for (const g of mukerrerDosya?.gruplar ?? []) {
    if (g.tur !== 'ayni-lig-farkli-takim') continue;
    const k0 = g.kayitlar?.[0];
    if (k0) grupIndeks.set(`${g.oyuncu}|${k0.sezon}|${k0.ligId}`, g);
  }
  const supheliCsv = [['oyunKimlik', 'h', 'kurgusalAd', 'apiId', 'sezon', 'ligId', 'ligTuru', 'karar', 'secilenTakimId', 'atilanTakimId', 'tumTakimIdleri', 'atilanDakika', 'atilanMac', 'atilanReyting', 'sayilanDakika', 'nedenKodu', 'kanitKodlari']];
  const sIdx = new Map();
  for (const o of supheliOyuncu) {
    for (const s of o.t.kr.denetim.supheli) {
      const a = `${o.apiId}|${s.sezon}|${s.ligId}`;
      const g = grupIndeks.get(a) ?? null;
      const sira = sIdx.get(a) ?? 0; sIdx.set(a, sira + 1);
      const tut = g?.kayitlar?.find((k) => k.tutuldu) ?? null;
      const atilanlar = (g?.kayitlar ?? []).filter((k) => !k.tutuldu);
      const at = atilanlar[sira] ?? null;
      const hs = ham?.satirlar.get(a) ?? [];
      const hr = at ? hs.find((x) => x.takim === at.takimId) : null;
      supheliCsv.push([o.key, o.h, o.ad, o.apiId, s.sezon, s.ligId, at?.ligTuru ?? tut?.ligTuru ?? '', s.karar, s.karar === 'secildi' ? (tut?.takimId ?? '') : '', at?.takimId ?? '', (g?.kayitlar ?? []).map((k) => k.takimId).join('|'), s.dakika ?? '', at?.mac ?? hr?.mac ?? '', hr?.reyting ?? '', g?.sayilanDk ?? '', s.neden ?? '', (s.kanit ?? []).map(kanitKodu).join(' ')]);
    }
  }
  dosyalar.push({ ad: 'kalibrasyon/supheli-kopya.csv', icerik: csvYaz(supheliCsv), adIcerir: false });

  // mükerrer sorguları: kulüp belirsiz (transfer kaydı yoksa) ve sezon belirsiz (id+sezon). Her eleman TEK somut istektir (sorgu sözleşmesi).
  const hOf = new Map(oyuncular.filter((o) => o.apiId !== null).map((o) => [o.apiId, o.h]));
  const mukSorguBilanco = { kulupOyuncu: 0, kulupYapilmis: 0, sezonAday: 0, sezonYapilmis: 0, sezonKalan: 0 };
  {
    const transferVar = (id) => existsSync(yol(klasor, 'ham', 'transfers', `player=${id}.json`));
    const belirsizOyuncu = new Set(oyuncular.filter((o) => (o.t.kr?.denetim?.belirsiz?.length ?? 0) > 0 && o.apiId !== null).map((o) => o.apiId));
    const transferYok = [...belirsizOyuncu].filter((id) => !transferVar(id)).sort((x, y) => x - y);
    mukSorguBilanco.kulupOyuncu = belirsizOyuncu.size;
    mukSorguBilanco.kulupYapilmis = belirsizOyuncu.size - transferYok.length;
    for (const id of transferYok) sorgular.push({ kategori: 'mukerrer-kulup-belirsiz', neden: 'şüpheli kopyada hangi takımın gerçek olduğu kanıtlanamadı; transfer geçmişi diskte yok', ucNokta: 'transfers', parametre: { player: id }, adet: 1, kapsam: `oyuncu:${hOf.get(id)}`, asama: 1, fayda: { tur: 'mukerrer', hedef: hOf.get(id) } });
    const sezonCift = new Set();
    for (const o of oyuncular) for (const x of o.t.kr?.denetim?.mukerrerBelirsiz ?? []) if (o.apiId !== null) for (const ad of x.adaylar ?? []) sezonCift.add(`${o.apiId}|${ad.sezon}`);
    const yapilan = new Set();
    for (const a of sezonCift) { const [id, y] = a.split('|'); if (ham?.oyuncu.get(Number(id))?.idSorgu.has(Number(y))) yapilan.add(a); }
    mukSorguBilanco.sezonAday = sezonCift.size;
    mukSorguBilanco.sezonYapilmis = yapilan.size;
    for (const a of [...sezonCift].filter((x) => !yapilan.has(x)).sort()) {
      const [id, y] = a.split('|').map(Number);
      sorgular.push({ kategori: 'mukerrer-sezon-belirsiz', neden: 'özdeş vektörlü satırın gerçek sezonu/yarışması kanıtlanamadı', ucNokta: 'players', parametre: { id, season: y }, adet: 1, kapsam: `oyuncu:${hOf.get(id)}`, asama: 1, fayda: { tur: 'mukerrer', hedef: hOf.get(id) } });
      mukSorguBilanco.sezonKalan += 1;
    }
  }

  // --- motor uyumu: iki katman dosyası oyun motorunda kabul edilir mi? ---
  const motorUyum = {};
  const hGiris = new Map(oyuncular.map((o) => [o.h, o]));
  const motorSatir = [['kip', 'h', 'oyunKimlik', 'kurgusalAd', 'sezon', 'alan', 'motorNedenKodu', 'neden']];
  for (const kip of [KIP_TEMMUZ, KIP_GUNCEL]) {
    const kat = kipler[kip].katman?.k ?? null;
    motorUyum[kip] = kat ? katmanMotorUyumu(kat, startY) : null;
    for (const x of motorUyum[kip]?.ihlaller ?? []) {
      const o = x.oyuncu ? hGiris.get(x.oyuncu) : null;
      motorSatir.push([kip, x.oyuncu ?? '', o?.key ?? '', o?.ad ?? '', x.sezon ?? '', x.alan, x.kod, x.neden]);
    }
  }
  const motorKabul = (kip) => (motorUyum[kip] === null ? 'katman-yok' : motorUyum[kip].kabul ? 'evet' : 'hayir');
  {
    const L = ['# Katman oyunda kabul edilir mi? (V82E; AD İÇERMEZ, sorgu atılmadı)', '',
      'Oyun motoru (`src/engine/datapack/localCalibration.ts` `parseLocalLayer`) katmanda TEK bir kural ihlalinde BÜTÜN katmanı reddeder; oyun (`src/worker/host.ts loadLayer`) bunu sessizce yok sayar: o durumda ne kalibrasyon, ne kadro, ne de editör ayarı uygulanır.',
      'Bu rapor aynı kuralları saf JS ile (`iceaktar.mjs katmanMotorUyumu`) diskteki katman dosyalarına uygular. Motorun sezon sınırları: dakika ≤ 6000, maç ≤ 100, reyting −1 ya da 1000..10000, sezon başlangıç yılından önce ve en çok 10 yıl eski.', '',
      '| Katman | Dosya | **Katman oyunda kabul edilir mi** | İhlal | Oyuncu | Oyuncu-sezon |', '|---|---|---|---|---|---|'];
    for (const kip of [KIP_TEMMUZ, KIP_GUNCEL]) {
      const u = motorUyum[kip];
      L.push(`| ${kip === KIP_TEMMUZ ? 'Başlangıç (temmuz-2026)' : 'Güncel (2026/27)'} | ${KATMAN_DOSYALARI[kip]} | **${u === null ? 'bilinmiyor (dosya yok)' : u.kabul ? 'evet' : 'hayır'}** | ${u ? sayi(u.ihlaller.length) : '—'} | ${u ? sayi(u.oyuncuSayisi) : '—'} | ${u ? sayi(u.sezonSayisi) : '—'} |`);
    }
    L.push('');
    for (const kip of [KIP_TEMMUZ, KIP_GUNCEL]) {
      const u = motorUyum[kip];
      if (!u || u.kabul) continue;
      const alanlar = new Map(); for (const x of u.ihlaller) say(alanlar, `${x.alan} (${x.kod})`);
      L.push(`## ${kip}: reddedilecek kayıtlar`, '', `Alanlara göre: ${siraliDizi(alanlar).map(([k, n]) => `${k}: ${sayi(n)}`).join(', ')}.`, '', '| Oyuncu | Sezon | Alan | Neden |', '|---|---|---|---|');
      for (const x of u.ihlaller.slice(0, 60)) L.push(`| ${x.oyuncu ?? '(katman)'} | ${x.sezon ?? ''} | ${x.alan} | ${x.neden} |`);
      if (u.ihlaller.length > 60) L.push(`| … | | | (+${u.ihlaller.length - 60} kayıt; tamamı motor-uyumu.csv) |`);
      L.push('');
    }
    if (kipler[KIP_TEMMUZ].katman || kipler[KIP_GUNCEL].katman) {
      const hepsi = [KIP_TEMMUZ, KIP_GUNCEL].every((k) => motorUyum[k]?.kabul === true);
      L.push(hepsi ? 'Sonuç: iki katman da motor tarafından KABUL edilir.' : 'Sonuç: katman oyunda REDDEDİLİR. Düzeltme: menü 9 (`import`) sınır dışı sezonu bilinmiyor (−1) yazan sürümle yeniden çalıştırılmalıdır; kaynak veri nedeni `yuksek-dakika.md` içinde.', '');
    } else L.push('> Katman dosyası bulunamadı: motor uyumu ölçülemedi.', '');
    dosyalar.push({ ad: 'kalibrasyon/motor-uyumu.md', icerik: `${L.join('\n')}\n`, adIcerir: false });
    dosyalar.push({ ad: 'kalibrasyon/motor-uyumu.csv', icerik: csvYaz(motorSatir), adIcerir: false });
  }

  // --- yüksek dakika: bir sezonda > YUKSEK_DAKIKA dk ya da > YUKSEK_MAC maç (kulüp yarışmaları) ve motor sınırını aşanlar; ham satır ayrıntısı ---
  const yuksekSatir = [['oyunKimlik', 'h', 'kurgusalAd', 'apiId', 'sezon', 'sezonDakikaIstatistik', 'sezonMacIstatistik', 'motorSiniriAsiyor', 'motorNedeni', 'sezonSinifi', 'satirNo', 'satirSayisi', 'ligId', 'ligTuru', 'takimId', 'dakika', 'mac', 'ilk11', 'gol', 'asist', 'reyting', 'ligIstatistikDakika', 'kopyaSayisi', 'kopyaFarkliDeger', 'sorguIzi', 'satirRolu', 'enYakinSatir', 'esitAlanlar', 'farkliAlanlar', 'esitOran']];
  const yuksekSinif = new Map();
  const yuksekMotorSinif = new Map();
  for (const y of yuksekAday.sort((a, b) => (a.o.h < b.o.h ? -1 : a.o.h > b.o.h ? 1 : b.sezon - a.sezon))) {
    const kr = y.o.t.kr;
    const hamSatir = ham?.satir2 ? satirlariBirlestir(ham.satir2.get(`${y.o.apiId}|${y.sezon}`) ?? []) : [];
    const sn = sezonSiniflandir(hamSatir, y.motor !== null);
    y.satirlar = hamSatir; y.sn = sn;
    say(yuksekSinif, sn.sinif);
    if (y.motor) say(yuksekMotorSinif, sn.sinif);
    const turOf = new Map(); const ligDk = new Map();
    for (const r of kr.istat) if (r.sezon === y.sezon) { if (!turOf.has(r.ligId)) turOf.set(r.ligId, r.tur); ligDk.set(r.ligId, (ligDk.get(r.ligId) ?? 0) + (Number(r.min) > 0 ? r.min : 0)); }
    const taban = [y.o.key, y.o.h, y.o.ad, y.o.apiId, y.sezon, y.dk, y.mac, evh(y.motor !== null), y.motor ? y.motor.neden.join('+') : '', sn.sinif];
    if (hamSatir.length === 0) { yuksekSatir.push([...taban, '', 0, '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '']); continue; }
    hamSatir.forEach((r, i) => {
      const b = sn.bilgi[i];
      yuksekSatir.push([...taban, i + 1, hamSatir.length, r.ligId ?? '', turOf.get(r.ligId) ?? 'istatistik-disi', r.takimId ?? '', r.dk, r.mac, r.ilk11, r.gol ?? '', r.asist ?? '', r.reyting ?? '', ligDk.get(r.ligId) ?? 0, r.kopya, evh(r.kopyaFarkliDeger), r.sorgular.join(' | '), b.rol, b.enYakin === -1 ? '' : b.enYakin, b.esit.join(' '), b.farkli.join(' '), b.oran]);
    });
  }
  {
    const motorSezon = yuksekAday.filter((y) => y.motor !== null);
    const L = ['# Yüksek dakika tanısı (V82E; AD İÇERMEZ, sorgu atılmadı)', '',
      `Kapsam: başlangıç kipi, kulüp yarışmaları (lig/kıta/kupa/türü doğrulanmamış), tamamlanmış sezon; bir sezonda > ${YUKSEK_DAKIKA} dakika ya da > ${YUKSEK_MAC} maç olan oyuncu-sezonlar ile motor \`sure\` sınırını (dakika > ${MOTOR_SURE_SINIRI.dakika}, maç > ${MOTOR_SURE_SINIRI.mac}, reyting dışı) aşanlar (bunlar \`motorSiniriAsiyor = evet\`).`,
      `Her oyuncu-sezon için ham \`players\` yanıtından o sezona katkı veren HER satır (lig, takım, dakika, maç, ilk 11, gol, asist, reyting, sorgu izi) \`yuksek-dakika.csv\` içindedir; ham kayıt kopyalanmaz, yalnız sayılar. Mükerrer kuralı (\`cikti.mjs\`) DEĞİŞMEDİ.`, '',
      `- Aday oyuncu-sezon: **${sayi(yuksekAday.length)}** (${sayi(new Set(yuksekAday.map((y) => y.o.apiId)).size)} oyuncu); motor sınırını aşan oyuncu-sezon: **${sayi(motorSezon.length)}** (${sayi(new Set(motorSezon.map((y) => y.o.apiId)).size)} oyuncu).`,
      `- Ham satır ayrıntısı: ${ham?.satir2 ? 'üretildi' : '**YOK** (ham/players diskte bulunamadı: yalnız istatistik toplamları; sınıf = ham-yok)'}.`, '',
      '## Açıklama sınıfı dağılımı', '', '| Sınıf | Aday sezon | Motor sınırını aşan sezon |', '|---|---|---|'];
    for (const [k, n] of siraliDizi(yuksekSinif)) L.push(`| ${k} | ${sayi(n)} | ${sayi(yuksekMotorSinif.get(k) ?? 0)} |`);
    if (yuksekSinif.size === 0) L.push('| (aday yok) | 0 | 0 |');
    L.push('', '- `ayni-lig-toplam-satiri`: aynı ligde bir satır, aynı ligdeki ≥ 2 satırın dakika/maç/gol toplamına eşit (kulüp değiştiren oyuncuya ayrıca "toplam" satırı).',
      `- \`ayni-lig-farkli-takim-ozdes\` / \`-yakin-ozdes\` ve \`farkli-lig-ozdes\` / \`-yakin-ozdes\`: iki satırın sayım alt gruplarının tamamı / en az %${YAKIN_ORAN * 100} (≥ ${YAKIN_EN_AZ_GRUP} karşılaştırılabilir grup) eşit.`,
      `- \`gercek-yuksek\`: kopya kanıtı yok ve toplam motor sınırı içinde; \`belirsiz\`: kopya kanıtı yok ama motor sınırı aşılıyor (kaynak veri kontrolü gerekir).`, '');
    if (motorSezon.length > 0) {
      L.push('## Motor sınırını aşan oyuncu-sezonlar', '', '| Oyuncu | Sezon | Dakika | Maç | Neden | Sınıf | Ham satır |', '|---|---|---|---|---|---|---|');
      for (const y of motorSezon) L.push(`| ${y.o.h} | ${y.sezon} | ${sayi(y.dk)} | ${sayi(y.mac)} | ${y.motor.neden.join('+')} | ${y.sn.sinif} | ${y.satirlar.length} |`);
      L.push('');
    }
    dosyalar.push({ ad: 'kalibrasyon/yuksek-dakika.csv', icerik: csvYaz(yuksekSatir), adIcerir: false });
    dosyalar.push({ ad: 'kalibrasyon/yuksek-dakika.md', icerik: `${L.join('\n')}\n`, adIcerir: false });
  }

  // --- mükerrer etkisi: alternatif kararla reyting (basitleştirilmiş: yalnız başlangıç kipi) ---
  const etkiH = new Map();
  const hedefOf = (o) => {
    let t = etkiH.get(o.apiId);
    if (!t) { t = { oyunKimlik: o.key, h: o.h, ad: o.ad, ulke: o.ulke, kademe: o.kademe, yas: o.yas, kategoriler: new Map() }; etkiH.set(o.apiId, t); }
    return t;
  };
  const KAT_TEKRAR = 'farkli-degerli-tekrar';
  const KAT_KULUP = 'supheli-kopya-kulup-belirsiz';
  const KAT_MUKERRER = 'mukerrer-belirsiz';
  const KAT_YUKSEK = 'yuksek-dakika';
  for (const o of tekrarFarkliOyuncu) {
    hedefOf(o).kategoriler.set(KAT_TEKRAR, (alt) => {
      let dk = 0; let degisti = false; const ac = []; const gorulen = new Set();
      for (const x of o.t.kr.denetim.tekrar.filter((q) => !q.ayniVektor)) {
        const key = `${x.ligId}|${x.sezon}|${x.takimId}`;
        if (gorulen.has(key)) continue;
        gorulen.add(key);
        const kay = alt.get(key);
        const kopyalar = (ham?.satir2?.get(`${o.apiId}|${x.sezon}`) ?? []).filter((r) => r.ligId === x.ligId && r.takimId === x.takimId);
        const mevcut = kay ? JSON.stringify(kay.ham) : '';
        const diger = kopyalar.filter((r) => JSON.stringify(r.ham) !== mevcut).sort((a, b) => a.dk - b.dk)[0];
        if (!kay || !diger) { ac.push(`${x.sezon}:diger-kopya-bulunamadi`); continue; }
        alt.set(key, { ...kay, ham: diger.ham });
        dk += Math.abs(kayitDk(kay) - diger.dk); degisti = true;
        ac.push(`${x.sezon}:diger-kopya(${kayitDk(kay)}→${diger.dk} dk)`);
      }
      return { degisti, dk, aciklama: ac.join(' ') };
    });
  }
  for (const o of belirsizKulupOyuncu) {
    hedefOf(o).kategoriler.set(KAT_KULUP, (alt) => {
      let dk = 0; let degisti = false; const ac = [];
      for (const x of o.t.kr.denetim.belirsiz) {
        const key = `${x.ligId}|${x.sezon}|kulup-belirsiz`;
        const kay = alt.get(key);
        if (!kay) { ac.push(`${x.sezon}:kayit-yok`); continue; }
        dk += kayitDk(kay); alt.delete(key); degisti = true; ac.push(`${x.sezon}:satir-disi(${kayitDk(kay)} dk)`);
      }
      return { degisti, dk, aciklama: ac.join(' ') };
    });
  }
  for (const o of mukerrerBelirsizOyuncu) {
    hedefOf(o).kategoriler.set(KAT_MUKERRER, (alt) => {
      let dk = 0; let degisti = false; const ac = [];
      for (const x of o.t.kr.denetim.mukerrerBelirsiz) {
        for (const [key, kay] of [...alt]) {
          if (kay.mukerrerBelirsiz && kay.sezon === x.sezon && kay.ligId === x.ligId) { dk += kayitDk(kay); alt.delete(key); degisti = true; ac.push(`${x.sezon}:satir-disi(${kayitDk(kay)} dk)`); }
        }
      }
      return { degisti, dk, aciklama: ac.join(' ') };
    });
  }
  const yuksekOyuncu = new Map();
  for (const y of yuksekAday) if (y.sn && (y.sn.sil.size > 0 || y.sn.tumSezon)) yuksekOyuncu.set(y.o.apiId, [...(yuksekOyuncu.get(y.o.apiId) ?? []), y]);
  for (const liste of yuksekOyuncu.values()) {
    const o = liste[0].o;
    hedefOf(o).kategoriler.set(KAT_YUKSEK, (alt) => {
      let dk = 0; let degisti = false; const ac = [];
      for (const y of liste) {
        const sil = (key) => { const kay = alt.get(key); if (kay) { dk += kayitDk(kay); alt.delete(key); degisti = true; } return kay ? kayitDk(kay) : 0; };
        if (y.sn.tumSezon) { for (const [key, kay] of [...alt]) if (kay.sezon === y.sezon) { dk += kayitDk(kay); alt.delete(key); degisti = true; } ac.push(`${y.sezon}:sezon-disi(${y.sn.sinif})`); continue; }
        for (const i of y.sn.sil) { const r = y.satirlar[i]; const d = sil(`${r.ligId}|${y.sezon}|${r.takimId}`); ac.push(`${y.sezon}:satir-disi(lig ${r.ligId}, ${d} dk; ${y.sn.sinif})`); }
      }
      return { degisti, dk, aciklama: ac.join(' ') };
    });
  }
  let etki = null;
  let etkiNeden = '';
  if (etkiH.size === 0) etkiNeden = 'alternatif karar gerektiren oyuncu yok';
  else if (!esleme) etkiNeden = 'esleme.json yok';
  else if (!existsSync(yol(klasor, 'ham', 'players'))) etkiNeden = 'ham/players yok (alternatif satırlar ve kayıt kümesi kurulamaz)';
  else {
    try {
      const tabanSonuc = T.sonuc?.harita ?? null;
      etki = etkiHesapla({ klasor, dok, esleme, env, hedefler: etkiH, tabanSonuc, uyarilar });
    } catch (e) { etkiNeden = `yeniden hesap çalışmadı: ${String(e?.message ?? e).slice(0, 120)}`; uyarilar.push(`mükerrer etkisi hesaplanamadı: ${etkiNeden}`); }
  }
  const etkiOz = etki ? etkiOzeti(etki.satirlar, etki.tumDk) : null;
  if (etki?.tabanUyumsuz > 0) uyarilar.push(`mükerrer etkisi: ${etki.tabanUyumsuz}/${etki.taban} oyuncuda yeniden hesaplanan TABAN sonuç reyting-sonuc.json ile uyuşmuyor (sonuçlar güvenilmez)`);
  {
    const L = ['# Mükerrer / şüpheli satırların reyting üzerindeki etkisi (V82E; AD İÇERMEZ, sorgu atılmadı)', '',
      'Soru: bu belirsiz kararlar farklı verilseydi oyuncunun reytingi (ve katmana yazılan CA/özellik adayları) ne kadar değişirdi? Her kategori için ALTERNATİF karar ve mevcut karar aynı saf reyting işlevleriyle (`oyuncuReyting`, `yeniDegerler`) hesaplanıp karşılaştırılır.', '',
      '| Kategori | Mevcut karar | Alternatif karar |', '|---|---|---|',
      `| ${KAT_TEKRAR} | aynı (oyuncu, sezon, takım, lig) anahtarında en çok dakikalı kopya tutulur | öteki (farklı değerli) kopya |`,
      `| ${KAT_KULUP} | özdeş satırlardan biri dakikası tek kez sayılır, takıma yazılmaz | satır hiç sayılmaz |`,
      `| ${KAT_MUKERRER} | özdeş vektör (farklı sezon/yarışma) tek kez sayılır | satır hiç sayılmaz |`,
      `| ${KAT_YUKSEK} | mevcut kural (kopya yakalanmadıysa hepsi sayılır) | sınıfa göre: toplam satırı / kopya adayı satır sayılmaz; kanıtsız belirsiz sezon hiç sayılmaz (\`yuksek-dakika.md\`) |`, ''];
    if (etki === null) {
      L.push(`> **Yeniden hesap YAPILAMADI** (basitleştirildi): ${etkiNeden}. Aşağıda yalnız dakika payı analizi vardır.`, '');
    } else {
      L.push(`Taban doğrulaması: ${sayi(etki.taban)} oyuncu yeniden hesaplandı; \`reyting-sonuc.json\` ile uyuşmayan: **${sayi(etki.tabanUyumsuz)}** (0 olmalı).`, 'Sınırlama (basitleştirildi): yalnız başlangıç kipi; alternatif kararlar tek tek uygulanır (kategoriler birbirinden bağımsız); denetim (`denetim`) alanı alternatifte de aynı verilir (yalnız raporlama etkisi).', '');
      L.push('| Kategori | Oyuncu | |ΔCA| ≥ 1 | |ΔCA| ≥ 2 | En büyük |ΔCA| | CA hesaplanamayan | Katmana girer | Katmandan çıkar | Değişen dakika | Etkilenen oyuncuların dakikasına payı | Bütün dakikaya payı |', '|---|---|---|---|---|---|---|---|---|---|---|');
      for (const k of [KAT_TEKRAR, KAT_KULUP, KAT_MUKERRER, KAT_YUKSEK]) {
        const z = etkiOz[k];
        if (!z) { L.push(`| ${k} | 0 | — | — | — | — | — | — | — | — | — |`); continue; }
        L.push(`| ${k} | ${sayi(z.oyuncu)} | ${sayi(z.caFarkli1)} | ${sayi(z.caFarkli2)} | ${sayi(z.enBuyukFark)} | ${sayi(z.caHesaplanamayan)} | ${sayi(z.katmanaGirer)} | ${sayi(z.katmandanCikar)} | ${sayi(z.degisenDk)} | %${(z.oyuncuDkPayi * 100).toFixed(2)} | %${(z.tumDkPayi * 100).toFixed(3)} |`);
      }
      L.push('', 'Not: "|ΔCA|" = alternatif CA − mevcut CA; CA, oyun paketi özellikleri varsa motorun formülüyle hesaplanan yeni CA (`yeniDegerler.caYeni`), yoksa CA adayıdır (`caKaynagi` sütunu). Ayrıntı: `mukerrer-etki.csv`.', '');
    }
    // Yeniden hesap olmasa da dakika payı (denetim kayıtlarından).
    const topSayilan = oyuncular.reduce((t, o) => t + (o.t.kr?.sonraDk ?? 0), 0);
    const dkTekrar = oyuncular.reduce((t, o) => t + (o.t.kr?.denetim?.tekrar ?? []).filter((x) => !x.ayniVektor).reduce((a, x) => a + (Number(x.dakika) || 0), 0), 0);
    const dkBelirsizKulup = oyuncular.reduce((t, o) => t + (o.t.kr?.denetim?.supheli ?? []).filter((x) => x.karar === 'belirsiz').reduce((a, x) => a + (Number(x.dakika) || 0), 0), 0);
    const dkMukBel = oyuncular.reduce((t, o) => t + (o.t.kr?.denetim?.mukerrerBelirsiz ?? []).reduce((a, x) => a + (Number(x.dakika) || 0), 0), 0);
    const dkYuksek = yuksekAday.reduce((t, y) => t + y.dk, 0);
    L.push('## Dakika payı (denetim kayıtlarından; yeniden hesap gerekmez)', '', '| Kategori | Kayıt | Dakika | Sayılan toplam dakikaya payı |', '|---|---|---|---|');
    const pay = (d) => (topSayilan > 0 ? `%${((d / topSayilan) * 100).toFixed(3)}` : '—');
    L.push(`| ${KAT_TEKRAR} | ${sayi(tekrarFarkliOyuncu.reduce((t, o) => t + o.t.kr.denetim.tekrar.filter((x) => !x.ayniVektor).length, 0))} | ${sayi(dkTekrar)} | ${pay(dkTekrar)} |`,
      `| ${KAT_KULUP} | ${sayi(oyuncular.reduce((t, o) => t + (o.t.kr?.denetim?.supheli ?? []).filter((x) => x.karar === 'belirsiz').length, 0))} | ${sayi(dkBelirsizKulup)} | ${pay(dkBelirsizKulup)} |`,
      `| ${KAT_MUKERRER} | ${sayi(mukerrerBelirsiz.length)} | ${sayi(dkMukBel)} | ${pay(dkMukBel)} |`,
      `| ${KAT_YUKSEK} (sezon toplamı) | ${sayi(yuksekAday.length)} | ${sayi(dkYuksek)} | ${pay(dkYuksek)} |`, '');
    L.push('Dakika, kopyaların KÜÇÜK olanının dakikasıdır (çift sayılmayan pay); yüksek dakika satırı sezon toplamıdır (üst sınır).', '');
    dosyalar.push({ ad: 'kalibrasyon/mukerrer-etki.md', icerik: `${L.join('\n')}\n`, adIcerir: false });
    const csvEtki = [['kategori', 'oyunKimlik', 'h', 'kurgusalAd', 'apiId', 'ulke', 'kademe', 'yas', 'durumMevcut', 'durumAlternatif', 'caMevcut', 'caAlternatif', 'caFark', 'caKaynagi', 'degisenOzellik', 'enBuyukOzellikFarki_1_20', 'enBuyukFarkOzellik', 'adayEkleCikar', 'katmanaEtkisi', 'degisenDakika', 'oyuncuSayilanDakika', 'degisenDakikaPayi', 'alternatifUygulandi', 'aciklama']];
    for (const x of etki?.satirlar ?? []) csvEtki.push([x.kategori, x.oyunKimlik, x.h, x.ad, x.apiId, x.ulke, x.kademe, x.yas, x.durum0, x.durum1, x.ca0 ?? '', x.ca1 ?? '', x.fark ?? '', x.caKaynak, x.degisen, x.enBuyuk, x.enBuyukAd, x.ekleCikar, x.katman, x.degisenDk, x.toplamDk, x.toplamDk > 0 ? Number((x.degisenDk / x.toplamDk).toFixed(4)) : '', evh(x.degisti), x.aciklama]);
    dosyalar.push({ ad: 'kalibrasyon/mukerrer-etki.csv', icerik: csvYaz(csvEtki), adIcerir: false });
  }

  // --- özet nesnesi ---
  Object.assign(ozet, {
    paketOyuncusu: oyuncular.length, eslesmis: St.m.esleme, reytingSatiriBaslangic: St.m.reytingSatiri, reytingSatiriGuncel: Sg.m.reytingSatiri,
    reytingHesaplananBaslangic: St.m.hesaplanan, reytingHesaplananGuncel: Sg.m.hesaplanan, katmanOyuncuBaslangic: St.m.katmanKayit, katmanOyuncuGuncel: Sg.m.katmanKayit,
    katmanOzetBaslangic: St.m.katmanOzetDeklarasyon, katmanOzetGuncel: Sg.m.katmanOzetDeklarasyon,
    katmanVarHesaplananDegilBaslangic: St.m.yalnizKatman, katmanVarHesaplananDegilGuncel: Sg.m.yalnizKatman, hesaplananKatmanYokBaslangic: St.m.yalnizHesaplanan, hesaplananKatmanYokGuncel: Sg.m.yalnizHesaplanan,
    motoraGirenOyuncuBaslangic: motorTemmuz, motoraGirenOyuncuGuncel: motorGuncel,
    oyunVerisiYokKatmandaBaslangic: Kt.katmandaOyunVerisiYok, oyunVerisiYokKatmandaGuncel: Kg.katmandaOyunVerisiYok,
    oyunVerisiYokKatmandaMotoraGirenBaslangic: Kt.motoraGirenOzellikli, oyunVerisiYokKatmandaMotoraGirenGuncel: Kg.motoraGirenOzellikli,
    oyunVerisiYokKatmandaYalnizInjuryBaslangic: Kt.yalnizInjuryProne, oyunVerisiYokKatmandaCaUygulanirBaslangic: Kt.caUygulanir,
    oyunVerisiYokTarihliGiren: tarihliGirenler.length,
    gruplar: Object.fromEntries(Object.entries(grupBilgi).map(([g, b]) => [g, b.adet])), grupDiger: Object.fromEntries(grupDiger),
    mukerrerSatir: tekrar.length, mukerrerDakika: tdn('tekrarDk'), supheliKopya: supheli.length, supheliDakika: tdn('supheliDk'), belirsizGrup: belirsiz.length, mukerrerYarismaSatir: mukerrer.length, mukerrerBelirsiz: mukerrerBelirsiz.length,
    hamTarananDosya: ham?.dosya ?? 0,
  });

  // --- uzlasma-ozet.md ---
  const karsi = (a, b) => (a === null || a === undefined ? '—' : a === b ? `${sayi(a)} ✔ (kullanıcıyla aynı)` : `${sayi(a)} (kullanıcı: ${sayi(b)}; fark ${sayi(a - b)})`);
  const L = ['# Kalibrasyon ↔ reyting uzlaşması (V82A tanı; AD İÇERMEZ, sorgu atılmadı)', ''];
  L.push('Bu rapor diskteki dosyalardan yeniden üretilmiştir; eşleştirme kuralı, güven eşiği ve kalibrasyon davranışı DEĞİŞMEDİ (yalnız ölçüm).', '');
  L.push('## Sayılar ve tanımları (kullanıcının menü 7 çıktısıyla karşılaştırma)', '', '| Sayı | Bu veride | Tanım (dosya, süzgeç) |', '|---|---|---|');
  L.push(`| Paket oyuncusu | ${karsi(oyuncular.length, KULLANICI_SAYILARI.paketOyuncusu)} | oyun-paketi.json: tüm ulus/lig/kulüp oyuncuları |`);
  L.push(`| Eşleşmiş | ${karsi(St.m.reytingSatiri, KULLANICI_SAYILARI.eslesmis)} | reyting-sonuc.json \`sonuc\` satırı = esleme.oyuncular ∩ döküm (cikti.mjs reytingHesapla: \`if (!g) continue\`); esleme.json oyuncu kaydı: ${sayi(St.m.esleme)} |`);
  L.push(`| Reyting hesaplanan — başlangıç | ${karsi(St.m.hesaplanan, KULLANICI_SAYILARI.reytingBaslangic)} | reyting-sonuc.json: \`hesaplananSatir\` (pilot-hedef.mjs:15): reyting.durum = 'tamam' VE kategori ≠ 'oyun-verisi-yok' (= \`ozetle().hesaplanan\`) |`);
  L.push(`| Reyting hesaplanan — güncel | ${karsi(Sg.m.hesaplanan, KULLANICI_SAYILARI.reytingGuncel)} | reyting-sonuc-guncel.json, aynı süzgeç |`);
  L.push(`| Katmandaki oyuncu — başlangıç | ${karsi(St.m.katmanKayit, KULLANICI_SAYILARI.katmanBaslangic)} | kalibrasyon-katmani.json \`oyuncular\` anahtar sayısı (özetteki \`katmandakiOyuncu\`: ${sayi(St.m.katmanOzetDeklarasyon)}); iceaktar.mjs:90-92: durum 'tamam' ve ≥1 özellik/CA adayı; kategori BAKILMAZ |`);
  L.push(`| Katmandaki oyuncu — güncel | ${karsi(Sg.m.katmanKayit, KULLANICI_SAYILARI.katmanGuncel)} | kalibrasyon-katmani-guncel.json, aynı süzgeç |`);
  L.push(`| Motorun gerçekte kalibre edeceği oyuncu — başlangıç / güncel | ${sayi(motorTemmuz)} / ${sayi(motorGuncel)} | katman kaydında ATTR_KEYS içinde \`uygulanir:true\` sayısal özelliği olan oyuncu (localCalibration.ts: yalnız ATTR_KEYS döngüsü; 54. özellik \`injuryProne\` motora girmez) |`, '');
  L.push('## Üç ayrı sayı: hesaplanan, katmana yazılan, motorun uygulayacağı (kip başına)', '',
    '| Sayı | Başlangıç | Güncel | Tanım |', '|---|---|---|---|',
    `| Reytingi HESAPLANAN oyuncu | ${sayi(St.m.hesaplanan)} | ${sayi(Sg.m.hesaplanan)} | durum 'tamam' VE kategori ≠ 'oyun-verisi-yok' |`,
    `| Katmana YAZILAN oyuncu | ${sayi(St.m.katmanKayit)} | ${sayi(Sg.m.katmanKayit)} | katman \`oyuncular\` anahtarı (durum 'tamam' ve ≥ 1 aday; oyun verisi olmayanlar dahil) |`,
    `| Katmanda ATTR_KEYS adayıyla motora GİRECEK oyuncu | ${sayi(motorTemmuz)} | ${sayi(motorGuncel)} | \`uygulanir: true\` sayısal özelliği ATTR_KEYS içinde olan (yalnız \`injuryProne\` adayı olanlar girmez) |`,
    `| Motor katmanı KABUL ediyor mu | ${motorKabul(KIP_TEMMUZ)} | ${motorKabul(KIP_GUNCEL)} | \`motor-uyumu.md\`: reddedilirse oyun katmanı sessizce yok sayar |`,
    `| Oyunda GERÇEKTE uygulanacak (üst sınır) | ${motorKabul(KIP_TEMMUZ) === 'evet' ? sayi(motorTemmuz) : motorKabul(KIP_TEMMUZ) === 'hayir' ? '0 (katman reddedilir)' : '—'} | ${motorKabul(KIP_GUNCEL) === 'evet' ? sayi(motorGuncel) : motorKabul(KIP_GUNCEL) === 'hayir' ? '0 (katman reddedilir)' : '—'} | kabul = motora girecek sayısı; kesin sayı yalnız oyun dünyasında ölçülür (dünyada olmayan oyuncu atlanır: \`uygulama-kaniti.md\`) |`, '');
  L.push('## Katman − hesaplanan farkı (oyuncu bazında; oyuncu-uzlasma.csv `farkSinifi`)', '');
  for (const [ad, S] of [['Başlangıç (temmuz-2026)', St], ['Güncel (2026/27)', Sg]]) {
    L.push(`### ${ad}`, '', `Uyumlu (hem hesaplanan hem katmanda): ${sayi(S.m.uyumlu)}; yalnız katmanda: ${sayi(S.m.yalnizKatman)}; yalnız hesaplananda: ${sayi(S.m.yalnizHesaplanan)}; ikisinde de yok: ${sayi(S.m.ikisiDeYok)}.`, '');
    L.push('| Yalnız katmanda olanlar (neden / gameNeden) | Oyuncu |', '|---|---|');
    for (const [k, n] of siraliDizi(S.yalnizKatmanNeden)) L.push(`| ${k} | ${sayi(n)} |`);
    if (S.yalnizKatmanNeden.size === 0) L.push('| (yok) | 0 |');
    L.push('', '| Yalnız hesaplananda olanlar | Oyuncu |', '|---|---|');
    for (const [k, n] of siraliDizi(S.yalnizHesNeden)) L.push(`| ${k} | ${sayi(n)} |`);
    if (S.yalnizHesNeden.size === 0) L.push('| (yok) | 0 |');
    L.push('', '| Reyting yetersiz (oyun verisi olan) nedeni | Oyuncu |', '|---|---|');
    for (const [k, n] of siraliDizi(S.yetersiz)) L.push(`| ${k === 'dakika-az' ? 'dakika-az (= dakika-yetersiz)' : k} | ${sayi(n)} |`);
    if (S.yetersiz.size === 0) L.push('| (yok) | 0 |');
    L.push('');
  }
  L.push('## Kod düzeyinde neden', '',
    '1. cikti.mjs:503 — `kategori: g.game ? \'normal\' : \'oyun-verisi-yok\'`; reytingi `game: null` oyuncuda da hesaplanır (durum \'tamam\' olabilir, mevcut özellik değeri olmadan).',
    '2. reyting.mjs:679 — oyunda mevcut değer yoksa her özellik `mevcut-deger-yok` olur ve ADAY ÜRETİLMEZ; ama reyting.mjs:791-800 sakatlık bloğu `oyun`dan bağımsızdır: oyuncunun lig-sezonunda `/injuries` kapsamı varsa `injuryProne` adayı (`uygulanir: true`, `onceki: null`) üretilir.',
    '3. iceaktar.mjs:90-92 — katmana yazma şartı yalnız `reyting.durum === \'tamam\'` ve ≥1 özellik/CA adayıdır; `kategori` BAKILMAZ. Böylece `game: null` + \'tamam\' + yalnız `injuryProne` adaylı oyuncu katmanda yer alır.',
    '4. cikti.mjs:661-663 ve pilot-hedef.mjs:15 — "reytingi hesaplanan" sayımı `oyun-verisi-yok` kategorisini DIŞLAR. Fark = (game: null ∧ tamam ∧ aday var) oyuncular; yukarıdaki tablodaki `katman-var-hesaplanan-degil:oyun-verisi-yok` satırı bunun oyuncu bazında dökümüdür.',
    '5. Motor tarafı: localCalibration.ts:268-273 yalnız ATTR_KEYS (53 özellik) üzerinde döner; `injuryProne` (54.) hiçbir oyuncuya uygulanmaz → yalnız-injuryProne kaydı `flat.length === 0` olur ve `players` haritasına girmez. Kesin kanıt bulutta motorla (V82D) yapılacaktır; burada araç tarafı ölçülür.', '');
  L.push('## Oyun verisi olmayan (`game: null`) oyunculara hatalı kalibrasyon uygulanmadığının araç tarafı ölçümü', '', '| Ölçüt | Başlangıç | Güncel |', '|---|---|---|');
  L.push(`| Katmanda kaydı olan game:null oyuncu | ${sayi(Kt.katmandaOyunVerisiYok)} | ${sayi(Kg.katmandaOyunVerisiYok)} |`);
  L.push(`| … yalnız \`injuryProne\` adaylı | ${sayi(Kt.yalnizInjuryProne)} | ${sayi(Kg.yalnizInjuryProne)} |`);
  L.push(`| … ATTR_KEYS içinde uygulanır özelliği olan (motora girer) | ${sayi(Kt.motoraGirenOzellikli)} | ${sayi(Kg.motoraGirenOzellikli)} |`);
  L.push(`| … \`ca.uygulanir = true\` | ${sayi(Kt.caUygulanir)} | ${sayi(Kg.caUygulanir)} |`);
  L.push(`| … \`caTuretilen\` alanı olan | ${sayi(Kt.caTuretilen)} | ${sayi(Kg.caTuretilen)} |`, '');
  const hataVar = Kt.motoraGirenOzellikli + Kg.motoraGirenOzellikli + Kt.caUygulanir + Kg.caUygulanir + Kt.caTuretilen + Kg.caTuretilen + Kt.ozellikAdlariDisinda + Kg.ozellikAdlariDisinda;
  if (!T.katman || !G.katman) L.push('> Katman dosyası eksik: bu ölçüm yapılamadı.', '');
  else if (hataVar === 0) L.push('Sonuç: game:null oyuncuların katman kayıtları ATTR_KEYS özelliği, CA uygulaması ya da türetilmiş CA taşımıyor; yalnız `injuryProne` adayı var (motor bunu uygulamaz). Araç tarafında hatalı kalibrasyon bulunmadı.', '');
  else { L.push(`> UYARI: game:null oyuncularda motora girebilecek kalibrasyon bulundu (${hataVar} kayıt-ölçüt). Ayrıntı oyuncu-uzlasma.csv (game=yok ∧ katmanda=evet).`, ''); uyarilar.push(`game:null oyuncularda motora girebilecek kalibrasyon: ${hataVar}`); }
  L.push('## Katmanda olup başlangıçta dünyada olmayan (game: null) oyuncular ve tarihli işlem', '');
  L.push(`Başlangıç katmanında game:null oyuncu: ${sayi(oyunYokT.length)}; bunların tarihli işlemle (\`katman.tarihliIslemler\`, \`giren\` kulüp dolu) sonradan dünyaya girebilecek olanı: ${sayi(tarihliGirenler.length)}; tarihli işlemi hiç olmayan: ${sayi(oyunYokT.filter((o) => o.tarihliIslem === 0).length)}.`, '');
  if (tarihAy.size) { L.push('| Giriş ayı | Oyuncu |', '|---|---|'); for (const [k, n] of [...tarihAy.entries()].sort()) L.push(`| ${k} | ${sayi(n)} |`); L.push('', `İşlem türü: ${siraliDizi(tarihTur).map(([k, n]) => `${k} ${sayi(n)}`).join(', ')}.`, ''); }
  L.push(`Güncel katman kadro bölümüne göre game:null oyuncular: ${siraliDizi(guncelKadroDagilim).map(([k, n]) => `${k} ${sayi(n)}`).join(', ') || '—'}.`, '');
  L.push('Not: Dünyaya sonradan girerse motor kalibrasyonu o an uygulayabilir; yalnız-injuryProne kaydı uygulanmayacağı için pratik etkisi yoktur. Kesin sınama (V82D) bulutta motorla yapılır.', '');
  L.push('## İlgili dosyalar', '', '- Ayrıntı: oyuncu-uzlasma.csv (her paket oyuncusu için tek satır; iki kip için ayrı sütunlar).', '- Beş grup: grup-*.csv + gruplar-ozet.md; mükerrer: mukerrer-ozet.md, mukerrer-tur.csv, supheli-kopya.csv.', '');
  dosyalar.push({ ad: 'kalibrasyon/uzlasma-ozet.md', icerik: `${L.join('\n')}\n`, adIcerir: false });

  // --- gruplar-ozet.md ---
  const G2 = ['# Reyting dışı kalan oyuncu grupları (başlangıç kipi; V82A tanı)', '', 'Grup tanımı = `grupKodu` (reyting.mjs `yetersizNeden` + cikti.mjs `kategori`): `dakika-az` = isim-huni.mjs `dakika-yetersiz`; `suren-sezon-az-dakika` yalnız güncel kipte oluşur ve bu gruplara dahil DEĞİLDİR.', '', '| Grup | Bu veride | Kullanıcı | Süzgeç |', '|---|---|---|---|'];
  const SUZGEC = {
    'api-satiri-yok': 'reyting.yetersizNeden = api-satiri-yok (kullanılabilir istatistik satırı yok; hazırlık/milli dakikası da yok)',
    'dakika-yetersiz': `yetersizNeden = dakika-az (seçilen sezonlarda ham dakika < ${AYAR.minVeri})`,
    'oyun-verisi-yok': 'kategori = oyun-verisi-yok (dökümde game: null; reyting durumundan bağımsız)',
    'yalniz-kariyer-sonrasi-sezon': 'yetersizNeden = yalniz-kariyer-sonrasi-sezon (satırlar yalnız kariyer başlangıcından sonraki sezonlarda)',
    'yalniz-hazirlik-ya-da-milli-takim': 'yetersizNeden = yalniz-hazirlik-ya-da-milli-takim (yalnız hesap dışı hazırlık/milli satırı var)',
  };
  for (const g of Object.keys(GRUP_DOSYALARI)) G2.push(`| ${g} | ${karsi(grupBilgi[g].adet, KULLANICI_SAYILARI[g])} | ${sayi(KULLANICI_SAYILARI[g])} | ${SUZGEC[g]} |`);
  const topGrup = Object.values(grupBilgi).reduce((a, b) => a + b.adet, 0);
  G2.push('', `Toplam: ${sayi(topGrup)} (eşleşmiş ${sayi(St.m.reytingSatiri)} − hesaplanan ${sayi(St.m.hesaplanan)} = ${sayi((St.m.reytingSatiri ?? 0) - St.m.hesaplanan)}); sınıflanamayan: ${siraliDizi(grupDiger).map(([k, n]) => `${k} ${sayi(n)}`).join(', ') || '0'}.`, '');
  G2.push(`Güncel kipte reyting dışı nedenler: ${siraliDizi(Sg.yetersiz).map(([k, n]) => `${k} ${sayi(n)}`).join(', ') || '—'} (oyun verisi olanlar).`, '');
  const dagilim = (m) => siraliDizi(m).map(([k, n]) => `${k}: ${sayi(n)}`).join(', ') || '—';
  for (const g of Object.keys(GRUP_DOSYALARI)) {
    const b = grupBilgi[g];
    G2.push(`## ${g} (${sayi(b.adet)})`, '', `- Yaş kovası: ${dagilim(b.yas)}`, `- Kademe: ${dagilim(b.kademe)}`, `- Toplam dakika kovası: ${dagilim(b.dakika)}`, `- Ülke (ilk 8): ${siraliDizi(b.ulke).slice(0, 8).map(([k, n]) => `${k}: ${sayi(n)}`).join(', ') || '—'}`);
    if (g === 'oyun-verisi-yok') G2.push(`- gameNeden kodu: ${dagilim(b.gameNeden)}`, '- API sorgusu bu grubu KURTARMAZ (sorun dökümde: oyun verisi/özellik yok). Ek sorgu önerilmez.');
    else G2.push(`- Ek sorguyla kurtarılabilir (tahmin): ${sayi(b.kurtarilabilirOyuncu)} oyuncu / ${sayi(b.adet)}; tahmini sorgu ${sayi(b.sorgu)}.`, `- Karar dağılımı: ${dagilim(b.kurtarma)}`, '- "olası" = en az bir önceki sezon için `players?id&season` sorgusu diskte yok ve oyuncu ≥ 19 yaş; gerçekten satır dönüp dönmeyeceği sorgu yapılmadan BİLİNMEZ (tahmin).');
    G2.push('');
  }
  const sorguAnahtar = (q) => `${q.ucNokta}?${Object.keys(q.parametre).sort().map((k) => `${k}=${q.parametre[k]}`).join('&')}`;
  const kalibSorgu = sorgular.filter((q) => q.kategori.startsWith('kalibrasyon-'));
  const benzersizKalib = new Set(kalibSorgu.map(sorguAnahtar)).size;
  const bTop = [...sorguBilanco.values()].reduce((t, b) => ({ oyuncu: t.oyuncu + b.oyuncu, ham: t.ham + b.ham, yasElenen: t.yasElenen + b.yasElenen, kalan: t.kalan + b.kalan, asama1: t.asama1 + b.asama1, asama2: t.asama2 + b.asama2 }), { oyuncu: 0, ham: 0, yasElenen: 0, kalan: 0, asama1: 0, asama2: 0 });
  G2.push('## Sorgu planı (ÇALIŞTIRILMAZ)', '', `Her eleman TEK somut \`players?id=<oyuncu>&season=<yıl>\` isteğidir. Kariyer öncesi eleme: sezonun 1 Temmuz'unda ${KARIYER_YAS} yaşından küçük olduğu sezon planlanmaz (\`KARIYER_YAS = ${KARIYER_YAS}\`). Kademe: oyuncunun EN YENİ eksik sezonu aşama 1, daha eski sezonlar aşama 2 (aşama 1 sonucuna bağlı üst sınır).`, '',
    '| Grup | Oyuncu | Ham (oyuncu×sezon) | 17 yaş altı elenen | Kalan | Aşama 1 | Aşama 2 (üst sınır) |', '|---|---|---|---|---|---|---|');
  for (const g of Object.keys(GRUP_DOSYALARI)) { const b = sorguBilanco.get(g); if (b) G2.push(`| ${g} | ${sayi(b.oyuncu)} | ${sayi(b.ham)} | ${sayi(b.yasElenen)} | ${sayi(b.kalan)} | ${sayi(b.asama1)} | ${sayi(b.asama2)} |`); }
  G2.push(`| **Toplam** | ${sayi(bTop.oyuncu)} | ${sayi(bTop.ham)} | ${sayi(bTop.yasElenen)} | ${sayi(bTop.kalan)} | ${sayi(bTop.asama1)} | ${sayi(bTop.asama2)} |`, '', `Benzersiz istek (aynı \`uçnokta + id + sezon\`; gruplar birbirinden ayrık oyunculardır): ${sayi(benzersizKalib)}. Sorgular \`sorgular[]\` içinde tek tek yer alır; toplam maliyeti \`maliyet/plan.md\` gösterir.`, '');
  if (!ham) G2.push('> Ham veri taranamadı (ham/players yok): "diskte olmayan sezon" yalnız reyting dosyasındaki sezonlara göre tahmin edildi.', '');
  dosyalar.push({ ad: 'kalibrasyon/gruplar-ozet.md', icerik: `${G2.join('\n')}\n`, adIcerir: false });

  // --- mukerrer-ozet.md ---
  const M = ['# Mükerrer satır ve şüpheli kopya denetimi (V82A tanı; AD İÇERMEZ)', ''];
  M.push('## Kullanıcının sayılarının kaynağı', '',
    `- "mükerrer ${sayi(KULLANICI_SAYILARI.mukerrerSatir)} satır" = cli.mjs:226 \`t.denetim.tekrarKaydi\` = cikti.mjs:714 \`ozetle().denetim.tekrarKaydi\` = reyting-sonuc.json (başlangıç kipi) satırlarında \`denetim.tekrar\` dizilerinin uzunlukları toplamı. Bu veride: **${sayi(tekrar.length)}**.`,
    `- "şüpheli kopya ${sayi(KULLANICI_SAYILARI.supheliKopya)}" = cli.mjs:226 \`t.denetim.supheliKayit\` = cikti.mjs:715 \`denetim.supheli\` dizilerinin uzunlukları toplamı (her ATILAN satır bir kayıt). Bu veride: **${sayi(supheli.length)}**.`,
    '- İkisi de yalnız EŞLEŞMİŞ oyuncuların (reyting-sonuc.json) kayıtlarını sayar; rapor/mukerrer-denetim.json ise TÜM API oyuncularını kapsar (aşağıda ayrı).', '');
  M.push('## Tür tür döküm (eşleşmiş oyuncular, başlangıç kipi)', '', '| Tür | Sayaç | Adet | Dakika | Oyuncu |', '|---|---|---|---|---|');
  for (const r of turSatirlari.slice(1)) M.push(`| ${r[0]} | ${r[1]} | ${sayi(r[2])} | ${r[3] === '' ? '—' : sayi(r[3])} | ${r[4] === '' ? '—' : sayi(r[4])} |`);
  M.push('', `Dakika etkisi: ham dakika toplamı ${sayi(oyuncular.reduce((a, o) => a + (o.t.kr?.onceDk ?? 0), 0))} → düzeltilmiş ${sayi(oyuncular.reduce((a, o) => a + (o.t.kr?.sonraDk ?? 0), 0))}. Tekrar dakikası ${sayi(tdn('tekrarDk'))}, şüpheli kopya ${sayi(tdn('supheliDk'))}, özdeş-yarışma kopyası ${sayi(tdn('mukerrerDk'))}, hazırlık ${sayi(hazirlikDk)}, milli ${sayi(disiDk)}; bir sezonda 5.400 dakikayı aşan oyuncu: ${sayi(tdn('dakikaSupheli'))}.`, '');
  M.push('Not: her tekrar kaydının dakikası iki kopyanın KÜÇÜK olanıdır (hesaptan düşülen pay); kopya sayılmadığı için dakika çift sayılmaz.', '');
  M.push(`- Şüpheli kopya kararları: ${dagilim(sNeden)}.`, `- Özdeş vektör (farklı sezon/yarışma) sebepleri: ${dagilim(mSebep)}.`, `- Belirsiz özdeş vektör türü: ${dagilim(mbTur)}.`, '');
  if (hamTurTum) M.push('## rapor/mukerrer-denetim.json (tüm API oyuncuları; eşleşmemişler dahil)', '', `Şüpheli grup ${sayi(hamTurTum.grup)} (${sayi(hamTurTum.oyuncu)} oyuncu); türler: ${dagilim(new Map(Object.entries(hamTurTum.turSayilari ?? {})))}; kanıtla seçilen ${sayi(hamTurTum.secildi)}, belirsiz ${sayi(hamTurTum.belirsiz)}; sayılmayan dakika ${sayi(hamTurTum.atilanDakika)}, belirsiz gruplarda tek sayılan ${sayi(hamTurTum.belirsizDakika)}.`, '');
  else M.push('> rapor/mukerrer-denetim.json yok: tüm-oyuncu kıyası yapılamadı.', '');
  M.push('## Dosyalar', '', '- supheli-kopya.csv: şüpheli kopyanın her kaydı (oyuncu, API oyuncu id, sezon, lig id, takım id\'leri, dakika/maç/reyting, seçilen takım, kanıt kodu). Ham JSON kopyalanmadı.', '- mukerrer-tur.csv: tür × adet × dakika.', '');
  const mukSorgu = sorgular.filter((q) => q.kategori.startsWith('mukerrer-'));
  const mkK = mukSorgu.filter((q) => q.ucNokta === 'transfers').length;
  const mkS = mukSorgu.filter((q) => q.ucNokta === 'players').length;
  M.push('## Gereken ek sorgular (ÇALIŞTIRILMAZ; her eleman tek somut istek)', '',
    `- \`transfers?player=<id>\` (kulüp belirsiz): ${sayi(mkK)} istek (belirsiz grubu olan ${sayi(mukSorguBilanco.kulupOyuncu)} oyuncu; transfer geçmişi zaten diskte olan ${sayi(mukSorguBilanco.kulupYapilmis)}).`,
    `- \`players?id=<id>&season=<yıl>\` (sezon belirsiz): ${sayi(mkS)} istek (aday oyuncu-sezon çifti ${sayi(mukSorguBilanco.sezonAday)}; id sorgusu diskte görülen ${sayi(mukSorguBilanco.sezonYapilmis)} çıkarıldı).`,
    '- Kariyer öncesi/aşama elemesi bu sorgulara uygulanmaz (sezonlar zaten diskte veri olan sezonlardır): hepsi aşama 1.', '');
  dosyalar.push({ ad: 'kalibrasyon/mukerrer-ozet.md', icerik: `${M.join('\n')}\n`, adIcerir: false });

  Object.assign(ozet, {
    motorKabulBaslangic: motorKabul(KIP_TEMMUZ), motorKabulGuncel: motorKabul(KIP_GUNCEL),
    motorIhlalBaslangic: motorUyum[KIP_TEMMUZ]?.ihlaller.length ?? null, motorIhlalGuncel: motorUyum[KIP_GUNCEL]?.ihlaller.length ?? null,
    motorRedOyuncuBaslangic: motorUyum[KIP_TEMMUZ]?.oyuncuSayisi ?? null, motorRedOyuncuGuncel: motorUyum[KIP_GUNCEL]?.oyuncuSayisi ?? null,
    oyundaUygulanacakBaslangic: motorKabul(KIP_TEMMUZ) === 'evet' ? motorTemmuz : motorKabul(KIP_TEMMUZ) === 'hayir' ? 0 : null,
    oyundaUygulanacakGuncel: motorKabul(KIP_GUNCEL) === 'evet' ? motorGuncel : motorKabul(KIP_GUNCEL) === 'hayir' ? 0 : null,
    yuksekDakikaSezon: yuksekAday.length, yuksekDakikaMotorSiniriAsan: yuksekAday.filter((y) => y.motor !== null).length,
    yuksekDakikaSiniflari: Object.fromEntries(yuksekSinif),
    mukerrerEtki: etkiOz === null ? { hesaplanamadi: etkiNeden } : { tabanUyumsuz: etki.tabanUyumsuz, ...Object.fromEntries(Object.entries(etkiOz).map(([k, z]) => [k, { oyuncu: z.oyuncu, caFarkli1: z.caFarkli1, caFarkli2: z.caFarkli2, enBuyukFark: z.enBuyukFark }])) },
    kariyerYasi: KARIYER_YAS,
    kalibrasyonSorgu: { ham: bTop.ham, yasElenen: bTop.yasElenen, kalan: bTop.kalan, asama1: bTop.asama1, asama2: bTop.asama2, benzersiz: benzersizKalib },
    mukerrerSorgu: { transfers: mkK, playersSezon: mkS },
  });
  return { dosyalar, ozet, uyarilar, sorgular };
}
