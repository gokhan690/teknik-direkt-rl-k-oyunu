/**
 * Çeviri altyapısı. Arayüzdeki her metin buradaki anahtarlardan gelir; bileşenlere metin gömülmez.
 * Türkçe varsayılandır; İngilizce `en.json` içindedir ve aynı anahtar kümesini taşır.
 */

import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './en.json';
import tr from './tr.json';
import { withSuffix, type TrCase } from './trSuffix';

export const DEFAULT_LANGUAGE = 'tr';

const TR_CASES: TrCase[] = ['genitive', 'dative', 'accusative', 'locative', 'ablative'];

export async function initI18n(language: string = DEFAULT_LANGUAGE): Promise<typeof i18n> {
  if (i18n.isInitialized) return i18n;
  await i18n.use(initReactI18next).init({
    resources: { tr: { translation: tr }, en: { translation: en } },
    lng: language,
    fallbackLng: DEFAULT_LANGUAGE,
    interpolation: { escapeValue: false }, // React zaten kaçış uygular
    returnNull: false,
  });
  // Türkçe hâl ekleri: "{{manager, dative}}" → "Ali'ye". Diğer dillerde ad olduğu gibi kalır.
  for (const grammaticalCase of TR_CASES) {
    i18n.services.formatter?.add(grammaticalCase, (value: unknown, lng) =>
      lng === 'tr' ? withSuffix(String(value), grammaticalCase) : String(value),
    );
  }
  // Sezon yazımı için iki haneli yıl: "{{to, pad2}}" → "07".
  i18n.services.formatter?.add('pad2', (value: unknown) => String(value).padStart(2, '0'));
  return i18n;
}

export default i18n;
