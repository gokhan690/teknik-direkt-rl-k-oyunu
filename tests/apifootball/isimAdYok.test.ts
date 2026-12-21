/**
 * V8.1 gerçek isim: AD GÖSTERMEYEN menüler (1 bağlantı, 4/5 indirme planı, 6 durum, 15 lig türleri, 18 CA/PA dağılımı, mükerrer/doluluk özetleri) gerçekten kurgusal paket adı
 * (oyuncu/kulüp) basmıyor: sentetik oyun paketi + sentetik isim paketiyle çıktıları taranır. Böylece gerçek isim modunda "kurgusal ad ana gösterim" riski yoktur.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { yukle } from './araclar';
import { icerir, isimOrtamiKur, type IsimOrtami } from './isimOrtam';

 
let o: IsimOrtami;
let kurgusalAdlar: string[];

beforeAll(async () => {
  o = await isimOrtamiKur();
  const adlar: string[] = [];
  for (const n of o.dok.nations) for (const l of n.leagues) for (const c of l.clubs) { adlar.push(c.name); for (const p of c.players) adlar.push(`${p.first} ${p.last}`, p.last); }
  kurgusalAdlar = [...new Set(adlar)];
}, 240_000);

const temiz = (metin: string, ne: string) => { for (const a of kurgusalAdlar) expect(icerir(metin, a), `${ne}: "${a}" geçiyor`).toBe(false); };
const klasorMetni = (k: string, uzanti: RegExp): string => {
  const out: string[] = [];
  const gez = (d: string) => { for (const e of readdirSync(d, { withFileTypes: true })) { const p = join(d, e.name); if (e.isDirectory()) gez(p); else if (uzanti.test(e.name)) out.push(readFileSync(p, 'utf8')); } };
  gez(k);
  return out.join('\n');
};

describe('ad göstermeyen menüler', () => {
  it('menü 6 durum, menü 4/5 plan (tam indirme), menü 15 lig türleri planı: kurgusal ad yok', async () => {
    const C = await yukle('calistir');
    const T = await yukle('tahmin');
    const L = await yukle('lig-turleri');
    temiz(C.durumMetni(C.durumOzeti({ env: o.envGercek })), 'menü 6 durum');
    temiz(T.planMetni(T.planOlustur({ env: o.envGercek, mod: 'tam' })), 'menü 4 plan');
    temiz(T.planMetni(T.planOlustur({ env: o.envGercek, mod: 'pilot' })), 'menü 3 plan');
    temiz(T.planMetni(T.planOlustur({ env: o.envGercek, mod: 'dogrula' })), 'menü 2 plan');
    temiz(L.ligTurleriPlanMetni(o.envGercek), 'menü 15');
  });
  it('menü 18 CA/PA dağılımı (terminal + CSV + TXT) ve mükerrer/doluluk özetleri: kurgusal ad yok', async () => {
    const D = await yukle('ca-pa-dagilim');
    const r = D.caPaDagilimYaz({ env: o.envGercek });
    temiz(r.metin, 'menü 18 terminal');
    temiz(readFileSync(r.csv, 'utf8'), 'menü 18 csv');
    temiz(readFileSync(r.txt, 'utf8'), 'menü 18 txt');
    const M = await yukle('mukerrer-kos');
    temiz(M.mukerrerKos({ env: o.envGercek }).metin, 'mükerrer özeti');
    const Cikti = await yukle('cikti');
    const dl = Cikti.dolulukOlc({ env: o.envGercek });
    const Dl = await yukle('doluluk');
    temiz(Dl.dolulukMetni(dl), 'doluluk');
    temiz(klasorMetni(o.klasor, /^(doluluk|mukerrer-denetim)\.(json|md|csv)$/), 'doluluk/mükerrer dosyaları');
  });
  it('menü 1 bağlantı testi, probe ve ortak yardımcı modüller: oyun paketi dökümünü (kurgusal ad kaynağı) hiç okumaz', () => {
    for (const f of ['baglanti.mjs', 'probe.mjs', 'lig-turleri.mjs', 'kadro-durumu.mjs', 'pilot-hedef.mjs', 'sapma.mjs', 'doluluk.mjs']) {
      const kaynak = readFileSync(join(new URL('../../scripts/apifootball/', import.meta.url).pathname, f), 'utf8');
      expect(kaynak, f).not.toMatch(/oyun-paketi\.json/);
      expect(kaynak, f).not.toMatch(/\.nations\b/);
    }
  });
});
