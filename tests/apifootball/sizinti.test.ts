/** Koruma: API-Football anahtarı/adresi oyunun kaynağına, Android paketine ya da yayımlanan dosyalara sızmaz. */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const KOK = resolve(__dirname, '../..');
const YASAK = ['API_FOOTBALL_KEY', 'x-apisports-key', 'api-sports.io'];
const ATLA = new Set(['node_modules', '.gradle', 'build', '.git', 'dist']);
const IKILI = /\.(png|jpe?g|gif|webp|ico|woff2?|ttf|otf|apk|aab|jar|so|keystore|jks|zip|gz|bin|mp3|ogg|wav|webm|mp4)$/i;

function gez(yol: string, bulunan: string[]): void {
  const st = statSync(yol);
  if (st.isDirectory()) {
    for (const f of readdirSync(yol)) if (!ATLA.has(f)) gez(join(yol, f), bulunan);
    return;
  }
  if (IKILI.test(yol) || st.size > 3_000_000) return;
  const metin = readFileSync(yol, 'utf8').toLowerCase();
  for (const y of YASAK) if (metin.includes(y.toLowerCase())) bulunan.push(`${yol.slice(KOK.length + 1)} → ${y}`);
}

describe('API-Football sızıntı koruması', () => {
  it('src/, android/, public/ ve index.html içinde anahtar adı, başlık adı ya da API adresi geçmez', () => {
    const bulunan: string[] = [];
    for (const d of ['src', 'android', 'public', 'index.html']) {
      const p = join(KOK, d);
      if (existsSync(p)) gez(p, bulunan);
    }
    expect(bulunan).toEqual([]);
  });

  it('src/ araç dosyalarını içe aktarmaz', () => {
    const bulunan: string[] = [];
    const tara = (d: string) => {
      for (const f of readdirSync(d)) {
        const p = join(d, f);
        if (statSync(p).isDirectory()) tara(p);
        else if (/\.(ts|tsx)$/.test(f) && readFileSync(p, 'utf8').includes('scripts/apifootball')) bulunan.push(p);
      }
    };
    tara(join(KOK, 'src'));
    expect(bulunan).toEqual([]);
  });

  it('veri-ham/ .gitignore içindedir', () => {
    expect(readFileSync(join(KOK, '.gitignore'), 'utf8').split('\n').map((s) => s.trim())).toContain('veri-ham/');
  });

  it('araç kaynak dosyalarında gömülü gerçek anahtar benzeri değer yoktur', () => {
    const bulunan: string[] = [];
    const tara = (k: string) => {
      for (const f of readdirSync(k)) {
        const p = join(k, f);
        if (statSync(p).isDirectory()) tara(p);
        else if (/[a-f0-9]{32}/.test(readFileSync(p, 'utf8'))) bulunan.push(p);
      }
    };
    tara(join(KOK, 'scripts/apifootball'));
    expect(bulunan).toEqual([]);
  });
});
