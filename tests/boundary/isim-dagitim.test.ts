/**
 * Dağıtım ayrımı (V4.1 / MOTOR-İSİM): yerel "gerçek isimler" paketi yalnızca kullanıcının kendi cihazındadır; depoda, web
 * derlemesinde (`dist/`), Android paketinde ya da herhangi bir kaynak dosyada bulunmaz. Yükleyici geneldir, veri taşımaz.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { NAME_PACK_MAX_BYTES } from '../../src/engine/names/namePack';

const root = join(__dirname, '../..');
const PACK_FILE = 'gercek-isimler';
/** Yerel veri paketinin anahtarları: "h" + 16 onaltılık hane (oyuncu), "k" + 16 hane (kulüp). Gömülü bir paket bunlardan çok içerir. */
const KEY_PATTERN = /"[hk][0-9a-f]{16}"/g;
const SKIP = new Set(['node_modules', '.git', 'build', '.gradle', 'intermediates', 'outputs']);

function walk(dir: string, out: string[] = []): string[] {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(entry.name)) continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) walk(path, out);
    else out.push(path);
  }
  return out;
}

const SCANNED = ['src', 'public', 'index.html', 'capacitor.config.ts', 'android/app/src', 'dist'];

function files(): string[] {
  const out: string[] = [];
  for (const entry of SCANNED) {
    const path = join(root, entry);
    if (!existsSync(path)) continue;
    if (statSync(path).isDirectory()) walk(path, out);
    else out.push(path);
  }
  return out;
}

describe('isim paketi dağıtım ayrımı', () => {
  it('kaynak, public, Android kaynakları ve (varsa) dist içinde paket dosyası ya da gömülü paket yok', () => {
    const offenders: string[] = [];
    for (const file of files()) {
      const rel = relative(root, file);
      if (rel.includes(PACK_FILE)) offenders.push(`${rel}: dosya adı`);
      if (/\.(png|jpg|jpeg|webp|ico|woff2?|ttf|apk|so|jar)$/i.test(file)) continue;
      const text = readFileSync(file, 'utf8');
      if (text.includes(`${PACK_FILE}.json`)) offenders.push(`${rel}: dosya adı anılıyor`);
      const hits = text.match(KEY_PATTERN);
      if (hits && hits.length >= 5) offenders.push(`${rel}: ${hits.length} paket anahtarı`);
    }
    expect(offenders).toEqual([]);
  });

  it('yerel veri klasörü Git dışıdır ve izlenen dosya içermez', () => {
    const ignore = readFileSync(join(root, '.gitignore'), 'utf8').split(/\r?\n/);
    expect(ignore).toContain('veri-yerel/');
    const tracked = execFileSync('git', ['ls-files', 'veri-yerel'], { cwd: root, encoding: 'utf8' }).trim();
    expect(tracked).toBe('');
  });

  it('uydurma test paketi üretici uygulama paketine girmez (varsa dist denetlenir)', () => {
    const dist = join(root, 'dist');
    if (!existsSync(dist)) return;
    const bundled = walk(dist).filter((f) => /\.(js|html|json|webmanifest)$/.test(f)).filter((f) => readFileSync(f, 'utf8').includes('uydurma-test'));
    expect(bundled.map((f) => relative(root, f))).toEqual([]);
  });

  it('arayüzdeki dosya boyutu sınırı (MB) motorun bayt sınırıyla aynı', () => {
    const ui = readFileSync(join(root, 'src/app/ui/NamePackBox.tsx'), 'utf8');
    const mb = Number(/export const NAME_PACK_MAX_MB = (\d+);/.exec(ui)?.[1]);
    expect(mb * 1024 * 1024).toBe(NAME_PACK_MAX_BYTES);
  });
});
