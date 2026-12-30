// @ts-ignore TS5097: the standalone Node pilot imports TypeScript directly.
import { GENERIC_CODES, guardNormalSummon, isBattleAttackTargetPrompt } from './SharedPilotGuardrails.ts';
import { artworkCode, artworkDeck, artworkDescription, artworkMessages, artworkView } from './SharedArtwork.ts';
import { hasLinkSummonZone, planLinkMaterials } from './SharedLinkMaterials.ts';
import {
  assessPublicEffect, publicActivationNegationProtected, publicEffectFusionSummons, publicEffectSpecialSummons,
  publicMonsterTargetable, publicNegationTargetValue, publicProtocolProtection, publicSelectionDetails,
  PublicConfirmedSelection, type PublicCard, type PublicEffect, type PublicTarget,
} from './SharedPublicEffects.ts';
import {
  publicBattleAttackValue, publicBattlePosition, publicFieldRemovalValue, publicPendingRemovalTargets, publicRemovalWindowValue,
  publicRequiredAttack, type RemovalMode,
} from './SharedOpponentEvaluation.ts';
import {
  DRAW_HAND_TRAPS, drawHandTrapScore, isDrawTax, boardSpellScore, calledEffectTarget, calledRevivalTargetInstance, drawInterruptionCounterTarget, standardHandTrapScore,
  type UtilityFrame,
} from './SharedUtilityPolicy.ts';

export const CYBER_DRAGON = {
  dragon: 70095154, drei: 59281922, core: 23893227, proto: 26439287, phoenix: 3370104, cybern: 67159705,
  kirin: 76986005, valley: 3657444, laser: 4162088, barrier: 68774379,
  capsule: 11961740, polymerization: 24094653, bond: 37630732, burst: 52875873, darkHole: 53129443,
  photon: 66607691, deFusion: 95286165, bottomless: 29401950, mirror: 44095762, reflector: 91989718,
  hidden: 92773018, call: 97077563, sevenTools: 3819470,
  twin: 74157028, end: 1546123, nova: 58069384, infinity: 10443957,
  herz: 56364287, nachster: 1142880, vier: 29975188, soldier: 46659709, emergency: 60600126,
  repair: 86686671, overload: 3659803, cyberload: 55704856, duplication: 63995093, overflow: 82428674,
  sieger: 46724542, rampage: 84058253, megafleet: 87116928, fortress: 79229522, almiraj: 60303245,
  ash: 14558127, maxx: 23434538, imperm: 10045474, storm: 14532163, duster: 18144506, called: 24224830,
} as const;
const C = CYBER_DRAGON;
const DECK = 1, HAND = 2, MZ = 4, SZ = 8, GY = 16, BANISHED = 32, EXTRA = 64, OVERLAY = 128;
const MONSTER = 1, SPELL = 2, TRAP = 4, EFFECT = 32, FUSION = 64, XYZ = 0x800000, LINK = 0x4000000;
const MACHINE = 32, LIGHT = 16, MAIN1 = 4, MAIN2 = 256;
const H = {
  release: 500, discard: 501, destroy: 502, banish: 503, grave: 504, bounce: 505, hand: 506, deck: 507,
  special: 509, fusion: 511, xyz: 513, face: 514, equip: 518, detach: 519, replace: 521,
  tribute: 531, detachFrom: 532, link: 533, attack: 549, negate: 573,
};
const stats: Readonly<Partial<Record<number, readonly [number, number, number]>>> = {
  [C.dragon]: [5, 2100, 1600], [C.drei]: [4, 1800, 800], [C.core]: [2, 400, 1500],
  [C.proto]: [3, 1100, 600], [C.phoenix]: [4, 1200, 1600], [C.cybern]: [4, 0, 2000],
  [C.kirin]: [3, 300, 800], [C.valley]: [1, 0, 0], [C.laser]: [7, 2400, 1800],
  [C.barrier]: [6, 800, 2800], [C.twin]: [8, 2800, 2100], [C.end]: [10, 4000, 2800],
  [C.nova]: [0, 2100, 1600], [C.infinity]: [0, 2100, 1600], [C.herz]: [1, 100, 100],
  [C.nachster]: [1, 200, 200], [C.vier]: [4, 1100, 1600], [C.soldier]: [5, 2000, 0],
  [C.sieger]: [0, 2100, 0], [C.rampage]: [5, 2100, 1600], [C.megafleet]: [10, 0, 0],
  [C.fortress]: [8, 0, 0], [C.almiraj]: [0, 0, 0], [C.ash]: [3, 0, 1800], [C.maxx]: [2, 500, 200],
};
const fusionBodies = new Set<number>([C.twin, C.end, C.rampage, C.megafleet, C.fortress]);
const xyzBodies = new Set<number>([C.nova, C.infinity]);
const links = new Set<number>([C.sieger, C.almiraj]);
const traps = new Set<number>([C.bottomless, C.mirror, C.reflector, C.hidden, C.call, C.sevenTools, C.overflow, C.imperm]);
const fusionSpells = new Set<number>([C.bond, C.polymerization, C.overload, C.cyberload]);
const dragonMonsters = new Set<number>([C.dragon, C.core, C.drei, C.proto, C.herz, C.nachster, C.vier, C.nova, C.infinity, C.sieger]);
const renamed = new Set<number>([C.core, C.drei, C.herz, C.nachster, C.vier, C.sieger]);
const quickSpells = new Set<number>([C.deFusion, C.photon, C.cyberload, C.called]);
const yubelLovingDefender = 47172959;
const protectedBosses = new Set<number>([C.infinity, C.end, C.twin, C.rampage]);
const catalog = new Set<number>(Object.values(C));
const dangerousTraps = new Set<number>([C.mirror, C.bottomless, C.hidden, C.overflow, C.imperm,
  53582587, 41420027, 84749824, 40605147, 93016201, 50078509, 82732705]);
const boardWipes = new Set<number>([C.darkHole, C.mirror, C.burst, C.storm, C.duster, 12580477, 53582587]);
const responseOpcodes = new Set([10, 11, 12, 13, 14, 15, 16, 18, 19, 20, 21, 22, 23, 24, 25, 26, 132, 140, 141, 142, 143]);
const passiveEvents = new Set([
  3, 5, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 42, 53, 54, 55, 56, 71, 80, 81, 90, 91, 92,
  94, 96, 97, 100, 101, 102, 111, 113, 120, 130, 131, 133, 160, 162, 163, 164, 165, 170,
]);

type Card = PublicCard & {
  alias?: number; renamed?: boolean; baseAttack?: number; defense?: number; description?: number | string;
  tribute?: number; parameter?: number; available?: number; direct?: boolean; forced?: boolean;
  link?: number; linkMarker?: number; setcode?: string;
};
type Choice = { label: string; value: number; card?: Card | null; descriptionId?: number };
type Prompt = {
  opcode: number; player?: number; retry?: boolean; description?: number; card?: Card; code?: number;
  choices?: Choice[]; cards?: Card[]; selected?: Card[]; places?: PublicTarget[]; mandatory?: Card[];
  hint?: number | string; min?: number; max?: number; count?: number; forced?: boolean; finishable?: boolean;
  cancelable?: boolean; counterType?: number; target?: number; mode?: number; filters?: number[]; announceCards?: Card[];
};
type State = {
  turn: number; turnPlayer: number; phase: number; lp: number[]; cards: Card[];
  prompt?: Prompt; fault?: string | null; counts?: Record<string, number>[];
};
type Message = { opcode: number; raw: string; index?: number };
type Answer = { value: number } | { indices: number[] } | { counts: number[] } | { cancel: true };
type Decision = { answer: Answer; reason: string };
type Zone = Pick<Card, 'controller' | 'location' | 'sequence'>;
type Effect = 'default' | 'absorb' | 'negate' | 'revive' | 'boost' | 'float' | 'search' | 'extend' | 'mill' |
  'backrow' | 'drawBattle' | 'drawTwo' | 'recycle' | 'equip' | 'unequip' | 'shoot' | 'protect' | 'arm' | 'fire';
type FusionPlan = { code: number; materials: Card[]; damage: number; score: number };
type Intent = {
  card: Card; label: string; effect: Effect; materials?: Card[]; fusion?: FusionPlan;
  called?: { code: number; target?: PublicTarget; lost?: boolean };
  deFusion?: { target: Card; record?: FusionRecord };
};
type Chain = PublicEffect & { intent?: Intent; activationNegated?: boolean };
type FusionRecord = { materials: Card[]; size: number };
type Fighter = { power: number; strikes: number; piercing?: boolean; noDamage?: boolean; direct?: boolean };
const id = (code: number, index = 0) => code * 16 + index;
const desc = (o: Choice) => o.descriptionId ?? (typeof o.card?.description === 'number' ? o.card.description : 0);
const descriptionIndex = (code: number, description: number) => Math.floor(description / 16) === code ? description % 16 : -1;
const optionId = (o: Choice) => o.descriptionId ?? artworkDescription(Number(o.label));
const natural = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 0;
const face = (c: Card) => Boolean((c.position ?? 1) & 5);
const attackPosition = (c: Card) => Boolean((c.position ?? 1) & 1);
const live = (c: Card) => face(c) && !((c.status ?? 0) & 1);
const fieldCard = (c: Card) => c.location === MZ || c.location === SZ;
const battlePhase = (phase: number) => phase >= 8 && phase <= 128;
const slot = (c: Zone) => `${c.controller}:${c.location}:${c.sequence ?? 0}`;
const same = (a: Card, b: Card) => a.code === b.code && slot(a) === slot(b);
const has = (cards: readonly Card[], code: number) => cards.some(c => c.code === code);
const hasSlot = (cards: readonly Card[], card: Card) => cards.some(c => same(c, card));
const baseAtk = (c: Card) => stats[c.code]?.[1] ?? c.baseAttack ?? c.attack ?? 0;
const atk = (c: Card) => Math.max(0, c.attack ?? baseAtk(c) + (c.code === C.infinity ? 200 * (c.overlays?.length ?? 0) : 0));
const def = (c: Card) => Math.max(0, c.defense ?? stats[c.code]?.[2] ?? 0);
const level = (c: Card) => c.level ?? stats[c.code]?.[0] ?? 0;
const type = (c: Card) => c.type ?? (fusionBodies.has(c.code) ? MONSTER | EFFECT | FUSION :
  xyzBodies.has(c.code) ? MONSTER | EFFECT | XYZ : links.has(c.code) ? MONSTER | EFFECT | LINK :
  stats[c.code] ? MONSTER | EFFECT : traps.has(c.code) ? TRAP : catalog.has(c.code) ? SPELL : 0);
const machine = (c: Card) => Boolean((c.race ?? (stats[c.code] && ![C.ash, C.maxx, C.almiraj].some(n => n === c.code) ? MACHINE : 0)) & MACHINE);
const light = (c: Card) => Boolean((c.attribute ?? (machine(c) && ![C.cybern, C.phoenix, C.rampage, C.megafleet, C.fortress].some(n => n === c.code) ? LIGHT : 0)) & LIGHT);
const cyberDragon = (c: Card) => c.code === C.dragon || c.renamed && artworkCode(c.alias ?? 0) === C.dragon ||
  (c.location === MZ && live(c) || c.location === GY) && renamed.has(c.code) ||
  c.location === MZ && live(c) && c.code === C.proto;
const effectLabel = (label: string) => label === '发动' || label === '连锁发动';
const ranked = <T>(items: readonly T[], score: (item: T) => number) =>
  items.map((item, index) => ({ item, index, score: score(item) })).sort((a, b) => b.score - a.score || a.index - b.index);

function groups<T>(items: readonly T[], count: number): T[][] {
  if (!count) return [[]];
  return items.flatMap((item, i) => items.length - i < count ? [] :
    groups(items.slice(i + 1), count - 1).map(rest => [item, ...rest]));
}

class DuelMemory {
  readonly trace: (Decision & { turn: number; phase: number; opcode: number; hint: number; source?: number; card?: number })[] = [];
  readonly confirmed = new PublicConfirmedSelection();
  readonly chains = new Map<number, Chain>();
  readonly used = new Set<string>();
  readonly enemyUsed = new Set<string>();
  readonly attacks = new Map<string, number>();
  readonly equips = new Map<string, PublicTarget>();
  readonly fusions = new Map<string, FusionRecord>();
  readonly rampageStrikes = new Map<string, number>();
  readonly siegerDamageLock = new Set<string>();
  readonly fusionMaterials = new Map<number, Card[]>();
  readonly recentMoves = new Map<number, PublicTarget>();
  readonly taxes = new Set<number>();
  readonly impermColumns = new Set<number>();
  cursor = 0;
  turn = 0;
  hint = 0;
  resolving?: number;
  pending?: Intent;
  procedure?: Intent;
  attackChoice?: Card;
  battle?: { attacker: Zone; defender?: Zone };
  summon: Card[] = [];
  summonComplete = true;
  normalUsed = false;
  machineLock = false;
  drawLock = false;
  bondDamage = 0;
  kirinActive = false;
  burstLock = false;
  cyberloadAttacker?: string;

  private nextTurn() {
    this.hint = 0;
    this.used.clear();
    this.enemyUsed.clear();
    this.taxes.clear();
    this.impermColumns.clear();
    this.attacks.clear();
    this.rampageStrikes.clear();
    this.siegerDamageLock.clear();
    this.pending = this.procedure = this.attackChoice = this.battle = undefined;
    this.summon = [];
    this.recentMoves.clear();
    this.summonComplete = true;
    this.normalUsed = this.machineLock = this.drawLock = this.kirinActive = this.burstLock = false;
    this.bondDamage = 0;
    this.cyberloadAttacker = undefined;
  }

  observe(state: State, history: readonly Message[]) {
    if (history.length < this.cursor || state.turn < this.turn) throw new Error('CyberDragon native history regressed');
    const incoming = history.slice(this.cursor);
    if (this.cursor === 0) {
      const initial = state.turn - incoming.filter(e => e.opcode === 40).length;
      if (initial < 0) throw new Error('CyberDragon native history has too many turns');
      if (this.turn !== initial) this.nextTurn();
      this.turn = initial;
    }
    for (const e of incoming) {
      if (!/^(?:[0-9a-f]{2})+$/i.test(e.raw)) throw new Error(`CyberDragon malformed bytes at ${e.index ?? '?'}`);
    }
    for (const e of artworkMessages(incoming)) {
      const bytes = Uint8Array.from(e.raw.match(/../g)!, x => parseInt(x, 16));
      const view = new DataView(bytes.buffer);
      const fail = (why: string): never => { throw new Error(`CyberDragon native event ${e.opcode} at ${e.index ?? '?'}: ${why}`); };
      const length = (n: number) => { if (bytes.length !== n) fail(`expected ${n} bytes`); };
      const zone = (i: number): PublicTarget => ({ controller: bytes[i], location: bytes[i + 1], sequence: bytes[i + 2] });
      const code = () => artworkCode(view.getUint32(1, true) & 0x7fffffff);
      if (bytes[0] !== e.opcode) fail('opcode mismatch');
      this.confirmed.observe(e.opcode, bytes);
      switch (e.opcode) {
        case 1: fail('RETRY'); break;
        case 2:
          if (bytes.length === 1) break;
          length(7);
          if (bytes[1] === 3 && bytes[2] === 0) this.hint = view.getUint32(3, true);
          if (bytes[1] === 11 && this.resolving !== undefined) {
            const link = this.chains.get(this.resolving);
            const mask = view.getUint32(3, true);
            // The successful resolution reports the spell column relative to its owner.
            if (link?.card === GENERIC_CODES.imperm && !link.disabled && bytes[2] === link.owner) {
              for (let seq = 0; seq < 5; seq++)
                if (mask === 1 << (8 + seq)) this.impermColumns.add(link.owner === 0 ? seq : 4 - seq);
            }
          }
          break;
        case 40:
          length(2);
          this.turn++;
          this.nextTurn();
          break;
        case 41:
          length(3);
          this.pending = this.procedure = this.attackChoice = this.battle = undefined;
          this.recentMoves.clear();
          this.hint = 0;
          break;
        case 50:
          length(17);
          this.move(code(), zone(5), zone(9), bytes[12], view.getUint32(13, true));
          break;
        case 53: length(10); break;
        case 60: case 62: case 64: {
          length(9);
          const summoned = { ...zone(5), code: code(), position: bytes[8] };
          if (this.summonComplete) this.summon = [];
          this.summonComplete = false;
          this.summon.push(summoned);
          if (summoned.controller === 0 && e.opcode === 60) this.normalUsed = true;
          if (summoned.controller === 0 && e.opcode === 62 && this.resolving !== undefined) {
            const link = this.chains.get(this.resolving);
            if (link?.owner === 0 && !link.disabled && fusionSpells.has(link.card) && fusionBodies.has(summoned.code)) {
              const materials = this.fusionMaterials.get(this.resolving) ?? [];
              const minimum = summoned.code === C.end ? 3 : 2;
              const size = Math.max(minimum, link.intent?.fusion?.materials.length ?? 0, materials.length);
              this.fusions.set(slot(summoned), { materials, size });
              if (link.card === C.bond) this.bondDamage += baseAtk(summoned);
              if (link.card === C.cyberload) this.cyberloadAttacker = slot(summoned);
            }
          }
          break;
        }
        case 61: case 63: case 65:
          length(1);
          this.summonComplete = true;
          this.procedure = undefined;
          break;
        case 70: {
          length(17);
          const card = code(), owner = bytes[9], location = bytes[6], sequence = bytes[7];
          const description = view.getUint32(12, true), index = bytes[16];
          if (![0, 1].includes(owner) || !index || this.chains.has(index)) fail('invalid chain address');
          const effect = Math.max(0, descriptionIndex(card, description));
          const intent = owner === 0 && this.pending?.card.code === card ? this.pending : undefined;
          if (intent) this.pending = undefined;
          this.chains.set(index, { key: String(index), card, owner, location, sequence, description, effect, intent });
          if (owner === 1) this.enemyUsed.add(`${card}:${effect}:${location}`);
          else {
            this.used.add(`${card}:${effect}`);
            if (card === C.burst) this.burstLock = true; // Attack restriction is an activation cost.
          }
          break;
        }
        case 72: case 73: case 75: case 76: {
          length(2);
          const index = bytes[1];
          const link = this.chains.get(index) ?? fail('unknown chain link');
          if (e.opcode === 72) this.resolving = index;
          else if (e.opcode === 73) {
            this.resolving = undefined;
            link.resolved = true;
            if (!link.disabled) this.resolved(link, index);
          } else {
            link.disabled = true;
            if (e.opcode === 75) link.activationNegated = true;
          }
          break;
        }
        case 74:
          length(1);
          if ([...this.chains.values()].some(link => link.owner === 0 && link.card === C.drei && link.effect === 0 &&
              !link.activationNegated)) this.machineLock = true;
          this.chains.clear();
          this.fusionMaterials.clear();
          this.resolving = undefined;
          this.pending = undefined;
          this.hint = 0;
          break;
        case 83: {
          length(2 + 4 * bytes[1]);
          const link = [...this.chains.values()].at(-1);
          if (link && this.resolving === undefined)
            link.targets = [...link.targets ?? [], ...Array.from({ length: bytes[1] }, (_, i) => zone(2 + 4 * i))];
          break;
        }
        case 93:
          length(9);
          this.equips.set(slot(zone(1)), zone(5));
          break;
        case 95:
          length(5);
          this.equips.delete(slot(zone(1)));
          break;
        case 110: {
          length(9);
          const attacker = zone(1);
          this.battle = { attacker, defender: bytes[6] ? zone(5) : undefined };
          if (this.attackChoice && slot(this.attackChoice) === slot(attacker)) {
            const key = slot(attacker);
            this.attacks.set(key, (this.attacks.get(key) ?? 0) + 1);
          }
          this.attackChoice = undefined;
          break;
        }
        case 112: case 114:
          length(1);
          this.battle = undefined;
          break;
        default:
          if (!passiveEvents.has(e.opcode) && !responseOpcodes.has(e.opcode)) fail('unsupported opcode');
      }
    }
    if (this.turn !== state.turn) throw new Error('CyberDragon native turn history does not match state');
    this.cursor = history.length;
  }

  private move(code: number, from: PublicTarget, to: PublicTarget, position: number, reason: number) {
    if (slot(from) === slot(to)) return;
    if (to.controller === 0 && [HAND, MZ, SZ, GY, BANISHED].includes(to.location)) this.recentMoves.set(code, to);
    else if (from.controller === 0) this.recentMoves.delete(code);
    const active = this.resolving === undefined ? undefined : this.chains.get(this.resolving);
    if (from.location === GY) {
      const plans = [this.pending?.called, ...[...this.chains.values()].map(link => link.intent?.called)];
      for (const plan of new Set(plans)) {
        const target = plan?.target;
        if (!plan || !target || target.controller !== from.controller) continue;
        if (target.sequence === from.sequence) plan.lost = true;
        else if (target.sequence > from.sequence) target.sequence--;
      }
      const all = new Set([...this.fusionMaterials.values(), ...[...this.fusions.values()].map(f => f.materials)]);
      for (const cards of all) {
        const at = cards.findIndex(c => slot(c) === slot(from));
        if (at >= 0) cards.splice(at, 1);
        for (const c of cards) {
          if (c.location === GY && c.controller === from.controller && c.sequence !== undefined &&
              c.sequence > from.sequence) c.sequence--;
        }
      }
    }
    if (active?.owner === 0 && (reason & 0x40008) === 0x40008 &&
        fusionSpells.has(active.card) && this.resolving !== undefined) {
      const materials = this.fusionMaterials.get(this.resolving) ?? [];
      materials.push({ ...to, code, position });
      this.fusionMaterials.set(this.resolving, materials);
    }
    if (active?.owner === 0 && active.card === C.rampage && active.intent?.effect === 'mill' &&
        from.controller === 0 && from.location === DECK && to.controller === 0 && to.location === GY) {
      const key = slot({ controller: 0, location: MZ, sequence: active.sequence });
      this.rampageStrikes.set(key, (this.rampageStrikes.get(key) ?? 0) + 1);
    }
    if (from.location === MZ) {
      const old = slot(from), next = slot(to);
      const transfer = <T>(map: Map<string, T>) => {
        const previous = map.get(old);
        map.delete(old);
        if (previous !== undefined && to.location === MZ) map.set(next, previous);
      };
      transfer(this.attacks);
      transfer(this.rampageStrikes);
      transfer(this.fusions);
      if (this.siegerDamageLock.delete(old) && to.location === MZ) this.siegerDamageLock.add(next);
      if (this.cyberloadAttacker === old) this.cyberloadAttacker = to.location === MZ ? next : '';
      for (const [key, target] of this.equips) if (slot(target) === old) this.equips.delete(key);
    }
    if (from.location === SZ) this.equips.delete(slot(from));
  }

  private resolved(link: Chain, index: number) {
    if (link.owner === 0) {
      if (link.card === C.kirin) this.kirinActive = true;
      if (link.card === C.sieger) this.siegerDamageLock.add(slot({ controller: 0, location: MZ, sequence: link.sequence }));
      if (link.card === C.drei && link.effect === 0 || link.card === C.herz && link.effect === 0 ||
          link.card === C.nachster && link.effect === 1) this.machineLock = true;
      if (link.card === C.rampage && link.intent?.effect === 'mill' && !this.rampageStrikes.has(slot(link.intent.card)))
        this.rampageStrikes.set(slot(link.intent.card), 0);
      if (!fusionSpells.has(link.card)) this.fusionMaterials.delete(index);
    } else {
      if (link.card === 94145021) this.drawLock = true;
      if (isDrawTax(link.card)) this.taxes.add(link.card);
    }
  }
}

export class CyberDragonPilot {
  readonly deck: { main: readonly number[]; extra: readonly number[] };
  private readonly memory = new DuelMemory();

  constructor(deck: { main: readonly number[]; extra: readonly number[] }) {
    if (![deck?.main, deck?.extra].every(ids => Array.isArray(ids) && ids.every(c => natural(c) && c > 0 && c < 0x7fffffff)))
      throw new Error('CyberDragon requires native main and extra deck ID arrays');
    this.deck = artworkDeck(deck);
  }

  status() {
    return { program: 'cyberdragon', stage: 'development', trace: this.memory.trace };
  }

  answer(printed: State, messages: readonly Message[]): Decision | undefined {
    if (printed?.fault) throw new Error(`CyberDragon native fault: ${printed.fault}`);
    if (!printed || !natural(printed.turn) || ![0, 1].includes(printed.turnPlayer) || !natural(printed.phase) ||
        !Array.isArray(printed.lp) || printed.lp.length !== 2 || !printed.lp.every(natural) ||
        !Array.isArray(printed.cards) || !Array.isArray(messages)) throw new Error('CyberDragon malformed native state');
    const state = artworkView(printed);
    this.memory.observe(state, messages);
    if (!state.prompt || state.prompt.player === 1) return;
    return new Window(state, state.prompt, this.memory, this.deck, printed.cards).answer();
  }
}

class Window {
  readonly hand: Card[];
  readonly library: Card[];
  readonly extra: Card[];
  readonly field: Card[];
  readonly grave: Card[];
  readonly backrow: Card[];
  readonly enemy: Card[];
  readonly foes: Card[];
  readonly chains: Chain[];
  readonly opposing?: Chain;
  readonly resolving?: Chain;
  readonly intent?: Intent;
  readonly source?: number;
  readonly hint: number;
  readonly attacker?: Card;
  readonly defender?: Card;
  readonly ours: boolean;
  readonly canBattle: boolean;
  readonly utility: UtilityFrame;

  constructor(readonly state: State, readonly p: Prompt, readonly m: DuelMemory,
    readonly deck: CyberDragonPilot['deck'], readonly printed: Card[]) {
    const own = state.cards.filter(c => c.controller === 0);
    this.hand = own.filter(c => c.location === HAND);
    this.library = own.filter(c => c.location === DECK);
    this.extra = own.filter(c => c.location === EXTRA);
    this.field = own.filter(c => c.location === MZ);
    this.grave = own.filter(c => c.location === GY);
    this.backrow = own.filter(c => c.location === SZ);
    this.enemy = state.cards.filter(c => c.controller === 1 && fieldCard(c));
    this.foes = this.enemy.filter(c => c.location === MZ);
    this.chains = [...m.chains.values()].filter(c => !c.resolved);
    const last = this.chains.at(-1);
    const targetWindow = [13, 15, 20, 26].includes(p.opcode);
    const opponent = last?.owner === 0 && targetWindow ? this.chains.at(-2) : last;
    if (opponent?.owner === 1 && !opponent.disabled) this.opposing = opponent;
    this.resolving = m.resolving === undefined ? undefined : m.chains.get(m.resolving);
    const effect = this.resolving ?? last;
    this.intent = this.resolving ? this.resolving.intent : m.pending ?? m.procedure ?? effect?.intent;
    this.source = this.resolving?.card ?? this.intent?.card.code ?? effect?.card;
    this.hint = typeof p.hint === 'number' ? p.hint : m.hint;
    this.attacker = this.at(m.battle?.attacker) ?? (m.attackChoice && this.detail(m.attackChoice));
    this.defender = this.at(m.battle?.defender);
    this.ours = state.turnPlayer === 0;
    this.canBattle = this.ours && state.turn > 1 && (state.phase === MAIN1 || battlePhase(state.phase));
    const interactionLinks = this.opposing && this.opposing !== last ? this.chains.slice(0, -1) : this.chains;
    this.utility = { ...state, chains: interactionLinks, used: m.used, enemyUsed: m.enemyUsed };
  }

  private fail(why: string): never {
    const { turn, phase } = this.state;
    throw new Error(`CyberDragon turn ${turn} phase ${phase} prompt ${this.p.opcode} hint ${this.hint} source ${this.source ?? '-'}: ${why}`);
  }

  private emit(answer: Answer, reason: string, card?: number): Decision {
    this.m.trace.push({ answer, reason, turn: this.state.turn, phase: this.state.phase, opcode: this.p.opcode,
      hint: this.hint, source: this.source, card });
    return { answer, reason };
  }

  private at(zone?: Zone) { return zone && this.state.cards.find(c => slot(c) === slot(zone)); }
  private detail(c: Card) {
    if (c.location & OVERLAY) {
      const host = this.intent?.card ?? this.m.pending?.card;
      const address = this.at({ ...c, location: c.location & ~OVERLAY || MZ });
      const code = c.code || (address ?? host)?.overlays?.[c.position ?? 0] || 0;
      return { ...c, code };
    }
    return publicSelectionDetails(this.m.confirmed.card(c), this.state.cards);
  }

  private confirmationCard(code: number, description: number) {
    if (this.p.card) return this.detail({ ...this.p.card, code });
    const shown = this.state.cards.filter(c => c.controller === 0 && c.code === code && c.location !== DECK);
    const index = descriptionIndex(code, description);
    const eligible = code === C.core ? shown.filter(c => index < 0 ? c.location === MZ || c.location === GY :
      c.location === (index === 1 ? GY : MZ)) : shown;
    const link = this.chains.findLast(c => c.owner === 0 && c.card === code &&
      (index < 0 || c.description === description));
    const linked = link && eligible.find(c => c.location === link.location && c.sequence === link.sequence);
    const move = this.m.recentMoves.get(code);
    const moved = move && eligible.find(c => slot(c) === slot(move));
    const summoned = this.m.summon.findLast(c => c.controller === 0 && c.code === code);
    const recent = summoned && eligible.find(c => same(c, summoned));
    const field = code === C.core && index < 0 ? eligible.filter(c => c.location === MZ && face(c)) : [];
    const card = linked ?? moved ?? recent ?? (eligible.length === 1 ? eligible[0] : field.length === 1 ? field[0] : undefined);
    if (!card) return this.fail(`cannot identify native effect source ${code}`);
    return this.detail(card);
  }

  private get freeMain() { return 5 - this.field.filter(c => (c.sequence ?? 0) < 5).length; }
  private get freeBackrow() { return 5 - this.backrow.filter(c => (c.sequence ?? 0) < 5).length; }
  private get mainPhase() { return this.ours && [MAIN1, MAIN2].includes(this.state.phase); }
  private get rankFive() { return this.field.filter(c => face(c) && machine(c) && level(c) === 5); }
  private extraHas(code: number) { return this.extra.length ? has(this.extra, code) : this.deck.extra.includes(code); }
  private deckHas(code: number) { return this.library.length ? has(this.library, code) : this.deck.main.includes(code); }

  private keep(c: Card): number {
    const duplicate = this.hand.filter(x => x.code === c.code).length > 1;
    if (c.code === C.infinity) return live(c) ? 180 + 10 * (c.overlays?.length ?? 0) : 100;
    if (c.code === C.nova) return this.extraHas(C.infinity) ? 145 : 95;
    if (fusionBodies.has(c.code)) return 95 + atk(c) / 100;
    if (c.code === C.sieger) return 100;
    if (c.code === C.kirin) return this.m.bondDamage >= this.state.lp[0] || has(this.hand, C.bond) ? 120 : 18;
    if (c.code === C.herz) return c.location === GY ? 35 : 15;
    if (c.code === C.core) return c.location === HAND ? 105 : 33;
    if (c.code === C.dragon || c.code === C.soldier) return 70 + (this.extraHas(C.nova) ? 30 : 0);
    if ([C.ash, C.maxx, C.imperm].some(n => n === c.code)) return 85;
    if (c.code === C.valley) return this.m.drawLock ? 8 : 38;
    if (c.location === HAND && c.code === C.bond) return duplicate ? 20 : 90;
    return 20 + atk(c) / 75 + Number(c.location === HAND && !duplicate) * 10;
  }

  private cost(c: Card) {
    const herzLive = c.code === C.herz && !this.m.used.has(`${C.herz}:0`) && !this.m.used.has(`${C.herz}:2`);
    return this.keep(c) - Number(herzLive && c.location !== GY) * 65;
  }

  private removal(c: Card, mode: RemovalMode = 'destroy', targeted = true) {
    const value = publicFieldRemovalValue({ ...c, type: type(c), attack: atk(c) }, this.m.enemyUsed,
      { mode, targeted, cards: this.state.cards, chains: this.chains });
    return value > 0 && c.code === C.infinity && live(c) && c.overlays?.length ? Math.max(value, 115) : value;
  }

  private removalWindow(c: Card, mode: RemovalMode = 'destroy', targeted = true) {
    const value = publicRemovalWindowValue({ ...c, type: type(c), attack: atk(c) }, this.m.enemyUsed,
      { mode, targeted, cards: this.state.cards, chains: this.chains });
    const omniNegate = c.code === C.infinity && live(c) && c.overlays?.length && this.removal(c, mode, targeted) > 0;
    return omniNegate ? Math.max(value, 100) : value;
  }

  private targeted(c: Card) {
    return this.chains.some(e => e.owner === 1 && !e.disabled && e.targets?.some(t => slot(t) === slot(c)));
  }

  private damagePending(c: Card) {
    const top = this.opposing;
    if (!top) return false;
    if (this.targeted(c)) return true;
    if (c.location !== MZ) return top.card === C.duster || top.card === C.storm;
    if (top.card === C.mirror) return attackPosition(c);
    if (top.card === C.storm) return attackPosition(c) && !top.targets?.length;
    if (top.card === C.bottomless) return this.m.summon.some(x => same(x, c));
    return [C.darkHole, 12580477, 53582587].some(n => n === top.card);
  }

  private opposedSummon() {
    const present = this.m.summon.filter(c => c.controller === 1).map(c => this.detail(c))
      .filter(c => this.foes.some(x => same(x, c)));
    return present;
  }

  private attackPermitted(c: Card, cyberloadAttacker = this.m.cyberloadAttacker) {
    return (cyberloadAttacker === undefined || cyberloadAttacker === slot(c)) &&
      !(this.m.burstLock && cyberDragon(c));
  }

  private fighter(c: Card, extra = 0): Fighter {
    const strikes = c.code === C.twin && live(c) ? 2 : c.code === C.rampage ? 1 + (this.m.rampageStrikes.get(slot(c)) ?? 0) : 1;
    return { power: atk(c) + extra, strikes: this.attackPermitted(c) ? Math.max(0, strikes - (this.m.attacks.get(slot(c)) ?? 0)) : 0,
      piercing: c.code === C.end && live(c), noDamage: this.m.siegerDamageLock.has(slot(c)), direct: c.direct };
  }

  private attackers(leave: readonly Card[] = []) {
    return this.field.filter(c => attackPosition(c) && !leave.some(x => same(x, c)) &&
      this.attackPermitted(c));
  }

  private shell(c: Card) {
    return !face(c) ? Math.max(2400, c.code ? def(c) : 0) : attackPosition(c) ? atk(c) : def(c);
  }

  private hit(f: Fighter, c: Card) {
    const equipped = [...this.m.equips.values()].some(x => slot(x) === slot(c));
    if (c.code === yubelLovingDefender && live(c)) return { destroy: false, survives: false, damage: 0, loss: f.power };
    const reflect = publicBattleAttackValue({ code: 0, location: MZ, controller: 0, attack: Infinity },
      { ...c, equipped: equipped || undefined }, this.utility) < 0;
    if (reflect) return { destroy: false, survives: true, damage: 0, loss: Math.abs(f.power - this.shell(c)) };
    const delta = f.power - this.shell(c);
    const canDestroy = delta > 0 || delta === 0 && attackPosition(c) && face(c) && f.power > 0;
    const destroy = canDestroy && (c.code === 0 || this.removal(c, 'destroy', false) > 0);
    return { destroy, survives: !face(c) || !attackPosition(c) || delta > 0,
      loss: f.noDamage ? 0 : Math.max(0, -delta),
      damage: !f.noDamage && delta > 0 && (face(c) && attackPosition(c) || f.piercing && !!c.code) ? delta : 0 };
  }

  private damage(fighters: readonly Fighter[], foes: readonly Card[]) {
    const ready = fighters.filter(f => f.strikes > 0 && f.power > 0);
    const caps = ready.map(f => f.strikes);
    const hits = ready.map(f => foes.map(c => this.hit(f, c)));
    const memo = new Map<string, number>();
    const visit = (mask: number, lp: number): number => {
      if (!mask) return ready.reduce((n, f, i) => n + (f.noDamage ? 0 : f.power * caps[i]), 0);
      const key = `${mask}:${lp}:${caps.join(',')}`;
      const prior = memo.get(key);
      if (prior !== undefined) return prior;
      let best = 0;
      for (const [i, f] of ready.entries()) {
        const left = caps[i];
        if (!left) continue;
        if (f.direct && !f.noDamage) {
          caps[i]--;
          best = Math.max(best, f.power + visit(mask, lp));
        }
        for (const [j, hit] of hits[i].entries()) {
          if (!(mask & 1 << j) || hit.loss >= lp || !hit.destroy && !hit.damage) continue;
          caps[i] = hit.survives ? left - 1 : 0;
          best = Math.max(best, hit.damage + visit(hit.destroy ? mask & ~(1 << j) : mask, lp - hit.loss));
        }
        caps[i] = left;
      }
      memo.set(key, best);
      return best;
    };
    return visit((1 << foes.length) - 1, this.state.lp[0]);
  }

  private attackTarget(attacker: Card, target: Card) {
    const f = this.fighter(attacker), hit = this.hit(f, target);
    if (hit.loss >= this.state.lp[0] || hit.loss > 0 && face(target) && !hit.destroy) return -1000;
    const others = this.attackers().filter(c => !same(c, attacker)).map(c => this.fighter(c));
    const rest = hit.survives ? [...others, { ...f, strikes: Math.max(0, f.strikes - 1) }] : others;
    // A useful trade or the first attack on a facedown defender can open the rest of the board.
    if (!hit.destroy && !hit.damage) return !face(target) && atk(attacker) >= 1700 ? 28 - this.keep(attacker) / 15 : -100;
    const total = hit.damage + this.damage(rest, hit.destroy ? this.foes.filter(c => !same(c, target)) : this.foes);
    return Number(total >= this.state.lp[1]) * 400 + total / 36 +
      Number(hit.destroy) * (55 + this.removal(target, 'destroy', false) / 5) - Number(!hit.survives) * this.keep(attacker) / 2;
  }

  private attackValue(c: Card) {
    const fighter = this.fighter(c);
    if (!fighter.strikes) return -100;
    const direct = !this.foes.length || c.direct;
    const damage = fighter.noDamage ? 0 : fighter.power;
    const directScore = direct && damage > 0 ? 80 + damage / 36 + 400 * Number(damage >= this.state.lp[1]) : -100;
    return Math.max(directScore, ...this.foes.map(f => this.attackTarget(c, f)));
  }

  private fusionPlans(source: number, offered?: readonly Card[], prospective: readonly Card[] = []): FusionPlan[] {
    const own = this.state.cards.filter(c => c.controller === 0 && !hasSlot(prospective, c));
    const banishedCount = Math.max(0, ...own.filter(c => c.location === BANISHED).map(c => (c.sequence ?? 0) + 1));
    own.push(...prospective.map((c, index) => ({ ...c, location: BANISHED, position: 1, sequence: banishedCount + index })));
    const locations = source === C.overload ? [MZ, GY] : source === C.cyberload ? [MZ, BANISHED] : [HAND, MZ];
    const available = own.filter(c => locations.includes(c.location) && (c.location !== BANISHED || face(c)) && Boolean(type(c) & MONSTER) &&
      ![C.megafleet, C.fortress].some(n => n === c.code));
    const plans: FusionPlan[] = [];
    const current = this.canBattle ? this.damage(this.attackers().map(c => this.fighter(c)), this.foes) : 0;
    for (const code of [C.twin, C.end, C.rampage]) {
      if (offered ? !has(offered, code) : !this.extraHas(code)) continue;
      if (source === C.overload && code !== C.rampage) continue;
      const match = code === C.rampage ? (c: Card) => dragonMonsters.has(c.code) : cyberDragon;
      for (const materials of groups(available.filter(match), code === C.end ? 3 : 2)) {
        const power = stats[code]![1] * (source === C.bond ? 2 : 1);
        const fusion = { code, controller: 0, location: MZ, sequence: 7, position: 1 };
        const canAttack = this.attackPermitted(fusion, source === C.cyberload ? slot(fusion) : this.m.cyberloadAttacker);
        const mills = code === C.rampage && this.state.phase === MAIN1 ?
          Math.min(2, this.library.filter(c => machine(c) && light(c)).length) : 0;
        const attack = { power, strikes: canAttack ? code === C.twin ? 2 : 1 : 0, piercing: code === C.end };
        const others = source === C.cyberload ? [] : this.attackers(materials).map(c => this.fighter(c));
        const projected = (n: number) => this.canBattle ? this.damage([{ ...attack, strikes: attack.strikes + (canAttack ? n : 0) }, ...others], this.foes) : 0;
        const safeMills = Math.min(mills, Math.max(0, this.librarySize - 1));
        const allMillsDamage = mills > safeMills ? projected(mills) : 0;
        const damage = allMillsDamage >= this.state.lp[1] ? allMillsDamage : projected(safeMills);
        const lethal = damage >= this.state.lp[1];
        const benefit = code === C.rampage ? Math.min(materials.length, this.enemy.filter(c => c.location === SZ).length) * 34 : 0;
        const cost = materials.reduce((n, c) => n + this.cost(c), 0);
        const score = Number(lethal) * 400 + (damage - current) / 32 + power / 85 + benefit - cost / 3 +
          Number(code === C.end && !this.canBattle) * 35;
        plans.push({ code, materials, damage, score });
      }
    }
    return plans.sort((a, b) => b.score - a.score);
  }

  private kirinAvailable(materials: readonly Card[]) {
    return this.field.some(c => c.code === C.kirin && live(c) && !materials.some(x => same(x, c))) ||
      (!this.m.normalUsed && has(this.hand, C.kirin) && this.freeMain + materials.filter(c => c.location === MZ).length >= 2);
  }

  private bondSafe(plan: FusionPlan) {
    const lethalDamage = plan.damage >= this.state.lp[1] && this.foes.every(c => face(c) || c.code !== 0);
    return this.state.turn > 1 && (this.m.kirinActive || this.state.lp[0] > this.m.bondDamage + stats[plan.code]![1] ||
      lethalDamage || this.kirinAvailable(plan.materials));
  }

  private search(c: Card) {
    const duplicate = has(this.hand, c.code);
    let value: number;
    switch (c.code) {
      case C.emergency: value = 160; break;
      case C.core: value = this.m.normalUsed ? 95 : 150; break;
      case C.dragon: value = this.foes.length && !this.field.length ? 175 : 112; break;
      case C.drei: value = this.field.some(cyberDragon) && !this.m.normalUsed ? 135 : 76; break;
      case C.soldier: value = this.hand.some(x => light(x) && type(x) & MONSTER) ? 140 : 70; break;
      case C.nachster: value = this.grave.some(x => this.nachsterTarget(x)) ? 144 : 81; break;
      case C.herz: value = has(this.hand, C.soldier) || has(this.hand, C.nachster) ? 142 : 72; break;
      case C.overflow: value = this.grave.some(cyberDragon) || this.field.some(cyberDragon) ? 139 : 105; break;
      case C.cyberload: value = this.fusionPlans(C.cyberload).length ? 145 : 102; break;
      case C.repair: value = this.grave.some(cyberDragon) ? 139 : 74; break;
      case C.hidden: value = 70 + Number(this.field.some(x => cyberDragon(x) && this.keep(x) < 70)) * 20; break;
      case C.bond: value = this.fusionPlans(C.bond).some(p => this.bondSafe(p)) ? 175 : 125; break;
      case C.darkHole: value = this.foes.length > this.field.length ? 150 : 108; break;
      case C.polymerization: value = this.fusionPlans(C.polymerization).length ? 140 : 90; break;
      default: value = 40 + this.keep(c) / 5;
    }
    return value - Number(duplicate && c.code !== C.dragon) * 44;
  }

  private isRevivable(c: Card) {
    return !(type(c) & (FUSION | XYZ | LINK)) || c.status === undefined || Boolean(c.status & 8);
  }

  private nachsterTarget(c: Card) {
    return machine(c) && this.isRevivable(c) && (atk(c) === 2100 || def(c) === 2100);
  }

  private revive(c: Card) {
    if (c.code === C.dragon && this.rankFive.length === 1 && this.extraHas(C.nova)) return 270;
    if (c.code === C.infinity) return 200;
    if (c.code === C.nova && this.extraHas(C.infinity)) return 215;
    if (c.code === C.dragon) return 160;
    if (c.code === C.herz && this.extraHas(C.nova) && this.rankFive.length === 1 && !this.m.used.has(`${C.herz}:2`)) return 195;
    if (c.code === C.core && has(this.hand, C.duplication) && this.deckHas(C.dragon)) return 170;
    if (c.code === C.nachster && this.grave.some(x => this.nachsterTarget(x))) return 180;
    return 70 + (c.code === C.twin ? atk(c) * 2 : atk(c)) / 55;
  }

  private duplicationTarget(c: Card) {
    if (c.controller !== 0 || !face(c) || !machine(c) || atk(c) > 500) return 0;
    const code = cyberDragon(c) ? C.dragon : c.code;
    const copies = this.library.filter(x => x.code === code).length || Number(!this.library.length && this.deckHas(code));
    return copies ? Number(code === C.dragon) * 120 + Math.min(copies, this.freeMain, 2) * 30 +
      Number(c.code === C.herz) * 4 : 0;
  }

  private threat(link: Chain) {
    const assessment = assessPublicEffect(link, this.utility);
    const threatensField = [...this.field, ...this.backrow].some(c => this.damagePending(c));
    const isWipe = boardWipes.has(link.card) && (threatensField || link.card === C.burst && !!this.field.length);
    const summoning = publicEffectFusionSummons(link) || publicEffectSpecialSummons(link) || fusionSpells.has(link.card) ||
      link.card === C.nova && link.effect !== 1 || [C.call, C.nachster, C.duplication].some(n => n === link.card);
    const starter = [C.core, C.emergency, C.repair, C.soldier, C.herz, C.overflow].some(n => n === link.card);
    const lethal = link.card === C.mirror && this.ours && this.canBattle || this.state.lp[0] <= 2400 && summoning;
    const omniNegate = link.card === C.infinity && this.chains.some(c => c.owner === 0 && c !== link && !c.disabled);
    return Math.max(assessment.priority, isWipe ? 140 : 0, lethal ? 125 : 0, summoning ? 94 : 0, omniNegate ? 112 : 0,
      starter ? 86 : 0, threatensField ? Math.max(0, ...this.field.filter(c => this.damagePending(c)).map(c => this.keep(c))) : 0);
  }

  private negateWindow() {
    const top = this.opposing;
    return top && !publicProtocolProtection(top, this.utility) && !publicActivationNegationProtected(top, this.utility)
      ? this.threat(top) : 0;
  }

  private effect(c: Card, description: number, label: string): Effect {
    const n = descriptionIndex(c.code, description);
    switch (c.code) {
      case C.infinity: return label === '连锁发动' && (this.opposing || this.chains.length) ? 'negate' : 'absorb';
      case C.nova: return n === 2 || c.location === GY ? 'float' : n === 1 ? 'boost' : 'revive';
      case C.core: return c.location === GY || n === 1 ? 'extend' : 'search';
      case C.drei: return c.location === BANISHED || n === 1 ? 'protect' : 'boost';
      case C.herz: return c.location === GY || n === 2 ? 'search' : 'boost';
      case C.nachster: return n === 1 || c.location === MZ ? 'revive' : 'extend';
      case C.soldier: return n === 1 || c.location === MZ ? 'search' : 'extend';
      case C.rampage: return label === '发动' && this.p.opcode === 11 ? 'mill' : 'backrow';
      case C.cybern: return c.location === MZ ? 'equip' : n === 2 ? 'shoot' : 'unequip';
      case C.valley: return n === 2 ? 'recycle' : n === 1 ? 'drawTwo' : 'drawBattle';
      case C.hidden: return n === 0 || c.location === SZ && face(c) ? 'fire' : 'arm';
      case C.overflow: return c.location === GY ? 'search' : 'fire';
      case C.almiraj: return c.location === GY ? 'revive' : 'protect';
      default: return 'default';
    }
  }

  private overflowFollowup(cards: readonly Card[]) {
    if (!has(this.backrow, C.cyberload) && !has(this.hand, C.cyberload)) return 0;
    const plans = this.fusionPlans(C.cyberload, undefined, cards);
    if (!plans.length) return 0;
    return plans.some(plan => plan.materials.every(x => x.location === BANISHED)) ? 95 : 40;
  }

  private overflowCost(c: Card) {
    return 130 - this.cost(c) + Number(c.location === GY) * 50 + Number(this.damagePending(c)) * 85;
  }

  private deFusionValue(c: Card) {
    if (!face(c) || !(type(c) & FUSION)) return 0;
    const record = this.m.fusions.get(slot(c));
    if (c.controller === 1) return this.removalWindow(c, 'return') >= 82 && (this.opposing || !this.ours) ? 150 :
      this.attacker && same(c, this.attacker) && !this.ours && this.removal(c, 'return') > 0 ? 135 : 0;
    const full = record && record.materials.length === record.size &&
      record.materials.every(x => x.location === GY && x.controller === 0 && hasSlot(this.grave, x)) &&
      this.freeMain + Number((c.sequence ?? 0) < 5) >= record.size;
    const threats = this.damagePending(c);
    if (threats && (full || this.keep(c) >= 95)) return full && !this.stopUnderTax(this.summonTax(GY)) ? 232 : 170;
    if (!this.canBattle || !battlePhase(this.state.phase) || !full || this.fighter(c).strikes > 0) return 0;
    return this.deFusionLethal(c, record) ? 250 : 0;
  }

  private deFusionLethal(target: Card, record: FusionRecord) {
    if (!this.canBattle) return false;
    const others = this.attackers([target]).map(x => this.fighter(x));
    const renewed = record.materials.map(x => ({ power: baseAtk(x), strikes: this.attackPermitted(x) ? 1 : 0 }));
    return this.damage([...others, ...renewed], this.foes) >= this.state.lp[1] &&
      this.damage(others, this.foes) < this.state.lp[1];
  }

  private get librarySize() {
    return this.state.counts?.[0]?.[DECK] ?? this.library.length;
  }

  private millCount(c: Card, cards: readonly Card[], max = 2, committed = 0) {
    const fighters = this.attackers([c]).map(x => this.fighter(x));
    const fighter = this.fighter(c);
    const damage = (n: number) => this.canBattle && this.attackPermitted(c) ?
      this.damage([...fighters, { ...fighter, strikes: fighter.strikes + n }], this.foes) : 0;
    const baseline = damage(0);
    const cap = Math.min(max, cards.length + committed);
    for (let n = Math.max(1, committed); n <= cap; n++)
      if (baseline < this.state.lp[1] && damage(n) >= this.state.lp[1]) return n;
    const safe = Math.min(cap, this.librarySize - 1);
    const useful = cards.filter(x => x.code === C.herz && !this.m.used.has(`${C.herz}:2`) ||
      (x.code === C.core || x.code === C.dragon) && !has(this.grave, x.code));
    if (safe <= committed) return committed;
    return Math.min(safe, Math.max(committed, damage(safe) > baseline ? safe : useful.length + committed));
  }

  private summonTax(...origins: number[]) {
    const tax = this.m.taxes;
    return Number(tax.has(C.maxx)) +
      Number(tax.has(DRAW_HAND_TRAPS.fuwalos) && origins.some(x => x === DECK || x === EXTRA)) +
      Number(tax.has(DRAW_HAND_TRAPS.purulia) && origins.includes(HAND)) +
      Number(tax.has(DRAW_HAND_TRAPS.nyalus) && origins.some(x => x === GY || x === BANISHED));
  }

  private normalTax() {
    return Number(this.m.taxes.has(DRAW_HAND_TRAPS.purulia));
  }

  private stopUnderTax(draws: number) {
    return draws > 0 && (draws >= 2 || this.field.some(x => x.code === C.infinity && live(x)) ||
      has(this.backrow, C.overflow) || has(this.hand, C.overflow) && this.grave.some(cyberDragon));
  }

  private activation(c: Card, effect: Effect): number {
    const top = this.opposing;
    const enemyAttacker = this.attacker?.controller === 1 ? this.attacker : undefined;
    const fi = this.freeMain > 0;
    const graveDragon = this.grave.some(cyberDragon);
    const noSearch = this.m.drawLock;
    if (c.location === SZ && this.m.impermColumns.has(c.sequence ?? -1)) return 0;
    if (c.location === MZ && !live(c) || c.location === SZ && face(c) && (c.status ?? 0) & 1) return 0;
    if (fusionSpells.has(c.code)) {
      if (c.code === C.bond && !this.canBattle) return 0;
      const plan = this.fusionPlans(c.code).find(p => c.code !== C.bond || this.bondSafe(p));
      if (!plan) return 0;
      if (plan.damage >= this.state.lp[1]) return 900 + Math.min(25, plan.score / 40);
      if (!this.ours && c.code === C.cyberload)
        return plan.materials.every(x => x.location === BANISHED || this.damagePending(x)) ? 238 : 0;
      if (this.stopUnderTax(this.summonTax(EXTRA))) return 0;
      if (!this.canBattle && (this.rankFive.length >= 2 || plan.materials.some(x => x.location === MZ && this.keep(x) >= 140))) return 0;
      return plan.score > (this.canBattle ? -4 : 0) ? 410 + plan.score / 3 : 0;
    }
    if (c.code === C.darkHole && this.mainPhase && !this.field.length &&
        this.foes.some(x => this.removal(x, 'destroy', false) > 0 &&
          (atk(x) >= 2400 || this.state.lp[0] <= atk(x)))) return 675;
    const board = boardSpellScore(c, this.utility, {
      drawLocked: this.m.drawLock, drawProhibited: false, ownValue: x => this.keep(x),
    });
    if (board !== undefined) return board > 0 ? board + 440 : 0;
    if (c.code === C.maxx && (this.state.phase === 512 || this.state.phase === MAIN2) &&
        (!top || !publicEffectSpecialSummons(top))) return 0;
    const drawTrap = drawHandTrapScore(c, this.utility, {
      drawLocked: noSearch, ownDrawTaxActive: this.chains.some(x => x.owner === 0 && isDrawTax(x.card)),
      opponentDrawTaxActive: this.m.taxes.size > 0, canContinueWithoutSearch: this.rankFive.length >= 2,
    });
    if (drawTrap !== undefined) return Math.max(0, drawTrap);
    const extensionTax =
      c.code === C.core && effect === 'extend' || c.code === C.duplication ? this.summonTax(DECK) :
      c.code === C.nova && effect === 'revive' || c.code === C.nachster && effect === 'revive' ? this.summonTax(GY) :
      c.code === C.soldier && effect === 'extend' || c.code === C.vier ||
        c.code === C.nachster && effect === 'extend' ? this.summonTax(HAND) +
          (c.code === C.nachster && this.grave.some(x => this.nachsterTarget(x)) ? this.summonTax(GY) : 0) : 0;
    if (this.stopUnderTax(extensionTax) || extensionTax && (c.code === C.duplication || c.code === C.soldier) &&
        this.rankFive.length === 0 && this.summonTax(EXTRA)) return 0;
    const handTrap = standardHandTrapScore(c, this.utility, {
      stopDraw: () => this.field.length + this.hand.filter(x => machine(x)).length >= 2,
      protectBoard: this.field.length > 0, preserveLightRoute: has(this.hand, C.soldier),
      priorityFieldTargets: protectedBosses, breakingBoard: this.ours, minimumFieldThreat: 65,
    });
    if (handTrap !== undefined) {
      if (c.code === C.ash && (!top || this.threat(top) < 78)) return 0;
      if (c.code === C.imperm && handTrap <= 0) {
        const victim = top && this.foes.find(x => x.code === top.card && x.sequence === top.sequence &&
          live(x) && publicMonsterTargetable(x, this.utility));
        if (victim && top.location === MZ && this.threat(top) >= 84 &&
            !publicProtocolProtection(top, this.utility)) return 192;
        if (this.mainPhase && !top && this.foes.some(x => x.code === C.infinity && live(x) &&
            (x.overlays?.length ?? 0) > 0)) return 185;
      }
      return Math.max(0, handTrap) + Number(handTrap > 0 && top?.owner === 1 && this.threat(top) >= 100) * 22;
    }
    switch (c.code) {
      case C.infinity: {
        if (effect === 'negate') {
          const threat = this.negateWindow();
          return (c.overlays?.length ?? 1) > 0 && threat >= 80 ? 180 + threat : 0;
        }
        return [...this.foes, ...this.field].some(x => this.absorbValue(x, c) > 0) ? 935 : 0;
      }
      case C.nova:
        if (effect === 'float') return !this.summonTax(EXTRA) ||
          !this.field.some(x => x.code === C.infinity && live(x) && (x.overlays?.length ?? 1) > 0) ||
          this.state.lp[0] <= Math.max(0, ...this.foes.map(atk)) ? 980 - this.summonTax(EXTRA) * 90 : 0;
        if (effect === 'revive') return fi && graveDragon && (c.overlays?.length ?? 1) > 0 ? 990 : 0;
        return this.boostValue(c, c, 2100) >= 1 ? 245 : 0;
      case C.drei:
        if (effect === 'protect') return this.field.some(cyberDragon) ? 300 : 0;
        return this.field.some(x => !same(c, x) && cyberDragon(x)) || this.rankFive.length > 0 ? 985 : 0;
      case C.core:
        return effect === 'search' ? Number(!noSearch) * 810 :
          fi && !this.field.length && this.foes.length ? 885 : 0;
      case C.herz:
        if (effect === 'search') return noSearch ? 0 : 830;
        return this.extraHas(C.nova) && (this.rankFive.length > 0 || has(this.hand, C.soldier) ||
          has(this.hand, C.duplication) || has(this.hand, C.drei) && !this.m.normalUsed) ? 947 : 0;
      case C.nachster:
        if (effect === 'revive') return fi && this.grave.some(x => this.nachsterTarget(x)) ? 868 : 0;
        return fi && this.hand.some(x => !same(c, x) && type(x) & MONSTER) &&
          (this.grave.some(x => this.nachsterTarget(x)) || this.duplicationLive() || has(this.hand, C.herz) ||
            this.extraHas(C.sieger) && this.field.some(x => machine(x) && face(x))) ? 805 : 0;
      case C.vier:
        return fi && (this.extraHas(C.sieger) || this.extraHas(C.nova) && this.field.some(cyberDragon) ||
          !this.ours || this.canBattle || has(this.hand, C.bond) || this.deckHas(C.overflow)) ? 812 : 0;
      case C.soldier:
        if (effect === 'search') return noSearch ? 0 : 875;
        return fi && this.hand.some(x => !same(c, x) && light(x) && type(x) & MONSTER) &&
          (this.extraHas(C.nova) || !this.field.length) ? 840 : 0;
      case C.rampage:
        return effect === 'backrow' ? (this.enemy.some(x => x.location === SZ && this.removal(x) > 0) ? 884 : 0) :
          this.millCount(c, this.library.filter(x => machine(x) && light(x))) > 0 ? 932 : 0;
      case C.sieger: {
        const useful = this.field.some(x => this.siegerBoost(c, x) > 0);
        return useful ? 256 : 0;
      }
      case C.almiraj:
        return effect === 'revive' ? (fi ? 200 : 0) :
          this.field.some(x => !same(c, x) && this.damagePending(x) && this.keep(x) >= 68) ? 236 : 0;
      case C.emergency:
        if (noSearch) return 0;
        return c.location === GY ? this.hand.some(x => this.cost(x) < 60 && x.code !== C.imperm && x.code !== C.ash) ? 410 : 0 : 873;
      case C.repair: return graveDragon && (!noSearch || this.grave.filter(cyberDragon).length >= 3 &&
        this.grave.some(x => light(x) && machine(x) && (fusionBodies.has(x.code) || x.code === C.dragon && this.duplicationLive()))) ? 785 : 0;
      case C.duplication: return fi && this.field.some(x => this.duplicationTarget(x) > 0) ? 946 : 0;
      case C.capsule: return this.library.length || this.deck.main.length ? 615 : 0;
      case C.burst: {
        const target = ranked(this.enemy, x => this.removal(x))[0];
        if (!target || target.score <= 0) return 0;
        const fighters = this.attackers().map(x => this.fighter(x));
        const damage = this.canBattle ? this.damage(fighters, this.foes) : 0;
        const withoutDragons = this.attackers().filter(x => !cyberDragon(x)).map(x => this.fighter(x));
        const after = this.canBattle ? this.damage(withoutDragons, this.foes.filter(x => !same(x, target.item))) : 0;
        if (damage >= this.state.lp[1] && after < this.state.lp[1]) return 0;
        if (after >= this.state.lp[1]) return 895;
        const preparing = this.rankFive.length >= 2 || this.extraHas(C.nova) && this.hand.some(x => x.code === C.drei) ||
          this.hand.some(x => fusionSpells.has(x.code) && this.fusionPlans(x.code).length);
        return preparing || target.score >= 75 || !this.canBattle || after > damage ? 645 + target.score / 3 : 0;
      }
      case C.kirin:
        return this.m.bondDamage >= this.state.lp[0] && !this.m.kirinActive &&
          (this.state.phase !== MAIN1 || this.damage(this.attackers().map(x => this.fighter(x)), this.foes) < this.state.lp[1]) ? 1020 : 0;
      case C.phoenix: return noSearch ? 0 : 825;
      case C.valley:
        if (noSearch && effect !== 'recycle') return 0;
        if (effect === 'drawBattle') return (enemyAttacker || !this.ours && this.p.opcode === 12) ? 360 : 0;
        if (effect === 'drawTwo')
          return this.field.some(x => !same(x, c) && face(x) && this.keep(x) <= 52) ? 470 : 0;
        return this.hand.some(x => this.cost(x) < 43) &&
          this.grave.some(x => [C.bond, C.darkHole, C.emergency].some(n => n === x.code)) &&
          (this.hand.length < 4 || !this.foes.length && this.field.length < 2) ? 370 : 0;
      case C.cybern:
        if (effect === 'shoot') return this.foes.some(x => face(x) && this.removal(x) > 0) ? 640 : 0;
        if (effect === 'equip') return this.field.some(x => !same(x, c) && (cyberDragon(x) || fusionBodies.has(x.code))) ?
          510 : 0;
        return this.extraHas(C.sieger) && this.field.some(x => cyberDragon(x) && this.keep(x) < 70) &&
          !this.foes.length ? 455 : 0;
      case C.laser: return this.foes.some(x => Math.max(atk(x), def(x)) >= 2400 && this.removal(x) > 0) ? 750 : 0;
      case C.photon: {
        const spend = ranked(this.field.filter(cyberDragon), x => -this.keep(x)).slice(0, 2);
        const deploy = this.deckHas(C.laser) || has([...this.hand, ...this.grave], C.laser);
        return deploy && spend.length === 2 && !spend.some(x => protectedBosses.has(x.item.code)) &&
          (this.foes.some(x => this.shell(x) >= 2400) || spend.every(x => this.damagePending(x.item)) ||
            this.field.length > 2 && spend.every(x => this.keep(x.item) < 55)) ? 555 : 0;
      }
      case C.reflector: {
        const fuel = this.field.filter(cyberDragon).filter(x => !protectedBosses.has(x.code));
        const deploy = this.deckHas(C.barrier) || has(this.hand, C.barrier);
        return deploy && fuel.length && !this.ours &&
          (enemyAttacker && fuel.some(x => this.defender && same(x, this.defender) && this.shell(x) < atk(enemyAttacker)) ||
            fuel.some(x => this.damagePending(x)) && !boardWipes.has(top?.card ?? 0) ||
            battlePhase(this.state.phase) && this.state.lp[0] <= 2400 && fuel.some(x => this.keep(x) < 80)) ? 205 : 0;
      }
      case C.deFusion: return Math.max(0, ...[...this.field, ...this.foes].map(x => this.deFusionValue(x)));
      case C.bottomless: {
        const summoned = this.opposedSummon();
        return summoned.some(x => atk(x) >= 1500 && this.removal(x, 'banish', false) > 0) ? 236 : 0;
      }
      case C.mirror: {
        const value = this.foes.filter(attackPosition).reduce((sum, x) => sum + Math.max(0, this.removal(x, 'destroy', false)), 0);
        const danger = enemyAttacker && (!this.defender || atk(enemyAttacker) >= this.shell(this.defender));
        return enemyAttacker && value > 0 && (danger || value >= 115) ? 225 + value / 10 : 0;
      }
      case C.call: {
        const best = ranked(this.grave.filter(x => this.isRevivable(x)), x => this.revive(x))[0];
        if (!fi || !best || top && [C.darkHole, C.mirror, 12580477, 53582587].some(n => n === top.card)) return 0;
        if (this.mainPhase && this.stopUnderTax(this.summonTax(GY))) {
          const body = this.fighter({ ...best.item, location: MZ, sequence: 7, position: 1 });
          return this.canBattle && this.damage([...this.attackers().map(x => this.fighter(x)), body], this.foes) >= this.state.lp[1] ? 920 : 0;
        }
        if (this.mainPhase && best.score >= 115) return (best.score >= 195 ? 915 : 538) - this.summonTax(GY) * 150;
        if (!this.ours && this.state.phase === 512 && best.score >= 115) return 162;
        return enemyAttacker && this.state.lp[0] <= atk(enemyAttacker) + 1000 && best.score >= 120 ? 182 : 0;
      }
      case C.sevenTools: {
        if (this.state.lp[0] <= 1000 || !top) return 0;
        const trap = dangerousTraps.has(top.card) ||
          this.state.cards.some(x => x.controller === 1 && x.code === top.card && Boolean(type(x) & TRAP));
        const threat = this.negateWindow();
        return trap && threat > 0 && (threat >= 84 || dangerousTraps.has(top.card)) ? 380 : 0;
      }
      case C.hidden:
        if (effect === 'arm') return this.ours || this.field.some(x => this.hiddenFuel(x)) ? 155 : 0;
        return enemyAttacker && this.removal(enemyAttacker, 'destroy', false) > 0 &&
          this.field.some(x => this.hiddenFuel(x) && (atk(enemyAttacker) >= 1800 || this.damagePending(x))) ? 224 : 0;
      case C.overflow:
        if (effect === 'search') return noSearch ? 0 : 810;
        return this.enemy.some(x => this.removalWindow(x, 'destroy', false) >= 78 ||
          enemyAttacker && same(x, enemyAttacker) && this.removal(x, 'destroy', false) > 0 ||
          this.ours && !top && this.removal(x, 'destroy', false) >= 68) ? 230 : 0;
      case C.called:
        return this.calledTarget(c) ? 330 : 0;
      default:
        return 0;
    }
  }

  private duplicationLive() { return has(this.hand, C.duplication) && this.deckHas(C.dragon); }

  private absorbValue(c: Card, source = this.intent?.card ?? this.field.find(x => x.code === C.infinity)) {
    if (!face(c) || !attackPosition(c)) return 0;
    if (c.controller === 0) {
      if (protectedBosses.has(c.code) || c.code === C.nova || !source || source.overlays?.length !== 0) return 0;
      return c.code === C.core && this.m.used.has(`${C.core}:0`) && !this.duplicationLive() ||
        this.damagePending(c) && this.keep(c) < 55 ? 15 : 0;
    }
    const value = this.removal(c, 'send');
    return value > 0 ? value + atk(c) / 35 + Math.max(0, 60 - this.removal(c)) : 0;
  }

  private hiddenFuel(c: Card) {
    return c.controller === 0 && !protectedBosses.has(c.code) && c.code !== C.nova &&
      (cyberDragon(c) || fusionBodies.has(c.code)) && face(c);
  }

  private calledPlan(c: Card): Intent["called"] {
    const target = calledRevivalTargetInstance(c, this.utility);
    if (target) return { code: target.code, target };
    const named = drawInterruptionCounterTarget(c, this.utility) ?? calledEffectTarget(c, this.utility);
    if (named !== undefined) return { code: named };
    const top = this.opposing;
    if (top && this.threat(top) >= 85 &&
        this.state.cards.some(x => x.controller === 1 && x.location === GY && x.code === top.card &&
          Boolean(type(x) & MONSTER))) return { code: top.card };
    return undefined;
  }

  private calledTarget(c: Card) {
    return this.calledPlan(c)?.code;
  }

  private boostValue(source: Card, target: Card, amount: number, lockDamage = false) {
    if (!this.attacker || !this.defender || !same(target, this.attacker) && !same(target, this.defender)) {
      if (!this.canBattle || this.m.attacks.has(slot(source)) || !attackPosition(target) || !this.fighter(target).strikes) return 0;
      const before = this.attackers().map(x => this.fighter(x));
      const after = this.attackers().map(x => {
        const f = this.fighter(x, same(x, target) ? amount : 0);
        if (lockDamage && same(x, source)) f.noDamage = true;
        return f;
      });
      const damage = this.damage(before, this.foes), boosted = this.damage(after, this.foes);
      return boosted > damage ? (boosted - damage) / 50 + Number(boosted >= this.state.lp[1] && damage < this.state.lp[1]) * 100 : 0;
    }
    const foe = same(target, this.attacker) ? this.defender : this.attacker;
    if (this.ours && target.controller === 0 && foe.controller === 1 &&
        this.hit(this.fighter(target, amount), foe).loss > 0) return 0;
    const current = this.shell(target), opposing = this.shell(foe);
    if (current <= opposing && current + amount > opposing) return 140;
    if (this.ours && same(target, this.attacker) && attackPosition(foe) && (!lockDamage || !same(source, target)) &&
        opposing < current && current - opposing < this.state.lp[1] && current + amount - opposing >= this.state.lp[1]) return 170;
    return 0;
  }

  private siegerBoost(source: Card, target: Card) {
    return target.controller === 0 && face(target) && machine(target) && atk(target) >= 2100 ?
      this.boostValue(source, target, 2100, true) : 0;
  }

  private contactMaterials(code: number) {
    const visible = [...this.field, ...this.foes].filter(c => face(c) || c.controller === 0);
    const other = visible.filter(c => code === C.megafleet ? (c.sequence ?? 0) >= 5 : machine(c));
    const names = visible.filter(c => code === C.megafleet ? dragonMonsters.has(c.code) : cyberDragon(c));
    const plans = names.flatMap(c => {
      const others = other.filter(x => !same(x, c) && (x.controller === 0 || this.removal(x, 'send', false) > 0));
      const enemies = others.filter(x => x.controller === 1);
      if (enemies.length) return [[c, ...enemies]];
      return c.controller === 1 ? others.map(x => [c, x]) : [];
    });
    return ranked(plans.filter(group => group.some(x => x.controller === 1) &&
      !group.some(x => x.controller === 0 && (protectedBosses.has(x.code) || x.code === C.nova))),
    group => group.reduce((score, c) => score + (c.controller === 1 ? this.removal(c, 'send', false) + atk(c) / 100 :
      -this.keep(c) - Number(this.rankFive.length >= 2 && this.rankFive.some(x => same(x, c)) && this.extraHas(C.nova)) * 55), 0))
      .find(x => x.score > 0)?.item;
  }

  private summonPlan(c: Card): { score: number; materials?: Card[] } {
    if (this.m.machineLock && !machine(c)) return { score: 0 };
    if (c.code === C.dragon && c.location === HAND) {
      const body = this.fighter({ ...c, location: MZ, sequence: 7, position: 1 });
      const lethal = this.canBattle && this.damage([...this.attackers().map(x => this.fighter(x)), body], this.foes) >= this.state.lp[1];
      return { score: !lethal && this.stopUnderTax(this.summonTax(HAND)) ? 0 : 1050 };
    }
    const tax = this.summonTax(EXTRA);
    if (c.code !== C.infinity && c.code !== C.megafleet && c.code !== C.fortress &&
        (this.stopUnderTax(tax) || c.code === C.nova && tax && !this.extraHas(C.infinity))) return { score: 0 };
    if (c.code === C.nova) {
      const group = ranked(groups(this.rankFive, 2), cards => -cards.reduce((n, x) => n + this.cost(x), 0))[0]?.item;
      return { score: group ? 975 : 0, materials: group };
    }
    if (c.code === C.infinity) {
      const nova = ranked(this.field.filter(x => x.code === C.nova && face(x)),
        x => (x.overlays?.length ?? 0) * 20 + Number(!live(x)) * 10)[0]?.item;
      const fallback = this.field.filter(x => face(x) && machine(x) && light(x) && level(x) === 6);
      const group = nova ? [nova] : ranked(groups(fallback, 3), cards => -cards.reduce((a, x) => a + this.keep(x), 0))[0]?.item;
      const existing = this.field.some(x => x.code === C.infinity && live(x) && (x.overlays?.length ?? 1) > 0);
      return { score: group && (!tax || !existing && tax === 1) ? 960 : 0, materials: group };
    }
    if (c.code === C.megafleet || c.code === C.fortress) {
      const materials = this.contactMaterials(c.code);
      return { materials, score: materials ? 885 + materials.filter(x => x.controller === 1).length * 20 : 0 };
    }
    if (c.code === C.sieger || c.code === C.almiraj) {
      const sieger = c.code === C.sieger;
      const group = planLinkMaterials(this.field, {
        rating: sieger ? 2 : 1, min: sieger ? 2 : 1, max: sieger ? 2 : 1,
        eligible: x => face(x) && !protectedBosses.has(x.code) && x.code !== C.nova &&
          (sieger ? machine(x) : atk(x) <= 1000 && !((x.status ?? 0) & 0x40000000)),
        group: g => (!sieger || g.some(cyberDragon)) && hasLinkSummonZone(this.state.cards, g),
      }, x => -this.cost(x));
      if (!group) return { score: 0 };
      if (sieger) {
        const buffs = this.attackers(group).some(x => machine(x) && atk(x) >= 2100);
        const spent = group.reduce((sum, x) => sum + (attackPosition(x) ? atk(x) : 0), 0);
        return { materials: group, score: buffs && this.canBattle || spent < 1800 ? 525 : 0 };
      }
      const core = group[0]?.code === C.core &&
        (this.duplicationTarget(group[0]) <= 0 || !has(this.hand, C.duplication)) &&
        (has(this.hand, C.repair) && !this.grave.some(cyberDragon) ||
          (has(this.hand, C.overflow) || has(this.backrow, C.overflow)) && !this.grave.some(cyberDragon) ||
          has(this.hand, C.nachster) && this.field.length === 1 && this.canBattle &&
            this.deckHas(C.dragon) && this.foes.some(x => attackPosition(x) && atk(x) >= this.state.lp[0]));
      const tributeProtection = this.field.some(x => !group.some(y => same(x, y)) && this.keep(x) >= 100);
      return { materials: group, score: core || tributeProtection && !this.canBattle ? 435 : 0 };
    }
    return { score: 0 };
  }

  private tributePlan(c: Card) {
    const candidates = this.field.filter(x => !protectedBosses.has(x.code) && x.code !== C.nova &&
      !(this.duplicationLive() && this.duplicationTarget(x) > 0));
    const current = this.damage(this.attackers().map(x => this.fighter(x)), this.foes);
    const plan = ranked(candidates, x => {
      const projected = this.fighter({ ...c, location: MZ, sequence: 7, position: 1 });
      const damage = this.canBattle ? this.damage([...this.attackers([x]).map(y => this.fighter(y)), projected], this.foes) : 0;
      if (this.canBattle && damage >= this.state.lp[1] && current < this.state.lp[1]) return 995;
      const rankFive = this.rankFive.some(y => !same(x, y)) && this.extraHas(C.nova) && this.extraHas(C.infinity);
      return rankFive && this.keep(x) <= 80 && !this.stopUnderTax(this.summonTax(EXTRA)) ? 525 : 0;
    })[0];
    return plan && plan.score > 0 ? plan : undefined;
  }

  private normal(c: Card) {
    const guard = guardNormalSummon(c.code, level(c), c.code === C.dragon || c.code === C.soldier);
    if (guard !== undefined) return guard;
    const tax = this.normalTax();
    if (this.stopUnderTax(tax)) {
      const summonsLethal = this.canBattle && this.foes.length === 0 &&
        (level(c) < 5 ? this.damage(this.attackers().map(x => this.fighter(x)), []) + this.fighter({ ...c, location: MZ, sequence: 7 }).strikes * atk(c) >= this.state.lp[1] :
          (this.tributePlan(c)?.score ?? 0) >= 995);
      if (!summonsLethal && !(c.code === C.kirin && this.m.bondDamage >= this.state.lp[0] && !this.m.kirinActive)) return 0;
    }
    return this.normalDevelopment(c) - tax * 130;
  }

  private normalDevelopment(c: Card) {
    const rivals = this.foes.map(x => this.shell(x));
    const ahead = !rivals.length || rivals.some(n => atk(c) > n);
    const graveExtender = this.grave.some(x => this.nachsterTarget(x));
    switch (c.code) {
      case C.drei: return this.field.some(cyberDragon) && this.extraHas(C.nova) ? 890 : 495;
      case C.core: return this.duplicationLive() ? 901 : 565;
      case C.herz: return this.duplicationLive() ? 900 : this.extraHas(C.almiraj) ? 459 : 0;
      case C.nachster: return this.duplicationLive() || graveExtender ? 894 : 0;
      case C.vier: return this.hand.some(x => x.code === C.vier && !same(x, c)) && this.extraHas(C.sieger) ? 540 : 420;
      case C.kirin: return this.m.bondDamage >= this.state.lp[0] && !this.m.kirinActive ? 1015 :
        has(this.hand, C.bond) && this.canBattle && this.fusionPlans(C.bond).some(p =>
          this.state.lp[0] <= this.m.bondDamage + stats[p.code]![1] && p.damage < this.state.lp[1] &&
          this.bondSafe(p)) ? 830 : 0;
      case C.dragon: case C.soldier:
        return this.tributePlan(c)?.score ?? 0;
      case C.valley: return !this.field.length || this.field.some(x => this.keep(x) <= 52) ? 492 : 0;
      case C.proto: return has(this.hand, C.bond) || has(this.hand, C.polymerization) || has(this.hand, C.burst) ? 558 : 446;
      case C.phoenix: return ahead || this.field.some(machine) ? 456 : 0;
      case C.cybern: return this.field.some(x => cyberDragon(x) || fusionBodies.has(x.code)) ? 475 : 0;
      default: return 0;
    }
  }

  private position(c: Card) {
    if ([C.infinity, C.nova, C.barrier, C.sieger, C.twin, C.end, C.rampage].some(n => n === c.code)) return 1;
    if (c.code === C.valley) return 4;
    if (c.code === C.dragon) return this.canBattle || this.foes.every(x => atk(x) <= 2100) ? 1 : 4;
    return publicBattlePosition({ ...c, attack: atk(c), defense: def(c) }, this.state.cards, this.canBattle);
  }

  private setScore(c: Card) {
    if (!this.freeBackrow || this.backrow.some(x => x.code === c.code && !face(x))) return 0;
    if (traps.has(c.code)) {
      if (c.code === C.imperm && !this.field.length && !this.backrow.length) return 0;
      if (c.code === C.reflector && !this.deckHas(C.barrier) && !has(this.hand, C.barrier)) return 0;
      return c.code === C.hidden && !this.field.some(x => this.hiddenFuel(x)) ? 132 : 250;
    }
    if (quickSpells.has(c.code) && (c.code !== C.photon || this.field.some(cyberDragon))) {
      if (c.code === C.deFusion && this.canBattle && this.field.some(x => fusionBodies.has(x.code))) return 0;
      if (c.code === C.cyberload && !this.fusionPlans(c.code).length) {
        if (!has(this.hand, C.overflow) && !has(this.backrow, C.overflow)) return 0;
        const fuel = [...this.grave, ...this.field.filter(face), ...this.hand].filter(x => cyberDragon(x) && level(x) > 0);
        if (!groups(fuel, 2).some(g => level(g[0]) !== level(g[1]) && this.fusionPlans(c.code, undefined, g).length)) return 0;
      }
      return 110;
    }
    return 0;
  }

  private options() {
    const choices = this.p.choices;
    if (!choices?.length || choices.some(c => !Number.isInteger(c.value) || typeof c.label !== 'string') ||
        new Set(choices.map(x => x.value)).size !== choices.length) return this.fail('malformed native choices');
    return choices;
  }

  private choose(o: Choice, reason: string, materials?: Card[]) {
    if (o.card) {
      const card = this.detail(o.card);
      const effect = this.effect(card, desc(o), o.label);
      const intent: Intent = { card, label: o.label, effect, materials };
      if (effectLabel(o.label)) {
        if (card.code === C.called) intent.called = this.calledPlan(card);
        if (fusionSpells.has(card.code)) intent.fusion = this.fusionPlans(card.code).find(p => card.code !== C.bond || this.bondSafe(p));
        this.m.pending = intent;
      } else if (o.label === '攻击') {
        this.m.attackChoice = card;
      } else if (['通常召唤', '特殊召唤', '覆盖怪兽'].includes(o.label)) {
        this.m.procedure = intent;
        if (o.label !== '特殊召唤') {
          this.m.normalUsed = true;
          const tribute = this.tributePlan(card);
          if (level(card) >= 5 && tribute) intent.materials = [tribute.item];
        }
      }
    }
    return this.emit({ value: o.value }, reason, o.card?.code);
  }

  private command() {
    const choices = this.options();
    const plans = new Map<Choice, Card[]>();
    const forced = choices.filter(x => x.card?.forced);
    if (this.p.forced && !forced.length) return this.fail('forced chain lacks a mandatory effect');
    const score = (o: Choice) => {
      if (!o.card) {
        if (!['进入战斗阶段', '进入主要阶段 2', '结束回合', '洗切手牌', '不连锁／继续'].includes(o.label))
          return this.fail(`unknown transition ${o.label}`);
        return o.label === '进入战斗阶段' && this.canBattle &&
          this.damage(this.attackers().map(x => this.fighter(x)), this.foes) >= this.state.lp[1] ? 1200 : 0;
      }
      const c = this.detail(o.card);
      if (o.label === '攻击') return this.attackValue(c);
      if (!catalog.has(c.code)) return this.fail(`uncovered ${o.label} for card ${c.code}`);
      if (effectLabel(o.label)) return this.activation(c, this.effect(c, desc(o), o.label));
      switch (o.label) {
        case '特殊召唤': {
          const p = this.summonPlan(c);
          if (p.materials) plans.set(o, p.materials);
          return p.score;
        }
        case '通常召唤': return this.normal(c);
        case '覆盖怪兽':
          if (level(c) > 4 || this.field.length > 0) return 0;
          if (c.code === C.valley || c.code === C.herz || c.code === C.nachster) return 0;
          return def(c) >= 1400 || c.code === C.drei ? 260 + def(c) / 50 : 0;
        case '覆盖魔法／陷阱': return this.setScore(c);
        case '改变表示形式': {
          if (!face(c)) return c.code === C.valley || this.canBattle && atk(c) >= 1000 ? 358 : 0;
          if (attackPosition(c)) return this.state.phase === MAIN2 && this.position(c) === 4 &&
            ![C.phoenix, C.nova, C.infinity].some(n => n === c.code) && this.foes.some(x => atk(x) > atk(c)) ? 275 : 0;
          return this.canBattle && this.position(c) === 1 && this.attackValue(c) > 0 ? 345 : 0;
        }
        default: return this.fail(`unknown card command ${o.label}`);
      }
    };
    const top = ranked(forced.length ? forced : choices, score)[0];
    if (top.score > 0 || forced.length) return this.choose(top.item, `${top.item.label} ${top.item.card?.code} (priority ${Math.round(top.score)})`, plans.get(top.item));
    if (this.p.opcode === 10) {
      const required = publicRequiredAttack(choices, c => c.card ? this.attackValue(this.detail(c.card)) : 0);
      if (required) return this.choose(required, 'take the required attack with the best projected result');
    }
    const battle = choices.find(x => x.label === '进入战斗阶段');
    const attack = this.attackers().some(x => this.fighter(x).strikes > 0 && this.attackValue(x) > 0);
    const boost = this.field.some(x => x.code === C.sieger && live(x)) && this.field.some(x => machine(x) && atk(x) >= 2100) ||
      this.field.some(x => x.code === C.nova && live(x) && this.boostValue(x, x, 2100) > 0) &&
      [...this.hand, ...this.field].some(cyberDragon);
    if (battle && this.canBattle && (attack || boost)) return this.choose(battle, 'enter battle with a productive attack or attack boost');
    const transition = choices.find(c => c.label === '不连锁／继续') ??
      choices.find(c => c.label === '进入主要阶段 2') ?? choices.find(c => c.label === '结束回合') ?? battle;
    if (!transition) return this.fail('no legal phase or chain transition');
    return this.choose(transition, this.p.opcode === 16 ? 'hold interaction for a more valuable window' : 'advance the native phase');
  }

  private selectScore(c: Card, candidates: readonly Card[]) {
    const own = c.controller === 0;
    const source = this.source;
    const effect = this.intent?.effect;
    const hint = this.hint;
    const ourEffect = this.resolving?.owner !== 1 && (this.resolving?.owner === 0 ||
      this.m.pending !== undefined || this.m.procedure !== undefined || this.chains.at(-1)?.owner !== 1);
    const planned = this.intent?.fusion?.materials ?? this.intent?.materials;
    const target = (mode: RemovalMode = 'destroy', targeted = true) => this.targetValue(c, mode, targeted);
    const material = () => Number(planned?.some(x => same(x, c)) ?? false) * 500 +
      (own ? -this.cost(c) : this.removal(c, 'send', false) + 60);
    if (this.attacker?.controller === 0 && (hint === H.attack || this.m.attackChoice && !this.m.pending) &&
        isBattleAttackTargetPrompt(this.ours, battlePhase(this.state.phase), this.m.chains.size,
          this.p.min ?? 0, this.p.max ?? 0, candidates.map(x => ({ ...x, sequence: x.sequence ?? 0 }))))
      return this.attackTarget(this.attacker, c);
    if (c.location & OVERLAY || hint === H.detach || hint === H.detachFrom) {
      if (c.location === MZ) return c.code === source ? 200 : -this.keep(c);
      return Number(c.code === C.dragon && source === C.nova && !this.grave.some(x => x.code === C.dragon)) * 125 +
        Number(c.code === C.herz) * 80 - this.keep(c);
    }
    if (ourEffect) {
      if (source !== undefined && fusionSpells.has(source)) {
        if (c.location === EXTRA) {
          const plan = this.fusionPlans(source, candidates.filter(x => x.location === EXTRA))
            .find(x => x.code === c.code && (source !== C.bond || this.bondSafe(x)));
          return plan ? 400 + plan.score : -200 + baseAtk(c) / 100;
        }
        return material();
      }
      if (this.intent?.label === '特殊召唤' && planned) return material();
      if (source === C.infinity && effect !== 'negate') return this.absorbValue(c) > 0 ? 100 + this.absorbValue(c) : -150 - this.keep(c);
      if (source === C.nova) {
        if (c.location === EXTRA) return (c.code === C.end ? 190 : c.code === C.twin ? 180 : 100) + baseAtk(c) / 100;
        if (c.location === GY) return own ? this.revive(c) : -100;
        if (hint === H.banish || effect === 'boost')
          return -this.cost(c) + Number(c.location === HAND) * 55 + Number(c.code === C.drei) * 45;
      }
      if (source === C.call || source === C.nachster && c.location === GY) return own ? this.revive(c) : -100;
      if (source === C.core && (effect === 'extend' || this.resolving?.effect === 1 || hint === H.special)) {
        if (c.code === C.dragon) return 220;
        if (c.code === C.nachster && this.grave.some(x => this.nachsterTarget(x))) return 206;
        if (c.code === C.herz && this.extraHas(C.nova) && this.hand.some(x => [C.soldier, C.drei].some(n => n === x.code))) return 195;
        return own ? this.revive(c) : -100;
      }
      if (source === C.repair && c.location === GY) return own ?
        Number(fusionBodies.has(c.code) || c.code === C.nova || c.code === C.infinity) * 300 +
        Number(c.code === C.dragon && has(this.hand, C.duplication) && !this.deckHas(C.dragon)) * 230 -
        Number(cyberDragon(c) && (has(this.backrow, C.overflow) || has(this.hand, C.nachster))) * 160 - this.cost(c) : -100;
      if ([C.core, C.emergency, C.repair, C.herz, C.soldier, C.capsule].some(n => n === source) &&
          (c.location === DECK || c.location === GY) && hint !== H.deck)
        return own ? this.search(c) + Number(c.location === GY && source === C.herz) * 12 : -100;
      if (source === C.duplication) return own ? c.location === DECK ? this.revive(c) : this.duplicationTarget(c) : -100;
      if (source === C.deFusion) return this.deFusionValue(c) * 2 + (own ? -this.keep(c) : target('return'));
      if (source === C.sieger) return own ? this.siegerBoost(this.intent?.card ?? this.field.find(x => x.code === source) ?? c, c) : -100;
      if (source === C.almiraj && c.location === MZ) return own ? this.keep(c) + Number(this.damagePending(c)) * 100 : -100;
      if (source === C.drei && hint === H.face) return own ? this.keep(c) + Number(this.damagePending(c)) * 90 : -100;
      if (source === C.cybern && effect === 'equip' || hint === H.equip)
        return own ? this.keep(c) + Number(this.damagePending(c)) * 80 : -100;
      if (source === C.hidden && c.location === MZ && own)
        return (this.hiddenFuel(c) ? 100 : -250) - this.keep(c) + Number(this.damagePending(c)) * 60;
      if (source === C.rampage) {
        if (c.location === DECK) return c.code === C.herz && !this.m.used.has(`${C.herz}:2`) && !has(this.grave, C.herz) ? 220 :
          c.code === C.core && !has(this.grave, C.core) ? 175 : c.code === C.dragon && !has(this.grave, C.dragon) ? 160 :
          80 - this.keep(c) / 5;
        return target();
      }
      if (source === C.overflow) {
        if (c.location === DECK) return own ? this.search(c) : -100;
        return own ? this.overflowCost(c) : target('destroy', false);
      }
      if (source === C.valley && c.location === GY)
        return own ? this.search(c) + Number(c.code === C.bond || c.code === C.darkHole) * 35 : -100;
      if (source === C.called && c.location === GY) {
        const pending = this.intent?.card ?? { code: C.called, controller: 0, location: SZ };
        const plan = this.intent?.called ?? this.calledPlan(pending);
        if (own || c.code !== plan?.code) return -1000;
        if (!plan.target) return 1000 + this.keep(c);
        return !plan.lost && slot(plan.target) === slot(c) ? 2000 : -1000;
      }
      if (source === C.imperm && c.location === MZ) return own ? -100 :
        publicNegationTargetValue(c, this.utility) + Number(this.opposing?.card === c.code && this.opposing?.sequence === c.sequence) * 125;
      if (source === C.burst || source === C.laser || source === C.cybern && effect === 'shoot') return target();
      if ((source === C.photon || source === C.reflector) && c.location !== MZ)
        return Number(c.code === (source === C.photon ? C.laser : C.barrier)) * 150;
      if ((source === C.nachster || source === C.soldier) && c.location === HAND) return own ? -this.cost(c) : 0;
    }
    switch (hint) {
      case H.fusion: case H.xyz: case H.link: return material();
      case H.release: case H.tribute: case H.grave: case H.discard: case H.replace:
        return own ? -this.cost(c) : this.keep(c);
      case H.destroy: case H.banish: case H.bounce:
        return fieldCard(c) ? target(hint === H.destroy ? 'destroy' : hint === H.banish ? 'banish' : 'return', false) :
          own ? -this.cost(c) : this.keep(c);
      case H.deck: return own ? -this.keep(c) : this.keep(c);
      case H.special: return own ? this.revive(c) : -this.keep(c);
      case H.hand: return own ? this.search(c) : this.keep(c);
      case H.negate: return own ? -this.keep(c) : publicNegationTargetValue(c, this.utility);
      default:
        // A stale, redacted, or generic native hint still represents legal indices.
        // Preserve valuable own cards when the opponent requires a payment.
        return own ? (ourEffect && c.location !== HAND && c.location !== MZ ? this.keep(c) : -this.keep(c)) :
          fieldCard(c) ? target('return', false) : this.keep(c);
    }
  }

  private targetValue(c: Card, mode: RemovalMode, targeted: boolean) {
    if (c.controller === 0) return -100 - this.keep(c);
    const used = publicPendingRemovalTargets(this.chains.filter(e => e !== this.resolving));
    const reserved = used.some(t => slot(t) === slot(c));
    return this.removal(c, mode, targeted) + Math.max(0, this.removalWindow(c, mode, targeted)) / 2 -
      Number(reserved) * 80 + atk(c) / 100;
  }

  private cards() {
    const p = this.p, toggle = p.opcode === 26;
    if (!p.cards || !natural(p.min) || !natural(p.max) || (p.opcode !== 20 && p.min > p.max) || toggle && !p.selected)
      return this.fail('malformed native selection bounds');
    const cards = p.cards.map(c => this.detail(c)), selected = (p.selected ?? []).map(c => this.detail(c));
    if (p.opcode === 20) {
      const min = p.min, max = Math.min(p.max, cards.length);
      if (!min || !max || max > 7 || cards.some(c => c.tribute !== undefined && (!natural(c.tribute) || c.tribute === 0)))
        return this.fail('malformed native tribute quantities');
      const legal: number[][] = [];
      const walk = (start: number, paid: number, chosen: number[]) => {
        if (paid >= min) { legal.push(chosen); return; }
        if (chosen.length >= max) return;
        for (let i = start; i < cards.length; i++) walk(i + 1, paid + (cards[i].tribute ?? 1), [...chosen, i]);
      };
      walk(0, 0, []);
      const plan = this.m.procedure?.materials;
      const best = ranked(legal, group => group.reduce((v, i) => v - 100 - Math.max(0, this.cost(cards[i])) +
        Number(plan?.some(c => same(cards[i], c)) ?? false) * 500, 0))[0];
      if (!best) return this.fail('native tributes cannot meet the required value');
      return this.emit({ indices: best.item }, 'pay the native tribute value with expendable monsters');
    }
    const scores = ranked(cards, c => {
      const score = this.selectScore(c, cards);
      return Number.isFinite(score) ? score : -1000;
    });
    let wanted = p.min;
    const source = this.source;
    const planned = this.intent?.fusion?.materials ?? this.intent?.materials;
    if (source === C.called && this.intent?.called?.target && !scores.some(x => x.score >= 2000)) {
      if (p.cancelable) return this.emit({ cancel: true }, 'revival target is no longer available');
      return this.fail('Called by revival target is missing from the native offer');
    }
    const takingMaterials = (this.intent?.label === '特殊召唤' || source !== undefined && fusionSpells.has(source)) &&
      cards.length > 0 && cards.every(c => c.location !== EXTRA);
    if (planned && takingMaterials) {
      // Some native procedures ask for one material at a time.
      const remaining = planned.filter(c => !selected.some(x => same(x, c)));
      wanted = Math.max(p.min, Math.min(p.max, toggle ? planned.length : remaining.filter(c => hasSlot(cards, c)).length));
    }
    if (source === C.duplication && cards.length && cards.every(x => x.location === DECK))
      wanted = Math.min(p.max, cards.length + selected.length, 2);
    if (source === C.rampage && cards.length && cards.every(x => x.location === DECK)) {
      const ram = this.intent?.card ?? this.field.find(c => c.code === C.rampage);
      if (!ram) return this.fail('Rampage Dragon mill has no source');
      wanted = Math.max(p.min, this.millCount(ram, cards, p.max, selected.length));
    }
    if (source === C.rampage && cards.length && cards.every(x => x.location === SZ))
      wanted = Math.max(p.min, Math.min(p.max, cards.filter(x => x.controller === 1).length + selected.length));
    let ordered = scores;
    if (source === C.overflow && cards.length && cards.every(x => x.controller === 0 && x.location !== DECK)) {
      const cap = Math.min(p.max, this.enemy.length);
      const removalValues = ranked(this.enemy, x => Math.max(this.removal(x, 'destroy', false),
        this.removalWindow(x, 'destroy', false)));
      const legal = Array.from({ length: cap - selected.length + 1 }, (_, n) => n)
        .flatMap(n => groups(cards, n)).filter(group => {
          const all = [...selected, ...group];
          return all.length >= p.min! && new Set(all.map(level)).size === all.length;
        });
      const best = ranked(legal, group => {
        const all = [...selected, ...group];
        const pop = removalValues.slice(0, all.length).reduce((n, x) => n + (x.score >= 42 ? x.score - 28 : -35), 0);
        return pop + this.overflowFollowup(all) + group.reduce((n, c) => n + (this.overflowCost(c) - 150) / 7, 0);
      })[0];
      if (best) {
        wanted = selected.length + best.item.length;
        ordered = ranked(cards, c => Number(best.item.some(x => same(c, x))) * 1000 + this.overflowCost(c));
      }

    }
    if (toggle && p.finishable && (selected.length >= wanted || !ordered.length)) {
      return this.emit({ cancel: true }, 'finish the native material group');
    }
    if (toggle && selected.length >= p.max) return this.fail('native toggle cannot finish a full group');
    if (toggle && p.finishable && selected.length >= p.min && planned && takingMaterials &&
        !ordered.some(x => planned.some(c => same(c, x.item))))
      return this.emit({ cancel: true }, 'finish the native group after its planned materials');
    const count = toggle ? 1 : wanted;
    if (count > 63 || ordered.length < count) return this.fail('native selection has too few offered cards');
    const picks = ordered.slice(0, count);
    if (source !== undefined && fusionSpells.has(source) && !takingMaterials && picks[0]?.item.location === EXTRA) {
      const intent = this.intent;
      if (intent) {
        const active = this.fusionPlans(source, [picks[0].item]).find(x => source !== C.bond || this.bondSafe(x));
        intent.fusion = active;
      }
    }
    if (source === C.deFusion && this.intent && picks[0]?.item.location === MZ) {
      const target = picks[0].item;
      this.intent.deFusion = { target, record: this.m.fusions.get(slot(target)) };
    }
    if (this.m.battle && this.hint === H.attack && picks[0]) this.m.battle.defender = picks[0].item;
    return this.emit({ indices: picks.map(x => x.index) }, `select ${count} legal candidate(s) for native hint ${this.hint}`, picks[0]?.item.code);
  }

  private confirm() {
    const d = this.p.description;
    if (!natural(d)) return this.fail('missing native confirmation description');
    if (d === id(C.infinity)) return this.emit({ value: 1 }, 'overlay Infinity directly on Nova');
    if (d === id(C.deFusion)) {
      const plan = this.intent?.deFusion;
      const tax = this.summonTax(GY);
      const pressured = this.attacker?.controller === 1 && this.state.lp[0] <= atk(this.attacker);
      const revive = !this.stopUnderTax(tax) || pressured || Boolean(plan?.record && this.deFusionLethal(plan.target, plan.record));
      return this.emit({ value: Number(revive) }, 'weigh resummoning the complete Fusion Material group against the graveyard draw tax');
    }
    if (d === id(C.hidden, 1)) {
      const enemy = this.attacker?.controller === 1 ? this.attacker : undefined;
      const yes = Boolean(enemy && this.removal(enemy, 'destroy', false) > 0 &&
        this.field.some(c => this.hiddenFuel(c) && (atk(enemy) >= 1800 || this.damagePending(c))));
      return this.emit({ value: Number(yes) }, 'evaluate Hidden Technology against the declared attack');
    }
    const attacker = this.attacker;
    if ((d === 30 || d === 31) && attacker?.controller === 0) {
      const fighter = this.fighter(attacker);
      const direct = fighter.noDamage ? 0 : atk(attacker);
      const target = Math.max(0, ...this.foes.map(c => this.attackTarget(attacker, c)));
      const yes = d === 30 ? this.attackValue(attacker) > 0 : direct > 0 &&
        (direct >= this.state.lp[1] || 80 + direct / 36 >= target);
      return this.emit({ value: Number(yes) }, 'compare legal battle replay and direct damage');
    }
    return this.fail(`uncovered confirmation ${d}`);
  }

  private option() {
    const choices = this.options();
    const codes = choices.map(optionId);
    if (!codes.every(natural)) return this.fail('malformed option descriptions');
    const source = this.source;
    const score = (n: number): number => {
      if (n === 80 || n === 81) return n === (this.attackers().some(c => this.attackValue(c) > 0) ? 80 : 81) ? 100 : 0;
      if (n === 1 && ['通常召唤', '覆盖怪兽'].includes(this.intent?.label ?? '')) return 50;
      if (n === id(C.infinity)) return 200;
      const owner = Math.floor(n / 16), idx = n % 16;
      if (owner === C.storm) {
        const targets = this.enemy.filter(c => idx === 0 ? c.location === MZ && attackPosition(c) : c.location === SZ);
        return targets.reduce((n, c) => n + Math.max(0, this.removal(c, 'destroy', false)), 0);
      }
      if (owner === C.repair) {
        const fuel = this.grave.filter(c => machine(c) && light(c));
        const preserve = (has(this.backrow, C.overflow) || has(this.hand, C.overflow) ||
          has(this.hand, C.nachster) || this.field.some(x => x.code === C.nova)) &&
          this.grave.filter(cyberDragon).length <= 3;
        const recycle = fuel.some(x => fusionBodies.has(x.code) || x.code === C.infinity || x.code === C.nova) ? 95 :
          fuel.some(x => x.code === C.dragon) && has(this.hand, C.duplication) && !this.deckHas(C.dragon) ? 85 :
            fuel.some(x => !cyberDragon(x)) ? 20 : preserve ? -50 : 15;
        const search = this.m.drawLock ? -100 : 90;
        return idx === 2 ? search + recycle : idx === 0 ? search : recycle;
      }
      if (owner === C.valley) {
        const c = this.intent?.card ?? this.field.find(x => x.code === C.valley);
        return c ? this.activation(c, this.effect(c, n, '发动')) : 0;
      }
      if (owner === C.cybern) return idx === 2 ? 150 : idx === 0 ? 120 : 60;
      if (n === 1068 || n === 1069) return n === 1068 ? 100 : 50;
      if (owner === C.fortress) return idx === 0 ? 100 : 50;
      if (owner === source && catalog.has(owner)) {
        const c = this.intent?.card ?? this.state.cards.find(x => x.code === owner && x.controller === 0);
        return c ? this.activation(c, this.effect(c, n, '发动')) : 0;
      }
      return this.fail(`uncovered option description ${n}`);
    };
    const best = ranked(choices, x => score(optionId(x)))[0].item;
    return this.emit({ value: best.value }, 'choose the native option with the strongest current outcome');
  }

  private places() {
    const { count, places } = this.p;
    if (!natural(count) || !places || places.length < Math.max(1, count) || places.some(z => ![0, 1].includes(z.controller) ||
        !natural(z.sequence) || z.sequence >= (z.location === MZ ? 7 : z.location === SZ ? 8 : 0)))
      return this.fail('malformed native zone mask');
    const score = (z: PublicTarget) => {
      if (this.p.opcode === 24) return Number(z.controller === 1) * 100 + Number(z.location === MZ) * 30;
      const own = Number(z.controller === 0) * 100;
      if (z.location === SZ) {
        if (z.controller === 0 && this.m.impermColumns.has(z.sequence)) return -1000;
        const opposite = this.enemy.find(c => c.location === SZ && c.sequence === 4 - z.sequence && !face(c));
        return own + Number(z.sequence < 5) * 20 + Math.abs(z.sequence - 2) - Number(Boolean(opposite)) * 10;
      }
      const link = this.intent && links.has(this.intent.card.code);
      return own + (z.sequence >= 5 ? (link ? 22 : 0) : 15) - z.sequence / 10;
    };
    return this.emit({ indices: ranked(places, score).slice(0, Math.max(1, count)).map(x => x.index) },
      'select legal zones while keeping Extra Monster Zones available');
  }

  private sum() {
    const { cards, mandatory, min, max, mode, target } = this.p;
    if (!cards || !mandatory || !natural(min) || !natural(max) || !natural(target) || target === 0 ||
        (mode !== 0 && mode !== 1) || mode === 0 && max !== 0 && min > max || mandatory.length > 63)
      return this.fail('malformed native sum selection');
    type Sum = { indices: number[]; total: number; floor: number; least: number; cost: number };
    let groups = new Map<string, Sum>([['0', { indices: [], total: 0, floor: 0, least: Infinity, cost: 0 }]]);
    for (const [i, c] of [...mandatory, ...cards].map(x => this.detail(x)).entries()) {
      const fixed = i < mandatory.length;
      if (!natural(c.parameter) || c.parameter > 0xffffffff) return this.fail('missing native sum contribution');
      const scalar = (c.parameter & 0x80000000) !== 0;
      const low = scalar ? c.parameter & 0x7fffffff : c.parameter & 0xffff;
      const high = scalar ? low : c.parameter >>> 16;
      if (!fixed && !low && !high) continue;
      const values = mode === 1 ? [Math.max(low, high)] : [low, high].filter(n => n > 0);
      if (!values.length || values.some(n => !n)) return this.fail('invalid native sum contribution');
      const next = fixed ? new Map<string, Sum>() : new Map(groups);
      for (const g of groups.values()) {
        if (!fixed && g.indices.length >= Math.min(63 - mandatory.length, mode === 1 || !max ? cards.length : max)) continue;
        for (const n of values) {
          const smallest = mode === 1 && low && high ? Math.min(low, high) : n;
          const total = g.total + n, floor = g.floor + smallest, least = Math.min(smallest, g.least);
          if (mode === 1 ? floor - least >= target : total > target) continue;
          const indices = fixed ? g.indices : [...g.indices, i - mandatory.length];
          const cost = g.cost + (fixed ? 0 : 150 + this.cost(c));
          const key = `${indices.length}:${total}:${mode === 1 ? `${floor}:${least}` : 0}`;
          if (cost < (next.get(key)?.cost ?? Infinity)) next.set(key, { indices, total, floor, least, cost });
        }
      }
      groups = next;
      if (i + 1 === mandatory.length && mode === 0 && min === 0 && [...groups.values()].some(g => g.total === target))
        return this.emit({ indices: [] }, 'satisfy the native sum with mandatory materials');
    }
    const legal = [...groups.values()].filter(g => mode === 1 ? g.total >= target : g.total === target && g.indices.length >= min);
    const best = ranked(legal, g => -g.cost)[0];
    if (!best) return this.fail('no legal native sum group');
    return this.emit({ indices: best.item.indices }, 'satisfy the native material sum with expendable cards');
  }

  private announcement() {
    const filters = this.p.filters;
    if (!filters || filters.some(n => !natural(n) || n > 0xffffffff)) return this.fail('malformed card declaration filters');
    const candidates = this.p.announceCards ?? this.printed.filter(c => c.code);
    const valid = candidates.filter(c => {
      if (!c.code || c.alias && ![78734254, 13857930].includes(c.code) || type(c) & 0x4000) return false;
      if (!filters.length) return true;
      const stack: number[] = [];
      const pop = () => stack.pop() ?? this.fail('native declaration filter stack underflow');
      for (const n of filters) {
        if (n >= 0x40000000 && n <= 0x40000005) {
          const b = pop(), a = pop();
          if (n === 0x40000003 && (!b || a === -2147483648 && b === -1)) return false;
          const values = [(a + b) | 0, (a - b) | 0, Math.imul(a, b), (a / b) | 0, Number(!!a && !!b), Number(!!a || !!b)];
          stack.push(values[n - 0x40000000]);
        } else if (n === 0x40000006) stack.push(-pop() | 0);
        else if (n === 0x40000007) stack.push(Number(!pop()));
        else if (n >= 0x40000100 && n <= 0x40000104) {
          const value = pop();
          if (n === 0x40000101) {
            let match = false;
            for (let set = BigInt.asUintN(64, BigInt(c.setcode ?? '0')); set; set >>= 16n) {
              const word = Number(set & 0xffffn);
              if ((word & 0xfff) === (value & 0xfff) && (word & value & 0xf000) === (value & 0xf000)) match = true;
            }
            stack.push(Number(match));
          } else if (n === 0x40000100) stack.push(Number(c.code === value));
          else {
            const field = n === 0x40000102 ? type(c) : n === 0x40000103 ? c.race ?? 0 : c.attribute ?? 0;
            stack.push(Number(Boolean(field & value)));
          }
        } else if ((n & 0xffff0000) === 0x40000000) return this.fail(`unsupported native declaration operator ${n}`);
        else stack.push(n | 0);
      }
      if (stack.length !== 1) return this.fail('native declaration filter must leave one result');
      return Boolean(stack[0]);
    });
    const chosen = ranked(valid, x => this.state.cards.filter(c => c.controller === 1 && c.code === artworkCode(x.code)).length * 50 -
      this.deck.main.filter(c => c === artworkCode(x.code)).length * 30)[0];
    if (!chosen) return this.fail('no legal physical card available for announcement');
    return this.emit({ value: chosen.item.code }, 'announce a legal physical card code', artworkCode(chosen.item.code));
  }

  answer(): Decision {
    const p = this.p;
    if (p.retry) return this.fail('native RETRY');
    if (p.player !== undefined && p.player !== 0) return this.fail('invalid prompt player');
    switch (p.opcode) {
      case 10: case 11: case 16: return this.command();
      case 12: {
        const code = p.code || p.card?.code;
        const offered = p.description === undefined ? p.card?.description : p.description;
        if (!natural(code) || !code || p.code !== undefined && !natural(p.code) ||
            offered !== undefined && !natural(offered)) return this.fail('missing or malformed optional trigger context');
        const description = offered ?? 0;
        if (!catalog.has(code)) return this.fail(`uncovered optional effect for card ${code}`);
        if (![0, 221].includes(description) && descriptionIndex(code, description) < 0 &&
            !(code === C.hidden && description === 94)) return this.fail(`uncovered optional description ${description}`);
        const c = this.confirmationCard(code, description);
        const label = c.code === C.infinity && this.chains.length ? '连锁发动' : '发动';
        // 221 is the core's generic one-trigger confirmation. Zone and phase
        // distinguish Core, Drei, Herz, Nachster, Nova, and the unlabelled triggers.
        const effect = this.effect(c, description === 221 ? 0 : description, label);
        return this.activation(c, effect) > 0 ?
          this.choose({ label, value: 1, card: c, descriptionId: description }, `accept ${c.code} ${effect}`) :
          this.emit({ value: 0 }, 'decline an optional effect with insufficient benefit', c.code);
      }
      case 13: return this.confirm();
      case 14: return this.option();
      case 15: case 20: case 26: return this.cards();
      case 18: case 24: return this.places();
      case 19: {
        const code = p.code;
        if (!natural(code) || !code) return this.fail('missing monster ID for position');
        const c = this.intent?.card.code === code ? this.intent.card :
          this.state.cards.find(x => x.controller === 0 && x.code === code && [HAND, GY, EXTRA].includes(x.location)) ??
          { code, controller: 0, location: MZ };
        const options = this.options(), desired = this.position(c);
        if (options.some(x => ![1, 2, 4, 8].includes(x.value))) return this.fail('invalid monster position mask');
        const value = [desired, desired === 1 ? 4 : 1, 8, 2].find(n => options.some(x => x.value === n));
        if (value === undefined) return this.fail('no legal monster position');
        return this.emit({ value }, 'choose the position with the strongest battle outlook', code);
      }
      case 21: case 25: {
        if (!p.cards || p.cards.length < 1 || p.cards.length > 64) return this.fail('malformed native ordering');
        const order = ranked(p.cards, c => p.opcode === 25 ? 0 : c.code === C.valley ? -40 :
          c.code === C.nova || c.code === C.herz ? 30 : c.code === C.core || c.code === C.soldier ? 20 : 10);
        return this.emit({ indices: order.map(x => x.index) }, 'order the complete native candidate list');
      }
      case 22: {
        const { cards, count, counterType } = p;
        if (!cards?.length || cards.length > 32 || !natural(counterType) || !natural(count) || !count ||
          cards.some(c => !natural(c.available))) return this.fail('malformed native counter allocation');
        let remaining = count;
        const counts = cards.map(() => 0);
        for (const { item, index } of ranked(cards.map(c => this.detail(c)), c => -this.keep(c))) {
          counts[index] = Math.min(remaining, item.available!);
          remaining -= counts[index];
        }
        if (remaining) return this.fail('insufficient offered counters');
        return this.emit({ counts }, 'pay counters from the lowest-value cards');
      }
      case 23: return this.sum();
      case 132: {
        if (!this.options().some(x => x.value === 2)) return this.fail('invalid rock-paper-scissors options');
        return this.emit({ value: 2 }, 'choose scissors');
      }
      case 140: case 141: {
        const options = this.options(), count = p.count, key = p.opcode === 140 ? 'race' : 'attribute';
        if (!natural(count) || !count || count > options.length ||
            options.some(c => c.value <= 0 || c.value > 0x80000000 || (c.value & (c.value - 1)) !== 0))
          return this.fail('invalid native flag declaration');
        const score = (x: Choice) => 2 * this.foes.filter(c => c[key] === x.value).length -
          this.field.filter(c => c[key] === x.value).length;
        return this.emit({ indices: ranked(options, score).slice(0, count).map(x => x.index) }, 'declare flags from the visible board');
      }
      case 142: return this.announcement();
      case 143: {
        const options = this.options();
        if (options.some(x => !natural(Number(x.label)))) return this.fail('invalid native number declaration');
        const best = ranked(options, x => this.foes.filter(c => level(c) === Number(x.label)).length * 10 +
          Number(Number(x.label) === 5))[0].item;
        return this.emit({ value: best.value }, 'choose a number from visible monster levels');
      }
      default: return this.fail('unsupported native prompt');
    }
  }
}
