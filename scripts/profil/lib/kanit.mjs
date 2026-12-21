// Adım 2b: metinden kanıt cümlesi çıkarma. Kanıt cümleleri adlı metin içerir; yalnızca ham veri klasöründe saklanır,
// çıktıya (adım 6) yalnız dil + sürüm numarası ve cümle SAYISI girer.

/** Bölüm işaretlerini ("[Alt başlık]") atar, metni cümlelere böler. */
export function cumleler(metin) {
  const out = [];
  for (const satir of metin.split('\n')) {
    const s = satir.trim();
    if (s === '' || /^\[[^\]]*\]$/.test(s)) continue;
    for (const c of s.split(/(?<=[.!?…])\s+(?=[A-ZÀ-ÖØ-ÞİŞĞÇÜÖ0-9"“'‘([])/u)) {
      const t = c.trim();
      if (t.length >= 12) out.push(t);
    }
  }
  return out;
}

let derlenmis = null;
/** Kural tablosunu bir kez derler (JSON → RegExp). */
export function derle(kurallar) {
  if (derlenmis?.kaynak === kurallar) return derlenmis;
  const alis = {};
  for (const [h, diller] of Object.entries(kurallar.alisanliklar)) {
    alis[h] = {};
    for (const [dil, d] of Object.entries(diller)) {
      alis[h][dil] = { a: (d.a ?? []).map((p) => new RegExp(p, 'i')), z: (d.z ?? []).map((p) => new RegExp(p, 'i')) };
    }
  }
  const karsit = {};
  for (const [dil, ps] of Object.entries(kurallar.karsit ?? {})) karsit[dil] = ps.map((p) => new RegExp(p, 'i'));
  derlenmis = { kaynak: kurallar, alis, karsit };
  return derlenmis;
}

/**
 * Bir kaynak satırı (dil, sürüm, metin) için alışkanlık başına kanıt: {h: {acik: n, zayif: n, cumleler: [i…]}}.
 * Kıyas ifadesi taşıyan cümle kanıt sayılmaz. Kanıt "kalıp" sayısıdır (aynı cümlede iki kalıp iki sayılır).
 */
export function kanitla(kaynak, kurallar) {
  const d = derle(kurallar);
  const cs = cumleler(kaynak.text);
  const sonuc = {};
  const kars = d.karsit[kaynak.lang] ?? [];
  cs.forEach((cumle, i) => {
    if (kars.some((r) => r.test(cumle))) return;
    for (const [h, diller] of Object.entries(d.alis)) {
      const set = diller[kaynak.lang];
      if (!set) continue;
      const a = set.a.filter((r) => r.test(cumle)).length;
      const z = a === 0 ? set.z.filter((r) => r.test(cumle)).length : 0;
      if (a + z === 0) continue;
      const k = (sonuc[h] ??= { acik: 0, zayif: 0, cumleler: [] });
      k.acik += a;
      k.zayif += z > 0 ? 1 : 0;
      k.cumleler.push(i);
    }
  });
  return sonuc;
}
