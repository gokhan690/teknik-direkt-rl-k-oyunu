/**
 * Gerçek kulüp borçlarını pakete işleyen ortak işlevler (`borc-isle.mjs` ve testi kullanır). Paket nesnesini yerinde değiştirir.
 */
import { packClubs } from './ad-lib.mjs';

/** Borç kaynaklarının kimlik öneki: pakette yalnız bu önekli kaynaklar bu betiğindir (eskileri çıkarılıp yeniden yazılır). */
export const KAYNAK_ONEKI = 'borc-';
/**
 * Rakamın ne olduğu, tercih sırasıyla (kulüp başına tek satır; üst sıradaki bulunursa o yazılır):
 * - `toplam-yukumluluk`: bilançodaki toplam yükümlülük (transfer taksitleri ve işletme borçları dahil),
 * - `brut-borc`: hesaplardaki borçların brüt toplamı (krediler ve ortak/yönetici borçları; ülkeye göre transfer borçları da),
 * - `aciklanan-toplam-borc`: kulübün genel kurulunda ya da yönetimince açıklanan toplam,
 * - `finansal-borc`: yalnız faizli mali borç.
 * Kulübün üst şirketinin borcu kulübe yazılmaz.
 */
export const TANIMLAR = new Set(['toplam-yukumluluk', 'brut-borc', 'aciklanan-toplam-borc', 'finansal-borc']);
const TARIH = /^\d{4}-\d{2}-\d{2}$/;

/** Kaydın avro tutarı (tam sayı). `birim` avro değilse `kur` (1 avro kaç birim) zorunludur. Geçersizse null. */
export function avro(kayit) {
  const { tutar, birim = 'EUR', kur } = kayit;
  if (!Number.isFinite(tutar) || tutar <= 0) return null;
  if (birim === 'EUR') return kur === undefined ? Math.round(tutar) : null;
  if (!Number.isFinite(kur) || kur <= 0) return null;
  return Math.round(tutar / kur);
}

/**
 * Veri dosyasını pakete işler. Dosya tek doğrudur: dosyada olmayan kulübün borcu ve kullanılmayan `borc-` kaynakları
 * paketten çıkar. Bir hata varsa paket değişmez. Dönen: hatalar ve kulüp başına satırlar.
 */
export function borcIsle(pack, veri) {
  const hatalar = [];
  const satirlar = [];
  const kulupler = new Map(packClubs(pack).map((c) => [c.key, c.team]));
  const kaynaklar = new Map();
  for (const k of veri.kaynaklar ?? []) {
    if (typeof k.id !== 'string' || !k.id.startsWith(KAYNAK_ONEKI)) hatalar.push(`kaynak ${k.id}: kimlik "${KAYNAK_ONEKI}" ile başlamalı`);
    else if (kaynaklar.has(k.id)) hatalar.push(`kaynak ${k.id}: iki kez yazılmış`);
    else kaynaklar.set(k.id, k);
  }
  const gorulen = new Set();
  const kullanilan = new Set();
  for (const k of veri.kulupler ?? []) {
    const team = kulupler.get(k.kulup);
    const tutar = avro(k);
    if (!team) hatalar.push(`${k.kulup}: pakette böyle bir kulüp yok`);
    else if (team.short !== k.kisa) hatalar.push(`${k.kulup}: kısa ad tutmuyor (paket sırası değişmiş olabilir)`);
    else if (gorulen.has(k.kulup)) hatalar.push(`${k.kulup}: iki kez yazılmış`);
    else if (tutar === null) hatalar.push(`${k.kulup}: tutar, birim ya da kur geçersiz`);
    else if (k.avro !== tutar) hatalar.push(`${k.kulup}: avro alanı tutarla tutmuyor (${k.avro}, beklenen ${tutar})`);
    else if (!TANIMLAR.has(k.tanim)) hatalar.push(`${k.kulup}: tanım kodu bilinmiyor (${k.tanim})`);
    else if (typeof k.donem !== 'string' || !TARIH.test(k.donem)) hatalar.push(`${k.kulup}: dönem tarihi YYYY-AA-GG olmalı`);
    else if (!kaynaklar.has(k.kaynak)) hatalar.push(`${k.kulup}: kaynak listede yok (${k.kaynak})`);
    else {
      satirlar.push({ kulup: k.kulup, kisa: k.kisa, eski: team.debt?.amount ?? 0, yeni: tutar, debt: { amount: tutar, src: k.kaynak, date: k.donem } });
      kullanilan.add(k.kaynak);
    }
    gorulen.add(k.kulup);
  }
  for (const id of kaynaklar.keys()) if (!kullanilan.has(id)) hatalar.push(`kaynak ${id}: hiçbir kulüpte kullanılmıyor`);
  if (hatalar.length > 0) return { hatalar, satirlar };
  for (const [key, team] of kulupler) {
    if (team.debt !== undefined && !gorulen.has(key)) satirlar.push({ kulup: key, kisa: team.short, eski: team.debt.amount, yeni: 0 });
    delete team.debt;
  }
  for (const s of satirlar) if (s.debt) kulupler.get(s.kulup).debt = s.debt;
  pack.sources = [...(pack.sources ?? []).filter((s) => !s.id.startsWith(KAYNAK_ONEKI)), ...kaynaklar.values()];
  return { hatalar, satirlar };
}
