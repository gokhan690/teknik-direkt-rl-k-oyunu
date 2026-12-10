/**
 * Maç durumunun tipleri. Durum düz veridir: maç yarıda kaydedilip yüklenebilir ve kaldığı yerden
 * aynı sonuca varır. Türetilmiş değerler (bölge güç haritası) durumda tutulmaz, bkz. prepare.ts.
 */

import type { ClubId, PlayerId, Tactic } from '../model/state';

/** Olay türleri. Sayılar kayıt formatının parçasıdır. */
export const EV = {
  kickoff: 0,
  goal: 1,
  shotSaved: 2,
  shotOff: 3,
  shotBlocked: 4,
  post: 5,
  corner: 6,
  foul: 7,
  yellow: 8,
  red: 9,
  secondYellow: 10,
  penalty: 11,
  penaltyMissed: 12,
  offside: 13,
  injury: 14,
  sub: 15,
  halfTime: 16,
  fullTime: 17,
  attack: 18,
  tackle: 19,
  freeKick: 20,
  secondHalf: 21,
  tactic: 22,
  ownGoal: 23,
} as const;

/** Şut türleri (olayın `x` alanında taşınır). */
export const SHOT = { close: 0, long: 1, header: 2, oneOnOne: 3, freeKick: 4, penalty: 5 } as const;

/**
 * Maç olayı. Metin içermez; arayüz türden ve oyunculardan anlatım üretir.
 * `z` sahadaki mutlak bölgedir: dilim × 3 + koridor, ev sahibinin kalesinden (dilim 0) bakışla.
 */
export interface MatchEvent {
  /** Dakika (1..45, 46..90). */
  m: number;
  /** Uzatma dakikası (45+2 → m 45, a 2); normal sürede 0. */
  a: number;
  t: number;
  /** Olayın tarafı: 0 ev sahibi, 1 deplasman. */
  s: number;
  /** Birincil oyuncu (yoksa -1). */
  p: PlayerId;
  /** İkincil oyuncu: asist, faul yapılan, giren oyuncu (yoksa -1). */
  q: PlayerId;
  z: number;
  /** Türe özgü ek bilgi (şut türü, sakatlık türü…). */
  x: number;
}

export interface TeamStats {
  /** Topa sahip olunan süre (sn). */
  poss: number;
  shots: number;
  onTarget: number;
  xg: number;
  corners: number;
  fouls: number;
  yellows: number;
  reds: number;
  offsides: number;
  passes: number;
  passOk: number;
  tackles: number;
  saves: number;
  pens: number;
}

/** Oyuncu sayaçları (puan hesabı için). */
export const CT = {
  pass: 0, passOk: 1, key: 2, drib: 3, dribOk: 4, tackle: 5, intercept: 6, shot: 7, onTarget: 8, goal: 9,
  assist: 10, save: 11, foul: 12, fouled: 13, aerial: 14, aerialWon: 15, lost: 16, conceded: 17, scoredOn: 18,
  ownGoal: 19,
} as const;
export const CT_COUNT = 20;

export interface MatchPlayer {
  id: PlayerId;
  side: number;
  /** Maç başındaki özelliklerin kopyası (ATTR sırası). */
  attrs: number[];
  /** Mevki yatkınlıkları (POS sırası). */
  fam: number[];
  /** Günlük form çarpanı (istikrar özelliğinden, maç başında belirlenir). */
  form: number;
  morale: number;
  injuryProne: number;
  temperament: number;
  /** Kondisyon 0..100; maç içinde düşer. */
  cond: number;
  /** Sahadaki yeri: 0..10 ilk 11 mevkisi, -1 yedek, -2 oyundan çıktı. */
  slot: number;
  /** Oyuna girdiği ve çıktığı an (`elapsed` cinsinden; -1 = yok). */
  onAt: number;
  offAt: number;
  yellow: number;
  red: boolean;
  /** Maçta aldığı sakatlığın türü (-1 = yok). */
  injury: number;
  c: number[];
}

export interface MatchTeam {
  club: ClubId;
  tactic: Tactic;
  /** Mevki başına oyuncu indeksi (`players` dizisine); boşsa -1. */
  xi: number[];
  subsLeft: number;
  /** Sakatlık nedeniyle boşalan ve değişiklikle doldurulabilecek mevki (-1 = yok). */
  vacant: number;
  /** YZ'nin skora göre oynattığı mentalitenin tabanı. */
  baseMentality: number;
  /** Kulübün haftalık antrenman odağı (6 duran top, 7 taktik uyum maça küçük katkı verir). */
  drill: number;
  stats: TeamStats;
}

export interface MatchState {
  fixture: number;
  clubs: [ClubId, ClubId];
  /** Maçın RNG durumu (4 × uint32). */
  rng: number[];
  /** 0 başlamadı, 1 ilk yarı, 2 devre arası, 3 ikinci yarı, 4 bitti. */
  period: number;
  /** Maç saati (sn). İkinci yarı 2700'den başlar. */
  sec: number;
  /** Oynanan gerçek süre (sn): uzatmalar dahil, devre arası sıçraması hariç. */
  elapsed: number;
  /** Bu yarının biteceği saniye; uzatma belirlenene kadar 0. */
  periodEnd: number;
  /** Bu yarıda biriken duraklama (sn); uzatma süresini belirler. */
  stop: number;
  added: [number, number];
  nextTick: number;
  score: [number, number];
  /** Topa sahip taraf ve topun yeri (hücum eden tarafın bakışıyla dilim 0..5, koridor 0..2). */
  side: number;
  band: number;
  lane: number;
  /** Top sahibinin mevki indeksi (0..10). */
  carrier: number;
  /** Son pası veren mevki indeksi (asist için; -1 = yok). */
  assist: number;
  /** Top ceza sahasına nasıl geldi: 0 belirsiz, 1 pas, 2 dripling, 3 kesme pas (fırsat kalitesi için). */
  via: number;
  /** Santrayı yapacak taraf (golden sonra); bekleyen santra yoksa -1. */
  restart: number;
  teams: [MatchTeam, MatchTeam];
  players: MatchPlayer[];
  events: MatchEvent[];
  /** Anlatım olayları da üretilsin mi (yalnızca izlenen maçta). Sonucu etkilemez. */
  verbose: boolean;
  /** Tarafı YZ mi yönetiyor. */
  auto: [boolean, boolean];
  /** İşlenen eylem sayısı (anlatım seyreltmesi için). */
  steps: number;
  /** Topun son el değiştirmesinden beri oynanan eylem sayısı (kontra atak ve karşı baskı penceresi için). */
  since: number;
  subsAllowed: number;
}

export interface ReportPlayer {
  id: PlayerId;
  name: string;
  side: number;
  /** Oynadığı mevki (POS indeksi); hiç oynamadıysa -1. */
  pos: number;
  started: boolean;
  mins: number;
  /** Maç puanı ×10; oynamadıysa 0. */
  rating: number;
  goals: number;
  assists: number;
  yellow: number;
  red: boolean;
  shots: number;
  passes: number;
  passOk: number;
  tackles: number;
  saves: number;
}

export interface MatchReport {
  fixture: number;
  comp: number;
  round: number;
  day: number;
  clubs: [ClubId, ClubId];
  score: [number, number];
  stats: [TeamStats, TeamStats];
  players: ReportPlayer[];
  events: MatchEvent[];
  motm: PlayerId;
  att: number;
}
