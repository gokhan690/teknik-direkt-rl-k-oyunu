// V8.2 TANI (isim): oyuncu bazında isim hunisi + eşleşmeyen / inceleme / kısaltmalı oyuncular için ÖNERİ analizi.
// SORGU ATMAZ, DOSYA YAZMAZ (çağıran `dosyalar[]` içeriğini ZIP'e koyar), HİÇBİR KARARI DEĞİŞTİRMEZ: eşleştirme kuralı, güven eşiği (ESIK.kabul) ve isim paketi
// (isimPaketiKur) aynen kalır; burada yalnız ÖLÇÜLÜR ve "öneri" olarak raporlanır. Öneri uygulanmaz; hiçbir eşik gevşetilmez.
//
// Ham API yanıtı hiçbir biçimde kopyalanmaz: ham kayıtlardan yalnız GEREKEN ALANLAR (kimlik, ad alanları, doğum tarihi/yeri, milliyet, takım kimlikleri, sezon) satır olarak çıkarılır.
// Gerçek (API) adlar içerir: oyuncu-huni.csv ve oneri.csv `adIcerir: true`; oneri-ozet.md yalnız sayı içerir.
//
// Öneri sınıfı (kural açık; testler bunu doğrular). Aday = yerel ham oyuncu listesinden, paket oyuncusunun doğum tarihi/yılı, kulüp geçmişi (takım kimlikleri) ve ad benzerliğiyle bulunur:
//   GÜÇLÜ : doğum tarihi TAM uyumlu (gün-ay-yıl) + milliyet çelişmiyor + soyad benzerliği ≥ 0,60 + kulüp geçmişi kanıtı (kulüp örtüşmesi ya da transfer kaydı)
//           + API kimliği başka bir paket oyuncusuna bağlı değil + başka güçlü aday yok.
//   ORTA  : (doğum tarihi TAM + soyad ≥ 0,60 + milliyet çelişmiyor, kulüp kanıtı olmadan) ya da (yalnız doğum YILI uyumlu + milliyet UYUMLU + kulüp kanıtı + soyad ≥ 0,70)
//           ya da güçlü ölçütleri sağlayıp birden çok güçlü aday / bağlı API kimliği nedeniyle indirilmiş aday.
//   ZAYIF : yalnız ad benzerliği (soyad ≥ 0,60) ya da doğum yok / yıl uyumu kulüp kanıtsız; doğum tarihi ÇELİŞEN aday hiç listelenmez.
// "Eşiği düşürmeden kurtarılabilir" = en iyi adayı GÜÇLÜ olan oyuncu (mevcut kural neden reddettiyse de; kural değişmez, yalnız kullanıcı onayıyla uygulanabilir).

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { Depo } from './depo.mjs';
import { ESIK, adSkoru, dogumTamDenetle, esle, eslemeHazirla, ilkAdUyumu, oyuncuSkoru } from './eslestir.mjs';
import { isimHuniKodu } from './isim-huni.mjs';
import { adSoyad, isimPaketiKur, kulupAnahtari, oyuncuAnahtari, tamAd } from './isim-paketi.mjs';
import { KumeBirikim } from './kimlik-kume.mjs';
import { adTemizle, csvYaz } from './metin.mjs';
import { benzerlik, jsonOku, normalize, veriKlasoru, yerelKlasoru, yol } from './ortak.mjs';
import { kodOf } from './ulkeler.mjs';

/** Öneri sınıfı kuralları (CSV/özet metninde de yazılır). */
export const SINIF_KURALI = {
  guclu: 'doğum tarihi TAM + milliyet çelişmiyor + soyad ≥ 0,60 + kulüp/transfer kanıtı + API kimliği başka paket oyuncusuna bağlı değil + başka güçlü aday yok',
  orta: 'doğum tarihi TAM + soyad ≥ 0,60 (kulüp kanıtsız) ya da doğum YILI + milliyet uyumlu + kulüp kanıtı + soyad ≥ 0,70 ya da güçlü ölçütte ama belirsiz (çoklu güçlü aday / bağlı kimlik)',
  zayif: 'yalnız ad benzerliği (soyad ≥ 0,60) ya da doğum bilgisi yok / kanıtsız yıl uyumu',
};
const SINIF_SIRA = { guclu: 3, orta: 2, zayif: 1 };
const SOYAD_ESIK = ESIK.adSoyad; // 0,60 (mevcut eşleştirmenin soyad ön eşiği; değişmez)
const MIN_SEZON = 2025; // sorgu planında varsayılan sezon (kayıtta sezon yoksa)

// ---------- ham kayıtlardan ALAN çıkarma ----------

export function* hamKayitlar(depo, endpoint) {
  const d = dirname(depo.hamYolu(endpoint, { x: 1 }));
  if (!existsSync(d)) return;
  for (const f of readdirSync(d).filter((x) => x.endsWith('.json')).sort()) {
    try { yield JSON.parse(readFileSync(yol(d, f), 'utf8')); } catch { /* bozuk ham dosya atlanır */ }
  }
}

const temiz = (v) => { const t = adTemizle(v); return t === null ? (typeof v === 'string' ? v.trim() : '') : t; };
const BAS = /^\p{L}\.?$/u;
const jet = (m) => String(m ?? '').split(' ').filter(Boolean);
const kisaltmaIcerir = (m) => jet(m).some((t) => BAS.test(t));
const CIZGI = { Goalkeeper: 'G', Defender: 'D', Midfielder: 'M', Attacker: 'F', Forward: 'F' };

function sirali(t) { return [...t].sort().join(''); }
/** İki sıralı harf dizgisinin çoklu küme örtüşmesi (düzenleme benzerliği için GÜVENLİ üst sınır: benzerlik ≤ örtüşme / uzun). */
function ortusme(a, b) {
  let i = 0; let j = 0; let n = 0;
  while (i < a.length && j < b.length) { if (a[i] === b[j]) { n++; i++; j++; } else if (a[i] < b[j]) i++; else j++; }
  return n;
}

/** Ham yerel kayıtlardan kompakt API oyuncu dizini (YALNIZ alanlar). */
function apiIndeksiKur(depo) {
  const oy = new Map();
  const ek = (id) => {
    let o = oy.get(id);
    if (!o) { o = { id, varyant: [], birthDate: null, birthPlace: '', birthCountry: '', uyruk: '', takimlar: new Set(), takimSezon: new Set(), transferTakim: new Set(), guncel: null, yaklasikYil: null, line: null, numara: null, idSorgusu: false, sezonlar: new Set() }; oy.set(id, o); }
    return o;
  };
  const varyant = (o, name, first, last, kaynak) => {
    const v = { name: temiz(name), first: temiz(first), last: temiz(last), kaynak };
    if (v.name === '' && v.first === '' && v.last === '') return;
    const k = `${v.name}|${v.first}|${v.last}`;
    if (o.varyant.some((x) => `${x.name}|${x.first}|${x.last}` === k)) return;
    if (o.varyant.length < 8) o.varyant.push(v);
  };
  const sayim = { players: 0, squads: 0, transfers: 0, injuries: 0 };
  const kumeBirikim = new KumeBirikim();
  for (const kay of hamKayitlar(depo, 'players')) {
    const idSorgu = kay.istek?.params?.id !== undefined;
    const sezonP = Number(kay.istek?.params?.season);
    for (const x of kay.response ?? []) {
      const pl = x?.player;
      if (!pl?.id) continue;
      sayim.players++;
      kumeBirikim.ekle(x, sezonP);
      const o = ek(pl.id);
      if (idSorgu) o.idSorgusu = true;
      varyant(o, pl.name, pl.firstname, pl.lastname, 'players');
      if (pl.birth?.date) o.birthDate = String(pl.birth.date).slice(0, 10);
      if (pl.birth?.place) o.birthPlace = temiz(pl.birth.place);
      if (pl.birth?.country) o.birthCountry = temiz(pl.birth.country);
      if (pl.nationality) o.uyruk = temiz(pl.nationality);
      for (const s of x.statistics ?? []) {
        const t = s.team?.id;
        const sz = Number(s.league?.season ?? sezonP);
        if (t) { o.takimlar.add(t); if (Number.isFinite(sz)) o.takimSezon.add(`${t}|${sz}`); }
        if (Number.isFinite(sz)) o.sezonlar.add(sz);
        o.line = CIZGI[s.games?.position] ?? o.line;
        if (typeof s.games?.number === 'number' && o.numara === null) o.numara = s.games.number;
      }
    }
  }
  const kadrolar = [...hamKayitlar(depo, 'players/squads')].sort((a, b) => String(a.alindi ?? '').localeCompare(String(b.alindi ?? '')));
  for (const kay of kadrolar) {
    const yil = Number(String(kay.alindi ?? '').slice(0, 4));
    for (const e of kay.response ?? []) {
      for (const p of e.players ?? []) {
        if (!p?.id) continue;
        sayim.squads++;
        const o = ek(p.id);
        varyant(o, p.name, '', '', 'squads');
        o.line = CIZGI[p.position] ?? o.line;
        if (typeof p.age === 'number' && Number.isFinite(yil) && o.yaklasikYil === null) o.yaklasikYil = yil - p.age;
        if (typeof p.number === 'number') o.numara = p.number;
        if (e.team?.id) { o.takimlar.add(e.team.id); o.guncel = e.team.id; }
      }
    }
  }
  for (const kay of hamKayitlar(depo, 'transfers')) {
    for (const x of kay.response ?? []) {
      const pl = x?.player;
      if (!pl?.id) continue;
      sayim.transfers++;
      const o = ek(pl.id);
      varyant(o, pl.name, '', '', 'transfers');
      for (const t of x.transfers ?? []) {
        if (t?.teams?.in?.id) o.transferTakim.add(t.teams.in.id);
        if (t?.teams?.out?.id) o.transferTakim.add(t.teams.out.id);
      }
    }
  }
  // Sakatlık kayıtları da (yerel) bir ad kaynağıdır: profili zaten bilinen kimliğe ad varyantı ekler (yeni kimlik oluşturmaz).
  for (const kay of hamKayitlar(depo, 'injuries')) {
    for (const x of kay.response ?? []) {
      const o = x?.player?.id ? oy.get(x.player.id) : null;
      if (!o) continue;
      sayim.injuries++;
      varyant(o, x.player.name, '', '', 'injuries');
    }
  }
  // Bloklama dizinleri.
  const tarihe = new Map();
  const yila = new Map();
  const takimOy = new Map();
  const ekle = (m, k, v) => { let l = m.get(k); if (!l) { l = []; m.set(k, l); } l.push(v); };
  for (const o of oy.values()) {
    if (o.birthDate) ekle(tarihe, o.birthDate, o.id);
    const y = o.birthDate ? Number(o.birthDate.slice(0, 4)) : o.yaklasikYil;
    if (Number.isFinite(y) && y !== null) ekle(yila, y, o.id);
    for (const t of o.takimlar) ekle(takimOy, t, o.id);
    // ad ön süzgeci için sıralı harf dizgileri (yalnız indeks; çıktıya girmez)
    const belirtec = new Set();
    for (const v of o.varyant) {
      const L = jet(normalize(v.last)).filter((t) => t.length > 1);
      const N = jet(normalize(v.name)).filter((t) => t.length > 1);
      for (const t of [...L, ...N]) belirtec.add(t);
      if (L.length > 1) belirtec.add(L.join(''));
      if (N.length > 1) belirtec.add(N.slice(1).join(''));
    }
    o.jet = [...belirtec].map((t) => ({ s: sirali(t), n: t.length }));
  }
  return { oy, tarihe, yila, takimOy, sayim, kume: kumeBirikim.kur() };
}

// ---------- değerlendirme yardımcıları ----------

/** Paket oyuncusu için ad ön süzgeci (benzerlik ≥ 0,60 olabilecek çift kaçırılmaz; güvenli üst sınır). */
function adOnSuzgec(gJet, a) {
  for (const t of a.jet) for (const g of gJet) {
    const m = Math.max(t.n, g.n);
    if (m === 0) continue;
    if (Math.min(t.n, g.n) / m < SOYAD_ESIK) continue;
    if (ortusme(t.s, g.s) / m >= SOYAD_ESIK) return true;
  }
  return false;
}

function gGorunumu(g) {
  const L = jet(normalize(g.last)).filter((t) => t.length > 1);
  const s = new Set(L);
  if (L.length > 1) s.add(L.join(''));
  return [...s].map((t) => ({ s: sirali(t), n: t.length }));
}

/** Adayın en iyi ad varyantıyla görünümü (eslestir.mjs `oyuncuSkoru` biçimi). */
function adayGorunumu(g, o) {
  let en = null;
  const ortak = { id: o.id, birthDate: o.birthDate, birthYearApprox: o.birthDate ? null : o.yaklasikYil, uyrukKod: o.uyruk ? kodOf(o.uyruk) : null, line: o.line, numara: o.numara };
  const adaylar = o.varyant.length > 0 ? o.varyant : [{ name: '', first: '', last: '', kaynak: '' }];
  // Alanlar parçalıysa (players: ad alanları; squads/transfers: yalnız name) birleşik görünüm de denenir.
  const ilkDolu = (k, ok) => o.varyant.find((v) => v[k] !== '' && (!ok || !kisaltmaIcerir(v[k])))?.[k] ?? o.varyant.find((v) => v[k] !== '')?.[k] ?? '';
  const birlesik = { name: ilkDolu('name', true), first: ilkDolu('first', true), last: ilkDolu('last', true), kaynak: 'birlesik' };
  for (const v of [...adaylar, birlesik]) {
    const a = { ...ortak, name: v.name, first: v.first || null, last: v.last || null };
    const sk = adSkoru(g, a);
    if (en === null || sk.skor > en.sk.skor) en = { a, sk, v };
  }
  return en;
}

function dogumKaniti(g, o) {
  if (!g.born) return 'yok';
  const y = o.birthDate ? Number(o.birthDate.slice(0, 4)) : o.yaklasikYil;
  if (o.birthDate) {
    if (y !== g.born) return 'celiski';
    if (g.bd) return o.birthDate.slice(5) === g.bd ? 'tam' : 'celiski';
    return 'yil';
  }
  if (y === null || y === undefined) return 'yok';
  return Math.abs(y - g.born) <= 1 ? 'yaklasik-yil' : 'celiski';
}

function milliyetKaniti(g, o) {
  if (!g.nat || !o.uyruk) return 'yok';
  const k = kodOf(o.uyruk);
  if (!k) return 'yok';
  return k === g.nat ? 'uyumlu' : 'farkli';
}

function sinifla(k) {
  const adOk = k.soyad >= SOYAD_ESIK;
  const kariyer = k.kulupOrtusme > 0 || k.transfer;
  if (k.dogum === 'celiski') return null;
  if (k.dogum === 'tam' && adOk && k.milliyet !== 'farkli' && kariyer && !k.baskaOyuncuda) return 'guclu';
  if (k.dogum === 'tam' && adOk && k.milliyet !== 'farkli') return 'orta';
  if ((k.dogum === 'yil' || k.dogum === 'yaklasik-yil') && k.milliyet === 'uyumlu' && kariyer && k.soyad >= 0.7) return 'orta';
  if (adOk || (k.dogum === 'tam' && k.adToplam >= 0.45)) return 'zayif';
  return null;
}

const kanitPuani = (k) => (k.dogum === 'tam' ? 3 : k.dogum === 'yil' || k.dogum === 'yaklasik-yil' ? 1 : 0) + (k.milliyet === 'uyumlu' ? 1 : 0) + Math.min(2, k.kulupOrtusme) + (k.transfer ? 1 : 0) + k.adToplam;

function sezonSec(o) {
  return o && o.sezonlar.size > 0 ? Math.max(...o.sezonlar) : MIN_SEZON;
}

// ---------- ana işlev ----------

/**
 * @param isimPaketi  isteğe bağlı: hazır `isimPaketiKur()` sonucu (toplayıcı iki tanı modülü için tek hesap paylaşır).
 * @returns { dosyalar, ozet, uyarilar, sorgular } (tani sözleşmesi)
 */
export function taniIsim({ env = process.env, klasor = veriKlasoru(env), yerel = yerelKlasoru(env), isimPaketi = null } = {}) {
  const uyarilar = [];
  const sorgular = [];
  const dosyalar = [];
  const envK = { ...env, API_FOOTBALL_DIR: klasor, API_FOOTBALL_YEREL: yerel };
  const dok = jsonOku(yol(klasor, 'oyun-paketi.json'), null);
  if (!dok || !Array.isArray(dok.nations)) {
    return { dosyalar, ozet: { oyuncu: 0 }, uyarilar: ['eksik girdi: oyun-paketi.json (isim tanısı üretilemedi)'], sorgular };
  }
  const esleme = jsonOku(yol(klasor, 'esleme.json'), null);
  if (!esleme) uyarilar.push('eksik girdi: esleme.json (eşleşme durumu bilinmiyor; bütün oyuncular "esleme-yok" sayıldı)');
  const tablo = jsonOku(yol(klasor, 'kimlik-tablosu.json'), null);
  if (!tablo) uyarilar.push('eksik girdi: kimlik-tablosu.json (kulüp geçmişi kanıtı hesaplanamadı)');
  let kur = isimPaketi;
  if (!kur) {
    try { kur = isimPaketiKur({ env: envK }); } catch (e) { uyarilar.push(`isim paketi hesaplanamadı (${String(e?.message ?? e).slice(0, 120)}); isim kararları boş`); }
  }
  const depo = new Depo(klasor);
  const idx = apiIndeksiKur(depo);
  if (idx.sayim.players === 0) uyarilar.push('eksik girdi: ham players kaydı yok (API ad/doğum alanları boş)');

  // --- paket oyuncuları ---
  const oyuncular = [];
  const kulupKayit = new Map(); // tablo anahtarı → kayıt
  for (const [a, k] of Object.entries(tablo?.kulupler ?? {})) kulupKayit.set(a, k);
  const adIleKayit = new Map(); // `${ulkeKodu}|${paketKulup}` → kayıt
  for (const k of kulupKayit.values()) adIleKayit.set(`${k.ulkeKodu}|${k.paketKulup}`, k);
  const kulupCoz = (s) => {
    if (typeof s !== 'string') return null;
    return kulupKayit.get(s) ?? adIleKayit.get(s) ?? [...kulupKayit.values()].find((k) => s.endsWith(`|${k.paketKulup}`)) ?? null;
  };
  for (const n of dok.nations) {
    for (const l of n.leagues ?? []) {
      for (const c of l.clubs ?? []) {
        const tabloAnahtari = String(c.key ?? `${n.code}|${l.tier}|${c.name}`);
        for (const g of c.players ?? []) oyuncular.push({ g, n, l, c, tabloAnahtari, ka: kulupAnahtari(n.code, c.name) });
      }
    }
  }
  const eslemeMap = new Map(); // oyunKimlik → { satir, tur }
  const apiBagli = new Map(); // apiId → oyunKimlik
  for (const o of esleme?.oyuncular ?? []) { eslemeMap.set(String(o.oyunKimlik), { tur: 'eslesti', o }); apiBagli.set(o.apiId, String(o.oyunKimlik)); for (const ek of o.ekKimlikler ?? []) apiBagli.set(ek, String(o.oyunKimlik)); }
  for (const o of esleme?.inceleme ?? []) if (!eslemeMap.has(String(o.oyunKimlik))) eslemeMap.set(String(o.oyunKimlik), { tur: 'inceleme', o });
  for (const o of esleme?.eslesmeyenOyun ?? []) if (!eslemeMap.has(String(o.oyunKimlik))) eslemeMap.set(String(o.oyunKimlik), { tur: 'eslesmedi', o });
  const isimSatir = new Map();
  for (const s of kur?.satirlar ?? []) if (s.tur === 'oyuncu') isimSatir.set(`${s.oyunKimlik}|${s.apiId}`, s);
  const kulupTakimi = new Map(); // oyun kulübü (tablo anahtarı) → doğrulanmış API takım kimliği
  for (const [a, k] of kulupKayit) if (k.durum === 'dogrulandi' && Number.isInteger(k.apiTakimId)) kulupTakimi.set(a, k.apiTakimId);
  const eslemeKulupTakim = new Map();
  for (const k of esleme?.kulupler ?? []) if (k.oyunKulupKey && k.apiTakimId) eslemeKulupTakim.set(String(k.oyunKulupKey), k.apiTakimId);

  const hHucre = [];
  const oneriSatir = [];
  const say = { durum: {}, neden: {}, kategori: {}, sinif: {}, kurtarilabilir: 0, kisaltmaCozum: {}, adaySiz: 0 };
  const art = (m, k) => { m[k] = (m[k] ?? 0) + 1; };
  const paketOy = new Map(oyuncular.map((o) => [String(o.g.key), o]));
  const gorulenSorgu = new Set();
  // Sorgu sözleşmesi (V8.2 aşama 2): her eleman TEK somut istek; `parametre` NESNE; `adet` 1; aşama 1; fayda { tur, hedef } (ad yok, özet anahtarı).
  const sorguEkle = (kategori, neden, uc, parametre, kapsam, fayda) => {
    const an = `${uc}?${Object.keys(parametre).sort().map((k2) => `${k2}=${parametre[k2]}`).join('&')}`;
    if (gorulenSorgu.has(an)) return;
    gorulenSorgu.add(an);
    sorgular.push({ kategori, neden, ucNokta: uc, parametre, adet: 1, kapsam, asama: 1, fayda });
  };
  const cakismaSatir = [['oyun_kimligi', 'kurgusal_ad', 'kulup_ozeti', 'kategori', 'api_oyuncu_id', 'api_name', 'api_firstname', 'api_lastname', 'api_dogum_tarihi', 'paket_dogum_tarihi', 'yeni_aday_sinifi', 'yeni_dogum_kaniti', 'yeni_soyad_benzerligi', 'yeni_ilk_ad_uyumu', 'yeni_milliyet_kaniti', 'yeni_aday_sirasi', 'mevcut_bagli_oyun_kimligi', 'mevcut_kurgusal_ad', 'mevcut_kulup_ozeti', 'mevcut_dogum_kaniti', 'mevcut_guven', 'mevcut_ad_skoru', 'sinif', 'aciklama']];
  const cakismaSay = { sinif: {}, aday1Sinif: {}, toplam: 0, aday1Toplam: 0 };
  const kisaltmaKaynakSay = {};
  const ISIM_BASLIK = ['oyun_kimligi', 'oyuncu_ozeti', 'kurgusal_ad', 'kulup_dokum_anahtari', 'kulup_ozeti', 'dogum_yili', 'dogum_tarihi', 'milliyet', 'esleme_durumu', 'esleme_neden', 'api_oyuncu_id', 'esleme_guveni', 'esleme_gerekce', 'isim_karari', 'isim_neden', 'api_name', 'api_firstname', 'api_lastname', 'api_dogum_tarihi', 'api_dogum_yeri', 'api_milliyet', 'gosterim_adi', 'tam_resmi_ad'];
  hHucre.push(ISIM_BASLIK);
  const ONERI_BASLIK = ['oyun_kimligi', 'oyuncu_ozeti', 'kurgusal_ad', 'kulup_dokum_anahtari', 'kategori', 'mevcut_neden', 'mevcut_kural_reddi', 'aday_sayisi', 'oneri_sinifi', 'kisaltma_cozumu', 'kisaltma_cozum_ad', 'kisaltma_cozum_kaynagi'];
  for (let i = 1; i <= 3; i++) for (const a of ['api_id', 'api_name', 'api_firstname', 'api_lastname', 'dogum_tarihi', 'dogum_kaniti', 'milliyet', 'milliyet_kaniti', 'soyad_benzerligi', 'ad_benzerligi', 'ad_toplam', 'kulup_ortusme', 'transfer_kaniti', 'mevcut_skor', 'sinif', 'not']) ONERI_BASLIK.push(`aday${i}_${a}`);
  ONERI_BASLIK.push('dogum_tam_karari');
  // "dogum-tam" kararı için eşleştirme girdileri (api: kimlik kümeleri dahil); hazırlanamazsa karar 'uygulanmaz:esleme-girdisi-yok' olur.
  let dtHazir;
  try { dtHazir = eslemeHazirla({ env: envK }); } catch { dtHazir = null; }
  const dtHavuz = new Map();
  for (const a of dtHazir?.api?.oyuncular ?? []) if (a.birthDate) { if (!dtHavuz.has(a.birthDate)) dtHavuz.set(a.birthDate, []); dtHavuz.get(a.birthDate).push(a); }
  const dtBagli = new Set(apiBagli.keys());
  const dtKayit = [];
  oneriSatir.push(ONERI_BASLIK);

  for (const { g, tabloAnahtari, ka } of oyuncular) {
    const key = String(g.key);
    const e = eslemeMap.get(key) ?? null;
    const apiId = e?.tur === 'eslesti' ? e.o.apiId : (e?.tur === 'inceleme' ? (e.o.adaylar?.[0]?.apiId ?? '') : '');
    const dogumT = g.born ? (g.bd ? `${g.born}-${g.bd}` : '') : '';
    const esDurum = e ? e.tur : 'esleme-yok';
    const esNeden = e?.tur === 'eslesti' ? '' : (e?.o?.neden ?? '');
    let isimKarar;
    let isimNeden = '';
    let gosterim = '';
    let tam = '';
    if (e?.tur === 'eslesti') {
      const s = isimSatir.get(`${key}|${e.o.apiId}`) ?? null;
      if (!s) { isimKarar = 'diger'; isimNeden = kur ? 'isim-satiri-yok' : 'isim-paketi-hesaplanamadi'; }
      else if (s.durum === 'yazildi') { isimKarar = 'yazildi'; gosterim = s.ad; tam = kur?.paket?.oyuncular?.[oyuncuAnahtari(key)]?.tam ?? ''; if (!gosterim && kur?.paket?.oyuncular?.[oyuncuAnahtari(key)]) gosterim = tamAd(kur.paket.oyuncular[oyuncuAnahtari(key)]); }
      else { isimNeden = isimHuniKodu(s); isimKarar = s.neden === 'kisaltmali' ? 'kisaltmali' : 'diger'; }
    } else if (e?.tur === 'inceleme') { isimKarar = 'inceleme'; isimNeden = esNeden; }
    else if (e?.tur === 'eslesmedi') { isimKarar = 'eslesmedi'; isimNeden = esNeden; }
    else { isimKarar = 'diger'; isimNeden = 'esleme-kaydi-yok'; }
    art(say.durum, isimKarar);
    if (isimNeden) art(say.neden, `${isimKarar}:${isimNeden}`);

    const api = apiId !== '' ? idx.oy.get(apiId) : null;
    const apiGor = api ? adayGorunumu(g, api) : null;
    const v = apiGor?.v ?? api?.varyant?.[0] ?? null;
    const guven = e?.tur === 'eslesti' ? e.o.guven : (e?.tur === 'inceleme' ? (e.o.adaylar?.[0]?.skor ?? '') : '');
    const gerekce = e?.tur === 'eslesti' ? Object.entries(e.o.gerekce ?? {}).filter(([, x]) => x !== null && x !== undefined).map(([k2, x]) => `${k2}=${typeof x === 'number' ? Number(x.toFixed(3)) : x}`).join(';') : '';
    hHucre.push([key, oyuncuAnahtari(key), `${g.first} ${g.last}`, tabloAnahtari, ka, g.born ?? '', dogumT, g.nat ?? '', esDurum, esNeden, apiId, guven, gerekce, isimKarar, isimNeden,
      v?.name ?? '', v?.first ?? '', v?.last ?? '', api?.birthDate ?? '', [api?.birthPlace, api?.birthCountry].filter(Boolean).join(', '), api?.uyruk ?? '', gosterim, tam]);

    // --- öneri analizi (eşleşmedi / inceleme / kısaltmalı) ---
    if (!['eslesmedi', 'inceleme', 'kisaltmali'].includes(isimKarar)) continue;
    const kategori = isimKarar;
    say.kategori[kategori] = (say.kategori[kategori] ?? 0) + 1;
    // kulüp geçmişi (paket dökümünden): bulunduğu kulüp + başlangıç durumundaki kulüp + kiralık sahibi → doğrulanmış API takım kimlikleri
    const kulupAnahtarlari = [tabloAnahtari];
    if (typeof g.baslangic?.kulup === 'string') kulupAnahtarlari.push(g.baslangic.kulup);
    if (typeof g.baslangic?.kiralik?.sahip === 'string') kulupAnahtarlari.push(g.baslangic.kiralik.sahip);
    const takimKume = new Set();
    for (const ak of kulupAnahtarlari) {
      const k = kulupCoz(ak);
      if (k && k.durum === 'dogrulandi' && Number.isInteger(k.apiTakimId)) takimKume.add(k.apiTakimId);
      const direkt = eslemeKulupTakim.get(ak);
      if (direkt) takimKume.add(direkt);
    }
    const kendiTakim = kulupTakimi.get(tabloAnahtari) ?? eslemeKulupTakim.get(tabloAnahtari) ?? null;
    // aday havuzu
    const havuz = new Set();
    if (kategori === 'kisaltmali') {
      if (api) havuz.add(api.id);
    } else {
      const gJet = gGorunumu(g);
      if (g.born && g.bd) for (const id of idx.tarihe.get(`${g.born}-${g.bd}`) ?? []) havuz.add(id);
      for (const t of takimKume) for (const id of idx.takimOy.get(t) ?? []) havuz.add(id);
      if (g.born) for (const yil of [g.born]) for (const id of idx.yila.get(yil) ?? []) { const o = idx.oy.get(id); if (o && adOnSuzgec(gJet, o)) havuz.add(id); }
    }
    const degerler = [];
    for (const id of havuz) {
      const o = idx.oy.get(id);
      if (!o) continue;
      const gr = adayGorunumu(g, o);
      const dogum = dogumKaniti(g, o);
      if (dogum === 'celiski' && kategori !== 'kisaltmali') continue;
      const os = oyuncuSkoru(g, gr.a);
      const k = {
        o, gr, dogum, milliyet: milliyetKaniti(g, o), soyad: gr.sk.soyad, adSk: gr.sk.ad, adToplam: gr.sk.skor,
        kulupOrtusme: [...takimKume].filter((t) => o.takimlar.has(t)).length, transfer: [...takimKume].some((t) => o.transferTakim.has(t)),
        baskaOyuncuda: apiBagli.has(o.id) && apiBagli.get(o.id) !== key, mevcutSkor: os.skor,
      };
      k.sinif = sinifla(k);
      if (k.sinif === null && kategori !== 'kisaltmali') continue;
      if (k.sinif === null) k.sinif = 'zayif';
      degerler.push(k);
    }
    degerler.sort((x, y) => SINIF_SIRA[y.sinif] - SINIF_SIRA[x.sinif] || kanitPuani(y) - kanitPuani(x) || x.o.id - y.o.id);
    // birden çok güçlü aday: belirsiz → orta
    const gucluler = degerler.filter((k) => k.sinif === 'guclu');
    if (gucluler.length > 1) for (const k of gucluler) { k.sinif = 'orta'; k.not = 'birden-cok-guclu-aday'; }
    degerler.sort((x, y) => SINIF_SIRA[y.sinif] - SINIF_SIRA[x.sinif] || kanitPuani(y) - kanitPuani(x) || x.o.id - y.o.id);
    const ilk3 = degerler.slice(0, 3);
    // "API kimliği başka paket oyuncusunda" denetimi: mevcut bağlı eşleşmenin kanıtı ile yeni adayınki karşılaştırılır (hiçbiri otomatik değiştirilmez).
    if (kategori !== 'kisaltmali') {
      degerler.forEach((k, sira) => {
        if (!k.baskaOyuncuda) return;
        const hKey = apiBagli.get(k.o.id);
        const h = paketOy.get(hKey);
        const he = eslemeMap.get(hKey)?.o;
        const hDogumPuan = he?.gerekce?.dogum;
        const hDogum = hDogumPuan === 1 ? 'tam' : hDogumPuan === 0.9 ? 'yil' : hDogumPuan === 0.85 ? 'yaklasik-yil' : hDogumPuan === 0 ? 'celiski' : 'yok';
        const ayniTarih = Boolean(h && g.born && g.bd && h.g.born === g.born && h.g.bd === g.bd);
        const adBenz = h ? benzerlik(normalize(`${g.first} ${g.last}`), normalize(`${h.g.first} ${h.g.last}`)) : 0;
        const ilkAdOk = ilkAdUyumu(g, k.gr.a);
        const yeniGuclu = k.dogum === 'tam' && k.soyad >= SOYAD_ESIK && k.milliyet !== 'farkli' && ilkAdOk;
        let sinifC; let acik;
        if (ayniTarih && adBenz >= ESIK.kabul) { sinifC = 'paket-kopyasi-olasi'; acik = 'iki paket oyuncusu aynı doğum tarihi + benzer ad: aynı gerçek kişi olabilir (paket tekrarı)'; }
        else if (yeniGuclu && hDogum !== 'tam') { sinifC = 'mevcut-zayif-yeni-guclu'; acik = 'OLASI YANLIŞ MEVCUT EŞLEŞME: bağlı oyuncunun doğum kanıtı tam değil, yeni aday tam doğum + soyad + ilk ad uyumlu; otomatik DEĞİŞTİRİLMEZ, kullanıcı incelemesi'; }
        else { sinifC = 'mevcut-guclu'; acik = 'bağlı oyuncunun kanıtı yeni adaydan zayıf değil ya da yeni aday güçlü değil: mevcut eşleşme korunur'; }
        art(cakismaSay.sinif, sinifC);
        cakismaSay.toplam += 1;
        if (sira === 0) { art(cakismaSay.aday1Sinif, sinifC); cakismaSay.aday1Toplam += 1; }
        const vv = k.gr.v;
        cakismaSatir.push([key, `${g.first} ${g.last}`, ka, kategori, k.o.id, vv.name, vv.first, vv.last, k.o.birthDate ?? '', g.born ? (g.bd ? `${g.born}-${g.bd}` : String(g.born)) : '', k.sinif, k.dogum, Number(k.soyad.toFixed(3)), ilkAdOk ? 'evet' : 'hayir', k.milliyet, sira + 1, hKey ?? '', h ? `${h.g.first} ${h.g.last}` : '', h?.ka ?? '', hDogum, he?.guven ?? '', he?.gerekce?.ad !== undefined && he.gerekce.ad !== null ? Number(Number(he.gerekce.ad).toFixed(3)) : '', sinifC, acik]);
      });
    }
    const oneriSinifi = ilk3[0]?.sinif ?? 'aday-yok';
    art(say.sinif, `${kategori}:${oneriSinifi}`);
    if (oneriSinifi === 'guclu' && kategori !== 'kisaltmali') say.kurtarilabilir += 1; // kısaltmalıda kimlik zaten kabul edilmiş; sorun ad (ayrı sayılır)
    if (oneriSinifi === 'aday-yok') say.adaySiz += 1;

    // mevcut kural neden reddetti
    let red;
    if (kategori === 'kisaltmali') {
      const h = api?.varyant ?? [];
      red = `ad-kisaltmali: API name kısaltmalı, ad/soyad alanları ${h.some((x) => x.first !== '' && !kisaltmaIcerir(x.first)) ? 'var ama baş harfli' : 'yok ya da baş harf'}; ad uydurulmaz (kural değişmez)`;
    } else if (kategori === 'inceleme') {
      const a0 = ilk3[0];
      const parca = [`esleme-neden=${esNeden}`];
      if (a0) {
        if (!(a0.mevcutSkor >= ESIK.kabul)) parca.push(`skor ${a0.mevcutSkor.toFixed(2)} < kabul ${ESIK.kabul}`);
        else if (a0.soyad < 0.7) parca.push('soyad < 0,70 ve kesin tarih/forma kanıtı yok');
        if (a0.dogum !== 'tam') parca.push(`doğum kanıtı ${a0.dogum}`);
        if (a0.baskaOyuncuda) parca.push('API kimliği başka oyuncuda');
      }
      red = parca.join('; ');
    } else {
      red = esNeden === 'aday-yok' ? 'aday-yok: kulübün eşleşen takım havuzunda soyad ≥ 0,60 oyuncu yok' : esNeden === 'kulup-eslesmedi' ? 'kulüp eşleşmediği için takım havuzunda aday aranmadı' : esNeden === 'kulup-api-verisi-yok' ? 'ülke/kademede API takım verisi yok' : esNeden === 'api-kimligi-baska-oyuncuda' ? 'aynı API kimliğini daha yüksek skorlu başka oyuncu aldı' : `esleme-neden=${esNeden}`;
    }

    // kısaltma çözümü
    let kc = '';
    let kcAd = '';
    let kcKaynak = '';
    if (kategori === 'kisaltmali' && api) {
      let cozum = null;
      for (const vv of api.varyant) { const r = adSoyad({ first: vv.first, last: vv.last, name: vv.name }); if (!r.neden) { cozum = { r, kaynak: vv.kaynak }; break; } }
      if (!cozum) {
        const dolu = (k2) => api.varyant.find((vv) => vv[k2] !== '' && !kisaltmaIcerir(vv[k2]))?.[k2] ?? '';
        const r = adSoyad({ first: dolu('first'), last: dolu('last'), name: dolu('name') });
        if (!r.neden) cozum = { r, kaynak: 'birlesik' };
      }
      if (cozum) { kc = 'yerelde-var'; kcAd = tamAd(cozum.r); kcKaynak = cozum.kaynak; art(kisaltmaKaynakSay, cozum.kaynak); }
      else if (api.idSorgusu) { kc = 'sorgu-yapildi-cozulmedi'; }
      else {
        kc = 'sorgu-gerekir';
        const s = sezonSec(api);
        if (!depo.hamVar('players', { id: api.id, season: s })) sorguEkle('isim-kisaltma', 'kisaltmali-ad-tam-ad-yerelde-yok', 'players', { id: api.id, season: s }, `oyuncu:${oyuncuAnahtari(key)}`, { tur: 'isim', hedef: oyuncuAnahtari(key) });
        else kc = 'sorgu-yapildi-cozulmedi';
      }
      art(say.kisaltmaCozum, kc);
    }
    // aday doğrulama sorgusu: en iyi aday var, doğum tarihi yerelde yok
    if (kategori !== 'kisaltmali' && ilk3[0] && !ilk3[0].o.birthDate && ilk3[0].sinif !== undefined) {
      const o = ilk3[0].o;
      const s = sezonSec(o);
      if (!o.idSorgusu && !depo.hamVar('players', { id: o.id, season: s })) sorguEkle('isim-aday-dogrulama', 'aday-dogum-tarihi-yerelde-yok', 'players', { id: o.id, season: s }, `oyuncu:${oyuncuAnahtari(key)}`, { tur: 'isim', hedef: oyuncuAnahtari(key) });
    }
    if (kategori === 'eslesmedi' && ['kulup-api-verisi-yok', 'kulup-eslesmedi'].includes(esNeden) && kendiTakim && !depo.hamVar('players/squads', { team: kendiTakim })) {
      sorguEkle('isim-kulup-kadrosu', esNeden, 'players/squads', { team: kendiTakim }, `kulup:${ka}`, { tur: 'kulup', hedef: ka });
    }

    const aHucre = [];
    for (let i = 0; i < 3; i++) {
      const k = ilk3[i];
      if (!k) { aHucre.push(...Array(16).fill('')); continue; }
      const vv = k.gr.v;
      const takimlar = [...takimKume].filter((t) => k.o.takimlar.has(t));
      aHucre.push(k.o.id, vv.name, vv.first, vv.last, k.o.birthDate ?? '', k.dogum, k.o.uyruk, k.milliyet, Number(k.soyad.toFixed(3)), Number(k.adSk.toFixed(3)), Number(k.adToplam.toFixed(3)), takimlar.join('|'), k.transfer ? 'evet' : 'hayir', Number(k.mevcutSkor.toFixed(3)), k.sinif, [k.not, k.baskaOyuncuda ? 'api-kimligi-baska-oyuncuda' : ''].filter(Boolean).join(';'));
    }
    // "dogum-tam" kararı: bu satırın yeni kabul yolunda ne olacağı (yazmaz).
    let dtKarar;
    let dtAday = null;
    if (kategori === 'kisaltmali') dtKarar = 'uygulanmaz:kisaltmali-kimlik-zaten-kabul';
    else if (kategori === 'eslesmedi' && esNeden !== 'aday-yok') dtKarar = `uygulanmaz:${esNeden || 'eslesmedi'}`;
    else if (!dtHazir) dtKarar = 'uygulanmaz:esleme-girdisi-yok';
    else {
      const r = dogumTamDenetle(g, takimKume, dtHavuz, dtBagli, dtHazir.api);
      if (r.kabul) { dtKarar = `kabul-edilir:${r.kabul.gorunum}`; dtAday = r.kabul.a.id; }
      else dtKarar = ['dogum-eksik', 'kulup-kumesi-yok'].includes(r.red) ? `uygulanmaz:${r.red}` : `red:${r.red}`;
    }
    const satirNo = oneriSatir.length;
    oneriSatir.push([key, oyuncuAnahtari(key), `${g.first} ${g.last}`, tabloAnahtari, kategori, esNeden || isimNeden, red, degerler.length, oneriSinifi, kc, kcAd, kcKaynak, ...aHucre, dtKarar]);
    dtKayit.push({ satirNo, aday: dtAday, guclu: oneriSinifi === 'guclu' });
  }
  // Aynı API kimliğini isteyen birden çok paket oyuncusu: geçişteki kural gibi hiçbiri kabul edilmez.
  const dtSay = new Map();
  for (const k of dtKayit) if (k.aday !== null) dtSay.set(k.aday, (dtSay.get(k.aday) ?? 0) + 1);
  const dogumTamGuclu = {};
  for (const k of dtKayit) {
    if (k.aday !== null && dtSay.get(k.aday) > 1) oneriSatir[k.satirNo][oneriSatir[k.satirNo].length - 1] = 'red:ayni-kimligi-isteyen-coklu';
    if (k.guclu) art(dogumTamGuclu, oneriSatir[k.satirNo][oneriSatir[k.satirNo].length - 1]);
  }

  // --- YENİ KURAL ÖNİZLEMESİ (yazmaz): eşleştirme bugünkü ham veriyle yeniden hesaplanır; esleme.json'daki kayıtla karşılaştırılır ---
  const yeni = yeniKuralOnizleme({ envK, dok, esleme, idx, oyuncular, eslemeMap, uyarilar, hazir: dtHazir });
  dosyalar.push({ ad: 'isim/oyuncu-huni.csv', icerik: csvYaz(hHucre), adIcerir: true });
  dosyalar.push({ ad: 'isim/oneri.csv', icerik: csvYaz(oneriSatir), adIcerir: true });
  if (yeni) dosyalar.push({ ad: 'isim/yeni-kabul.csv', icerik: csvYaz(yeni.csv), adIcerir: true });
  dosyalar.push({ ad: 'isim/cakisma-denetim.csv', icerik: csvYaz(cakismaSatir), adIcerir: true });
  const toplam = oyuncular.length;
  const ozet = {
    oyuncu: toplam,
    isimKarari: say.durum,
    isimNedenleri: say.neden,
    oneriKategori: say.kategori,
    oneriSinifi: say.sinif,
    esigiDusurmedenKurtarilabilir: say.kurtarilabilir,
    adaySiz: say.adaySiz,
    kisaltmaCozumu: say.kisaltmaCozum,
    sorguSayisi: sorgular.length,
    apiIndeksOyuncu: idx.oy.size,
    kimlikKumesi: idx.kume.ozet,
    kisaltmaKaynak: kisaltmaKaynakSay,
    cakisma: cakismaSay,
    dogumTamGuclu,
    yeniKural: yeni?.ozet ?? null,
    yerelKaynakSatiri: idx.sayim,
  };
  dosyalar.push({ ad: 'isim/oneri-ozet.md', icerik: ozetMetni(ozet, sorgular), adIcerir: false });
  return { dosyalar, ozet, uyarilar, sorgular };
}

/** Yeni eşleştirme kuralının etkisini YAZMADAN ölçer; hata verirse uyarı üretip null döner. */
function yeniKuralOnizleme({ envK, dok, esleme, idx, oyuncular, eslemeMap, uyarilar, hazir = null }) {
  let h;
  let sonuc;
  try {
    // Ham veri bir kez yüklenir: doğum-tam kararı için hazırlanan girdi yeniden kullanılır (yoksa burada yeniden denenir).
    h = hazir ?? eslemeHazirla({ env: envK });
    sonuc = esle(dok, h.api, h.harita);
  } catch (e) {
    uyarilar.push(`yeni kural önizlemesi hesaplanamadı (${String(e?.message ?? e).slice(0, 120)})`);
    return null;
  }
  const eskiApi = new Map((esleme?.oyuncular ?? []).map((o) => [String(o.oyunKimlik), o.apiId]));
  const paketOy = new Map(oyuncular.map((o) => [String(o.g.key), o]));
  const art = (m, k) => { m[k] = (m[k] ?? 0) + 1; };
  const neden = {};
  const isimTahmin = {};
  const kurtarilan = { eslesmedi: 0, inceleme: 0, 'esleme-yok': 0 };
  const satirlar = [['oyun_kimligi', 'oyuncu_ozeti', 'kurgusal_ad', 'kulup_ozeti', 'paket_dogum_tarihi', 'paket_milliyet', 'api_oyuncu_id', 'api_name', 'api_firstname', 'api_lastname', 'api_dogum_tarihi', 'api_milliyet', 'kulup_kaniti', 'kanit_kodu', 'ek_kimlikler', 'esleme_guveni', 'onceki_durum', 'isim_karari_tahmini', 'kanit_gorunum']];
  let degisen = 0;
  for (const x of sonuc.eslesen) {
    const key = String(x.g.key);
    const eski = eskiApi.get(key);
    if (eski !== undefined) { if (eski !== x.a.id) degisen += 1; continue; }
    const kod = x.kanit === 'dogum-tam' ? 'dogum-tam' : x.kume ? 'kume-belirsizlik-kalkti' : 'eski-kural-guncel-veriyle';
    art(neden, kod);
    const o = idx.oy.get(x.a.id);
    const gr = o ? adayGorunumu(x.g, o) : null;
    let tahmin = 'kisaltmali';
    for (const v of o?.varyant ?? []) { if (!adSoyad({ first: v.first, last: v.last, name: v.name }).neden) { tahmin = 'yazildi'; break; } }
    art(isimTahmin, tahmin);
    const onceki = eslemeMap.get(key)?.tur ?? 'esleme-yok';
    art(kurtarilan, onceki);
    satirlar.push([key, oyuncuAnahtari(key), `${x.g.first} ${x.g.last}`, paketOy.get(key)?.ka ?? '', x.g.born ? (x.g.bd ? `${x.g.born}-${x.g.bd}` : String(x.g.born)) : '', x.g.nat ?? '', x.a.id, gr?.v?.name ?? x.a.name ?? '', gr?.v?.first ?? '', gr?.v?.last ?? '', o?.birthDate ?? '', o?.uyruk ?? '', x.kanit === 'dogum-tam' ? x.kanitKaynak : (x.kume ? 'kume' : 'takim-havuzu'), kod, (x.kume?.uyeler ?? []).filter((i) => i !== x.a.id).join('|'), Number(x.skor.toFixed(3)), onceki, tahmin, x.kanit === 'dogum-tam' ? (x.kanitGorunum ?? '') : '']);
  }
  const huniOnce = {};
  for (const e0 of eslemeMap.values()) art(huniOnce, e0.tur);
  const eklenen = satirlar.length - 1;
  const huniSonra = { ...huniOnce, eslesmedi: (huniOnce.eslesmedi ?? 0) - kurtarilan.eslesmedi, inceleme: (huniOnce.inceleme ?? 0) - kurtarilan.inceleme, eslesti: (huniOnce.eslesti ?? 0) + eklenen };
  return {
    csv: satirlar,
    ozet: { eskiEslesen: eskiApi.size, yeniEslesen: sonuc.eslesen.length, eklenen, neden, degisen, kurtarilan, huniOnce, huniSonra, isimTahmin, kimlikKumesi: h.api.kumeOzet, dogumTamRed: sonuc.dogumTamRed ?? {}, dogumTamGorunum: sonuc.dogumTamGorunum ?? {} },
  };
}

const sat = (m) => Object.entries(m ?? {}).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${k}: ${v}`).join(', ') || 'yok';

function ozetMetni(o, sorgular) {
  const L = ['# İsim tanısı — öneri özeti (UYGULANMAZ; sorgu atılmadı)', ''];
  L.push(`Paket oyuncusu: ${o.oyuncu}. İsim kararı: ${sat(o.isimKarari)}.`, '');
  L.push('## Öneri analizi kategorileri', `- eşleşmedi / inceleme / kısaltmalı: ${sat(o.oneriKategori)}`);
  L.push(`- öneri sınıfı (kategori:sınıf): ${sat(o.oneriSinifi)}`);
  L.push(`- **Eşiği düşürmeden GÜÇLÜ kanıtla kurtarılabilir oyuncu: ${o.esigiDusurmedenKurtarilabilir}** (yalnız eşleşmedi + inceleme; en iyi adayı güçlü; uygulama kullanıcı onayıyla, mevcut eşleştirme kuralı değişmedi)`);
  L.push(`- yerelde hiç aday bulunamayan: ${o.adaySiz}`);
  L.push(`- kısaltmalı için tam ad: ${sat(o.kisaltmaCozumu)}`, '');
  if (o.kimlikKumesi) L.push(`- Aynı futbolcunun birden çok API kimliği (kimlik kümesi): küme ${o.kimlikKumesi.kume}, kümelerdeki kimlik ${o.kimlikKumesi.uyeToplam}, aday doğum+ad grubu ${o.kimlikKumesi.adayGrup}, çakışma nedeniyle birleştirilmeyen grup ${o.kimlikKumesi.cakisanGrup}`);
  if (o.kisaltmaKaynak && Object.keys(o.kisaltmaKaynak).length > 0) L.push(`- kısaltmalı için sorgusuz çözülen tam ad kaynağı: ${sat(o.kisaltmaKaynak)}`);
  if (o.cakisma) L.push('', '## API kimliği başka paket oyuncusuna bağlı (denetim; hiçbiri otomatik değiştirilmez)', `- aday çifti: ${o.cakisma.toplam} (sınıf: ${sat(o.cakisma.sinif)}); en iyi aday olanlar: ${o.cakisma.aday1Toplam} (sınıf: ${sat(o.cakisma.aday1Sinif)})`, '- dosya: isim/cakisma-denetim.csv (gerçek ad içerir; yalnız kullanıcıda kalır)');
  L.push('', '## Güçlü önerilerin doğum-tam kararı', `- sınıfı güçlü olan öneri satırlarında karar dağılımı: ${sat(o.dogumTamGuclu)}`, '- karar: kabul-edilir:<görünüm> / red:<kod> / uygulanmaz:<neden> (isim/oneri.csv, sütun dogum_tam_karari)');
  if (o.yeniKural) {
    const y = o.yeniKural;
    L.push('', '## Yeni kural (dogum-tam + kimlik kümesi) önizlemesi — bugünkü ham veriyle yeniden eşleştirme, YAZILMADI');
    L.push(`- esleme.json eşleşen: ${y.eskiEslesen}; yeniden hesaplanan: ${y.yeniEslesen}; EKLENEN: ${y.eklenen} (neden: ${sat(y.neden)}); eski eşleşmeden DEĞİŞEN: ${y.degisen}`);
    L.push(`- eşleşme huni (önce → sonra): ${sat(y.huniOnce)} → ${sat(y.huniSonra)}; eklenenlerde isim tahmini: ${sat(y.isimTahmin)}`);
    L.push(`- dogum-tam kabulünde kullanılan görünüm: ${sat(y.dogumTamGorunum)}; dogum-tam red nedenleri (hedef oyuncu başına): ${sat(y.dogumTamRed)}`);
    L.push('- dosya: isim/yeni-kabul.csv (gerçek ad içerir; örnek denetimi için)');
  }
  L.push('', '## Sınıf kuralları');
  for (const [k, v] of Object.entries(SINIF_KURALI)) L.push(`- ${k}: ${v}`);
  L.push('', '## Risk notları');
  L.push('- Güçlü sınıf bile otomatik uygulanmamalıdır: tek bir yanlış eşleşme yanlış bir gerçek adı kullanıcıya gösterir. Önce örnek denetimi yapın.');
  L.push('- Kulüp geçmişi kanıtı paket dökümünden yalnız bulunduğu kulüp, başlangıç kulübü ve kiralık sahibine dayanır; tam kariyer satırı dökümde yoktur (zayıf sinyal).');
  L.push('- Milliyet çift uyrukluda "farklı" çıkabilir; bu çelişki sayılmaz yalnız güçlü sınıfa engeldir (doğum TAM ise orta olabilir).');
  L.push('- API kimliği başka paket oyuncusuna bağlıysa aday en fazla ORTA kalır (bire bir kuralı korunur; çakışma elle çözülmelidir).');
  L.push('', '## Ek sorgu ihtiyacı (çalıştırılmadı; maliyet planına girer)');
  const k = {};
  for (const s of sorgular) k[s.kategori] = (k[s.kategori] ?? 0) + s.adet;
  L.push(`- ${sat(k)}`);
  return L.join('\n') + '\n';
}
