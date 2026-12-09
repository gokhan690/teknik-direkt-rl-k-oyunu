/**
 * Türkçe hâl ekleri. Üretilen özel adlara (menajer, oyuncu, kulüp) doğru eki getirir:
 * "Ali'nin", "Ahmet'e", "Yıldız SK'ya". Ünlü uyumu, kaynaştırma ünsüzü ve ünsüz sertleşmesi uygulanır.
 */

export type TrCase = 'genitive' | 'dative' | 'accusative' | 'locative' | 'ablative';

const BACK_VOWELS = 'aıou';
const VOWELS = 'aeıioöuü';
const ROUNDED = 'oöuü';
const VOICELESS = 'fstkçşhp';

/** Şapkalı ünlüler uyum açısından şapkasız karşılıkları gibi ele alınır. */
const FOLD: Record<string, string> = { â: 'a', î: 'i', û: 'u' };

interface Sound {
  /** Son ünlü (uyumu belirler). */
  vowel: string;
  endsWithVowel: boolean;
  endsVoiceless: boolean;
}

function letters(text: string): string {
  return text.toLocaleLowerCase('tr').replace(/[âîû]/g, (c) => FOLD[c] ?? c).replace(/[^a-zçğıöşü]/g, '');
}

/**
 * Ünlü içermeyen büyük harfli kısaltmalar harf harf okunur: "SK" → "se-ka", "TFF" → "te-fe-fe".
 * Ünlü içeren büyük harfli sözcükler (ör. "ALİ") normal sözcük sayılır.
 */
function abbreviationSound(word: string): Sound | null {
  if (word.length < 2 || word.length > 5 || !/^\p{Lu}+$/u.test(word)) return null;
  const plain = letters(word);
  if (plain === '' || [...plain].some((c) => VOWELS.includes(c))) return null;
  const last = plain.slice(-1);
  return { vowel: last === 'k' || last === 'h' ? 'a' : 'e', endsWithVowel: true, endsVoiceless: false };
}

function analyse(text: string): Sound {
  const words = text.trim().split(/\s+/);
  const lastWord = (words[words.length - 1] ?? '').replace(/[^\p{L}]+$/u, '');
  const abbreviation = abbreviationSound(lastWord);
  if (abbreviation) return abbreviation;

  const plain = letters(text);
  // İnce l ile biten alıntı sözcükler ince ek alır: "Hilâl'in", "Kabûl'ün".
  const palatal = /[âû]l$/.exec(lastWord.toLocaleLowerCase('tr'));
  if (palatal) return { vowel: palatal[0] === 'ûl' ? 'ü' : 'e', endsWithVowel: false, endsVoiceless: false };
  let vowel = 'e';
  for (let i = plain.length - 1; i >= 0; i--) {
    const c = plain[i] as string;
    if (VOWELS.includes(c)) {
      vowel = c;
      break;
    }
  }
  const last = plain.slice(-1);
  return {
    vowel,
    endsWithVowel: last !== '' && VOWELS.includes(last),
    endsVoiceless: last !== '' && VOICELESS.includes(last),
  };
}

/** Dörtlü uyum: ı / i / u / ü */
function high(vowel: string): string {
  const back = BACK_VOWELS.includes(vowel);
  const rounded = ROUNDED.includes(vowel);
  return back ? (rounded ? 'u' : 'ı') : rounded ? 'ü' : 'i';
}

/** İkili uyum: a / e */
function low(vowel: string): string {
  return BACK_VOWELS.includes(vowel) ? 'a' : 'e';
}

/** Yalnızca eki döndürür (kesme işareti olmadan): suffixFor('Ali', 'genitive') → "nin". */
export function suffixFor(text: string, grammaticalCase: TrCase): string {
  const s = analyse(text);
  switch (grammaticalCase) {
    case 'genitive':
      return (s.endsWithVowel ? 'n' : '') + high(s.vowel) + 'n';
    case 'dative':
      return (s.endsWithVowel ? 'y' : '') + low(s.vowel);
    case 'accusative':
      return (s.endsWithVowel ? 'y' : '') + high(s.vowel);
    case 'locative':
      return (s.endsVoiceless ? 't' : 'd') + low(s.vowel);
    case 'ablative':
      return (s.endsVoiceless ? 't' : 'd') + low(s.vowel) + 'n';
  }
}

/** Özel adı ekiyle döndürür: withSuffix('Ahmet', 'locative') → "Ahmet'te". */
export function withSuffix(name: string, grammaticalCase: TrCase): string {
  return `${name}'${suffixFor(name, grammaticalCase)}`;
}
