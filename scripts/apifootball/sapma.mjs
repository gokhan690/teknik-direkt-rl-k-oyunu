// Sistematik sapma tablosu (AD İÇERMEZ): CA değişiminin mevki, takım topa sahipliği, lig sınıfı ve "istatistik başka ligden mi" kırılımı.
// Girdi: `ozetle` içindeki hesaplanan oyuncular (reyting + yeni + kimlik). Yalnız toplu sayılar yazılır; oyuncu adı/kimliği çıkmaz.

const ROL = (m) => {
  const k = String(m ?? '').toUpperCase();
  if (k === 'GK') return 'GK';
  if (k === 'DM') return 'DM';
  if (k === 'DC') return 'DC';
  if (/^(DL|DR|WBL|WBR)$/.test(k)) return 'bek';
  if (k === 'MC') return 'MC';
  if (k === 'AMC') return 'AMC';
  if (/^(ML|MR|AML|AMR)$/.test(k)) return 'kanat';
  if (k === 'ST') return 'ST';
  return 'diger';
};
export const ROL_SIRASI = ['GK', 'DC', 'bek', 'DM', 'MC', 'AMC', 'kanat', 'ST', 'diger'];

const ortanca = (l) => { if (l.length === 0) return null; const s = [...l].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const ort = (l) => (l.length === 0 ? null : l.reduce((a, b) => a + b, 0) / l.length);
const yuvarla = (v, n = 2) => (v === null ? null : Number(v.toFixed(n)));

function grupOzeti(liste) {
  const d = liste.map((x) => x.dCA);
  const ozel = liste.map((x) => x.dOzellik).filter((v) => v !== null);
  return {
    n: liste.length, ortalamaDCA: yuvarla(ort(d)), ortancaDCA: yuvarla(ortanca(d)),
    dusenPay: liste.length ? yuvarla(d.filter((v) => v < 0).length / liste.length) : null,
    yukselenPay: liste.length ? yuvarla(d.filter((v) => v > 0).length / liste.length) : null,
    ortalamaOzellikDegisimi: yuvarla(ort(ozel)),
  };
}

function tercile(degerler) {
  const s = [...degerler].sort((a, b) => a - b);
  if (s.length < 3) return null;
  return [s[Math.floor(s.length / 3)], s[Math.floor((2 * s.length) / 3)]];
}

/**
 * @param {Array} oyuncular   [{reyting, yeni, kimlik?, mevki?, mevcutSinif?}] (yalnız `tamam` ve `yeni` olanlar anlamlıdır)
 * @param {(o:any)=>string|null} mevcutSinifOf  oyuncunun şimdiki lig sınıfı (örn. 'A'..'E'); verilmezse "başka lig" kırılımı yazılmaz
 */
export function sapmaTablosu(oyuncular, mevcutSinifOf = null) {
  const satirlar = [];
  for (const s of oyuncular) {
    if (!s.yeni) continue;
    const ad = Object.values(s.reyting?.adaylar ?? {}).filter((a) => a.uygulanir === true && a.olcek === undefined && typeof a.onceki === 'number');
    satirlar.push({
      dCA: s.yeni.caYeni - s.yeni.caOnce, dOzellik: ad.length ? ort(ad.map((a) => a.deger - a.onceki)) : null,
      rol: ROL(s.kimlik?.oyuncu?.oyunMevki ?? s.mevki), sahiplik: s.reyting?.baglam?.sahiplik ?? null,
      sinif: s.reyting?.baglam?.baskinSinif ?? null, mevcut: mevcutSinifOf ? mevcutSinifOf(s) : null,
    });
  }
  const gruplaTek = (f, sira = null) => {
    const m = new Map();
    for (const x of satirlar) { const k = f(x); if (k === null || k === undefined) continue; if (!m.has(k)) m.set(k, []); m.get(k).push(x); }
    const anah = sira ? sira.filter((k) => m.has(k)) : [...m.keys()].sort();
    return Object.fromEntries(anah.map((k) => [k, grupOzeti(m.get(k))]));
  };
  const t = tercile(satirlar.map((x) => x.sahiplik).filter((v) => v !== null));
  const sahiplikTercili = t ? gruplaTek((x) => (x.sahiplik === null ? 'veri-yok' : x.sahiplik <= t[0] ? '1-dusuk-sahiplik' : x.sahiplik <= t[1] ? '2-orta' : '3-yuksek-sahiplik')) : null;
  const farkli = mevcutSinifOf ? gruplaTek((x) => (x.sinif === null || x.mevcut === null ? 'bilinmiyor' : x.sinif === x.mevcut ? 'ayni-lig-sinifi' : 'baska-lig-sinifi')) : null;
  return {
    n: satirlar.length, genel: grupOzeti(satirlar),
    mevkiye: gruplaTek((x) => x.rol, ROL_SIRASI), topaSahiplikTercili: sahiplikTercili, istatistikLigSinifina: gruplaTek((x) => x.sinif), istatistikBaskaLigden: farkli,
    uyari: 'Ortalama CA değişimi mevki/takım/lig kırılımlarında sıfırdan sistematik uzaksa model sapmalıdır; elit oyuncu örneği zaten "ortalamaya regresyon" riski taşır. Ad içermez.',
  };
}

export function sapmaMetni(t) {
  const sat = (ad, g) => `  ${ad.padEnd(22)} n=${String(g.n).padStart(4)}  ort ΔCA ${String(g.ortalamaDCA).padStart(6)}  ortanca ${String(g.ortancaDCA).padStart(6)}  düşen %${Math.round((g.dusenPay ?? 0) * 100)}  yükselen %${Math.round((g.yukselenPay ?? 0) * 100)}`;
  const bol = (b, o) => (o ? [`${b}:`, ...Object.entries(o).map(([k, g]) => sat(k, g))] : []);
  return [sat('GENEL', t.genel), ...bol('Mevkiye göre', t.mevkiye), ...bol('Takım topa sahipliği (tercile)', t.topaSahiplikTercili), ...bol('İstatistiğin lig sınıfı', t.istatistikLigSinifina), ...bol('İstatistik başka ligden mi', t.istatistikBaskaLigden)].join('\n');
}
