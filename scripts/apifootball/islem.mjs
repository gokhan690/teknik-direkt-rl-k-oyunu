// Tek isteğin yürütülmesi: kota denetimi, hız sınırlama, yanıt sınıflandırma, atomik kayıt, durum güncelleme.
// `probe`, `test`, `dogrula` ve `run` aynı yürütücüyü kullanır; böylece kota, hız ve durma kuralları tek yerdedir.
//
// Sert sınırlar (ortak.mjs): günde en çok SERT_GUNLUK, dakikada en çok SERT_DAKIKA sorgu; sorgular SIRALIDIR (aynı anda en çok bir
// sorgu yolda). Beklenmedik her hata gövdesinde, hesap askısında, anahtar reddinde, kota dolunca, hız sınırı tekrarında ve art arda
// ağ/sunucu hatasında otomatik durulur; kör yeniden deneme yoktur.

import { istekAnahtari } from './depo.mjs';
import { hataListesi, hataSinifi } from './istemci.mjs';
import { KOTA_KULLAN, KOTA_PAY, MIN_ARALIK_MS, SERT_DAKIKA, bekleHesapla, sansurle } from './ortak.mjs';

export const EN_COK_DENEME = 3;
/** Art arda bu kadar ağ/sunucu hatasından sonra durulur. */
export const ART_ARDA_HATA = 5;
/** Art arda bu kadar hız sınırı (429) yanıtından sonra durulur. */
export const ART_ARDA_HIZ = 3;
const uykuVarsayilan = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Kayan pencere hız sınırlayıcı: iki başlangıç arası en az `aralikMs`, herhangi bir `pencereMs` içinde en çok `adet` başlangıç.
 * Parametreler yalnız SIKILAŞTIRILABİLİR (aralık en az MIN_ARALIK_MS, adet en çok SERT_DAKIKA, pencere en az 60 sn).
 */
export class HizSinirlayici {
  constructor({ aralikMs = MIN_ARALIK_MS, adet = SERT_DAKIKA, pencereMs = 60000, uyku = uykuVarsayilan, simdi = () => Date.now() } = {}) {
    this.aralikMs = Math.max(MIN_ARALIK_MS, aralikMs);
    this.adet = Math.min(SERT_DAKIKA, Math.max(1, adet));
    this.pencereMs = Math.max(60000, pencereMs);
    this.uyku = uyku;
    this.simdi = simdi;
    this.baslangiclar = [];
  }

  /** Bir sonraki sorgu başlamadan önce gereken beklemeyi yapar ve başlangıcı kaydeder. Dönüş: başlangıç zamanı. */
  async sirala(ekBeklemeMs = 0) {
    let bekle = ekBeklemeMs;
    const son = this.baslangiclar[this.baslangiclar.length - 1];
    if (son !== undefined) bekle = Math.max(bekle, this.aralikMs - (this.simdi() - son));
    const n = this.baslangiclar.length;
    if (n >= this.adet) {
      const eski = this.baslangiclar[n - this.adet];
      bekle = Math.max(bekle, this.pencereMs - (this.simdi() - eski) + 5);
    }
    if (bekle > 0) await this.uyku(bekle);
    const t = this.simdi();
    this.baslangiclar.push(t);
    if (this.baslangiclar.length > this.adet * 2) this.baslangiclar.splice(0, this.baslangiclar.length - this.adet);
    return t;
  }
}

export class Yurutucu {
  constructor({ depo, kota, istemci, anahtar = '', bekleMs = MIN_ARALIK_MS, dakikaBekleMs = 62000, agBekleMs = 2000, uyku = uykuVarsayilan, simdi = () => Date.now(), kullan = KOTA_KULLAN, pay = KOTA_PAY, log = () => {}, sertSinir = null, otoHiz = false, dakikaLimit = null }) {
    Object.assign(this, { depo, kota, istemci, anahtar, dakikaBekleMs, agBekleMs, uyku, simdi, kullan, pay, log });
    // Bekleme dakikalık sınırdan hesaplanır (otoHiz) ve hiçbir koşulda MIN_ARALIK_MS'in altına inemez.
    this.otoHiz = otoHiz;
    const ilk = otoHiz ? bekleHesapla(dakikaLimit) : null;
    this.hiz = new HizSinirlayici({ aralikMs: ilk ?? bekleMs, uyku, simdi });
    this.sertSinir = sertSinir; // örn. probe için 10: bu yürütücüyle atılabilecek en çok sorgu
    this.atilan = 0;
    this.agArdarda = 0;
    this.hizArdarda = 0;
    this.dakikaDoldu = false;
    this.yolda = false;
  }

  /** Geriye uyum: istekler arası bekleme (ms). */
  get bekleMs() {
    return this.hiz.aralikMs;
  }

  set bekleMs(v) {
    this.hiz.aralikMs = Math.max(MIN_ARALIK_MS, Number(v) || 0);
  }

  /**
   * @returns {{durum: 'tamam'|'erisilemez'|'tekrar'|'bekleyen'|'dur', neden?: string, govde?: any, ileti?: string}}
   * dur nedenleri: 'sert-sinir' | 'kota' | 'ag' | 'sunucu' | 'hiz' | 'askida' | 'anahtar' | 'beklenmedik'
   */
  async calistir({ endpoint, params = {}, tur = '' }) {
    if (this.yolda) throw new Error('Paralel sorgu yasaktır: önceki sorgu bitmeden yenisi başlatılamaz.');
    this.yolda = true;
    try {
      return await this._calistir({ endpoint, params, tur });
    } finally {
      this.yolda = false;
    }
  }

  async _calistir({ endpoint, params, tur }) {
    const anahtar = istekAnahtari(endpoint, params);
    if (this.sertSinir !== null && this.atilan >= this.sertSinir) return { durum: 'dur', neden: 'sert-sinir' };
    const dolu = this.kota.doldu(this.kullan, this.pay);
    if (dolu) return { durum: 'dur', neden: 'kota', ayrinti: dolu };

    // Hız sınırı: dakikalık dolulukta (429/başlık) uzun bekleme; aksi halde sıralı en kısa aralık ve kayan 60 sn penceresi.
    let ek = 0;
    if (this.dakikaDoldu) {
      ek = this.dakikaBekleMs;
      this.dakikaDoldu = false;
    }
    await this.hiz.sirala(ek);

    this.atilan += 1;
    const yanit = await this.istemci.istek(endpoint, params);
    const onceki = this.depo.durumOku(anahtar);
    let deneme = onceki?.deneme ?? 0;

    const basarisiz = (neden, ayrinti) => {
      deneme += 1;
      this.depo.hata({ istek: anahtar, tur, http: yanit.http, neden, ayrinti: sansurle(ayrinti ?? '', this.anahtar), deneme });
      if (deneme >= EN_COK_DENEME) {
        this.depo.durumYaz(anahtar, { s: 'bekleyen', deneme, neden });
        return { durum: 'bekleyen', neden };
      }
      this.depo.durumYaz(anahtar, { s: 'tekrar', deneme, neden });
      return { durum: 'tekrar', neden };
    };

    if (yanit.ag) {
      // Sunucuya ulaşılamadı: kotadan düşmez.
      this.agArdarda += 1;
      const r = basarisiz('ag', yanit.hata);
      if (this.agArdarda >= ART_ARDA_HATA) return { durum: 'dur', neden: 'ag' };
      if (this.agBekleMs > 0) await this.uyku(this.agBekleMs * this.agArdarda);
      return r;
    }
    this.kota.say(yanit.baslik);
    if (this.otoHiz) {
      const b = bekleHesapla(yanit.baslik.dakikaLimit);
      if (b !== null) this.hiz.aralikMs = b;
    }
    if (typeof yanit.baslik.dakikaKalan === 'number' && yanit.baslik.dakikaKalan <= 0) this.dakikaDoldu = true;

    if (yanit.http === 429) {
      this.agArdarda = 0;
      this.hizArdarda += 1;
      this.dakikaDoldu = true;
      this.depo.hata({ istek: anahtar, tur, http: 429, neden: 'hiz-siniri' });
      if (this.hizArdarda >= ART_ARDA_HIZ) return { durum: 'dur', neden: 'hiz' };
      return { durum: 'tekrar', neden: 'hiz' };
    }
    this.hizArdarda = 0;

    const govde = yanit.govde;
    const sinif = govde ? hataSinifi(govde.errors) : null;
    if (sinif) {
      this.agArdarda = 0;
      const ileti = hataListesi(govde.errors).join(' | ');
      if (sinif === 'askida') {
        // Hesap askıya alındı: yeniden deneme yok, yanıt veri olarak kaydedilmez, iş kuyrukta "bekliyor" kalır; yalnız deftere sayıldı.
        this.depo.hata({ istek: anahtar, tur, http: yanit.http, neden: 'hesap-askida', ayrinti: ileti });
        this.depo.askidaYaz({ askida: true, tarih: new Date(this.simdi()).toISOString(), ileti });
        return { durum: 'dur', neden: 'askida', ileti };
      }
      if (sinif === 'plan') {
        const sayfaSiniri = Number(params.page) > 1;
        const neden = sayfaSiniri ? 'plan-sayfa-siniri' : 'plan';
        const aralik = ileti.match(/from\s+(\d{4})\s+to\s+(\d{4})/i);
        if (sayfaSiniri) {
          const mx = ileti.match(/maximum value of\s+(\d+)/i);
          const maks = mx ? Number(mx[1]) : Number(params.page) - 1;
          const onceki2 = this.depo.sayfaSiniri();
          this.depo.sayfaSiniriYaz({ maks: Math.min(maks, onceki2?.maks ?? Infinity), ileti });
        }
        if (aralik && !sayfaSiniri) this.depo.sezonAraligiYaz({ ilk: Number(aralik[1]), son: Number(aralik[2]), ileti });
        this.depo.hata({ istek: anahtar, tur, http: yanit.http, neden, ayrinti: ileti });
        this.depo.durumYaz(anahtar, { s: 'erisilemez', deneme, neden, ileti });
        return { durum: 'erisilemez', neden, ileti };
      }
      if (sinif === 'anahtar') {
        this.depo.hata({ istek: anahtar, tur, http: yanit.http, neden: 'anahtar', ayrinti: ileti });
        return { durum: 'dur', neden: 'anahtar', ileti };
      }
      if (sinif === 'gunluk') {
        this.depo.hata({ istek: anahtar, tur, http: yanit.http, neden: 'gunluk-limit', ayrinti: ileti });
        this.kota.gunuDoldur(yanit.baslik.apiLimit ?? 100);
        return { durum: 'dur', neden: 'kota', ayrinti: 'api-gunluk-limit' };
      }
      if (sinif === 'hiz') {
        this.dakikaDoldu = true;
        this.hizArdarda += 1;
        this.depo.hata({ istek: anahtar, tur, http: yanit.http, neden: 'hiz-siniri', ayrinti: ileti });
        if (this.hizArdarda >= ART_ARDA_HIZ) return { durum: 'dur', neden: 'hiz' };
        return { durum: 'tekrar', neden: 'hiz' };
      }
      // Sınıflandırılamayan hata gövdesi: kör yeniden deneme yok. İş "bekleyen" olarak park edilir (kaydı saklanır), çalıştırma durur.
      this.depo.hata({ istek: anahtar, tur, http: yanit.http, neden: 'beklenmedik-hata', ayrinti: sansurle(ileti, this.anahtar) });
      this.depo.durumYaz(anahtar, { s: 'bekleyen', deneme: deneme + 1, neden: 'beklenmedik-hata', ileti: sansurle(ileti, this.anahtar) });
      return { durum: 'dur', neden: 'beklenmedik', ileti: sansurle(ileti, this.anahtar) };
    }
    if (yanit.http >= 400 || !govde || typeof govde !== 'object') {
      // Gövdesiz/bozuk yanıt ya da HTTP hatası: ağ gibi sayılır (art arda ART_ARDA_HATA kez olursa durulur).
      this.agArdarda += 1;
      const r = basarisiz(`http-${yanit.http}`, '');
      if (this.agArdarda >= ART_ARDA_HATA) return { durum: 'dur', neden: yanit.http >= 500 ? 'sunucu' : 'beklenmedik', ileti: `HTTP ${yanit.http}` };
      return r;
    }
    this.agArdarda = 0;

    this.depo.hamYaz(endpoint, params, govde);
    this.depo.durumYaz(anahtar, { s: 'tamam', deneme });
    return { durum: 'tamam', govde };
  }
}
