/**
 * Gerçek isim modunda kupa adları (V4.1 / MOTOR-İSİM). Kupa adları durumda değil çeviri anahtarlarında ("{{nation}} Kupası")
 * durduğundan motorun gösterim katmanı onlara dokunamaz; Worker gerçek mod etkinken `tür|ülke adı → ad` tablosunu verir
 * (`NamesInfo.cupNames`), arayüz çeviriden önce buna bakar. Tabloda olmayan kupa çeviri anahtarıyla (kurgusal ad) görünür.
 */

let cupNames: Readonly<Record<string, string>> = {};

export function setRealCupNames(names: Readonly<Record<string, string>>): void {
  cupNames = names;
}

/** Kıta kupaları (2..4) ülkesiz anahtarlanır; ulusal kupalar ülke adıyla. */
export function realCupName(kind: number, nationName: string): string | undefined {
  return cupNames[`${kind}|${kind >= 2 && kind <= 4 ? '' : nationName}`];
}
