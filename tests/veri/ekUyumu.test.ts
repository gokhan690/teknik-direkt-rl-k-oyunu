/** Oyunla gelen isim dosyasında yabancı harfle biten bütün adlar: hâl eki ünlü/ünsüz uyumuna uyar. Adlar çalışma anında okunur, burada yazmaz. */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { suffixFor } from '../../src/app/i18n/trSuffix';

interface Ad { ad?: string; soyad?: string }
const veri = JSON.parse(readFileSync(new URL('../../src/worker/veri/isimler.json', import.meta.url), 'utf8')) as Record<'oyuncular' | 'hocalar' | 'kulupler', Record<string, Ad>>;
const adlar = [...new Set((['oyuncular', 'hocalar', 'kulupler'] as const).flatMap((k) => Object.values(veri[k]).map((v) => [v.ad, v.soyad].filter(Boolean).join(' '))))];

// Beklenen sınıflar koddan bağımsız, elle yazıldı: kalın ve ince ünlüler, sert ünsüzler, yumuşak ünsüzler.
const KALIN = 'aıouáàâãåāăąóòôõōúùûūůọ';
const INCE = 'eiöüéèêëēěęəäæíìîïīịøőű';
const SERT = 'fstkçşhpxqćčšśșßțťţķ';
const YUMUSAK = 'bcdgğjlmnrvyzwłľļñńňņžźżřđďð';

const kucuk = (ad: string) => ad.toLocaleLowerCase('tr').replace(/[^\p{L}]+$/u, '');
const harfler = [...new Set(adlar.flatMap((ad) => [...kucuk(ad)]))].filter((c) => /\p{L}/u.test(c));
const yabanci = adlar.filter((ad) => !/[a-zçğıöşü]$/.test(kucuk(ad)));
/** Sondaki "ý": ünsüzün ardında ünlüdür (i okunur). */
const sonY = (ad: string) => /[^aeıioöuüáéíóú]ý$/.test(kucuk(ad));

describe('isim dosyasında ek uyumu', () => {
  it('dosyadaki her harf sınıflanmış (yeni bir harf gelirse tablo gözden geçirilir)', () => {
    expect(harfler.filter((c) => !(KALIN + INCE + SERT + YUMUSAK + 'ýþ').includes(c))).toEqual([]);
  });

  it('sonu x ya da q ile biten bütün adlarda ek serttir', () => {
    const son = adlar.filter((ad) => /[xq]$/.test(kucuk(ad)));
    expect(son.length).toBeGreaterThan(5);
    expect(son.filter((ad) => !/^t[ae]$/.test(suffixFor(ad, 'locative')) || !/^t[ae]n$/.test(suffixFor(ad, 'ablative')))).toEqual([]);
  });

  it('yabancı harfle biten bütün adlarda ek, son sese ve son ünlüye uyar', () => {
    expect(yabanci.length).toBeGreaterThan(400);
    const hatali: string[] = [];
    for (const ad of yabanci) {
      const son = kucuk(ad).slice(-1);
      const unluBiter = (KALIN + INCE).includes(son) || sonY(ad);
      const unlu = sonY(ad) ? 'i' : [...kucuk(ad)].reverse().find((c) => (KALIN + INCE).includes(c));
      const kalin = unlu !== undefined && KALIN.includes(unlu);
      const a = kalin ? 'a' : 'e';
      const [ilgi, yonelme, bulunma] = [suffixFor(ad, 'genitive'), suffixFor(ad, 'dative'), suffixFor(ad, 'locative')];
      const uyar =
        ilgi.startsWith('n') === unluBiter && (kalin ? /[ıu]n$/ : /[iü]n$/).test(ilgi) &&
        yonelme === (unluBiter ? 'y' : '') + a && bulunma === (SERT.includes(son) ? 't' : 'd') + a && suffixFor(ad, 'ablative') === `${bulunma}n`;
      if (!uyar) hatali.push(`${ad}: ${ilgi} ${yonelme} ${bulunma}`);
    }
    expect(hatali).toEqual([]);
  });
});
