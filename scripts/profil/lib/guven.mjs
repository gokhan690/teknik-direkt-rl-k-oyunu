// Adım 5: güven hesabı (kaynak sayısı, ifade açıklığı, güncellik → yüksek/orta/yok). Saf işlev; kurallar tablosundaki
// `guvenKurallari` bölümünü uygular.

export const YUKSEK = 3;
export const ORTA = 2;

const yilFarki = (ts, bugunIso) => (Date.parse(bugunIso) - Date.parse(ts)) / (365.25 * 24 * 3600 * 1000);

/**
 * @param {{lang:string, revid:number, ts?:string|null, acik:number, zayif:number}[]} destek bir alışkanlığa kanıt veren kaynaklar
 * @param {{eskiYil:number}} ayar
 * @param {string} bugunIso güncellik hesabının "bugün"ü (belirlenimci olması için dışarıdan verilir)
 * @returns {{conf: 0|2|3, neden: string}} conf 0 = yazılmaz
 */
export function guvenHesapla(destek, ayar, bugunIso) {
  const aciklar = destek.filter((s) => s.acik > 0);
  const diller = new Set(aciklar.map((s) => s.lang));
  const zayifDiller = new Set(destek.filter((s) => s.acik === 0 && s.zayif > 0).map((s) => s.lang));
  let conf = 0;
  let neden = 'yetersiz';
  if (diller.size >= 2) { conf = YUKSEK; neden = 'iki dilde açık'; }
  else if (aciklar.some((s) => s.acik >= 2)) { conf = YUKSEK; neden = 'tek kaynakta iki açık kalıp'; }
  else if (aciklar.length >= 1) { conf = ORTA; neden = 'tek açık kanıt'; }
  else if (zayifDiller.size >= 2) { conf = ORTA; neden = 'iki dilde zayıf'; }
  if (conf === YUKSEK) {
    const damgali = destek.filter((s) => s.ts);
    if (damgali.length === destek.length && damgali.length > 0 && damgali.every((s) => yilFarki(s.ts, bugunIso) > ayar.eskiYil)) {
      conf = ORTA;
      neden += '; kaynaklar eski';
    }
  }
  return { conf, neden };
}
