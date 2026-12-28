import i18next, { type TFunction } from 'i18next';
import { beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_PACK } from '../../engine/datapack/defaultPack';
import en from './en.json';
import { cupName } from './cup';
import { inboxParams } from './inbox';
import { leagueLabel, nationName, teamName } from './nations';
import tr from './tr.json';

let T: TFunction;
let E: TFunction;
beforeAll(async () => {
  const i18n = i18next.createInstance();
  await i18n.init({ resources: { tr: { translation: tr }, en: { translation: en } }, lng: 'tr', interpolation: { escapeValue: false } });
  T = i18n.getFixedT('tr');
  E = i18n.getFixedT('en');
});

describe('ülke adları', () => {
  it('pakette olan her ülkenin iki dilde de adı vardır; Türkçesi paketteki addır', () => {
    const names = tr.nation as Record<string, string>;
    const foreign = en.nation as Record<string, string>;
    for (const n of DEFAULT_PACK.nations) {
      expect(names[n.code], n.code).toBe(n.name);
      expect(foreign[n.code], n.code).toBeTruthy();
      expect(nationName(T, n.name)).toBe(n.name);
      expect(nationName(E, n.name)).toBe(foreign[n.code]);
    }
    expect(new Set(Object.values(names)).size).toBe(Object.keys(names).length);
    expect(new Set(Object.values(foreign)).size).toBe(Object.keys(foreign).length);
  });

  it('İngilizce adlarda Türkçeye özgü harf yalnız Türkiye ve Curaçao içindedir', () => {
    expect(Object.values(en.nation).filter((n) => /[çğıöşüÇĞİÖŞÜ]/.test(n))).toEqual(['Türkiye', 'Curaçao']);
  });

  it('kupa adı, lig etiketi, gelen kutusu ve milli takım adı etkin dilde yazılır', () => {
    expect(cupName(T, { kind: 0, nationName: 'Almanya' })).toBe('Almanya Kupası');
    expect(cupName(E, { kind: 0, nationName: 'Almanya' })).toBe('Germany Cup');
    expect(leagueLabel(E, 'Almanya · Birinci Lig')).toBe('Germany · Birinci Lig');
    expect(leagueLabel(E, 'Birinci Lig')).toBe('Birinci Lig');
    expect(inboxParams(E, { params: { nation: 'İspanya' } }, undefined).nation).toBe('Spain');
    expect(teamName(E, { code: 'GER', name: 'Almanya', short: 'Almanya' })).toEqual({ code: 'GER', name: 'Germany', short: 'Germany' });
  });

  it('kulüp adı ve editörde yazılmış ülke olduğu gibi kalır', () => {
    const club = { code: 'MAL', name: 'Mali', short: 'Mali' };
    expect(teamName(E, club)).toBe(club);
    expect(nationName(E, 'Hayaliya')).toBe('Hayaliya');
  });
});
