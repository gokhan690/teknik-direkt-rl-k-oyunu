// `mukerrer` komutu: SORGUSUZ özdeş istatistik denetimi + tür verisi eksik yarışma listesi. Yazar: rapor/mukerrer-denetim.json, .csv (AD İÇERMEZ).
import { Depo } from './depo.mjs';
import { kayitlariYukle } from './cikti.mjs';
import { ligKesfet } from './planlayici.mjs';
import { mukerrerDenetimiKur, mukerrerDenetimiYaz, mukerrerOzetMetni } from './mukerrer.mjs';
import { jsonOku, veriKlasoru, yol } from './ortak.mjs';

/** Tür verisi eksik yarışmaların kısa metni (kimlik, ülke, satır, dakika, oyuncu). */
export function bilinmeyenYarismaMetni(liste, ligTurVeri) {
  if (!liste.length) return `Tür verisi eksik yarışma yok (${ligTurVeri} yarışmanın türü diskte).`;
  const dk = liste.reduce((a, x) => a + x.dakika, 0);
  const ilk = liste.slice(0, 15).map((x) => `${x.ligId} (${x.ulke ?? '?'}: ${x.satir} satır, ${x.dakika} dk, ${x.oyuncu} oyuncu)`).join('; ');
  return [
    `UYARI: ${liste.length} yarışmanın TÜRÜ bilinmiyor (${dk} dk). Bunlar lig sayılmaz: kupa ağırlığı + muhafazakâr sınıf ile hesaba girer ve raporda "bilinmiyor" görünür. Tür verisi diskte ${ligTurVeri} yarışma için var.`,
    `En çok dakikalılar: ${ilk}${liste.length > 15 ? ' …' : ''}`,
    'Çözüm (isteğe bağlı, tek sorgu, önce maliyet gösterilir): node scripts/apifootball/cli.mjs lig-turleri  — ardından reytingi yeniden hesaplayın.',
  ].join('\n');
}

export function mukerrerKos({ env = process.env, hazirlikDahil = false } = {}) {
  const klasor = veriKlasoru(env);
  const depo = new Depo(klasor);
  const ligler = ligKesfet(depo, jsonOku(yol(klasor, 'ligler-elle.json'), {}));
  const s = kayitlariYukle(depo, ligler, { klasor, hazirlikDahil });
  const d = mukerrerDenetimiKur(s.mukerrerGruplar, { uretim: new Date().toISOString() });
  const y = mukerrerDenetimiYaz(d, klasor);
  const metin = [mukerrerOzetMetni(d), `Dosyalar: ${y.json}  |  ${y.csv}`, bilinmeyenYarismaMetni(s.bilinmeyenYarisma, s.ligTurVeri)].join('\n');
  return { metin, denetim: d, yollar: y, bilinmeyenYarisma: s.bilinmeyenYarisma };
}
