/* eslint-disable @typescript-eslint/no-explicit-any -- tiplenmemiş .mjs hattı ile köprü */
/** `scripts/profil/index.mjs` tipleri (testler TypeScript'ten içe aktarır). */
export interface KaynakSatiri { lang: string; revid: number; ts?: string | null; heading?: string; text: string }
export interface Giris { key: string; pos: string; idConf?: string; sources: KaynakSatiri[] }
export interface Alisanlik { h: string; conf: number; neden: string; src: [string, number][] }
export interface Sonuc { key: string; pos: string; habits: Alisanlik[]; arch: string | null; flag: string | null; elenen: { h: string; neden: string }[] }
export interface BirlesikAlisanlik { h: string; conf: number; readers: number; src: [string, number][] }
export interface BirlesikKayit { key: string; pos: string; priority?: number; league?: string; habits: BirlesikAlisanlik[]; arch: string | null; traits: { plus: string[]; minus: string[] }; flag: string | null }
export interface CiktiKaydi { fp: string; tur: 'cited' | 'noStyle'; prof?: Record<string, unknown> }
export const IZINLI: Set<string>;
export const UA: string;
export const DILLER: string[];
export class HatHatasi extends Error { kod: number }
export function getir(url: string, params: Record<string, string>, sec: { ham: string; post?: boolean; aralikMs?: number; fetchFn?: typeof fetch; denemeSayisi?: number }): Promise<any>;
export function okurBirlestir(girdi: Map<string, any>, birinci: Map<string, any>, ikinci: Map<string, any>): { sonuc: BirlesikKayit[]; sayac: Record<string, number> };
export function okurDogrula(girisler: any[], cikislar: any[]): string[];
export function ciktiKaydi(r: BirlesikKayit, o: { tarih: string; elleAtif?: Record<string, [string, number][]> }): CiktiKaydi;
export function paketUygula(paket: any, anahtarlar: Map<any, string>, cikti: CiktiKaydi[], o?: { kaynak?: any }): { cited: number; noStyle: number; bilinmeyen: string[]; editorYerineGecen: number; editorKalan: number };
export function esle(oyuncular: any[], baglar: Map<string, string>, ogeler: Map<string, any>): { kabul: Map<string, any>; red: Map<string, string> };
export function esleTek(oyuncu: any, oge: any): { kabul: boolean; conf?: 'high' | 'medium' | 'low'; via: string; kulupDestek?: boolean };
export function kulupBenzer(paketKulubu: string, kaynakKulupleri: string[], enFazlaFark?: number): boolean;
export function uzaklik(a: string, b: string): number;
export function cumleler(metin: string): string[];
export function kanitla(kaynak: KaynakSatiri, kurallar: any): Record<string, { acik: number; zayif: number; cumleler: number[] }>;
export function guvenHesapla(destek: { lang: string; revid: number; ts?: string | null; acik: number; zayif: number }[], ayar: { eskiYil: number }, bugunIso: string): { conf: 0 | 2 | 3; neden: string };
export function bolumler(dil: string, viki: string): { baslik: string; metin: string }[];
export function duzMetin(s: string): string;
export function kaynakSatirlari(dil: string, sayfa: any): any[];
export function hamDizin(o?: { olustur?: boolean }): string;
export function jsonOku(yol: string): any;
export function jsonlOku(yol: string): any[];
export function parmakIzi(anahtar: string): string;
export function sozluk(): any;
export function siniflandir(giris: Giris, kurallar: any, bugunIso: string): Sonuc;
