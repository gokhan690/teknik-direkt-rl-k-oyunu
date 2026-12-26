import type { Tactic } from '../../engine';

/** Taktiğin bağımsız kopyası: ekran önce kopyayı değiştirir, sonra komutla gönderir. */
export function cloneTactic(tactic: Tactic): Tactic {
  return {
    ...tactic,
    defShape: tactic.defShape ? { ...tactic.defShape, map: [...tactic.defShape.map] } : null,
    slots: tactic.slots.map((s) => ({ ...s, ins: [...s.ins], mv: [...s.mv] })),
    bench: [...tactic.bench],
    watch: tactic.watch.map((w) => ({ ...w })),
    pieces: { ...tactic.pieces },
  };
}
