// Paket okuma/yazma yardımcıları. `defaultPack.ts` düz JSON gövdelidir (bir boşluk girinti); gövde JSON olarak okunur.
// Paket anahtarları (`packKeys`) motorun kendi işlevinden gelir: motor TypeScript olduğundan `jiti` ile içe aktarılır
// (geliştirme bağımlılıklarında kurulu gelir). Bu modül paketi DEĞİŞTİRMEZ; yazma yalnız `--yaz` ile açıkça istenir.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { HatHatasi, KOK } from './ortak.mjs';

export const PAKET_YOLU = join(KOK, 'src', 'engine', 'datapack', 'defaultPack.ts');
const BASLIK = 'export const DEFAULT_PACK: DataPack = ';

export function paketMetni(yol = PAKET_YOLU) {
  const s = readFileSync(yol, 'utf8');
  const a = s.indexOf(BASLIK);
  if (a < 0) throw new HatHatasi(`Paket başlığı bulunamadı: ${yol}`);
  const b = s.lastIndexOf('};') + 1;
  return { s, a: a + BASLIK.length, b };
}

export function paketOku(yol = PAKET_YOLU) {
  const { s, a, b } = paketMetni(yol);
  return JSON.parse(s.slice(a, b));
}

export function paketYaz(paket, yol = PAKET_YOLU) {
  const { s, a, b } = paketMetni(yol);
  writeFileSync(yol, s.slice(0, a) + JSON.stringify(paket, null, 1) + s.slice(b));
}

/** Motorun `packKeys` işlevi (jiti ile). */
export async function anahtarlari(paket) {
  let createJiti;
  try {
    ({ createJiti } = await import('jiti'));
  } catch {
    throw new HatHatasi('`jiti` bulunamadı. Depo kökünde `npm install` çalıştırın (jiti geliştirme araçlarıyla gelir).');
  }
  const jiti = createJiti(pathToFileURL(join(KOK, 'scripts', 'profil', 'profil.mjs')).href, { interopDefault: true });
  const sema = await jiti.import(join(KOK, 'src', 'engine', 'datapack', 'schema.ts'));
  return sema.packKeys(paket);
}

/** Paketteki (yerleşik) oyuncuları dolaşır: [{p, takim, ulke, hafif}] */
export function oyuncular(paket) {
  const out = [];
  for (const u of paket.nations) {
    for (const lig of u.leagues) for (const t of lig.teams ?? []) for (const p of t.players ?? []) out.push({ p, takim: t.name, ulke: u.code, hafif: false });
    for (const t of u.light?.teams ?? []) for (const p of t.players ?? []) out.push({ p, takim: t.name, ulke: u.code, hafif: true });
  }
  return out;
}
