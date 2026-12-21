// Model okuma adımının sözleşmesi (adım 4b): okur çıktısının doğrulaması ve birden fazla okurun BELİRLENİMCİ birleştirmesi.
// Okuma (yapay zekâ) bu dosyada yapılmaz; burada yalnızca okurun çıktısının şemaya/oyun kurallarına uyduğu denetlenir ve
// birinci + ikinci okur sonuçları sabit kurallarla tek kayda indirilir. Önceki Python betiklerinin (validate.py, merge.py)
// birebir karşılığıdır.
import { sozluk } from './ortak.mjs';

const kume = (a) => new Set(a);
const siraliCift = (kaynaklar) => [...new Map(kaynaklar.map(([d, r]) => [`${d}:${r}`, [d, r]])).values()].sort((x, y) => (x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : x[1] - y[1]));

/**
 * Okur çıktısı doğrulaması.
 * @param {{key:string,pos:string,sources:{lang:string,revid:number}[]}[]} girisler okura verilen girdi satırları
 * @param {object[]} cikislar okurun yazdığı satırlar (aynı sırada)
 * @returns {string[]} hata listesi (boş = geçerli)
 */
export function okurDogrula(girisler, cikislar) {
  const sz = sozluk();
  const hatalar = [];
  if (cikislar.length !== girisler.length) hatalar.push(`satır sayısı ${cikislar.length} != ${girisler.length}`);
  const n = Math.min(girisler.length, cikislar.length);
  for (let i = 0; i < n; i++) {
    const a = girisler[i];
    const b = cikislar[i];
    const w = `satır ${i + 1}`;
    if (b.key !== a.key) { hatalar.push(`${w}: key uyuşmuyor`); continue; }
    const revler = kume(a.sources.map((s) => `${s.lang}:${s.revid}`));
    const hs = b.habits;
    if (!Array.isArray(hs) || hs.length > 4) { hatalar.push(`${w}: habits en çok 4 elemanlı liste olmalı`); continue; }
    const adlar = [];
    for (const h of hs) {
      if (!h || typeof h !== 'object' || !sz.alisanliklar.includes(h.h)) { hatalar.push(`${w}: bilinmeyen alışkanlık ${JSON.stringify(h)}`); continue; }
      if (h.conf !== 2 && h.conf !== 3) hatalar.push(`${w}: conf 2 ya da 3 olmalı (${h.h})`);
      if (!Array.isArray(h.src) || h.src.length === 0) hatalar.push(`${w}: ${h.h} için src gerekli`);
      else for (const s of h.src) if (!revler.has(`${s?.lang}:${s?.revid}`)) hatalar.push(`${w}: ${h.h} girdide olmayan kaynağa atıf yapıyor`);
      adlar.push(h.h);
    }
    if (new Set(adlar).size !== adlar.length) hatalar.push(`${w}: yinelenen alışkanlık`);
    for (const [x, y] of sz.celisenler) if (adlar.includes(x) && adlar.includes(y)) hatalar.push(`${w}: çelişkili ${x} x ${y}`);
    for (const x of adlar) {
      if (a.pos === 'GK' && !sz.kaleciIzinli.includes(x)) hatalar.push(`${w}: kaleci ${x} taşıyamaz`);
      if (a.pos !== 'GK' && sz.kalecinin.includes(x)) hatalar.push(`${w}: kaleci dışı oyuncu ${x} taşıyamaz`);
    }
    if (b.arch != null) {
      const t = sz.arketipler[b.arch];
      if (!t) hatalar.push(`${w}: bilinmeyen arketip ${b.arch}`);
      else {
        if (!t.mevkiler.includes(a.pos)) hatalar.push(`${w}: ${b.arch} ${a.pos} mevkisine uymuyor`);
        if (t.alisanliklar.some((x) => !adlar.includes(x))) hatalar.push(`${w}: ${b.arch} için ${t.alisanliklar.join('+')} gerekli`);
        if (b.arch === 'lineKeeper' && adlar.includes('sweeperKeeper')) hatalar.push(`${w}: lineKeeper sweeperKeeper taşıyamaz`);
      }
    }
    const t = b.traits;
    if (!t || !Array.isArray(t.plus) || !Array.isArray(t.minus)) hatalar.push(`${w}: traits {plus:[],minus:[]} olmalı`);
    else {
      for (const x of [...t.plus, ...t.minus]) if (!sz.ozellikler.includes(x)) hatalar.push(`${w}: bilinmeyen özellik ${x}`);
      if (t.plus.includes('injuryProne')) hatalar.push(`${w}: injuryProne yalnız minus olabilir`);
    }
    const bayrak = b.flag ?? null;
    if (bayrak !== null && !sz.bayraklar.includes(bayrak)) hatalar.push(`${w}: bilinmeyen bayrak ${bayrak}`);
    if ((bayrak === 'identityDoubt' || bayrak === 'positionOnly') && adlar.length > 0) hatalar.push(`${w}: ${bayrak} bayraklı kayıtta alışkanlık olmamalı`);
    if (typeof b.note !== 'string' || b.note.split(/\s+/).filter(Boolean).length > 20) hatalar.push(`${w}: note eksik ya da çok uzun`);
  }
  return hatalar;
}

/**
 * Birinci ve (varsa) ikinci okur sonuçlarının sabit kurallarla birleştirmesi.
 * @param {Map<string,{pos:string,idConf:string,league?:string,priority?:number}>} girdi anahtar → girdi özeti
 * @param {Map<string,object>} birinci anahtar → birinci okur çıktısı (sıra: Map eklenme sırası)
 * @param {Map<string,object>} ikinci anahtar → ikinci okur çıktısı
 * @returns {{sonuc: object[], sayac: Record<string,number>}}
 */
export function okurBirlestir(girdi, birinci, ikinci) {
  const sz = sozluk();
  const izin = sz.mevkiKisiti;
  const sayac = {};
  const art = (k) => { sayac[k] = (sayac[k] ?? 0) + 1; };
  const sonuc = [];
  for (const [k, a] of birinci) {
    const p = girdi.get(k);
    const pos = p.pos;
    const b = ikinci.get(k);
    art('reviewed');
    if (b) art('doubleRead');
    let hs = [];
    if (p.idConf === 'low') art('dropLowId');
    else if (a.flag === 'identityDoubt' || a.flag === 'positionOnly' || (b && b.flag === 'identityDoubt')) hs = [];
    else {
      const B = new Map((b?.habits ?? []).map((h) => [h.h, h]));
      for (const h of a.habits) {
        const n = h.h;
        const iki = B.has(n);
        if (izin[n] && !izin[n].includes(pos)) { art('dropPos'); continue; }
        let tut;
        if (h.conf === 3 || n === 'powerShots') tut = true;
        else if (sz.sert.includes(n)) tut = iki;
        else tut = b ? iki : true;
        if (!tut) { art(`dropUnconfirmed:${sz.sert.includes(n) ? 'strict' : 'other'}`); continue; }
        const src = [...h.src.map((s) => [s.lang, s.revid])];
        if (iki) src.push(...B.get(n).src.map((s) => [s.lang, s.revid]));
        hs.push({ h: n, conf: h.conf, readers: iki ? 2 : 1, src: siraliCift(src) });
      }
      if (b) {
        for (const [n, h] of B) {
          const adlar = hs.map((x) => x.h);
          if (h.conf === 3 && !adlar.includes(n) && !(izin[n] && !izin[n].includes(pos)) && hs.length < 4
            && !sz.celisenler.some(([x, y]) => (n === x && adlar.includes(y)) || (n === y && adlar.includes(x)))) {
            hs.push({ h: n, conf: 3, readers: 1, src: siraliCift(h.src.map((s) => [s.lang, s.revid])) });
            art('addedBySecond');
          }
        }
      }
    }
    const adlar = hs.map((x) => x.h);
    let arch = null;
    for (const [ad, t] of Object.entries(sz.arketipler)) {
      if (ad === 'lineKeeper') continue;
      if (t.mevkiler.includes(pos) && t.alisanliklar.every((x) => adlar.includes(x))) arch = ad;
    }
    if (pos === 'GK' && a.arch === 'lineKeeper' && !adlar.includes('sweeperKeeper') && p.idConf !== 'low') arch = 'lineKeeper';
    const tr = a.traits ?? { plus: [], minus: [] };
    sonuc.push({ key: k, pos, priority: p.priority, league: p.league, habits: hs, arch, traits: tr, flag: a.flag ?? null });
    if (hs.length > 0 || arch === 'lineKeeper') {
      art('profile');
      art(hs.some((h) => h.conf === 3) ? 'profile_conf3' : 'profile_conf2only');
    }
    for (const h of hs) { art('habits'); art(`habit_conf${h.conf}`); }
  }
  return { sonuc, sayac };
}
