// @ts-ignore TS5097: the standalone Node pilot imports TypeScript directly.
import { GENERIC_CODES, guardNormalSummon, isBattleAttackTargetPrompt } from './SharedPilotGuardrails.ts';
import { artworkCode, artworkDeck, artworkMessages, artworkView } from './SharedArtwork.ts';
import {
  assessPublicEffect, publicActivationNegationProtected, publicEffectClearsBackrow, publicEffectClearsBoard,
  publicEffectFusionSummons, publicEffectSpecialSummons, publicEffectSummonsSource, publicEffectThreatensFieldTarget,
  publicFieldEffectAlreadyNegated, publicMonsterTargetable, publicProtocolProtection,
  PublicConfirmedSelection, publicSelectionDetails, type PublicCard, type PublicEffect, type PublicTarget,
} from './SharedPublicEffects.ts';
import { publicBattleAttackValue, publicFieldRemovalValue, publicRequiredAttack, type RemovalMode } from './SharedOpponentEvaluation.ts';

// @ts-ignore TS5097: the standalone Node pilot imports TypeScript directly.
import { DRAW_HAND_TRAPS, isDrawTax } from './SharedUtilityPolicy.ts';

export const QLIPHORT = {
  scout: 65518099, stealth: 13073850, shell: 90885155, helix: 37991342, carrier: 91907707,
  monolith: 51194046, disk: 64496451, alias: 87588741, genius: 22423493, towers: 27279764, skybase: 40061558,
  darkHole: 53129443, demise: 59750328, art: 79816536, duality: 98645731, saqlifice: 17639150,
  reqliate: 20426907, fort: 43034264, extravagance: 49238328,
  mirrorForce: 44095762, torrential: 53582587, barrier: 83326048, compulsory: 94192409,
  vanity: 5851097, drain: 82732705, strike: 40605147, revolution: 99188141, judgment: 41420027,
  zarc: 13331639, chimeratech: 79229522, sifr: 26268488, quasar: 35952884, utopic: 23187256,
} as const;

const C = QLIPHORT;
const DECK = 1, HAND = 2, MZ = 4, SZ = 8, GY = 16, BANISHED = 32, EXTRA = 64;
const MONSTER = 1, SPELL = 2, TRAP = 4, NORMAL = 0x10, EFFECT = 0x20, FUSION = 0x40, RITUAL = 0x80;
const TUNER = 0x1000, SYNCHRO = 0x2000, TOKEN = 0x4000, XYZ = 0x800000, PENDULUM = 0x1000000, LINK = 0x4000000;
const MACHINE = 0x20, EARTH = 1, MAIN1 = 4, MAIN2 = 256, END = 512;
const H = {
  release: 500, discard: 501, destroy: 502, banish: 503, grave: 504, bounce: 505, hand: 506, deck: 507,
  summon: 508, special: 509, set: 510, fusion: 511, synchro: 512, xyz: 513, equip: 518, detach: 519,
  control: 520, replace: 521, confirm: 526, field: 527, position: 528, own: 529, opponent: 530, tribute: 531,
  detachFrom: 532, link: 533, attack: 549, target: 551, select: 560, negate: 573, operate: 574, fieldFirst: 575,
};
const TYPES = [[1057, RITUAL], [1056, FUSION], [1063, SYNCHRO], [1073, XYZ], [1074, PENDULUM]] as const;
const specs: Readonly<Record<number, readonly [level: number, atk: number, def: number, scale: number, type: number]>> = {
  [C.scout]: [5, 1000, 2800, 9, NORMAL | PENDULUM],
  [C.stealth]: [8, 2800, 1000, 1, EFFECT | PENDULUM],
  [C.shell]: [8, 2800, 1000, 9, EFFECT | PENDULUM],
  [C.helix]: [6, 2400, 1000, 9, EFFECT | PENDULUM],
  [C.carrier]: [6, 2400, 1000, 1, EFFECT | PENDULUM],
  [C.monolith]: [5, 2400, 1000, 1, NORMAL | PENDULUM],
  [C.disk]: [7, 2800, 1000, 1, EFFECT | PENDULUM],
  [C.alias]: [7, 2800, 1000, 9, EFFECT | PENDULUM],
  [C.genius]: [0, 1800, 0, 0, EFFECT | LINK],
  [C.towers]: [10, 3000, 2600, 0, EFFECT],
  [C.skybase]: [9, 2900, 2500, 0, EFFECT],
  [C.zarc]: [12, 4000, 4000, 1, EFFECT | FUSION | PENDULUM],
  [C.chimeratech]: [8, 0, 0, 0, EFFECT | FUSION],
  [C.sifr]: [12, 4000, 4000, 0, EFFECT | SYNCHRO],
  [C.quasar]: [12, 4000, 4000, 0, EFFECT | SYNCHRO],
  [C.utopic]: [0, 2500, 2000, 0, EFFECT | XYZ],
};
const qliMonsters = new Set<number>([C.scout, C.stealth, C.shell, C.helix, C.carrier, C.monolith, C.disk, C.alias,
  C.genius, C.towers, C.skybase]);
const compromise = new Set<number>([C.stealth, C.shell, C.helix, C.carrier, C.disk, C.alias]);
const traps = new Set<number>([C.mirrorForce, C.torrential, C.barrier, C.compulsory, C.vanity, C.drain,
  C.strike, C.revolution, C.judgment, C.reqliate]);
const searchSpells = new Set<number>([C.art, C.duality]);
const settableSpells = new Set<number>([C.saqlifice, C.darkHole, C.art, C.duality, C.fort, C.demise, C.extravagance]);
const bounceEffects = new Set<number>([C.stealth, C.carrier, C.compulsory]);
const catalog = new Set<number>(Object.values(C));
const yubelLovingDefender = 47172959;
const continuous = new Set<number>([C.vanity, C.drain, C.reqliate]);
const fusionSpells = new Set([24094653, 44362883, 52947044, 7394770, 48130397, 94820406]);
const ritualSpells = new Set([22398665, 46052429, 21082832, 14735698, 51124303]);
const quickSynchro = new Set([50091196, 37675907, 68431965, 11302671, 63436931]);
const rankUp = new Set([94220427, 88504133, 75214390, 23581825]);
const summoningEffects = new Set([83764718, 27174286, 97077563, 67723438]);
const REASON_RELEASE = 2, REASON_SUMMON = 0x10;

type Card = PublicCard & {
  description?: number | string; baseAttack?: number; defense?: number; direct?: boolean; forced?: boolean;
  tribute?: number; parameter?: number; available?: number; lscale?: number; rscale?: number;
  linkMarker?: number; alias?: number; setcode?: string;
};
type Choice = { value: number; label: string; card?: Card | null; descriptionId?: number };
type Prompt = {
  opcode: number; player?: number; retry?: boolean; description?: number; card?: Card; code?: number;
  choices?: Choice[]; cards?: Card[]; selected?: Card[]; places?: PublicTarget[]; mandatory?: Card[];
  hint?: number | string; min?: number; max?: number; count?: number; forced?: boolean; finishable?: boolean;
  cancelable?: boolean; counterType?: number; target?: number; mode?: number; filters?: number[]; timing?: number[];
  announceCards?: Card[];
};
type State = { turn: number; turnPlayer: number; phase: number; lp: number[]; cards: Card[]; prompt?: Prompt; fault?: string | null };
type Message = { opcode: number; raw: string; index?: number };
type Answer = { value: number } | { indices: number[] } | { counts: number[] } | { cancel: true };
type Decision = { answer: Answer; reason: string };
type Trace = Decision & { turn: number; phase: number; opcode: number; hint: number; source?: number; card?: number };
type Zone = Pick<PublicCard, 'controller' | 'location' | 'sequence'>;
type Action = { card: Card; label: string; description: number; materials?: Card[] };
type Summon = { opcode: number; cards: (PublicTarget & { code: number; origin?: number })[]; complete: boolean };

const face = (c: Card) => Boolean((c.position ?? 1) & 5);
const disabled = (c: Card) => Boolean((c.status ?? 0) & 1);
const live = (c: Card) => face(c) && !disabled(c);
const slot = (c: Zone) => `${c.controller}:${c.location}:${c.sequence ?? 0}`;
const same = (a: Card, b: Card) => a.code === b.code && slot(a) === slot(b);
const onField = (c: Card) => c.location === MZ || c.location === SZ;
const natural = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 0;
const id = (code: number, effect = 0) => code * 16 + effect;
const printedAtk = (c: Card) => specs[c.code]?.[1] ?? c.baseAttack ?? c.attack ?? 0;
const defense = (c: Card) => Math.max(0, c.defense ?? specs[c.code]?.[2] ?? 0);
const level = (c: Card) => c.level ?? specs[c.code]?.[0] ?? 0;
const type = (c: Card) => c.type ?? (specs[c.code] ? MONSTER | specs[c.code][4] : traps.has(c.code) ? TRAP : catalog.has(c.code) ? SPELL : 0);
const pendulum = (c: Card) => Boolean((type(c) | (specs[c.code]?.[4] ?? 0)) & PENDULUM);
const scale = (c: Card) => (c.sequence === 4 && c.location === SZ ? c.rscale : c.lscale) || specs[c.code]?.[3] || 0;
const machine = (c: Card) => Boolean((c.race ?? (qliMonsters.has(c.code) || c.code === C.chimeratech ? MACHINE : 0)) & MACHINE);
const scaleSlot = (c: Zone) => c.location === SZ && (c.sequence === 0 || c.sequence === 4);
const scaleCard = (c: Card) => scaleSlot(c) && face(c) && pendulum(c);
const attacking = (c: Card) => Boolean((c.position ?? 1) & 1);
const inBattle = (phase: number) => phase >= 8 && phase <= 128;
const desc = (o: Choice) => o.descriptionId ?? (typeof o.card?.description === 'number' ? o.card.description : 0);
const optionId = (o: Choice) => o.descriptionId ?? Number(o.label);
const ranked = <T>(items: readonly T[], score: (item: T) => number) =>
  items.map((item, index) => ({ item, index, score: score(item) })).sort((a, b) => b.score - a.score || a.index - b.index);
const best = <T>(items: readonly T[], score: (item: T) => number) => Math.max(-Infinity, ...items.map(score));
const has = (items: readonly Card[], code: number) => items.some(c => c.code === code);
const responseOpcodes = new Set([10, 11, 12, 13, 14, 15, 16, 18, 19, 20, 21, 22, 23, 24, 25, 26, 132, 140, 141, 142, 143]);
const passiveEvents = new Set([
  3, 5, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 42, 53, 54, 55, 56, 71, 80, 81, 90, 91, 92,
  94, 96, 97, 100, 101, 102, 111, 113, 120, 130, 131, 133, 160, 162, 163, 164, 165, 170,
]);

class DuelMemory {
  readonly trace: Trace[] = [];
  readonly confirmed = new PublicConfirmedSelection();
  readonly chains = new Map<number, PublicEffect>();
  readonly enemyUsed = new Set<string>();
  readonly impermColumns = new Set<number>();
  readonly taxes = new Set<number>();
  readonly scoutUsed = new Set<string>();
  readonly equips = new Map<string, PublicTarget>();
  readonly tributeBodies = new Set<string>();
  readonly specialBodies = new Set<string>();
  readonly setThisTurn = new Set<string>();
  readonly attacks = new Map<string, number>();
  readonly specialMoves = new Map<string, number>();
  readonly negatedActivations = new Set<number>();
  readonly chainOptions = new Map<number, number>();
  readonly released = new Map<number, PublicTarget>();
  cursor = 0;
  turn = 0;
  hint = 0;
  hintedCard?: number;
  resolving?: number;
  action?: Action;
  summon?: Summon;
  battle?: { attacker: Zone; defender?: Zone };
  demise = false;
  specialLock = false;
  specialSummoned = false;
  pendulumUsed = false;
  drawLock = false;
  searchLock = false;
  normalUsed = false;
  fortUsed = false;
  main1Open = true;
  tributeCount = 0;
  tributeGroup: Card[] = [];

  private newTurn() {
    this.enemyUsed.clear();
    this.impermColumns.clear();
    this.taxes.clear();
    this.scoutUsed.clear();
    this.attacks.clear();
    this.specialMoves.clear();
    this.released.clear();
    this.setThisTurn.clear();
    this.summon = this.action = this.battle = undefined;
    this.hint = this.tributeCount = 0;
    this.hintedCard = undefined;
    this.tributeGroup = [];
    this.demise = this.specialLock = this.specialSummoned = this.pendulumUsed = this.drawLock =
      this.searchLock = this.normalUsed = this.fortUsed = false;
    this.main1Open = true;
  }

  observe(state: State, history: readonly Message[]) {
    if (history.length < this.cursor || state.turn < this.turn) throw new Error('Qliphort native history regressed');
    const incoming = history.slice(this.cursor);
    if (this.cursor === 0) {
      // The standalone policy also accepts snapshot-only callers that have
      // never supplied native history.
      const firstTurn = state.turn - incoming.filter(e => e.opcode === 40).length;
      if (firstTurn < 0) throw new Error('Qliphort native turn history does not match state');
      if (!incoming.length && this.turn !== firstTurn) this.newTurn();
      this.turn = firstTurn;
    }
    for (const e of incoming) {
      if (!/^(?:[0-9a-f]{2})+$/i.test(e.raw)) throw new Error(`Qliphort malformed native bytes at ${e.index ?? '?'}`);
    }
    for (const e of artworkMessages(incoming)) {
      const bytes = Uint8Array.from(e.raw.match(/../g)!, x => parseInt(x, 16));
      const view = new DataView(bytes.buffer);
      const fail = (why: string): never => { throw new Error(`Qliphort native event ${e.opcode} at ${e.index ?? '?'}: ${why}`); };
      const length = (n: number) => { if (bytes.length !== n) fail(`expected ${n} bytes`); };
      const address = (i: number): PublicTarget => ({ controller: bytes[i], location: bytes[i + 1], sequence: bytes[i + 2] });
      const code = () => artworkCode(view.getUint32(1, true) & 0x7fffffff);
      if (bytes[0] !== e.opcode) fail('opcode mismatch');
      this.confirmed.observe(e.opcode, bytes);
      switch (e.opcode) {
        case 1: fail('RETRY'); break;
        case 2:
          if (bytes.length === 1) break; // Redacted by the transport.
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
          if (bytes[1] === 4) {
            const option = view.getUint32(3, true), chain = [...this.chains.entries()].at(-1);
            if (chain && option >= id(chain[1].card) && option < id(chain[1].card, 16))
              this.chainOptions.set(chain[0], option);
          }
          if (bytes[1] === 10) this.hintedCard = artworkCode(view.getUint32(3, true));
          break;
        case 40:
          length(2);
          this.turn++;
          this.newTurn();
          break;
        case 41:
          length(3);
          this.action = this.battle = this.summon = undefined;
          this.released.clear();
          this.hint = 0;
          this.hintedCard = undefined;
          break;
        case 50: {
          length(17);
          const from = address(5), to = address(9), key = slot(from), reason = view.getUint32(13, true);
          if (key === slot(to)) break;
          const movedCode = code();
          const previousRelease = this.released.get(movedCode);
          if (previousRelease && slot(previousRelease) === key) this.released.delete(movedCode);
          if (from.controller === 0 && from.location === MZ && reason & REASON_RELEASE &&
              (movedCode === C.helix || movedCode === C.carrier) && (to.location === EXTRA || to.location === GY))
            this.released.set(movedCode, to);
          if (from.location === MZ) {
            this.tributeBodies.delete(key);
            this.specialBodies.delete(key);
            this.specialMoves.delete(key);
            this.attacks.delete(key);
            for (const [equip, target] of this.equips) if (slot(target) === key) this.equips.delete(equip);
            if (this.summon && !this.summon.complete) {
              this.summon.cards = this.summon.cards.filter(c => slot(c) !== key);
              if (!this.summon.cards.length) this.summon = undefined;
            }
          }
          if (from.location === SZ) {
            this.equips.delete(key);
            this.scoutUsed.delete(key);
            this.setThisTurn.delete(key);
          }
          if (to.location === MZ) this.specialMoves.set(slot(to), from.location);
          if (to.location === SZ && to.controller === 0 && (bytes[12] & 10)) this.setThisTurn.add(slot(to));
          if (from.controller === 0 && from.location === MZ && (reason & (REASON_RELEASE | REASON_SUMMON)) ===
              (REASON_RELEASE | REASON_SUMMON) && qliMonsters.has(movedCode)) {
            this.tributeCount++;
            if (this.action?.label === '通常召唤' && !this.tributeGroup.some(c => slot(c) === key))
              this.tributeGroup.push({ ...from, code: movedCode });
          }
          if (to.controller === 0 && to.location === MZ && bytes[12] & 10 && this.action?.label === '覆盖怪兽')
            this.normalUsed = true;
          break;
        }
        case 60: case 62: case 64: {
          length(9);
          const zone = address(5), key = slot(zone);
          const card = { ...zone, code: code(), origin: this.specialMoves.get(key) };
          if (!this.summon || this.summon.complete || this.summon.opcode !== e.opcode)
            this.summon = { opcode: e.opcode, cards: [], complete: false };
          this.summon.cards.push(card);
          if (e.opcode === 62) this.specialBodies.add(key);
          if (e.opcode === 60) this.specialBodies.delete(key);
          if (card.controller === 0 && e.opcode === 60) {
            this.normalUsed = true;
            if (this.tributeGroup.some(c => qliMonsters.has(c.code))) this.tributeBodies.add(key);
            this.tributeGroup = [];
          }
          break;
        }
        case 61: case 63: case 65:
          length(1);
          if (this.summon) {
            this.summon.complete = true;
            if (e.opcode === 63 && this.summon.cards.some(c => c.controller === 0)) this.specialSummoned = true;
            for (const c of this.summon.cards) this.specialMoves.delete(slot(c));
          }
          break;
        case 70: {
          length(17);
          const card = code(), owner = bytes[9], location = bytes[6], sequence = bytes[7];
          const description = view.getUint32(12, true), index = bytes[16];
          const effect = Math.floor(description / 16) === card ? description % 16 : 0;
          if (![0, 1].includes(owner) || index === 0) fail('invalid chain address');
          this.chains.set(index, { key: String(index), card, owner, location, sequence, description, effect });
          if (owner === 1) this.enemyUsed.add(`${card}:${effect}:${location}`);
          if (owner === 0 && card === C.scout && description === id(C.scout)) this.scoutUsed.add(slot(address(5)));
          break;
        }
        case 72:
          length(2);
          if (!this.chains.has(bytes[1])) fail('missing resolving chain link');
          this.resolving = bytes[1];
          break;
        case 73: {
          length(2);
          const link = this.chains.get(bytes[1]) ?? fail('missing resolved chain link');
          link.resolved = true;
          this.resolving = undefined;
          if (link.disabled) break;
          if (link.owner === 0 && link.card === C.demise) this.demise = true;
          if (link.owner === 0 && link.card === C.extravagance) this.drawLock = true;
          if (link.owner === 1 && isDrawTax(link.card)) this.taxes.add(link.card);
          if (link.owner === 1 && link.card === DRAW_HAND_TRAPS.droll) this.searchLock = this.drawLock = true;
          break;
        }
        case 74:
          length(1);
          if ([...this.chains].some(([n, l]) =>
            !this.negatedActivations.has(n) && l.owner === 0 && (l.card === C.demise || l.card === C.duality))) this.specialLock = true;
          this.chains.clear();
          this.chainOptions.clear();
          this.negatedActivations.clear();
          this.resolving = undefined;
          if (this.action?.label !== '攻击') this.action = undefined;
          this.hintedCard = undefined;
          break;
        case 75: case 76: {
          length(2);
          const link = this.chains.get(bytes[1]) ?? fail('missing negated chain link');
          link.disabled = true;
          if (e.opcode === 75) this.negatedActivations.add(bytes[1]);
          break;
        }
        case 83: {
          length(2 + bytes[1] * 4);
          const link = [...this.chains.values()].at(-1);
          if (link && this.resolving === undefined)
            link.targets = [...link.targets ?? [], ...Array.from({ length: bytes[1] }, (_, i) => address(2 + 4 * i))];
          break;
        }
        case 93:
          length(9);
          this.equips.set(slot(address(1)), address(5));
          break;
        case 95:
          length(5);
          this.equips.delete(slot(address(1)));
          break;
        case 110: {
          length(9);
          const attacker = address(1), key = slot(attacker);
          this.battle = { attacker, defender: bytes[6] ? address(5) : undefined };
          this.attacks.set(key, (this.attacks.get(key) ?? 0) + 1);
          break;
        }
        case 112: case 114:
          length(1);
          this.battle = undefined;
          if (this.action?.label === '攻击') this.action = undefined;
          break;
        default:
          if (!passiveEvents.has(e.opcode) && !responseOpcodes.has(e.opcode)) fail('unsupported opcode');
      }
    }
    if (this.turn !== state.turn) throw new Error('Qliphort native turn history does not match state');
    this.cursor = history.length;
  }
}

export class QliphortPilot {
  readonly deck: { main: readonly number[]; extra: readonly number[] };
  private readonly memory = new DuelMemory();

  constructor(deck: { main: readonly number[]; extra: readonly number[] }) {
    if (![deck?.main, deck?.extra].every(ids => Array.isArray(ids) && ids.every(code => natural(code) && code > 0 && code < 0x7fffffff)))
      throw new Error('Qliphort requires native main and extra deck ID arrays');
    this.deck = artworkDeck(deck);
  }

  status() {
    return { program: 'qliphort', stage: 'development', trace: this.memory.trace };
  }

  answer(printed: State, messages: readonly Message[]): Decision | undefined {
    if (printed?.fault) throw new Error(`Qliphort native fault: ${printed.fault}`);
    if (!printed || !natural(printed.turn) || ![0, 1].includes(printed.turnPlayer) || !natural(printed.phase) ||
        !Array.isArray(printed.lp) || printed.lp.length !== 2 || !printed.lp.every(natural) || !Array.isArray(printed.cards) ||
        !Array.isArray(messages)) throw new Error('Qliphort malformed native state');
    const state = artworkView(printed);
    this.memory.observe(state, messages);
    if (!state.prompt || state.prompt.player === 1) return;
    return new DecisionWindow(state, state.prompt, this.memory, printed.cards, this.deck).answer();
  }
}

class DecisionWindow {
  readonly hand: Card[];
  readonly deck: Card[];
  readonly extra: Card[];
  readonly field: Card[];
  readonly backrow: Card[];
  readonly enemy: Card[];
  readonly foes: Card[];
  readonly enemyBackrow: Card[];
  readonly chains: PublicEffect[];
  readonly opposing?: PublicEffect;
  readonly resolving?: PublicEffect;
  readonly source?: number;
  readonly hint: number;
  readonly ours: boolean;
  readonly attacker?: Card;
  readonly defender?: Card;

  constructor(readonly state: State, readonly p: Prompt, readonly mem: DuelMemory, readonly printed: Card[],
    readonly list: QliphortPilot['deck']) {
    const own = state.cards.filter(c => c.controller === 0);
    this.hand = own.filter(c => c.location === HAND);
    this.deck = own.filter(c => c.location === DECK);
    this.extra = own.filter(c => c.location === EXTRA);
    this.field = own.filter(c => c.location === MZ);
    this.backrow = own.filter(c => c.location === SZ);
    this.enemy = state.cards.filter(c => c.controller === 1 && onField(c));
    this.foes = this.enemy.filter(c => c.location === MZ);
    this.enemyBackrow = this.enemy.filter(c => c.location === SZ);
    this.chains = [...mem.chains.values()].filter(c => !c.resolved);
    const last = this.chains.at(-1);
    this.opposing = last?.owner === 1 && !last.disabled ? last : undefined;
    this.resolving = mem.resolving === undefined ? undefined : mem.chains.get(mem.resolving);
    this.source = p.opcode === 12 ? p.code || p.card?.code :
      this.resolving?.card ?? last?.card ?? mem.action?.card.code ?? mem.hintedCard;
    this.hint = typeof p.hint === 'number' ? p.hint : mem.hint;
    this.ours = state.turnPlayer === 0;
    this.attacker = this.at(mem.battle?.attacker);
    this.defender = this.at(mem.battle?.defender);
  }

  private fail(why: string): never {
    const { turn, phase } = this.state;
    throw new Error(`Qliphort turn ${turn} phase ${phase} prompt ${this.p.opcode} hint ${this.hint} source ${this.source ?? '-'}: ${why}`);
  }

  private emit(answer: Answer, reason: string, card?: number): Decision {
    this.mem.trace.push({ answer, reason, turn: this.state.turn, phase: this.state.phase, opcode: this.p.opcode,
      hint: this.hint, source: this.source, card });
    return { answer, reason };
  }

  private at(zone?: Zone) { return zone && this.state.cards.find(c => slot(c) === slot(zone)); }
  private detail(c: Card) { return publicSelectionDetails(this.mem.confirmed.card(c), this.state.cards); }

  private confirmationCard(code: number, description: number) {
    if (this.p.card) return this.detail({ ...this.p.card, code });
    const shown = this.state.cards.filter(c => c.controller === 0 && c.code === code && c.location !== DECK);
    const isRelease = (code === C.helix || code === C.carrier) && [0, 221, id(code, 1)].includes(description);
    const released = isRelease ? this.mem.released.get(code) : undefined;
    const releaseCard = released && shown.find(c => slot(c) === slot(released));
    const link = this.chains.findLast(c => c.owner === 0 && c.card === code);
    const linked = link && shown.find(c => c.location === link.location && c.sequence === link.sequence);
    const summoned = this.mem.summon?.cards.findLast(c => c.controller === 0 && c.code === code);
    const recent = summoned && shown.find(c => slot(c) === slot(summoned));
    const eligible = isRelease ? shown.filter(c => c.location === GY || c.location === EXTRA && face(c)) : shown;
    const card = releaseCard ?? (isRelease ? undefined : linked ?? recent) ?? (eligible.length === 1 ? eligible[0] : undefined);
    if (!card) return this.fail(`cannot identify native effect source ${code}`);
    return this.detail(card);
  }
  private get drain() { return [...this.backrow, ...this.enemyBackrow].some(c => c.code === C.drain && live(c)); }
  private get vanity() { return this.backrow.some(c => c.code === C.vanity && live(c)); }
  private get freeMain() { return 5 - this.field.filter(c => (c.sequence ?? 0) < 5).length; }
  private get freeBackrow() { return 5 - this.backrow.filter(c => (c.sequence ?? 0) < 5).length; }
  private get ownScales() { return this.backrow.filter(scaleCard); }
  private get enemyScales() { return this.enemyBackrow.filter(scaleCard); }
  private get beforeBattle() { return this.ours && this.state.turn > 1 && this.state.phase === MAIN1; }
  private get searchOkay() { return !this.mem.searchLock; }
  private get drawOkay() { return this.searchOkay && !this.mem.drawLock; }
  private get specialOkay() {
    return !this.mem.specialLock && !this.chains.some(e => e.owner === 0 && !e.disabled && (e.card === C.demise || e.card === C.duality)) &&
      ![...this.backrow, ...this.enemyBackrow].some(c => c.code === C.vanity && live(c));
  }
  private get canNormal() {
    return this.ours && [MAIN1, MAIN2].includes(this.state.phase) &&
      (!this.mem.normalUsed || !this.mem.fortUsed && this.backrow.some(c => c.code === C.fort && live(c)));
  }
  private get context() { return { ...this.state, chains: this.chains, enemyUsed: this.mem.enemyUsed }; }

  private equipped(c: Card) {
    return [...this.backrow, ...this.enemyBackrow].some(e =>
      e.code === C.saqlifice && live(e) && slot(this.mem.equips.get(slot(e)) ?? e) === slot(c));
  }

  private get availableDrain() {
    return !this.drain && this.state.lp[0] > 1000 &&
      !this.chains.some(e => e.card === C.drain && !e.disabled) &&
      this.backrow.some(c => c.code === C.drain && !face(c) && !this.mem.setThisTurn.has(slot(c)) &&
        !this.mem.impermColumns.has(c.sequence ?? -1));
  }

  private atk(c: Card, withDrain = this.drain) {
    if (!c.code) return 0;
    const scales = c.controller === 0 ? this.ownScales : this.enemyScales;
    const opposing = c.controller === 0 ? this.enemyScales : this.ownScales;
    const modifier = Number(this.equipped(c)) * 300 +
      (qliMonsters.has(c.code) ? scales.filter(s => live(s) && [C.stealth, C.carrier, C.disk].some(x => x === s.code)).length * 300 : 0) -
      opposing.filter(s => live(s) && [C.helix, C.shell, C.alias].some(x => x === s.code)).length * 300;
    const reduced = compromise.has(c.code) && !this.mem.tributeBodies.has(slot(c)) &&
      (c.location === HAND || c.location === EXTRA || c.location === MZ &&
        (c.baseAttack === 1800 || c.level === 4 || c.baseAttack === undefined && c.attack === undefined));
    const base = reduced && !withDrain ? 1800 : printedAtk(c);
    if (c.location !== MZ || c.attack === undefined) return Math.max(0, base + modifier);
    if (withDrain && !this.drain && reduced) return Math.max(0, c.attack + printedAtk(c) - 1800);
    if (withDrain && this.drain && reduced && c.baseAttack === 1800) return Math.max(0, c.attack + printedAtk(c) - 1800);
    if (withDrain && !this.drain && !c.baseAttack && compromise.has(c.code) && c.attack === 1800)
      return printedAtk(c);
    if (withDrain && !this.drain && c.baseAttack !== undefined && !qliMonsters.has(c.code))
      return Math.max(0, c.baseAttack + modifier);
    return Math.max(0, c.attack);
  }

  private power(c: Card, drain = this.drain) {
    return !c.code ? 1850 : attacking(c) ? this.atk(c, drain) : defense(c);
  }

  private shell(c: Card, drain = this.drain) {
    return c.code === C.shell && !drain && !disabled(c) &&
      (this.mem.tributeBodies.has(slot(c)) || c.controller === 1 && !this.mem.specialBodies.has(slot(c)) &&
        c.location === MZ && c.level === 8 && face(c));
  }

  private removal(c: Card, mode: RemovalMode, targeted = true) {
    if (c.controller !== 1 || !onField(c)) return -Infinity;
    const shared = publicFieldRemovalValue({ ...c, type: type(c), attack: this.atk(c) }, this.mem.enemyUsed, {
      ...this.context, mode, targeted,
    });
    if (shared < 0) return -Infinity;
    const duplicate = this.chains.some(e => e !== this.resolving && e.owner === 0 && !e.disabled &&
      [C.stealth, C.carrier, C.helix, C.compulsory].some(code => code === e.card) && e.targets?.some(t => slot(c) === slot(t)));
    const floodgate = c.code === C.vanity || c.code === C.drain && this.foes.some(x => this.atk(x) >= 2600);
    const equipTarget = mode !== 'destroy' && this.equipped(c) ? 28 : 0;
    return shared + equipTarget - Number(duplicate) * 65 + (floodgate && live(c) ? 70 : 0) +
      (c.code === C.scout && scaleCard(c) && live(c) ? 55 : 0) + (c.location === MZ ? this.power(c) / 95 : 0);
  }

  private keep(c: Card): number {
    if (c.location === MZ || c.location === SZ) {
      if (c.controller === 1) return 28 + Math.max(0, this.removal(c, 'destroy', false));
      if (c.code === C.drain || c.code === C.vanity || c.code === C.scout && scaleCard(c)) return 105;
      if (scaleCard(c)) return 75;
      if (c.location === MZ) return 25 + this.atk(c) / 85 + Number(this.equipped(c)) * 25;
      return traps.has(c.code) ? 42 : 16;
    }
    if (c.location === HAND) return c.code === C.scout ? 95 : traps.has(c.code) ? 47 : qliMonsters.has(c.code) ? 33 : 20;
    return c.location === EXTRA && face(c) ? 22 : 10;
  }

  private fieldSendSafe() {
    return !this.vanity || this.beforeBattle && !this.mem.demise && this.foes.length > 0 && this.battleDamage(this.attackers(), []) >= this.state.lp[1];
  }

  private searchBackrow(source: number, activating?: Card) {
    if (!searchSpells.has(source)) return this.backrow;
    const spent = activating ?? this.resolving ?? this.chains.at(-1);
    if (!spent || spent.location !== SZ) return this.backrow;
    return this.backrow.filter(x => x.code !== source || x.sequence !== spent.sequence);
  }

  private neededScale(c: Card, backrow: Card[] = this.backrow) {
    const matching = scale(c);
    return matching > 0 && this.canPlaceScale(c, backrow) &&
      !backrow.some(x => scaleCard(x) && scale(x) === matching) &&
      (c.code === C.scout || !this.hand.some(x => pendulum(x) && scale(x) === matching));
  }

  private searchNormal(c: Card) {
    return this.canNormal && qliMonsters.has(c.code) && c.code !== C.scout &&
      (compromise.has(c.code) && this.freeMain > 0 || !!this.tributePlan(c));
  }

  private searchOutlet(c: Card, backrow: Card[]) {
    if (!this.ours || ![MAIN1, MAIN2].includes(this.state.phase)) return false;
    return pendulum(c) && this.canPlaceScale(c, backrow) || this.searchNormal(c) || c.code === C.fort ||
      backrow.filter(x => (x.sequence ?? 0) < 5).length < 5 && (traps.has(c.code) || settableSpells.has(c.code));
  }

  private searchCandidate(c: Card, source: number) {
    if (source === C.scout) return c.code !== C.scout &&
      (qliMonsters.has(c.code) || [C.saqlifice, C.reqliate, C.fort].some(code => code === c.code));
    if (source === C.saqlifice) return qliMonsters.has(c.code);
    if (source === C.art) return (type(c) & (MONSTER | NORMAL)) === (MONSTER | NORMAL) && level(c) >= 5;
    if (source === C.genius) return machine(c) && level(c) >= 5;
    return source === C.duality;
  }

  private searchValue(c: Card, source: number, backrow = this.searchBackrow(source)) {
    const score = this.searchPriority(c, source, backrow);
    return this.mem.demise && !this.searchOutlet(c, backrow) ? score - 200 : score;
  }

  private hasSearchValue(effect: Card, threshold = 1) {
    const backrow = this.searchBackrow(effect.code, effect);
    return this.searchOkay && this.deck.some(c =>
      this.searchCandidate(c, effect.code) && this.searchValue(c, effect.code, backrow) >= threshold);
  }

  private searchPriority(c: Card, source: number, backrow: Card[]): number {
    const scales = this.ownScales.map(scale);
    const duplicate = has(this.hand, c.code) || has(this.backrow, c.code);
    const haveScout = has(this.hand, C.scout) || has(this.ownScales, C.scout);
    const monsters = this.hand.filter(x => qliMonsters.has(x.code) && x.code !== C.scout && x.code !== C.genius);
    const canEquip = this.field.some(x => face(x) && qliMonsters.has(x.code)) || this.canNormal && monsters.some(x => compromise.has(x.code));
    const matching = scale(c), needsScale = this.neededScale(c, backrow), fillsBoard = this.searchNormal(c);
    if (c.code === C.scout) return haveScout ? 18 : needsScale ? 162 : 102;
    if (c.code === C.art) return !haveScout && has(this.deck, C.scout) && this.freeBackrow ? 140 : 24;
    if (needsScale && qliMonsters.has(c.code) && (scales.length === 1 || haveScout && matching === 1))
      return 134 + (c.code === C.carrier ? 5 : c.code === C.stealth ? 4 : 0);
    if (c.code === C.saqlifice) return canEquip && !duplicate ? 121 : 46;
    if (c.code === C.drain) return !duplicate && this.state.lp[0] > 1000 ? 130 : 40;
    if (c.code === C.vanity) return !duplicate && !this.pendulumPlan().length ? 116 : 44;
    if (c.code === C.demise) return !duplicate && !this.mem.specialSummoned && this.drawOkay && !this.mem.demise ? 105 : 34;
    if (c.code === C.strike || c.code === C.judgment) return c.code === C.strike && this.state.lp[0] <= 1500 ? 26 : 102;
    if (c.code === C.barrier) return 100 + Number(this.barrierScores().get(1074)! > 0) * 12;
    if (c.code === C.darkHole) return this.clearValue() > 0 ? 122 : 53;
    if (c.code === C.compulsory || c.code === C.torrential || c.code === C.mirrorForce) return 86 - Number(duplicate) * 20;
    if (c.code === C.revolution) return 63 - Number(duplicate) * 23;
    if (c.code === C.fort) return !duplicate && monsters.length >= 2 ? 105 : 42;
    if (c.code === C.extravagance) return 45;
    if (c.code === C.duality || c.code === C.reqliate) return 59 - Number(duplicate) * 16;
    if (qliMonsters.has(c.code)) {
      if ((c.code === C.stealth || c.code === C.shell || c.code === C.disk) && this.upgrade(c) > 0) return 110;
      if (c.code === C.stealth || c.code === C.shell) return source === C.saqlifice ? 99 : monsters.length ? 75 : 93;
      if (c.code === C.helix || c.code === C.carrier) return monsters.length ? 79 : 96;
      return c.code === C.monolith && needsScale ? 82 : fillsBoard ? 75 : 19;
    }
    return 10;
  }

  private safeSpellZone(sequence: number) {
    return !this.mem.impermColumns.has(sequence);
  }

  private canPlaceScale(c: Card, backrow = this.backrow) {
    return scale(c) > 0 && [0, 4].some(n => this.safeSpellZone(n) && !backrow.some(x => x.sequence === n)) &&
      (backrow.every(x => !scaleCard(x) || scale(x) !== scale(c)) || this.mem.demise && this.state.phase === MAIN2 &&
        backrow.filter(x => (x.sequence ?? 0) < 5).length < 4 && !this.hand.some(x => pendulum(x) && scale(x) !== scale(c)));
  }

  private scaleValue(c: Card) {
    if (!this.canPlaceScale(c)) return -1;
    if (c.code === C.scout) return 840;
    const paired = this.ownScales.length > 0 && this.ownScales.every(x => scale(x) !== scale(c));
    const prospective = this.hand.some(x => pendulum(x) && scale(x) && scale(x) !== scale(c)) ||
      scale(c) === 1 && has(this.hand, C.art) && has(this.deck, C.scout);
    if (paired || prospective) {
      const stranded = this.canNormal && !this.field.length && compromise.has(c.code) &&
        !this.hand.some(x => !same(c, x) && compromise.has(x.code)) && !this.extra.some(x => face(x) && qliMonsters.has(x.code));
      return stranded && !this.mem.demise ? 590 : 765 + Number(c.code === C.monolith) * 5;
    }
    if (this.mem.demise && this.state.phase !== END) return 735;
    if (c.code === C.monolith && this.mem.tributeCount > 0) return 747;
    return -1;
  }

  private extraSlots() {
    const occupied = (seat: number, n: number) => this.state.cards.some(c => c.controller === seat && c.location === MZ && c.sequence === n);
    const ownExtra = this.field.some(c => (c.sequence ?? 0) >= 5);
    const extra = !ownExtra && [5, 6].some(n => !occupied(0, n) && !occupied(1, 11 - n)) ? 1 : 0;
    const linked = new Set<number>();
    const arrows = [[1, -1, -1], [2, 0, -1], [4, 1, -1], [8, -1, 0], [32, 1, 0], [64, -1, 1], [128, 0, 1], [256, 1, 1]];
    for (const c of [...this.field, ...this.foes].filter(x => face(x) && type(x) & LINK)) {
      const seq = c.sequence ?? 0;
      const x = seq < 5 ? seq : seq === 5 ? 1 : 3;
      const y = seq < 5 ? 0 : 1;
      const marker = c.linkMarker ?? (c.code === C.genius ? 5 : 0);
      for (const [bit, dx, dy] of arrows) {
        const dest = x + dx;
        const ownColumn = c.controller === 0 ? dest : 4 - dest;
        const hitsOurRow = c.controller === 0 ? y + dy === 0 : y + dy === 2;
        if ((marker & bit) && hitsOurRow && ownColumn >= 0 && ownColumn < 5 && !occupied(0, ownColumn)) linked.add(ownColumn);
      }
    }
    return extra + linked.size;
  }

  private pendulumPlan(): Card[] {
    if (!this.specialOkay || this.mem.pendulumUsed || this.ownScales.length !== 2) return [];
    const bounds = this.ownScales.map(scale).sort((a, b) => a - b);
    const eligible = (c: Card) => qliMonsters.has(c.code) && pendulum(c) &&
      level(c) > bounds[0] && level(c) < bounds[1];
    const reserve = this.scoutLethal();
    const allowed = (c: Card) => eligible(c) && (c.code !== C.scout || c.location === EXTRA || reserve);
    return this.pendulumGroup([...this.extra.filter(face), ...this.hand].filter(allowed));
  }

  private summonTax(...origins: number[]) {
    const tax = this.mem.taxes;
    return Number(tax.has(GENERIC_CODES.maxx)) +
      Number(tax.has(DRAW_HAND_TRAPS.fuwalos) && origins.some(x => x === DECK || x === EXTRA)) +
      Number(tax.has(DRAW_HAND_TRAPS.purulia) && origins.includes(HAND)) +
      Number(tax.has(DRAW_HAND_TRAPS.nyalus) && origins.some(x => x === GY || x === BANISHED));
  }

  private pendulumGroup(candidates: Card[], selected: Card[] = [], min = 0, max = 7): Card[] {
    const order = ranked(candidates, c => this.pendulumValue(c)).filter(x => Number.isFinite(x.score)).map(x => x.item);
    const available = max - selected.length;
    const extraSelected = selected.filter(c => c.location === EXTRA).length;
    const handSelected = selected.length - extraSelected;
    const extra = order.filter(x => x.location === EXTRA).slice(0, Math.max(0, this.extraSlots() - extraSelected));
    const hand = order.filter(x => x.location === HAND);
    const choices: Card[][] = [];
    for (let n = 0; n <= Math.min(available, extra.length); n++) {
      const room = this.freeMain - Math.max(0, extraSelected + n - this.freeExtraMonsterZone()) - handSelected;
      const take = Math.min(available - n, hand.length, room);
      for (let h = 0; h <= take; h++) {
        if (selected.length + n + h >= min) choices.push([...extra.slice(0, n), ...hand.slice(0, h)]);
      }
    }
    return ranked(choices, added => {
      const group = [...selected, ...added];
      if (!group.length) return 0;
      const sources = group.map(c => c.location);
      const lethal = this.beforeBattle && this.battleDamage([...this.attackers(), ...group], this.foes) >= this.state.lp[1];
      const reserve = this.backrow.some(c => traps.has(c.code)) || this.field.some(c => c.code === C.towers);
      const reqliate = this.backrow.some(c => c.code === C.reqliate && live(c));
      const score = group.reduce((n, c) => n + 75 + this.pendulumValue(c) / 8 -
        Number(reqliate && level(c) >= 5 && Boolean(type(c) & NORMAL)) * 40, 0);
      return score + Number(lethal) * 1200 + this.pendulumTributeValue(group) / 3 -
        this.summonTax(...sources) * (reserve ? 180 : 110);
    })[0]?.item ?? [];
  }

  private pendulumValue(c: Card) {
    if (!pendulum(c) || !qliMonsters.has(c.code)) return -Infinity;
    if (c.code === C.scout) return c.location === EXTRA ? 5 : this.scoutLethal() ? 10 : -Infinity;
    const asTribute = this.canNormal && this.hand.some(x => x.code === C.stealth || x.code === C.shell || x.code === C.disk);
    return Number(c.location === EXTRA) * 100 + this.atk(c) / 70 +
      Number(asTribute && (c.code === C.helix || c.code === C.carrier)) * 35;
  }

  private scoutLethal(normal = false) {
    if (!this.beforeBattle || this.mem.demise || this.state.lp[1] > 1600) return false;
    const existing = this.battleDamage(this.attackers(), this.foes);
    const scout = this.hand.find(c => c.code === C.scout);
    if (!scout || existing >= this.state.lp[1]) return false;
    const tribute = normal && this.field.length ? this.tributePlan(scout) : [];
    return !!tribute && this.battleDamage([
      ...this.attackers().filter(x => !tribute.some(y => same(x, y))), { ...scout, position: 1 },
    ], this.foes) >= this.state.lp[1];
  }

  private freeExtraMonsterZone() {
    return Number(!this.field.some(c => (c.sequence ?? 0) >= 5) && this.foes.filter(c => (c.sequence ?? 0) >= 5).length < 2);
  }

  private tributeCost(c: Card) {
    const helix = c.code === C.helix && best(this.enemyBackrow, x => this.removal(x, 'destroy')) > 0;
    const carrier = c.code === C.carrier && best(this.foes, x => this.removal(x, 'return')) > 0;
    return 80 + this.keep(c) - Number(helix || carrier) * 77 - Number(this.equipped(c) && this.searchOkay) * 45 -
      Number(c.code === C.scout && c.location === MZ) * 12;
  }

  private tributeGroup(cards: Card[], min: number, max: number, contribution: (c: Card) => number) {
    let bestGroup: { indices: number[]; cost: number } | undefined;
    const visit = (start: number, value: number, cost: number, indices: number[]) => {
      if (cost >= (bestGroup?.cost ?? Infinity)) return;
      if (value >= min) {
        bestGroup = { indices, cost };
        return;
      }
      if (indices.length >= max) return;
      for (let i = start; i < cards.length; i++)
        visit(i + 1, value + contribution(cards[i]), cost + this.tributeCost(cards[i]), [...indices, i]);
    };
    visit(0, 0, 0, []);
    return bestGroup?.indices;
  }

  private tributePlan(c: Card, bodies = this.field) {
    const boss = c.code === C.towers || c.code === C.skybase;
    const min = boss ? 3 : level(c) >= 7 ? 2 : 1;
    const eligible = bodies.filter(x => !boss || qliMonsters.has(x.code));
    const indices = this.tributeGroup(eligible, min, min, x => qliMonsters.has(c.code) && this.equipped(x) ? 2 : 1);
    return indices?.map(i => eligible[i]);
  }

  private upgrade(c: Card, plan = this.tributePlan(c)) {
    if (!plan || !plan.length) return -1;
    const qli = plan.some(x => qliMonsters.has(x.code));
    const pay = plan.reduce((sum, x) => sum + this.tributeCost(x) - 95, 0);
    if (c.code === C.towers) {
      const recoverable = plan.every(x => qliMonsters.has(x.code) && pendulum(x)) && this.ownScales.length === 2;
      const lethal = this.beforeBattle && this.battleDamage(this.attackers(), this.foes) >= this.state.lp[1];
      return !lethal && (this.foes.length || recoverable || plan.every(x => this.atk(x) <= 1800)) ? 240 - pay : -1;
    }
    if (c.code === C.skybase) return this.foes.length ? 155 - pay + Math.max(0, best(this.foes, x => this.controlValue(x, plan))) : -1;
    if (!qli) return !this.drain && this.beforeBattle && this.foes.some(x => this.power(x) > 1800 && this.power(x) < printedAtk(c)) ? 100 - pay : -1;
    if (c.code === C.stealth && !this.drain && best(this.enemy, x => this.removal(x, 'return')) >= 24) return 195 - pay;
    if (c.code === C.shell && !this.drain && this.beforeBattle && !this.mem.demise) {
      const current = this.attackers();
      const shell = { ...c, location: HAND, attack: printedAtk(c), position: 1 };
      const rest = current.filter(x => !plan.some(y => same(x, y)));
      const before = this.battleDamage(current, this.foes);
      const after = this.battleDamage([...rest, shell], this.foes, shell);
      if (after >= this.state.lp[1] && before < this.state.lp[1]) return 340;
      if (after > before + 700) return 190 - pay;
    }
    if (c.code === C.disk && !this.drain && this.specialOkay &&
        this.freeMain + plan.filter(x => (x.sequence ?? 0) < 5).length >= 3) {
      const rest = this.field.filter(x => !plan.some(material => same(x, material)));
      if (this.diskSummonWorth([...rest, { ...c, attack: printedAtk(c), position: 1 }])) return 220 - pay;
    }
    if (c.code === C.alias && !this.drain && this.graveDifference() >= 3 && !this.mem.demise) return 145 - pay;
    const reward = plan.some(x => this.tributeCost(x) < 63);
    return reward && (!this.drain || this.equipped(plan[0])) ? 95 - pay : -1;
  }

  private diskSummonWorth(board: readonly Card[], nativeOffered = false) {
    const recruits = ranked(this.deck.filter(c => pendulum(c) && qliMonsters.has(c.code) && c.code !== C.scout),
      c => this.pendulumValue(c)).slice(0, 2).map(x => x.item);
    if (!nativeOffered && recruits.length < 2) return false;
    const tax = this.summonTax(DECK);
    if (!tax || tax === 1 && board.length <= 1) return true;
    if (!this.beforeBattle || recruits.length < 2) return false;
    const attackers = board.filter(c => face(c) && attacking(c));
    return this.battleDamage([...attackers, ...recruits], this.foes) >= this.state.lp[1] &&
      this.battleDamage(attackers, this.foes) < this.state.lp[1];
  }

  private graveDifference() {
    return this.state.cards.filter(c => c.controller === 1 && c.location === GY && type(c) & MONSTER).length -
      this.state.cards.filter(c => c.controller === 0 && c.location === GY && type(c) & MONSTER).length;
  }

  private attackers() {
    return this.field.filter(c => face(c) && attacking(c) &&
      (this.mem.attacks.get(slot(c)) ?? 0) < (this.shell(c) ? 2 : 1));
  }

  private tributeAttack(c: Card) {
    return this.atk({ ...c, location: MZ, level: specs[c.code]?.[0], baseAttack: printedAtk(c), attack: undefined });
  }

  private battlePair(c: Card, target: Card, drain = this.drain, forcedShell = false) {
    const atk = forcedShell ? this.tributeAttack(c) : this.atk(c, drain);
    const difference = atk - this.power(target, drain);
    const equipped = [...this.mem.equips.values()].some(x => slot(x) === slot(target));
    if (!drain && target.code === yubelLovingDefender && live(target))
      return { falls: false, loses: true, damage: 0, loss: atk };
    const reflect = !drain && publicBattleAttackValue({ ...c, attack: Infinity },
      { ...target, equipped: equipped || undefined }, this.context) < 0;
    if (reflect) return { falls: false, loses: false, damage: 0, loss: Math.abs(difference) };
    const pierce = !attacking(target) && (forcedShell || this.shell(c, drain));
    const falls = (difference > 0 || difference === 0 && attacking(target)) && !this.equipped(target);
    const loses = attacking(target) && difference <= 0 && !this.equipped(c);
    const damage = attacking(target) || pierce ? Math.max(0, difference) : 0;
    const loss = difference < 0 ? -difference : 0;
    return { falls, loses, damage, loss };
  }

  private battleDamage(bodies: Card[], foes: Card[], hypotheticalShell?: Card) {
    if (this.mem.demise) return 0;
    const swings = bodies.map(c => c === hypotheticalShell ? 2 : (this.shell(c) ? 2 : 1) - (this.mem.attacks.get(slot(c)) ?? 0));
    const memo = new Map<string, number>();
    const visit = (remaining: number[], targets: number, lp: number): number => {
      const key = `${remaining.join(',')}:${targets}:${lp}`;
      const cached = memo.get(key);
      if (cached !== undefined) return cached;
      if (!targets) return remaining.reduce((sum, n, i) =>
        sum + n * (bodies[i] === hypotheticalShell ? this.tributeAttack(bodies[i]) : this.atk(bodies[i])), 0);
      let damage = 0;
      for (const [i, n] of remaining.entries()) {
        if (!n) continue;
        const c = bodies[i];
        for (const [j, target] of foes.entries()) {
          if (!(targets & (1 << j))) continue;
          const result = this.battlePair(c, target, this.drain, c === hypotheticalShell);
          if (!result.falls && !result.damage || result.loss >= lp) continue;
          const next = [...remaining];
          next[i] = result.loses ? 0 : n - 1;
          damage = Math.max(damage, result.damage + visit(next, result.falls ? targets & ~(1 << j) : targets, lp - result.loss));
        }
      }
      memo.set(key, damage);
      return damage;
    };
    return visit(swings, (1 << foes.length) - 1, this.state.lp[0]);
  }

  private battleTarget(c: Card, target: Card) {
    if (target.controller !== 1 || target.location !== MZ) return -Infinity;
    const current = this.battleScore(c, target, false);
    const boosted = this.availableDrain && this.state.phase < 64 ? this.battleScore(c, target, true) : -Infinity;
    return Math.max(current, boosted) - this.atk(c) / 240;
  }

  private battleScore(c: Card, target: Card, flipDrain: boolean) {
    const result = this.battlePair(c, target, this.drain || flipDrain);
    const lp = this.state.lp[0] - Number(flipDrain) * 1000;
    const damage = this.mem.demise ? 0 : result.damage;
    if (result.loss >= lp) return -1000;
    if (damage >= this.state.lp[1]) return 5000 + damage;
    const endangered = result.loses && this.field.every(x => same(x, c)) &&
      this.foes.some(x => !same(x, target) && attacking(x) && this.atk(x) >= lp - result.loss);
    const chipIntoBackrow = damage > 0 && !result.falls && this.enemyBackrow.some(x => !face(x));
    return Number(result.falls) * (60 + this.keep(target) / 3) + damage / 25 -
      Number(result.loses) * (48 + this.keep(c) / 4) - result.loss / 35 -
      Number(endangered) * 90 - Number(chipIntoBackrow) * 45 - Number(flipDrain) * 22;
  }

  private attackValue(c: Card) {
    const direct = c.direct || this.foes.length === 0;
    const damage = this.mem.demise ? 0 : this.atk(c);
    if (direct && damage >= this.state.lp[1]) return 5000 + damage;
    return Math.max(direct && damage > 0 ? 100 + damage / 18 : -1, best(this.foes, target => this.battleTarget(c, target)));
  }

  private position(c: Card): number {
    if (type(c) & LINK) return 1;
    if (c.code === C.scout && !this.scoutLethal()) return 4;
    if (this.equipped(c) || this.beforeBattle && (this.attackValue(c) > 0 || this.shell(c))) return 1;
    return this.foes.some(x => attacking(x) && this.atk(x) > this.atk(c)) && defense(c) > this.atk(c) ? 4 : 1;
  }

  private clearValue() {
    const vulnerable = (c: Card) => !(live(c) && (c.code === C.genius && (c.sequence ?? 0) >= 5 ||
      c.code === C.towers || c.code === C.skybase));
    const foes = this.foes.filter(vulnerable);
    if (!foes.length) return -Infinity;
    if (this.beforeBattle) {
      const established = this.attackers();
      const swings = established.map(c => (this.shell(c) ? 2 : 1) - (this.mem.attacks.get(slot(c)) ?? 0));
      const canClear = (index: number): boolean => {
        if (index === foes.length) return true;
        return established.some((c, i) => {
          if (swings[i] <= 0) return false;
          const result = this.battlePair(c, foes[index]);
          if (!result.falls || result.loses || result.loss) return false;
          swings[i]--;
          const cleared = canClear(index + 1);
          swings[i]++;
          return cleared;
        });
      };
      if (canClear(0)) return -Infinity;
    }
    const enemy = foes.reduce((total, c) => total + 28 + Math.max(0, this.removal(c, 'destroy', false)) +
      Number(this.atk(c) > Math.max(0, ...this.field.filter(face).map(x => this.atk(x)))) * 40, 0);
    const own = this.field.filter(vulnerable).reduce((total, c) => total + this.keep(c) + Number(this.beforeBattle && attacking(c)) * 35 -
      Number(pendulum(c) && face(c) && this.ownScales.length === 2) * 21, 0);
    const urgent = foes.some(c => attacking(c) && this.atk(c) >= this.state.lp[0] && !this.field.length);
    const extension = !this.ours ? foes.filter(x => live(x) && Boolean(type(x) & EFFECT)).length : 0;
    return enemy - 1.15 * own - 27 + Number(urgent) * 90 + extension * 25;
  }

  private summonTypes() {
    const window = this.mem.summon;
    if (window?.opcode !== 62 || window.cards.every(c => c.controller !== 1)) return 0;
    const bodies = window.cards.filter(c => c.controller === 1).map(c => ({ ...c, ...this.at(c) }));
    if (this.enemyScales.length === 2 && scale(this.enemyScales[0]) !== scale(this.enemyScales[1]) &&
        bodies.every(c => c.origin === HAND || c.origin === EXTRA && pendulum(c) || c.origin === undefined && pendulum(c)) &&
        !this.chains.length) return PENDULUM;
    return bodies.reduce((mask, c) => mask | (type(c) & (RITUAL | FUSION | SYNCHRO | XYZ | PENDULUM | LINK)), 0);
  }

  private barrierScores() {
    const scores = new Map<number, number>(TYPES.map(([desc]) => [desc, 0]));
    const add = (mask: number, score: number) => {
      for (const [code, bit] of TYPES) if (mask & bit) scores.set(code, Math.max(scores.get(code)!, score));
    };
    const top = this.chains.at(-1), previous = this.chains.at(-2);
    const effect = this.opposing ?? (top?.owner === 0 && top.card === C.barrier && previous?.owner === 1 && !previous.disabled ?
      previous : undefined);
    if (effect) {
      const source = this.at({ controller: 1, location: effect.location, sequence: effect.sequence });
      if (publicEffectFusionSummons(effect) || fusionSpells.has(effect.card))
        add(FUSION, 126);
      if (source && effect.location === MZ && !publicFieldEffectAlreadyNegated(effect, this.state.cards))
        add(type(source), 107);
      if (source && effect.location === SZ && type(source) & RITUAL) add(RITUAL, 127);
      if (ritualSpells.has(effect.card)) add(RITUAL, 126);
      if (quickSynchro.has(effect.card)) add(SYNCHRO, 125);
      if (rankUp.has(effect.card)) add(XYZ, 120);
    }
    if (!this.ours) {
      add(this.summonTypes(), this.mem.summon?.complete ? 106 : 130);
      if (this.enemyScales.length === 2 && scale(this.enemyScales[0]) !== scale(this.enemyScales[1])) add(PENDULUM, 99);
      const known = this.foes.filter(face);
      if (!this.enemyScales.some(c => qliMonsters.has(c.code))) {
        if (known.some(c => type(c) & TUNER) && known.some(c => !(type(c) & TUNER) && level(c))) add(SYNCHRO, 84);
        if (known.some(c => level(c) > 0 && !(type(c) & TOKEN) && known.some(x => x !== c && level(x) === level(c) &&
          !(type(x) & TOKEN) && (!qliMonsters.has(c.code) || !qliMonsters.has(x.code))))) add(XYZ, 81);
      }
      for (const c of known) if (live(c) && !this.drain) add(type(c), 46 + this.keep(c) / 6);
      if (this.enemyScales.length === 1 || this.state.cards.some(c => c.controller === 1 &&
          qliMonsters.has(c.code) && (c.location === MZ || c.location === EXTRA && face(c)))) add(PENDULUM, 42);
    }
    return scores;
  }

  private threatened(c: Card) {
    return this.chains.some(e => e.owner === 1 && !e.disabled && (e.targets?.some(t => slot(t) === slot(c)) ||
      this.destructionVictims(e).some(x => same(c, x))));
  }

  private pendingRemoval(c: Card) {
    return this.chains.some(e => e.owner === 0 && !e.disabled &&
      (bounceEffects.has(e.card) && e.targets?.some(t => slot(t) === slot(c)) ||
        (e.card === C.mirrorForce || e.card === C.torrential || e.card === C.darkHole) &&
        this.destructionVictims(e).some(x => same(c, x))));
  }

  private compulsoryRescue(c: Card) {
    if (!face(c)) return false;
    return this.chains.some(e => e.owner === 1 && !e.disabled &&
      (!bounceEffects.has(e.card) && e.targets?.some(t => slot(t) === slot(c)) ||
        (!pendulum(c) || this.equipped(c) || this.mem.tributeBodies.has(slot(c))) &&
        this.destructionVictims(e).some(x => same(c, x))));
  }

  private compulsoryTarget(c: Card, offered = false) {
    if (c.controller === 0) return this.compulsoryRescue(c) ? 100 + this.keep(c) / 3 :
      offered ? -100 - this.keep(c) : -Infinity;
    const attacker = this.attacker !== undefined && same(c, this.attacker);
    const value = this.removal(c, 'return', !offered);
    if (!offered) return value;
    return Math.max(1, value + Number(attacker) * 84 + Number(this.compulsoryOpensLethal(c)) * 95 -
      Number(this.pendingRemoval(c)) * 100);
  }

  private compulsoryOpensLethal(c: Card) {
    if (!this.beforeBattle) return false;
    const attackers = this.attackers();
    return this.battleDamage(attackers, this.foes) < this.state.lp[1] &&
      this.battleDamage(attackers, this.foes.filter(x => !same(x, c))) >= this.state.lp[1];
  }

  private offeredRemoval(c: Card, mode: RemovalMode) {
    return c.controller === 1 ? this.removal(c, mode, false) : -100 - this.keep(c);
  }

  private destructionVictims(e: PublicEffect): Card[] {
    if (e.disabled) return [];
    const board = [...this.field, ...this.foes], spells = [...this.backrow, ...this.enemyBackrow];
    const all = [...board, ...spells];
    const targeting = (e.targets ?? []).map(t => this.at(t)).filter((c): c is Card => !!c && onField(c));
    if (e.card === C.darkHole || e.card === C.torrential) return board;
    if (e.card === C.mirrorForce) return board.filter(c => c.controller !== e.owner && attacking(c));
    if (e.card === 18144506) return spells.filter(c => c.controller !== e.owner);
    if (e.card === 12580477) return board.filter(c => c.controller !== e.owner);
    if (e.card === 14532163) {
      const option = this.mem.chainOptions.get(Number(e.key)) ?? e.description;
      return all.filter(c => c.controller !== e.owner &&
        (option === id(e.card, 0) ? c.location === MZ && attacking(c) :
          option === id(e.card, 1) ? c.location === SZ : c.location === SZ || attacking(c)));
    }
    if (e.card === 75249652) return board.filter(c => c.controller !== e.owner && attacking(c));
    if (e.card === C.zarc) return all.filter(c => c.controller !== e.owner);
    if (publicEffectClearsBackrow(e)) return spells.filter(c => c.controller !== e.owner);
    if (publicEffectClearsBoard(e)) return board.filter(c => c.controller !== e.owner);
    return targeting.length >= 2 && publicEffectThreatensFieldTarget(e) ? targeting : [];
  }

  private removalStopsVanity(c: Card) {
    return this.vanity && c.code !== C.vanity && !continuous.has(c.code) && c.code !== C.saqlifice && c.code !== C.fort;
  }

  private trapPriority(c: Card, description: number) {
    const top = this.opposing, phase = this.state.phase;
    const window = this.mem.summon;
    const enemySummons = window?.cards.filter(x => x.controller === 1).map(x => ({ ...x, ...this.at(x) })) ?? [];
    const timings = (this.p.timing ?? []).reduce((a, b) => a | b, 0);
    const enemyTiming = this.p.timing?.[1] ?? 0;
    const summonWindow = !this.chains.length && (enemySummons.length > 0 || !this.ours && Boolean(timings & 0x1c0)) &&
      (enemySummons.length > 0 && !window?.complete || Boolean(enemyTiming & 0x1c0) || !this.ours && Boolean(timings & 0x1c0));
    const pendingSummon = !this.chains.length && !!enemySummons.length && !window?.complete;
    const beingAttacked = this.attacker?.controller === 1 && inBattle(phase);
    const context = this.context;
    const protectedEffect = top && (publicProtocolProtection(top, context) || publicActivationNegationProtected(top, context) ||
      top.card === C.stealth && top.description === id(C.stealth, 1));
    const negated = top && publicFieldEffectAlreadyNegated(top, this.state.cards);
    const threat = top && assessPublicEffect(top, context);
    const topCard = top && this.at({ controller: top.owner, location: top.location, sequence: top.sequence });
    const destruction = top ? this.destructionVictims(top) : [];
    const ownLoss = destruction.filter(x => x.controller === 0);
    const pendingAnswer = this.chains.some(e => e.owner === 0 && !e.disabled &&
      [C.strike, C.judgment, C.revolution, C.quasar, C.sifr].some(code => code === e.card));
    const pressure = this.field.some(x => qliMonsters.has(x.code) && compromise.has(x.code) &&
      this.atk(x, true) > this.atk(x) + 250);
    let score = -1;
    switch (c.code) {
      case C.drain: {
        if (c.location !== SZ || face(c) || !this.availableDrain || this.mem.setThisTurn.has(slot(c))) break;
        const ours = [this.attacker, this.defender].find(x => x?.controller === 0);
        const theirs = [this.attacker, this.defender].find(x => x?.controller === 1);
        if (ours && theirs && inBattle(phase) && phase < 64) {
          if (this.attacker?.controller === 0) {
            const boosted = this.battleScore(ours, theirs, true);
            if (boosted > 0 && boosted > this.battleScore(ours, theirs, false)) return 875;
          } else {
            const old = this.battlePair(theirs, ours), boosted = this.battlePair(theirs, ours, true);
            if (boosted.damage < this.state.lp[0] - 1000 &&
                (old.damage >= this.state.lp[0] || old.falls && !boosted.falls && boosted.damage <= old.damage)) return 875;
          }
        }
        if (top?.location === MZ && !negated && !publicProtocolProtection(top, context) &&
            ![C.towers, C.skybase].some(x => x === top.card) && (threat!.priority >= 58 || pressure)) return 790 + threat!.priority / 5;
        if (!this.ours && summonWindow && enemySummons.some(x => (type(x) & EFFECT) && live(x) &&
          !qliMonsters.has(x.code) && this.keep(x) >= 90)) return 718 + Number(pressure) * 32;
        if (!this.chains.length && pressure && !this.threatened(c) && !this.field.some(x => [C.genius, C.disk, C.shell].some(y => y === x.code) &&
            (x.code !== C.shell || this.shell(x))) &&
            (this.ours && phase === MAIN1 && this.beforeBattle || !this.ours && (phase === END || beingAttacked))) return 705;
        break;
      }
      case C.vanity:
        if (face(c)) return description === id(C.vanity) ? 940 : -1;
        if (!this.vanity && !this.chains.some(e => e.card === C.vanity && !e.disabled) &&
            (top && !negated && (publicEffectSpecialSummons(top) || publicEffectFusionSummons(top) ||
              fusionSpells.has(top.card) || ritualSpells.has(top.card) || quickSynchro.has(top.card) || rankUp.has(top.card) ||
              summoningEffects.has(top.card) ||
              top.card === C.disk && top.description === id(C.disk, 1)) ||
             !this.ours && (!this.chains.length || top?.description === 1160) && this.enemyScales.length === 2 &&
              scale(this.enemyScales[0]) !== scale(this.enemyScales[1]) &&
              !pendingSummon && !inBattle(phase) && phase !== END && !this.ownScales.some(x => this.threatened(x))))
          return 845;
        break;
      case C.revolution:
        if (top && !protectedEffect && !pendingAnswer) {
          // The core only offers Revolution when the operation destroys at
          // least two cards. A targeted friendly card identifies collateral.
          const hitsUs = destruction.length >= 2 && ownLoss.length > 0 || !destruction.length &&
            top.targets?.some(t => t.controller === 0 && !!this.at(t));
          if (hitsUs) score = 965;
        }
        break;
      case C.strike:
      case C.judgment: {
        if (c.code === C.strike && this.state.lp[0] <= 1500 || pendingAnswer) break;
        if (pendingSummon && (c.code === C.judgment || window?.opcode === 62)) {
          const multi = enemySummons.length > 1;
          const dangerous = enemySummons.some(x => (type(x) & (LINK | XYZ | SYNCHRO | FUSION | RITUAL)) ||
            this.atk(x) > Math.max(2200, this.state.lp[0] / 2) || this.keep(x) > 95);
          const pendulum = Boolean(this.summonTypes() & PENDULUM);
          if (multi || dangerous || pendulum) score = 888 + Number(multi) * 64 + Number(pendulum) * 17;
        }
        if (!top || protectedEffect || negated) break;
        const monster = top.location !== SZ && (!topCard || Boolean(type(topCard) & MONSTER) || qliMonsters.has(top.card));
        const activation = top.location === SZ && (top.description === 0 || top.description === 1160 ||
          top.card === C.art || top.card === C.demise || top.card === C.duality || top.card === C.saqlifice);
        if (c.code === C.strike && monster && (threat!.priority >= 72 || publicEffectSpecialSummons(top) ||
            ownLoss.length || top.targets?.some(t => t.controller === 0) ||
            top.card === C.carrier || top.card === C.helix || top.card === C.disk))
          score = 775 + threat!.priority / 2 + Number(ownLoss.length > 0) * 47;
        if (c.code === C.judgment && activation && (ownLoss.length > 0 || threat!.priority >= 90 ||
            [C.drain, C.vanity].some(x => x === top.card) || publicEffectFusionSummons(top)))
          score = 777 + threat!.priority / 3 + Number(ownLoss.length > 0) * 64;
        break;
      }
      case C.barrier: {
        if (this.chains.some(e => e.card === C.barrier && e.owner === 0 && !e.disabled)) break;
        const scores = this.barrierScores();
        const value = Math.max(...scores.values());
        if (value >= 80 && (top || !this.ours && phase !== END && !inBattle(phase)) || this.threatened(c) && value > 0) score = 677 + value;
        break;
      }
      case C.compulsory: {
        const threats = this.foes.filter(x => !this.pendingRemoval(x) && this.compulsoryTarget(x) > 0);
        if (beingAttacked && this.attacker && threats.some(x => same(x, this.attacker!)) &&
            (!this.defender || this.power(this.attacker) > this.power(this.defender))) score = 810;
        else if (threats.some(x => (summonWindow || top) && (type(x) & (LINK | XYZ | SYNCHRO | FUSION)) && this.keep(x) > 78 ||
            top && threat!.removalStops && top.location === MZ && top.sequence === x.sequence && top.card === x.code)) score = 749;
        else if (this.field.some(x => this.compulsoryTarget(x) > 0) || this.threatened(c) && threats.length ||
            threats.some(x => this.compulsoryOpensLethal(x))) score = 761;
        break;
      }
      case C.torrential:
        if (enemySummons.length || !this.ours && Boolean(timings & 0x1c0)) {
          const value = this.clearValue();
          if (value > 20 && !pendingSummon) score = 769 + Math.min(value, 190) / 3;
        }
        break;
      case C.mirrorForce:
        if (beingAttacked && this.attacker && !this.chains.some(e => e.owner === 0 && !e.disabled && e.card === C.mirrorForce)) {
          const atk = this.attacker;
          const danger = !this.defender || this.power(atk) > this.power(this.defender);
          const all = this.foes.filter(x => attacking(x) && !this.pendingRemoval(x) && this.removal(x, 'destroy', false) > 0);
          if (all.length >= 2 || danger && all.some(x => same(x, atk))) score = 824 + all.length * 18;
        }
        break;
      case C.reqliate: {
        if (face(c) && description === id(C.reqliate, 1)) return 920;
        const usefulSummon = enemySummons.some(x => (type(x) & EFFECT) &&
          (window?.opcode === 62 ? level(x) >= 5 : level(x) > 0 && level(x) <= 4));
        const upcoming = top && publicEffectSpecialSummons(top) &&
          (top.targets?.some(z => {
            const target = this.at(z);
            return target?.controller === 1 && z.location !== MZ && level(target) >= 5 && Boolean(type(target) & EFFECT);
          }) || publicEffectSummonsSource(top) && topCard && level(topCard) >= 5);
        if (!face(c) && !this.drain && [...this.field, ...this.backrow].some(x => face(x) && qliMonsters.has(x.code)) &&
            (usefulSummon || upcoming && !this.pendulumPlan().some(x => level(x) >= 5))) return 716;
        break;
      }
    }
    if (score > 0 && this.removalStopsVanity(c) && !this.fieldSendSafe() &&
        !(this.threatened(c) || ownLoss.some(x => this.keep(x) >= 60) ||
          beingAttacked && this.attacker && this.power(this.attacker) >= this.state.lp[0] || pendingSummon))
      return -1;
    return score;
  }

  private pendulumTributeValue(plan = this.pendulumPlan()) {
    if (!plan.length || !this.canNormal) return 0;
    return Math.max(0, best(this.hand.filter(c => qliMonsters.has(c.code) && !plan.some(x => same(x, c))), c => {
      const group = this.tributePlan(c, [...this.field, ...plan]);
      if (!group?.some(x => plan.some(y => same(x, y)))) return 0;
      const before = this.upgrade(c);
      const after = this.upgrade(c, group);
      const draw = this.backrow.some(x => x.code === C.monolith && live(x)) ? group.filter(x => qliMonsters.has(x.code)).length * 30 : 0;
      return Math.max(0, after - Math.max(0, before)) + draw;
    }));
  }

  private demisePriority(c: Card) {
    const draw = 3 - this.hand.length + Number(c.location === HAND);
    if (!this.drawOkay || this.mem.demise || this.mem.specialSummoned || draw < 1 || !this.fieldSendSafe() ||
        (this.pendulumPlan().length >= 2 || this.pendulumTributeValue() >= 75)) return -1;
    if (this.beforeBattle) {
      const damage = this.battleDamage(this.attackers(), this.foes);
      const potential = this.canNormal && this.hand.some(x => compromise.has(x.code) &&
        this.battleDamage([...this.attackers(), { ...x, position: 1 }], this.foes) > 0);
      if (damage > 0 || potential || this.availableDrain && this.attackers().some(x => this.attackValue(x) > 0)) return -1;
    }
    return 430 + draw * 15;
  }

  private activation(c: Card, description: number): number {
    if (c.location === SZ && !this.safeSpellZone(c.sequence ?? -1)) return -1;
    if (c.location === HAND && type(c) & (SPELL | TRAP) && c.code !== C.fort &&
        ![0, 1, 2, 3, 4].some(seq => this.safeSpellZone(seq) && !this.backrow.some(x => x.sequence === seq))) return -1;
    if (traps.has(c.code)) return this.trapPriority(c, description);
    if (c.location === HAND && pendulum(c) && qliMonsters.has(c.code) && (description === 1160 || description === 0))
      return this.scaleValue(c);
    if (c.code === C.scout && scaleCard(c) && description === id(C.scout)) {
      if (!live(c) || this.state.lp[0] <= 800 || this.mem.scoutUsed.has(slot(c)) || !this.searchOkay) return -1;
      return this.hasSearchValue(c, 40) ? 824 : -1;
    }
    if (c.code === C.monolith && scaleCard(c)) {
      const payoff = this.mem.tributeCount;
      return this.drawOkay && !this.mem.demise && live(c) && payoff > 0 && this.deck.length >= payoff ? 780 : -1;
    }
    if (c.code === C.saqlifice) {
      if (c.location === GY) return this.hasSearchValue(c) ? 795 : -1;
      const options = this.field.filter(x => face(x) && qliMonsters.has(x.code) && !this.equipped(x));
      return options.length && (c.location === SZ || this.freeBackrow > 0) ? 745 : -1;
    }
    if (c.code === C.stealth && c.location === MZ && description === id(C.stealth, 1))
      return !disabled(c) && best(this.enemy, x => this.removal(x, 'return')) > 0 ? 781 : -1;
    if ((c.code === C.helix || c.code === C.carrier) && c.location !== HAND && description === id(c.code, 1)) {
      const helix = c.code === C.helix;
      return best(helix ? this.enemyBackrow : this.foes, x => this.removal(x, helix ? 'destroy' : 'return')) > 0 ? 820 : -1;
    }
    if (c.location === MZ && c.code === C.disk && description === id(C.disk, 1))
      return !this.drain && this.specialOkay && live(c) && this.freeMain >= 2 && this.diskSummonWorth(this.field, true) ? 785 : -1;
    if (c.location === MZ && c.code === C.alias && description === id(C.alias, 1))
      return !this.drain && live(c) && this.graveDifference() > 0 ? 780 : -1;
    if (c.code === C.genius && c.location === MZ) {
      if (description === id(C.genius, 1))
        return this.hasSearchValue(c) ? 790 : -1;
      if (description === id(C.genius) && live(c)) {
        const enemy = this.enemy.filter(x => live(x) && this.removal(x, 'return') > 0);
        const ours = [...this.field, ...this.backrow].filter(x => face(x) && !same(x, c));
        const viable = enemy.some(x => x.location === SZ && (x.code === C.drain || x.code === C.vanity) ||
          x.location === MZ && this.keep(x) >= 90);
        return viable && ours.some(x => this.geniusOwn(x) > 0) ? 752 : -1;
      }
      return -1;
    }
    if (c.code === C.towers && c.location === MZ) return live(c) && (this.foes.length > 0 || this.ours) ? 753 : -1;
    if (c.code === C.skybase && c.location === MZ)
      return live(c) && this.freeMain > 0 && best(this.foes, x => this.controlValue(x)) > 0 ? 760 : -1;
    if (c.code === C.fort)
      return !this.backrow.some(x => x.code === C.fort && live(x)) && (this.hand.some(x => qliMonsters.has(x.code)) || this.mem.demise) ? 748 : -1;
    if (c.code === C.darkHole) {
      if (this.chains.length || this.clearValue() <= 20) return -1;
      if (this.vanity && !(this.beforeBattle && this.canNormal && this.hand.some(x => compromise.has(x.code) && this.atk(x) >= this.state.lp[1])))
        return -1;
      return 875 + Math.min(100, this.clearValue()) / 5;
    }
    if (c.code === C.art) return this.fieldSendSafe() && this.hasSearchValue(c, 70) ?
      (has(this.hand, C.scout) || has(this.ownScales, C.scout) ? 775 : 856) : -1;
    if (c.code === C.duality) {
      if (!this.searchOkay || !this.fieldSendSafe() || this.mem.specialSummoned ||
          this.deck.length < 3 || this.mem.demise && !this.hasSearchValue(c)) return -1;
      const plan = this.pendulumPlan();
      const lethal = plan.length > 0 && this.beforeBattle && !this.mem.demise &&
        this.battleDamage([...this.attackers(), ...plan], this.foes) >= this.state.lp[1];
      const existingLethal = this.beforeBattle && this.battleDamage(this.attackers(), this.foes) >= this.state.lp[1];
      if (plan.length >= 2 || this.pendulumTributeValue(plan) >= 75 || lethal || existingLethal) return -1;
      return this.state.phase === MAIN1 ? 815 : 760;
    }
    if (c.code === C.demise) return this.demisePriority(c);
    if (c.code === C.extravagance) {
      const faceDown = this.extra.filter(x => !face(x));
      if (!this.mem.main1Open || this.state.phase !== MAIN1 || !this.drawOkay || !this.fieldSendSafe() || faceDown.length < 3)
        return -1;
      const demise = this.hand.find(x => x.code === C.demise) ?? this.backrow.find(x => x.code === C.demise && !face(x));
      const offeredSets = this.p.choices?.filter(o => o.label === '覆盖魔法／陷阱') ?? [];
      const settable = Math.min(this.freeBackrow - Number(demise?.location === HAND),
        this.hand.filter(x => offeredSets.some(o => o.card && same(o.card, x) && this.setValue(x) > 0)).length);
      const demiseDraw = 3 - this.hand.length + Number(demise?.location === HAND) + Math.max(0, settable);
      const potDraw = faceDown.length >= 6 ? 2 : 1;
      const geniusRisk = this.geniusSetup() && faceDown.filter(x => x.code === C.genius).length === 1;
      if (demise && this.deck.length >= demiseDraw && !this.mem.specialSummoned &&
          this.pendulumTributeValue() < 75 && !this.beforeBattle &&
          (demiseDraw > potDraw || geniusRisk && settable > 0 && demiseDraw === potDraw)) return -1;
      return has(this.hand, C.demise) && this.hand.length <= 3 && potDraw === 1 ? -1 : 1100;
    }
    if (c.code === C.quasar || c.code === C.sifr) {
      const top = this.opposing;
      return top && !publicFieldEffectAlreadyNegated(top, this.state.cards) &&
        (c.code === C.quasar || top.location !== SZ) && assessPublicEffect(top, this.context).priority >= 60 ? 908 : -1;
    }
    if (c.code === C.zarc && c.location === MZ) return 900;
    if (c.code === C.utopic && c.location === MZ)
      return this.specialOkay && this.extra.some(x => !face(x) && (type(x) & XYZ) && level(x) <= 9 && x.code !== C.utopic) ? 730 : -1;
    if (catalog.has(c.code)) return this.fail(`uncovered effect ${c.code}/${description} in ${c.location}`);
    return this.fail(`uncovered activation ${c.code}/${description}`);
  }

  private geniusOwn(c: Card) {
    if (c.controller !== 0 || !face(c) || !onField(c) || c.code === C.genius) return -Infinity;
    if (c.code === C.vanity) return this.ours && this.ownScales.length === 2 ? 140 : -1;
    if (c.code === C.scout && this.mem.scoutUsed.has(slot(c))) return 120;
    if (c.location === MZ && compromise.has(c.code)) return 110;
    if (c.location === SZ && scaleCard(c)) return 80;
    return 65 - this.keep(c);
  }

  private setValue(c: Card) {
    if (!this.freeBackrow || c.code === C.demise && !this.mem.demise) return -1;
    const emptyEdges = [0, 4].filter(n => !this.backrow.some(x => x.sequence === n)).length;
    const toReserve = new Set(this.hand.filter(x => pendulum(x) && this.canPlaceScale(x)).map(scale)).size;
    if (!this.mem.demise && this.freeBackrow <= Math.min(toReserve, emptyEdges)) return -1;
    if (traps.has(c.code)) {
      if (!this.mem.demise && c.code === C.barrier && has(this.backrow, c.code) && this.freeBackrow <= 2) return -1;
      const score = c.code === C.drain && this.state.lp[0] > 1000 ? 96 : c.code === C.strike && this.state.lp[0] > 1500 ? 87 :
        c.code === C.compulsory ? 84 : c.code === C.barrier ? 83 : c.code === C.vanity ? 80 : c.code === C.revolution ? 62 : 72;
      return 520 + score - Number(has(this.backrow, c.code)) * 78;
    }
    // Leave Demise's remaining draws accessible and keep removal/search off the board until it is useful.
    if (this.mem.demise) return 553 + Number(c.code === C.saqlifice) * 10;
    const holdingDemise = this.hand.some(x => x.code === C.demise) ||
      this.backrow.some(x => x.code === C.demise && !face(x));
    const canShrink = holdingDemise && this.drawOkay && !this.mem.specialSummoned && this.fieldSendSafe() &&
      (!this.beforeBattle || this.attackers().length === 0 && !this.hand.some(x => compromise.has(x.code)));
    return canShrink && this.freeBackrow > 1 && c.location === HAND ? 506 : -1;
  }

  private normalValue(c: Card) {
    const guard = guardNormalSummon(c.code, level(c), qliMonsters.has(c.code));
    if (guard !== undefined) return guard;
    return this.normalDevelopment(c) - Number(this.mem.taxes.has(DRAW_HAND_TRAPS.purulia)) * 130;
  }

  private normalDevelopment(c: Card) {
    if (c.code === C.scout) return this.scoutLethal(true) ? 1050 : -1;
    if (!qliMonsters.has(c.code)) return this.fail(`unexpected Normal Summon card ${c.code}`);
    const plan = this.tributePlan(c);
    const upgrade = this.upgrade(c, plan);
    if (!compromise.has(c.code)) return plan && (upgrade > 0 || c.code === C.monolith && !this.field.length) ? 640 + Math.max(0, upgrade) : -1;
    if (upgrade > 0) return 665 + upgrade;
    if (this.freeMain <= 0) return plan && this.mem.demise ? 630 : -1;
    const needBody = !this.field.length || this.mem.demise || has(this.hand, C.saqlifice) ||
      this.beforeBattle && this.attackValue(c) > 0 || this.field.length < 3;
    const neededScale = this.canPlaceScale(c) && this.ownScales.length === 1 &&
      scale(c) !== scale(this.ownScales[0]) && !this.hand.some(x => !same(c, x) && pendulum(x) && scale(x) === scale(c));
    const keepEffect = (c.code === C.stealth || c.code === C.shell || c.code === C.disk) &&
      this.hand.some(x => !same(c, x) && (x.code === C.carrier || x.code === C.helix)) && !this.drain;
    const boardAttack = this.drain ? printedAtk(c) / 95 : 0;
    return needBody ? 654 + boardAttack - Number(neededScale) * (this.field.length ? 140 : 0) -
      Number(keepEffect) * 45 + Number(c.code === C.helix || c.code === C.carrier) * 10 : -1;
  }

  private geniusArrowRoom(materials: Card[]) {
    return Math.max(0, ...[5, 6].filter(seq => !this.state.cards.some(x => x.location === MZ &&
      x.sequence === (x.controller === 0 ? seq : 11 - seq) && !materials.some(y => same(x, y))))
      .map(seq => (seq === 5 ? [0, 2] : [2, 4]).filter(n => !this.field.some(x =>
        x.sequence === n && !materials.some(y => same(x, y)))).length));
  }

  private geniusSetup() {
    const accessible = [...this.ownScales, ...this.hand];
    return accessible.some(x => scale(x) === 9) && accessible.some(x => scale(x) === 1);
  }

  private controlValue(c: Card, consume: Card[] = []) {
    const removal = this.removal(c, 'return');
    if (removal <= 0) return -1000;
    const bodies = this.attackers().filter(x => !consume.some(y => same(x, y)));
    if (consume.length) bodies.push({ code: C.skybase, controller: 0, location: MZ, sequence: 7, position: 1,
      level: specs[C.skybase][0], attack: specs[C.skybase][1] });
    const taken = { ...c, controller: 0, sequence: 8 };
    const foes = this.foes.filter(x => !same(x, c));
    const before = this.beforeBattle ? this.battleDamage(this.attackers(), this.foes) : 0;
    const after = this.beforeBattle ? this.battleDamage(face(c) && attacking(c) ? [...bodies, taken] : bodies, foes) : 0;
    const link = this.specialOkay && machine(c) && this.extra.some(x => x.code === C.genius && !face(x)) &&
      this.field.some(x => machine(x) && face(x) && !consume.some(y => same(x, y)) && ![C.genius, C.towers, C.skybase].some(y => y === x.code));
    const release = this.canNormal && this.hand.some(x => compromise.has(x.code) || x.code === C.scout);
    const chains = this.ours ? 0 : this.chains.some(x => x.owner === 1 && !x.disabled && x.location === MZ && x.sequence === c.sequence) ? 40 : 0;
    return removal * (link || release ? 0.9 : 0.45) + (after - before) / 30 + Number(after >= this.state.lp[1]) * 550 +
      Number(link) * 80 + Number(release) * 22 + chains;
  }

  private extraPlan(c: Card): { score: number; materials?: Card[] } {
    if (!this.specialOkay) return { score: -1 };
    if (c.code === C.genius) {
      if (has(this.field, C.genius)) return { score: -1 };
      const bodies = this.field.filter(x => face(x) && machine(x) && !this.equipped(x) &&
        x.code !== C.towers && x.code !== C.skybase && Boolean(type(x) & MONSTER));
      const materials = ranked(bodies, x => -this.keep(x) + Number(pendulum(x)) * 30).slice(0, 2).map(x => x.item);
      if (materials.length !== 2) return { score: -1 };
      const scales = this.ownScales.map(scale);
      const setup = this.geniusSetup();
      const recovery = materials.filter(pendulum).length + this.extra.filter(x => face(x) && qliMonsters.has(x.code)).length;
      const lethal = this.beforeBattle && this.battleDamage(this.attackers(), this.foes) >= this.state.lp[1];
      const route = !this.mem.pendulumUsed && setup && recovery >= 2 && this.geniusArrowRoom(materials) >= 2 &&
        (scales.length < 2 || scales[0] !== scales[1]) && !lethal;
      const tax = this.summonTax(EXTRA);
      // Recovering the Link materials from the Extra Deck is a separate summon event.
      const recoveryTax = this.summonTax(EXTRA);
      return { score: route && tax + recoveryTax <= 1 ? 850 :
        this.enemy.some(x => x.code === C.drain && live(x)) && !lethal && tax <= 1 ? 752 - tax * 140 : -1, materials };
    }
    if (c.code === C.chimeratech) {
      const available = [...this.field, ...this.foes].filter(x => face(x));
      const cyberDragon = (x: Card) => x.code === 70095154 || x.alias === 70095154;
      const valid = available.filter(x => cyberDragon(x) ||
        machine(x) && !pendulum(x) && publicMonsterTargetable(x, this.context));
      const groups = valid.filter(cyberDragon).flatMap(r =>
        valid.filter(x => !same(r, x) && machine(x) && (r.controller === 1 || x.controller === 1))
          .map(x => [r, x]));
      const group = ranked(groups, xs => xs.reduce((s, x) => s + (x.controller ? this.removal(x, 'send', false) : -this.keep(x)), 0))[0];
      return group && group.score >= 0 ? { score: 800 + group.score, materials: group.item } : { score: -1 };
    }
    if (c.code === C.zarc || c.code === C.quasar || c.code === C.sifr || c.code === C.utopic) return { score: -1 };
    return this.fail(`uncovered inherent summon ${c.code}`);
  }

  private choose(o: Choice, reason: string, materials?: Card[]) {
    const c = o.card && this.detail(o.card);
    if (c) {
      const label = this.isPendulumCommand(o) ? '灵摆召唤' : this.isScaleCommand(o) ? '灵摆发动' : o.label;
      this.mem.action = { card: c, label, description: desc(o), materials };
      this.mem.hintedCard = undefined;
      if (label === '灵摆召唤') this.mem.pendulumUsed = true;
      if (this.p.opcode === 11) {
        this.mem.main1Open = false;
        if (label === '通常召唤' || label === '覆盖怪兽') {
          this.mem.tributeGroup = [];
          if (this.mem.normalUsed && this.backrow.some(x => x.code === C.fort && live(x))) this.mem.fortUsed = true;
        }
      }
      if (label === '攻击') this.mem.battle = { attacker: c };
    } else {
      if (this.p.opcode !== 16) this.mem.action = undefined;
    }
    return this.emit({ value: o.value }, reason, c?.code);
  }

  private isPendulumCommand(o: Choice) {
    return o.label === '灵摆召唤' || o.label === '特殊召唤' && !!o.card && scaleCard(this.detail(o.card));
  }

  private isScaleCommand(o: Choice) {
    return o.label === '灵摆发动' || o.label === '发动' && !!o.card &&
      o.card.location === HAND && pendulum(o.card) && (desc(o) === 1160 || desc(o) === 0);
  }

  private command() {
    const p = this.p, choices = this.options(true);
    const labels = p.opcode === 16 ? ['连锁发动', '不连锁／继续'] : p.opcode === 10 ? ['攻击', '发动', '进入主要阶段 2', '结束回合'] :
      ['发动', '灵摆发动', '通常召唤', '特殊召唤', '灵摆召唤', '覆盖怪兽', '覆盖魔法／陷阱', '改变表示形式',
        '进入战斗阶段', '结束回合', '洗切手牌'];
    if (choices.some(x => !labels.includes(x.label))) return this.fail('unrecognized native command');
    const forced = choices.filter(x => x.card?.forced);
    if (p.forced && !forced.length) return this.fail('mandatory chain has no forced candidate');
    const plans = new Map<Choice, Card[]>();
    const order = ranked(forced.length ? forced : choices, o => {
      if (!o.card) {
        if (!['不连锁／继续', '进入主要阶段 2', '进入战斗阶段', '结束回合', '洗切手牌'].includes(o.label))
          return this.fail(`missing card for ${o.label}`);
        return -Infinity;
      }
      const c = this.detail(o.card);
      if (o.label === '攻击') return this.attackValue(c);
      if (o.label === '改变表示形式') {
        if (!face(c)) return c.code !== C.scout && this.position(c) === 1 ? 630 : -1;
        if (attacking(c)) return -1;
        return this.position(c) === 1 && this.beforeBattle && this.attackValue(c) > 0 ? 632 : -1;
      }
      if (this.isPendulumCommand(o)) {
        const plan = this.pendulumPlan();
        if (!plan.length) return -1;
        const value = this.beforeBattle && this.battleDamage([...plan, ...this.attackers()], this.foes) >= this.state.lp[1] ? 1010 :
          plan.length >= 2 ? 806 : 718;
        const enablingTribute = this.canNormal && this.hand.some(x => [C.stealth, C.shell, C.disk].some(code => code === x.code));
        plans.set(o, plan);
        return value + Number(enablingTribute) * 7 + Math.max(0, Math.min(145, this.pendulumTributeValue(plan))) -
          (value === 1010 ? 0 : this.summonTax(...plan.map(c => c.location)) * 125);
      }
      if (o.label === '特殊召唤') {
        if (c.location !== EXTRA) return this.fail(`uncovered inherent summon location ${c.location}`);
        const plan = this.extraPlan(c);
        if (plan.materials) plans.set(o, plan.materials);
        return plan.score;
      }
      if (o.label === '通常召唤') return this.normalValue(c);
      if (o.label === '覆盖怪兽') return c.code !== C.scout && !this.field.length && defense(c) >= 1700 && this.foes.some(x => this.atk(x) >= 2000)
        ? 550 : -1;
      if (o.label === '覆盖魔法／陷阱') {
        if (!catalog.has(c.code)) return this.fail(`uncovered set card ${c.code}`);
        return this.setValue(c);
      }
      if (o.label === '发动' || o.label === '连锁发动' || o.label === '灵摆发动') return this.activation(c, desc(o));
      return this.fail(`unexpected card command ${o.label}`);
    });
    const top = order[0];
    if (top.score > 0 || forced.length) return this.choose(top.item,
      `${top.item.label} ${top.item.card?.code} (priority ${Math.round(top.score)})`, plans.get(top.item));
    if (p.opcode === 10) {
      const required = publicRequiredAttack(choices, o => o.card ? this.attackValue(this.detail(o.card)) : -Infinity);
      if (required) return this.choose(required, 'take the mandatory attack with the best public outcome');
    }
    const battle = choices.find(x => x.label === '进入战斗阶段');
    if (battle && this.beforeBattle && (this.attackers().some(x => this.attackValue(x) > 0) ||
        this.backrow.some(x => x.code === C.demise && !face(x)) || this.hand.some(x => x.code === C.demise)))
      return this.choose(battle, 'take the battle window before committing Main Phase 2 resources');
    const exit = choices.find(x => ['不连锁／继续', '进入主要阶段 2', '结束回合'].includes(x.label)) ?? battle;
    if (!exit) return this.fail('no legal command transition');
    return this.choose(exit, p.opcode === 16 ? 'hold interaction for the next legal window' : 'advance the native phase');
  }

  private options(commands = false) {
    const choices = this.p.choices;
    if (!choices?.length || choices.some(o => !Number.isInteger(o.value) || (!commands && o.value < 0)) ||
        new Set(choices.map(o => o.value)).size !== choices.length) return this.fail('malformed native choices');
    return choices;
  }

  private option() {
    const options = this.options(), offered = options.map(optionId);
    if (offered.some(n => !natural(n))) return this.fail('malformed option descriptions');
    const action = this.mem.action;
    if (offered.every(n => TYPES.some(([code]) => code === n))) {
      if (this.source !== C.barrier && action?.card.code !== C.barrier) return this.fail('uncovered type selection');
      const scores = this.barrierScores();
      const choice = ranked(options, o => scores.get(optionId(o))!)[0].item;
      return this.emit({ value: choice.value }, 'declare the Extra Deck type supported by public summon evidence', C.barrier);
    }
    if (offered.every(n => [id(C.extravagance), id(C.extravagance, 1)].includes(n))) {
      const copies = this.extra.filter(c => c.code === C.genius && !face(c)).length;
      const available = this.extra.filter(c => !face(c)).length;
      const bodies = this.field.filter(machine).length + this.hand.filter(c => machine(c) && qliMonsters.has(c.code)).length +
        this.extra.filter(c => face(c) && qliMonsters.has(c.code)).length;
      const geniusOnly = copies > 0 && (this.field.filter(machine).length >= 2 || this.geniusSetup() && bodies >= 2) &&
        available - copies < 6;
      const pick = options.find(o => optionId(o) === id(C.extravagance, geniusOnly ? 0 : 1)) ?? options[0];
      return this.emit({ value: pick.value }, 'balance Extravagance draw against remaining useful Extra Deck cards', C.extravagance);
    }
    if (offered.every(n => n === 80 || n === 81)) {
      const shouldBattle = this.attackers().some(c => this.attackValue(c) > 0);
      const choice = options.find(o => optionId(o) === (shouldBattle ? 80 : 81)) ?? options[0];
      return this.emit({ value: choice.value }, 'advance from a skipped Main Phase according to the available attacks');
    }
    if (action && ['通常召唤', '覆盖怪兽'].includes(action.label)) {
      const c = action.card;
      const procedure = compromise.has(c.code) && offered.some(n => n === id(c.code)) &&
        offered.every(n => n === 1 || n === id(c.code));
      if (procedure) {
        const wantsTribute = this.upgrade(c) > 0 || this.freeMain === 0;
        const choice = options.find(o => optionId(o) === (wantsTribute ? 1 : id(c.code))) ?? options[0];
        return this.emit({ value: choice.value }, optionId(choice) === 1 ?
          'use the native Tribute Summon procedure' : 'use the Qliphort no-Tribute procedure', c.code);
      }
      if (offered.every(n => n === 1 || n === id(C.fort))) {
        const choice = options.find(o => optionId(o) === 1) ?? options[0];
        if (optionId(choice) === id(C.fort)) this.mem.fortUsed = true;
        return this.emit({ value: choice.value }, 'use the available Qliphort Normal Summon allowance', c.code);
      }
    }
    return this.fail(`uncovered option descriptions ${offered.join(', ')}`);
  }

  private confirmation() {
    const description = this.p.description, attacker = this.attacker;
    if (!natural(description)) return this.fail('missing confirmation description');
    if ((description === 30 || description === 31) && attacker?.controller === 0) {
      const damage = this.mem.demise ? 0 : this.atk(attacker);
      const target = best(this.foes, x => this.battleTarget(attacker, x));
      const yes = description === 30 ? this.attackValue(attacker) > 0 : damage >= this.state.lp[1] || damage > 0 && 100 + damage / 18 >= target;
      return this.emit({ value: Number(yes) }, 'compare damage and removal after the native battle replay');
    }
    if (description === 90 && this.mem.action && ['通常召唤', '覆盖怪兽'].includes(this.mem.action.label)) {
      const c = this.mem.action.card, wantsTribute = this.upgrade(c) > 0 || this.freeMain === 0;
      return this.emit({ value: Number(!wantsTribute) }, 'choose whether the native summon can omit an optional tribute', c.code);
    }
    if ((description === 94 || description === id(C.reqliate)) && this.mem.action?.card.code === C.reqliate)
      return this.emit({ value: Number(!this.ours || !this.mem.summon?.cards.some(x => x.controller === 0)) },
        'apply Reqliate to the current summon window', C.reqliate);
    if (description === id(C.utopic, 1)) return this.emit({ value: Number(this.extra.some(x => x.code !== C.utopic && type(x) & XYZ)) },
      'resolve any further eligible Number summon', C.utopic);
    return this.fail(`uncovered confirmation ${description}`);
  }

  private tribute(cards: Card[], min: number, max: number) {
    if (min < 1 || max < 1 || max > 5 || cards.some(c => c.location !== MZ || (c.tribute !== undefined && (!natural(c.tribute) || c.tribute < 1))))
      return this.fail('malformed or unowned Tribute Summon');
    const indices = this.tributeGroup(cards, min, max, c => c.tribute ?? 1);
    if (!indices) return this.fail('native tribute values cannot satisfy the summon');
    this.mem.tributeGroup = indices.map(i => cards[i]);
    return this.emit({ indices }, 'choose a legal tribute group using release triggers and Saqlifice');
  }

  private equipValue(c: Card) {
    if (c.controller === 1) return -100 - this.keep(c);
    const tribute = this.hand.some(x => [C.stealth, C.shell, C.disk].some(code => code === x.code)) && this.canNormal;
    const threshold = this.foes.some(x => this.power(x) >= this.atk(c) && this.power(x) < this.atk(c) + 300);
    return 100 + (this.equipped(c) ? -100 : 0) + Number(tribute && (c.code === C.helix || c.code === C.carrier)) * 70 +
      Number(threshold) * 45 + this.atk(c) / 100;
  }

  private materialValue(c: Card) {
    const materials = this.mem.action?.materials;
    const planned = materials?.some(x => same(x, c)) ?? false;
    if (this.source === C.chimeratech || this.source === C.genius) {
      if (c.location !== MZ && this.source === C.genius) return -Infinity;
      return 200 + Number(planned) * 200 + (c.controller === 1 ? this.removal(c, 'send', false) : -this.keep(c));
    }
    if (c.controller !== 0) return c.location === MZ ? 100 + this.keep(c) : -Infinity;
    return 100 + Number(planned) * 200 - this.keep(c);
  }

  private selectScore(c: Card) {
    const source = this.source, hint = this.hint, resolved = this.resolving;
    const ourEffect = resolved?.owner !== 1 && (resolved?.owner === 0 ||
      this.chains.at(-1)?.owner !== 1 && this.mem.action?.card.controller !== 1);
    if (ourEffect) {
      if (source === C.scout || source === C.art || source === C.duality ||
          (source === C.saqlifice || source === C.genius) && (hint === H.hand || c.location === DECK)) {
        return c.controller === 0 && c.location === DECK ? this.searchValue(c, source) : -Infinity;
      }
      if (source === C.saqlifice && c.location === MZ) return this.equipValue(c);
      if (source === C.stealth && onField(c) || source === C.carrier && c.location === MZ) return this.offeredRemoval(c, 'return');
      if (source === C.helix && c.location === SZ) return this.offeredRemoval(c, 'destroy');
      if (source === C.compulsory && c.location === MZ) return this.compulsoryTarget(c, true);
      if (source === C.skybase && c.location === MZ) return this.controlValue(c);
      if (source === C.disk && c.location === DECK && hint === H.special)
        return c.code !== C.scout && compromise.has(c.code) ? 100 + this.pendulumValue(c) + Number(c.code === C.helix || c.code === C.carrier) * 25 :
          c.code === C.monolith ? 80 : -20;
      if (source === C.genius && hint === H.own && c.controller === 0 && onField(c))
        return face(c) && c.code !== C.genius ? this.geniusOwn(c) : -100 - this.keep(c);
      if (source === C.genius && hint === H.opponent && c.controller === 1 && onField(c)) return this.offeredRemoval(c, 'return');
      if (source === C.sifr && onField(c)) return this.offeredRemoval(c, 'destroy');
      if (source === C.utopic && hint === H.special && c.location === EXTRA) return 80 + this.atk(c) / 50;
    }
    if ([H.fusion, H.synchro, H.xyz, H.link, H.release, H.tribute].some(n => n === hint) ||
        (source === C.chimeratech || source === C.genius) && this.mem.action?.materials && hint === 0)
      return hint === H.release || hint === H.tribute ? -this.tributeCost(c) : this.materialValue(c);
    if ([H.discard, H.grave, H.detach, H.detachFrom, H.replace].some(n => n === hint))
      return c.controller === 1 ? this.keep(c) : -this.keep(c);
    if (hint === H.destroy || hint === H.banish || hint === H.bounce || hint === H.deck || hint === H.control) {
      const mode = hint === H.destroy ? 'destroy' : hint === H.banish ? 'banish' : 'return';
      return onField(c) && c.controller === 1 ? this.removal(c, mode, false) : -this.keep(c);
    }
    if ([H.summon, H.special, H.set, H.hand, H.confirm, H.field, H.position, H.own, H.opponent, H.target, H.select, H.negate, H.operate, H.fieldFirst].some(n => n === hint))
      return c.controller === 0 ? this.keep(c) : onField(c) ? 55 + Math.max(0, this.removal(c, 'return', false)) : 10;
    return -Infinity;
  }

  private cards() {
    const p = this.p, toggle = p.opcode === 26;
    if (!p.cards || !natural(p.min) || !natural(p.max) || (p.opcode !== 20 && p.max < p.min) || toggle && !p.selected)
      return this.fail('malformed native card selection');
    const cards = p.cards.map(c => this.detail(c)), selected = (p.selected ?? []).map(c => this.detail(c));
    if (p.opcode === 20) return this.tribute(cards, p.min, p.max);
    const pend = this.mem.action?.label === '灵摆召唤' && (this.hint === 0 || this.hint === H.special ||
      [...cards, ...selected].every(c => c.controller === 0 && (c.location === HAND || c.location === EXTRA)));
    if (pend && [...cards, ...selected].some(c => c.controller !== 0 || c.location !== HAND && c.location !== EXTRA || !pendulum(c)))
      return this.fail('native Pendulum candidates do not match the committed summon');
    if (!pend && this.hint === H.fieldFirst && p.cancelable && !this.foes.some(c => face(c)) &&
        (this.resolving?.owner === 1 || this.chains.at(-1)?.owner === 1))
      return this.emit({ cancel: true }, 'open the explicitly offered non-field selection');
    const plan = this.mem.action?.materials;
    const unique = (c: Card) => !selected.some(x => same(x, c));
    const attacker = this.attacker;
    const battleTarget = this.hint === H.attack && attacker?.controller === 0 &&
      isBattleAttackTargetPrompt(this.ours, inBattle(this.state.phase), this.mem.chains.size, p.min, p.max,
        cards.map(c => ({ ...c, sequence: c.sequence ?? 0 })));
    const group = pend ? this.pendulumGroup(cards.filter(unique), selected, p.min, p.max) : [];
    if (pend && this.mem.action) this.mem.action.materials = [...selected, ...group];
    const considered = pend ? group.map(item => ({ item, index: cards.indexOf(item) })) :
      ranked(cards, c => !unique(c) ? -Infinity : battleTarget ? this.battleTarget(attacker, c) : this.selectScore(c))
        .filter(x => Number.isFinite(x.score));
    const wanted = pend ? selected.length + considered.length :
      plan && [H.link, H.fusion].some(n => n === this.hint) && this.source === C.genius ? plan.length : p.min;
    if (toggle && (selected.length > p.max || selected.length && !pend && selected.some(c => !Number.isFinite(this.selectScore(c)))))
      return this.fail('invalid committed toggle selection');
    if (toggle && p.finishable && selected.length >= Math.max(p.min, wanted) && (selected.length > 0 || p.min === 0))
      return this.emit({ cancel: true }, 'confirm the completed native card selection');
    const count = toggle ? 1 : Math.max(p.min, wanted);
    const picks = considered.slice(0, count);
    if (picks.length !== count || count > 63 || !toggle && count > p.max ||
        count === 0 && cards.length > 0 && !pend && !cards.some(c => Number.isFinite(this.selectScore(c))))
      return this.fail(`no covered legal selection among ${cards.map(c => `${c.code}@${slot(c)}`).join(',')}`);
    if (pend && !count) return this.fail('no strategically legal Pendulum candidate');
    if (this.hint === H.attack && this.mem.battle && picks[0]) this.mem.battle.defender = picks[0].item;
    if (this.hint === H.release || this.hint === H.tribute) this.mem.tributeGroup = picks.map(x => x.item);
    return this.emit({ indices: picks.map(x => x.index) }, pend ? 'Pendulum Summon into legal linked and Main Monster zones' :
      `select cards for native hint ${this.hint}`, picks[0]?.item.code);
  }

  private places() {
    const p = this.p, places = p.places, n = p.count;
    if (!natural(n) || !places || places.length < Math.max(1, n) || places.some(z => ![0, 1].includes(z.controller) ||
        !natural(z.sequence) || z.sequence >= (z.location === MZ ? 7 : z.location === SZ ? 8 : 0)))
      return this.fail('malformed native zone mask');
    const action = this.mem.action;
    const settingScale = action?.label === '灵摆发动';
    const placingGenius = action?.card.code === C.genius && action.label === '特殊召唤';
    const score = (z: PublicTarget) => {
      if (p.opcode === 24) {
        const lockedScale = scaleSlot(z) && (z.controller === 1 ? this.enemyScales : this.ownScales).length > 0;
        return (z.controller === 1 ? 100 : 0) + (z.location === MZ ? 30 : 0) + Number(lockedScale) * 40;
      }
      const side = z.controller === 0 ? 200 : 0;
      if (z.location === SZ) {
        if (z.controller === 0 && !this.safeSpellZone(z.sequence)) return -1000;
        if (settingScale) return side + (scaleSlot(z) ? (z.sequence === 0 ? 60 : 59) : 0);
        if (action?.card.code === C.fort && z.sequence === 5) return side + 50;
        return side + ([0, 15, 16, 14, 1, 2, 0, 0][z.sequence]);
      }
      if (placingGenius) return side + (z.sequence >= 5 ? 50 +
        (z.sequence === 5 ? [0, 2] : [2, 4]).filter(n => !this.field.some(c => c.sequence === n)).length : 5);
      const genius = this.field.find(c => c.code === C.genius && face(c) && [5, 6].includes(c.sequence ?? -1));
      if (action?.label === '灵摆召唤' && action.materials && action.materials.length >= 2 && genius &&
          (genius.sequence === 5 ? [0, 2] : [2, 4]).includes(z.sequence)) return side + 40;
      const keepLinked = action?.label === '灵摆召唤' && !this.field.some(c => c.sequence === 5 || c.sequence === 6);
      return side + ([13, 17, 11, 16, 12, keepLinked ? 30 : 1, keepLinked ? 29 : 0][z.sequence]);
    };
    return this.emit({ indices: ranked(places, score).slice(0, Math.max(1, n)).map(o => o.index) },
      settingScale ? 'place the Pendulum Scale in an open edge zone' : 'choose legal zones that preserve scale and Extra Deck access');
  }

  private sum() {
    const p = this.p, cards = p.cards, mandatory = p.mandatory;
    if (!cards || !mandatory || !natural(p.target) || p.target < 1 || !natural(p.min) || !natural(p.max) ||
        (p.mode !== 0 && p.mode !== 1) || p.mode === 0 && p.max !== 0 && p.max < p.min || mandatory.length > 63)
      return this.fail('malformed native sum selection');
    const target = p.target, greater = p.mode === 1, max = Math.min(63 - mandatory.length, greater || !p.max ? cards.length : p.max);
    type Group = { indices: number[]; total: number; floor: number; least: number; cost: number };
    let groups = new Map<string, Group>([['0', { indices: [], total: 0, floor: 0, least: Infinity, cost: 0 }]]);
    for (const [i, c] of [...mandatory, ...cards].map(x => this.detail(x)).entries()) {
      const fixed = i < mandatory.length;
      if (!natural(c.parameter) || c.parameter > 0xffffffff) return this.fail('missing native sum contribution');
      const scalar = (c.parameter & 0x80000000) !== 0;
      const low = scalar ? c.parameter & 0x7fffffff : c.parameter & 0xffff;
      const high = scalar ? low : c.parameter >>> 16;
      if (!fixed && !low && !high) continue;
      const values = greater ? [Math.max(low, high)] : [low, high].filter(n => n > 0);
      if (!values.length || values.some(n => !n)) return this.fail('invalid native sum contribution');
      const next = fixed ? new Map<string, Group>() : new Map(groups);
      for (const g of groups.values()) {
        if (!fixed && g.indices.length >= max) continue;
        for (const value of values) {
          const minimum = greater && low && high ? Math.min(low, high) : value;
          const total = g.total + value, floor = g.floor + minimum, least = Math.min(minimum, g.least);
          if (greater ? floor - least >= target : total > target) continue;
          const indices = fixed ? g.indices : [...g.indices, i - mandatory.length];
          const cost = g.cost + (fixed ? 0 : 100 + this.keep(c));
          const key = `${indices.length}:${total}:${greater ? `${floor}:${least}` : 0}`;
          if (cost < (next.get(key)?.cost ?? Infinity)) next.set(key, { indices, total, floor, least, cost });
        }
      }
      groups = next;
      if (i + 1 === mandatory.length && !greater && p.min === 0 && [...groups.values()].some(g => g.total === target))
        return this.emit({ indices: [] }, 'pay the native sum with mandatory materials');
    }
    const legal = [...groups.values()].filter(g => greater ? g.total >= target : g.total === target && g.indices.length >= p.min!);
    const bestGroup = ranked(legal, g => -g.cost)[0]?.item;
    if (!bestGroup) return this.fail('no legal native sum group');
    return this.emit({ indices: bestGroup.indices }, 'pay the required native material sum');
  }

  private announceFlags() {
    const p = this.p, n = p.count, choices = this.options();
    if (!natural(n) || !n || choices.length < n || choices.some(c => c.value === 0 || c.value > 0x80000000 || (c.value & (c.value - 1)) !== 0))
      return this.fail('malformed native flag declaration');
    const attribute = p.opcode === 141;
    const key = attribute ? 'attribute' : 'race';
    const score = (o: Choice) => this.foes.filter(c => face(c) && c[key] === o.value).length * 35 -
      this.field.filter(c => face(c) && (c[key] ?? (qliMonsters.has(c.code) ? attribute ? EARTH : MACHINE : 0)) === o.value).length * 22;
    return this.emit({ indices: ranked(choices, score).slice(0, n).map(x => x.index) }, 'declare flags from public field composition');
  }

  private announceNumber() {
    const choices = this.options();
    if (choices.some(o => !natural(Number(o.label)))) return this.fail('malformed native number label');
    const revealed = this.state.cards.filter(c => c.controller === 1 && c.code && [MZ, GY, BANISHED].includes(c.location));
    const score = (o: Choice) => {
      const n = Number(o.label);
      const count = revealed.filter(c => level(c) === n && !(type(c) & (FUSION | SYNCHRO | XYZ | LINK))).length;
      return (this.source === 58577036 ? count * 46 : count * 8) + (n === 4 ? 15 : n === 6 || n === 8 ? 6 : 0);
    };
    return this.emit({ value: ranked(choices, score)[0].item.value }, 'declare the most likely public level or offered number');
  }

  private announceCard() {
    const filters = this.p.filters;
    if (!Array.isArray(filters) || filters.some(n => !natural(n) || n > 0xffffffff))
      return this.fail('malformed native card declaration program');
    const seen = new Map<number, Card>();
    for (const c of [...this.printed, ...this.p.announceCards ?? []]) {
      if (!c.code) continue;
      const previous = seen.get(c.code);
      seen.set(c.code, previous ? { ...c, ...previous } : c);
    }
    for (const code of [...this.list.main, ...this.list.extra, ...catalog]) if (!seen.has(code))
      seen.set(code, { code, controller: 0, location: DECK });
    const legal = [...seen.values()].filter(c => this.declarable(c, filters));
    const target = this.opposing?.card ?? this.chains.filter(e => e.owner === 1).at(-1)?.card;
    const frequency = new Map<number, number>();
    for (const c of this.state.cards.filter(c => c.controller === 1 && c.code))
      frequency.set(c.code, (frequency.get(c.code) ?? 0) + 1);
    const score = (c: Card) => {
      const code = artworkCode(c.code);
      const ours = this.list.main.filter(x => x === code).length;
      return Number(code === target) * 200 + (frequency.get(code) ?? 0) * 40 - ours * 14 +
        Number(code === this.source) * -20 + Number(this.foes.some(x => x.code === code)) * 15;
    };
    const chosen = ranked(legal, score)[0]?.item;
    if (!chosen) return this.fail('native card declaration has no known legal identity');
    return this.emit({ value: chosen.code }, 'declare a physical card ID that satisfies the native filter', artworkCode(chosen.code));
  }

  private declarable(c: Card, filters: number[]) {
    const code = artworkCode(c.code), ctype = type({ ...c, code });
    if (c.alias && c.code !== 78734254 && c.code !== 13857930 || ctype & TOKEN) return false;
    if (!filters.length) return true;
    const stack: number[] = [];
    for (const word of filters) {
      const op = word | 0;
      if (op >= 0x40000000 && op <= 0x40000005) {
        if (stack.length < 2) return this.fail('native declaration binary operator underflow');
        const b = stack.pop()!, a = stack.pop()!;
        if (op === 0x40000003 && (!b || a === -2147483648 && b === -1)) return false;
        stack.push([() => (a + b) | 0, () => (a - b) | 0, () => Math.imul(a, b), () => (a / b) | 0,
          () => Number(!!a && !!b), () => Number(!!a || !!b)][op - 0x40000000]());
      } else if (op === 0x40000006 || op === 0x40000007 || op >= 0x40000100 && op <= 0x40000104) {
        if (!stack.length) return this.fail('native declaration unary operator underflow');
        const n = stack.pop()!;
        switch (op) {
          case 0x40000006: stack.push(-n | 0); break;
          case 0x40000007: stack.push(Number(!n)); break;
          case 0x40000100: stack.push(Number(n === c.code)); break;
          case 0x40000101: {
            let sets = BigInt.asUintN(64, BigInt(c.setcode ?? (qliMonsters.has(code) ||
              [C.saqlifice, C.reqliate, C.fort].some(x => x === code) ? '170' : '0')));
            let found = false;
            for (; sets; sets >>= 16n) {
              const set = Number(sets & 0xffffn);
              if ((set & 0xfff) === (n & 0xfff) && (set & n & 0xf000) === (n & 0xf000)) found = true;
            }
            stack.push(Number(found));
            break;
          }
          case 0x40000102: stack.push(Number(Boolean(n & ctype))); break;
          case 0x40000103: stack.push(Number(Boolean(n & (c.race ?? (machine({ ...c, code }) ? MACHINE : 0))))); break;
          case 0x40000104: stack.push(Number(Boolean(n & (c.attribute ?? (qliMonsters.has(code) ? EARTH : 0))))); break;
        }
      } else if ((word & 0xffff0000) === 0x40000000) return this.fail(`unknown native declaration operator ${word}`);
      else stack.push(op);
    }
    if (stack.length !== 1) return this.fail('native declaration program must leave one result');
    return stack[0] !== 0;
  }

  answer(): Decision {
    const p = this.p;
    if (p.retry) return this.fail('native RETRY');
    if (p.player !== undefined && p.player !== 0) return this.fail('invalid prompt player');
    switch (p.opcode) {
      case 10: case 11: case 16: return this.command();
      case 12: {
        const code = this.source;
        const offered = p.description === undefined ? p.card?.description : p.description;
        if (!natural(code) || !code || p.code !== undefined && !natural(p.code) ||
            offered !== undefined && !natural(offered)) return this.fail('missing or malformed optional effect context');
        const card = this.confirmationCard(code, offered ?? 0);
        // A sole optional trigger uses the core's prompt text instead of the card's effect ID.
        const releaseTrigger = (card.code === C.helix || card.code === C.carrier) &&
          (card.location === EXTRA || card.location === GY);
        const summonTrigger = card.location === MZ &&
          (card.code === C.stealth || card.code === C.disk || card.code === C.alias || card.code === C.genius);
        const description = (offered === undefined || offered === 221) && (releaseTrigger || summonTrigger) ?
          id(card.code, 1) : offered ?? 0;
        return this.activation(card, description) > 0 ?
          this.choose({ value: 1, label: '发动', card, descriptionId: description }, 'accept the available Qliphort effect') :
          this.emit({ value: 0 }, 'decline an unprofitable optional effect', card.code);
      }
      case 13: return this.confirmation();
      case 14: return this.option();
      case 15: case 20: case 26: return this.cards();
      case 18: case 24: return this.places();
      case 19: {
        if (!natural(p.code) || p.code === 0) return this.fail('missing incoming monster ID');
        const options = this.options();
        if (options.some(x => ![1, 2, 4, 8].includes(x.value))) return this.fail('malformed battle position mask');
        const incoming = this.hand.find(c => c.code === p.code) ?? this.extra.find(c => c.code === p.code) ??
          this.field.find(c => c.code === p.code) ?? { code: p.code, location: MZ, controller: 0 };
        const desired = this.position(incoming);
        const choice = [desired, desired === 1 ? 4 : 1, 8, 2].find(n => options.some(o => o.value === n));
        if (choice === undefined) return this.fail('no offered monster position');
        return this.emit({ value: choice }, 'choose the incoming monster position using expected battle strength', incoming.code);
      }
      case 21: case 25: {
        if (!p.cards?.length || p.cards.length > 64) return this.fail('malformed native ordering');
        const order = ranked(p.cards, c => p.opcode === 25 ? 0 : c.code === C.stealth ? -100 :
          c.code === C.saqlifice ? 30 : c.code === C.helix || c.code === C.carrier ? 20 : 10);
        return this.emit({ indices: order.map(x => x.index) }, p.opcode === 21 ?
          'place Stealth at the top of the simultaneous trigger chain' : 'preserve native candidate order');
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
        if (remaining) return this.fail('insufficient legal counters');
        return this.emit({ counts }, 'pay the counter requirement from the least valuable cards');
      }
      case 23: return this.sum();
      case 132:
        if (!this.options().some(o => o.value === 2)) return this.fail('malformed rock-paper-scissors options');
        return this.emit({ value: 2 }, 'choose scissors');
      case 140: case 141: return this.announceFlags();
      case 142: return this.announceCard();
      case 143: return this.announceNumber();
      default: return this.fail('unsupported native prompt');
    }
  }
}
