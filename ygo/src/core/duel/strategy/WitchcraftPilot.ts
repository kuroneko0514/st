import { artworkCode, artworkDeck, artworkMessages, artworkView } from './SharedArtwork.ts';
import { hasLinkSummonZone } from './SharedLinkMaterials.ts';
import { isBattleAttackTargetPrompt, resolvePromptCardCode } from './SharedPilotGuardrails.ts';
import {
  assessPublicEffect, choosePublicCounter, PublicConfirmedSelection, PublicNamedNegation, publicActivationNegationProtected,
  publicEffectClearsBackrow, publicEffectClearsBoard, publicEffectSpecialSummons, publicEffectUsesOpponentFieldMaterials,
  publicFieldEffectAlreadyNegated, publicMonsterTargetable, publicNegationTargetValue,
  publicProtocolProtection, publicSelectionDetails, type PublicEffect, type PublicTarget,
} from './SharedPublicEffects.ts';
import {
  publicBattleAttackValue, publicBattlePosition, publicDoubleAttackTarget, publicDoubleAttackWindow,
  publicFieldRemovalValue, publicGraveRemovalValue, publicRemovalWindowValue, publicRequiredAttack, type RemovalMode,
} from './SharedOpponentEvaluation.ts';
import {
  boardSpellScore, calledEffectTarget, calledRevivalTarget, calledRevivalTargetInstance, DRAW_HAND_TRAPS, drawInterruptionCounterTarget,
  HAND_TRAPS, isDrawTax, namedStarterProtection, standardHandTrapScore, type UtilityCard, type UtilityFrame,
} from './SharedUtilityPolicy.ts';

export const WITCHCRAFT = {
  driver: 49036338, aruru: 71074418, verre: 21522601, haine: 84523092,
  schmietta: 21744288, pittore: 95245544, potterie: 59851535, genni: 64756282,
  ash: HAND_TRAPS.ash, gamma: 38814750, maxx: HAND_TRAPS.maxx, imperm: HAND_TRAPS.imperm,
  collaboration: 10805153, grass: 11110587, storm: 14532163, extravagance: 49238328, darkRuler: 54693926,
  creation: 57916305, reasoning: 58577036, fusion: 73594093, holiday: 83301414,
  called: 24224830, draping: 56894757, crossout: 65681983, unveiling: 70226289,
  left: 13758665, scroll: 19673561, restage: 40252269, bystreet: 83289866, right: 87769556,
  masterpiece: 55072170, patronus: 94553671,
  viceMaster: 9603252, confusion: 35098357, celebration: 6958567, distortion: 69748261,
  savage: 27548199, berserker: 5041348, omega: 74586817, wonder: 98558751,
  borrelsword: 85289965, unicorn: 38342335, phoenix: 2857636, lambda: 8802510,
  halq: 50588353, almiraj: 60303245, anima: 94259633,
} as const;

const C = WITCHCRAFT;
const CREATURE_SWAP = 31036355, LOVING_DEFENDER = 47172959, EVENLY_MATCHED = 15693423;
const DECK = 1, HAND = 2, MONSTER = 4, SPELL = 8, GRAVE = 16, BANISHED = 32, EXTRA = 64;
const MAIN1 = 4, MAIN2 = 256, END = 512;
const SPELLCASTER = 2, EFFECT = 0x20, FUSION = 0x40, TUNER = 0x1000, SYNCHRO = 0x2000, TOKEN = 0x4000, LINK = 0x4000000;
const H = {
  release: 500, discard: 501, destroy: 502, remove: 503, grave: 504, returnHand: 505, hand: 506, deck: 507,
  summon: 509, fusion: 511, synchro: 512, faceup: 514, equip: 518, control: 520, confirm: 526, position: 528,
  tribute: 531, link: 533, attack: 549, target: 551, code: 564, level: 567, negate: 573,
};
const small = new Set<number>([C.schmietta, C.pittore, C.potterie, C.genni]);
const bosses = new Set<number>([C.verre, C.haine, C.aruru, C.viceMaster]);
const synchros = new Set<number>([C.savage, C.berserker, C.omega, C.wonder]);
const witches = new Set<number>([...bosses, ...small]);
const familySpells = new Set<number>([
  C.creation, C.holiday, C.draping, C.unveiling, C.collaboration, C.bystreet, C.scroll, C.confusion, C.celebration,
]);
const familyTraps = new Set<number>([C.masterpiece, C.patronus, C.distortion]);
const fuelBackrow = new Set<number>([C.bystreet, C.scroll]);
const spells = new Set<number>([
  ...familySpells, C.grass, C.storm, C.extravagance, C.darkRuler, C.reasoning, C.fusion, C.called, C.crossout, C.left, C.right, C.restage,
]);
const traps = new Set<number>([C.imperm, ...familyTraps]);
const links: Readonly<Record<number, number>> = {
  [C.borrelsword]: 4, [C.unicorn]: 3, [C.phoenix]: 2, [C.lambda]: 2, [C.halq]: 2, [C.almiraj]: 1, [C.anima]: 1,
};
const levels: Readonly<Record<number, number>> = {
  [C.driver]: 6, [C.gamma]: 2, [C.ash]: 3, [C.maxx]: 2, [C.aruru]: 8, [C.verre]: 8, [C.haine]: 7,
  [C.schmietta]: 4, [C.pittore]: 3, [C.potterie]: 2, [C.genni]: 1,
  [C.savage]: 8, [C.berserker]: 8, [C.omega]: 8, [C.wonder]: 5, [C.viceMaster]: 8,
};
const stats: Readonly<Record<number, readonly [number, number]>> = {
  [C.driver]: [2500, 0], [C.gamma]: [1000, 0], [C.ash]: [0, 1800], [C.maxx]: [500, 200],
  [C.aruru]: [2800, 0], [C.verre]: [1000, 2800], [C.haine]: [2400, 1000], [C.schmietta]: [1800, 600],
  [C.pittore]: [1000, 1500], [C.potterie]: [0, 2000], [C.genni]: [300, 500],
  [C.savage]: [3000, 2500], [C.berserker]: [3000, 0], [C.omega]: [2800, 2200], [C.wonder]: [1900, 0],
  [C.borrelsword]: [3000, 0], [C.unicorn]: [2200, 0], [C.phoenix]: [1900, 0], [C.lambda]: [1700, 0],
  [C.halq]: [1500, 0], [C.anima]: [0, 0], [C.almiraj]: [0, 0],
  [C.viceMaster]: [2700, 2800],
};
const catalog = new Set<number>(Object.values(C));
const starters = new Set<number>([
  C.grass, C.reasoning, C.extravagance, C.creation, C.holiday, C.unveiling, C.confusion, C.celebration, C.genni, ...small,
]);
const spellStoppers = new Set<number>([C.ash, C.maxx, C.imperm, C.called, C.crossout, DRAW_HAND_TRAPS.droll]);

type Card = UtilityCard & {
  description?: number; level?: number; link?: number; linkMarker?: number; forced?: boolean; direct?: boolean;
  available?: number; tribute?: number; parameter?: number;
};
type Choice = { value: number; label: string; card?: Card | null; descriptionId?: number };
type Prompt = {
  opcode: number; player?: number; retry?: boolean; description?: number; card?: Card & { sequence: number }; code?: number;
  choices?: Choice[]; cards?: Card[]; selected?: Card[]; places?: PublicTarget[]; mandatory?: Card[];
  hint?: number | string; min?: number; max?: number; count?: number; forced?: boolean; finishable?: boolean;
  cancelable?: boolean; counterType?: number; target?: number; mode?: number; filters?: number[];
};
type State = {
  turn: number; turnPlayer: number; phase: number; lp: number[]; cards: Card[]; prompt?: Prompt;
  counts?: Record<string, number>[]; fault?: string | null;
};
type Message = { opcode: number; raw: string; index?: number };
type Answer = { value: number } | { indices: number[] } | { counts: number[] } | { cancel: true };
type Decision = { answer: Answer; reason: string };
type Trace = Decision & { turn: number; phase: number; opcode: number; hint: number; source?: number; card?: number };
type Plan = { code: number; materials: Card[]; score: number };
type SynchroPlan = Plan & { committed: Card[]; tuner?: Card };
type Active = { card: Card; description: number; plan?: Plan; setting?: boolean };

const face = (c: Card) => Boolean((c.position ?? 1) & 5);
const live = (c: Card) => face(c) && !((c.status ?? 0) & 1);
const type = (c: Card) => c.type ?? (spells.has(c.code) ? 2 : traps.has(c.code) ? 4 :
  (c.code === C.driver ? 0x11 : EFFECT | 1) | (links[c.code] ? LINK : 0) |
  (c.code === C.viceMaster ? FUSION : 0) |
  ([C.gamma, C.ash, C.wonder].some(id => id === c.code) ? TUNER : 0));
const spell = (c: Card) => Boolean(type(c) & 2);
const rank = (c: Card) => c.link ?? links[c.code] ?? 0;
const level = (c: Card) => c.level ?? levels[c.code] ?? 0;
const caster = (c: Card) => Boolean((c.race ?? (witches.has(c.code) || c.code === C.anima || c.code === C.wonder ? SPELLCASTER : 0)) & SPELLCASTER);
const attack = (c: Card) => Math.max(0, c.attack ?? stats[c.code]?.[0] ?? 0);
const defense = (c: Card) => Math.max(0, c.defense ?? stats[c.code]?.[1] ?? 0);
const power = (c: Card) => c.code ? (c.position ?? 1) & 12 ? defense(c) : attack(c) : 1850;
const slot = (c: Pick<Card, 'controller' | 'location' | 'sequence'>) => `${c.controller}:${c.location}:${c.sequence}`;
const same = (a: Card, b: Card) => a.code === b.code && slot(a) === slot(b);
const fieldCard = (c: Card) => c.location === MONSTER || c.location === SPELL;
const id = (code: number, effect = 0) => code * 16 + effect;
const indexOfEffect = (code: number, description: number) => Math.floor(description / 16) === code ? description % 16 : 0;
const codeAt = (view: DataView, offset: number) => artworkCode(view.getUint32(offset, true) & 0x7fffffff);
const natural = (value: unknown): value is number => Number.isInteger(value) && (value as number) >= 0;
const has = (cards: readonly Card[], code: number) => cards.some(c => c.code === code);
const inBattle = (phase: number) => phase >= 8 && phase <= 128;
const ordered = <T>(items: readonly T[], score: (item: T) => number) =>
  items.map((item, index) => ({ item, index, score: score(item) })).sort((a, b) => b.score - a.score || a.index - b.index);
const best = <T>(items: readonly T[], score: (item: T) => number) => ordered(items, score)[0]?.score ?? -Infinity;
const passiveEvents = new Set([
  3, 5, 10, 11, 12, 13, 14, 15, 16, 18, 19, 20, 21, 22, 23, 24, 25, 26, 30, 31, 32, 33, 34, 35, 36, 37, 38,
  39, 42, 53, 54, 55, 56, 61, 63, 65, 71, 80, 81, 90, 91, 92, 93, 94, 95, 96, 97, 100, 101, 102, 111, 113, 120,
  130, 131, 132, 133, 140, 141, 142, 143, 160, 162, 163, 164, 165, 170,
]);

class DuelMemory {
  readonly trace: Trace[] = [];
  readonly confirmed = new PublicConfirmedSelection();
  readonly named = new PublicNamedNegation();
  readonly chains = new Map<number, PublicEffect>();
  readonly used = new Set<string>();
  readonly enemyUsed = new Set<string>();
  readonly spentSpells = new Set<number>();
  readonly normals = new Set<string>();
  readonly attacked = new Set<string>();
  readonly impermColumns = new Set<number>();
  readonly spentHandNegates = new Map<string, number>();
  readonly spentDestructionShields = new Map<string, number>();
  readonly temporaryPsy = new Set<string>();
  distortionsSent = new Set<number>();
  lambdaSearchPending = false;
  lambdaSearchHint = false;
  cursor = 0;
  turn = 0;
  hint = 0;
  resolving?: number;
  active?: Active;
  synchro?: SynchroPlan;
  genniSpell?: number;
  crossoutName?: number;
  calledTarget?: PublicTarget & { code: number };
  battle?: { attacker: PublicTarget | Card; defender?: PublicTarget };
  battleLoss?: PublicTarget;
  normalUsed = false;
  enemyNormalUsed = false;
  drawLocked = false;
  drawProhibited = false;
  noDamage = false;
  readonly enemyTaxes = new Map<number, number>();
  private readonly summonOrigins = new Map<string, number>();
  private readonly summonBatch = new Set<string>();
  private readonly pendingImperm = new Map<number, number>();
  drawsGiven = 0;
  ownDrawTax = false;

  tax(sources: readonly number[], normal = false, projected = false) {
    if (this.drawLocked) return 0;
    const copies = (code: number) => (this.enemyTaxes.get(code) ?? 0) +
      (projected ? [...this.chains.values()].filter(e => !e.disabled && !e.resolved && e.owner === 1 && e.card === code).length : 0);
    return (normal ? 0 : copies(C.maxx)) +
      (sources.includes(HAND) ? copies(DRAW_HAND_TRAPS.purulia) : 0) +
      (!normal && sources.some(loc => loc === DECK || loc === EXTRA) ? copies(DRAW_HAND_TRAPS.fuwalos) : 0) +
      (!normal && sources.some(loc => loc === GRAVE || loc === BANISHED) ? copies(DRAW_HAND_TRAPS.nyalus) : 0);
  }
  main1Open = true;

  resetTurn() {
    this.used.clear();
    this.enemyUsed.clear();
    this.spentSpells.clear();
    this.attacked.clear();
    this.impermColumns.clear();
    this.spentHandNegates.clear();
    this.spentDestructionShields.clear();
    this.temporaryPsy.clear();
    this.distortionsSent.clear();
    this.lambdaSearchPending = this.lambdaSearchHint = false;
    this.normalUsed = this.enemyNormalUsed = this.drawLocked = this.drawProhibited = this.noDamage = this.ownDrawTax = false;
    this.enemyTaxes.clear();
    this.summonOrigins.clear();
    this.summonBatch.clear();
    this.pendingImperm.clear();
    this.drawsGiven = 0;
    this.main1Open = true;
    this.hint = 0;
    this.active = this.battle = this.battleLoss = undefined;
    this.synchro = undefined;
    this.genniSpell = this.crossoutName = this.calledTarget = undefined;
  }

  observe(state: State, messages: readonly Message[]) {
    if (messages.length < this.cursor) throw new Error('Witchcraft native history regressed');
    const events = artworkMessages(messages.slice(this.cursor));
    if (state.turn < this.turn) throw new Error('Witchcraft native turn regressed');
    if (state.turn !== this.turn && !events.some(e => e.opcode === 40)) {
      this.resetTurn();
      this.turn = state.turn;
    }
    for (const event of events) {
      const fail = (reason: string): never => {
        throw new Error(`Witchcraft native event ${event.opcode} at ${event.index ?? '?'}: ${reason}`);
      };
      if (!/^(?:[\da-f]{2})+$/i.test(event.raw)) fail('malformed bytes');
      const bytes = Uint8Array.from(event.raw.match(/../g) ?? [], x => parseInt(x, 16));
      if (bytes[0] !== event.opcode) fail('opcode mismatch');
      const view = new DataView(bytes.buffer);
      const requireLength = (n: number) => { if (bytes.length !== n) fail(`expected ${n} bytes`); };
      const address = (i: number): PublicTarget => ({ controller: bytes[i], location: bytes[i + 1], sequence: bytes[i + 2] });
      const code = () => view.getUint32(1, true) & 0x7fffffff;
      this.confirmed.observe(event.opcode, bytes);
      switch (event.opcode) {
        case 1: fail('RETRY');
        case 2:
          if (bytes.length === 1) {
            this.lambdaSearchHint = false;
          } else {
            requireLength(7);
            if (bytes[1] === 3 && bytes[2] === 0) {
              this.hint = view.getUint32(3, true);
              this.lambdaSearchHint &&= this.hint === H.hand;
            }
            if (bytes[1] === 11 && this.resolving !== undefined) {
              const link = this.chains.get(this.resolving);
              if (link && !link.disabled && link.card === C.imperm) {
                const mask = view.getUint32(3, true);
                const viewer = bytes[2];
                for (let i = 0; i < 5; i++) {
                  if (mask & ((1 << i) | (1 << (i + 8)))) this.pendingImperm.set(this.resolving, viewer === 0 ? i : 4 - i);
                  if (mask & ((1 << (i + 16)) | (1 << (i + 24)))) this.pendingImperm.set(this.resolving, viewer === 0 ? 4 - i : i);
                }
              }
            }
            if (bytes[1] === 10) {
              const hinted = codeAt(view, 3);
              this.lambdaSearchHint = hinted === C.lambda && this.lambdaSearchPending;
              const resolving = this.resolving === undefined ? undefined : this.chains.get(this.resolving);
              if (resolving && (hinted === C.right || hinted === C.left)) {
                const key = `${1 - resolving.owner}:${hinted}`;
                this.spentHandNegates.set(key, (this.spentHandNegates.get(key) ?? 0) + 1);
              }
              // The native HINT_CARD identifies Bystreet, and the target or battle GPS identifies the protected monster.
              const target = resolving?.targets?.length === 1 ? resolving.targets[0] : !resolving ? this.battleLoss : undefined;
              if (hinted === C.bystreet && target?.location === MONSTER) {
                const key = slot(target);
                this.spentDestructionShields.set(key, (this.spentDestructionShields.get(key) ?? 0) + 1);
              }
            }
          }
          break;
        case 40:
          requireLength(2);
          this.turn++;
          this.resetTurn();
          break;
        case 41:
          requireLength(3);
          this.active = this.battle = this.battleLoss = undefined;
          this.synchro = undefined;
          this.lambdaSearchHint = false;
          this.hint = 0;
          break;
        case 50: {
          requireLength(17);
          const from = address(5), to = address(9), reason = view.getUint32(13, true);
          if (from.location === MONSTER) this.summonOrigins.delete(slot(from));
          if (to.controller === 0 && to.location === MONSTER && from.location !== MONSTER)
            this.summonOrigins.set(slot(to), from.location);
          if (from.controller === 0 && from.location === GRAVE && slot(from) !== slot(to) && this.distortionsSent.size) {
            this.distortionsSent = new Set([...this.distortionsSent].filter(i => i !== from.sequence)
              .map(i => i > from.sequence ? i - 1 : i));
          }
          if (to.controller === 0 && to.location === GRAVE && code() === C.distortion) this.distortionsSent.add(to.sequence);
          if (from.location === MONSTER && slot(from) !== slot(to)) {
            this.normals.delete(slot(from));
            this.attacked.delete(slot(from));
            this.spentDestructionShields.delete(slot(from));
            this.temporaryPsy.delete(slot(from));
          }
          if (to.location === MONSTER && from.location === HAND && (reason & 0x1000000) && (bytes[12] & 10)) {
            if (to.controller === 0) this.normalUsed = true;
            else this.enemyNormalUsed = true;
          }
          if (from.controller === 0 && from.location === SPELL && fuelBackrow.has(code()) && (reason & 0x80))
            this.spentSpells.add(code());
          if (from.location === SPELL && (bytes[8] & 5) && (slot(from) !== slot(to) || !(bytes[12] & 5))) {
            const removed = code();
            if (removed === C.right || removed === C.left) {
              const key = `${from.controller}:${removed}`;
              this.spentHandNegates.set(key, Math.max(0, (this.spentHandNegates.get(key) ?? 0) - 1));
            }
            if (removed === C.bystreet) {
              for (const [key, count] of this.spentDestructionShields)
                if (key.startsWith(`${from.controller}:`)) this.spentDestructionShields.set(key, Math.max(0, count - 1));
            }
          }
          const link = this.resolving === undefined ? undefined : this.chains.get(this.resolving);
          if (link?.card === C.gamma && to.controller === link.owner && to.location === MONSTER &&
              (code() === C.gamma || code() === C.driver)) this.temporaryPsy.add(slot(to));
          if (link && to.location === BANISHED && (bytes[12] & 5) && code())
            this.named.observeBanish(link.card, code(), from.location, this.turn);
          break;
        }
        case 60: case 62: case 64: {
          requireLength(9);
          const summoned = address(5);
          const key = slot(summoned);
          this.normals.delete(key);
          if (summoned.controller === 0 && event.opcode === 62) this.summonBatch.add(key);
          if (summoned.controller === 0 && event.opcode === 60) {
            this.drawsGiven += this.tax([this.summonOrigins.get(key) ?? HAND], true);
            this.summonOrigins.delete(key);
          }
          if (event.opcode === 60) {
            this.normals.add(slot(summoned));
            if (summoned.controller === 0) this.normalUsed = true;
            else this.enemyNormalUsed = true;
          }
          if (summoned.controller === 0 && this.active?.plan?.code === code()) this.active = undefined;
          if (summoned.controller === 0 && this.synchro?.code === code()) this.synchro = undefined;
          break;
        }
        case 63:
          if (this.summonBatch.size) this.drawsGiven += this.tax(
            [...this.summonBatch].map(key => this.summonOrigins.get(key) ?? 0));
          for (const key of this.summonBatch) this.summonOrigins.delete(key);
          this.summonBatch.clear();
          break;
        case 70: {
          requireLength(17);
          const card = code(), owner = bytes[9], controller = bytes[5], location = bytes[6], sequence = bytes[7];
          const description = view.getUint32(12, true), effect = indexOfEffect(card, description), key = String(bytes[16]);
          const link = { key, card, owner, location, sequence, description };
          this.chains.set(bytes[16], { ...link, effect });
          const used = owner === 0 ? this.used : this.enemyUsed;
          used.add(`${card}:${effect}`);
          used.add(`${card}:${effect}:${location}`);
          if (owner === 0 && familySpells.has(card) && !fuelBackrow.has(card) && location !== GRAVE)
            this.spentSpells.add(card);
          break;
        }
        case 72:
          requireLength(2);
          this.resolving = bytes[1];
          break;
        case 73: {
          requireLength(2);
          const link = this.chains.get(bytes[1]);
          this.resolving = undefined;
          if (!link) break;
          link.resolved = true;
          if (link.disabled) break;
          if (link.owner === 0 && link.card === C.lambda && link.location === MONSTER && link.effect === 0)
            this.lambdaSearchPending = true;
          if (link.card === DRAW_HAND_TRAPS.droll) this.drawLocked = true;
          if (link.owner === 0 && link.card === C.extravagance) this.drawProhibited = true;
          if (link.owner === 0 && link.card === C.darkRuler) this.noDamage = true;
          if (isDrawTax(link.card)) {
            if (link.owner === 1) this.enemyTaxes.set(link.card, (this.enemyTaxes.get(link.card) ?? 0) + 1);
            else this.ownDrawTax = true;
          }
          const column = this.pendingImperm.get(bytes[1]);
          if (column !== undefined) this.impermColumns.add(column);
          break;
        }
        case 74:
          requireLength(1);
          this.chains.clear();
          this.pendingImperm.clear();
          this.resolving = undefined;
          this.active = undefined;
          this.synchro = undefined;
          this.genniSpell = this.crossoutName = this.calledTarget = undefined;
          break;
        case 75: case 76: {
          requireLength(2);
          const link = this.chains.get(bytes[1]);
          if (link) link.disabled = true;
          break;
        }
        case 83: {
          if (bytes.length !== 2 + bytes[1] * 4) fail('malformed targets');
          const last = [...this.chains.values()].at(-1);
          if (last && this.resolving === undefined) {
            const targets = last.targets ? [...last.targets] : [];
            for (let i = 2; i < bytes.length; i += 4) targets.push(address(i));
            last.targets = targets;
          }
          break;
        }
        case 110:
          requireLength(9);
          this.battle = { attacker: address(1), defender: bytes[6] ? address(5) : undefined };
          this.battleLoss = undefined;
          this.attacked.add(slot(this.battle.attacker));
          break;
        case 111:
          requireLength(27);
          this.battleLoss = bytes[13] && !bytes[26] ? address(1) : bytes[26] && !bytes[13] ? address(14) : undefined;
          break;
        case 112: case 114: this.battle = this.battleLoss = undefined; break;
        default:
          if (!passiveEvents.has(event.opcode)) fail('unsupported opcode');
      }
    }
    if (this.turn !== state.turn && this.cursor !== 0) throw new Error('Witchcraft native turn history does not match state');
    this.turn = state.turn;
    this.cursor = messages.length;
  }
}

export class WitchcraftPilot {
  readonly deck: { main: readonly number[]; extra: readonly number[] };
  private readonly memory = new DuelMemory();

  constructor(deck: { main: readonly number[]; extra: readonly number[] }) {
    if (![deck?.main, deck?.extra].every(ids => Array.isArray(ids) && ids.every(id => natural(id) && id > 0 && id < 0x7fffffff)))
      throw new Error('Witchcraft requires native main and extra deck ID arrays');
    this.deck = artworkDeck(deck);
  }

  status() {
    return { program: 'witchcraft', stage: 'development', trace: this.memory.trace };
  }

  answer(printed: State, messages: readonly Message[]): Decision | undefined {
    const state = artworkView(printed);
    if (state.fault) throw new Error(`Witchcraft native fault: ${state.fault}`);
    this.memory.observe(state, messages);
    const prompt = state.prompt;
    if (!prompt || prompt.player !== undefined && prompt.player !== 0) return;
    return new DecisionWindow(state, prompt, this.memory, printed.cards).answer();
  }
}

class DecisionWindow {
  readonly own: Card[];
  readonly hand: Card[];
  readonly monsters: Card[];
  readonly field: Card[];
  readonly backrow: Card[];
  readonly grave: Card[];
  readonly banished: Card[];
  readonly deck: Card[];
  readonly extra: Card[];
  readonly enemy: Card[];
  readonly enemies: Card[];
  readonly enemyBackrow: Card[];
  readonly frame: UtilityFrame;
  readonly opposing?: PublicEffect;
  readonly resolving?: PublicEffect;
  readonly source?: number;
  readonly sourceOwner?: number;
  readonly hint: number;
  readonly ours: boolean;
  readonly main: boolean;
  readonly canBattle: boolean;
  readonly attacker?: Card;
  readonly defender?: Card;

  constructor(readonly state: State, readonly prompt: Prompt, readonly memory: DuelMemory, readonly printed: Card[]) {
    this.own = state.cards.filter(c => c.controller === 0);
    this.hand = this.zone(HAND);
    this.monsters = this.zone(MONSTER);
    this.field = this.monsters.filter(face);
    this.backrow = this.zone(SPELL);
    this.grave = this.zone(GRAVE);
    this.banished = this.zone(BANISHED).filter(face);
    this.deck = this.zone(DECK);
    this.extra = this.zone(EXTRA);
    this.enemy = state.cards.filter(c => c.controller === 1 && fieldCard(c));
    this.enemies = this.enemy.filter(c => c.location === MONSTER);
    this.enemyBackrow = this.enemy.filter(c => c.location === SPELL);
    this.ours = state.turnPlayer === 0;
    this.main = this.ours && (state.phase === MAIN1 || state.phase === MAIN2);
    this.canBattle = this.ours && state.turn > 1 && (state.phase === MAIN1 || inBattle(state.phase));
    const chains = [...memory.chains.values()].filter(e => !e.resolved);
    const plannedSpecialSummons = this.field.some(c => small.has(c.code) && live(c) && this.unused(c.code, 0, MONSTER)) ||
      this.hand.some(c => starters.has(c.code) && c.code !== C.extravagance);
    this.frame = {
      ...state, chains, used: memory.used, enemyUsed: memory.enemyUsed, plannedSpecialSummons,
    };
    const last = chains.at(-1);
    this.opposing = last?.owner === 1 && !last.disabled ? last : undefined;
    this.resolving = memory.resolving === undefined ? undefined : memory.chains.get(memory.resolving);
    this.hint = typeof prompt.hint === 'number' ? prompt.hint : memory.hint;
    const lambdaSearch = !this.resolving && !last && state.phase === END && prompt.opcode === 15 &&
      this.hint === H.hand && memory.lambdaSearchPending && memory.lambdaSearchHint;
    this.source = lambdaSearch ? C.lambda : this.resolving?.card ?? memory.active?.card.code ?? last?.card;
    this.sourceOwner = lambdaSearch ? 0 : this.resolving?.owner ?? memory.active?.card.controller ?? last?.owner;
    const attacker = memory.battle?.attacker, defender = memory.battle?.defender;
    this.attacker = attacker && state.cards.find(c => slot(c) === slot(attacker));
    this.defender = defender && state.cards.find(c => slot(c) === slot(defender));
  }

  private zone(location: number) { return this.own.filter(c => c.location === location); }

  private fail(reason: string): never {
    const { turn, phase } = this.state;
    throw new Error(`Witchcraft turn ${turn} phase ${phase} prompt ${this.prompt.opcode} hint ${this.hint} source ${this.source ?? '-'}: ${reason}`);
  }

  private emit(answer: Answer, reason: string, card?: number): Decision {
    const { turn, phase } = this.state;
    this.memory.trace.push({ answer, reason, turn, phase, opcode: this.prompt.opcode, hint: this.hint,
      source: this.memory.active?.card.code ?? this.source, card });
    return { answer, reason };
  }

  private detail(c: Card) {
    return publicSelectionDetails(this.memory.confirmed.card(c), this.state.cards);
  }

  private unused(code: number, effect: number, location: number) {
    return !this.memory.used.has(`${code}:${effect}:${location}`);
  }

  private ownLive(code: number) { return [...this.field, ...this.backrow].some(c => c.code === code && live(c)); }

  private get established() { return this.field.some(c => witches.has(c.code)); }
  private get boss() { return this.ownLive(C.verre) || this.ownLive(C.haine) || this.ownLive(C.viceMaster); }
  private get freeMonster() { return this.monsters.filter(c => (c.sequence ?? 0) < 5).length < 5; }
  private get freeSpell() { return this.backrow.filter(c => (c.sequence ?? 0) < 5).length < 5; }
  private get drawOkay() { return !this.memory.drawLocked && !this.memory.drawProhibited && this.deck.length > 0; }
  private get replenish() { return this.grave.some(c => familySpells.has(c.code) && !this.memory.spentSpells.has(c.code)); }
  private get recoverableSpells() {
    return this.grave.filter(c => familySpells.has(c.code) && !this.memory.spentSpells.has(c.code) &&
      (!fuelBackrow.has(c.code) || this.freeSpell) && !this.memory.named.active(c.code, this.state.turn));
  }
  private get distinctSpells() { return new Set(this.hand.filter(spell).map(c => c.code)).size; }
  private get substitutes() {
    return this.backrow.filter(c => live(c) && fuelBackrow.has(c.code) && !this.memory.spentSpells.has(c.code));
  }
  private get fuel() { return this.hand.filter(spell).length + this.substitutes.length; }
  private get starterInHand() { return this.hand.some(c => small.has(c.code)); }
  private get activeStarter() {
    return this.field.some(c => small.has(c.code) && live(c) && this.unused(c.code, 0, MONSTER));
  }
  private get onlyShieldFuel() {
    return this.fuel === 1 && has(this.substitutes, C.bystreet);
  }
  private canPaySummonTax(sources: number[], gain: number, urgent = false) {
    const cost = this.memory.tax(sources, false, true);
    if (!cost || urgent) return true;
    const drawn = this.memory.drawsGiven;
    return gain >= (this.boss ? 222 : 115) + (cost - 1) * 65 + drawn * 70;
  }

  private effectSource(e: PublicEffect) {
    return this.state.cards.find(c => c.controller === e.owner && c.location === e.location && c.sequence === e.sequence && c.code === e.card);
  }

  private handNegate(seat: number, hand: number) {
    const copies = this.state.cards.filter(c => c.controller === seat && c.location === SPELL && c.code === hand && live(c)).length;
    return copies > (this.memory.spentHandNegates.get(`${seat}:${hand}`) ?? 0) &&
      this.state.cards.some(c => c.controller === seat && c.location === MONSTER && face(c) && caster(c));
  }

  private impermColumnTarget(sequence?: number) {
    if (sequence === undefined || sequence > 4) return 0;
    return best(this.enemyBackrow.filter(c => c.sequence === 4 - sequence && live(c)), c =>
      c.code === C.right && this.handNegate(1, C.right) ? 140 :
        c.code === C.bystreet && this.enemies.some(x => this.destructionShield(x)) ? 95 : c.code === C.patronus ? 95 : 0);
  }

  private destructionShield(c: Card) {
    if (c.location !== MONSTER || !face(c) || !witches.has(c.code)) return false;
    const copies = this.state.cards.filter(x => x.controller === c.controller && x.location === SPELL && x.code === C.bystreet && live(x)).length;
    return copies > (this.memory.spentDestructionShields.get(slot(c)) ?? 0);
  }

  private threat(e: PublicEffect) {
    if (e.disabled || this.memory.named.active(e.card, this.state.turn) || publicFieldEffectAlreadyNegated(e, this.state.cards)) return 0;
    const shared = assessPublicEffect(e, this.frame).priority;
    if (e.card === C.grass) return Math.max(shared, 160);
    if (e.card === C.reasoning || e.card === C.extravagance) return Math.max(shared, 120);
    if (e.card === C.verre) return Math.max(shared, e.effect === 1 ? 116 : 95);
    if (e.card === C.aruru && e.location === MONSTER && e.effect === 2) return 15;
    if (familySpells.has(e.card) && e.location === GRAVE)
      return Math.max(shared, e.card === C.bystreet ? 93 : 78);
    if (e.card === C.viceMaster || e.card === C.distortion || e.card === C.confusion || e.card === C.celebration)
      return Math.max(shared, 117);
    if (e.card === C.haine || e.card === C.aruru || e.card === C.gamma) return Math.max(shared, 116);
    if (e.card === C.schmietta && e.location === GRAVE) {
      const established = this.enemies.some(x => witches.has(x.code) && face(x));
      return Math.max(shared, established ? 111 : 96);
    }
    if (e.card === C.genni && e.location === GRAVE) {
      return Math.max(shared, this.enemies.some(x => witches.has(x.code)) || !this.boss ? 113 : 100);
    }
    if (e.card === C.patronus && e.location === GRAVE) {
      return Math.max(shared, this.state.cards.filter(c => c.controller === 1 && c.location === BANISHED &&
        face(c) && familySpells.has(c.code)).length >= 2 ? 120 : 85);
    }
    if (e.card === C.patronus && e.location === SPELL && e.description === id(C.patronus)) return Math.max(shared, 109);
    if (e.card === C.holiday || e.card === C.creation || e.card === C.unveiling ||
        small.has(e.card) && e.location === MONSTER) return Math.max(shared, 104);
    return shared;
  }

  private removal(c: Card, mode: RemovalMode, targeted = true) {
    const context = { ...this.frame, mode, targeted };
    if (targeted && c.location === MONSTER && (!publicMonsterTargetable(c, context) ||
        caster(c) && this.enemies.some(x => x.code === C.haine && live(x) && !same(c, x)))) return -Infinity;
    const shared = publicFieldRemovalValue(c, this.memory.enemyUsed, context);
    if (shared <= 0) return shared;
    if (mode === 'destroy' && this.destructionShield(c)) return 8;
    if (this.ours && !this.canBattle && this.memory.temporaryPsy.has(slot(c))) return 24;
    const meta = live(c) ? c.code === C.verre || c.code === C.viceMaster ? 50 : c.code === C.haine ? 45 :
      c.code === C.right || c.code === C.bystreet ? 38 : c.code === C.patronus ? 30 : 0 : 0;
    const extra = c.location === MONSTER && face(c) && (type(c) & (LINK | SYNCHRO));
    const protects = this.enemies.some(x => x.code === C.haine && live(x)) && c.code === C.haine ? 15 : 0;
    return shared + meta + protects + Number(Boolean(extra) && mode === 'return') * 25;
  }

  private targeted(c: Card) { return this.opposing?.targets?.some(a => slot(a) === slot(c)) ?? false; }

  private pendingRemoval(c: Card) {
    return this.targeted(c) || Boolean(this.opposing && (publicEffectClearsBoard(this.opposing) ||
      c.location === SPELL && publicEffectClearsBackrow(this.opposing) ||
      c.location === MONSTER && publicEffectUsesOpponentFieldMaterials(this.opposing)));
  }

  private keep(c: Card) {
    if (c.code === C.verre || c.code === C.haine || c.code === C.viceMaster) return live(c) ? 110 : 65;
    if (c.code === C.savage || c.code === C.borrelsword) return 90;
    if (c.code === C.aruru || c.code === C.omega || c.code === C.berserker) return 62;
    if (c.code === C.driver || c.code === C.gamma) return 7;
    if (c.code === C.genni && this.unused(C.genni, 1, GRAVE) && this.grave.some(x => this.copyValue(x.code) > 0)) return 0;
    if (small.has(c.code)) return this.fuel > 0 && this.unused(c.code, 0, MONSTER) && live(c) ? 55 : 16;
    if (c.code === C.halq && has(this.extra, C.wonder) && this.unused(C.halq, 1, MONSTER)) return 54;
    if (c.code === C.lambda && has(this.hand, C.gamma)) return 65;
    return 20 + attack(c) / 160 + Number(caster(c) && this.field.filter(caster).length === 1) * 25;
  }

  private discard(c: Card) {
    if (c.controller !== 0) return -Infinity;
    if (c.location === SPELL && fuelBackrow.has(c.code)) {
      if (c.code === C.scroll) return 410;
      // Keep the last live destruction shield when an expendable spell pays the same cost.
      const lastShield = this.established && this.backrow.filter(x => x.code === C.bystreet && live(x)).length === 1;
      const incoming = [...this.frame.chains].reverse().find(e => e.owner === 1 && !e.disabled);
      if (incoming?.targets?.some(t => slot(t) === slot(c))) return 420;
      const guardsTarget = incoming?.card === C.haine && incoming.targets?.some(t =>
        this.field.some(x => slot(x) === slot(t) && this.destructionShield(x)));
      return lastShield && this.hand.some(spell) ? (guardsTarget ? 5 : 105) : 400;
    }
    if (c.location === DECK && familySpells.has(c.code)) return 250 + this.mill(c) / 10;
    if (c.location !== HAND) return -Infinity;
    if (c.code === C.fusion) return 335;
    if (c.code === C.restage) return has(this.grave, C.right) || !has(this.deck, C.right) ? 175 : 310;
    const duplicates = this.hand.filter(x => x.code === c.code).length;
    if (familySpells.has(c.code)) {
      const recoverable = !this.memory.spentSpells.has(c.code);
      const need = this.searchSpell(c);
      const lastBystreet = c.code === C.bystreet && duplicates === 1 && !this.ownLive(C.bystreet) && !has(this.grave, C.bystreet);
      return 190 + Number(recoverable) * 55 + Number(duplicates > 1) * 44 - need / 3 -
        Number(lastBystreet) * 90;
    }
    if (spell(c)) {
      const counter = c.code === C.called || c.code === C.crossout;
      const liveGrass = c.code === C.grass && this.deckAdvantage() >= 4;
      const liveRight = c.code === C.right && !this.ownLive(C.right);
      const deadPot = c.code === C.extravagance && this.handNegate(1, C.right);
      return 132 + Number(duplicates > 1) * 26 + Number(deadPot) * 125 - Number(counter || liveGrass || liveRight) * 60 -
        Number(c.code === C.extravagance && this.memory.main1Open && this.extra.length >= 3) * 40;
    }
    if (c.code === C.driver) return 265;
    if (witches.has(c.code)) return 105 + Number(small.has(c.code) && this.starterInHand) * 35 +
      Number((c.code === C.verre || c.code === C.haine) && has(this.hand, C.holiday)) * 42;
    return 100 + Number(duplicates > 1) * 40 - Number(spellStoppers.has(c.code) || c.code === C.gamma) * 55;
  }

  private summonValue(c: Card, exclude?: Card): number {
    const field = exclude ? this.field.filter(x => !same(x, exclude)) : this.field;
    const verre = field.some(x => x.code === C.verre && live(x)), haine = field.some(x => x.code === C.haine && live(x));
    const guardedEnemyHaine = this.enemies.some(x => x.code === C.haine && live(x) && this.destructionShield(x));
    if (c.code === C.viceMaster) return this.ownLive(C.viceMaster) ? 45 : 211;
    if (c.code === C.verre) return verre ? 32 : 179 + Number(this.state.turn === 1 && !haine) * 22 +
      Number(haine) * 58 + Number(guardedEnemyHaine && this.fuel <= 1) * 31 -
      Number(this.canBattle && !this.memory.noDamage && !this.enemies.length &&
        attack(c) < this.state.lp[1] && this.fieldAttack() + 2400 >= this.state.lp[1]) * 52;
    if (c.code === C.haine) return haine ? 45 : 161 + Number(verre) * 74 +
      Number(this.main && (!guardedEnemyHaine || this.fuel >= 2) && this.enemy.some(x => face(x) && this.removal(x, 'destroy') >= 95)) * 26 +
      Number(this.canBattle && !this.memory.noDamage && !this.enemies.length && this.fieldAttack() + 2400 >= this.state.lp[1]) * 65;
    if (c.code === C.aruru) return 112 + Number(this.canBattle && !this.memory.noDamage && !this.enemies.length &&
      this.fieldAttack() + 2800 >= this.state.lp[1]) * 100;
    if (small.has(c.code)) {
      const canTag = this.fuel > 0 && this.unused(c.code, 0, MONSTER) && this.deck.some(x => this.hasMissingBoss(x));
      return 56 + attack(c) / 100 + Number(canTag) * 42 +
        Number(c.code === C.schmietta && this.unused(c.code, 1, GRAVE)) * 13 +
        Number(c.code === C.genni && has(this.extra, C.anima)) * 10;
    }
    return 20 + attack(c) / 100;
  }

  private hasMissingBoss(c: Card) {
    return (c.code === C.verre || c.code === C.haine || c.code === C.viceMaster) && !this.ownLive(c.code);
  }

  private searchMonster(c: Card) {
    if (has(this.hand, C.unveiling) && this.hasMissingBoss(c) && !this.hand.some(x => this.hasMissingBoss(x))) return 225 + this.summonValue(c) / 10;
    if (small.has(c.code)) {
      const liveAnima = c.code === C.genni && has(this.extra, C.anima) && this.animaTargets().length > 0;
      // A search after losing the Normal Summon is for next turn; this turn's used effects do not carry over.
      if (this.memory.normalUsed && !this.established && !has(this.hand, C.unveiling))
        return 109 + attack(c) / 100 + Number(!has(this.hand, c.code)) * 22 + Number(liveAnima) * 37;
      return 100 + this.summonValue(c) / 3 + Number(!has(this.hand, c.code)) * 22 -
        Number(this.memory.normalUsed) * 30 + Number(liveAnima) * 37;
    }
    return this.summonValue(c) / 2 - Number(has(this.hand, c.code)) * 45;
  }

  private searchSpell(c: Card) {
    const code = c.code;
    const duplicate = this.hand.filter(x => x.code === code).length;
    const value = code === C.creation ? (!this.starterInHand && !this.memory.normalUsed ? 150 : 85) :
      code === C.holiday ? (this.grave.some(x => this.hasMissingBoss(x)) ? 180 : this.grave.some(x => witches.has(x.code)) ? 132 : 74) :
      code === C.bystreet ? (has(this.backrow, code) ? 35 : this.established ? 121 : 77) :
      code === C.unveiling ? (this.hand.some(x => this.hasMissingBoss(x)) ? 165 : 78) :
      code === C.confusion ? (this.fusionValue(C.confusion) > 0 ? 162 : 62) :
      code === C.celebration ? (this.fusionValue(C.celebration) > 0 ? 175 : 87) :
      code === C.draping ? (this.enemyBackrow.length ? 100 + Math.min(45, this.enemyBackrow.length * 15) : 54) :
      code === C.collaboration ? (this.collaborationTarget() > 0 ? 170 : 46) : this.drawOkay && this.established ? 65 : 38;
    return value - duplicate * 53 - Number(this.memory.spentSpells.has(code)) * 26;
  }

  private mill(c: Card) {
    const { code } = c;
    const missing = !has(this.grave, code);
    const canCopy = has(this.grave, C.genni) && this.unused(C.genni, 1, GRAVE);
    if (missing && code === C.unveiling && this.hand.some(x => this.hasMissingBoss(x))) {
      if (canCopy && this.freeMonster) return 244;
      if (this.established && !has(this.hand, code)) return 179;
    }
    if (code === C.patronus && missing && new Set(this.banished.filter(x => familySpells.has(x.code)).map(x => x.code)).size >= 2)
      return this.fuel <= 1 ? 225 : 188;
    if (code === C.bystreet && missing && this.established && this.freeSpell && !this.ownLive(code) && !this.memory.spentSpells.has(code))
      return this.fuel <= 1 || !this.recoverableSpells.length ? 211 : 155;
    if (missing && this.established && familySpells.has(code) && !this.memory.spentSpells.has(code) &&
        this.fuel === 0 && this.recoverableSpells.length === 0 && !fuelBackrow.has(code)) return 166 + this.searchSpell(c) / 5;
    if (code === C.genni) return 145 + Number(this.grave.some(x => this.copyValue(x.code) > 0)) * 30 -
      Number(this.memory.normalUsed && !this.established && this.starterInHand && !this.grave.some(x =>
        x.code !== C.creation && this.copyValue(x.code) > 0)) * 64 -
      Number(!this.unused(code, 1, GRAVE) || !missing) * 90;
    if (code === C.verre || code === C.haine)
      return has(this.hand, C.holiday) || this.unused(C.genni, 1, GRAVE) && has(this.grave, C.genni) && has(this.grave, C.holiday) ?
        this.summonValue(c) - 4 : 28;
    if (code === C.pittore) return this.drawOkay && this.hand.some(x => witches.has(x.code) || familySpells.has(x.code) || traps.has(x.code) && x.code !== C.imperm) &&
      missing && this.unused(code, 0, GRAVE) ? 128 : 28;
    if (code === C.patronus) return this.banished.some(x => familySpells.has(x.code)) ? 181 : has(this.grave, C.genni) ? 128 : 78;
    if (code === C.distortion) return missing && this.deck.some(x => caster(x) && level(x) >= 5) ? 118 : 30;
    if (code === C.masterpiece) return missing && this.masterpieceLevel(this.grave.filter(spell).length) > 0 ? 105 : 45;
    if (familySpells.has(code)) return missing ? 63 + this.searchSpell(c) / 2 +
      Number(has(this.grave, C.genni) && this.copyValue(code) > 0) * 36 - Number(this.memory.spentSpells.has(code)) * 24 : 24;
    return 30;
  }

  private copyValue(code: number) {
    if (code === C.confusion) return this.fusionValue(code);
    if (code === C.celebration) return this.celebrationValue();
    if (code === C.creation) {
      if (this.memory.drawLocked || !this.deck.some(x => witches.has(x.code))) return -1;
      if (has(this.hand, C.unveiling) && !this.hand.some(c => this.hasMissingBoss(c)) && this.hasMissingBossInDeck()) return 199;
      if (this.starterInHand || this.activeStarter || this.memory.normalUsed && this.boss) return -1;
      return !this.memory.normalUsed ? 200 : 75;
    }
    if (code === C.holiday) return this.freeMonster ? this.summonOpportunity(this.grave.filter(c => witches.has(c.code)), GRAVE) : -1;
    if (code === C.unveiling) return this.freeMonster ? this.summonOpportunity(this.hand.filter(c => witches.has(c.code)), HAND) : -1;
    if (code === C.draping) {
      const value = this.drapingValue();
      const escape = this.enemy.some(x => x.code === C.bystreet && live(x) || x.code === C.right && live(x)) &&
        (this.fuel >= 1 || this.canBattle && this.field.some(x => attack(x) > 0));
      return value > 0 && (escape || this.enemyBackrow.length >= 2 && this.fuel >= 2 || value >= 178) ? value : -1;
    }
    if (code === C.collaboration) return this.collaborationTarget();
    return -1;
  }

  private summonOpportunity(cards: Card[], from: number) {
    const score = best(cards, c => this.summonValue(c));
    if (!this.canPaySummonTax([from], score, this.canBattle && !this.enemies.length &&
        cards.some(c => this.fieldAttack() + attack(c) >= this.state.lp[1]))) return -1;
    if (this.boss && score < 100 && this.fuel <= 1) return -1;
    return score;
  }

  private get resolvingSpell() {
    return this.source === C.genni ? this.memory.genniSpell : this.source;
  }

  private fusionMaterialCost(c: Card, spellCode: number) {
    const freshGraveEffect = c.code === C.genni || c.code === C.schmietta || c.code === C.pittore && this.drawOkay;
    if (spellCode === C.celebration) {
      if (c.code === C.viceMaster) return -14;
      if (c.location === BANISHED) return this.hasMissingBoss(c) ? -3 : 5;
      return 21 + Number(freshGraveEffect && this.unused(c.code, c.code === C.pittore ? 0 : 1, GRAVE)) * 42 +
        Number(this.hasMissingBoss(c) && has(this.hand, C.holiday)) * 68;
    }
    if (c.location === MONSTER && bosses.has(c.code)) return live(c) && !this.pendingRemoval(c) ? 160 : 54;
    if (c.location === HAND && bosses.has(c.code)) return has(this.hand, C.unveiling) ? 84 : 61;
    const duplicate = this.hand.filter(x => x.code === c.code).length > 1;
    const starter = small.has(c.code) && this.fuel >= 2 && this.unused(c.code, 0, MONSTER) &&
      (c.location === HAND && !this.memory.normalUsed || c.location === MONSTER && live(c));
    return 31 + Number(starter) * 32 - Number(freshGraveEffect) * 15 - Number(duplicate) * 16;
  }

  private fusionPairValue(a: Card, b: Card, spellCode: number) {
    const allowed = (c: Card) => c.controller === 0 && Boolean(type(c) & 1) &&
      (spellCode === C.confusion ? c.location === HAND || c.location === MONSTER :
        c.location === GRAVE || c.location === BANISHED && face(c));
    if (same(a, b) || !allowed(a) || !allowed(b) ||
        !(witches.has(a.code) && caster(b) || witches.has(b.code) && caster(a))) return -Infinity;
    if (!this.freeMonster && spellCode === C.confusion && ![a, b].some(c => c.location === MONSTER && (c.sequence ?? 0) < 5))
      return -Infinity;
    return 200 - this.fusionMaterialCost(a, spellCode) - this.fusionMaterialCost(b, spellCode);
  }

  private fusionValue(spellCode: number) {
    if (!has(this.extra, C.viceMaster) || spellCode === C.celebration && !this.freeMonster ||
        !this.canPaySummonTax([EXTRA], this.ownLive(C.viceMaster) ? 45 : 211)) return -1;
    const pool = (spellCode === C.confusion ? [...this.hand, ...this.monsters] : [...this.grave, ...this.banished])
      .filter(c => caster(c) || witches.has(c.code));
    const value = best(pool, (a) => best(pool, b => this.fusionPairValue(a, b, spellCode)));
    const required = this.ownLive(C.viceMaster) ? 130 : this.boss && spellCode === C.confusion ? 98 : 65;
    return value >= required ? value + Number(!this.ownLive(C.viceMaster)) * 31 : -1;
  }

  private celebrationDestroyPair(a: Card, b: Card) {
    const own = a.controller === 0 ? a : b, enemy = own === a ? b : a;
    if (own.controller !== 0 || own.location !== MONSTER || !witches.has(own.code) || !face(own) ||
        enemy.controller !== 1 || !fieldCard(enemy)) return -Infinity;
    const cost = this.destructionShield(own) ? 14 : this.pendingRemoval(own) ? 24 :
      bosses.has(own.code) ? 145 : Math.max(19, this.fusionMaterialCost(own, C.confusion));
    const removal = this.removal(enemy, 'destroy', false);
    const stops = this.opposing?.card === enemy.code && this.opposing.sequence === enemy.sequence &&
      assessPublicEffect(this.opposing, this.frame).removalStops;
    const combat = this.opposingBattler && same(this.opposingBattler, enemy) &&
      (!this.ours && (!this.ownBattler || attack(enemy) > power(this.ownBattler) + this.battleBoost(this.ownBattler)));
    return removal - cost + (stops && removal > 0 ? 150 : 0) + (combat && removal > 8 ? 118 : 0);
  }

  private celebrationValue() {
    const destroy = best(this.field, c => best(this.enemy, target => this.celebrationDestroyPair(c, target)));
    const fusion = this.fusionValue(C.celebration);
    return Math.max(destroy >= 65 ? destroy : -1, fusion);
  }

  private viceRecovery(c: Card) {
    if (familySpells.has(c.code)) return this.searchSpell(c) + Number(this.fuel <= 1) * 56 +
      Number(this.memory.spentSpells.has(c.code) || !this.established || !this.ours) * 25;
    if (c.code === C.distortion) return this.handNegate(1, C.left) ? 49 : 148 - Number(has(this.hand, c.code) || has(this.backrow, c.code)) * 90;
    if (c.code === C.patronus) return 106 - Number(has(this.hand, c.code) || has(this.backrow, c.code)) * 72;
    return 71;
  }

  private viceSummon(c: Card) {
    const spent = !this.unused(c.code, 0, MONSTER);
    const graveEffect = c.code === C.schmietta ? 30 : c.code === C.genni && this.grave.some(x => this.copyValue(x.code) > 0) ? 37 :
      c.code === C.pittore && this.drawOkay ? 20 : 0;
    return 81 + graveEffect + attack(c) / 140 + Number(!spent && this.fuel > 0 && this.hasMissingBossInDeck()) * 30 -
      Number(c.location === HAND && has(this.deck, c.code)) * 28;
  }

  private viceSummonRoute(c: Card) {
    const value = this.viceSummon(c);
    return this.canPaySummonTax([c.location], value) ? value : -1;
  }

  private vicePriority(effect: number): number | undefined {
    if (effect === 0) {
      const value = best(this.enemy, c => this.viceDestroy(c));
      return value >= 45 ? 195 + value / 2 : -1;
    }
    if (effect === 1) {
      const value = best([...this.hand, ...this.deck].filter(c => small.has(c.code)), c => this.viceSummonRoute(c));
      return this.freeMonster && value > 0 ? 165 + value / 3 : -1;
    }
    if (effect === 2) {
      const value = best(this.grave.filter(c => familySpells.has(c.code) || familyTraps.has(c.code)), c => this.viceRecovery(c));
      return value > 0 ? 161 + value / 2 : -1;
    }
  }

  private viceDestroy(c: Card) {
    const value = this.removal(c, 'destroy', false);
    const current = this.opposing?.card === c.code && this.opposing.sequence === c.sequence && this.opposing.location === c.location;
    const stops = current && this.opposing && assessPublicEffect(this.opposing, this.frame).removalStops;
    return value + (stops && value > 8 ? 123 : 0) +
      (this.opposingBattler && same(c, this.opposingBattler) && value > 8 ? 42 : 0);
  }

  private distortionTarget(c: Card) {
    if (c.code === C.aruru && this.field.some(caster) && !has(this.hand, c.code)) return 176;
    return this.searchMonster(c) + Number(this.hasMissingBoss(c) && has(this.hand, C.unveiling)) * 108 +
      Number(this.hasMissingBoss(c) && has(this.hand, C.holiday)) * 78 - Number(has(this.hand, c.code)) * 85;
  }

  private distortionRevival(c: Card) {
    const holiday = this.grave.find(x => x.code === C.holiday);
    const genni = this.grave.some(x => x.code === C.genni) && this.unused(C.genni, 1, GRAVE) &&
      holiday && !this.memory.named.active(C.genni, this.state.turn);
    return this.freeMonster && this.hasMissingBoss(c) && this.canPaySummonTax([GRAVE], this.summonValue(c)) &&
      (genni || has(this.hand, C.holiday)) ? this.summonValue(c) : 0;
  }

  private distortionSearch(c: Card) {
    const outlet = this.distortionRevival(c);
    const discard = best(this.hand, x => this.discard(x));
    return Math.max(this.hand.length ? this.distortionTarget(c) + Math.max(0, discard - 100) / 20 : -1,
      outlet > 0 ? 60 + outlet / 2 : -1);
  }

  private omegaReturn(c: Card) {
    if (c.location !== BANISHED || !c.code || !face(c)) return -Infinity;
    if (c.controller === 0) return 60 + Number(familySpells.has(c.code) && !has(this.grave, C.patronus)) * 60 +
      Number(c.code === C.driver || small.has(c.code)) * 40;
    // Only displace an opposing card when its banished slot enables a public effect.
    return this.opposing?.targets?.some(t => slot(t) === slot(c)) &&
      this.threat(this.opposing) >= 90 ? 45 - publicGraveRemovalValue(c, this.frame) / 2 : -1;
  }

  private distortionPriority(c: Card, effect: number): number | undefined {
    if (this.handNegate(1, C.left) || !this.unused(c.code, effect, c.location)) return -1;
    if (c.location === GRAVE && effect === 1) {
      if (this.memory.distortionsSent.has(c.sequence ?? -1) || this.memory.drawLocked ||
          !(this.main || this.state.phase === END)) return -1;
      const target = best(this.deck.filter(x => caster(x) && level(x) >= 5), x => this.distortionSearch(x));
      return target >= 125 ? (this.main ? 790 : 212) + target / 12 : -1;
    }
    if (c.location !== SPELL || effect !== 0) return;
    const enemy = this.opposing;
    if (!enemy || !this.field.some(x => witches.has(x.code) && level(x) >= 5) ||
        publicProtocolProtection(enemy, this.frame) || publicActivationNegationProtected(enemy, this.frame)) return -1;
    const priority = this.threat(enemy);
    const threatened = this.field.some(x => bosses.has(x.code) && this.pendingRemoval(x));
    if (priority <= 0 || priority < 70 && !threatened) return -1;
    if (enemy.location === SPELL &&
        (spells.has(enemy.card) && this.handNegate(0, C.right) || traps.has(enemy.card) && this.handNegate(0, C.left)))
      return -1;
    const choice = choosePublicCounter(this.frame.chains, [{
      id: 'distortion', card: c.code, value: 0, source: { ...c, sequence: c.sequence ?? 0 },
      capability: { mode: 'effect_chain', negation: 'activation', cost: 0, flexibility: 3, minimumPriority: 85 },
      targetKeys: [enemy.key],
    }], this.frame);
    // The public registry predates the modern Witchcrafter package.
    const witchcraftPressure = priority >= 100 && (witches.has(enemy.card) || starters.has(enemy.card) || enemy.card === C.distortion);
    return choice.action === 'counter' || witchcraftPressure || threatened ? 253 + priority / 12 : -1;
  }

  private drapingValue() {
    if (!this.established || !this.enemyBackrow.length) return -1;
    const ranked = ordered(this.enemyBackrow, c => this.removal(c, 'return'));
    const capacity = this.field.filter(c => witches.has(c.code)).length;
    const value = ranked.slice(0, capacity).reduce((sum, x) => sum + Math.max(0, x.score), 0);
    const onChain = this.opposing && this.opposing.location === SPELL &&
      ranked.some(x => x.item.sequence === this.opposing!.sequence && x.score >= 65) && assessPublicEffect(this.opposing, this.frame).removalStops;
    const targetedDraping = this.memory.active?.card.code === C.draping && this.pendingRemoval(this.memory.active.card);
    if (onChain || targetedDraping) return 178;
    if (this.main && value >= 70) return 90 + value / 3;
    if (!this.ours && this.state.phase === END && value >= 105) return 125;
    return -1;
  }

  private deckAdvantage() {
    const enemyCount = this.state.counts?.[1]?.[String(DECK)] ??
      this.state.cards.filter(c => c.controller === 1 && c.location === DECK).length;
    return enemyCount > 0 ? this.deck.length - enemyCount : -Infinity;
  }

  private fieldAttack(exclude: readonly Card[] = []) {
    return this.field.reduce((n, c) => n + ((c.position ?? 1) & 1 && !exclude.some(x => same(x, c)) ? attack(c) : 0), 0);
  }

  private collaborationTarget() {
    if (!this.canBattle || this.state.phase !== MAIN1) return -1;
    return best(this.field.filter(c => witches.has(c.code) && (c.position ?? 1) & 1), c => this.collaborationValue(c));
  }

  private collaborationValue(c: Card) {
    const others = this.fieldAttack([c]), hit = attack(c);
    const projected = this.enemies.length ? this.battleDamage(c) : hit;
    const defender = this.enemies.length === 1 ? this.enemies[0] : undefined;
    // The activated Collaboration itself will no longer be available for Verre to reveal.
    const duel = defender && face(defender) && !this.destructionShield(defender) &&
      this.battleValue(c, defender) > 0 ? this.battlePair(c, defender, C.collaboration) : undefined;
    const clears = duel && attack(duel[0]) > power(duel[1]);
    const firstDamage = clears && (duel[1].position ?? 1) & 1 ? attack(duel[0]) - power(duel[1]) : 0;
    const without = defender ? (clears ? others + firstDamage : 0) : others + hit;
    const withExtra = !this.enemies.length ? without + hit :
      clears ? without + attack(duel[0]) : 0;
    if (!this.memory.noDamage && without < this.state.lp[1] && withExtra >= this.state.lp[1])
      return 320 + hit / 40;
    const wins = this.enemies.filter(x => {
      const [a, b] = this.battlePair(c, x, C.collaboration);
      return attack(a) > power(b) && !this.destructionShield(x) && this.battleValue(c, x) > 0;
    }).length;
    if (wins >= 2 || hit >= 1800 && this.enemyBackrow.some(x => !face(x)) && (!this.enemies.length || wins > 0))
      return 118 + Math.max(hit / 100, projected / 50);
    return -1;
  }

  private deckTarget(code: number) {
    return this.deck.some(c => c.code === code);
  }

  private witchRevivalTarget(effect: PublicEffect | undefined) {
    if (!effect || effect.disabled || effect.owner !== 1 || effect.targets?.length !== 1 ||
        !(effect.card === C.holiday && effect.location === SPELL ||
          effect.card === C.restage && effect.location === SPELL && effect.description === id(C.restage) ||
          effect.card === C.genni && effect.location === GRAVE)) return;
    const target = effect.targets[0];
    if (target.controller !== 1 || target.location !== GRAVE) return;
    return this.state.cards.find(c => slot(c) === slot(target) && Boolean(type(c) & 1));
  }

  private calledRevivalInstance(c: Card, frame = this.frame): (PublicTarget & { code: number }) | undefined {
    if (c.code !== C.called) return;
    let topIdx = -1;
    for (let i = frame.chains.length - 1; i >= 0; i--) {
      if (frame.chains[i].owner === 1 && !frame.chains[i].disabled && !frame.chains[i].resolved) {
        topIdx = i;
        break;
      }
    }
    if (topIdx < 0) return;
    const sliced = {
      ...frame,
      cards: frame.cards.map(x => ({ ...x, type: type(x) })),
      chains: frame.chains.slice(0, topIdx + 1),
    };
    const shared = calledRevivalTargetInstance(c, sliced);
    if (shared) return shared;
    const witch = this.witchRevivalTarget(sliced.chains.at(-1));
    if (witch && witch.sequence !== undefined)
      return { controller: witch.controller, location: witch.location, sequence: witch.sequence, code: witch.code };
  }

  private namedCounter(c: Card): number | undefined {
    const enemy = this.opposing;
    if (!enemy || this.threat(enemy) <= 0 || publicProtocolProtection(enemy, this.frame)) return;
    const lower = this.frame.chains.slice(0, -1);
    const protects = namedStarterProtection(c, this.frame, starters);
    const drawHalt = isDrawTax(enemy.card) && (this.ours && this.frame.plannedSpecialSummons || lower.some(e => e.owner === 0 && starters.has(e.card)));
    if (drawHalt) {
      const target = drawInterruptionCounterTarget(c, this.frame);
      if (target) return target;
    }
    if (protects) return protects;
    if (c.code === C.called) {
      const shared = calledEffectTarget(c, this.frame) ?? this.calledRevivalInstance(c, this.frame)?.code ??
        calledRevivalTarget(c, this.frame) ?? this.witchRevivalTarget(enemy)?.code;
      if (shared) return shared;
      if (this.threat(enemy) >= 98 && [HAND, MONSTER, GRAVE, BANISHED].includes(enemy.location) &&
          !spells.has(enemy.card) && !traps.has(enemy.card) && this.state.cards.some(x =>
            x.controller === 1 && x.location === GRAVE && x.code === enemy.card && (type(x) & 1))) return enemy.card;
    }
    if (c.code === C.crossout && this.deckTarget(enemy.card) &&
        !lower.some(e => e.owner === 0 && e.card === enemy.card && !e.disabled) &&
        (this.threat(enemy) >= 100 || this.ours && spellStoppers.has(enemy.card) &&
          lower.some(e => e.owner === 0 && (starters.has(e.card) || e.card === C.verre || e.card === C.haine))))
      return enemy.card;
  }

  private rightHandBait(c: Card) {
    if (!this.main || this.frame.chains.length || !this.handNegate(1, C.right)) return false;
    if (!this.spellContinuation(c.code)) return false;
    if (c.code === C.called)
      return this.state.cards.some(x => x.controller === 1 && x.location === GRAVE && (type(x) & 1));
    return c.code === C.left && c.location === HAND || c.code === C.restage && c.location === HAND ||
      c.code === C.fusion && c.location === GRAVE && this.drawOkay;
  }

  private spellContinuation(exclude: number) {
    return this.hand.some(x => x.code !== exclude && (
      x.code === C.creation && !this.starterInHand && !this.memory.normalUsed && this.deck.some(y => small.has(y.code)) ||
      x.code === C.unveiling && this.hand.some(y => this.hasMissingBoss(y)) ||
      x.code === C.holiday && this.grave.some(y => witches.has(y.code)) ||
      x.code === C.grass && this.deckAdvantage() > 0 || x.code === C.reasoning && this.freeMonster ||
      x.code === C.right && !this.ownLive(C.right) && (this.field.some(caster) ||
        this.starterInHand && !this.memory.normalUsed && this.fuel >= 3)));
  }

  private verreNegatePriority(c: Card) {
    if (!this.fuel) return -1;
    const enemy = this.opposing;
    const source = enemy && this.effectSource(enemy);
    const priority = enemy ? this.threat(enemy) : 0;
    const phase = this.state.phase;
    const contested = phase === MAIN1 || phase === MAIN2 || inBattle(phase);
    if (enemy?.card === C.aruru && enemy.location === MONSTER && enemy.effect === 2) return -1;
    const liveFieldLink = enemy?.location === MONSTER && source && live(source) && !publicProtocolProtection(enemy, this.frame);
    if (enemy && liveFieldLink) {
      const threatened = this.own.filter(x => fieldCard(x) && this.targeted(x));
      const destroys = enemy.card === C.haine || publicEffectClearsBoard(enemy) ||
        publicEffectClearsBackrow(enemy) || publicEffectUsesOpponentFieldMaterials(enemy);
      const protectedValue = (target: Card) => {
        if (enemy.card === C.haine && this.destructionShield(target)) return 0;
        if (target.location === MONSTER) return this.keep(target);
        return target.code === C.patronus || target.code === C.right ? 86 :
          target.code === C.bystreet && this.established ? 72 : 30;
      };
      const criticalTarget = threatened.some(x => protectedValue(x) >= 85);
      const sweep = destroys && !threatened.length && publicEffectClearsBoard(enemy) && this.field.some(x => this.keep(x) >= 85);
      const terminalThreat = criticalTarget || sweep;
      if (!contested) {
        // A draw/end-phase poke at a spare body is worth less than next turn's live interaction.
        const reliableFollowup = this.fuel >= 2;
        return terminalThreat && (reliableFollowup || sweep && this.field.length > 1) ? 267 + priority / 12 : -1;
      }
      if (enemy.card === C.haine && !terminalThreat) {
        const losingLethal = inBattle(phase) && threatened.some(x => x.location === MONSTER && !this.destructionShield(x)) &&
          this.enemies.filter(x => (x.position ?? 1) & 1).reduce((sum, x) => sum + attack(x), 0) >= this.state.lp[0];
        if (!losingLethal && (!threatened.some(x => protectedValue(x) >= 68) || this.fuel === 1)) return -1;
      }
      if (priority >= 85 || terminalThreat || this.pendingRemoval(c)) return 258 + priority / 12;
    }
    if (enemy || !this.main || !contested || this.fuel < 2) return -1;
    const highThreats = this.enemies.filter(x => live(x) &&
      (publicNegationTargetValue(x, { ...this.frame, targeted: false }) >= 95 ||
        x.code === C.verre || x.code === C.haine));
    const followup = this.activeStarter || !this.memory.normalUsed && this.starterInHand ||
      this.hand.some(x => x.code === C.holiday && this.grave.some(y => this.hasMissingBoss(y)) ||
        x.code === C.unveiling && this.hand.some(y => this.hasMissingBoss(y)));
    if (this.ownLive(C.bystreet) && highThreats.every(x => x.code === C.haine)) return -1;
    return highThreats.length && followup ? 890 : -1;
  }

  private hainePriority(c: Card) {
    if (!this.fuel) return -1;
    const candidates = this.enemy.filter(face);
    const score = best(candidates, x => this.removal(x, 'destroy'));
    const window = best(candidates, x => this.removal(x, 'destroy') >= 65 ?
      publicRemovalWindowValue(x, this.memory.enemyUsed, { ...this.frame, mode: 'destroy', targeted: true }) : -1);
    if (score < 65) return -1;
    const battle = this.opposingBattler && (
      this.ownBattler && power(this.opposingBattler) >= power(this.ownBattler) + this.battleBoost(this.ownBattler) ||
      !this.ours && (attack(this.opposingBattler) >= this.state.lp[0] || this.field.length === 0))
      && this.removal(this.opposingBattler, 'destroy') >= 65;
    const threatened = this.opposing?.card === C.haine ? this.field.find(x => this.targeted(x)) : undefined;
    if (threatened && this.destructionShield(threatened) && !battle) {
      // Destroying Haine does not stop its pending effect. Keep Bystreet in place if it already saves us.
      const separateCost = this.hand.some(spell) || has(this.substitutes, C.scroll) || this.substitutes.length > 1;
      const enemyHaine = this.opposing && this.effectSource(this.opposing);
      return separateCost && enemyHaine && this.removal(enemyHaine, 'destroy') >= 99 && this.keep(threatened) >= 60 ? 236 : -1;
    }
    if (window >= 85 || battle) return 231 + score / 15;
    const resource = candidates.some(x => x.location === SPELL && this.removal(x, 'destroy') >= 99 &&
      (x.code === C.patronus || x.code === C.bystreet || x.code === C.right));
    const meaningful = score >= 99 || resource;
    if (meaningful && this.substitutes.some(x => this.pendingRemoval(x))) return 229 + score / 20;
    if (this.pendingRemoval(c) && meaningful) return 228 + score / 20;
    // After our summon the fast-effect prompt comes before ignition mills and Genni can clear the shield.
    if (this.main && this.prompt.opcode === 11 && meaningful) return 191 + score / 10;
    if (!this.ours && this.state.phase === END && meaningful && (resource || this.fuel >= 2)) return 194 + score / 10;
    return -1;
  }

  private get ownBattler() {
    return this.attacker?.controller === 0 ? this.attacker : this.defender?.controller === 0 ? this.defender : undefined;
  }

  private get opposingBattler() { return this.ownBattler === this.attacker ? this.defender : this.attacker; }

  private battleBoost(c: Card, spending?: number) {
    const spentName = spending !== undefined && this.hand.filter(x => x.code === spending).length === 1;
    return caster(c) && this.ownLive(C.verre) && this.unused(C.verre, 0, MONSTER) ?
      1000 * (this.distinctSpells - Number(spentName)) : 0;
  }

  private opposingBoost(c: Card) {
    const available = this.state.counts?.[1]?.[String(HAND)] ?? 0;
    if (!caster(c) || !this.enemies.some(x => x.code === C.verre && live(x))) return 0;
    const pending = this.frame.chains.some(e => e.owner === 1 && !e.disabled && e.card === C.verre && e.effect === 0);
    if (pending) return Math.min(available, 4) * 1000;
    return this.memory.enemyUsed.has(`${C.verre}:0:${MONSTER}`) ? 0 : Math.min(available, 2) * 1000;
  }

  private battlePair(c: Card, target: Card, spending?: number) {
    // Borrelsword halves the attacked monster's ATK; it does not halve DEF.
    const swing = c.code === C.borrelsword && live(c) && face(target) && this.unused(c.code, 1, MONSTER) ?
      Math.floor(attack(target) / 2) : 0;
    const defend = { ...target, attack: attack(target) + this.opposingBoost(target) - swing, defense: defense(target) + this.opposingBoost(target) };
    return [{ ...c, attack: attack(c) + swing + this.battleBoost(c, spending) }, defend] as const;
  }

  private battleValue(c: Card, target: Card) {
    if (target.code === LOVING_DEFENDER && live(target)) return -1;
    const [attacker, defender] = this.battlePair(c, target);
    const value = publicBattleAttackValue(attacker, defender, this.frame);
    if (value <= 0) return publicBattleAttackValue({ ...attacker, attack: power(defender) + 1 }, defender, this.frame) > 0 &&
      c.code === C.borrelsword && !((defender.position ?? 1) & 12) &&
      attack(attacker) === attack(defender) && this.unused(c.code, 0, MONSTER) ? 12 : -1;
    const damage = (defender.position ?? 1) & 12 ? 0 : attack(attacker) - attack(defender);
    if (damage >= this.state.lp[1] && !this.memory.noDamage) return 3000 + damage;
    if (damage === 0 && (defender.position ?? 1) & 1 && attack(attacker) === attack(defender)) {
      if (this.destructionShield(target)) return this.destructionShield(c) ? 12 : -1;
      const soleBoss = (c.code === C.haine || c.code === C.verre) && live(c) &&
        this.field.filter(x => bosses.has(x.code) && live(x)).length === 1;
      if (soleBoss && !this.destructionShield(c) && (this.recoverableSpells.length > 0 || this.fuel > 0)) return -1;
      if ((c.code === C.haine || c.code === C.verre) && this.ownLive(C.haine) && this.ownLive(C.verre) &&
          !this.destructionShield(c) && (this.enemies.length > 1 || this.fieldAttack([c]) < this.state.lp[1])) return -1;
    }
    if (this.destructionShield(target)) return Math.max(15, value - 36);
    return value;
  }

  private battleDamage(c: Card) {
    return Math.max(0, ...this.enemies.filter(x => face(x) && (x.position ?? 1) & 1).map(x => {
      const [a, b] = this.battlePair(c, x);
      return this.battleValue(c, x) > 0 ? attack(a) - attack(b) : 0;
    }));
  }

  private attackValue(c: Card) {
    const direct = (c.direct || this.enemies.length === 0) && !this.memory.noDamage ? attack(c) : 0;
    const directScore = direct >= this.state.lp[1] ? 4000 + direct : direct > 0 ? 38 + direct / 28 : -1;
    if (!this.enemies.length) return directScore;
    const victorious = best(this.enemies, target => this.battleValue(c, target));
    return Math.max(directScore, victorious > 0 ? victorious + 10 - attack(c) / 270 : -1);
  }

  private desiredPosition(c: Card) {
    if (rank(c)) return 1;
    if (c.code === C.haine && !this.enemies.length) return 1;
    if (c.code === C.verre) {
      if (!this.canBattle) return 4;
      if (!this.enemies.length) {
        const otherDamage = this.fieldAttack([c]);
        if (this.memory.noDamage || otherDamage >= this.state.lp[1]) return 4;
        if (otherDamage + attack(c) >= this.state.lp[1]) return 1;
        return has(this.hand, C.collaboration) && !this.handNegate(1, C.right) &&
          otherDamage + 2 * attack(c) >= this.state.lp[1] && this.collaborationTarget() < 320 ? 1 : 4;
      }
      const attackable = this.enemies.filter(e => this.battleValue(c, e) > 0);
      if (!attackable.length) return 4;
      if (attackable.some(e => this.battleValue(c, e) >= 3000)) return 1;
      // Only expose 1000 ATK if the attack can handle the largest counterattacker.
      const vulnerable = this.enemies.filter(e => face(e) && (e.position ?? 1) & 1 &&
        attack(e) + this.opposingBoost(e) >= attack(c) + this.battleBoost(c));
      if (vulnerable.some(e => !attackable.includes(e) || this.destructionShield(e))) return 4;
      if (attackable.some(e => !this.destructionShield(e) && (this.removal(e, 'destroy', false) >= 95 ||
          this.enemies.length === 1 && this.field.length > 1))) return 1;
    }
    if ([C.potterie, C.gamma, C.ash, C.genni].some(code => code === c.code) && (!this.canBattle || this.attackValue(c) <= 0)) return 4;
    return publicBattlePosition({ ...c, attack: attack(c), defense: defense(c) }, this.enemies, this.canBattle, !this.enemies.length);
  }

  private verreBattlePriority() {
    const own = this.ownBattler, enemy = this.opposingBattler, names = this.distinctSpells;
    if (!own || !enemy || !caster(own) || !names) return -1;
    const ourAttack = own === this.attacker || Boolean((own.position ?? 1) & 1);
    const ownPower = ourAttack ? attack(own) : defense(own);
    const opposingPower = power(enemy) + this.opposingBoost(enemy);
    if (own === this.attacker && (enemy.code === LOVING_DEFENDER && live(enemy) ||
        publicBattleAttackValue({ ...own, attack: opposingPower + 1 }, enemy, this.frame) <= 0)) return -1;
    const extra = names * 1000;
    if (ownPower + extra < opposingPower || own === this.attacker && (enemy.position ?? 1) & 12 && ownPower + extra <= opposingPower) return -1;
    if (ownPower <= opposingPower) return 280;
    if (ourAttack && !((enemy.position ?? 1) & 12) && !this.memory.noDamage) return 250;
    return -1;
  }

  private animaFront(sequence: number | undefined) {
    const opposite = ({ 1: 6, 3: 5, 5: 3, 6: 1 } as Record<number, number>)[sequence ?? -1];
    return this.enemies.find(c => c.sequence === opposite && face(c) && this.removal(c, 'send') >= 55);
  }

  private animaTargets(material?: Card) {
    const ownExtraZones = this.monsters.filter(c => (c.sequence ?? 0) >= 5 && (!material || !same(c, material)));
    const zones = (ownExtraZones.length ? [] : [5, 6]).filter(seq =>
      !this.monsters.some(c => c.sequence === seq && (!material || !same(c, material))) &&
      !this.enemies.some(c => c.sequence === 11 - seq));
    return zones.map(seq => this.animaFront(seq)).filter(c => c !== undefined);
  }

  private masterpieceLevel(budget: number) {
    if (budget <= 0) return 0;
    const choices = this.deck.filter(c => witches.has(c.code) && level(c) > 0 && level(c) <= budget);
    return level(ordered(choices, c => this.masterpieceTarget(c))[0]?.item ?? { code: 0, controller: 0, location: DECK });
  }

  private masterpieceTarget(c: Card) {
    const tier = this.summonValue(c);
    const recyclable = this.grave.some(x => x.code === C.patronus);
    if (level(c) >= 7) return tier - (recyclable ? 4 : 10) * level(c);
    return tier - 6 * level(c) + Number(c.code === C.schmietta && this.fuel > 0 && this.hasMissingBossInDeck()) * 38;
  }

  private hasMissingBossInDeck() { return this.deck.some(c => this.hasMissingBoss(c)); }

  private activation(c: Card, description = c.description ?? 0): number | undefined {
    if (!catalog.has(c.code)) return;
    const code = c.code, where = c.location, effect = indexOfEffect(code, description), enemy = this.opposing;
    if (this.memory.named.active(code, this.state.turn) || ([MONSTER, SPELL].includes(where) && face(c) && !live(c))) return -1;
    if (where === SPELL && this.memory.impermColumns.has(c.sequence ?? -1)) return -1;
    if (where === HAND && (type(c) & 6) && !(type(c) & 0x80000) && this.memory.impermColumns.size > 0 &&
        ![0, 1, 2, 3, 4].some(seq => !this.memory.impermColumns.has(seq) && !this.backrow.some(x => x.sequence === seq)))
      return -1;
    const threat = enemy ? this.threat(enemy) : 0;
    const enemySource = enemy && this.effectSource(enemy);
    const phase = this.state.phase;
    const handTrap = standardHandTrapScore(c, this.frame, {
      stopDraw: () => this.ours && Boolean(this.frame.plannedSpecialSummons),
      protectBoard: this.boss, preserveLightRoute: false, priorityFieldTargets: new Set([C.verre, C.haine, C.halq, C.savage]),
      opponentNormalUsed: this.memory.enemyNormalUsed, breakingBoard: this.main,
      minimumAshThreat: 85, minimumFieldThreat: 85,
    });
    if (handTrap !== undefined) {
      if (code === C.maxx && (this.memory.drawLocked || this.memory.ownDrawTax || this.deck.length <= 5 ||
          this.frame.chains.some(e => e.owner === 0 && !e.disabled && isDrawTax(e.card)) ||
          [MAIN2, END].includes(phase) && !this.frame.chains.some(e => e.owner === 1 && !e.disabled && publicEffectSpecialSummons(e)))) return -1;
      if (code === C.maxx && handTrap > 0 && enemy && publicEffectSpecialSummons(enemy)) return 218;
      if (code === C.ash && enemy) {
        if (enemy.location === SPELL && this.handNegate(0, C.right) && spell({ code: enemy.card, controller: 1, location: SPELL })) return -1;
        const deckEffect = enemy.card === C.grass || enemy.card === C.reasoning || enemy.card === C.creation && enemy.location !== GRAVE ||
          small.has(enemy.card) && enemy.location === MONSTER ||
          enemy.card === C.viceMaster && enemy.effect === 1 ||
          enemy.location === GRAVE && (enemy.card === C.schmietta || enemy.card === C.genni || enemy.card === C.distortion);
        if (deckEffect && threat >= 95 && !publicProtocolProtection(enemy, this.frame))
          return 204 + Math.min(threat, 160) / 10;
      }
      if (code === C.imperm && enemy?.location === MONSTER && enemySource && threat >= 95 &&
          live(enemySource) && !this.handNegate(1, C.left) && this.removal(enemySource, 'return') > 0 &&
          !publicProtocolProtection(enemy, this.frame)) return 204;
      if (code === C.imperm && this.handNegate(1, C.left)) return -1;
      if (code === C.imperm && this.main && !enemy && c.location === SPELL && this.impermColumnTarget(c.sequence) >= 95 &&
          this.spellContinuation(C.imperm) && this.enemies.some(x => live(x) && this.removal(x, 'return') > 0)) return 945;
      return handTrap;
    }

    if (this.rightHandBait(c)) return 1140;
    if (code === C.gamma) {
      if (!enemy || threat <= 0 || !(this.monsters.length === 0 || this.ownLive(C.lambda)) ||
          enemy.location === SPELL || spells.has(enemy.card) || traps.has(enemy.card) ||
          publicActivationNegationProtected(enemy, this.frame)) return -1;
      const stopsOurPlay = this.ours && [C.ash, C.maxx, DRAW_HAND_TRAPS.droll, HAND_TRAPS.ogre].some(x => x === enemy.card);
      const driver = [...this.hand, ...this.deck, ...this.grave].filter(x => x.code === C.driver);
      return (stopsOurPlay || threat >= 85) && driver.some(x => this.canPaySummonTax([HAND, x.location],
        215, stopsOurPlay || this.pendingRemoval(c))) ? 306 + threat / 15 : -1;
    }
    if (code === C.called || code === C.crossout) {
      const target = this.namedCounter(c);
      if (this.handNegate(1, C.right)) return -1;
      if (code === C.crossout && enemy && spells.has(enemy.card) && this.handNegate(0, C.right)) return -1;
      if (!target && code === C.called && this.pendingRemoval(c) && this.state.cards.some(x =>
        x.controller === 1 && x.location === GRAVE && (type(x) & 1) && publicGraveRemovalValue(x, this.frame) >= 70)) return 140;
      if (!target) return -1;
      return (code === C.called ? 241 : 238) + Number(this.ours && spellStoppers.has(target)) * 31;
    }

    if (code === C.extravagance) return this.main && phase === MAIN1 && this.memory.main1Open && this.drawOkay && this.extra.length >= 3 &&
      (!this.handNegate(1, C.right) || this.spellContinuation(code)) ? 1200 : -1;
    if (code === C.storm || code === C.darkRuler) {
      if (this.handNegate(1, C.right) && !this.spellContinuation(code)) return -1;
      const score = boardSpellScore(c, this.frame, { drawLocked: this.memory.drawLocked,
        drawProhibited: this.memory.drawProhibited, ownValue: x => this.keep(x) }) ?? -1;
      if (code === C.storm) return this.main && score > 0 && Math.max(...this.stormValues()) >= 45 ? 1110 : -1;
      const liveEnemies = this.enemies.filter(live);
      const bosses = liveEnemies.filter(x => x.code === C.verre || x.code === C.haine);
      const critical = bosses.length > 0 && (has(this.hand, C.grass) || this.starterInHand || has(this.hand, C.reasoning));
      return this.main && (score > 0 || critical) && !(this.canBattle && !this.enemies.length && this.fieldAttack() >= this.state.lp[1]) ? 1090 : -1;
    }
    if (code === C.grass || code === C.reasoning) {
      if (!this.main) return -1;
      if (this.handNegate(1, C.right) && !this.spellContinuation(code)) return -1;
      if (code === C.grass) {
        const gap = this.deckAdvantage();
        return gap > 0 ? 975 + Math.min(gap, 20) + Number(has(this.hand, C.called) || has(this.hand, C.crossout)) * 9 : -1;
      }
      const room = this.freeMonster && this.deck.some(x => (type(x) & 1) && x.code !== C.gamma);
      return room && this.canPaySummonTax([DECK], 155) ? (this.boss && this.established ? 755 : 928) : -1;
    }

    if (small.has(code)) {
      if (where === MONSTER) {
        const target = best(this.deck.filter(x => witches.has(x.code) && x.code !== code), x => this.summonValue(x, c));
        const threatened = this.pendingRemoval(c);
        if (!this.fuel || target <= 0 || !this.canPaySummonTax([DECK], target, threatened)) return -1;
        if (this.opposing?.owner === 1 && this.pendingRemoval(c)) return 292;
        if (this.onlyShieldFuel && (this.boss || target < 145 && this.recoverableSpells.length > 0)) return -1;
        const reserves = this.fuel - 1 + this.recoverableSpells.length;
        const guarded = this.ownLive(C.verre) || has(this.hand, C.crossout) || has(this.hand, C.called);
        const nextDistortion = this.grave.some(x => x.code === C.distortion) && !this.memory.drawLocked;
        if (this.main && this.boss && !this.enemies.length &&
            (target < 215 || !(reserves >= 2 && guarded || reserves >= 1 && nextDistortion))) return -1;
        if (this.main) return target >= 145 ? 812 + target / 10 : !this.boss && target >= 100 ? 682 : -1;
        if (phase !== MAIN1 && phase !== MAIN2) return -1;
        const preventsThreat = !this.boss && target >= 145 && threat >= 90;
        return (target >= 145 && (!this.boss || target >= 200)) ? (preventsThreat ? 268 : 178) : -1;
      }
      if (where !== GRAVE) return;
      if (code === C.schmietta) return this.main && this.deck.some(x => x.code !== code && (witches.has(x.code) || familySpells.has(x.code) ||
          familyTraps.has(x.code))) ? 840 : -1;
      if (code === C.pittore) return this.main && this.drawOkay && this.hand.some(x => witches.has(x.code) || familySpells.has(x.code) ||
        familyTraps.has(x.code)) ? 792 : -1;
      if (code === C.potterie) return this.main && !this.hand.length ? 859 : -1;
      return this.main && this.grave.some(x => this.copyValue(x.code) > 0) ? 822 : -1;
    }

    if (familySpells.has(code)) {
      if (where === GRAVE) {
        if (!this.ours || phase !== END || !this.established || this.memory.spentSpells.has(code) ||
            (fuelBackrow.has(code) ? !this.freeSpell : this.memory.drawLocked)) return -1;
        const value = (x: Card) => x.code === C.bystreet && !this.ownLive(C.bystreet) ? 45 :
          x.code === C.scroll && !this.ownLive(C.scroll) ? 11 : this.searchSpell(x) / 6;
        const bait = this.handNegate(1, C.right) && this.recoverableSpells.some(x => x.code !== code);
        return 300 + (bait ? -value(c) : value(c));
      }
      if (code === C.confusion) {
        const route = this.fusionValue(code);
        return this.main && route > 0 && (!this.handNegate(1, C.right) || this.spellContinuation(code)) ? 875 + route / 10 : -1;
      }
      if (code === C.celebration) {
        const route = this.celebrationValue();
        if (route <= 0 || this.handNegate(1, C.right) && !this.spellContinuation(code)) return -1;
        if (this.main && this.prompt.opcode === 11) return 897 + route / 10;
        const threatened = this.pendingRemoval(c) || this.field.some(x => this.pendingRemoval(x));
        const battle = inBattle(phase) && Boolean(this.opposingBattler) && route >= 140;
        return threatened || battle || !this.ours && (phase === END || !this.boss && (phase === MAIN1 || phase === MAIN2)) ?
          194 + route / 6 : -1;
      }
      if (fuelBackrow.has(code)) {
        if (code === C.scroll && where === SPELL && description === id(code)) return this.drawOkay ? 215 : -1;
        if (!this.main || has(this.backrow.filter(x => !same(c, x) && live(x)), code)) return -1;
        if (code === C.bystreet) {
          const opening = this.starterInHand && !this.memory.normalUsed;
          return opening && (!this.established || this.fuel >= 2) ? 850 : this.established ? 791 : -1;
        }
        return this.established && (this.drawOkay || this.fuel <= 2) ? (this.fuel <= 1 && this.activeStarter ? 857 : 710) : -1;
      }
      if (code === C.draping) return this.handNegate(1, C.right) && !this.spellContinuation(code) ? -1 : this.drapingValue();
      if (code === C.collaboration) return this.collaborationTarget() > 0 ? 855 + this.collaborationTarget() / 10 : -1;
      if (code === C.unveiling) {
        const s = this.copyValue(code);
        if (this.pendingRemoval(c) && s > 0) return 239;
        if (this.main) return s >= 100 ? 867 + s / 10 : -1;
        return !this.ours && s >= 145 && (!this.boss || s >= 200) ? 183 + s / 10 : -1;
      }
      if (code === C.holiday) {
        const s = this.copyValue(code);
        return this.main && s >= 83 ? 843 + s / 10 : -1;
      }
      if (!this.main || this.memory.drawLocked || !this.deck.some(x => witches.has(x.code))) return -1;
      if (!this.starterInHand && !this.memory.normalUsed && !this.activeStarter) return 857;
      if (has(this.hand, C.unveiling) && !this.hand.some(x => this.hasMissingBoss(x)) && this.hasMissingBossInDeck()) return 851;
      return this.fuel >= 3 && !this.boss && !this.activeStarter ? 720 : -1;
    }

    switch (code) {
      case C.viceMaster:
        if (where !== MONSTER || effect > 2 || description !== id(code, effect)) return;
        return this.unused(code, effect, MONSTER) ? this.vicePriority(effect) : -1;
      case C.distortion: return this.distortionPriority(c, effect);
      case C.verre: {
        if (effect === 0) return this.verreBattlePriority();
        if (effect !== 1) return;
        return this.verreNegatePriority(c);
      }
      case C.haine: return this.hainePriority(c);
      case C.aruru: return where === HAND ? (this.canPaySummonTax([HAND], 145, this.pendingRemoval(this.ownBattler ?? c)) ? 242 : -1) :
        where === MONSTER && effect === 2 ? 300 : undefined;
      case C.patronus:
        if (this.handNegate(1, C.left)) return -1;
        if (where === GRAVE) {
          const names = new Set(this.banished.filter(x => familySpells.has(x.code)).map(x => x.code));
          const immediate = this.pendingRemoval(c) || this.fuel <= 1 && (this.established || this.starterInHand);
          return !this.memory.drawLocked && (names.size > 1 || names.size === 1 && immediate) ? 327 : -1;
        }
        if (description === id(code)) {
          if (this.memory.drawLocked) return -1;
          const gain = best(this.deck.filter(x => familySpells.has(x.code)), x => this.searchSpell(x));
          const target = [...this.grave, ...this.banished].filter(caster);
          return target.length && (gain >= 115 && this.fuel <= 1 || this.ours && gain >= 100 ||
            this.pendingRemoval(c) || phase === END) ? 270 + gain / 20 : -1;
        }
        return !this.memory.drawLocked && (this.grave.some(caster) || this.banished.some(caster)) ? 171 : -1;
      case C.masterpiece:
        if (where === GRAVE) {
          const lv = this.masterpieceLevel(this.grave.filter(spell).length);
          if (!lv || !this.freeMonster || !this.canPaySummonTax([DECK], lv >= 7 ? 175 : 93)) return -1;
          if (!this.boss && lv >= 7) return this.main ? 864 : 245;
          if (this.main && (!this.established || lv >= 7 && this.hasMissingBossInDeck())) return 754;
          if (!this.ours && (phase === END || this.enemy.length && !this.boss) && lv <= 4 && !this.established) return 179;
          return -1;
        }
        return !this.memory.drawLocked && this.established ? 209 : -1;
      case C.restage:
        if (where === GRAVE) return this.memory.drawLocked ? -1 : 310;
        if (description === id(code)) {
          const candidates = this.grave.filter(x => caster(x) && level(x) > 0 && level(x) <= 3);
          return this.main && this.freeMonster && candidates.length && this.canPaySummonTax([GRAVE], 130) ? 831 : -1;
        }
        return this.main && this.freeMonster && this.canPaySummonTax([GRAVE], 130) && this.grave.some(x => caster(x) && level(x) > 0 && level(x) <= 3) ? 834 : -1;
      case C.right: case C.left: {
        if (has(this.backrow.filter(x => !same(c, x) && live(x)), code)) return -1;
        if (code === C.right && this.field.some(caster) && enemy && enemy.location === SPELL && threat >= 85) return 211;
        const needsFuel = this.established && this.fuel <= 1 && !this.recoverableSpells.length &&
          (code === C.left || !this.boss || this.enemies.some(x => live(x) && (x.code === C.haine || x.code === C.verre)));
        if ((this.main || where === SPELL) && this.field.some(caster) && !needsFuel)
          return code === C.right ? 905 : 697;
        return -1;
      }
      case C.fusion: return where === GRAVE && this.main && this.drawOkay ? 883 : -1;
      case C.savage: return effect === 0 ? 285 : enemy && threat >= 85 && !publicActivationNegationProtected(enemy, this.frame) ? 294 : -1;
      case C.berserker: return effect === 1 ? 250 : enemy && threat >= 96 &&
        (!enemySource || this.removal(enemySource, 'banish') > 0) ? 200 + threat / 20 : -1;
      case C.omega:
        if (where === GRAVE) return 215;
        if (effect === 1) return best(this.state.cards, x => this.omegaReturn(x)) > 0 ? 215 : -1;
        return this.pendingRemoval(c) || !this.ours && (phase >= MAIN1 && phase <= MAIN2) ? 200 : -1;
      case C.wonder:
        if (effect === 0) return best(this.enemyBackrow, x => this.removal(x, 'destroy')) > 0 ? 223 : -1;
        if (effect === 1) return this.drawOkay ? 218 : -1;
        return this.pendingRemoval(c) && this.field.some(x => x.code === C.pittore) && this.extra.some(x => level(x) === 8) ? 223 : -1;
      case C.borrelsword:
        if (effect === 1) return 276;
        if (!this.ours)
          return this.attacker?.controller === 1 && !rank(this.attacker) && power(this.attacker) >= 2200 ? 259 : -1;
        return publicDoubleAttackWindow(this.state.cards, phase, this.state.turnPlayer, code, this.memory.attacked) ? 259 : -1;
      case C.unicorn: case C.phoenix:
        return this.hand.length && best(code === C.phoenix ? this.enemyBackrow : this.enemy, x =>
          this.removal(x, code === C.phoenix ? 'destroy' : 'return')) > 0 ? 268 : -1;
      case C.lambda: return this.memory.drawLocked || !this.deckTarget(C.gamma) ? -1 : 249;
      case C.halq: {
        if (effect === 0) return [...this.hand, ...this.deck].some(x => (x.code === C.ash || x.code === C.gamma) &&
          this.canPaySummonTax([x.location], 105)) ? 258 : -1;
        if (this.ours || !has(this.extra, C.wonder) || !this.canPaySummonTax([EXTRA], 140, this.pendingRemoval(c)))
          return -1;
        const enemyPop = this.enemy.some(x => (x.location === SPELL || Boolean(type(x) & 6)) && this.removal(x, 'destroy') > 0);
        const safeOwnPop = this.backrow.some(x =>
          x.code === C.restage && !this.memory.drawLocked && (this.deckTarget(C.right) || this.deckTarget(C.left)) ||
          this.memory.impermColumns.has(x.sequence ?? -1));
        if (enemyPop) return 229;
        if (phase === END) return safeOwnPop ? 229 : -1;
        return this.pendingRemoval(c) && (!this.backrow.length || safeOwnPop) ? 229 : -1;
      }
      case C.almiraj:
        if (where === GRAVE) return 174;
        return enemy && this.field.some(x => !same(x, c) && this.keep(x) >= 55 && this.pendingRemoval(x)) ? 238 : -1;
      case C.anima: return this.animaFront(c.sequence) ? 936 : -1;
      default: return;
    }
  }

  private stormValues() {
    return [
      this.enemies.filter(c => (c.position ?? 1) & 1).reduce((n, c) => n + Math.max(0, this.removal(c, 'destroy', false)), 0),
      this.enemy.filter(c => c.location === SPELL || Boolean(type(c) & 6))
        .reduce((n, c) => n + Math.max(0, this.removal(c, 'destroy', false)), 0),
    ];
  }

  private linkGroups(code: number, field = this.field, required: Card[] = []) {
    const board = [...this.monsters, ...this.enemies];
    const canSummon = (group: Card[]) => required.every(c => group.some(m => same(c, m))) &&
      hasLinkSummonZone(board, group);
    if (code === C.anima) return field.filter(c => level(c) === 1 && !(type(c) & TOKEN)).map(c => [c]).filter(canSummon);
    if (code === C.almiraj)
      return field.filter(c => attack(c) <= 1000 && this.memory.normals.has(slot(c))).map(c => [c]).filter(canSummon);
    const result: Card[][] = [];
    const rating = links[code];
    // Link monsters contribute either one or their own Link Rating.
    const visit = (index: number, remaining: number, group: Card[]) => {
      if (!remaining) {
        const unique = new Set(group.map(c => c.code)).size === group.length;
        if (code === C.borrelsword && (group.length < 3 || group.some(c => !(type(c) & EFFECT)))) return;
        if (code === C.unicorn && (group.length < 2 || !unique)) return;
        if (code === C.phoenix && (group.length !== 2 || !unique)) return;
        if (code === C.halq && (group.length !== 2 || !group.some(c => type(c) & TUNER))) return;
        if (code === C.lambda && (group.length !== 2 || group.some(c => type(c) & TOKEN))) return;
        if (canSummon(group)) result.push(group);
        return;
      }
      for (let i = index; i < field.length; i++) {
        const c = field[i], link = rank(c);
        visit(i + 1, remaining - 1, [...group, c]);
        if (link > 1 && link <= remaining) visit(i + 1, remaining - link, [...group, c]);
      }
    };
    visit(0, rating, []);
    return result;
  }

  private synchroGroups(code: number, requiredTuner?: Card) {
    const field = this.field;
    const target = levels[code];
    if (!synchros.has(code) || !target) return [];
    const groups: Card[][] = [];
    const nonTuners = field.filter(c => !(type(c) & TUNER) && level(c) > 0 && !rank(c));
    for (const tuner of field.filter(c => (type(c) & TUNER) && level(c) > 0 && (!requiredTuner || same(c, requiredTuner)))) {
      const complete = (start: number, remaining: number, group: Card[]) => {
        if (remaining === 0 && group.length > 1) groups.push(group);
        if (remaining <= 0) return;
        for (let i = start; i < nonTuners.length; i++) complete(i + 1, remaining - level(nonTuners[i]), [...group, nonTuners[i]]);
      };
      complete(0, target - level(tuner), [tuner]);
    }
    return groups;
  }

  private borrelswordDamage(group: Card[]) {
    const remaining = this.field.filter(c => !group.some(x => same(x, c)) && (c.position ?? 1) & 1);
    const extraAttack = Boolean(remaining.some(c => !rank(c))) || this.enemies.some(c => (c.position ?? 1) & 1 && !rank(c));
    if (this.enemies.length === 0)
      return 3000 + this.fieldAttack(group) + (extraAttack ? Math.max(0, 3000 - Math.min(...remaining.filter(c => !rank(c)).map(attack))) : 0);
    if (this.enemies.length !== 1) return 0;
    const enemy = this.enemies[0];
    if (!enemy.code || !face(enemy) || this.destructionShield(enemy)) return 0;
    const borrel = { code: C.borrelsword, controller: 0, location: MONSTER, position: 1 };
    const [a, b] = this.battlePair(borrel, enemy);
    if (this.battleValue(borrel, enemy) <= 0 || this.removal(enemy, 'destroy', false) <= 0 ||
        (b.position ?? 1) & 12 && attack(a) <= power(b) || attack(a) < power(b)) return 0;
    const damage = (enemy.position ?? 1) & 12 ? 0 : attack(a) - power(b);
    const ownPositionTarget = Math.min(Infinity, ...remaining.filter(c => !rank(c)).map(attack));
    const enemyPositionTarget = Boolean((enemy.position ?? 1) & 1) && !rank(enemy) && attack(a) > defense(enemy) + this.opposingBoost(enemy);
    const secondAttack = Math.max(0, attack(a) - ownPositionTarget, enemyPositionTarget ? attack(a) - damage : 0);
    return damage + secondAttack + this.fieldAttack(group);
  }

  private extraPlan(c: Card): Plan | undefined {
    if (c.location !== EXTRA || !has(this.extra, c.code)) return;
    const code = c.code;
    const groups = rank(c) ? this.linkGroups(code) : this.synchroGroups(code);
    const score = (group: Card[]) => {
      const cost = group.reduce((sum, x) => sum + this.keep(x), 0);
      const psy = has(group, C.gamma) && has(group, C.driver);
      const keepsWitch = this.field.some(x => witches.has(x.code) && !group.some(g => same(g, x)));
      if (code === C.borrelsword) {
        const dmg = this.borrelswordDamage(group);
        const currentlyLethal = !this.enemies.length && this.fieldAttack() >= this.state.lp[1];
        return this.canBattle && !this.memory.noDamage && !currentlyLethal && dmg >= this.state.lp[1] ?
          1490 + (dmg - this.state.lp[1]) / 50 - cost / 10 : -1;
      }
      if ((this.replenish || this.ownLive(C.right)) && !keepsWitch && group.some(x => witches.has(x.code) && this.keep(x) >= 55)) return -1;
      const gain = psy ? this.boss ? 170 : 210 : code === C.savage && this.grave.some(rank) ? 190 : 100;
      if (cost >= 122 || !this.canPaySummonTax([EXTRA], gain - cost / 4)) return -1;
      if (code === C.savage) return this.grave.some(rank) && this.freeSpell ? 930 - cost / 2 : -1;
      if (code === C.berserker) return (psy || this.enemies.length) ? 875 + this.enemies.length * 10 - cost / 2 : -1;
      if (code === C.omega) return psy || cost < 55 ? 902 - cost / 2 - Number(this.enemies.length > 0 && this.canBattle) * 60 : -1;
      if (code === C.wonder) return this.enemyBackrow.length ? 815 - cost / 2 : -1;
      if (code === C.lambda) {
        const spareGamma = has(this.hand, C.gamma);
        return spareGamma && !this.ownLive(code) ? (psy ? 958 : 768) - cost / 2 : psy && !this.extra.some(x => level(x) === 8) ? 811 - cost : -1;
      }
      if (code === C.anima) {
        const target = best(this.animaTargets(group[0]), x => this.removal(x, 'send'));
        const liveStarter = small.has(group[0].code) && this.fuel && this.unused(group[0].code, 0, MONSTER) && this.hasMissingBossInDeck();
        return target >= 55 ? 920 + target / 8 - cost / 2 :
          group[0].code === C.genni && !liveStarter && this.unused(C.genni, 1, GRAVE) &&
          this.grave.some(x => this.copyValue(x.code) > 0) ? 806 - cost / 2 : -1;
      }
      if (code === C.almiraj) {
        const material = group[0];
        const fedGrave = material.code === C.genni && this.grave.some(x => this.copyValue(x.code) > 0) ||
          material.code === C.pittore && this.drawOkay && this.hand.some(x => witches.has(x.code) || familySpells.has(x.code)) ||
          material.code === C.potterie && this.hand.length === 0;
        return fedGrave && cost < 55 ? 776 - cost / 2 : -1;
      }
      if (code === C.halq) {
        const halqRoute = has(this.extra, C.wonder) && (this.enemyBackrow.length > 0 || !this.boss);
        const tuner = [C.ash, C.gamma].some(code => this.deckTarget(code) || has(this.hand, code));
        return halqRoute && (psy && !this.extra.some(x => level(x) === 8) || !psy && (tuner || this.enemyBackrow.length)) ?
          847 - cost / 2 : -1;
      }
      if (code === C.phoenix || code === C.unicorn) {
        if (!this.hand.length) return -1;
        const target = best(code === C.phoenix ? this.enemyBackrow : this.enemy, x => this.removal(x, code === C.phoenix ? 'destroy' : 'return'));
        return target >= 68 ? 820 + target / 2 - cost : -1;
      }
      return -1;
    };
    const highest = ordered(groups, score)[0];
    if (highest && highest.score > 0) return { code, materials: highest.item, score: highest.score };
  }

  private summonNormal(c: Card) {
    if (this.memory.normalUsed) return -1;
    if (small.has(c.code)) {
      if (c.code === C.genni && has(this.extra, C.anima) && this.animaTargets().length && this.canPaySummonTax([EXTRA], 100)) return 884;
      if (this.fuel && this.hasMissingBossInDeck() && this.unused(c.code, 0, MONSTER) && !this.activeStarter) return 806 + this.summonValue(c) / 12;
      if (!this.established && (this.replenish || this.ownLive(C.right) || this.backrow.some(x => x.code === C.right && live(x)))) return 735 + this.summonValue(c) / 10;
      if (!this.established && c.code === C.genni && has(this.extra, C.anima) && this.grave.some(x => this.copyValue(x.code) > 0)) return 790;
      if (this.canBattle && attack(c) > 0 && (!this.enemies.length || this.attackValue(c) > 0)) return 710 + attack(c) / 150;
    }
    if (level(c) >= 5 && this.canBattle && !this.memory.noDamage && !this.enemies.length) {
      const required = level(c) >= 7 ? 2 : 1;
      const material = ordered(this.monsters, x => -this.keep(x) - attack(x) / 25).slice(0, required).map(x => x.item);
      const prior = this.fieldAttack();
      if (material.length === required && prior < this.state.lp[1] && this.fieldAttack(material) + attack(c) >= this.state.lp[1]) return 1410;
    }
    return -1;
  }

  private reposition(c: Card) {
    if (c.position === 1) return this.desiredPosition(c) === 4 &&
      (c.code === C.verre || !this.canBattle && defense(c) > attack(c)) ? 632 : -1;
    return this.canBattle && this.desiredPosition(c) === 1 && this.attackValue(c) > 0 ? 662 : -1;
  }

  private choose(option: Choice, reason: string, plan?: Plan) {
    const c = option.card && this.detail(option.card);
    if (c) {
      const description = option.descriptionId ?? c.description ?? 0;
      this.memory.active = { card: c, description, plan, setting: option.label === '覆盖魔法／陷阱' };
      if (plan && synchros.has(plan.code)) this.memory.synchro = { ...plan, committed: [] };
      if (option.label === '攻击') this.memory.battle = { attacker: c };
      if (option.label === '通常召唤' || option.label === '覆盖怪兽') this.memory.normalUsed = true;
      if (this.main && this.prompt.opcode === 11) this.memory.main1Open = false;
      if (c.code === C.crossout && (option.label === '连锁发动' || option.label === '发动')) this.memory.crossoutName = this.namedCounter(c);
      if (c.code === C.genni && c.location === GRAVE && (option.label === '连锁发动' || option.label === '发动')) this.memory.genniSpell = undefined;
    } else {
      this.memory.active = undefined;
    }
    return this.emit({ value: option.value }, reason, c?.code);
  }

  private command() {
    const p = this.prompt, choices = p.choices;
    if (!choices?.length || choices.some(o => !Number.isInteger(o.value)) || new Set(choices.map(o => o.value)).size !== choices.length)
      return this.fail('malformed commands');
    const actions = p.opcode === 16 ? ['连锁发动'] : p.opcode === 10 ? ['攻击', '发动'] :
      ['发动', '通常召唤', '特殊召唤', '覆盖怪兽', '覆盖魔法／陷阱', '改变表示形式'];
    const transitions = p.opcode === 16 ? ['不连锁／继续'] : p.opcode === 10 ? ['进入主要阶段 2', '结束回合'] :
      ['进入战斗阶段', '结束回合', '洗切手牌'];
    for (const choice of choices) {
      const { card, label } = choice;
      if (!(card ? actions : transitions).includes(label)) return this.fail(`unrecognized command ${label}`);
      if (card && !catalog.has(card.code)) {
        const basicMonsterAction = p.opcode === 11 && label === '改变表示形式' || p.opcode === 10 && label === '攻击';
        if (!basicMonsterAction || !card.code || !this.monsters.some(c => same(c, card)))
          return this.fail(`uncovered command card ${card.code}`);
      }
    }
    const forced = choices.filter(o => o.card?.forced);
    if (p.forced && !forced.length) return this.fail('missing mandatory chain candidate');
    const plans = new Map<Choice, Plan>();
    const candidates = ordered(forced.length ? forced : choices, o => {
      if (!o.card) return -1;
      const c = this.detail(o.card);
      switch (o.label) {
        case '发动': case '连锁发动': {
          const priority = this.activation(c, o.descriptionId);
          return priority === undefined ? this.fail(`uncovered effect ${c.code}/${o.descriptionId ?? c.description ?? 0} in ${c.location}`) : priority;
        }
        case '特殊召唤': {
          if (c.location !== EXTRA) return this.fail(`unexpected inherent summon ${c.code} in ${c.location}`);
          const plan = this.extraPlan(c);
          if (plan) plans.set(o, plan);
          return plan?.score ?? -1;
        }
        case '通常召唤': return this.summonNormal(c);
        case '攻击': return this.attackValue(c);
        case '改变表示形式': return this.reposition(c);
        case '覆盖怪兽': return !this.monsters.length && !this.established && !this.replenish &&
          this.enemies.some(x => attack(x) >= 1000) && defense(c) >= 1000 ? 500 + defense(c) / 100 : -1;
        case '覆盖魔法／陷阱': {
          if (c.code === C.imperm) return this.monsters.length || this.backrow.length ||
            this.handNegate(1, C.right) && this.enemies.some(live) ? 591 : -1;
          if (familyTraps.has(c.code)) return !has(this.backrow, c.code) ? 610 : -1;
          if (c.code === C.celebration) return !has(this.backrow, c.code) && this.fuel >= 2 &&
            (this.established || this.fusionValue(C.celebration) > 0) ? 595 : -1;
          return [C.called, C.crossout, C.draping, C.unveiling].some(code => code === c.code) &&
            this.fuel > (this.ownLive(C.verre) && this.ownLive(C.haine) ? 2 : this.established ? 1 : 0) &&
            !has(this.backrow, c.code) && (c.code !== C.draping || this.established) ? 580 : -1;
        }
        default: return this.fail(`uncovered command ${o.label}`);
      }
    });
    const first = candidates[0];
    if (forced.length || first.score > 0) {
      if (first.item.card && ['发动', '连锁发动'].includes(first.item.label) && first.item.card.code === C.called)
        this.memory.calledTarget = this.calledRevivalInstance(this.detail(first.item.card), this.frame);
      return this.choose(first.item,
        `${first.item.label} ${first.item.card?.code} (priority ${Math.round(first.score)})`, plans.get(first.item));
    }
    if (p.opcode === 10) {
      const required = publicRequiredAttack(choices, o => this.attackValue(this.detail(o.card!)));
      if (required) return this.choose(required, 'take the mandatory attack with the best public outcome');
    }
    const advance = (this.canBattle && this.field.some(x => (x.position ?? 1) & 1 && this.attackValue(x) > 0) ?
      choices.find(o => o.label === '进入战斗阶段') : undefined) ??
      choices.find(o => ['不连锁／继续', '进入主要阶段 2', '结束回合'].includes(o.label)) ??
      choices.find(o => o.label === '进入战斗阶段');
    return advance ? this.choose(advance, p.opcode === 16 ? 'hold interaction for a stronger legal window' : 'advance the native phase') :
      this.fail('no legal phase transition or chain pass');
  }

  private get isAttackTarget() {
    const { opcode, min, max, cards } = this.prompt;
    return opcode === 15 && this.hint === H.attack && this.attacker?.controller === 0 && cards &&
      cards.every((c): c is Card & { sequence: number } => c.sequence !== undefined) &&
      isBattleAttackTargetPrompt(this.ours, inBattle(this.state.phase), this.frame.chains.length, min ?? 0, max ?? 0, cards);
  }

  private selectScore(c: Card): number {
    const { hint, source } = this;
    const self = c.controller === 0;
    const enemy = c.controller === 1;
    const mode = this.resolvingSpell ?? source;
    if (this.prompt.opcode === 15 && this.resolving?.card === CREATURE_SWAP && this.resolving.owner === 1 &&
        hint === H.control && self && c.location === MONSTER)
      return -this.keep(c) - attack(c) / 1000;
    if (this.isAttackTarget && enemy && c.location === MONSTER) return this.battleValue(this.attacker!, c);
    if (source === C.genni && hint === H.remove && self && c.location === GRAVE && familySpells.has(c.code))
      return this.copyValue(c.code);
    if (hint === H.discard && source !== undefined && (small.has(source) || source === C.verre || source === C.haine ||
        source === C.phoenix || source === C.unicorn) && self &&
        (source === C.phoenix || source === C.unicorn ? c.location === HAND :
          c.location === HAND && spell(c) || c.location === SPELL && fuelBackrow.has(c.code) || c.location === DECK && familySpells.has(c.code)))
      return this.discard(c);

    if (mode === C.creation && hint === H.hand && self && c.location === DECK && witches.has(c.code)) return this.searchMonster(c);
    if (mode === C.holiday && hint === H.summon && self && c.location === GRAVE && witches.has(c.code)) return this.summonValue(c);
    if (mode === C.unveiling && hint === H.summon && self && c.location === HAND && witches.has(c.code)) return this.summonValue(c);
    if (mode === C.collaboration && hint === H.faceup && self && c.location === MONSTER && witches.has(c.code))
      return this.collaborationValue(c);
    if (mode === C.draping && hint === H.returnHand && enemy && c.location === SPELL) return this.removal(c, 'return');
    if ((mode === C.confusion || mode === C.celebration) && hint === H.summon && self &&
        c.location === EXTRA && c.code === C.viceMaster) return 200;
    if (source !== undefined && small.has(source)) {
      if (hint === H.summon && self && c.location === DECK && witches.has(c.code) && c.code !== source)
        return this.summonValue(c, this.memory.active?.card);
      if (source === C.schmietta && hint === H.grave && self && c.location === DECK &&
          (witches.has(c.code) || familySpells.has(c.code) || familyTraps.has(c.code))) return this.mill(c);
      if (source === C.pittore && hint === H.grave && self && c.location === HAND &&
          (witches.has(c.code) || familySpells.has(c.code) || familyTraps.has(c.code))) return this.discard(c);
      if (source === C.potterie && hint === H.hand && self && c.location === GRAVE)
        return familySpells.has(c.code) ? this.searchSpell(c) + 45 : witches.has(c.code) ? this.searchMonster(c) : 40;
    }
    if (source === C.verre && hint === H.confirm && self && c.location === HAND && spell(c))
      return 200 + (familySpells.has(c.code) ? 20 : 0);
    if (source === C.haine && hint === H.destroy && enemy && fieldCard(c) && face(c))
      return this.removal(c, 'destroy') + (this.opposingBattler && same(c, this.opposingBattler) ? 35 : 0);
    if (source === C.viceMaster) {
      if (hint === H.destroy && fieldCard(c)) {
        if (enemy) return this.viceDestroy(c);
        if (self && c.code === C.restage && c.location === SPELL) return -56;
        if (self) return -200 - this.keep(c) - Number(c.code === C.bystreet || c.code === C.right || c.code === C.patronus) * 150;
      }
      if (hint === H.summon && self && (c.location === HAND || c.location === DECK) && small.has(c.code)) return this.viceSummonRoute(c);
      if (hint === H.hand && self && c.location === GRAVE && (familySpells.has(c.code) || familyTraps.has(c.code))) return this.viceRecovery(c);
    }
    if (source === C.distortion && self) {
      if (hint === H.hand && c.location === DECK && caster(c) && level(c) >= 5) return this.distortionSearch(c);
      if (hint === H.discard && c.location === HAND) return this.discard(c) +
        (this.distortionRevival(c) > 0 ? this.distortionRevival(c) : -Number(caster(c) && level(c) >= 5) * 95);
    }
    if (source === C.aruru && hint === H.returnHand) {
      if (enemy && fieldCard(c)) return this.removal(c, 'return') + (this.opposingBattler && same(c, this.opposingBattler) ? 70 : 0);
      if (self && c.location === GRAVE && familySpells.has(c.code)) return 37 + this.searchSpell(c) / 3 +
        Number(this.memory.spentSpells.has(c.code) || !this.ours) * 17;
    }
    if (source === C.patronus && self) {
      if (hint === H.deck && caster(c) && (c.location === GRAVE || c.location === BANISHED)) {
        const strandedBoss = this.hasMissingBoss(c) && !has(this.deck, c.code) && !has(this.hand, c.code);
        const holidayRoute = has(this.hand, C.holiday) || has(this.deck, C.holiday) ||
          has(this.grave, C.holiday) && has(this.grave, C.genni);
        if (strandedBoss && (c.location === BANISHED || !holidayRoute)) return 240;
        if (c.location === BANISHED) return 140 + Number(this.hasMissingBoss(c)) * 50;
        if (rank(c)) return this.extra.some(x => x.code === C.savage) && this.grave.filter(rank).length === 1 ? 36 : 105;
        const stillLive = small.has(c.code) && this.unused(c.code, c.code === C.pittore || c.code === C.potterie ? 0 : 1, GRAVE);
        return 80 + Number(this.hasMissingBoss(c) && !has(this.grave.filter(x => !same(x, c)), c.code) && !has(this.deck, c.code)) * 30 -
          Number(stillLive) * 30 - Number(this.hasMissingBoss(c) && has(this.hand, C.holiday)) * 74;
      }
      if (hint === H.hand && familySpells.has(c.code) && (c.location === DECK || c.location === BANISHED)) return this.searchSpell(c) + 70;
    }
    if (source === C.masterpiece) {
      if ((hint === id(C.masterpiece) && c.location === GRAVE || hint === H.hand && self && c.location === DECK) && spell(c)) {
        if (familySpells.has(c.code)) return this.searchSpell(c) + Number(this.deckTarget(c.code)) * 40;
        if (c.code === C.grass) return this.deckAdvantage() >= 2 ? 175 : 60;
        if (c.code === C.extravagance) return 131;
        if (c.code === C.storm || c.code === C.darkRuler) return this.enemy.length ? 138 : 70;
        return 100 - Number(has(this.hand, c.code)) * 38;
      }
      if (hint === H.remove && self && c.location === GRAVE && spell(c)) {
        const recoverable = familySpells.has(c.code) && !this.memory.spentSpells.has(c.code);
        return 125 - Number(recoverable) * (this.grave.some(x => x.code === C.patronus) ? 18 : 70) -
          Number(c.code === C.fusion && this.drawOkay) * 80 - Number(has(this.grave, C.genni) && this.copyValue(c.code) > 0) * 40 +
          Number(this.grave.some(x => x.code === c.code && !same(x, c))) * 30;
      }
      if (hint === H.summon && self && c.location === DECK && witches.has(c.code)) return this.masterpieceTarget(c);
    }
    if (source === C.restage && self) {
      if (hint === H.hand && c.location === DECK && (c.code === C.right || c.code === C.left))
        return 90 + Number(c.code === C.right) * 70 - Number(has(this.backrow, c.code) || has(this.hand, c.code)) * 110;
      if (hint === H.summon && c.location === GRAVE && caster(c) && level(c) > 0 && level(c) <= 3)
        return this.summonValue(c) + Number(c.code === C.genni && this.animaTargets().length > 0) * 75;
    }

    if (source === C.called && hint === H.remove && enemy && c.location === GRAVE && (type(c) & 1)) {
      const calledIdx = this.frame.chains.findLastIndex(e => e.owner === 0 && e.card === C.called && !e.disabled);
      const chainBeforeCalled = calledIdx >= 0 ? this.frame.chains.slice(0, calledIdx) :
        this.frame.chains.filter(e => e !== this.resolving);
      const frame = { ...this.frame, chains: chainBeforeCalled };
      const opposing = [...frame.chains].reverse().find(e => e.owner === 1 && !e.disabled);
      const exact = this.memory.calledTarget ??
        this.calledRevivalInstance({ code: C.called, controller: 0, location: SPELL }, frame);
      if (exact && slot(c) === slot(exact) && c.code === exact.code) return 2000;
      const named = drawInterruptionCounterTarget({ code: C.called, controller: 0, location: SPELL }, frame) ??
        calledEffectTarget({ code: C.called, controller: 0, location: SPELL }, frame) ??
        exact?.code ??
        calledRevivalTarget({ code: C.called, controller: 0, location: SPELL }, frame) ??
        opposing?.card;
      return publicGraveRemovalValue(c, frame) + Number(c.code === named) * 1000;
    }
    if (source === C.crossout && hint === H.remove && self && c.location === DECK && c.code === this.memory.crossoutName) return 1000;
    if (source === C.imperm && [H.target, H.faceup, H.negate].includes(hint) && enemy && c.location === MONSTER && face(c)) {
      const pending = [...this.frame.chains].reverse().find(e => e.owner === 1 && !e.disabled && e.location === MONSTER);
      return publicNegationTargetValue(c, this.frame) + Number(c.code === pending?.card && c.sequence === pending?.sequence) * 1000;
    }
    if (source === C.gamma && hint === H.summon && self && c.code === C.driver &&
        [HAND, DECK, GRAVE].includes(c.location)) return (c.location === HAND ? 120 : c.location === DECK ? 110 : 90) -
          this.memory.tax([HAND, c.location], false, true) * 120;
    if (source === C.savage && hint === H.equip && self && c.location === GRAVE && rank(c)) return 100 * rank(c) + attack(c) / 100;
    if (source === C.omega) {
      if (hint === id(C.omega, 2) && c.location === BANISHED) {
        return this.omegaReturn(c);
      }
      if (hint === H.deck && c.location === GRAVE) {
        if (enemy) return publicGraveRemovalValue(c, this.frame) + 45;
        return 30 + Number(this.hasMissingBoss(c) && !has(this.deck, c.code) && !has(this.hand, C.holiday)) * 85 +
          Number(c.code === C.driver || c.code === C.ash) * 49;
      }
    }
    if (source === C.wonder && hint === H.destroy && fieldCard(c) && (c.location === SPELL || Boolean(type(c) & 6)))
      return enemy ? this.removal(c, 'destroy') : self ?
        (c.code === C.restage && !this.memory.drawLocked && (this.deckTarget(C.right) || this.deckTarget(C.left)) ? 120 : 0) +
        (this.memory.impermColumns.has(c.sequence ?? -1) ? 80 : 0) +
        this.discard({ ...c, location: HAND }) / 20 - this.keep(c) : -Infinity;
    if (source === C.wonder && hint === H.summon && self && c.location === EXTRA) {
      const needSavage = this.grave.some(rank);
      return c.code === C.savage ? Number(needSavage) * 90 : c.code === C.omega ? 65 : 55;
    }
    if (source === C.borrelsword && hint === H.position && c.location === MONSTER) {
      if (!this.ours && enemy && this.attacker && same(c, this.attacker)) return 1200;
      if (enemy && this.defender && same(c, this.defender) && defense(c) < (this.attacker ? this.battlePair(this.attacker, c)[0].attack : 3000)) return 800;
      if (enemy && this.ours && this.attacker?.code === C.borrelsword && !this.defender && defense(c) >= attack(this.attacker)) return -1;
      return publicDoubleAttackTarget(c, C.borrelsword, this.memory.attacked);
    }
    if (source === C.phoenix && hint === H.destroy && enemy && (c.location === SPELL || Boolean(type(c) & 6))) return this.removal(c, 'destroy');
    if (source === C.unicorn && hint === H.deck && fieldCard(c)) return enemy ? this.removal(c, 'return') : self ? -200 - this.keep(c) : -Infinity;
    if (source === C.halq && hint === H.summon && self) {
      if (c.location === EXTRA && c.code === C.wonder) return 180;
      if ([HAND, DECK].includes(c.location) && (type(c) & TUNER))
        return Number(c.location === DECK) * 65 - this.memory.tax([c.location], false, true) * 115 +
          Number(c.code === C.ash && !has(this.hand, C.ash)) * 24 +
          Number(c.code === C.gamma && has(this.grave, C.driver)) * 15;
    }
    if (source === C.lambda && hint === H.hand && self && c.location === DECK && c.code === C.gamma) return 100;
    if (source === C.almiraj && hint === H.target && self && c.location === MONSTER)
      return this.keep(c) + Number(this.pendingRemoval(c)) * 100;
    if (source === C.anima && hint === H.equip && c.location === MONSTER)
      return enemy ? this.removal(c, 'send') : self ? -200 - this.keep(c) : -Infinity;

    if ((this.resolving?.owner === 1 && this.resolving.card === EVENLY_MATCHED ||
        this.sourceOwner === 1 && source === EVENLY_MATCHED) &&
        this.prompt.opcode === 15 && hint === H.remove && self && fieldCard(c)) {
      const lastBystreet = c.code === C.bystreet && live(c) &&
        this.backrow.filter(x => x.code === C.bystreet && live(x)).length === 1;
      const keepScore =
        c.code === C.viceMaster && live(c) ? 520 :
        c.code === C.verre && live(c) ? 480 :
        c.code === C.haine && live(c) ? 450 :
        c.code === C.savage && live(c) ? 430 :
        c.code === C.aruru && live(c) ? 390 :
        c.code === C.patronus && (!face(c) || live(c)) ? 350 :
        lastBystreet ? 310 :
        (c.code === C.right || c.code === C.left) && live(c) ? 230 :
        c.location === MONSTER ? 180 : 80;
      const baseKeep = this.keep(c);
      return -(keepScore + (Number.isFinite(baseKeep) ? baseKeep / 10 : 0));
    }
    if (this.state.phase === END && this.ours && this.sourceOwner !== 1 && (hint === H.discard || hint === H.grave) && this.hand.length > 6 &&
        self && c.location === HAND) return this.discard(c);
    return -Infinity;
  }

  private cards() {
    const p = this.prompt, offered = p.cards;
    const { hint, source } = this;
    const { min, max } = p;
    const toggle = p.opcode === 26;
    if (!offered || !natural(min) || !natural(max) || (p.opcode === 20 ? max === 0 : max < min) ||
        toggle && !p.selected) return this.fail('malformed card selection');
    const cards = offered.map(c => this.detail(c));
    const selected = (p.selected ?? []).map(c => this.detail(c));
    if (p.opcode === 20) return this.tribute(cards, min, max);
    if (hint === H.synchro) return this.synchroMaterials(cards, selected, min, max);
    const mode = this.resolvingSpell;
    if ((mode === C.confusion || mode === C.celebration) && hint === H.fusion)
      return this.selectPair(cards, selected, (a, b) => this.fusionPairValue(a, b, mode), 'select two legal materials for Vice-Madame');
    if (mode === C.celebration && hint === H.destroy)
      return this.selectPair(cards, selected, (a, b) => this.celebrationDestroyPair(a, b), 'destroy one Witchcrafter and one opposing card');

    const plan = this.memory.active?.plan;
    if (plan && hint === H.link) {
      const remaining = cards.filter(c => !selected.some(x => same(x, c)));
      const pool = [...selected, ...remaining].filter(c => c.controller === 0 && c.location === MONSTER && face(c));
      const groups = this.linkGroups(plan.code, pool, selected).filter(group => group.length >= min && group.length <= max);
      if (toggle && p.finishable && groups.some(group => group.length === selected.length))
        return this.emit({ cancel: true }, 'confirm the completed native Link materials');
      const continuations = groups.filter(group => group.length > selected.length);
      const preferred = continuations.find(group =>
        group.length === plan.materials.length && plan.materials.every(c => group.some(m => same(c, m))));
      const group = preferred ?? ordered(continuations, group => -this.materialCost(group))[0]?.item;
      if (!group) return this.fail('no legal Link material continuation with a summon zone');
      const picks = ordered(cards, c => -this.keep(c)).filter(({ item }) =>
        !selected.some(c => same(c, item)) && group.some(c => same(c, item)));
      return this.emit({ indices: (toggle ? picks.slice(0, 1) : picks).map(x => x.index) },
        'select Link materials with an available summon zone', picks[0]?.item.code);
    }
    const patronus = source === C.patronus && hint === H.hand &&
      [...cards, ...selected].length > 0 && [...cards, ...selected].every(c => c.location === BANISHED && familySpells.has(c.code));
    const reveal = source === C.verre && hint === H.confirm;
    const chooseDistinct = patronus || reveal;
    const draping = (source === C.draping || source === C.genni && this.memory.genniSpell === C.draping) && hint === H.returnHand;
    if (toggle && (selected.length > max || selected.some(c => !Number.isFinite(this.selectScore(c)))))
      return this.fail('uncovered selected cards in native toggle');
    const ranked = ordered(cards, c => selected.some(x => same(x, c)) || chooseDistinct && has(selected, c.code) ?
      -Infinity : this.selectScore(c)).filter(x => Number.isFinite(x.score));
    if (this.isAttackTarget && p.cancelable && !ranked.some(x => x.score > 0))
      return this.emit({ cancel: true }, 'decline the now unprofitable attack');
    const names = new Set(selected.map(c => c.code));
    const candidates = ranked.filter(x => {
      if (!chooseDistinct) return true;
      if (names.has(x.item.code)) return false;
      names.add(x.item.code);
      return true;
    });
    let count = min;
    if (chooseDistinct || draping) count = Math.min(max, candidates.length + selected.length);

    const reason = patronus ? 'recover every offered distinct Witchcrafter Spell' :
      reveal ? 'reveal one Spell per name to maximize Verre’s battle boost' : `select for native hint ${hint}`;
    if (toggle) {
      if (p.finishable && selected.length > 0 && selected.length >= count && selected.length >= min)
        return this.emit({ cancel: true }, 'confirm the completed native selection');
      if (!candidates.length) return this.fail('no covered continuation for native toggle');
      count = 1;
    }
    if (count > 63 || count > candidates.length || !toggle && (count < min || count > max))
      return this.fail(`uncovered selection ${cards.map(c => `${c.code}@${slot(c)}`).join(', ')}`);
    if (count === 0 && max !== 0) return this.fail('missing selection plan');
    const picks = candidates.slice(0, count);
    if (source === C.lambda && hint === H.hand && this.memory.lambdaSearchHint) {
      this.memory.lambdaSearchPending = false;
      this.memory.lambdaSearchHint = false;
    }
    if (source === C.genni && hint === H.remove) this.memory.genniSpell = picks[0]?.item.code;
    if (source === C.wonder && hint === H.summon && this.resolving?.owner === 0 && picks.length === 1) {
      const tuner = this.field.find(c => c.code === C.wonder && c.sequence === this.resolving?.sequence);
      if (!tuner) return this.fail('missing Wonder Magician for its resolving Synchro effect');
      const code = picks[0].item.code;
      const materials = ordered(this.synchroGroups(code, tuner), group => -this.materialCost(group))[0]?.item;
      if (!materials) return this.fail('no material group for Wonder Magician’s offered Synchro');
      this.memory.synchro = { code, materials, committed: [], tuner, score: 0 };
    }
    if (this.isAttackTarget && this.memory.battle && picks[0]) {
      const { controller, location, sequence } = picks[0].item;
      if (sequence === undefined) return this.fail('missing attack target address');
      this.memory.battle.defender = { controller, location, sequence };
    }
    return this.emit({ indices: picks.map(x => x.index) }, reason, picks[0]?.item.code);
  }

  private selectPair(cards: Card[], selected: Card[], score: (a: Card, b: Card) => number, reason: string) {
    const p = this.prompt, toggle = p.opcode === 26;
    if (p.min! > 2 || p.max! < 2 || selected.length > 2) return this.fail('malformed native pair selection');
    if (toggle && selected.length === 2) {
      return p.finishable && Number.isFinite(score(selected[0], selected[1])) ?
        this.emit({ cancel: true }, 'confirm the completed native pair') : this.fail('the selected pair is not finishable');
    }
    const rows = cards.map((card, i) => ({ card, i }));
    const legal = selected.length === 1
      ? rows.map(x => ({ indices: [x.i], score: score(selected[0], x.card) }))
      : rows.flatMap((a, i) => rows.slice(i + 1).map(b => ({ indices: [a.i, b.i], score: score(a.card, b.card) })));
    const pair = ordered(legal.filter(x => Number.isFinite(x.score)), x => x.score)[0]?.item;
    if (!pair) return this.fail('no legal pair in the offered native selection');
    const indices = toggle ? pair.indices.slice(0, 1) : pair.indices;
    return this.emit({ indices }, reason, cards[indices[0]].code);
  }

  private materialCost(group: Card[]) {
    return group.reduce((sum, c) => sum + 10 + this.keep(c), 0);
  }

  private synchroMaterials(cards: Card[], selected: Card[], min: number, max: number) {
    const plan = this.memory.synchro;
    if (!plan) return this.fail('Synchro material request without an active Summon');
    const toggle = this.prompt.opcode === 26;
    const legal = (c: Card) => c.controller === 0 && c.location === MONSTER && face(c) && level(c) > 0 && !rank(c);
    if (![...cards, ...selected].every(legal) || min > 63 || max > 63 || selected.length > max)
      return this.fail('malformed Synchro material candidates');

    const fixed = [...plan.committed, ...selected];
    const contains = (group: Card[], c: Card) => group.some(x => same(c, x));
    const exact = (group: Card[]) => group.length === plan.materials.length && group.every(c => contains(plan.materials, c));
    const remaining = (group: Card[]) => cards.map((card, index) => ({ card, index }))
      .filter(({ card }) => contains(group, card) && !contains(fixed, card));
    const groups = this.synchroGroups(plan.code, plan.tuner).filter(group => fixed.every(c => contains(group, c)));
    const continuations = groups.filter(group => toggle ?
      this.prompt.finishable && group.every(c => contains(fixed, c)) || remaining(group).length > 0 :
      remaining(group).length >= min);
    const route = ordered(continuations, group => Number(exact(group)) * 1000 - this.materialCost(group))[0]?.item;
    if (!route) return this.fail('no legal continuation for the active Synchro material group');
    plan.materials = route;
    if (toggle && this.prompt.finishable && fixed.length > 0 && route.every(c => contains(fixed, c)))
      return this.emit({ cancel: true }, 'confirm the completed native Synchro material group', plan.code);

    // The first SELECT_CARD in the original procedure can ask for just the tuner.
    // The later SELECT_SUM or SELECT_UNSELECT owns the remaining group and its cardinality.
    const offered = remaining(route);
    const completesGroup = route.every(c => contains(fixed, c) || offered.some(x => same(x.card, c)));
    const count = toggle ? 1 : completesGroup && offered.length <= max ? offered.length : min;
    const picks = offered.slice(0, count);
    if (!picks.length || !toggle && (picks.length < min || picks.length > max)) return this.fail('missing native Synchro material selection');
    if (!toggle) plan.committed.push(...picks.map(({ card }) => card));
    return this.emit({ indices: picks.map(x => x.index) }, 'select the offered stage of the Synchro materials', picks[0].card.code);
  }

  private tribute(cards: Card[], min: number, max: number) {
    if (min < 1 || max < 1 || max > 63 || cards.some(c => c.controller !== 0 || c.location !== MONSTER || (c.tribute !== undefined && (!natural(c.tribute) || c.tribute < 1))))
      return this.fail('uncovered Tribute Summon');
    let bestGroup: { indices: number[]; cost: number } | undefined;
    const visit = (i: number, total: number, indices: number[], cost: number) => {
      if (indices.length > max || cost >= (bestGroup?.cost ?? Infinity)) return;
      if (total >= min) {
        bestGroup = { indices, cost };
        return;
      }
      for (let n = i; n < cards.length; n++)
        visit(n + 1, total + (cards[n].tribute ?? 1), [...indices, n], cost + 1 + this.keep(cards[n]) + attack(cards[n]) / 25);
    };
    visit(0, 0, [], 0);
    if (!bestGroup) return this.fail('no legal tribute group');
    return this.emit({ indices: bestGroup.indices }, 'pay the required native Tribute value');
  }

  private sum() {
    const p = this.prompt, cards = p.cards, mandatory = p.mandatory, target = p.target;
    if (!cards || !mandatory || !natural(target) || target < 1 || !natural(p.min) || !natural(p.max) ||
        p.max && p.max < p.min || p.mode !== 0 && p.mode !== 1 || !cards.length && !mandatory.length)
      return this.fail('malformed native sum selection');
    const greater = p.mode === 1, max = p.max || cards.length;
    const planned = this.memory.synchro?.materials ?? this.memory.active?.plan?.materials ?? [];
    type Group = { indices: number[]; sum: number; least: number; cost: number };
    let groups = new Map<string, Group>([['0', { indices: [], sum: 0, least: Infinity, cost: 0 }]]);
    for (const [i, card] of [...mandatory, ...cards].entries()) {
      const fixed = i < mandatory.length;
      const c = this.detail(card), parameter = c.parameter;
      if (!natural(parameter)) return this.fail('missing native sum contribution');
      if (!fixed && parameter === 0) continue;
      const values = parameter & 0x80000000 ? [parameter & 0x7fffffff] : [parameter & 0xffff, parameter >>> 16].filter(n => n > 0);
      if (!values.length || values.some(n => n === 0)) return this.fail('invalid native sum contribution');
      const next = fixed ? new Map<string, Group>() : new Map(groups);
      for (const group of groups.values()) {
        if (!fixed && group.indices.length >= max) continue;
        for (const value of values) {
          const sum = group.sum + value, least = Math.min(value, group.least);
          if (!greater && sum > target || greater && sum - least >= target) continue;
          const indices = fixed ? group.indices : [...group.indices, i - mandatory.length];
          const cost = group.cost + (fixed ? 0 : 10 + this.keep(c) + Number(planned.length > 0 && !planned.some(x => same(x, c))) * 120);
          const key = `${indices.length}:${sum}:${greater ? least : 0}`;
          if (cost < (next.get(key)?.cost ?? Infinity)) next.set(key, { indices, sum, least, cost });
        }
      }
      groups = next;
    }
    const legal = [...groups.values()].filter(g => (g.indices.length >= p.min! ||
      greater && mandatory.length > 0 && g.indices.length === 0) && g.indices.length + mandatory.length <= 63 &&
      (greater ? g.sum >= target : g.sum === target));
    const chosen = ordered(legal, g => -g.cost)[0]?.item;
    return chosen ? this.emit({ indices: chosen.indices }, 'pay the original core’s minimum-cost legal material sum') :
      this.fail('no legal native sum group');
  }

  private positions() {
    const p = this.prompt, places = p.places;
    if (!natural(p.count) || !places || places.length < Math.max(1, p.count) || places.some(z =>
      ![0, 1].includes(z.controller) || ![MONSTER, SPELL].includes(z.location) ||
      !natural(z.sequence) || z.sequence >= (z.location === MONSTER ? 7 : 8))) return this.fail('malformed place selection');
    const preferred = this.memory.synchro?.code ?? this.memory.active?.plan?.code ?? this.source;
    const sourceIsSpellTrap = preferred !== undefined && (spells.has(preferred) || traps.has(preferred));
    const score = (z: PublicTarget) => {
      const side = z.controller === 0 ? 300 : 0;
      if (p.opcode === 24) {
        const occupied = this.state.cards.find(c => slot(c) === slot(z));
        return (z.controller === 1 ? 100 : 0) + (occupied ? attack(occupied) / 100 : 0);
      }
      if (z.location === SPELL) return side + Number(sourceIsSpellTrap) * 60 +
        ([26, 14, 12, 16, 25, 9, 2, 0][z.sequence]) - Number(this.memory.impermColumns.has(z.sequence)) * 34 +
        (z.controller === 0 && preferred === C.imperm && this.memory.active?.setting ? Math.max(0, this.impermColumnTarget(z.sequence)) : 0);
      const animaTarget = preferred === C.anima && this.animaFront(z.sequence);
      if (animaTarget) return side + 155 + this.removal(animaTarget, 'send');
      const linkSummon = preferred !== undefined && !!links[preferred] && this.memory.active?.plan !== undefined;
      return side + Number(!sourceIsSpellTrap || this.memory.active?.plan !== undefined) * 60 +
        (linkSummon ? [10, 12, 8, 11, 9, 23, 22] : [24, 15, 22, 14, 23, 11, 10])[z.sequence] -
        Number(z.sequence < 5 && this.enemies.some(c => c.code === C.anima && live(c) &&
          (c.sequence === 5 && z.sequence === 3 || c.sequence === 6 && z.sequence === 1))) * 70;
    };
    return this.emit({ indices: ordered(places, score).slice(0, Math.max(1, p.count)).map(x => x.index) }, 'place cards in the highest-valued native zones');
  }

  private option() {
    const options = this.prompt.choices;
    const source = this.source;
    if (!options?.length || options.some(o => !natural(o.value))) return this.fail('malformed native options');
    const description = (c: Choice) => c.descriptionId ?? Number(c.label);
    const belongsTo = (code: number) => options.every(c => description(c) === id(code) || description(c) === id(code, 1));
    if ((source === C.extravagance || source === undefined) && belongsTo(C.extravagance)) {
      const psy = has(this.hand, C.gamma) && [...this.hand, ...this.deck, ...this.grave].some(c => c.code === C.driver);
      const lost = (needed: number, banishes: number) => {
        if (!needed || needed > banishes || this.extra.length < banishes) return 0;
        let chance = 1;
        for (let i = 0; i < needed; i++) chance *= (banishes - i) / (this.extra.length - i);
        return chance;
      };
      const lines = [
        { copies: this.extra.filter(c => c.code === C.viceMaster).length,
          value: has(this.hand, C.confusion) || has(this.hand, C.celebration) ? 4.5 : 0.8 },
        { copies: this.extra.filter(c => (c.code === C.omega || c.code === C.savage && this.grave.some(rank)) ||
            c.code === C.berserker && this.enemy.length > 0 || c.code === C.lambda && !has(this.extra, C.omega)).length,
          value: psy ? 6 : 0 },
        { copies: this.extra.filter(c => c.code === C.anima).length,
          value: has(this.hand, C.genni) && this.animaTargets().length ? 5.5 : 0 },
      ];
      const risk = lines.reduce((sum, { copies, value }) => sum + value * (lost(copies, 6) - lost(copies, 3)), 0);
      const payment = id(C.extravagance, this.handNegate(1, C.right) || risk >= 1 ? 0 : 1);
      const use = options.find(o => description(o) === payment) ?? options[0];
      return this.emit({ value: use.value }, 'maximize Extravagance draw using the offered random banish mode', C.extravagance);
    }
    if ((source === C.storm || source === undefined) && belongsTo(C.storm)) {
      const scores = this.stormValues();
      const use = ordered(options, o => scores[description(o) - id(C.storm)])[0].item;
      return this.emit({ value: use.value }, 'choose Lightning Storm’s higher-value board clear', C.storm);
    }
    if (this.resolvingSpell === C.celebration &&
        options.every(c => description(c) === id(C.celebration, 2) || description(c) === id(C.celebration, 3))) {
      const destroy = best(this.field, c => best(this.enemy, target => this.celebrationDestroyPair(c, target)));
      const fusion = this.fusionValue(C.celebration);
      const use = ordered(options, c => description(c) === id(C.celebration, 3) ? fusion : destroy)[0].item;
      const reason = description(use) === id(C.celebration, 3) ?
        'recycle Graveyard or banished materials for Vice-Madame' : 'trade a protected or expendable Witchcrafter for a live threat';
      return this.emit({ value: use.value }, reason, C.celebration);
    }
    return this.fail(`uncovered option descriptions ${options.map(description).join(', ')}`);
  }

  private confirmation() {
    const desc = this.prompt.description;
    if (desc === 30 && this.attacker?.controller === 0)
      return this.emit({ value: Number(this.attackValue({ ...this.attacker, direct: false }) > 0) }, 'reassess the battle replay');
    if (desc === 31 && this.attacker?.controller === 0) {
      const damage = this.memory.noDamage ? 0 : attack(this.attacker);
      const target = best(this.enemies, c => this.battleValue(this.attacker!, c));
      return this.emit({ value: Number(damage >= this.state.lp[1] || damage > 0 && 38 + damage / 28 >= target) }, 'compare the direct attack with the remaining battle targets');
    }
    if (desc === id(C.phoenix, 1) || desc === id(C.unicorn, 1))
      return this.emit({ value: Number(this.drawOkay) }, 'take the co-linked draw when draws are legal');
    if (desc === id(C.patronus)) {
      const gain = best(this.deck.filter(c => familySpells.has(c.code)), c => this.searchSpell(c));
      return this.emit({ value: Number(!this.memory.drawLocked && gain > 0 && [...this.grave, ...this.banished].some(caster)) },
        'apply Patronus’s optional search if a useful spell remains', C.patronus);
    }
    if (desc === id(C.restage))
      return this.emit({ value: Number(this.freeMonster && this.grave.some(c => caster(c) && level(c) > 0 && level(c) <= 3)) },
        'apply Restage’s optional revival', C.restage);
    return this.fail(`uncovered confirmation ${desc ?? '-'}`);
  }

  private announceNumber() {
    const p = this.prompt, choices = p.choices;
    if (!choices?.length || choices.some(o => !natural(o.value) || !natural(Number(o.label)) || Number(o.label) === 0))
      return this.fail('malformed number declaration');
    if (this.source === C.reasoning && this.sourceOwner === 1) {
      const seen = this.state.cards.filter(c => c.controller === 1 && [MONSTER, GRAVE, BANISHED].includes(c.location) && c.code);
      const baseline: Readonly<Record<number, number>> = { 4: 90, 3: 85, 7: 68, 8: 65, 2: 53, 1: 49, 6: 41 };
      const rank = (n: number) => (baseline[n] ?? 0) -
        6 * seen.filter(c => level(c) === n && (c.code === C.schmietta || c.code === C.pittore || bosses.has(c.code))).length;
      const chosen = ordered(choices, o => rank(Number(o.label)))[0].item;
      return this.emit({ value: chosen.value }, 'declare the level most likely to stop the opponent’s Reasoning');
    }
    if (this.source === C.masterpiece && this.sourceOwner !== 1) {
      const chosen = ordered(choices, o => best(this.deck.filter(c => witches.has(c.code) && level(c) === Number(o.label)),
        c => this.masterpieceTarget(c)))[0];
      if (chosen.score > -Infinity) return this.emit({ value: chosen.item.value }, 'balance the available Witchcrafter levels against their Spell banish cost', C.masterpiece);
      return this.fail('offered levels lack a legal Witchcrafter in the deck');
    }
    return this.fail('uncovered number declaration');
  }

  private announceCard() {
    if (this.source !== C.crossout || this.sourceOwner === 1) return this.fail('uncovered card name declaration');
    const target = this.memory.crossoutName ?? this.namedCounter({ code: C.crossout, controller: 0, location: SPELL });
    if (!target || !this.deckTarget(target)) return this.fail('Crossout name has no matching remaining Main Deck copy');
    const physical = this.printed.filter(c => c.controller === 0 && c.location === DECK && artworkCode(c.code) === target);
    const filters = this.prompt.filters ?? [];
    const legal = filters.filter((code, index) => natural(code) && code > 0 && code < 0x40000000 && filters[index + 1] === 0x40000100);
    const offered = legal.find(code => artworkCode(code) === target);
    const declared = filters.length ? offered : physical.find(c => c.code === target)?.code ?? physical[0]?.code;
    if (!declared || !physical.length) return this.fail('Crossout native filter excludes the matching deck name');
    this.memory.crossoutName = target;
    return this.emit({ value: declared }, 'declare the opposing effect’s name from the actual Main Deck', target);
  }

  answer(): Decision {
    const p = this.prompt;
    if (p.retry) return this.fail('native RETRY');
    switch (p.opcode) {
      case 10: case 11: case 16: return this.command();
      case 12: {
        const code = resolvePromptCardCode({ opcode: p.opcode, code: p.code, card: p.card });
        const description = p.description ?? p.card?.description;
        if (!code || !natural(description)) return this.fail('missing optional effect context');
        const location = p.card?.location ?? (code === C.viceMaster || code === C.verre ? MONSTER : undefined);
        const candidates = this.own.filter(c => c.code === code && ![DECK, EXTRA].includes(c.location) &&
          (location === undefined || c.location === location));
        const link = this.frame.chains.findLast(e => e.owner === 0 && !e.disabled && e.card === code && e.description === description);
        const offered = p.card ? { ...p.card, code } :
          candidates.find(c => link && c.location === link.location && c.sequence === link.sequence) ??
          (candidates.length === 1 ? candidates[0] : undefined);
        if (!offered) return this.fail(`cannot identify optional effect instance for ${code}/${description}`);
        const card = this.detail(offered), priority = this.activation(card, description);
        if (priority === undefined) return this.fail(`uncovered optional effect ${card.code}/${description}`);
        return priority > 0 ? this.choose({ value: 1, label: '发动', card, descriptionId: description }, 'accept the offered effect') :
          this.emit({ value: 0 }, 'hold the offered optional effect', card.code);
      }
      case 13: return this.confirmation();
      case 14: return this.option();
      case 15: case 20: case 26: return this.cards();
      case 18: case 24: return this.positions();
      case 19: {
        if (!natural(p.code) || p.code === 0 || !p.choices?.length || p.choices.some(c => ![1, 2, 4, 8].includes(c.value)))
          return this.fail('malformed battle positions');
        const c = this.own.find(c => c.code === p.code && c.location !== MONSTER) ??
          this.field.find(c => c.code === p.code) ?? { code: p.code, controller: 0, location: MONSTER };
        const desired = this.desiredPosition(c);
        const option = [desired, desired === 1 ? 4 : 1, 8, 2].find(value => p.choices!.some(c => c.value === value));
        return option === undefined ? this.fail('position mask has no covered choice') :
          this.emit({ value: option }, 'choose the incoming monster’s battle position', c.code);
      }
      case 21: case 25: {
        if (!p.cards?.length || p.cards.length > 64) return this.fail('malformed native ordering');
        const trigger = (c: Card) => c.code === C.savage ? 70 : c.code === C.halq ? 60 :
          c.code === C.wonder ? 49 : c.code === C.restage ? 40 : c.code === C.lambda ? 30 : 10;
        return this.emit({ indices: ordered(p.cards, p.opcode === 21 ? trigger : () => 0).map(x => x.index) },
          p.opcode === 21 ? 'order simultaneous triggers with key effects lower in the chain' : 'maintain the native ordering');
      }
      case 22: {
        if (!p.cards?.length || !natural(p.counterType) || !natural(p.count) || p.count === 0 ||
            p.cards.length > 32 || p.cards.some(c => !natural(c.available))) return this.fail('malformed counter allocation');
        let remaining = p.count;
        const counts = p.cards.map(() => 0);
        for (const { item, index } of ordered(p.cards.map(c => this.detail(c)), c => -this.keep(c))) {
          counts[index] = Math.min(remaining, item.available!);
          remaining -= counts[index];
        }
        return remaining === 0 ? this.emit({ counts }, 'pay the native counter cost from the least valuable sources') :
          this.fail('insufficient native counters');
      }
      case 23: return this.sum();
      case 132:
        if (p.choices?.some(c => c.value === 2)) return this.emit({ value: 2 }, 'choose scissors');
        return this.fail('malformed rock-paper-scissors options');
      case 140: case 141: {
        const n = p.count, choices = p.choices;
        if (!natural(n) || n === 0 || !choices || choices.length < n ||
            choices.some(c => !natural(c.value) || c.value === 0 || (c.value & (c.value - 1)) !== 0))
          return this.fail('malformed native flag declaration');
        const key = p.opcode === 140 ? 'race' : 'attribute';
        const score = (o: Choice) => this.enemies.filter(c => face(c) && c[key] === o.value).length * 20 -
          this.field.filter(c => c[key] === o.value).length * 10;
        return this.emit({ indices: ordered(choices, score).slice(0, n).map(o => o.index) }, 'declare flags based on public field composition');
      }
      case 142: return this.announceCard();
      case 143: return this.announceNumber();
      default: return this.fail('unsupported native prompt');
    }
  }
}
