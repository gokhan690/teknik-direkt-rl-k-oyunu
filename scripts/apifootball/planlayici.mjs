// Kuyruk planlayıcı: önceliğe göre yapılacak istekleri üretir. Dosya sisteminden (ham dosyalar + kuyruk.json) yeniden hesaplanır;
// bu yüzden süreç her an kesilse de ilerleme kaybolmaz. Var olan ham dosya yeniden sorgulanmaz.
//
// Lig kademesi TAHMİN EDİLMEZ: yalnız `dogrula` komutunun kanıtla (ülke, tür, takım listesi ↔ oyun paketi kulüpleri) `dogrulandi` yaptığı
// ligler (ligler.json) indirilir. Kapsam:
//   - 12 tam lig (TUR/ENG/ESP/GER/ITA/FRA × 2): takımlar, kadrolar, oyuncu sezon istatistikleri, takım istatistikleri, teknik direktör,
//     transfer, sakatlık; sezonlar 2026, 2025, 2024, 2023.
//   - Avrupa havuzu (27 ülke, ~90 kulüp): YALNIZ oyun paketindeki kulüpler, takım bazlı.
//   - UEFA kulüp yarışmaları (üç güncel yarışma): oyuncu performansı (lig+sezon sayfaları) ve sakatlık.

import { istekAnahtari } from './depo.mjs';
import { ULKE_ADI } from './ulkeler.mjs';
import { jsonOku, ortalama, ucretliPlan, yol } from './ortak.mjs';

// Genel kelimelerle dışlanan lig türleri (kadın, genç, yedek takım, kupa, play-off...): yalnız ad deseni; gerçek ad içermez.
const DISLA_AD = /women|femin|fem\.|\bu ?\d{2}\b|youth|junior|reserve|amateur|friendl|cup|play-?off|super ?cup|\bii\b|b team/i;

/** Sezon yılları (yeniden eskiye): Pro paketin desteklediği dört sezon. 2026/27 = 2026. */
export const PRO_SEZONLAR = [2026, 2025, 2024, 2023];

/**
 * Sorgu sayısı tahminlerinin varsayımları. HEPSİ TAHMİNDİR (gerçek API ile ölçülmedi); gerçek sayfa sayıları indirildikçe (paging.total)
 * ölçülen değerler bunların yerine geçer.
 */
export const TAHMIN = {
  takim: 19, // lig başına takım (gerçek takım listesi inince onunla değişir)
  takimOyuncuSayfa: 4, // takım+sezon başına oyuncu sayfası (20 oyuncu/sayfa; ihtiyatlı üst varsayım)
  ligOyuncuSayfaTakimBasina: 2, // lig+sezon oyuncu sayfası = takım sayısı × bu (ilk lig sayfası inince ölçülen oranla değişir)
  kupaOyuncuSayfa: 40, // bir UEFA yarışması+sezon için oyuncu sayfası
  kupaSayisi: 3,
};

export const ULKE_SIRASI = ['TUR', 'ENG', 'ESP', 'GER', 'ITA', 'FRA'];

/** `/leagues?country=X` yanıtından lig adayları: türü League olan, kadın/genç/kupa/yedek olmayanlar. KİMLİĞE GÖRE SIRALANMAZ (API sırası korunur). */
export function ligAdaylari(kayit) {
  return (kayit?.response ?? [])
    .filter((x) => x?.league?.type === 'League' && !DISLA_AD.test(String(x.league.name ?? '')))
    .map((x) => ({
      id: x.league.id,
      ad: x.league.name,
      tur: x.league.type,
      ulke: x.country?.name ?? null,
      sezonlar: (x.seasons ?? []).map((s) => ({ yil: s.year, baslangic: s.start, bitis: s.end, guncel: s.current === true, kapsam: s.coverage ?? null })),
    }));
}

/**
 * ligler.json'un (dogrula çıktısı) eski tüketicilere (eşleştirme, reyting) uyumlu görünümü: ülke → { adaylar, kademe: {1: id, 2: id} }.
 * `kademe` YALNIZ doğrulanmış (ya da elle verilmiş) liglerden gelir; tahmin yoktur. Havuz ligi (kademe 0) 1. kademe olarak görünür.
 * Elle düzeltme `ligler-elle.json`: { "Ülke": { "1": id, "2": id } }.
 */
export function ligKesfet(depo, elle = {}) {
  const kayit = depo.ligler();
  const ulkeler = {};
  for (const ad of new Set(Object.values(ULKE_ADI))) {
    const k = depo.hamOku('leagues', { country: ad });
    if (!k) continue;
    const kademe = {};
    for (const l of kayit?.ligler ?? []) if (l.ulke === ad && l.durum === 'dogrulandi' && l.apiId) kademe[l.kademe === 0 ? 1 : l.kademe] = l.apiId;
    for (const [t, id] of Object.entries(elle[ad] ?? {})) kademe[t] = id;
    ulkeler[ad] = { adaylar: ligAdaylari(k), kademe };
  }
  return { surum: 2, ulkeler, not: 'Kademe yalnız doğrulanmış liglerden gelir (dogrula komutu; ligler.json).' };
}

/** Sezon adayları (yeniden eskiye); yalnız ücretsiz plan yedeği: plan iletisinden öğrenilen aralık varsa o aralıktaki sezonlar. */
export function sezonAdaylari(baslangicYili = 2026, adet = 6, aralik = null) {
  const liste = Array.from({ length: adet }, (_, i) => baslangicYili - 1 - i);
  if (aralik) {
    const son = Math.min(aralik.son, baslangicYili - 1);
    return Array.from({ length: Math.max(0, son - aralik.ilk + 1) }, (_, i) => son - i);
  }
  return liste;
}

/** Oyun paketi dökümünden hafif kıta havuzu ülke kodları ve döküm (varsa). */
export function havuzOku(klasor) {
  const dok = jsonOku(yol(klasor, 'oyun-paketi.json'), null);
  if (!dok) return { havuz: [], dok: null };
  const havuz = dok.nations.filter((n) => n.leagues.some((l) => l.tier === 0)).map((n) => n.code);
  return { havuz, dok };
}

export function planlayiciYap(depo, klasor, sec = {}) {
  const esleme = jsonOku(yol(klasor, 'esleme.json'), null);
  // Ücretli (Pro) planda dört sezon açık listedir; ücretsizde eski davranış (plan iletisinden öğrenilen aralık).
  const sezonListesi = sec.sezonlar ?? (ucretliPlan(depo.paket()) ? PRO_SEZONLAR : null);
  return new Planlayici({
    depo, ligler: depo.ligler(), baslangicYili: sec.baslangicYili ?? 2026, taze: sec.taze ?? null, sezonListesi,
    elle: jsonOku(yol(klasor, 'ligler-elle.json'), {}), strateji: sec.strateji ?? 'oto', pilot: sec.pilot ?? null, kapsam: sec.kapsam ?? null,
    esleme: esleme ? { profilEksik: esleme.profilEksik ?? [] } : null, pilotTamamla: sec.pilotTamamla ?? null,
  });
}

/** Pilot tamamlama varsayılan sezonları: pilotun takım sayfalarında olmayan önceki sezonlar. */
export const PILOT_TAMAMLA_SEZONLAR = [2025, 2024, 2023];

/**
 * Pilot tamamlama hedefleri: pilot kadrolarındaki EŞLEŞMİŞ oyuncular (esleme.json) için, diskte hiç satırı olmayan sezonlar
 * (oyuncu başka kulüp/ligde oynamış olabilir; takım sayfaları yalnız pilot kulüplerini kapsar). Her hedef `players?id=&season=` = 1 sorgu.
 * `tamSezon`: satırı olan sezonlar da (başka kulüpteki bölümü için) `id` ile sorulur. Diskte olan sorgu yeniden sorulmaz.
 * @returns { hedefler: [{id, season}], oyuncuSayisi, eslesen }  — disk dışında hiçbir şey okunmaz/ağ yok.
 */
export function pilotTamamlaHedefleri(depo, klasor, { takimlar = [], sezonlar = PILOT_TAMAMLA_SEZONLAR, tamSezon = false } = {}) {
  const esleme = jsonOku(yol(klasor, 'esleme.json'), null);
  const eslesen = new Set((esleme?.oyuncular ?? []).map((o) => o.apiId));
  const kadro = new Set();
  for (const t of takimlar) for (const x of depo.hamOku('players/squads', { team: t })?.response?.[0]?.players ?? []) if (x?.id) kadro.add(x.id);
  const hedefOyuncu = [...kadro].filter((id) => eslesen.has(id)).sort(sirala);
  const satir = new Set();
  const idIle = new Set();
  for (const k of depo.hamHepsi('players')) {
    const sezon = Number(k.istek?.params?.season);
    if (k.istek?.params?.id !== undefined) idIle.add(`${k.istek.params.id}|${sezon}`);
    for (const r of k.response ?? []) if (r?.player?.id) satir.add(`${r.player.id}|${sezon}`);
  }
  const hedefler = [];
  for (const id of hedefOyuncu) {
    for (const y of sezonlar) {
      const k = `${id}|${y}`;
      if (tamSezon ? idIle.has(k) : satir.has(k) || idIle.has(k)) continue;
      hedefler.push({ id, season: y });
    }
  }
  return { hedefler, oyuncuSayisi: hedefOyuncu.length, eslesen: eslesen.size };
}

const sahteMi = (params) => Object.values(params).some((v) => typeof v === 'number' && v < 0);
const sirala = (a, b) => a - b;

export class Planlayici {
  /**
   * @param ligler ligler.json içeriği ({ligler:[...], avrupaKupalari:{...}}) ya da null
   * @param kapsam null (hepsi) ya da izin verilen lig anahtarları dizisi (örn. ['TUR-1']); kupalar/havuz için 'kupa' / 'havuz' da verilebilir
   */
  constructor({ depo, ligler = null, baslangicYili = 2026, taze = null, elle = {}, esleme = null, strateji = 'oto', pilot = null, sezonListesi = null, kapsam = null, pilotTamamla = null }) {
    Object.assign(this, { depo, ligler, baslangicYili, taze, elle, esleme, strateji, pilot, kapsam, pilotTamamla });
    this.sezonListesi = Array.isArray(sezonListesi) && sezonListesi.length > 0 ? [...sezonListesi].sort((a, b) => b - a) : null;
    this.eksikSayfa = [];
    this.eksikOyuncu = [];
    this.hepsi = false; // true: biten istekleri de üretir (toplam sayımı için)
    this.tahminKipi = false; // true: ön koşul (örn. takım listesi) henüz inmediyse varsayımlarla devam eder; sahte (negatif) kimlikli istekler "tahmin" sayılır
    this._bitti = new Set();
    this._ortakSayfa = null;
  }

  sezonlar() {
    return this.sezonListesi ?? sezonAdaylari(this.baslangicYili, 6, this.depo.sezonAraligi()).slice(0, 3);
  }

  bitti(endpoint, params) {
    const k = istekAnahtari(endpoint, params);
    if (this.taze === null && this._bitti.has(k)) return true;
    let b = this.depo.hamTaze(endpoint, params, this.taze);
    if (!b) {
      const d = this.depo.durumOku(k);
      b = d?.s === 'erisilemez' || d?.s === 'bekleyen';
    }
    if (b && this.taze === null) this._bitti.add(k);
    return b;
  }

  erisilemez(endpoint, params) {
    return this.depo.durumOku(istekAnahtari(endpoint, params))?.s === 'erisilemez';
  }

  /** Bir sezonun takım isteği plan nedeniyle reddedildiyse o sezon kimse için erişilemez. */
  sezonYasak(yil) {
    return Object.entries(this.depo.durum().istekler).some(([k, v]) => v.s === 'erisilemez' && v.neden === 'plan' && new RegExp(`^teams\\?.*season=${yil}(&|$)`).test(k));
  }

  /** Öğrenilen en büyük sayfa numarası (ücretsiz pakette 3); bilinmiyorsa sınırsız. */
  sayfaMaks() {
    return this.depo.sayfaSiniri()?.maks ?? Infinity;
  }

  // --- doğrulanmış lig listeleri ---

  kapsamda(anahtar) {
    return this.kapsam === null || this.kapsam.includes(anahtar);
  }

  /** Doğrulanmış tam ligler (kademe ≥ 1), TUR, ENG, ESP, GER, ITA, FRA sırasıyla. */
  tamLigler() {
    return (this.ligler?.ligler ?? [])
      .filter((l) => l.kademe >= 1 && l.durum === 'dogrulandi' && l.apiId && this.kapsamda(l.anahtar))
      .sort((a, b) => (ULKE_SIRASI.indexOf(a.kod) - ULKE_SIRASI.indexOf(b.kod)) || (a.kademe - b.kademe));
  }

  /** Havuz ligleri (kademe 0): kimlik tablosunda en az bir doğrulanmış kulübü olanlar; yalnız doğrulanmış kulüpler indirilir. */
  havuzLigleri() {
    if (!this.kapsamda('havuz')) return [];
    return (this.ligler?.ligler ?? []).filter((l) => l.kademe === 0 && (l.kulupler ?? []).some((k) => k.durum === 'dogrulandi' && k.apiTakimId)).sort((a, b) => a.anahtar.localeCompare(b.anahtar));
  }

  kupalar() {
    if (!this.kapsamda('kupa')) return [];
    const k = this.ligler?.avrupaKupalari;
    return k?.durum === 'dogrulandi' ? (k.kupalar ?? []) : [];
  }

  // --- strateji (12 tam lig oyuncu sayfaları): lig+sezon sayfaları mı, takım+sezon sayfaları mı ---

  /** Ölçülmüş (indirilmiş sayfa 1 dosyalarından) ortalama oyuncu sayfa sayıları; yoksa null. */
  olculenSayfalar() {
    if (this._ortakSayfa) return this._ortakSayfa;
    const bir = (f) => /(^|&)page=1(&|\.json)/.test(f);
    const takim = [];
    const lig = new Map(); // `${lig}|${sezon}` → toplam sayfa
    for (const k of this.depo.hamSuz('players', bir)) {
      const p = k.istek?.params ?? {};
      const t = k.paging?.total;
      if (!Number.isFinite(t) || Number(p.page) !== 1) continue;
      if (p.team !== undefined) takim.push(t);
      else if (p.league !== undefined) lig.set(`${p.league}|${p.season}`, t);
    }
    this._ortakSayfa = { takim: takim.length ? ortalama(takim) : null, takimOrnek: takim.length, lig };
    return this._ortakSayfa;
  }

  /** İki stratejinin tahmini sorgu sayısı (12 tam lig + üç yarışma, 4 sezon). Ölçülmüş (indirilmiş sayfa 1) değerler varsayımların yerine geçer. */
  stratejiTahmini() {
    const ol = this.olculenSayfalar();
    const sezonlar = this.sezonlar();
    const ligler = this.tamLigler();
    // Ölçülen lig sayfa oranı (sayfa / takım): ilk lig sayfası indiyse onunla, yoksa varsayımla.
    const oranlar = [];
    for (const [anahtar, toplam] of ol.lig) {
      const [id, y] = anahtar.split('|').map(Number);
      const t = this.takimIdleri(id, y, true).filter((x) => x > 0).length;
      if (t > 0 && ligler.some((l) => l.apiId === id)) oranlar.push(toplam / t);
    }
    const ligOran = oranlar.length ? ortalama(oranlar) : TAHMIN.ligOyuncuSayfaTakimBasina;
    let lig = 0;
    let takim = 0;
    for (const l of ligler) {
      for (const y of sezonlar) {
        const t = this.takimIdleri(l.apiId, y, true).length;
        lig += ol.lig.get(`${l.apiId}|${y}`) ?? Math.ceil(t * ligOran);
        takim += t * Math.ceil(ol.takim ?? TAHMIN.takimOyuncuSayfa);
      }
    }
    const kupa = Math.max(this.kupalar().length, ligler.length ? TAHMIN.kupaSayisi : 0);
    for (const c of this.kupalar()) for (const y of sezonlar) lig += ol.lig.get(`${c.id}|${y}`) ?? TAHMIN.kupaOyuncuSayfa;
    if (this.kupalar().length === 0 && ligler.length) lig += kupa * sezonlar.length * TAHMIN.kupaOyuncuSayfa;
    return { lig: Math.round(lig), takim: Math.round(takim), olculenTakimSayfa: ol.takim, olculenLigOrani: oranlar.length ? ligOran : null, varsayim: ol.takim === null || oranlar.length === 0 };
  }

  /** Strateji yoklaması (ilk tam ligin lig+sezon 1. sayfası): ölçüm için 1 sorgu. */
  yoklamaParametresi() {
    const l = this.tamLigler()[0];
    if (!l) return null;
    const sezonlar = this.sezonlar();
    return { league: l.apiId, season: sezonlar[Math.min(1, sezonlar.length - 1)], page: 1 };
  }

  /** Strateji kararı verilebilir mi: elle verildi, sayfa sınırı biliniyor, karar saklı, lig yok ya da yoklama (başarılı ya da değil) tamamlandı. */
  kararHazir() {
    if (this.strateji === 'lig' || this.strateji === 'takim') return true;
    if (this.sayfaMaks() !== Infinity || this.depo.strateji()) return true;
    const p = this.yoklamaParametresi();
    return p === null || this.bitti('players', p);
  }

  /** 'lig' | 'takim': --strateji verildiyse o; sayfa sınırı biliniyorsa takım; aksi halde tahmini sorgusu az olan (karar saklanır, değişmez). */
  ligStratejisi() {
    if (this.strateji === 'takim' || this.strateji === 'lig') return this.strateji;
    if (this.sayfaMaks() !== Infinity) return 'takim';
    const kayit = this.depo.strateji();
    if (kayit?.karar === 'lig' || kayit?.karar === 'takim') return kayit.karar;
    const t = this.stratejiTahmini();
    const karar = t.lig <= t.takim ? 'lig' : 'takim';
    // Yalnız gerçek (doğrulanmış lig var, yoklama tamam) bir planda saklanır.
    if (this.tamLigler().length > 0 && !this.tahminKipi && this.kararHazir()) this.depo.stratejiYaz({ karar, tahminiLig: t.lig, tahminiTakim: t.takim, olculenTakimSayfa: t.olculenTakimSayfa, tarih: new Date(this.depo.simdi()).toISOString() });
    return karar;
  }

  // --- üretim yardımcıları ---

  *it(endpoint, params, tur) {
    const b = this.bitti(endpoint, params);
    if (!b || this.hepsi) yield { endpoint, params, tur, bitti: b, ...(sahteMi(params) ? { tahmin: true } : {}) };
  }

  /** Bir takım-sezon ya da lig-sezon için sayfalı oyuncu istekleri. Sayfa sınırının ötesi sorulmaz, eksik olarak kaydedilir. */
  *sayfalar(taban, tur, tahmini = TAHMIN.takimOyuncuSayfa) {
    const p1 = { ...taban, page: 1 };
    const b1 = this.bitti('players', p1);
    yield* this.it('players', p1, tur);
    if (!b1) {
      if (this.tahminKipi) {
        const ek = Math.max(0, Math.round(typeof tahmini === 'function' ? tahmini() : tahmini) - 1);
        if (ek > 0) yield { tahmin: true, adet: ek, tur: `${tur}-sayfa`, endpoint: 'players', params: {}, bitti: false };
      }
      return;
    }
    const toplam = this.depo.hamOku('players', p1)?.paging?.total ?? 1;
    const maks = this.sayfaMaks();
    for (let s = 2; s <= toplam; s++) {
      if (s > maks) { this.eksikSayfa.push({ ...taban, sayfa: s, toplam }); continue; }
      yield* this.it('players', { ...taban, page: s }, `${tur}-sayfa`);
    }
  }

  /** Bir lig+sezon takım kimlikleri: ham dosya varsa gerçek, yoksa (tahmin kipinde) sahte negatif kimlikler. */
  takimIdleri(ligId, yil, sessiz = false) {
    const k = this.depo.hamOku('teams', { league: ligId, season: yil });
    if (k) return (k.response ?? []).map((x) => x.team.id).sort(sirala);
    if (sessiz || this.tahminKipi) return Array.from({ length: TAHMIN.takim }, (_, i) => -(i + 1));
    return [];
  }

  /** Sıradaki istek ya da null. */
  sonraki() {
    for (const it of this.isler()) return it;
    return null;
  }

  *isler() {
    this.eksikSayfa = [];
    this.eksikOyuncu = [];
    this._ortakSayfa = null; // yeni inen sayfalar ölçüme girsin
    if (this.pilotTamamla) { for (const h of this.pilotTamamla.hedefler) yield* this.it('players', { id: h.id, season: h.season }, 'pilot-tamamlama'); return; }
    if (this.pilot) { yield* this.pilotIsleri(); return; }
    for (const l of this.tamLigler()) yield* this.ligIsleri(l);
    yield* this.kupaIsleri();
    yield* this.ekKulupIsleri();
    yield* this.havuzIsleri();
    yield* this.eksikTamamlama();
    yield* this.profilIsleri();
  }

  /**
   * Eksik tamamlama (düşük öncelik): sayfa sınırı yüzünden alınamayan takım-sezonlarda, güncel kadrodaki kimliklerden
   * o sezon için hiç satırı olmayanlar `players?id=&season=` ile tek tek sorulur (oyuncu başına 1 sorgu).
   */
  *eksikTamamlama() {
    const goruldu = new Set();
    for (const e of this.eksikSayfa) {
      if (e.team === undefined) continue;
      const k = `${e.team}|${e.season}`;
      if (goruldu.has(k)) continue;
      goruldu.add(k);
      const kadro = this.depo.hamOku('players/squads', { team: e.team })?.response?.[0]?.players ?? [];
      const var_ = new Set();
      for (let s = 1; s <= Math.min(e.toplam, this.sayfaMaks()); s++) {
        for (const x of this.depo.hamOku('players', { team: e.team, season: e.season, page: s })?.response ?? []) var_.add(x.player?.id);
      }
      for (const p of kadro) {
        if (var_.has(p.id)) continue;
        this.eksikOyuncu.push({ id: p.id, season: e.season, team: e.team });
        yield* this.it('players', { id: p.id, season: e.season }, 'eksik-tamamlama');
      }
    }
  }

  /**
   * Pilot: verilen lig/sezon(lar)/takımlar. `pilot.seasons` (otomatik pilot) ya da tek `pilot.season` (elle pilot).
   * Sıra: kadro, oyuncu sayfaları (takım bazlı: UEFA yarışma istatistikleri de gelir), takım istatistiği, sakatlık, teknik direktör, transfer.
   */
  *pilotIsleri() {
    const { league, teams } = this.pilot;
    const sezonlar = this.pilot.seasons ?? [this.pilot.season];
    for (const t of teams) yield* this.it('players/squads', { team: t }, 'kadro');
    for (const y of sezonlar) for (const t of teams) yield* this.sayfalar({ team: t, season: y }, 'oyuncu-istatistik');
    if (league) for (const y of sezonlar) for (const t of teams) yield* this.it('teams/statistics', { league, season: y, team: t }, 'takim-istatistik');
    if (this.pilot.injuriesTakim) for (const y of sezonlar) for (const t of teams) yield* this.it('injuries', { team: t, season: y }, 'sakatlik');
    else if (league) for (const y of sezonlar) yield* this.it('injuries', { league, season: y }, 'sakatlik');
    for (const t of teams) yield* this.it('coachs', { team: t }, 'teknik-direktor');
    for (const t of teams) yield* this.it('transfers', { team: t }, 'transfer');
    yield* this.eksikTamamlama();
  }

  /** Bir tam lig: takımlar → kadrolar → oyuncu sayfaları → takım istatistikleri → teknik direktörler → transferler → sakatlıklar. */
  *ligIsleri(lig) {
    const id = lig.apiId;
    const sezonlar = [];
    for (const y of this.sezonlar()) {
      if (this.sezonYasak(y)) continue;
      const p = { league: id, season: y };
      const b = this.bitti('teams', p);
      yield* this.it('teams', p, 'takimlar');
      if (!b && !this.tahminKipi) return; // takım listesi inmeden devamı bilinmez: indirildikten sonra plan yeniden hesaplanır
      if (b && this.erisilemez('teams', p)) continue;
      sezonlar.push(y);
    }
    if (sezonlar.length === 0) return;
    // Karar (lig mi takım mı) verilmeden önce ilk ligin lig+sezon 1. sayfası bir kez sorulur: gerçek sayfa sayısı ölçülür (1 sorgu).
    if (!this.tahminKipi && !this.kararHazir()) {
      if (lig === this.tamLigler()[0]) yield* this.it('players', this.yoklamaParametresi(), 'strateji-yoklama');
      return;
    }
    const enYeni = this.takimIdleri(id, sezonlar[0]);
    for (const t of enYeni) yield* this.it('players/squads', { team: t }, 'kadro');
    const strateji = this.ligStratejisi();
    for (const y of sezonlar) {
      if (strateji === 'lig') {
        yield* this.sayfalar({ league: id, season: y }, 'oyuncu-istatistik', () => this.olculenSayfalar().lig.get(`${id}|${y}`) ?? Math.ceil(this.takimIdleri(id, y).length * (this.stratejiTahmini().olculenLigOrani ?? TAHMIN.ligOyuncuSayfaTakimBasina)));
      } else {
        for (const t of this.takimIdleri(id, y)) yield* this.sayfalar({ team: t, season: y }, 'oyuncu-istatistik', () => this.olculenSayfalar().takim ?? TAHMIN.takimOyuncuSayfa);
      }
    }
    for (const y of sezonlar) for (const t of this.takimIdleri(id, y)) yield* this.it('teams/statistics', { league: id, season: y, team: t }, 'takim-istatistik');
    for (const t of enYeni) yield* this.it('coachs', { team: t }, 'teknik-direktor');
    for (const t of enYeni) yield* this.it('transfers', { team: t }, 'transfer');
    for (const y of sezonlar) yield* this.it('injuries', { league: id, season: y }, 'sakatlik');
  }

  /**
   * UEFA kulüp yarışmaları (doğrulanmış üç yarışma): lig+sezon oyuncu sayfaları + sakatlık. Yalnız lig stratejisinde gerekir:
   * takım stratejisinde `players?team=` zaten her yarışmanın istatistiğini döndürür.
   */
  *kupaIsleri() {
    if (!this.tahminKipi && !this.kararHazir()) return;
    if (this.ligStratejisi() !== 'lig') return;
    const kupalar = this.tahminKipi && this.kupalar().length === 0 && this.tamLigler().length > 0
      ? Array.from({ length: TAHMIN.kupaSayisi }, (_, i) => ({ id: -(i + 1) }))
      : this.kupalar();
    for (const c of kupalar) {
      for (const y of this.sezonlar()) {
        yield* this.sayfalar({ league: c.id, season: y }, 'kupa-oyuncu', () => this.olculenSayfalar().lig.get(`${c.id}|${y}`) ?? TAHMIN.kupaOyuncuSayfa);
      }
      for (const y of this.sezonlar()) yield* this.it('injuries', { league: c.id, season: y }, 'kupa-sakatlik');
    }
  }

  /** Bir kulüp (takım bazlı): kadro, oyuncu sayfaları, takım istatistiği (lig biliniyorsa), teknik direktör, transfer, sakatlık. */
  *kulupIsleri(t, ligId) {
    const sezonlar = this.sezonlar();
    yield* this.it('players/squads', { team: t }, 'kadro');
    for (const y of sezonlar) yield* this.sayfalar({ team: t, season: y }, 'oyuncu-istatistik', () => this.olculenSayfalar().takim ?? TAHMIN.takimOyuncuSayfa);
    if (ligId) for (const y of sezonlar) yield* this.it('teams/statistics', { league: ligId, season: y, team: t }, 'takim-istatistik');
    yield* this.it('coachs', { team: t }, 'teknik-direktor');
    yield* this.it('transfers', { team: t }, 'transfer');
    for (const y of sezonlar) yield* this.it('injuries', { team: t, season: y }, 'sakatlik');
  }

  /**
   * Avrupa havuzu: yalnız oyun paketindeki kulüpler, kimlik tablosunda `dogrulandi` olanlar (takım bazlı). Çözülmemiş kulüpler ATLANIR (sayısı plan metninde görünür).
   * Havuz liginin kendi durumu önemsizdir: kulüp kimliği tablodan gelir; takım istatistiği için kulübün kendi lig kimliği (yoksa havuz ligi) kullanılır.
   */
  *havuzIsleri() {
    for (const lig of this.havuzLigleri()) {
      for (const k of (lig.kulupler ?? []).filter((x) => x.durum === 'dogrulandi' && x.apiTakimId).sort((a, b) => a.apiTakimId - b.apiTakimId)) {
        yield* this.kulupIsleri(k.apiTakimId, k.ligId ?? lig.apiId ?? null);
      }
    }
  }

  /**
   * 1./2. kademe paket kulüplerinden, lig takım listelerinde HİÇ görünmeyenler (ör. iki kademe birden yükselen/düşen, başka ülke ligine giden): takım bazlı indirilir.
   * Listelerde görünen kulüpler zaten lig indirmesiyle gelir.
   */
  *ekKulupIsleri() {
    const kapsanan = new Set();
    for (const l of this.tamLigler()) {
      for (const y of this.sezonlar()) {
        if (this.sezonYasak(y) || this.erisilemez('teams', { league: l.apiId, season: y })) continue;
        if (!this.depo.hamOku('teams', { league: l.apiId, season: y })) return; // liste henüz inmedi: kapsam bilinmeden karar verilmez
        for (const t of this.takimIdleri(l.apiId, y, true)) kapsanan.add(t);
      }
    }
    const goruldu = new Set();
    for (const l of this.tamLigler()) {
      for (const k of (l.kulupler ?? []).filter((x) => x.durum === 'dogrulandi' && x.apiTakimId).sort((a, b) => a.apiTakimId - b.apiTakimId)) {
        if (kapsanan.has(k.apiTakimId) || goruldu.has(k.apiTakimId)) continue;
        goruldu.add(k.apiTakimId);
        yield* this.kulupIsleri(k.apiTakimId, k.ligId ?? null);
      }
    }
  }

  /** H) oyuncu profil ayrıntısı: yalnız eşleşmiş ve doğum tarihi /players verisinde olmayan oyuncular. */
  *profilIsleri() {
    for (const id of this.esleme?.profilEksik ?? []) yield* this.it('players/profiles', { player: id }, 'profil');
  }
}
