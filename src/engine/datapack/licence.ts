/**
 * Kaynak kullanım koşulu katmanı (V4.1 V1). Her kaynağın kullanım koşulu bir sınıfa ayrılır; dağıtıma uygun paket
 * yalnızca serbest (`open`) ve atıfla serbest (`attribution`) kaynaklardan gelen veriyi taşır.
 *
 *  - Sınıf önce kaynağın kendi `lic` alanından, yoksa adresinin başına göre aşağıdaki koşul tablosundan okunur
 *    (tablo, koşul sayfasının okunduğu günü ve adresini taşır). Tabloda olmayan, adresi olmayan kaynak `unknown`dur:
 *    koşulu bilinmeyen veri serbest SAYILMAZ. Editörün kendi tahmini (`estimate`) serbesttir.
 *  - `distributionPack` kısıtlı (ticari olmayan / bilinmeyen) kaynağa dayanan her değeri paketten çıkarır ve neyin
 *    kaybedildiğini sayar. Çıkarılamayan yapısal kayıtlar (kulüp üyeliği, ad, geliş/kiralık kaydı, kaynak kimliği) korunur
 *    ve raporda "karar gerekir" olarak sayılır; böyle bir kayıt kaldıkça `distributionIssues` boş dönmez.
 *
 * Tablo bir olgu kaydıdır, hukuki değerlendirme değildir.
 */

import { PACK_FACTS, packBase, validatePack, type DataPack, type PackClubDebt, type PackFactField, type PackLicence, type PackSource, type PackSquadPlayer, type PackSquadSource } from './schema';

interface TeamRef {
  squad?: PackSquadSource;
  debt?: PackClubDebt;
  players?: PackSquadPlayer[];
}

/** Paketin bütün kadroları (tam ve hafif ligler), değiştirilebilir başvuru olarak. */
function teamsOf(pack: DataPack): TeamRef[] {
  const out: TeamRef[] = [];
  for (const nation of pack.nations) {
    for (const league of nation.leagues) for (const team of league.teams ?? []) out.push(team as TeamRef);
    for (const team of nation.light?.teams ?? []) out.push(team as TeamRef);
  }
  return out;
}

export interface LicenceTerm {
  /** Adresin başı (https://…). */
  prefix: string;
  lic: PackLicence;
  /** Koşul sayfası ve okunduğu gün; okunamadıysa `read` yok. */
  terms: string;
  read?: string;
}

/** Okunan koşullar (V4.1, 2026-12-14). Özet: belge taslağındaki kaynak tablosu. */
export const LICENCE_TERMS: readonly LicenceTerm[] = [
  { prefix: 'https://www.tff.org', lic: 'nonCommercial', terms: 'https://www.tff.org/Default.aspx?pageID=179', read: '2026-12-14' },
  // KAP (2026-12-14 denendi): /tr, /en, /tr/about/kap-hakkinda ve mevzuat sayfasının alt bilgisinde yalnızca telif
  // satırı var; kullanım koşulları / yasal uyarı bağlantısı yok, /tr/kullanim-kosullari, /tr/yasal-uyari,
  // /tr/gizlilik-politikasi, /en/terms-of-use, /en/legal-notice 404. Koşul bulunamadığı için `unknown` kalır.
  { prefix: 'https://kap.org.tr', lic: 'unknown', terms: 'https://www.kap.org.tr/tr' },
  { prefix: 'https://www.kap.org.tr', lic: 'unknown', terms: 'https://www.kap.org.tr/tr' },
  { prefix: 'https://www.uefa.com', lic: 'unknown', terms: 'https://www.uefa.com/termsofuse/' },
  { prefix: 'https://www.wikidata.org', lic: 'open', terms: 'https://www.wikidata.org/wiki/Wikidata:Licensing', read: '2026-12-14' },
  { prefix: 'https://en.wikipedia.org', lic: 'attribution', terms: 'https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use', read: '2026-12-14' },
  { prefix: 'https://tr.wikipedia.org', lic: 'attribution', terms: 'https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use', read: '2026-12-14' },
  // Diğer dil sürümleri aynı Wikimedia koşullarına (CC BY-SA 4.0) bağlı; kariyer tablosu aktarımı (V1b) bunları kullanır.
  { prefix: 'https://de.wikipedia.org', lic: 'attribution', terms: 'https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use', read: '2026-12-14' },
  { prefix: 'https://es.wikipedia.org', lic: 'attribution', terms: 'https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use', read: '2026-12-14' },
  { prefix: 'https://fr.wikipedia.org', lic: 'attribution', terms: 'https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use', read: '2026-12-14' },
  { prefix: 'https://it.wikipedia.org', lic: 'attribution', terms: 'https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use', read: '2026-12-14' },
  { prefix: 'https://nl.wikipedia.org', lic: 'attribution', terms: 'https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use', read: '2026-12-14' },
  { prefix: 'https://pt.wikipedia.org', lic: 'attribution', terms: 'https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use', read: '2026-12-14' },
  { prefix: 'https://github.com/openfootball', lic: 'open', terms: 'https://github.com/openfootball/football.json', read: '2026-12-14' },
  { prefix: 'https://github.com/statsbomb/open-data', lic: 'nonCommercial', terms: 'https://github.com/statsbomb/open-data/blob/master/LICENSE.pdf', read: '2026-12-14' },
  { prefix: 'https://www.premierleague.com', lic: 'nonCommercial', terms: 'https://www.premierleague.com/en/terms-and-conditions', read: '2026-12-14' },
  { prefix: 'https://www.bundesliga.com', lic: 'nonCommercial', terms: 'https://www.bundesliga.com/en/bundesliga/info/legal-notices', read: '2026-12-14' },
  { prefix: 'https://www.laliga.com', lic: 'nonCommercial', terms: 'https://www.laliga.com/en-GB/legal/legal-web', read: '2026-12-14' },
  { prefix: 'https://www.legaseriea.it', lic: 'nonCommercial', terms: 'https://www.legaseriea.it/terms-and-conditions', read: '2026-12-14' },
  { prefix: 'https://ligue1.com', lic: 'nonCommercial', terms: 'https://ligue1.com/en/legal/cgu', read: '2026-12-14' },
];

/** Dağıtıma uygun sınıflar. */
export function licenceDistributable(lic: PackLicence): boolean {
  return lic === 'open' || lic === 'attribution';
}

/** Kaynağın kullanım koşulu sınıfı. */
export function sourceLicence(source: PackSource): PackLicence {
  if (source.lic !== undefined) return source.lic;
  if (source.kind === 'estimate') return 'open';
  if (source.url === undefined) return 'unknown';
  let best: LicenceTerm | undefined;
  for (const t of LICENCE_TERMS) if ((source.url === t.prefix || source.url.startsWith(`${t.prefix}/`)) && (!best || t.prefix.length > best.prefix.length)) best = t;
  return best?.lic ?? 'unknown';
}

/** Çıkarılan / korunan kayıt sayıları. */
export interface DistributionReport {
  /** Kaynak sayısı (sınıfa göre) ve kısıtlı kaynakların kimlikleri. */
  sources: Record<PackLicence, number>;
  restricted: string[];
  /** Çıkarılan: resmî künye işareti, değeri de silinen künye alanı, sözleşme, eşleştirme, profil, içe aktarma işareti,
   *  sezon kaydı, tek bloklu istatistik, doğrudan özellik, kadro kaynağı özeti, biyografi. */
  removed: {
    factMarks: number;
    factValues: Partial<Record<PackFactField | 'bd', number>>;
    deals: number;
    links: number;
    profiles: number;
    importMarks: number;
    seasons: number;
    /** Kaynaklı güçlü/zayıf yön kaydı (`ct`). */
    cited: number;
    squadSources: number;
    bios: number;
    clubDebts: number;
  };
  /** Korunan ama kısıtlı kaynağa dayanan yapısal kayıtlar (karar gerekir): geliş, kiralık, ayrılış, kaynak kimliği. */
  kept: { moves: number; loans: number; lefts: number; sids: number };
  /** Kısıtlı kaynaktan değer kaybeden oyuncu sayısı. */
  players: number;
}

/** Kısa yazımlı kayıtların (`sl`, `ct`) kaynağı: metnin ilk sözcüğü. */
function headSource(text: string): string {
  const i = text.indexOf(' ');
  return i < 0 ? text : text.slice(0, i);
}

/** Kısa yazımlı kayıtlarda anılan kaynaklar (tırnaklı kimlik olarak geçmedikleri için ayrıca toplanır). */
function lineSources(pack: DataPack): Set<string> {
  const out = new Set<string>();
  for (const team of teamsOf(pack)) {
    for (const p of team.players ?? []) {
      if (p.sl !== undefined) out.add(headSource(p.sl));
      if (p.ct !== undefined) out.add(headSource(p.ct));
    }
  }
  return out;
}

/** Değeri silinebilen künye alanları (yapısal olanlar — ad, kulüp — silinmez; yalnızca işaretleri kalkar). */
const REMOVABLE: readonly PackFactField[] = ['born', 'nat', 'pos', 'height', 'weight', 'foot'];

function dropValue(p: PackSquadPlayer, field: PackFactField): boolean {
  switch (field) {
    case 'born': {
      const had = p.born !== undefined || p.bd !== undefined;
      delete p.born;
      delete p.bd;
      return had;
    }
    case 'nat': {
      const had = p.nat !== undefined;
      delete p.nat;
      return had;
    }
    case 'pos': {
      const had = p.p !== undefined;
      delete p.p;
      delete p.alt;
      return had;
    }
    case 'height': {
      const had = p.h !== undefined;
      delete p.h;
      return had;
    }
    case 'weight': {
      const had = p.w !== undefined;
      delete p.w;
      return had;
    }
    case 'foot': {
      const had = p.foot !== undefined;
      delete p.foot;
      return had;
    }
    default:
      return false;
  }
}

/**
 * Dağıtıma uygun paket: kısıtlı kaynağa dayanan değerleri çıkarır. Girdi değişmez. Resmî işareti kısıtlı kaynaktan gelen
 * künye alanının değeri de silinir ve oyunda tahmin olur (şema aynı alanı hem resmî hem basın listesinde tutmaz).
 */
export function distributionPack(input: DataPack): { pack: DataPack; report: DistributionReport } {
  const pack = JSON.parse(JSON.stringify(packBase(input))) as DataPack;
  const lic = new Map<string, PackLicence>();
  const sources: Record<PackLicence, number> = { open: 0, attribution: 0, nonCommercial: 0, unknown: 0 };
  for (const s of pack.sources ?? []) {
    const l = sourceLicence(s);
    lic.set(s.id, l);
    sources[l]++;
  }
  const restricted = (src: string | undefined): boolean => src !== undefined && !licenceDistributable(lic.get(src) ?? 'unknown');
  const removed: DistributionReport['removed'] = { factMarks: 0, factValues: {}, deals: 0, links: 0, profiles: 0, importMarks: 0, seasons: 0, cited: 0, squadSources: 0, bios: 0, clubDebts: 0 };
  const kept = { moves: 0, loans: 0, lefts: 0, sids: 0 };
  const sidPrefixes = new Set<string>();
  for (const s of pack.sources ?? []) if (s.item !== undefined && s.key === undefined && restricted(s.id)) sidPrefixes.add(s.id);
  let players = 0;
  for (const team of teamsOf(pack)) {
    if (team.squad && restricted(team.squad.src)) {
      delete team.squad;
      removed.squadSources++;
    }
    if (team.debt && restricted(team.debt.src)) {
      delete team.debt;
      removed.clubDebts++;
    }
    for (const p of team.players ?? []) {
      let lost = false;
      for (const field of PACK_FACTS) {
        const f = p.facts?.[field];
        if (!f || !restricted(f.src)) continue;
        delete p.facts![field];
        removed.factMarks++;
        lost = true;
        if (REMOVABLE.includes(field) && dropValue(p, field)) {
          removed.factValues[field] = (removed.factValues[field] ?? 0) + 1;
        }
      }
      if (p.facts && Object.keys(p.facts).length === 0) delete p.facts;
      if (p.deal && restricted(p.deal.src)) {
        delete p.deal;
        removed.deals++;
        lost = true;
      }
      if (p.link && restricted(p.link.src)) {
        delete p.link;
        removed.links++;
      }
      if (p.prof && restricted(p.prof.src)) {
        delete p.prof;
        removed.profiles++;
        lost = true;
      }
      if (p.bio && restricted(p.bio.src)) {
        delete p.bio;
        delete p.no;
        delete p.since;
        delete p.car;
        delete p.intl;
        delete p.nat2;
        delete p.press;
        removed.bios++;
        lost = true;
      }
      for (const [field, mark] of Object.entries(p.imp ?? {})) {
        if (!mark || !restricted(mark.src)) continue;
        delete p.imp![field];
        removed.importMarks++;
        lost = true;
        const [holder, key] = field.split('.') as [string, string];
        if (holder === 'attrs' && p.attrs) delete p.attrs[key];
        if (holder === 'stats') delete p.stats;
        if (holder === 'deal') delete p.deal;
      }
      if (p.imp) {
        // İstatistik bloğu bütündür: bloğun künyesi kalmadıysa ona dayanan işaretler de anlamsızdır.
        if (p.stats === undefined) for (const k of Object.keys(p.imp)) if (k.startsWith('stats.')) delete p.imp[k];
        if (p.deal === undefined) for (const k of Object.keys(p.imp)) if (k.startsWith('deal.')) delete p.imp[k];
        if (Object.keys(p.imp).length === 0) delete p.imp;
      }
      if (p.attrs && Object.keys(p.attrs).length === 0) delete p.attrs;
      if (p.seasons) {
        const keep = p.seasons.filter((x) => !restricted(x.src));
        if (keep.length !== p.seasons.length) {
          removed.seasons += p.seasons.length - keep.length;
          lost = true;
        }
        if (keep.length > 0) p.seasons = keep;
        else delete p.seasons;
      }
      if (p.sl !== undefined && restricted(headSource(p.sl))) {
        removed.seasons += p.sl.split(';').length - 1;
        delete p.sl;
        lost = true;
      }
      if (p.ct !== undefined && restricted(headSource(p.ct))) {
        delete p.ct;
        removed.cited++;
        lost = true;
      }
      if (p.move && restricted(p.move.src)) kept.moves++;
      if (p.loan && restricted(p.loan.src)) kept.loans++;
      if (p.left && restricted(p.left.src)) kept.lefts++;
      if (p.sid !== undefined && sidPrefixes.size > 0 && [...sidPrefixes].some((id) => p.sid!.startsWith(`${id.split('-')[0]}:`))) kept.sids++;
      if (lost) players++;
    }
  }
  // Artık hiçbir yerde anılmayan kısıtlı kaynaklar listeden çıkar; anılanlar (yapısal kayıtlar, kural künyeleri) kalır.
  const all = pack.sources ?? [];
  const rest = JSON.stringify({ ...pack, sources: [] });
  const inLines = lineSources(pack);
  if (pack.sources) pack.sources = all.filter((s) => !restricted(s.id) || rest.includes(`"${s.id}"`) || inLines.has(s.id));
  const report: DistributionReport = {
    sources, restricted: [...lic.entries()].filter(([, l]) => !licenceDistributable(l)).map(([id]) => id).sort(), removed, kept, players,
  };
  return { pack: validatePack(pack), report };
}

/**
 * Dağıtım denetimi (derleme anahtarı): pakette hâlâ anılan kısıtlı kaynakların kimlikleri. Boşsa paket dağıtıma
 * uygundur; doluysa dağıtım derlemesi durmalıdır (bkz. `distributionPack` raporundaki "karar gerekir" kayıtları).
 */
export function distributionIssues(pack: DataPack): string[] {
  const base = packBase(pack);
  const rest = JSON.stringify({ ...base, sources: [] });
  const inLines = lineSources(base);
  return (base.sources ?? []).filter((s) => !licenceDistributable(sourceLicence(s)) && (rest.includes(`"${s.id}"`) || inLines.has(s.id))).map((s) => s.id).sort();
}
