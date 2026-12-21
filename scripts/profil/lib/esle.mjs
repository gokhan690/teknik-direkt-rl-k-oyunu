// Adım 3: paket oyuncusu ↔ ansiklopedi/Vikiveri kaydı eşleştirmesi. Kimlik bağı (paketteki madde numarası → Vikiveri kimliği),
// doğum tarihi ve kulüp geçmişi birlikte değerlendirilir. ADAŞLAR OTOMATİK BİRLEŞTİRİLMEZ: aynı kimliği iki paket oyuncusu
// talep ederse ikisi de reddedilir; birden çok aday varsa kayıt "belirsiz" kalır ve elle incelemeye düşer.
// Paketteki adlar bilerek değiştirilmiş adlar olduğundan ad benzerliği yalnız DESTEK bilgisidir, hiçbir zaman tek başına kabul etmez.

/** Düzenleme (Levenshtein) uzaklığı. */
export function uzaklik(a, b) {
  if (a === b) return 0;
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  let onceki = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const simdi = [i];
    for (let j = 1; j <= n; j++) simdi[j] = Math.min(simdi[j - 1] + 1, onceki[j] + 1, onceki[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    onceki = simdi;
  }
  return onceki[n];
}

const sade = (s) => s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();

/** Paketteki (değiştirilmiş) kulüp adı, kaynağın kulüp listesinden birine "bir iki harf" farkla benziyor mu. */
export function kulupBenzer(paketKulubu, kaynakKulupleri, enFazlaFark = 2) {
  const p = sade(paketKulubu);
  return kaynakKulupleri.some((k) => {
    const q = sade(k);
    return q !== '' && Math.abs(q.length - p.length) <= enFazlaFark && uzaklik(p, q) <= enFazlaFark;
  });
}

/**
 * @param {{key:string,born?:number,bd?:string,club?:string}} oyuncu paket oyuncusu (bd = "AA-GG")
 * @param {{qid:string,dob:string[],footballer:boolean,clubs?:string[]}|undefined} oge kimlik bağından gelen Vikiveri kaydı
 * @returns {{kabul:boolean, conf?:'high'|'medium'|'low', via:string, kulupDestek?:boolean}}
 */
export function esleTek(oyuncu, oge) {
  if (!oge) return { kabul: false, via: 'kayıt döndürülmedi' };
  if (!oge.footballer) return { kabul: false, via: 'futbolcu kaydı değil' };
  const kulupDestek = oge.clubs && oyuncu.club ? kulupBenzer(oyuncu.club, oge.clubs) : undefined;
  const dobs = oge.dob ?? [];
  const born = oyuncu.born;
  const bd = oyuncu.bd;
  if (dobs.length === 0 || !born) return { kabul: true, conf: 'low', via: 'doğum tarihi karşılaştırılamadı', kulupDestek };
  if (bd && dobs.some((d) => Number(d.slice(0, 4)) === born && d.slice(5) === bd)) return { kabul: true, conf: 'high', via: 'doğum tarihi tam eşleşti', kulupDestek };
  if (dobs.some((d) => Number(d.slice(0, 4)) === born)) return { kabul: true, conf: bd ? 'low' : 'medium', via: bd ? 'yıl eşleşti, gün farklı' : 'yıl eşleşti', kulupDestek };
  if (dobs.some((d) => Math.abs(Number(d.slice(0, 4)) - born) === 1)) return { kabul: true, conf: 'low', via: 'yıl bir fark', kulupDestek };
  return { kabul: false, via: `doğum ${dobs.join(',')} paketle çelişiyor (paket ${born})` };
}

/**
 * Toplu eşleştirme. `baglar`: anahtar → vikiveri kimliği. Aynı kimliği iki anahtar talep ederse ikisi de reddedilir (adaş koruması).
 * @returns {{kabul: Map<string,object>, red: Map<string,string>}}
 */
export function esle(oyuncular, baglar, ogeler) {
  const kabul = new Map();
  const red = new Map();
  for (const o of oyuncular) {
    const qid = baglar.get(o.key);
    if (!qid) { red.set(o.key, 'kimlik bağı yok'); continue; }
    const r = esleTek(o, ogeler.get(qid));
    if (r.kabul) kabul.set(o.key, { qid, conf: r.conf, via: r.via, kulupDestek: r.kulupDestek });
    else red.set(o.key, r.via);
  }
  const say = new Map();
  for (const v of kabul.values()) say.set(v.qid, (say.get(v.qid) ?? 0) + 1);
  for (const [k, v] of [...kabul]) if (say.get(v.qid) > 1) { red.set(k, 'adaş: aynı kimlik iki paket oyuncusunda'); kabul.delete(k); }
  return { kabul, red };
}
