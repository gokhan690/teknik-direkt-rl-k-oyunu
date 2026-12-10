/** Paket editöründeki metin alanlarını listeye çeviren yardımcılar. */

/** "a, b, c" ya da satır satır yazılmış listeyi ayırır; boşları ve yinelenenleri atar. */
export function parseList(text: string): string[] {
  return [...new Set(text.split(/[,\n]/).map((item) => item.trim()).filter((item) => item !== ''))];
}

/** "Şehir; nüfus (bin)" satırlarını ayırır; nüfusu okunamayan satır 100 sayılır. */
export function parseCities(text: string): { name: string; pop: number }[] {
  const out = new Map<string, number>();
  for (const line of text.split('\n')) {
    const [rawName, rawPop] = line.split(';');
    const name = (rawName ?? '').trim();
    if (name === '') continue;
    const pop = Number((rawPop ?? '').trim().replace(',', '.'));
    out.set(name, Number.isFinite(pop) && pop > 0 ? pop : 100);
  }
  return [...out].map(([name, pop]) => ({ name, pop }));
}
