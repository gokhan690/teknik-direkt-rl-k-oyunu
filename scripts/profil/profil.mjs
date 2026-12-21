#!/usr/bin/env node
/**
 * Oyuncu oyun-tarzı profili hattı (V4.1 VT). Adımlar (ayrıntı: scripts/profil/README.md):
 *   1) kaynak-listesi + indir   → izinli ansiklopedi/Vikiveri uçlarından ham veri (genel User-Agent, hız sınırı, önbellek)
 *   2) kanit                    → "oyun tarzı" bölümlerini düz metne çevirir (kanıt cümleleri sınıflama sırasında çıkarılır)
 *   3) esle                     → paket oyuncusu ↔ kaynak kaydı (doğum tarihi + kulüp + kimlik; adaşlar birleştirilmez)
 *   4) siniflandir              → kural tabanlı sınıflama (kurallar/siniflandirma.v1.json) VEYA model okuma (model-girdi/-dogrula/-birlestir)
 *   5) guven                    → (4 ile birlikte) kaynak sayısı + ifade açıklığı + güncellik → yüksek/orta
 *   6) cikti, uygula            → ad İÇERMEYEN nötr çıktı (parmak izi) ve pakete (kuru koşu) uygulama
 * Ad içeren her dosya yalnız Git dışı `veri-ham/profil/` altındadır (PROFIL_HAM ile değiştirilebilir). Klasör yoksa hat anlaşılır
 * bir hatayla durur; `hazirla` komutu klasörü açıkça oluşturur.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { sayac } from './lib/ag.mjs';
import { okurBirlestir, okurDogrula } from './lib/birlestir.mjs';
import { ciktiKaydi, KAYNAK_ID, paketUygula } from './lib/cikti.mjs';
import { esle } from './lib/esle.mjs';
import { kaynakSatirlari } from './lib/metin.mjs';
import { HAT_DIZINI, HatHatasi, bugun, hamDizin, jsonOku, jsonYaz, jsonlOku, jsonlYaz } from './lib/ortak.mjs';
import { anahtarlari, oyuncular, paketOku, paketYaz } from './lib/paket.mjs';
import { siniflandir } from './lib/siniflandir.mjs';
import { ogeler, kimlikler, metinler, sayfaOku } from './lib/viki.mjs';

const POS_VARSAYILAN = { G: 'GK', D: 'DC', M: 'MC', F: 'ST' };

function bayraklar(argv) {
  const f = {};
  const poz = [];
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith('--')) {
      const ad = argv[i].slice(2);
      const sonraki = argv[i + 1];
      if (sonraki === undefined || sonraki.startsWith('--')) f[ad] = true;
      else { f[ad] = sonraki; i++; }
    } else poz.push(argv[i]);
  }
  return { f, poz };
}

const KOMUTLAR = {
  async hazirla() {
    const d = hamDizin({ olustur: true });
    for (const a of ['model/in', 'model/out', 'cikti']) mkdirSync(join(d, a), { recursive: true });
    console.log(`Ham veri klasörü hazır: ${d}\nBu klasör Git dışıdır; gerçek isimli ham kaynakları taşır, depoya KOYMAYIN.`);
  },

  async 'kaynak-listesi'({ f }) {
    const ham = hamDizin();
    const paket = paketOku();
    const anahtar = await anahtarlari(paket);
    const sinir = f.sinir ? Number(f.sinir) : Infinity;
    const yalniz = f.anahtarlar ? new Set(readFileSync(f.anahtarlar, 'utf8').split('\n').map((s) => s.trim()).filter(Boolean)) : null;
    const satir = [];
    for (const { p, takim } of oyuncular(paket)) {
      const key = anahtar.get(p);
      if (!key || p.wiki === undefined) continue;
      if (yalniz && !yalniz.has(key)) continue;
      if (satir.length >= sinir) break;
      satir.push({ key, wiki: p.wiki, born: p.born ?? null, bd: p.bd ?? null, club: takim, pos: p.p ?? POS_VARSAYILAN[p.pos] ?? 'MC' });
    }
    jsonlYaz(join(ham, 'kaynak-listesi.jsonl'), satir);
    console.log(`Kaynak listesi: ${satir.length} oyuncu → kaynak-listesi.jsonl (ham klasör)`);
  },

  async indir({ f }) {
    const ham = hamDizin();
    const liste = jsonlOku(join(ham, 'kaynak-listesi.jsonl'));
    const sec = f.aralik ? { aralikMs: Number(f.aralik) } : {};
    const kim = await kimlikler(ham, liste.map((x) => x.wiki), sec);
    const baglar = Object.fromEntries(liste.filter((x) => kim.has(x.wiki)).map((x) => [x.key, kim.get(x.wiki)]));
    const og = await ogeler(ham, Object.values(baglar), sec);
    jsonYaz(join(ham, 'kimlik-baglari.json'), baglar);
    jsonYaz(join(ham, 'ogeler.json'), Object.fromEntries(og));
    const diller = {};
    for (const o of og.values()) for (const [d, t] of Object.entries(o.sites)) (diller[d] ??= []).push(t);
    for (const [dil, basliklar] of Object.entries(diller)) await metinler(ham, dil, basliklar, sec);
    console.log(`İndirildi: ${liste.length} oyuncu, ${Object.keys(baglar).length} kimlik bağı, ${og.size} kayıt; istek ${sayac.istek} (önbellekten ${sayac.onbellek}, 429: ${sayac.r429})`);
  },

  async esle() {
    const ham = hamDizin();
    const liste = jsonlOku(join(ham, 'kaynak-listesi.jsonl'));
    const baglar = new Map(Object.entries(jsonOku(join(ham, 'kimlik-baglari.json'))));
    const og = new Map(Object.entries(jsonOku(join(ham, 'ogeler.json'))));
    const { kabul, red } = esle(liste, baglar, og);
    jsonYaz(join(ham, 'esleme.json'), { kabul: Object.fromEntries(kabul), red: Object.fromEntries(red) });
    const say = {};
    for (const v of kabul.values()) say[v.conf] = (say[v.conf] ?? 0) + 1;
    console.log(`Eşleşen ${kabul.size} (${JSON.stringify(say)}), reddedilen ${red.size}`);
  },

  async kanit() {
    const ham = hamDizin();
    const liste = new Map(jsonlOku(join(ham, 'kaynak-listesi.jsonl')).map((x) => [x.key, x]));
    const esl = jsonOku(join(ham, 'esleme.json')).kabul;
    const og = jsonOku(join(ham, 'ogeler.json'));
    const satir = [];
    for (const [key, e] of Object.entries(esl)) {
      const kaynaklar = [];
      for (const [dil, baslik] of Object.entries(og[e.qid].sites)) kaynaklar.push(...kaynakSatirlari(dil, sayfaOku(ham, dil, baslik)));
      if (kaynaklar.length === 0) continue;
      satir.push({ key, pos: liste.get(key).pos, idConf: e.conf, sources: kaynaklar });
    }
    jsonlYaz(join(ham, 'kaynaklar.jsonl'), satir);
    console.log(`Oyun tarzı metni olan oyuncu: ${satir.length} / ${Object.keys(esl).length}`);
  },

  async siniflandir({ f }) {
    const ham = hamDizin();
    const kurallar = jsonOku(join(HAT_DIZINI, 'kurallar', 'siniflandirma.v1.json'));
    const bugunIso = typeof f.bugun === 'string' ? f.bugun : bugun();
    const sonuc = jsonlOku(join(ham, 'kaynaklar.jsonl')).map((g) => siniflandir(g, kurallar, bugunIso));
    const cikis = sonuc.map((r) => ({ key: r.key, pos: r.pos, habits: r.habits.map((h) => ({ h: h.h, conf: h.conf, readers: 1, src: h.src, neden: h.neden })), arch: r.arch, traits: { plus: [], minus: [] }, flag: r.flag }));
    jsonlYaz(join(ham, 'siniflama.jsonl'), cikis);
    const profilli = cikis.filter((r) => r.habits.length > 0).length;
    console.log(`Kural tabanlı sınıflama: ${cikis.length} oyuncu, ${profilli} profilli, ${cikis.reduce((s, r) => s + r.habits.length, 0)} alışkanlık`);
  },

  async 'model-girdi'({ f }) {
    const ham = hamDizin();
    const parca = f.parca ? Number(f.parca) : 60;
    const girdi = jsonlOku(join(ham, 'kaynaklar.jsonl')).map((g) => ({ key: g.key, pos: g.pos, idConf: g.idConf, sources: g.sources.map(({ lang, revid, heading, text }) => ({ lang, revid, heading, text })) }));
    for (let i = 0; i < girdi.length; i += parca) jsonlYaz(join(ham, 'model', 'in', `b${String(i / parca + 1).padStart(2, '0')}.jsonl`), girdi.slice(i, i + parca));
    console.log(`${Math.ceil(girdi.length / parca)} parça yazıldı (model/in). İstem: ${join(HAT_DIZINI, 'model-okuma', 'ISTEM.md')}; çıktı şeması: model-okuma/cikti-semasi.json`);
  },

  async 'model-dogrula'({ poz }) {
    const ham = hamDizin();
    let kotu = 0;
    for (const n of poz) {
      const ad = `b${String(Number(n)).padStart(2, '0')}.jsonl`;
      const hatalar = okurDogrula(jsonlOku(join(ham, 'model', 'in', ad)), jsonlOku(join(ham, 'model', 'out', ad)));
      if (hatalar.length) { kotu++; console.log(`${ad}: ${hatalar.length} hata`); hatalar.slice(0, 40).forEach((h) => console.log(`  ${h}`)); } else console.log(`${ad}: tamam`);
    }
    if (kotu) process.exitCode = 1;
  },

  async 'model-birlestir'({ f }) {
    const ham = hamDizin();
    // İkinci okur parçaları: `--ikinci b41,b42` ya da `model/ikinci.json` ({"ikinci": ["b41", ...]}); gerisi birinci okurdur.
    const liste = typeof f.ikinci === 'string' ? f.ikinci.split(',') : existsSync(join(ham, 'model', 'ikinci.json')) ? jsonOku(join(ham, 'model', 'ikinci.json')).ikinci : [];
    const ikiSet = new Set(liste.map((x) => `b${String(x).replace(/^b/, '').padStart(2, '0')}`));
    const oku = (dizin, uygun) => {
      const m = new Map();
      for (const ad of existsSync(join(ham, 'model', dizin)) ? jsonlDosyalari(join(ham, 'model', dizin)) : []) {
        if (uygun(ad.replace(/\.jsonl$/, ''))) for (const r of jsonlOku(join(ham, 'model', dizin, ad))) m.set(r.key, r);
      }
      return m;
    };
    const girdi = oku('in', () => true);
    const birinci = oku('out', (ad) => !ikiSet.has(ad));
    const ikinci = oku('out', (ad) => ikiSet.has(ad));
    const { sonuc, sayac: say } = okurBirlestir(girdi, birinci, ikinci);
    jsonlYaz(join(ham, 'siniflama.jsonl'), sonuc);
    console.log(JSON.stringify(say));
  },

  async cikti({ f }) {
    const ham = hamDizin();
    const tarih = typeof f.tarih === 'string' ? f.tarih : bugun();
    const elleAtif = existsSync(join(HAT_DIZINI, 'kurallar', 'elle-atif.v1.json')) ? jsonOku(join(HAT_DIZINI, 'kurallar', 'elle-atif.v1.json')).atiflar : {};
    const kayit = jsonlOku(join(ham, 'siniflama.jsonl')).map((r) => ciktiKaydi(r, { tarih, elleAtif }));
    jsonYaz(join(ham, 'cikti', 'profil-cikti.json'), { surum: 1, kaynak: KAYNAK_ID, tarih, kayitlar: kayit });
    console.log(`Nötr çıktı: ${kayit.length} kayıt (${kayit.filter((k) => k.tur === 'cited').length} kaynaklı, ${kayit.filter((k) => k.tur === 'noStyle').length} kanıtsız) → cikti/profil-cikti.json`);
  },

  async uygula({ f }) {
    const ham = hamDizin();
    const dosya = typeof f.girdi === 'string' ? f.girdi : join(ham, 'cikti', 'profil-cikti.json');
    const girdi = jsonOku(dosya);
    const paket = paketOku();
    const anahtar = await anahtarlari(paket);
    const once = structuredClone(paket);
    const kaynak = paket.sources.find((s) => s.id === KAYNAK_ID);
    const rapor = paketUygula(paket, anahtar, girdi.kayitlar, { kaynak });
    const degisti = !isDeepStrictEqual(paket, once); // içerik karşılaştırması (anahtar sırası sayılmaz)
    console.log(JSON.stringify({ ...rapor, bilinmeyen: rapor.bilinmeyen.length, paketDegisti: degisti }));
    if (f.yaz === true) { paketYaz(paket); console.log('Paket YAZILDI (src/engine/datapack/defaultPack.ts). Kayıt şeması/altın değerleri kontrol edin.'); } else console.log('Kuru koşu: paket yazılmadı (--yaz ile yazılır).');
  },
};

function jsonlDosyalari(d) { return readdirSync(d).filter((x) => x.endsWith('.jsonl')).sort(); }

async function main() {
  const [komut, ...rest] = process.argv.slice(2);
  if (!komut || !KOMUTLAR[komut]) {
    console.log(`Kullanım: node scripts/profil/profil.mjs <komut> [seçenekler]\nKomutlar: ${Object.keys(KOMUTLAR).join(', ')}\nBkz. scripts/profil/README.md`);
    process.exit(komut ? 1 : 0);
  }
  try {
    await KOMUTLAR[komut](bayraklar(rest));
  } catch (e) {
    if (e instanceof HatHatasi) { console.error(`Hata: ${e.message}`); process.exit(e.kod); }
    throw e;
  }
}
main();
