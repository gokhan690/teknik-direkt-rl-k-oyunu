// Oyun paketindeki ülke kodu → API'nin ülke/uyruk adı (İngilizce). Yalnız ülke adlarıdır (kişi ya da kulüp adı değil).
// API'deki birebir yazım (tireli ya da boşluklu) `probe` ile doğrulanacak varsayımdır; eşleştirmede tireler boşluğa çevrilir.

export const ULKE_ADI = {
  TUR: 'Turkey', ENG: 'England', GER: 'Germany', ESP: 'Spain', ITA: 'Italy', FRA: 'France', BRA: 'Brazil', ARG: 'Argentina',
  NED: 'Netherlands', POR: 'Portugal', SEN: 'Senegal', BEL: 'Belgium', DEN: 'Denmark', CRO: 'Croatia', MAR: 'Morocco',
  SUI: 'Switzerland', CIV: 'Ivory-Coast', SWE: 'Sweden', NGA: 'Nigeria', USA: 'USA', GHA: 'Ghana', NOR: 'Norway', SCO: 'Scotland',
  AUT: 'Austria', POL: 'Poland', JPN: 'Japan', SRB: 'Serbia', MLI: 'Mali', IRL: 'Ireland', CMR: 'Cameroon', ALB: 'Albania',
  ALG: 'Algeria', URU: 'Uruguay', BIH: 'Bosnia-and-Herzegovina', KOS: 'Kosovo', GRE: 'Greece', HUN: 'Hungary', COL: 'Colombia',
  CZE: 'Czech-Republic', KOR: 'South-Korea', COD: 'Congo-DR', WAL: 'Wales', SVK: 'Slovakia', UKR: 'Ukraine', GEO: 'Georgia',
  ROU: 'Romania', CAN: 'Canada', GAM: 'Gambia', GUI: 'Guinea', SVN: 'Slovenia', FIN: 'Finland', ISL: 'Iceland', GNB: 'Guinea-Bissau',
  TUN: 'Tunisia', ANG: 'Angola', GAB: 'Gabon', ISR: 'Israel', ECU: 'Ecuador', NIR: 'Northern-Ireland', BFA: 'Burkina-Faso', CHI: 'Chile',
  AUS: 'Australia', CPV: 'Cape-Verde-Islands', VEN: 'Venezuela', SUR: 'Suriname', MNE: 'Montenegro', MKD: 'North-Macedonia',
  NZL: 'New-Zealand', MEX: 'Mexico', RUS: 'Russia', BEN: 'Benin', JAM: 'Jamaica', TOG: 'Togo', PAR: 'Paraguay', AZE: 'Azerbaijan',
  EGY: 'Egypt', BUL: 'Bulgaria', PER: 'Peru', EST: 'Estonia', ZAM: 'Zambia', CYP: 'Cyprus', ARM: 'Armenia', LVA: 'Latvia',
  LTU: 'Lithuania', MDA: 'Moldova', MLT: 'Malta', LUX: 'Luxembourg', BLR: 'Belarus', KAZ: 'Kazakhstan', CHN: 'China', KSA: 'Saudi-Arabia',
  QAT: 'Qatar', UAE: 'United-Arab-Emirates', THA: 'Thailand', ZIM: 'Zimbabwe', KEN: 'Kenya', UGA: 'Uganda', TAN: 'Tanzania',
  RSA: 'South-Africa', LBR: 'Liberia', SLE: 'Sierra-Leone', MOZ: 'Mozambique', NAM: 'Namibia', MWI: 'Malawi', HON: 'Honduras',
  CRC: 'Costa-Rica', PAN: 'Panama', HAI: 'Haiti', DOM: 'Dominican-Republic', TRI: 'Trinidad-And-Tobago', CGO: 'Congo', MTN: 'Mauritania',
};

/** Karşılaştırma için sade yazım (tire → boşluk, küçük harf). */
export const ulkeSade = (s) => String(s ?? '').replace(/-/g, ' ').trim().toLowerCase();

/** Uyruk adından (API) oyun ülke koduna; bilinmiyorsa null. */
export function kodOf(ad) {
  const t = ulkeSade(ad);
  if (t === '') return null;
  for (const [k, v] of Object.entries(ULKE_ADI)) if (ulkeSade(v) === t) return k;
  return null;
}

/** Lig kalitesi sınıfı (reyting için): ülke + kademe → 'A'..'E'. Tablo varsayımdır, ölçülmemiştir. */
export const BUYUK_BES = new Set(['England', 'Spain', 'Germany', 'Italy', 'France']);
export const ORTA_ULKE = new Set(['Turkey', 'Netherlands', 'Portugal', 'Belgium', 'Brazil', 'Argentina']);
export function ligSinifi(ulkeAdi, kademe) {
  if (kademe === 1 && BUYUK_BES.has(ulkeAdi)) return 'A';
  if (kademe === 1 && ORTA_ULKE.has(ulkeAdi)) return 'B';
  if ((kademe === 2 && BUYUK_BES.has(ulkeAdi)) || kademe === 1) return 'C';
  if (kademe === 2) return 'D';
  return 'E';
}
