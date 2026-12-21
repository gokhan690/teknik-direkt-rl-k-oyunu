// İSTEĞE BAĞLI tek sorgu: `GET /leagues` (parametresiz) bütün yarışmaları TÜRLERİYLE (League / Cup) döndürür. Diskte yalnız oyun ülkelerinin
// `leagues?country=` kayıtları vardır; kapsam dışı ülkelerin lig/kupaları bu yüzden "tür bilinmiyor" kalır (raporda ayrı işaretlenir, lig sayılmaz).
// Bu komut o boşluğu 1 sorguyla kapatır. Oyuncu verisi yeniden İNDİRİLMEZ; yalnız türler eklenir, reyting yeniden hesaplanınca kesinleşir.
// Maliyet önceden gösterilir ve E/H ile onaylanır; diskte kayıt varsa sorgu atılmaz.

import { Depo } from './depo.mjs';
import { baglamKur } from './calistir.mjs';
import { veriKlasoru } from './ortak.mjs';

const evetMi = (c) => /^\s*[EeYy]/.test(String(c ?? ''));

/** Diskteki parametresiz `leagues` kaydı var mı (sorgusuz). */
export function ligTurleriVarMi(env = process.env) {
  return new Depo(veriKlasoru(env)).hamVar('leagues', {});
}

export function ligTurleriPlanMetni(env = process.env) {
  const var_ = ligTurleriVarMi(env);
  return [
    '=== YARIŞMA TÜRLERİ (isteğe bağlı) ===',
    'Amaç: kapsam dışı ülkelerin lig/kupa kimliklerinin TÜRÜNÜ (League/Cup) veriden öğrenmek; böylece ulusal kupa ve süper kupalar lig sayılmaz, ligler kupa sayılmaz.',
    var_ ? 'Durum: parametresiz /leagues kaydı diskte VAR; sorgu atılmaz.' : 'Durum: kayıt diskte yok.',
    `TAHMİNİ SORGU: ${var_ ? 0 : 1} (tek istek; yanıt birkaç MB olabilir; günlük hakkın ${var_ ? 'hiçbiri' : '1 sorgusu'} kullanılır). Oyuncu verisi yeniden indirilmez.`,
  ].join('\n');
}

export async function ligTurleriDoldur({ env = process.env, soru, evet = false, log = console.log, ...ek } = {}) {
  log(ligTurleriPlanMetni(env));
  if (ligTurleriVarMi(env)) return { sebep: 'zaten-var', harcanan: 0 };
  if (!evet) {
    if (!soru) throw new Error('Onay için terminal gerekir (ya da --evet).');
    if (!evetMi(await soru('\nTek sorgu gönderilsin mi (E/H): '))) { log('İptal edildi; hiçbir sorgu gönderilmedi.'); return { sebep: 'iptal', harcanan: 0 }; }
  }
  const b = baglamKur({ env, uyku: ek.uyku, simdi: ek.simdi, fetchImpl: ek.fetchImpl, otoHiz: true, bekleMs: ek.bekleMs, payYuzde: ek.payYuzde, log: () => {} });
  const r = await b.yur.calistir({ endpoint: 'leagues', params: {}, tur: 'lig-turleri' });
  if (r.durum !== 'tamam') { log(`Sorgu tamamlanmadı (${r.durum}${r.neden ? `: ${r.neden}` : ''}). Hiçbir veri değişmedi.`); return { sebep: r.neden ?? r.durum, harcanan: 1 }; }
  const n = new Depo(veriKlasoru(env)).hamOku('leagues', {})?.response?.length ?? 0;
  log(`Tamam: ${n} yarışmanın türü kaydedildi. Şimdi menü 7 (eşleştir + reyting) ya da "mukerrer" komutunu yeniden çalıştırın.`);
  return { sebep: 'bitti', harcanan: 1, yarisma: n };
}
