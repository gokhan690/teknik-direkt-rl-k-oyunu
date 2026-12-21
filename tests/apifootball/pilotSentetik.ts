/**
 * "Dört büyük kulüp" pilotunun SENTETİK taklidi (gerçek ad/veri yok): 4 kulüp × 32 oyuncu, API'de olmayanlar, istatistiği olmayanlar, az dakikalılar,
 * oyunda kaydı olmayan (`game: null`) oyuncu, mükerrer / şüpheli kopya / hazırlık satırları, kaynaklı özellik ve editör profili içerir.
 * Rapor ve kural testleri ile örnek raporun üretimi bunu kullanır.
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { POS_KEYS } from '../../src/engine/model/attrs';
import { egriDolgusuEkle, yukle } from './araclar';
import { sahteEsit } from './sentetikHam';

/* eslint-disable @typescript-eslint/no-explicit-any */
export const KULUP = [
  { id: 5001, oyun: 'Klub Alfa', api: 'Klup Alfa SK' }, { id: 5002, oyun: 'Klub Bravo', api: 'Klup Bravo FK' },
  { id: 5003, oyun: 'Klub Delta', api: 'Klup Delta SK' }, { id: 5004, oyun: 'Klub Gamma', api: 'Klup Gamma FK' },
];
const KOD = ['GK', 'DC', 'DC', 'DC', 'DC', 'DL', 'DL', 'DR', 'DM', 'DM', 'MC', 'MC', 'MC', 'ML', 'MR', 'ML', 'AMC', 'AMC', 'ST', 'ST', 'ST', 'MC', 'DC', 'ST', 'ML', 'DL', 'MC', 'ST', 'DC', 'MC', 'MC', 'ST'];
const KABA: Record<string, string> = { GK: 'G', DC: 'D', DL: 'D', DR: 'D', DM: 'M', MC: 'M', ML: 'M', MR: 'M', AMC: 'M', ST: 'F' };
const API_POZ: Record<string, string> = { G: 'Goalkeeper', D: 'Defender', M: 'Midfielder', F: 'Attacker' };
const POS_INDEX: Record<string, string> = { GK: 'GK', DC: 'CB', DL: 'LB', DR: 'RB', DM: 'DM', MC: 'CM', ML: 'LM', MR: 'RM', AMC: 'AM', ST: 'ST' };

const kar = (c: number, i: number, k: number) => (((c + 3) * 7919 + (i + 5) * 104729 + k * 1299709) % 1000) / 1000; // deterministik 0..1

function satir(takim: number, lig: number, sezon: number, min: number, kaba: string, q: number, ligAdi = 'Lig Bir', ulke = 'Turkey') {
  const k = min / 90;
  const g = kaba === 'G';
  const bazSut = kaba === 'F' ? 2.6 : kaba === 'M' ? 1.2 : 0.5;
  const sut = g ? null : Math.round(k * bazSut * (0.6 + 0.8 * q));
  const gol = g ? 0 : Math.round(k * (kaba === 'F' ? 0.42 : kaba === 'M' ? 0.12 : 0.04) * (0.4 + 1.2 * q));
  return {
    team: { id: takim, name: `Klup ${takim}` }, league: { id: lig, name: ligAdi, country: ulke, season: sezon },
    games: { appearences: Math.round(k), lineups: Math.round(k), minutes: min, position: API_POZ[kaba], rating: String((6.2 + 0.9 * q).toFixed(2)), captain: false },
    goals: { total: gol, assists: g ? 0 : Math.round(k * 0.1 * (0.5 + q)), saves: g ? Math.round(k * 3 * (0.8 + 0.4 * q)) : null, conceded: g ? Math.round(k * 1.2 * (1.4 - 0.8 * q)) : null },
    shots: { total: sut, on: sut === null ? null : Math.round(sut * 0.4) }, passes: { total: Math.round(k * (g ? 25 : 45)), key: g ? null : Math.round(k * 0.9 * (0.5 + q)), accuracy: 80 },
    tackles: { total: g ? null : Math.round(k * (kaba === 'D' ? 1.9 : 1.2) * (0.6 + 0.8 * q)), interceptions: g ? null : Math.round(k * 1.0 * (0.5 + q)), blocks: null },
    duels: { total: g ? null : Math.round(k * 8), won: g ? null : Math.round(k * 4 * (0.8 + 0.4 * q)) }, dribbles: { attempts: g ? null : Math.round(k * 1.5), success: g ? null : Math.round(k * 0.8 * (0.5 + q)), past: null },
    fouls: { drawn: Math.round(k * 1), committed: Math.round(k * 1) }, cards: { yellow: Math.round(k * 0.2), yellowred: 0, red: 0 }, penalty: { scored: 0, missed: 0, saved: 0 },
  };
}

/** Pilot klasörünü kurar. Dönüş: beklenen sayılar (testler bunlara karşı doğrular). */
export async function pilotSentetikKur(klasor: string) {
  const { Depo } = await yukle('depo');
  const depo = new Depo(klasor);
  const sezonlar = [2026, 2025, 2024, 2023].map((y) => ({ year: y, start: `${y}-08-10`, end: `${y + 1}-05-25`, current: y === 2026, coverage: { standings: true, players: true } }));
  depo.hamYaz('leagues', { country: 'Turkey' }, { response: [{ league: { id: 1001, name: 'Lig Bir', type: 'League' }, country: { name: 'Turkey', code: 'TR' }, seasons: sezonlar }], results: 1, paging: { current: 1, total: 1 } });
  depo.hamYaz('leagues', { id: 667 }, { response: [{ league: { id: 667, name: 'Club Friendlies', type: 'Cup' }, country: { name: 'World', code: null }, seasons: sezonlar }], results: 1, paging: { current: 1, total: 1 } });
  depo.hamYaz('teams', { league: 1001, season: 2025 }, { response: KULUP.map((t) => ({ team: { id: t.id, name: t.api } })), results: 4, paging: { current: 1, total: 1 } });
  writeFileSync(join(klasor, 'ligler.json'), JSON.stringify({ surum: 2, ligler: [{ ulke: 'Turkey', kod: 'TUR', kademe: 1, apiId: 1001, durum: 'dogrulandi', anahtar: 'TUR-1' }], avrupaKupalari: { durum: 'bos', kupalar: [] } }));
  writeFileSync(join(klasor, 'pilot.json'), JSON.stringify({ league: 1001, season: 2025, teams: KULUP.map((t) => t.id), ulke: 'Turkey', kademe: 1 }));

  const esit = sahteEsit();
  const klupler: any[] = [];
  const beklenen = { oyuncu: 0, apiYok: 0, istatistikYok: 0, oyunYok: 0, azDakika: 0, tekrar: 0, supheli: 0, hazirlikOyuncu: 0, kaynakli: 0 };
  let no = 1;
  KULUP.forEach((kl, c) => {
    const oyuncular: any[] = [];
    const apiListe: Record<number, any[]> = { [kl.id]: [] };
    const squad: any[] = [];
    for (let i = 0; i < 32; i++) {
      const kod = KOD[i]!;
      const kaba = KABA[kod]!;
      const q = kar(c, i, 1);
      const born = 1990 + ((c * 5 + i * 3) % 14);
      const apiId = 700000 + c * 100 + i;
      const key = `tur:oyuncu-${c}-${i}:${born}`;
      const attrV = Math.round(55 + 120 * kar(c, i, 2));
      const attrs = Array.from({ length: 53 }, (_, j) => Math.max(20, Math.min(190, attrV + ((j * 7) % 13) - 6)));
      const posFam = POS_KEYS.map(() => 0);
      posFam[POS_KEYS.indexOf(POS_INDEX[kod] as any)] = 20;
      const g = i === 31 ? null : { id: no, ca: 60 + Math.round(attrV / 2), pa: 150, attrs, clubId: c, birth: -9000, posFam, bestPos: kod, foot: 0, height: 180, weight: 75, injuryProne: 40, olculenPaket: [], habits: [], prof: null, wage: 20000 + 5000 * (i % 7), wageKaynak: i === 12 ? 'kaynakli' : 'tahmin', wageTahmin: 20000, value: 1000000,
        gridV: Array.from({ length: 31 }, (_, k) => 1000000 + (k - 15) * 50000), gridW: Array.from({ length: 31 }, (_, k) => 20000 + (k - 15) * 500 + (k > 17 ? 6000 : 0)) };
      no += 1;
      oyuncular.push({ key, first: 'Ad', last: `Soyad${c}x${i}`, line: kaba, pos: null, alt: [], nat: 'TUR', born, bd: '03-04', no: i + 1, givenAttrs: i === 10 ? ['finishing', 'passing'] : [], profBasis: i === 11 ? 'editor' : i === 12 ? 'cited' : null, imported: [], hasStats: true, deal: false, game: g });
      beklenen.oyuncu += 1;
      if (i === 31) beklenen.oyunYok += 1;
      if (i === 29 || i === 30) { beklenen.apiYok += 1; continue; } // API'de hiç yok
      const pl = { id: apiId, name: `A. Soyad${c}y${i}`, firstname: 'Ad', lastname: `Soyad${c}y${i}`, birth: { date: `${born}-03-04` }, nationality: 'Turkey' };
      squad.push({ id: apiId, name: pl.name, age: 2026 - born, number: i + 1, position: API_POZ[kaba] });
      if (i === 28) { beklenen.istatistikYok += 1; continue; } // kadroda var, istatistik satırı yok
      const stats: any[] = [];
      const yillar = i >= 25 && i <= 27 ? [2025] : [2025, 2024, 2023];
      for (const y of yillar) {
        const min = i >= 25 && i <= 27 ? 60 + i * 3 : 1500 + Math.round(kar(c, i, y) * 1400);
        let takim = kl.id;
        if (c === 1 && i === 7 && y < 2025) takim = 5001; // gerçek sezon içi transfer değil, takım değişimi
        stats.push(satir(takim, 1001, y, min, kaba, q));
        if (i % 3 === 0 && i < 25) stats.push(satir(kl.id, 667, y, 300 + Math.round(kar(c, i, 9) * 400), kaba, 0.95, 'Club Friendlies', 'World'));
      }
      if (i >= 25 && i <= 27) beklenen.azDakika += 1;
      if (i % 3 === 0 && i < 25) beklenen.hazirlikOyuncu += 1;
      if (i === 10 || i === 11 || i === 12) beklenen.kaynakli += 1;
      apiListe[kl.id]!.push({ player: pl, statistics: stats });
      // Mükerrer: aynı satır başka bir sorgudan (oyuncu kimliğiyle) geri geldi.
      if (i === 5) { depo.hamYaz('players', { id: apiId, season: 2025 }, { response: [{ player: pl, statistics: [stats[0]] }], results: 1, paging: { current: 1, total: 1 } }); beklenen.tekrar += 1; }
      // Şüpheli kopya: aynı lig-sezonda özdeş vektör başka takım kimliğiyle.
      if (c === 0 && i === 6) { depo.hamYaz('players', { team: 5002, season: 2025, page: 1, ek: 'kopya' }, { response: [{ player: pl, statistics: [{ ...stats[0], team: { id: 5002, name: 'Klup 5002' } }] }], results: 1, paging: { current: 1, total: 1 } }); beklenen.supheli += 1; }
    }
    depo.hamYaz('players/squads', { team: kl.id }, { response: [{ team: { id: kl.id, name: kl.api }, players: squad }], results: 1, paging: { current: 1, total: 1 } });
    klupler.push({ key: `TUR|1|${kl.oyun}`, id: kl.id, gameId: kl.id, name: kl.oyun, city: 'Sehir', rep: 5000, players: oyuncular });
    for (const [tid, liste] of Object.entries(apiListe)) {
      const bySezon = new Map<number, any[]>();
      for (const x of liste) for (const s of x.statistics) { const y = s.league.season; if (!bySezon.has(y)) bySezon.set(y, []); }
      depo.hamYaz('players', { team: Number(tid), season: 2025, page: 1 }, { response: liste, results: liste.length, paging: { current: 1, total: 1 } });
    }
  });
  const dok = egriDolgusuEkle({
    format: 'td-oyun-paketi-dok', surum: 2, startYear: 2026, startDay: { year: 2026, month: 7, day: 1 }, gameMatched: 128, total: 128, esit,
    nations: [{ code: 'TUR', name: 'Sentetik', wealth: 1, leagues: [{ tier: 1, name: 'Lig', clubs: klupler }] }],
  });
  writeFileSync(join(klasor, 'oyun-paketi.json'), JSON.stringify(dok));
  return beklenen;
}
