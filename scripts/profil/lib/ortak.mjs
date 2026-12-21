// Profil hattı ortak yardımcıları: ham veri klasörü, sözlük, atomik yazma. Depoda gerçek ad tutulmaz; adlı her dosya
// yalnız ham veri klasöründe (`veri-ham/profil/`, Git dışı) yaşar.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const KOK = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
export const HAT_DIZINI = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const KURAL_SURUMU = 1;
/** Hattın tarihleme alanı: çıktıdaki `date` bu değerdir (verilmezse bugünün tarihi). */
export const bugun = () => new Date().toISOString().slice(0, 10);

export class HatHatasi extends Error {
  constructor(mesaj, kod = 2) {
    super(mesaj);
    this.name = 'HatHatasi';
    this.kod = kod;
  }
}

/**
 * Ham veri klasörü: `PROFIL_HAM` ortam değişkeni ya da `<depo>/veri-ham/profil`. Klasör yoksa anlaşılır bir hata verilir;
 * hat klasörü kendiliğinden OLUŞTURMAZ (yanlış yere ham veri yazmamak için). `--olustur` bayrağı ilk kurulumda açıkça yaratır.
 */
export function hamDizin({ olustur = false } = {}) {
  const d = process.env.PROFIL_HAM ? resolve(process.env.PROFIL_HAM) : join(KOK, 'veri-ham', 'profil');
  if (!existsSync(d)) {
    if (olustur) {
      mkdirSync(d, { recursive: true });
      return d;
    }
    throw new HatHatasi(
      `Ham veri klasörü yok: ${d}\n` +
        'Bu klasör Git dışıdır ve gerçek isimli ham kaynakları taşır. İlk kurulumda şunu çalıştırın:\n' +
        '  node scripts/profil/profil.mjs hazirla\n' +
        'ya da başka bir yer için PROFIL_HAM ortam değişkenini ayarlayın.',
    );
  }
  return d;
}

export const jsonOku = (yol) => JSON.parse(readFileSync(yol, 'utf8'));
export function jsonYaz(yol, v, girinti = 0) {
  mkdirSync(dirname(yol), { recursive: true });
  writeFileSync(`${yol}.tmp`, JSON.stringify(v, null, girinti) + '\n');
  renameSync(`${yol}.tmp`, yol);
}
export function jsonlOku(yol) {
  return readFileSync(yol, 'utf8').split('\n').filter((s) => s.trim() !== '').map((s) => JSON.parse(s));
}
export function jsonlYaz(yol, satirlar) {
  mkdirSync(dirname(yol), { recursive: true });
  writeFileSync(`${yol}.tmp`, satirlar.map((s) => JSON.stringify(s)).join('\n') + '\n');
  renameSync(`${yol}.tmp`, yol);
}

export const sozluk = () => jsonOku(join(HAT_DIZINI, 'kurallar', 'oyun-sozlugu.v1.json'));
export const sha256 = (s) => createHash('sha256').update(s, 'utf8').digest('hex');

/** Paket anahtarının parmak izi: ad içermez, geri çevrilemez; paket yazıcı aynı işlevle anahtardan eşleştirir. */
export const parmakIzi = (paketAnahtari) => sha256(`profil-v1|${paketAnahtari}`).slice(0, 24);

export const kumeKes = (a, b) => a.filter((x) => b.includes(x));
