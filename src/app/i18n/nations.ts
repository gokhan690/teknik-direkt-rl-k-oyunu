/**
 * Ülke adları. Motor ve veri paketi ülkeyi Türkçe adıyla taşır (kayıtta da öyle durur); gösterilecek ad burada etkin dile çevrilir.
 * Tabloda olmayan ad (editörde yazılmış ülke) olduğu gibi kalır.
 */

import type { TFunction } from 'i18next';
import tr from './tr.json';

const CODES: ReadonlyMap<string, string> = new Map(Object.entries(tr.nation).map(([code, name]) => [name, code]));

export function nationName(t: TFunction, name: string): string {
  const code = CODES.get(name);
  return code ? t(`nation.${code}`) : name;
}

/** "Ülke · Lig" etiketi (başka ülkenin ligi): yalnız ülke bölümü çevrilir. */
export function leagueLabel(t: TFunction, label: string): string {
  const cut = label.indexOf(' · ');
  return cut < 0 ? label : nationName(t, label.slice(0, cut)) + label.slice(cut);
}

/** Milli maçta takımların yerinde ülkeler durur; kulüp olduğu gibi döner. */
export function teamName<T extends { code: string; name: string; short: string }>(t: TFunction, team: T): T {
  if (CODES.get(team.name) !== team.code) return team;
  const name = nationName(t, team.name);
  return { ...team, name, short: name };
}

export function teamNames<T extends { code: string; name: string; short: string }>(t: TFunction, teams: readonly [T, T]): [T, T] {
  return [teamName(t, teams[0]), teamName(t, teams[1])];
}
