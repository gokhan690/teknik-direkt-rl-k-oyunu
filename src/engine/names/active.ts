/**
 * Gösterim bağlamı: `NameBook.withDisplay` çalışırken etkin olan, YALNIZ görünüm (sorgu) sırasında geçerli, eşzamanlı ve
 * oyun durumuna yazılmayan küçük tablo. İki işe yarar:
 * - Görünümler paket kaydını kulüp ADIYLA arar (`packTeam`, kapsam görünümü); gösterimde kulüp adı geçici olarak gerçek ad
 *   olduğundan arama özgün (kurgusal) adla yapılır (`clubPackName`).
 * - Stadyum adı durumda değil pakette durur; gösterimde kulüp kimliğine göre gerçek stadyum adı verilir (`displayGround`).
 * Bağlam dışında (gerçek isim modu kapalı ya da paket yok) her iki işlev de girdiyi olduğu gibi döndürür.
 */

import type { Club } from '../model/state';

export interface ActiveDisplay {
  /** Kulüp kimliği → özgün (kurgusal) kulüp adı. */
  orig: ReadonlyMap<number, string>;
  /** Kulüp kimliği → gerçek stadyum adı. */
  ground: ReadonlyMap<number, string>;
  /** Oyuncu kimliği → resmi tam ad (yalnız paket `tam` verdiyse). */
  playerFull: ReadonlyMap<number, string>;
  /** Menajer (hoca) kimliği → resmi tam ad. */
  managerFull: ReadonlyMap<number, string>;
  /** Oyuncu kimliği → arama takma adları (kurgusal ad ve resmi tam ad): gerçek mod aramada bunlarla da bulunur. */
  alias: ReadonlyMap<number, readonly string[]>;
  /**
   * Paketteki (kurgusal) kulüp adı → gerçek ad: biyografideki kariyer satırları gibi pakette ham dize olarak duran kulüp adları
   * için. Belirsiz ya da eşleşmemiş adda null (ad olduğu gibi gösterilir). Verilmezse çeviri yok.
   */
  clubText?: (name: string) => string | null;
}

let active: ActiveDisplay | null = null;

export function enterDisplay(display: ActiveDisplay): void {
  active = display;
}

export function leaveDisplay(): void {
  active = null;
}

/** Kulübün paketteki (kurgusal) adı: gösterim sırasında `club.name` gerçek ad olabilir, arama için bu kullanılır. */
export function clubPackName(club: Club): string {
  return active?.orig.get(club.id) ?? club.name;
}

/**
 * Kulübün stadyum adı: gösterimde gerçek ad varsa o. Gerçek adı olan (eşleşmiş) kulüpte gerçek stadyum adı yoksa kurgusal
 * stadyum adı GÖSTERİLMEZ (boş döner); eşleşmemiş kulüpte ve bağlam dışında verilen (paketteki) ad.
 */
export function displayGround(club: Club, fallback: string): string {
  if (active === null) return fallback;
  return active.ground.get(club.id) ?? (active.orig.has(club.id) ? '' : fallback);
}

/**
 * Kulüp başkanı: paketteki ad da gerçek kişiden benzetilmiştir; gerçek adı olan bir kulüpte benzetilmiş başkan adı
 * gösterilmez (boş döner). Aksi halde verilen ad.
 */
export function displayPresident(club: Club, fallback: string): string {
  return active?.orig.has(club.id) ? '' : fallback;
}

/** Oyuncunun resmi tam adı (gösterimde ve pakette varsa); yoksa undefined. Bağlam dışında her zaman undefined. */
export function displayPlayerFull(playerId: number): string | undefined {
  return active?.playerFull.get(playerId);
}

/** Hocanın (menajerin) resmi tam adı; yoksa undefined. */
export function displayManagerFull(managerId: number): string | undefined {
  return active?.managerFull.get(managerId);
}

/** Paketteki ham kulüp adının gösterimdeki hâli: gerçek kipte eşleşmiş kulübün gerçek adı, yoksa verilen ad. */
export function displayClubText(name: string): string {
  return active?.clubText?.(name) ?? name;
}

/** Aramada gösterilen adın dışında eşleşecek adlar (kurgusal ad, resmi tam ad). Bağlam dışında boş. */
export function searchAliases(playerId: number): readonly string[] {
  return active?.alias.get(playerId) ?? [];
}
