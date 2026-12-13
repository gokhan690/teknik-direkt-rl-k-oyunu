/**
 * Motor sunucusu: oyun durumunun tek sahibi. İstekleri sırayla işler, motoru çağırır,
 * kalıcılığı yönetir ve arayüze bildirim gönderir. Taşıma katmanından (Worker mesajları)
 * bağımsızdır; testlerde doğrudan kullanılır.
 */

import {
  acceptCounter, acknowledgeSeasonEnd, answerPress, talkToPlayer, teamTalk, hireStaff, fireStaff, loadPreset, savePreset, takeJob, advance, autoPickUserLineup, chooseRotation, counterOffer, createGame, dateView, deserializeGame, EngineError,
  finishUserMatch, extendByOption, makeOffer, DEFAULT_PACK, packStats, markInboxRead, previewClubs, previewWorld, proposeContract, releaseOwnPlayer, renewContract,
  cancelScouting, chooseSponsor, promoteUserYouth, releaseUserYouth, repayLoan, setPlayerFocus, setPlayerHabit, setPlayerRetrain, setTraining, startScouting, respondOffer, reviseOffer, runQuery, serializeGame, setForLoan, setListed, setTicketPrice, startUserProject, takeLoan, setEuroList, setUserFormation, setUserTactic, startUserMatch, stepUserMatch, toggleShortlist,
  userMatchTactic, userSubstitute, withdrawOffer,
  clearUserOneOff, fixUserPlan, setUserLock, setUserMirror, setUserPlan, setUserVariant, undoUserTactic, userMatchCover, userMatchPlan, userMatchShape, type GameState, type SaveEnvelope,
} from '../engine';
import { packSaveFile, unpackSaveFile, type SaveStore, type SlotRecord, type SlotTarget } from './persistence';
import type {
  CommandName, CommandRequest, Commands, ErrorCode, ErrorInfo, HostErrorCode, Push, Request, Response, SlotInfo,
} from './protocol';

export const AUTOSAVE_SLOT_ID = 'auto';
/** Maç oynanmayan dönemde otomatik kayıtlar arasındaki en uzun süre (oyun günü). */
export const AUTOSAVE_EVERY_DAYS = 7;
export const MAX_IMPORT_BYTES = 64 * 1024 * 1024;
export const MAX_SLOT_NAME_LENGTH = 40;

export class HostError extends Error {
  readonly code: HostErrorCode;
  readonly params: Record<string, string | number>;

  constructor(code: HostErrorCode, params: Record<string, string | number> = {}) {
    super(code);
    this.name = 'HostError';
    this.code = code;
    this.params = params;
  }
}

export interface HostDeps {
  store: SaveStore;
  emit: (push: Push) => void;
  /** Kabuk saati (ms). Yalnızca kayıt zaman damgası ve yuva kimliği için; oyun mantığına girmez. */
  now: () => number;
}

function toSlotInfo(record: SlotRecord): SlotInfo {
  return {
    id: record.id,
    name: record.name,
    kind: record.kind,
    managerName: record.summary.managerName,
    club: record.summary.club ?? '',
    season: record.summary.season ?? 0,
    seed: record.seed,
    date: dateView(record.summary.today),
    schemaVersion: record.schemaVersion,
    engineVersion: record.engineVersion,
    updatedAt: record.updatedAt,
    sizeBytes: record.sizeBytes,
  };
}

function toErrorInfo(error: unknown): ErrorInfo {
  if (error instanceof EngineError || error instanceof HostError) {
    return { code: error.code satisfies ErrorCode, params: error.params };
  }
  const name = error instanceof Error ? error.name : '';
  // Dexie ve IndexedDB hataları (kota, erişim engeli…)
  if (/Dexie|Quota|Database|Transaction|IDB|InvalidState|Abort/i.test(name)) return { code: 'host.storage', params: {} };
  return { code: 'host.internal', params: {} };
}

/** Dosya adında güvenli, aksansız kısa ad: "Şule Güneş" → "sule-gunes". */
function fileSafe(text: string): string {
  const cleaned = text
    .replace(/ı/g, 'i')
    .normalize('NFKD')
    .replace(/\p{M}+/gu, '')
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase();
  return cleaned.length > 0 ? cleaned.slice(0, 24) : 'kayit';
}

export class EngineHost {
  private game: GameState | null = null;
  /** Son otomatik kaydın oyun günü; haftada en az bir otomatik kayıt bununla ölçülür. */
  private autosavedOn = 0;
  private queue: Promise<unknown> = Promise.resolve();
  private slotCounter = 0;
  private readonly deps: HostDeps;

  constructor(deps: HostDeps) {
    this.deps = deps;
  }

  /** İstekler geliş sırasıyla, biri bitmeden diğeri başlamadan işlenir. */
  handle(request: Request): Promise<Response> {
    const run = this.queue.then(() => this.process(request));
    this.queue = run.catch(() => undefined);
    return run;
  }

  private async process(request: Request): Promise<Response> {
    try {
      const data =
        request.kind === 'query'
          ? runQuery(this.requireGame(), request.type, request.args as never)
          : await this.execute(request);
      return { id: request.id, ok: true, data };
    } catch (error) {
      return { id: request.id, ok: false, error: toErrorInfo(error) };
    }
  }

  private requireGame(): GameState {
    if (!this.game) throw new HostError('host.noGame');
    return this.game;
  }

  private invalidate(): void {
    this.deps.emit({ kind: 'invalidate' });
  }

  /** Oyun durumunu değiştiren komut: çalıştır, görünümleri bayat işaretle. */
  private mutate<T>(run: (game: GameState) => T): T {
    const result = run(this.requireGame());
    this.invalidate();
    return result;
  }

  private async execute(request: CommandRequest): Promise<Commands[CommandName]['result']> {
    switch (request.name) {
      case 'previewClubs':
        return previewClubs(request.args.seed, request.args.pack);
      case 'previewWorld':
        return previewWorld(request.args.pack, request.args.nations, request.args.background, request.args.light);
      case 'defaultPack':
        return DEFAULT_PACK;
      case 'checkPack':
        return packStats(request.args.pack);
      case 'newGame': {
        this.game = createGame(request.args);
        this.autosavedOn = this.game.today;
        this.invalidate();
        return null;
      }
      case 'closeGame': {
        this.game = null;
        return null;
      }
      case 'advance': {
        const game = this.requireGame();
        const result = advance(game, {
          maxDays: request.args.maxDays,
          onDay: (done, total) => {
            if (total > 1) this.deps.emit({ kind: 'progress', done, total });
          },
        });
        this.invalidate();
        // Otomatik kayıt: sezon sonu durağında ve maçsız dönemde haftada bir (maç sonları ayrıca kaydedilir).
        if (result.stop === 'seasonEnd' || game.today - this.autosavedOn >= AUTOSAVE_EVERY_DAYS) await this.autosave(game);
        return result;
      }
      case 'autosave':
        return this.autosave(this.requireGame());
      case 'markInboxRead': {
        if (markInboxRead(this.requireGame(), request.args.id) > 0) this.invalidate();
        return null;
      }
      case 'matchStart':
        return this.mutate((g) => void startUserMatch(g)) ?? null;
      case 'matchStep':
        return this.mutate((g) => void stepUserMatch(g, request.args.seconds)) ?? null;
      case 'matchSub':
        return this.mutate((g) => userSubstitute(g, request.args.outSlot, request.args.inPlayerId)) ?? null;
      case 'matchTactic':
        return this.mutate((g) => userMatchTactic(g, request.args.tactic)) ?? null;
      case 'matchPlan':
        return this.mutate((g) => userMatchPlan(g, request.args.plan, request.args.permanent === true, request.args.mirror ?? -1, request.args.outlet ?? -1)) ?? null;
      case 'matchShape':
        return this.mutate((g) => userMatchShape(g, request.args.formation, request.args.variant ?? 0, request.args.permanent === true)) ?? null;
      case 'matchCover':
        return this.mutate((g) => userMatchCover(g, request.args.mode)) ?? null;
      case 'matchFinish': {
        const game = this.requireGame();
        finishUserMatch(game);
        this.invalidate();
        await this.autosave(game);
        return null;
      }
      case 'ackSeasonEnd':
        return this.mutate((g) => acknowledgeSeasonEnd(g)) ?? null;
      case 'savePreset':
        return this.mutate((g) => savePreset(g, request.args.slot)) ?? null;
      case 'loadPreset':
        return this.mutate((g) => loadPreset(g, request.args.slot, request.args.once === true)) ?? null;
      case 'answerPress':
        return this.mutate((g) => answerPress(g, request.args.tones));
      case 'talkToPlayer':
        return this.mutate((g) => talkToPlayer(g, request.args.playerId, request.args.topic));
      case 'teamTalk':
        return this.mutate((g) => teamTalk(g, request.args.tone));
      case 'hireStaff':
        return this.mutate((g) => hireStaff(g, request.args.staffId)) ?? null;
      case 'fireStaff':
        return this.mutate((g) => fireStaff(g, request.args.staffId)) ?? null;
      case 'takeJob':
        return this.mutate((g) => takeJob(g, request.args.clubId)) ?? null;
      case 'setTactic':
        return this.mutate((g) => setUserTactic(g, request.args.tactic)) ?? null;
      case 'setFormation':
        return this.mutate((g) => setUserFormation(g, request.args.formation, request.args.variant ?? 0)) ?? null;
      case 'setVariant':
        return this.mutate((g) => setUserVariant(g, request.args.variant)) ?? null;
      case 'setPlan':
        return this.mutate((g) => setUserPlan(g, request.args.plan, request.args.once === true, request.args.mirror ?? -1, request.args.outlet ?? -1));
      case 'clearOneOff':
        return this.mutate((g) => clearUserOneOff(g)) ?? null;
      case 'setMirror':
        return this.mutate((g) => setUserMirror(g, request.args.mirror));
      case 'setLock':
        return this.mutate((g) => setUserLock(g, request.args.slot, request.args.lock));
      case 'fixPlan':
        return this.mutate((g) => fixUserPlan(g, request.args.index));
      case 'undoTactic':
        return this.mutate((g) => undoUserTactic(g)) ?? null;
      case 'autoPick':
        return this.mutate((g) => autoPickUserLineup(g)) ?? null;
      case 'chooseRotation':
        return this.mutate((g) => chooseRotation(g, request.args.level)) ?? null;
      case 'makeOffer':
        return this.mutate((g) => void makeOffer(g, request.args.playerId, { kind: request.args.kind, terms: request.args.terms })) ?? null;
      case 'reviseOffer':
        return this.mutate((g) => reviseOffer(g, request.args.offerId, request.args.terms)) ?? null;
      case 'acceptCounter':
        return this.mutate((g) => acceptCounter(g, request.args.offerId)) ?? null;
      case 'withdrawOffer':
        return this.mutate((g) => withdrawOffer(g, request.args.offerId)) ?? null;
      case 'proposeContract':
        return this.mutate((g) => proposeContract(g, request.args.offerId, request.args.terms));
      case 'respondOffer':
        return this.mutate((g) => respondOffer(g, request.args.offerId, request.args.accept)) ?? null;
      case 'counterOffer':
        return this.mutate((g) => counterOffer(g, request.args.offerId, request.args.terms));
      case 'setListed':
        return this.mutate((g) => setListed(g, request.args.playerId, request.args.listed)) ?? null;
      case 'setForLoan':
        return this.mutate((g) => setForLoan(g, request.args.playerId, request.args.on)) ?? null;
      case 'setTicketPrice':
        return this.mutate((g) => setTicketPrice(g, request.args.level)) ?? null;
      case 'chooseSponsor':
        return this.mutate((g) => chooseSponsor(g, request.args.index)) ?? null;
      case 'takeLoan':
        return this.mutate((g) => takeLoan(g, request.args.amount)) ?? null;
      case 'repayLoan':
        return this.mutate((g) => repayLoan(g, request.args.amount)) ?? null;
      case 'startProject':
        return this.mutate((g) => startUserProject(g, request.args.kind)) ?? null;
      case 'setTraining':
        return this.mutate((g) => setTraining(g, request.args.intensity, request.args.focus)) ?? null;
      case 'setPlayerFocus':
        return this.mutate((g) => setPlayerFocus(g, request.args.playerId, request.args.focus)) ?? null;
      case 'setPlayerRetrain':
        return this.mutate((g) => setPlayerRetrain(g, request.args.playerId, request.args.pos)) ?? null;
      case 'setPlayerHabit':
        return this.mutate((g) => setPlayerHabit(g, request.args.playerId, request.args.habit, request.args.learn)) ?? null;
      case 'promoteYouth':
        return this.mutate((g) => promoteUserYouth(g, request.args.playerId));
      case 'releaseYouth':
        return this.mutate((g) => releaseUserYouth(g, request.args.playerId)) ?? null;
      case 'startScouting':
        return this.mutate((g) => startScouting(g, request.args.kind, request.args.target));
      case 'cancelScouting':
        return this.mutate((g) => cancelScouting(g, request.args.id)) ?? null;
      case 'releasePlayer':
        return this.mutate((g) => releaseOwnPlayer(g, request.args.playerId)) ?? null;
      case 'renewContract':
        return this.mutate((g) => renewContract(g, request.args.playerId, request.args.terms));
      case 'extendOption':
        return this.mutate((g) => extendByOption(g, request.args.playerId)) ?? null;
      case 'toggleShortlist':
        return this.mutate((g) => toggleShortlist(g, request.args.playerId));
      case 'setEuroList':
        return this.mutate((g) => setEuroList(g, request.args.playerId, request.args.on)) ?? null;
      case 'saveGame': {
        const game = this.requireGame();
        const { slotId, name } = request.args;
        let target: SlotTarget;
        if (slotId === undefined) {
          target = { id: this.newSlotId(), name: this.cleanName(name, game.meta.managerName), kind: 'manual' };
        } else {
          const existing = await this.deps.store.get(slotId);
          if (!existing) throw new HostError('host.unknownSlot', { slotId });
          target = { id: existing.id, name: name === undefined ? existing.name : this.cleanName(name, existing.name), kind: existing.kind };
        }
        const info = await this.writeSlot(target, serializeGame(game));
        this.deps.emit({ kind: 'slotsChanged', autosaved: false });
        return info;
      }
      case 'loadGame': {
        const envelope = await this.deps.store.read(request.args.slotId);
        if (!envelope) throw new HostError('host.unknownSlot', { slotId: request.args.slotId });
        this.game = deserializeGame(envelope);
        this.autosavedOn = this.game.today;
        this.invalidate();
        return null;
      }
      case 'listSlots':
        return (await this.deps.store.list()).map(toSlotInfo);
      case 'deleteSlot': {
        await this.deps.store.remove(request.args.slotId);
        this.deps.emit({ kind: 'slotsChanged', autosaved: false });
        return null;
      }
      case 'exportSlot': {
        const envelope = await this.deps.store.read(request.args.slotId);
        if (!envelope) throw new HostError('host.unknownSlot', { slotId: request.args.slotId });
        const d = dateView(envelope.summary.today);
        const date = `${d.year}-${String(d.month).padStart(2, '0')}-${String(d.day).padStart(2, '0')}`;
        return {
          fileName: `teknik-direktor-${fileSafe(envelope.summary.managerName)}-${date}.tdsave`,
          bytes: await packSaveFile(envelope),
        };
      }
      case 'importSave': {
        const { bytes } = request.args;
        if (!(bytes instanceof Uint8Array)) throw new HostError('host.badRequest');
        if (bytes.length > MAX_IMPORT_BYTES) throw new HostError('host.importTooLarge', { maxMb: MAX_IMPORT_BYTES / 1048576 });
        const imported = await unpackSaveFile(bytes);
        // Yüklenebildiğini doğrula ve güncel şema sürümüyle sakla.
        const state = deserializeGame(imported);
        const target: SlotTarget = { id: this.newSlotId(), name: state.meta.managerName, kind: 'manual' };
        const info = await this.writeSlot(target, serializeGame(state));
        this.deps.emit({ kind: 'slotsChanged', autosaved: false });
        return info;
      }
    }
  }

  private async autosave(game: GameState): Promise<SlotInfo> {
    const info = await this.writeSlot({ id: AUTOSAVE_SLOT_ID, name: '', kind: 'auto' }, serializeGame(game));
    this.autosavedOn = game.today;
    this.deps.emit({ kind: 'slotsChanged', autosaved: true });
    return info;
  }

  private async writeSlot(target: SlotTarget, envelope: SaveEnvelope): Promise<SlotInfo> {
    const { record } = await this.deps.store.write(target, envelope, this.deps.now());
    return toSlotInfo(record);
  }

  private newSlotId(): string {
    return `slot-${this.deps.now().toString(36)}-${(this.slotCounter++).toString(36)}`;
  }

  private cleanName(name: string | undefined, fallback: string): string {
    const trimmed = (name ?? '').trim().slice(0, MAX_SLOT_NAME_LENGTH);
    return trimmed.length > 0 ? trimmed : fallback;
  }
}
