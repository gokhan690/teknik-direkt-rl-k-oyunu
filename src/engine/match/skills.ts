/** Bileşik beceri indeksleri (bkz. match/prepare.ts `MIX`). */
export const SK = {
  pass: 0, recv: 1, drib: 2, tack: 3, intc: 4, shot: 5, long: 6, headA: 7, headD: 8, cross: 9, thru: 10, run: 11,
  cover: 12, gkShot: 13, gkOne: 14, gkAir: 15, setp: 16, aggr: 17,
  // V3: penaltı atışı, korner, uzun pas, penaltı kurtarma, kaleden çıkış (ara pasına ve topa çıkış).
  pen: 18, corn: 19, lpass: 20, gkPen: 21, gkOut: 22,
} as const;
export const SK_COUNT = 23;
