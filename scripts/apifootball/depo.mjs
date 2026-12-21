// Yerel depo: ham yanıtlar, kota defteri, istek durumları, hata günlüğü. Hepsi Git dışı klasörde (varsayılan veri-ham/api-football).
// İstek başlıkları ve anahtar hiçbir yere yazılmaz.

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { atomikYaz, jsonOku, satirEkle, satirlariOku, utcGun, yol } from './ortak.mjs';

/** İstek anahtarı = uç nokta + sıralı parametreler. */
export function istekAnahtari(endpoint, params = {}) {
  const ks = Object.keys(params).filter((k) => params[k] !== undefined && params[k] !== null).sort();
  const q = ks.map((k) => `${k}=${params[k]}`).join('&');
  return q === '' ? endpoint : `${endpoint}?${q}`;
}

const guvenli = (s) => s.replace(/[^A-Za-z0-9=&._-]+/g, '_').slice(0, 150);

export class Depo {
  constructor(klasor, simdi = () => Date.now()) {
    this.klasor = klasor;
    this.simdi = simdi;
    this._durum = null;
  }

  hamYolu(endpoint, params) {
    return yol(this.klasor, 'ham', guvenli(endpoint), `${guvenli(istekAnahtari(endpoint, params).slice(endpoint.length + 1) || '_')}.json`);
  }

  hamVar(endpoint, params) {
    return existsSync(this.hamYolu(endpoint, params));
  }

  /** `gunSiniri` verilirse bu günden eski ham dosya "yok" sayılır (yenileme). */
  hamTaze(endpoint, params, gunSiniri = null) {
    const p = this.hamYolu(endpoint, params);
    if (!existsSync(p)) return false;
    if (gunSiniri === null) return true;
    const alindi = Date.parse(jsonOku(p, {}).alindi ?? '');
    if (!Number.isFinite(alindi)) return false;
    return this.simdi() - alindi <= gunSiniri * 86400000;
  }

  hamOku(endpoint, params) {
    return jsonOku(this.hamYolu(endpoint, params), null);
  }

  hamYaz(endpoint, params, govde) {
    const kayit = {
      istek: { endpoint, params },
      alindi: new Date(this.simdi()).toISOString(),
      results: govde.results ?? null,
      paging: govde.paging ?? null,
      errors: govde.errors ?? [],
      response: govde.response ?? [],
    };
    // /status yanıtındaki hesap sahibi bilgileri (ad, e-posta) saklanmaz.
    if (endpoint === 'status' && kayit.response && !Array.isArray(kayit.response)) {
      const { account: _hesap, ...kalan } = kayit.response;
      kayit.response = kalan;
    }
    atomikYaz(this.hamYolu(endpoint, params), kayit);
  }

  /** Bir uç noktanın bütün ham kayıtları (sırayla). */
  hamHepsi(endpoint) {
    const d = yol(this.klasor, 'ham', guvenli(endpoint));
    if (!existsSync(d)) return [];
    return readdirSync(d).filter((f) => f.endsWith('.json')).sort().map((f) => JSON.parse(readFileSync(yol(d, f), 'utf8')));
  }

  /** Yalnız dosya adı süzgeçten geçen ham kayıtlar (örn. yalnız sayfa 1 dosyaları; binlerce dosyanın hepsini okumamak için). */
  hamSuz(endpoint, adSuzgec) {
    const d = yol(this.klasor, 'ham', guvenli(endpoint));
    if (!existsSync(d)) return [];
    return readdirSync(d).filter((f) => f.endsWith('.json') && adSuzgec(f)).sort().map((f) => JSON.parse(readFileSync(yol(d, f), 'utf8')));
  }

  // --- durum (kuyruk) ---
  durum() {
    if (!this._durum) this._durum = jsonOku(yol(this.klasor, 'kuyruk.json'), { surum: 1, istekler: {} });
    return this._durum;
  }

  durumYaz(anahtar, kayit) {
    const d = this.durum();
    d.istekler[anahtar] = { ...(d.istekler[anahtar] ?? {}), ...kayit, tarih: new Date(this.simdi()).toISOString() };
    atomikYaz(yol(this.klasor, 'kuyruk.json'), d);
  }

  durumSil(anahtar) {
    const dd = this.durum();
    delete dd.istekler[anahtar];
    atomikYaz(yol(this.klasor, 'kuyruk.json'), dd);
  }

  durumOku(anahtar) {
    return this.durum().istekler[anahtar] ?? null;
  }

  hata(kayit) {
    satirEkle(yol(this.klasor, 'hatalar.jsonl'), { zaman: new Date(this.simdi()).toISOString(), ...kayit });
  }

  hatalar() {
    return satirlariOku(yol(this.klasor, 'hatalar.jsonl'));
  }

  /** Ücretsiz paketin sezon aralığı: plan hata iletisinden ayrıştırılır (koda sabitlenmez). */
  sezonAraligi() {
    return jsonOku(yol(this.klasor, 'sezon-araligi.json'), null);
  }

  sezonAraligiYaz(v) {
    atomikYaz(yol(this.klasor, 'sezon-araligi.json'), v);
  }

  /** Ücretsiz pakette sayfa üst sınırı (`errors.plan` iletisinden ayrıştırılır). */
  sayfaSiniri() {
    return jsonOku(yol(this.klasor, 'sayfa-siniri.json'), null);
  }

  sayfaSiniriYaz(v) {
    atomikYaz(yol(this.klasor, 'sayfa-siniri.json'), v);
  }

  /** Paket bilgisi (/status): günlük sınır ve plan adı. */
  paket() {
    return jsonOku(yol(this.klasor, 'paket.json'), null);
  }

  paketYaz(v) {
    atomikYaz(yol(this.klasor, 'paket.json'), v);
  }

  /** Hesap askıya alındıysa işaret dosyası (sonraki çalıştırma önce /status ile doğrular). */
  askida() {
    return jsonOku(yol(this.klasor, 'askida.json'), null);
  }

  askidaYaz(v) {
    atomikYaz(yol(this.klasor, 'askida.json'), v);
  }

  askidaTemizle() {
    atomikYaz(yol(this.klasor, 'askida.json'), { askida: false, tarih: new Date(this.simdi()).toISOString() });
  }

  ligler() {
    return jsonOku(yol(this.klasor, 'ligler.json'), null);
  }

  liglerYaz(v) {
    atomikYaz(yol(this.klasor, 'ligler.json'), v);
  }

  /** Çalışma durumu (pilot/tam başladı mı, onay): `calisma.json`. Menü 5 yalnız burada BAŞLAMIŞ işi sürdürür. */
  calisma() {
    return jsonOku(yol(this.klasor, 'calisma.json'), { surum: 1, pilot: null, tam: null });
  }

  calismaYaz(v) {
    atomikYaz(yol(this.klasor, 'calisma.json'), v);
  }

  /** Oyuncu sorgu stratejisi kararı (bir kez verilir ve saklanır; indirme ortasında değişmez): `strateji.json`. */
  strateji() {
    return jsonOku(yol(this.klasor, 'strateji.json'), null);
  }

  stratejiYaz(v) {
    atomikYaz(yol(this.klasor, 'strateji.json'), v);
  }
}

// --- kota defteri ---

export class Kota {
  constructor(klasor, simdi = () => Date.now(), tohum = 0) {
    this.yolu = yol(klasor, 'kota.json');
    this.simdi = simdi;
    this.d = jsonOku(this.yolu, null) ?? { gun: utcGun(simdi()), kullanilan: 0, apiKalan: null, apiLimit: null, dakikaKalan: null, dakikaLimit: null };
    this._gunKontrol();
    // Başka bir oturumun bugün harcadığı sorgular için başlangıç değeri (API_FOOTBALL_USED_TODAY); yalnız artırır.
    if (Number.isFinite(tohum) && tohum > this.d.kullanilan) {
      this.d.kullanilan = Math.floor(tohum);
      this._yaz();
    }
  }

  _gunKontrol() {
    const g = utcGun(this.simdi());
    if (this.d.gun !== g) {
      this.d = { gun: g, kullanilan: 0, apiKalan: null, apiLimit: null, dakikaKalan: null, dakikaLimit: null };
      this._yaz();
    }
  }

  _yaz() {
    atomikYaz(this.yolu, this.d);
  }

  /** Bir sorgu harcandı (hata yanıtları dahil). Başlıkta sayılar varsa onları da kaydeder. */
  say(baslik = {}) {
    this._gunKontrol();
    this.d.kullanilan += 1;
    for (const k of ['apiKalan', 'apiLimit', 'dakikaKalan', 'dakikaLimit']) {
      if (typeof baslik[k] === 'number' && Number.isFinite(baslik[k])) this.d[k] = baslik[k];
    }
    this._yaz();
  }

  /** Günün kotası bitti mi: defter `kullan` sınırına ulaştı ya da yanıt başlığındaki kalan hak ≤ `pay`. */
  doldu(kullan = 95, pay = 5) {
    this._gunKontrol();
    if (this.d.kullanilan >= kullan) return 'defter';
    if (typeof this.d.apiKalan === 'number' && this.d.apiKalan <= pay) return 'baslik';
    return null;
  }

  /** /status "bugün kullanılan" sayısı defterden büyükse deftere yansıtılır (başka oturum ya da başka araç harcamış). */
  esitle(apiKullanilan) {
    this._gunKontrol();
    if (Number.isFinite(apiKullanilan) && apiKullanilan > this.d.kullanilan) {
      this.d.kullanilan = Math.floor(apiKullanilan);
      this._yaz();
      return true;
    }
    return false;
  }

  /** API "günlük sınır doldu" derse defteri doldur. */
  gunuDoldur(limit = 100) {
    this._gunKontrol();
    this.d.kullanilan = Math.max(this.d.kullanilan, limit);
    this.d.apiKalan = 0;
    this._yaz();
  }

  kalanTahmin(kullan = 95, pay = 5) {
    this._gunKontrol();
    const defter = Math.max(0, kullan - this.d.kullanilan);
    return typeof this.d.apiKalan === 'number' ? Math.min(defter, Math.max(0, this.d.apiKalan - pay)) : defter;
  }
}
