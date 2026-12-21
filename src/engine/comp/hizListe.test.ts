import { describe, expect, it } from 'vitest';
import type { ClubId, GameState, Player, PlayerId } from '../model/state';
import { newGame, play } from '../testkit';
import { squadOf } from '../world/lookup';
import { isListYouth } from './registration';
import { buildList, listMemoAudit, euroContext, euroListOpen, euroListOpenIn, euroOpenAudit, listCap, TRAINED_ASSOC, TRAINED_CLUB, TRAINED_NONE, trainedFor, type ListCount } from './registration';
import { contListRule, leagueListRule, ruleFact, ruleFactUncached, type ListRule } from './ruleBook';

void (null as unknown as ListCount);

/** Eski (her karar için baştan sayan) kurucu: yeni kurucunun eşdeğerlik ölçütü. */
function buildListReference(state: GameState, clubId: ClubId, squad: readonly Player[], rule: ListRule, keep: readonly PlayerId[]): PlayerId[] {
  const levels = new Map<PlayerId, number>();
  for (const p of squad) levels.set(p.id, rule.local > 0 ? trainedFor(state, p, clubId).level : TRAINED_NONE);
  const ranked = [...squad].sort((a, b) => b.ca - a.ca || a.id - b.id);
  // Korunanlar: kullanıcının listeye yazdığı genç de korunur; boş yerlere yalnızca liste dışı genç olmayanlar girer.
  const list: Player[] = ranked.filter((p) => keep.includes(p.id));
  const byCa = ranked.filter((p) => !isListYouth(state, p));
  const counts = () => {
    let c = 0;
    let a = 0;
    for (const p of list) {
      const level = levels.get(p.id)!;
      if (level === TRAINED_CLUB) c++;
      else if (level === TRAINED_ASSOC) a++;
    }
    return [c, a] as const;
  };
  const fits = (extra: Player | null): boolean => {
    let [c, a] = counts();
    if (extra) {
      const level = levels.get(extra.id)!;
      if (level === TRAINED_CLUB) c++;
      else if (level === TRAINED_ASSOC) a++;
    }
    return list.length + (extra ? 1 : 0) <= Math.min(rule.max, listCap(rule, c, a));
  };
  // Korunan liste kotayı bozuyorsa: en zayıf yetişmemiş (sonra federasyonda yetişmiş) oyuncular çıkar.
  while (!fits(null) && list.length > 0) {
    let drop = -1;
    for (let i = list.length - 1; i >= 0 && drop < 0; i--) if (levels.get(list[i]!.id) === TRAINED_NONE) drop = i;
    for (let i = list.length - 1; i >= 0 && drop < 0; i--) if (levels.get(list[i]!.id) === TRAINED_ASSOC) drop = i;
    list.splice(drop < 0 ? list.length - 1 : drop, 1);
  }
  const isKeeper = (p: Player) => p.pos[0]! >= 15;
  const keepers = () => list.filter(isKeeper).length;
  // İki geçiş: sonradan eklenen yetişmiş oyuncu kotayı açınca ilk geçişte giremeyen yetişmemiş oyuncu girebilir.
  for (let pass = 0; pass < 2; pass++) {
    for (const p of byCa) {
      if (list.length >= rule.max) break;
      if (list.includes(p)) continue;
      if (isKeeper(p) && keepers() >= 3) continue;
      if (fits(p)) list.push(p);
    }
  }
  // En az iki kaleci: yer yoksa en zayıf kaleci olmayan çıkar (kotayı bozmayacak biçimde).
  for (const gk of byCa.filter(isKeeper)) {
    if (keepers() >= 2) break;
    if (list.includes(gk)) continue;
    if (list.length >= rule.max || !fits(gk)) {
      const out = [...list].reverse().find((p) => !isKeeper(p) && levels.get(p.id)! <= levels.get(gk.id)!);
      if (!out) continue;
      list.splice(list.indexOf(out), 1);
    }
    if (fits(gk)) list.push(gk);
  }
  return list.map((p) => p.id).sort((a, b) => a - b);
}


const rules: ListRule[] = [contListRule(), leagueListRule('ENG', 1)!, { max: 18, local: 6, club: 2, status: 0 }, { max: 25, local: 0, club: 0, status: 0 }];

describe('kayıt listesi kurucusu (hız turu 4)', () => {
  it('yeni kurucu eski kurucuyla aynı: bütün kulüpler, farklı günler, korunan listelerle', () => {
    const g = newGame('hiz-liste', 2);
    let checked = 0;
    for (let round = 0; round < 3; round++) {
      for (const club of g.clubs) {
        const squad = squadOf(g, club);
        for (const rule of rules) {
          const none: PlayerId[] = [];
          expect(buildList(g, club.id, squad, rule, none)).toEqual(buildListReference(g, club.id, squad, rule, none));
          const keep = squad.filter((_, i) => i % 3 === round).map((p) => p.id);
          expect(buildList(g, club.id, squad, rule, keep)).toEqual(buildListReference(g, club.id, squad, rule, keep));
          const all = squad.slice(0, 22).map((p) => p.id);
          expect(buildList(g, club.id, squad, rule, all)).toEqual(buildListReference(g, club.id, squad, rule, all));
          checked += 3;
        }
      }
      play(g, 40);
    }
    expect(checked).toBeGreaterThan(500);
  });

  it('kıta listesi bağlamı euroListOpen ile aynı (dönem açık ve kapalıyken)', () => {
    const g = newGame('hiz-euro', 3);
    euroOpenAudit.on = true;
    euroOpenAudit.checks = 0;
    try {
      for (let step = 0; step < 8; step++) {
        const ctx = euroContext(g);
        for (const club of g.clubs) expect(euroListOpenIn(g, club, ctx)).toBe(euroListOpen(g, club));
        play(g, 45);
      }
    } finally {
      euroOpenAudit.on = false;
    }
    expect(euroOpenAudit.checks).toBeGreaterThan(0);
  });

  it('liste belleği: aynı kadroda bellekten, değişen kadroda baştan; sonuç her zaman eski kurucuyla aynı', () => {
    const g = newGame('hiz-liste-bellek', 5);
    listMemoAudit.on = true;
    listMemoAudit.hits = 0;
    try {
      for (let round = 0; round < 3; round++) {
        for (const club of g.clubs) {
          const squad = squadOf(g, club);
          for (const rule of rules) {
            const first = buildList(g, club.id, squad, rule, []);
            expect(buildList(g, club.id, squad, rule, [])).toEqual(first);
            expect(first).toEqual(buildListReference(g, club.id, squad, rule, []));
          }
          // Yetenek değişince imza değişir: eski sonuç dönmez.
          const top = squad[0]!;
          top.ca += 7;
          for (const rule of rules) expect(buildList(g, club.id, squad, rule, [])).toEqual(buildListReference(g, club.id, squad, rule, []));
          top.ca -= 7;
        }
        play(g, 30);
      }
    } finally {
      listMemoAudit.on = false;
    }
    expect(listMemoAudit.hits).toBeGreaterThan(100);
  });

  it('kural belleği belleksiz aramayla aynı', () => {
    for (const [target, family] of [['contA', 'list'], ['contA', 'quota'], ['league:ENG:1', 'list'], ['league:XXX:9', 'list']] as const) {
      expect(ruleFact(target, family)).toBe(ruleFactUncached(target, family));
      expect(ruleFact(target, family)).toBe(ruleFactUncached(target, family));
    }
    const f = ruleFactUncached('league:ENG:1', 'list')!;
    expect(leagueListRule('ENG', 1)).toEqual({ max: f.real.max, local: f.real.local, club: f.real.club, status: f.status });
    expect(leagueListRule('ENG', 7)).toBeNull();
    const c = ruleFactUncached('contA', 'list')!;
    expect(contListRule()).toEqual({ max: c.real.max, local: c.real.local, club: c.real.club, status: c.status });
  });
});

void listCap; void TRAINED_ASSOC; void TRAINED_CLUB; void isListYouth; void (null as unknown as [ClubId, GameState, Player]);
