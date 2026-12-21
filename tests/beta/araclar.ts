/** Beta testleri için yardımcılar (hepsi sentetik; gerçek ad/veri yok). */
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

/* eslint-disable @typescript-eslint/no-explicit-any */
export type Modul = Record<string, any>;

export const yukleBeta = (ad: string): Promise<Modul> =>
  import(/* @vite-ignore */ new URL(`../../scripts/beta/${ad}.mjs`, import.meta.url).href) as Promise<Modul>;

export const yukleArac = (ad: string): Promise<Modul> =>
  import(/* @vite-ignore */ new URL(`../../scripts/apifootball/${ad}.mjs`, import.meta.url).href) as Promise<Modul>;

export const REPO = new URL('../../', import.meta.url).pathname;

export const gecici = (onek = 'beta-'): string => mkdtempSync(join(tmpdir(), onek));

export const yaz = (kok: string, rel: string, icerik: string | Buffer): string => {
  const p = join(kok, ...rel.split('/'));
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, icerik);
  return p;
};

export interface Yanit { kod: number; baslik: Record<string, string | string[] | undefined>; govde: string }

/** Ham HTTP isteği (yol AYRIŞTIRILMADAN gönderilir; Host başlığı değiştirilebilir). */
export function getir(port: number, yol: string, { yontem = 'GET', host }: { yontem?: string; host?: string } = {}): Promise<Yanit> {
  return new Promise((coz, red) => {
    const r = request({ host: '127.0.0.1', port, path: yol, method: yontem, headers: { Host: host ?? `127.0.0.1:${port}` } }, (c) => {
      const parcalar: Buffer[] = [];
      c.on('data', (b: Buffer) => parcalar.push(b));
      c.on('end', () => coz({ kod: c.statusCode ?? 0, baslik: c.headers, govde: Buffer.concat(parcalar).toString('utf8') }));
    });
    r.on('error', red);
    r.end();
  });
}
