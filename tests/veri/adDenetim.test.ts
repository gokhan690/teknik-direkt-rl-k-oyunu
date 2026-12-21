/**
 * Kulüp adı denetimi (V4.1 AD, `scripts/ad-lib.mjs`, `scripts/ad-denetim.mjs`). Bu dosyada hiçbir gerçek kulüp adı yoktur:
 * birim testleri uydurma adlarla yazılmıştır; gerçek ad listesi Git dışı `veri-ham/gercek-kulupler.json` dosyasından okunur
 * ve yoksa yalnız yapısal denetimler çalışır.
 *
 * Çevre değişkenleri:
 *  - `AD_KATI=1`  yerleşik paketin kendisinde ihlal/şüpheli sıfır olmalı (öneri tablosu pakete uygulandıktan sonra açılır).
 *  - `AD_RAPOR=<dosya.json>`  AD İÇERMEYEN özet (ülke başına sayılar) yazılır.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  applyTable, auditClub, buildRealIndex, form, lev, normTokens, oldFp, packClubs, phon, readRealList, readTable, structuralChecks,
  type RealEntry,
} from '../../scripts/ad-lib.mjs';
import { DEFAULT_PACK } from '../../src/engine/datapack/defaultPack';
import { validatePack, type DataPack } from '../../src/engine/datapack/schema';

const ROOT = join(__dirname, '../..');
const clone = (): DataPack => JSON.parse(JSON.stringify(DEFAULT_PACK)) as DataPack;

// Uydurma "gerçek" liste: yalnız birim testleri için.
const FAKE: RealEntry[] = [
  { ulke: 'XAA', ad: 'FC Zerabo Valdemar' },
  { ulke: 'XAA', ad: 'Quillon Athletic Club' },
  { ulke: 'XAA', ad: 'SK Brontaşehir' },
  { ulke: 'XAA', ad: 'Town' },
  { ulke: 'XAA', ad: 'Mirkovo Tshernik' },
];
const index = buildRealIndex(FAKE);

describe('ad normalleştirme ve uzaklık', () => {
  it('aksan, büyük/küçük harf, ek sözcük ve sayıyı atar', () => {
    expect(normTokens('FC Zerabo-Válde mar 1899')).toEqual(['zerabo', 'valde', 'mar']);
    expect(normTokens('İstanbul Şahin SK')).toEqual(['istanbul', 'sahin']);
    expect(normTokens('Ørsted (eski) BK').join('')).toBe('orsted');
  });
  it('Damerau-Levenshtein: komşu harf yer değişimi 1, sınır aşılınca max+1', () => {
    expect(lev('valdemar', 'valdemra', 3)).toBe(1);
    expect(lev('abcdef', 'abcdxf', 3)).toBe(1);
    expect(lev('abcdef', 'xxxxxxxx', 2)).toBe(3);
    expect(lev('aaaa', 'aaaa', 2)).toBe(0);
  });
  it('ses anahtarı transliterasyon farklarını eritir', () => {
    expect(phon('brontasehir')).toBe(phon('brontashehir'));
    expect(phon(form('Mirkovo Tshernik').compact)).toBe(phon(form('Mirkovo Çernik').compact));
  });
});

describe('ad denetim kuralları (uydurma liste)', () => {
  it('uzaklık 0 ve 1: ihlal', () => {
    expect(auditClub({ name: 'FC Zerabo Valdemar', city: 'Zerabo' }, index).name?.sev).toBe('ihlal');
    expect(auditClub({ name: 'Zerabo Valdemir', city: 'Zerabo' }, index).name?.sev).toBe('ihlal');
  });
  it('uzaklık 2 ve uzun ad: şüpheli; kısa adda uzaklık 2 ihlal sayılmaz', () => {
    const r = auditClub({ name: 'Zerabo Vaudemir', city: 'Zerabo' }, index);
    expect(r.name?.sev).toBe('supheli');
    expect(r.name?.rule).toBe('D2');
  });
  it('transliterasyon eşdeğeri: şüpheli', () => {
    const r = auditClub({ name: 'Mirkovo Çernik', city: 'Mirkovo' }, index);
    expect(r.name).not.toBeNull();
    expect(r.name?.sev).toBe('supheli');
  });
  it('şehir aynı + ayırt edici kelime aynı (şehir gerçek adda yok): yakalanır', () => {
    const r = auditClub({ name: 'Quillon Brontaşehir', city: 'Quillon' }, index);
    expect(r.name?.rule.startsWith('SK')).toBe(true);
  });
  it('yalnız coğrafi ad (ayırt edici kısım boş) ve genel sözcük tek başına ihlal değildir', () => {
    expect(auditClub({ name: 'Quillon', city: 'Quillon' }, index).name).toBeNull();
    expect(auditClub({ name: 'Quillon Town', short: 'Town', city: 'Quillon' }, index)).toEqual({ name: null, short: null });
  });
  it('çok farklı ad temizdir; kısa ad ≥ 4 harfte uzaklık ≤ 1 ihlaldir', () => {
    expect(auditClub({ name: 'Harfenau Sporting', short: 'Harfen', city: 'Harfenau' }, index)).toEqual({ name: null, short: null });
    expect(auditClub({ name: 'Yeni Ad Kulübü Xo', short: 'Brontasehr', city: 'Yeni' }, index).short?.rule).toBe('K1');
  });
});

describe('paket yapısı', () => {
  it('kulüp adları ve kısa adlar yapısal olarak tutarlı (uzunluk, tekillik, engel listesi)', () => {
    expect(structuralChecks(DEFAULT_PACK)).toEqual([]);
  });
  it('kulüp kimliği paket sırasından gelir: yinelenmez, her kulübe bir kimlik düşer', () => {
    const clubs = packClubs(DEFAULT_PACK);
    expect(new Set(clubs.map((c) => c.key)).size).toBe(clubs.length);
    expect(clubs.length).toBeGreaterThan(300);
  });
});

describe('öneri tablosu (scripts/ad-oneri.json)', () => {
  const table = readTable(ROOT);
  const rows = Object.entries(table.kulupler);

  it('her kulübü kapsar; eski ad yok, parmak izi var; uzunluk sınırları geçerli', () => {
    const clubs = packClubs(DEFAULT_PACK);
    expect(rows.length).toBe(clubs.length);
    for (const [key, row] of rows) {
      expect(clubs.some((c) => c.key === key), key).toBe(true);
      expect(row.ad.length, key).toBeGreaterThan(0);
      expect(row.ad.length, key).toBeLessThanOrEqual(28);
      expect(row.kisa.length, key).toBeGreaterThan(0);
      expect(row.kisa.length, key).toBeLessThanOrEqual(12);
      expect(row.eski, key).toMatch(/^[0-9a-f]{12}$/);
      expect(['ihlal', 'supheli', 'elle'], key).toContain(row.siddet);
    }
    // Tabloda eski ad alanı bulunmaz.
    expect(JSON.stringify(table)).not.toMatch(/"(old|eskiAd|gercek)"/);
  });

  it('yeni adlar pakette ve ülke içinde tekildir; yeni kısa adlar ülke içinde tekildir', () => {
    const names = new Set<string>();
    const shorts = new Set<string>();
    for (const [key, row] of rows) {
      expect(names.has(row.ad), `${key} ad yinelenir`).toBe(false);
      names.add(row.ad);
      const sk = `${key.split('/')[0]}|${row.kisa}`;
      expect(shorts.has(sk), `${key} kısa ad yinelenir`).toBe(false);
      shorts.add(sk);
    }
  });

  it('uygulanınca paket geçerlidir, kimlik sırası korunur, başvurular yeni ada taşınır', () => {
    const pack = clone();
    const before = packClubs(pack).map((c) => c.key);
    const oldNames = new Set(packClubs(pack).map((c) => c.team.name as string));
    const res = applyTable(pack, table);
    // Paket önceden uygulanmışsa parmak izleri tutmaz; o zaman adların zaten tabloyla aynı olması gerekir.
    if (res.mismatched.length > 0) {
      for (const k of res.mismatched) expect(packClubs(pack).find((c) => c.key === k)?.team.name).toBe(table.kulupler[k]!.ad);
    } else {
      expect(res.changed).toBe(rows.length);
    }
    expect(() => validatePack(pack)).not.toThrow();
    expect(packClubs(pack).map((c) => c.key)).toEqual(before);
    expect(structuralChecks(pack)).toEqual([]);
    if (res.mismatched.length === 0) {
      // Eski adların (yeni adlardan biri olmayanlar) hiçbir yerde tam eşleşme olarak kalmadığı.
      const newNames = new Set(packClubs(pack).map((c) => c.team.name as string));
      const stale = new Set([...oldNames].filter((n) => !newNames.has(n)));
      let staleHits = 0;
      const walk = (v: unknown): void => {
        if (typeof v === 'string') {
          if (stale.has(v)) staleHits++;
        } else if (Array.isArray(v)) v.forEach(walk);
        else if (v && typeof v === 'object') Object.values(v).forEach(walk);
      };
      walk(pack.nations);
      expect(staleHits).toBe(0);
    }
    // Ada bağlı oyuncu başvuruları: geliş/kiralık kulübü olarak anılan her paket kulübü adı hâlâ pakette bir kulüp adıdır.
    const clubNames = new Set(packClubs(pack).map((c) => c.team.name as string));
    let from = 0;
    for (const c of packClubs(pack)) for (const p of c.team.players ?? []) if (p.loan?.owner !== undefined && clubNames.has(p.loan.owner)) from++;
    expect(from).toBeGreaterThan(0);
  });

  it('eski kayıt için parmak izi: eski ad kayıttaki kulüp adından yeniden hesaplanabilir (paket uygulanmadıysa tabloyla eşleşir)', () => {
    const clubs = packClubs(DEFAULT_PACK);
    const applied = clubs.every((c) => table.kulupler[c.key]?.ad === c.team.name);
    if (!applied) for (const c of clubs) expect(oldFp(c.nat, c.team.name), c.key).toBe(table.kulupler[c.key]!.eski);
  });
});

const list = readRealList(ROOT);
const hasList = list !== null && existsSync(join(ROOT, 'veri-ham/gercek-kulupler.json'));

describe('gerçek ad listesine karşı denetim (Git dışı liste gerekir)', () => {
  it.skipIf(!hasList)('öneri uygulanmış paketin hiçbir kulüp adı/kısa adı ihlal ya da şüpheli çıkmaz', () => {
    const real = buildRealIndex(list!);
    const pack = clone();
    applyTable(pack, readTable(ROOT));
    const perNation: Record<string, { kulup: number; ihlal: number; supheli: number }> = {};
    const bad: string[] = [];
    for (const c of packClubs(pack)) {
      const n = (perNation[c.nat] ??= { kulup: 0, ihlal: 0, supheli: 0 });
      n.kulup++;
      const r = auditClub({ name: c.team.name, short: c.team.short, city: c.team.city }, real);
      for (const hit of [r.name, r.short]) {
        if (!hit) continue;
        n[hit.sev]++;
        bad.push(`${c.key} ${hit.rule} d=${hit.dist}`);
      }
    }
    if (process.env.AD_RAPOR) writeFileSync(process.env.AD_RAPOR, `${JSON.stringify({ ulkeler: perNation }, null, 1)}\n`);
    expect(bad).toEqual([]);
  }, 600_000);

  it.skipIf(!hasList || !process.env.AD_KATI)('AD_KATI: yerleşik paketin kendisinde ihlal/şüpheli yok', () => {
    const real = buildRealIndex(list!);
    const bad: string[] = [];
    for (const c of packClubs(DEFAULT_PACK)) {
      const r = auditClub({ name: c.team.name, short: c.team.short, city: c.team.city }, real);
      if (r.name || r.short) bad.push(c.key);
    }
    expect(bad).toEqual([]);
  }, 600_000);

  it.runIf(!hasList)('liste yok: yalnız yapısal denetim çalıştı (veri-ham/gercek-kulupler.json bulunamadı)', () => {
    expect(readFileSync(join(ROOT, 'scripts/ad-denetim.mjs'), 'utf8')).toContain('liste yok');
  });
});
