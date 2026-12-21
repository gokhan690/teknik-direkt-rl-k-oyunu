// Adım 4: sınıflama kuralları. Kanıt ifadesi → alışkanlık adayı; ardından oyunun kendi kısıtları (mevki, kaleci kuralı,
// çelişkili çiftler, en çok dört, arketip). Kural tablosu `kurallar/siniflandirma.v1.json` sürümlüdür.
import { kanitla } from './kanit.mjs';
import { guvenHesapla } from './guven.mjs';
import { sozluk } from './ortak.mjs';

/**
 * @param {{key:string,pos:string,idConf?:string,sources:{lang:string,revid:number,ts?:string|null,text:string}[]}} giris
 * @param {object} kurallar siniflandirma.v1.json
 * @param {string} bugunIso
 * @returns {{key:string,pos:string,habits:{h:string,conf:number,neden:string,src:[string,number][]}[],arch:string|null,flag:string|null,elenen:{h:string,neden:string}[]}}
 */
export function siniflandir(giris, kurallar, bugunIso) {
  const sz = sozluk();
  const elenen = [];
  const toplam = {};
  for (const k of giris.sources) {
    const kanit = kanitla(k, kurallar);
    for (const [h, v] of Object.entries(kanit)) (toplam[h] ??= []).push({ lang: k.lang, revid: k.revid, ts: k.ts ?? null, acik: v.acik, zayif: v.zayif });
  }
  if (giris.idConf === 'low') return { key: giris.key, pos: giris.pos, habits: [], arch: null, flag: 'identityDoubt', elenen: [{ h: '*', neden: 'kimlik güveni düşük' }] };
  let adaylar = [];
  for (const h of sz.alisanliklar) {
    const destek = toplam[h];
    if (!destek) continue;
    const g = guvenHesapla(destek, kurallar.guvenKurallari, bugunIso);
    if (g.conf === 0) { elenen.push({ h, neden: 'kanıt yetersiz' }); continue; }
    const kisit = sz.mevkiKisiti[h];
    if (kisit && !kisit.includes(giris.pos)) { elenen.push({ h, neden: 'mevkiye uymuyor' }); continue; }
    const kaleci = giris.pos === 'GK';
    if (kaleci && !sz.kaleciIzinli.includes(h)) { elenen.push({ h, neden: 'kaleci kuralı' }); continue; }
    if (!kaleci && sz.kalecinin.includes(h)) { elenen.push({ h, neden: 'kaleci dışı oyuncu' }); continue; }
    if (sz.sert.includes(h) && g.conf < 3) { elenen.push({ h, neden: 'sert alışkanlık orta güvende yazılmaz' }); continue; }
    const kanitSayisi = destek.reduce((s, d) => s + d.acik * 2 + d.zayif, 0);
    const src = [...new Set(destek.filter((d) => d.acik + d.zayif > 0).map((d) => `${d.lang}:${d.revid}`))].map((x) => { const [l, r] = x.split(':'); return [l, Number(r)]; });
    adaylar.push({ h, conf: g.conf, neden: g.neden, src, kanitSayisi });
  }
  // Güçlü kanıt önce; en çok dört; çelişkili çiftlerde daha iyi destekli kalır.
  adaylar.sort((a, b) => b.conf - a.conf || b.kanitSayisi - a.kanitSayisi || sz.alisanliklar.indexOf(a.h) - sz.alisanliklar.indexOf(b.h));
  const secili = [];
  for (const a of adaylar) {
    if (secili.length >= 4) { elenen.push({ h: a.h, neden: 'dörtten fazla' }); continue; }
    if (sz.celisenler.some(([x, y]) => (a.h === x && secili.some((s) => s.h === y)) || (a.h === y && secili.some((s) => s.h === x)))) { elenen.push({ h: a.h, neden: 'çelişki' }); continue; }
    secili.push(a);
  }
  const adlar = secili.map((s) => s.h);
  let arch = null;
  for (const [ad, t] of Object.entries(sz.arketipler)) {
    if (t.alisanliklar.length > 0 && t.mevkiler.includes(giris.pos) && t.alisanliklar.every((x) => adlar.includes(x))) arch = ad;
  }
  return { key: giris.key, pos: giris.pos, habits: secili.map(({ h, conf, neden, src }) => ({ h, conf, neden, src })), arch, flag: null, elenen };
}
