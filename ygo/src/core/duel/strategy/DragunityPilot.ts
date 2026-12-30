import { CardPolicy } from './SharedCardPolicy.ts';
import { hasLinkSummonZone, planLinkMaterials } from './SharedLinkMaterials.ts';
import { guardNormalSummon, isBattleAttackTargetPrompt } from './SharedPilotGuardrails.ts';
import { artworkCode, artworkDeck, artworkDescription, artworkMessages, artworkView } from './SharedArtwork.ts';
import {
  assessPublicEffect, publicActivationNegationProtected, publicEffectClearsBackrow, publicEffectClearsBoard,
  publicEffectSpecialSummons, publicFieldEffectAlreadyNegated, publicMonsterTargetable, publicNegationTargetValue,
  publicProtocolProtection, publicSelectionDetails, PublicConfirmedSelection, PublicNamedNegation,
  type PublicCard, type PublicEffect, type PublicTarget,
} from './SharedPublicEffects.ts';
import {
  publicBattleAttackValue, publicBattlePosition, publicFieldRemovalValue, publicGraveRemovalValue, publicRequiredAttack,
  type RemovalMode,
} from './SharedOpponentEvaluation.ts';
import {
  DRAW_HAND_TRAPS, drawHandTrapScore, isDrawTax, calledEffectTarget, calledRevivalTargetInstance, drawInterruptionCounterTarget, standardHandTrapScore, type UtilityFrame,
} from './SharedUtilityPolicy.ts';

export const DRAGUNITY = {
  // Original AI_Dragunity main deck
  stardustAssault: 61257789,
  mystletainn: 876330,
  assaultBeast: 3431737,
  dux: 28183605,
  phalanx: 59755122,
  assaultTeleport: 29863101,
  consonance: 39701395,
  upstart: 70368879,
  dragonsMirror: 71490127,
  terraforming: 73628505,
  foolish: 81439173,
  mst: 5318639,
  tenki: 57103969,
  divineLance: 60004971,
  dragonRavine: 62265044,
  mirrorForce: 44095762,
  starlightRoad: 58120309,
  dPrison: 70342110,
  assaultMode: 80280737, // 爆裂模式
  // Original AI_Dragunity extra deck
  fiveHeaded: 99267150,
  crystalWing: 50954680,
  scrapDragon: 76774528,
  stardust: 44508094,
  gaeDearg: 34116027,
  vajrayana: 21249921, // 龙骑兵团骑士-雷枪龙骑士
  // Modern Dragunity main & extra
  remus: 26577155,
  legatus: 89172051,
  senatus: 92868896,
  couse: 29253591,
  armaGram: 53184342,
  pilumBearer: 71645463, // 龙骑兵团-持枪神
  glow: 25845518,        // 龙骑兵团赤热辉
  whirlwind: 89450409,   // 疾风之龙骑兵团
  oubliette: 51849216,   // 龙骑兵团虚梦狱
  babyRoc: 14983497,     // 霞之谷的幼怪鸟
  tempest: 89399912,     // 岚征龙-飙龙
  romulus: 11969228,     // 始枪龙骑士
  hieraticSeal: 24361622,// 天球之圣刻印
  georgius: 70522875,    // 龙骑兵团支配者-乔治
  luin: 12496261,        // 祭杖龙骑士
  barcha: 25682811,      // 长枪龙骑士
  savage: 27548199,      // 装弹枪管狞猛龙
  warLance: 34528176,    // 战枪龙骑士
  areadbhair: 88234821,  // 毒枪龙骑士
  ascalon: 48891960,     // 屠枪龙骑士
  atum: 27337596,        // 圣刻龙王-阿图姆龙王
  // Bystial & generic synchro / handtraps
  magnamhut: 33854624,
  druiswurm: 6637331,
  saronir: 60242223,
  lubellion: 32731036,
  regained: 34090915,
  brandedBeast: 32756828,
  disPater: 27572350,
  baronne: 84815190,
  ash: 14558127,
  maxx: 23434538,
  veiler: 97268402,
  imperm: 10045474,
  called: 24224830,
  duster: 18144506,
  lightningStorm: 14532163,
  droplet: 24299458,
  monsterReborn: 83764718,
} as const;

const C = DRAGUNITY;
const DECK = 1, HAND = 2, MZ = 4, SZ = 8, GY = 16, BANISHED = 32, EXTRA = 64;
const MONSTER = 0x1, SPELL = 0x2, TRAP = 0x4, FUSION = 0x40, TUNER = 0x1000, SYNCHRO = 0x2000, TOKEN = 0x4000, XYZ = 0x800000, LINK = 0x4000000;
const EXTRA_TYPES = FUSION | SYNCHRO | XYZ | LINK;
const WIND = 0x8, LIGHT = 0x10, DARK = 0x20, FIRE = 0x4, EARTH = 0x1;
const WARRIOR = 0x1, SPELLCASTER = 0x2, WINGED_BEAST = 0x200, BEAST_WARRIOR = 0x8000, DRAGON = 0x2000;
const MAIN1 = 4, BATTLE_START = 8, BATTLE_STEP = 16, DAMAGE = 32, DAMAGE_CAL = 64, BATTLE = 128, MAIN2 = 256, END = 512;

const H = {
  release: 500, discard: 501, destroy: 502, banish: 503, grave: 504, bounce: 505,
  hand: 506, deck: 507, special: 509, synchro: 512, xyz: 513, link: 533, faceup: 514, equip: 518, control: 520, replace: 521, toField: 527, attack: 549,
};
const L = {
  activate: '发动', chain: '连锁发动', pass: '不连锁／继续', normal: '通常召唤', special: '特殊召唤',
  repos: '改变表示形式', setMonster: '覆盖怪兽', setSpell: '覆盖魔法／陷阱', attack: '攻击',
  battle: '进入战斗阶段', main2: '进入主要阶段 2', end: '结束回合', shuffle: '洗切手牌',
};

type Card = PublicCard & {
  alias?: number; renamed?: boolean; defense?: number; baseAttack?: number; description?: number;
  link?: number; linkMarker?: number; tribute?: number; parameter?: number; available?: number;
  direct?: boolean; forced?: boolean; setcode?: number | string; counters?: Record<string, number>;
  equipTarget?: PublicTarget | null;
};
type Choice = { label: string; value: number; card?: Card | null; descriptionId?: number };
type Prompt = {
  opcode: number; player?: number; retry?: boolean; description?: number; code?: number; card?: Card;
  choices?: Choice[]; cards?: Card[]; selected?: Card[]; mandatory?: Card[]; places?: PublicTarget[];
  hint?: number | string; timing?: number[]; min?: number; max?: number; count?: number; counterType?: number;
  mode?: number; target?: number; forced?: boolean; finishable?: boolean; cancelable?: boolean;
  filters?: number[]; announceCards?: Card[];
};
type State = {
  turn: number; turnPlayer: number; phase: number; lp: number[]; cards: Card[]; prompt?: Prompt;
  fault?: string | null; counts?: Record<string, number>[];
};
type Deck = { main: readonly number[]; extra: readonly number[] };
type Message = { opcode: number; raw: string; index?: number };
type Answer = { value: number } | { indices: number[] } | { counts: number[] } | { cancel: true };
type Decision = { answer: Answer; reason: string };
type Intent = {
  card: Card; label: string; effect: number; target?: Card; preferredTarget?: Card;
  counterTarget?: string; materials?: Card[];
};
type Chain = PublicEffect & { intent?: Intent; sourceMoved?: boolean; impermColumn?: number };
type MonsterStats = readonly [level: number, attack: number, defense: number, flags?: number, attribute?: number, race?: number];

export const DRAGUNITY_MONSTERS: Readonly<Partial<Record<number, MonsterStats>>> = {
  [C.stardustAssault]: [10, 3000, 2500, 0, WIND, DRAGON],
  [C.mystletainn]: [6, 2100, 1500, 0, WIND, DRAGON],
  [C.assaultBeast]: [4, 1900, 1200, 0, EARTH, BEAST_WARRIOR],
  [C.dux]: [4, 1500, 1000, 0, WIND, WINGED_BEAST],
  [C.phalanx]: [2, 500, 1100, TUNER, WIND, DRAGON],
  [C.remus]: [2, 800, 800, TUNER, WIND, DRAGON],
  [C.legatus]: [4, 1800, 1200, 0, WIND, WINGED_BEAST],
  [C.senatus]: [4, 1800, 600, 0, WIND, WINGED_BEAST],
  [C.couse]: [2, 1000, 200, TUNER, WIND, DRAGON],
  [C.armaGram]: [10, 2900, 2200, 0, WIND, DRAGON],
  [C.pilumBearer]: [4, 1200, 1000, 0, WIND, WINGED_BEAST],
  [C.babyRoc]: [2, 400, 600, TUNER, WIND, WINGED_BEAST],
  [C.tempest]: [7, 2400, 2200, 0, WIND, DRAGON],
  [C.fiveHeaded]: [12, 5000, 5000, FUSION, DARK, DRAGON],
  [C.crystalWing]: [8, 3000, 2500, SYNCHRO, WIND, DRAGON],
  [C.scrapDragon]: [8, 2800, 2000, SYNCHRO, EARTH, DRAGON],
  [C.stardust]: [8, 2500, 2000, SYNCHRO, WIND, DRAGON],
  [C.gaeDearg]: [6, 2400, 800, SYNCHRO, WIND, DRAGON],
  [C.vajrayana]: [6, 1900, 1200, SYNCHRO, WIND, DRAGON],
  [C.romulus]: [2, 1200, 0, LINK, WIND, DRAGON],
  [C.hieraticSeal]: [2, 0, 0, LINK, LIGHT, DRAGON],
  [C.georgius]: [4, 2400, 0, LINK, WIND, DRAGON],
  [C.luin]: [6, 1200, 1900, SYNCHRO, WIND, DRAGON],
  [C.barcha]: [8, 2000, 1200, SYNCHRO, WIND, DRAGON],
  [C.savage]: [8, 3000, 2500, SYNCHRO, DARK, DRAGON],
  [C.warLance]: [8, 2900, 2200, SYNCHRO, WIND, DRAGON],
  [C.areadbhair]: [10, 3300, 3200, SYNCHRO, WIND, DRAGON],
  [C.ascalon]: [10, 3300, 3200, SYNCHRO, WIND, DRAGON],
  [C.atum]: [6, 2400, 2100, XYZ, LIGHT, DRAGON],
  [C.magnamhut]: [6, 2500, 2000, 0, DARK, DRAGON],
  [C.druiswurm]: [6, 2500, 2000, 0, DARK, DRAGON],
  [C.saronir]: [6, 2500, 2000, 0, DARK, DRAGON],
  [C.lubellion]: [8, 2500, 3000, 0, LIGHT, DRAGON],
  [C.disPater]: [10, 3500, 3500, SYNCHRO, DARK, DRAGON],
  [C.baronne]: [10, 3000, 2400, SYNCHRO, WIND, WARRIOR],
  [C.ash]: [3, 0, 1800, TUNER, FIRE, 16],
  [C.maxx]: [2, 500, 200, 0, EARTH, 2048],
  [C.veiler]: [1, 0, 1800, TUNER, LIGHT, SPELLCASTER],
};

const DRAGUNITY_SET = new Set<number>([
  C.mystletainn, C.dux, C.phalanx, C.remus, C.legatus, C.senatus, C.couse, C.armaGram, C.pilumBearer,
  C.divineLance, C.glow, C.whirlwind, C.oubliette,
  C.gaeDearg, C.vajrayana, C.romulus, C.georgius, C.luin, C.barcha, C.warLance, C.areadbhair, C.ascalon,
]);
const DRAGUNITY_TUNERS = new Set<number>([C.phalanx, C.couse, C.remus]);
const EQUIP_JUMP_TUNERS = new Set<number>([C.phalanx, C.couse]);
const DRAGUNITY_WINGED = new Set<number>([C.dux, C.legatus, C.senatus, C.pilumBearer]);
const DRAGUNITY_SYNCHROS = new Set<number>([C.vajrayana, C.gaeDearg, C.luin, C.barcha, C.warLance, C.areadbhair, C.ascalon]);
const BYSTIAL_MONSTERS = new Set<number>([C.magnamhut, C.druiswurm, C.saronir, C.lubellion]);
const BOSS_MONSTERS = new Set<number>([
  C.stardustAssault, C.crystalWing, C.stardust, C.scrapDragon, C.fiveHeaded,
  C.savage, C.areadbhair, C.ascalon, C.warLance, C.baronne, C.disPater, C.georgius, C.hieraticSeal, C.armaGram,
]);
const SPELL_CODES = new Set<number>([
  C.assaultTeleport, C.consonance, C.upstart, C.dragonsMirror, C.terraforming, C.foolish,
  C.mst, C.tenki, C.divineLance, C.dragonRavine, C.glow, C.whirlwind, C.regained,
  C.called, C.duster, C.lightningStorm, C.droplet, C.monsterReborn,
]);
const TRAP_CODES = new Set<number>([
  C.mirrorForce, C.starlightRoad, C.dPrison, C.assaultMode, C.oubliette, C.brandedBeast, C.imperm,
]);

const id = (code: number, offset: number) => code * 16 + offset;
const integer = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0;
const validId = (v: unknown): v is number => integer(v) && v > 0 && v <= 0x0fffffff;
const stats = (code: number): MonsterStats | undefined => DRAGUNITY_MONSTERS[code];
const type = (c: Card) => c.type ?? (stats(c.code) ? MONSTER | (stats(c.code)?.[3] ?? 0) : SPELL_CODES.has(c.code) ? SPELL : TRAP_CODES.has(c.code) ? TRAP : 0);
const isMonster = (c: Card) => Boolean(type(c) & MONSTER);
const isSpell = (c: Card) => Boolean(type(c) & SPELL);
const isTrap = (c: Card) => Boolean(type(c) & TRAP);
const isTuner = (c: Card) => Boolean(type(c) & TUNER) || DRAGUNITY_TUNERS.has(c.code) || c.code === C.babyRoc || c.code === C.ash || c.code === C.veiler;
const isSynchro = (c: Card) => Boolean(type(c) & SYNCHRO);
const isLink = (c: Card) => Boolean(type(c) & LINK);
const isExtra = (c: Card) => Boolean(type(c) & EXTRA_TYPES);
const level = (c: Card) => c.level ?? stats(c.code)?.[0] ?? 0;
const atk = (c: Card) => c.attack ?? stats(c.code)?.[1] ?? 0;
const def = (c: Card) => c.defense ?? stats(c.code)?.[2] ?? 0;
const attribute = (c: Card) => c.attribute ?? stats(c.code)?.[4] ?? 0;
const race = (c: Card) => c.race ?? stats(c.code)?.[5] ?? 0;
const isDragon = (c: Card) => Boolean(race(c) & DRAGON);
const isWingedBeast = (c: Card) => Boolean(race(c) & WINGED_BEAST);
const isDragunity = (c: Card) => DRAGUNITY_SET.has(c.code);
const faceup = (c: Card) => Boolean((c.position ?? 0) & 5);
const attackPosition = (c: Card) => Boolean((c.position ?? 0) & 3);
const defensePosition = (c: Card) => Boolean((c.position ?? 0) & 12);
const same = (a?: { controller?: number; location?: number; sequence?: number }, b?: { controller?: number; location?: number; sequence?: number }) =>
  Boolean(a && b && a.controller === b.controller && a.location === b.location && a.sequence === b.sequence);
const keyOf = (c: { controller?: number; location?: number; sequence?: number }) => `${c.controller ?? 0}:${c.location ?? 0}:${c.sequence ?? 0}`;
const toTarget = (c: { controller?: number; location?: number; sequence?: number }): PublicTarget => ({
  controller: c.controller ?? 0, location: c.location ?? 0, sequence: c.sequence ?? 0,
});
const live = (c: Card) => !((c.status ?? 0) & 1);
const projected = (code: number, location = HAND, controller = 0, sequence = 0): Card => ({
  code, controller, location, sequence, type: type({ code, controller, location, sequence }),
});
const hasSet = (c: Card, target: number) => {
  const raw = typeof c.setcode === 'string' ? BigInt(c.setcode) : BigInt(c.setcode ?? 0);
  for (let i = 0; i < 4; i++) {
    const part = Number((raw >> BigInt(i * 16)) & 0xffffn);
    if (part === target || (part & 0xfff) === target) return true;
  }
  return false;
};

function ranked<T>(items: readonly T[], score: (item: T, index: number) => number) {
  return items.map((item, index) => ({ item, index, score: score(item, index) }))
    .sort((a, b) => b.score - a.score || a.index - b.index);
}

function readU32(bytes: Uint8Array, offset: number) {
  return (bytes[offset] | (bytes[offset + 1] << 8) | (bytes[offset + 2] << 16) | (bytes[offset + 3] << 24)) >>> 0;
}
function hexBytes(hex: string) {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}

function effectOf(c: Card, descriptionId: number, chainWindow: boolean): number {
  const code = c.code;
  if (code === C.dragonRavine) {
    if (c.location === HAND) return 0; // Activate field spell
    if (descriptionId === id(C.dragonRavine, 1)) return 1; // Search lv4- Dragunity
    if (descriptionId === id(C.dragonRavine, 2)) return 2; // Foolish dragon
    return 3; // Combined / unspecified on-field activation (will choose in opcode 14 or resolve)
  }
  if (code === C.vajrayana) {
    // On-field Main Phase ignition (not chain/trigger) is ALWAYS eff 2 (send equip to double ATK)!
    if (!chainWindow && c.location === MZ) return 2;
    if (descriptionId === id(C.vajrayana, 1)) return 2;
    return 1; // Equip Dragunity tuner on synchro summon
  }
  if (code === C.remus) return c.location === HAND ? 1 : 2;
  if (code === C.legatus) return c.location === HAND ? 1 : 2;
  if (code === C.glow) return c.location === GY ? 2 : 1;
  if (code === C.armaGram) return c.location === MZ ? (chainWindow ? 3 : 2) : 1;
  if (code === C.luin) return c.location === GY ? 2 : 1;
  if (code === C.senatus) return descriptionId === 96 ? 2 : 1;
  if (code === C.warLance) return c.location === SZ ? 2 : 1;
  if (code === C.romulus) return descriptionId === id(C.romulus, 1) ? 2 : 1;
  if (code === C.hieraticSeal) return c.location === GY ? 2 : 1;
  if (code === C.lubellion) return c.location === HAND ? 1 : 2;
  if (code === C.disPater) {
    if (descriptionId === id(C.disPater, 0)) return 2;
    if (descriptionId === id(C.disPater, 1)) return 3;
    return chainWindow ? 0 : 1;
  }
  if (code === C.baronne) {
    if (descriptionId === id(C.baronne, 0)) return 1;
    if (descriptionId === id(C.baronne, 1)) return 2;
    if (descriptionId === id(C.baronne, 2)) return 3;
    return chainWindow ? 2 : 1;
  }
  if (code === C.stardustAssault) {
    if (c.location === GY) return 2;
    return 1;
  }
  if (code === C.stardust) return c.location === GY ? 2 : 1;
  if (code === C.magnamhut) return c.location === HAND ? 1 : 2;
  if (code === C.crystalWing) {
    if (descriptionId === id(C.crystalWing, 0)) return 1;
    if (descriptionId === id(C.crystalWing, 1) || descriptionId === 221 || c.forced) return 2;
    return chainWindow ? 1 : 2;
  }
  if (code === C.savage) {
    if (descriptionId === id(C.savage, 0) || descriptionId === 221 || !descriptionId) return 1;
    if (descriptionId === id(C.savage, 1)) return 3;
    return chainWindow ? 3 : 1;
  }
  if (code === C.areadbhair) {
    if (descriptionId === id(C.areadbhair, 0)) return 1;
    if (descriptionId === id(C.areadbhair, 1) || descriptionId === id(C.areadbhair, 2)) return 2;
    return chainWindow ? 1 : 2;
  }
  if (code === C.georgius) {
    if (descriptionId === id(C.georgius, 0)) return 1;
    if (descriptionId === id(C.georgius, 1)) return 3;
    return chainWindow ? 3 : 1;
  }
  if (code === C.regained) return descriptionId === id(C.regained, 1) ? 2 : 1;
  if (code === C.brandedBeast) return descriptionId === id(C.brandedBeast, 1) ? 2 : 1;
  return 1;
}

class Memory {
  turn = -1;
  phase = 0;
  processed = 0;
  chains = new Map<number, Chain>();
  resolving?: number;
  building?: number;
  pending?: Intent;
  procedure?: Intent;
  battle?: { attacker: PublicTarget; defender?: PublicTarget };
  battleLoss?: PublicTarget;
  choosingAttack = false;
  equips = new Map<string, PublicTarget>();
  senatusReplacement?: Card;
  hint = 0;
  hintedCard = 0;
  used = new Set<string>();
  enemyUsed = new Set<string>();
  attacked = new Set<string>();
  readonly taxes = new Map<number, number>();
  readonly impermColumns = new Set<number>();
  private readonly setImperms = new Set<string>();
  private readonly handImperms = new Set<string>();
  maxxSelf = false;
  dragonLocked = false;
  baronneNegateUsed = new Set<string>();
  ascalonTargetsUsed = new Set<string>();
  lastEquipJumpKey = '';
  consecutiveEquipJumps = 0;
  ravineUsedCount = 0;
  confirmed = new PublicConfirmedSelection();
  named = new PublicNamedNegation();
  trace: Array<{ turn: number; phase: number; opcode: number; reason: string; code?: number }> = [];

  private newTurn(nextTurn: number) {
    this.turn = nextTurn;
    this.used.clear();
    this.enemyUsed.clear();
    this.attacked.clear();
    this.taxes.clear();
    this.impermColumns.clear();
    this.handImperms.clear();
    this.maxxSelf = false;
    this.dragonLocked = false;
    this.ascalonTargetsUsed.clear();
    this.lastEquipJumpKey = '';
    this.consecutiveEquipJumps = 0;
    this.ravineUsedCount = 0;
    this.hint = 0;
    this.hintedCard = 0;
    this.chains.clear();
    this.resolving = this.building = undefined;
    this.pending = undefined;
    this.procedure = undefined;
    this.battle = undefined;
    this.choosingAttack = false;
    this.battleLoss = undefined;
    this.senatusReplacement = undefined;
  }

  observe(state: State, history: readonly Message[]) {
    if (this.processed > history.length || this.turn > state.turn) {
      throw new Error('Dragunity native history regressed');
    }
    const incoming = history.slice(this.processed);
    if (this.turn === -1) this.newTurn(state.turn - incoming.filter(x => x.opcode === 40).length);
    this.phase = state.phase;

    for (const msg of artworkMessages(incoming)) {
      const raw = hexBytes(msg.raw);
      const view = new DataView(raw.buffer);
      const zone = (i: number): PublicTarget => ({ controller: raw[i], location: raw[i + 1], sequence: raw[i + 2] });
      const code = () => artworkCode(view.getUint32(1, true) & 0x7fffffff);
      this.confirmed.observe(msg.opcode, raw);

      if (msg.opcode === 2 && raw.length >= 7) {
        if (raw[1] === 3 && raw[2] === 0) this.hint = view.getUint32(3, true);
        if (raw[1] === 10) this.hintedCard = artworkCode(readU32(raw, 3));
        if (raw[1] === 11 && this.resolving !== undefined) {
          const link = this.chains.get(this.resolving);
          const mask = readU32(raw, 3);
          if (link?.card === C.imperm && !link.disabled)
            for (let sequence = 0; sequence < 5; sequence++)
              if (mask === 1 << (sequence + 8)) link.impermColumn = link.owner === 0 ? sequence : 4 - sequence;
        }
      } else if (msg.opcode === 40) {
        this.newTurn(this.turn + 1);
      } else if (msg.opcode === 41) {
        this.hint = 0;
        this.pending = undefined;
        this.procedure = undefined;
        this.battle = undefined;
        this.choosingAttack = false;
        this.battleLoss = undefined;
      } else if (msg.opcode === 61 || msg.opcode === 63 || msg.opcode === 65) {
        this.procedure = undefined;
        this.hint = 0;
      } else if ((msg.opcode === 53 || msg.opcode === 54) && raw.length >= 9 &&
          code() === C.imperm && raw[6] === SZ && (raw[8] & 10)) {
        this.setImperms.add(keyOf(zone(5)));
      } else if (msg.opcode === 70 && raw.length >= 17) {
        const card = code(), owner = raw[9], location = raw[6], sequence = raw[7], index = raw[16];
        const description = artworkDescription(view.getUint32(12, true));
        const intent = owner === 0 && this.pending?.card.code === card ? this.pending : undefined;
        if (intent) this.pending = undefined;
        this.building = index;
        this.hintedCard = 0;
        const effect = intent?.effect ?? effectOf(projected(card, location, owner, sequence), description, true);
        const origin = { controller: owner, location, sequence };
        const spell = raw[10] === SZ ? zone(9) : origin;
        const wasSet = card === C.imperm &&
          (this.setImperms.delete(keyOf(spell)) || this.setImperms.delete(keyOf(origin)));
        const fromHand = card === C.imperm && this.handImperms.delete(keyOf(spell));
        const impermColumn = wasSet && !fromHand && intent?.card.location !== HAND &&
          spell.location === SZ && spell.sequence < 5
          ? (owner === 0 ? spell.sequence : 4 - spell.sequence) : undefined;
        this.chains.set(index, {
          key: String(index), card, effect, description, owner, location, sequence, intent, impermColumn,
          counterTarget: intent?.counterTarget,
          targets: intent?.target ? [toTarget(intent.target)] : undefined,
        });
        const usedSet = owner === 0 ? this.used : this.enemyUsed;
        if (card !== C.magnamhut || effect !== 2) {
          usedSet.add(`${card}:${effect}`);
          usedSet.add(`${card}:${effect}:${owner === 0 ? keyOf(origin) : location}`);
        }
        if (owner === 0) {
          if ((card === C.phalanx || card === C.couse) && location === SZ) {
            const k = keyOf(origin);
            if (this.lastEquipJumpKey === k) this.consecutiveEquipJumps++;
            else {
              this.lastEquipJumpKey = k;
              this.consecutiveEquipJumps = 1;
            }
          } else {
            this.lastEquipJumpKey = '';
            this.consecutiveEquipJumps = 0;
          }
          if (card === C.dragonRavine && location === SZ && effect !== 0) {
            this.ravineUsedCount++;
          }
          if (card === C.dragonRavine && location === HAND) {
            // New field spell activated from hand resets current field's effect availability
            this.ravineUsedCount = 0;
          }
          if (card === C.baronne && effect === 2) {
            this.baronneNegateUsed.add(keyOf(origin));
          }
        }
      } else if (msg.opcode === 71 && this.building === raw[1]) {
        this.building = undefined;
      } else if (msg.opcode === 72 || msg.opcode === 73 || msg.opcode === 75 || msg.opcode === 76) {
        this.building = undefined;
        const link = this.chains.get(raw[1]);
        if (link) {
          if (msg.opcode === 72) this.resolving = raw[1];
          if (msg.opcode === 73) {
            this.resolving = undefined;
            link.resolved = true;
            if (!link.disabled) {
              if (link.impermColumn !== undefined) this.impermColumns.add(link.impermColumn);
              if (link.card === C.magnamhut && link.effect === 2)
                (link.owner === 0 ? this.used : this.enemyUsed).add(`${C.magnamhut}:2`);
              if (link.owner === 1 && isDrawTax(link.card))
                this.taxes.set(link.card, (this.taxes.get(link.card) ?? 0) + 1);
              if (link.owner === 0 && link.card === C.maxx) this.maxxSelf = true;
              if (link.owner === 0 && (link.card === C.remus && link.location === GY ||
                  link.card === C.senatus && link.effect === 1 || link.card === C.whirlwind)) this.dragonLocked = true;
              if (link.card === C.called && link.intent?.target) {
                this.named.observeBanish(C.called, link.intent.target.code, GY, this.turn);
              }
            }
          }
          if (msg.opcode === 75 || msg.opcode === 76) link.disabled = true;
        }
      } else if (msg.opcode === 74) {
        this.chains.clear();
        this.resolving = this.building = undefined;
        this.pending = undefined;
        this.hint = 0;
        this.hintedCard = 0;
        this.senatusReplacement = undefined;
      } else if (msg.opcode === 83 && raw.length >= 2 && this.resolving === undefined) {
        const link = [...this.chains.values()].at(-1);
        const targets = Array.from({ length: raw[1] }, (_, i) => zone(2 + i * 4));
        if (link && raw.length === 2 + raw[1] * 4) link.targets = targets;
      } else if (msg.opcode === 93 && raw.length === 9) {
        this.equips.set(keyOf(zone(1)), zone(5));
      } else if (msg.opcode === 95 && raw.length === 5) {
        this.equips.delete(keyOf(zone(1)));
      } else if (msg.opcode === 50 && raw.length === 17) {
        const from = zone(5), to = zone(9);
        if (code() === C.imperm) {
          const wasSet = this.setImperms.delete(keyOf(from)) || from.location === SZ && !!(raw[8] & 10);
          this.handImperms.delete(keyOf(from));
          if (to.location === SZ && (wasSet || raw[12] & 10)) this.setImperms.add(keyOf(to));
          if (from.location === HAND && to.location === SZ && (raw[12] & 5)) this.handImperms.add(keyOf(to));
        }
        if (from.location === MZ && (!same(from, to) || (raw[8] & 5) && (raw[12] & 10))) {
          for (const link of this.chains.values()) {
            if (link.card === code() && link.owner === from.controller &&
                link.location === from.location && link.sequence === from.sequence) link.sourceMoved = true;
          }
        }
        if (!same(from, to)) {
          const target = this.equips.get(keyOf(from));
          this.equips.delete(keyOf(from));
          if (target && to.location === SZ) this.equips.set(keyOf(to), target);
          for (const [slot, host] of this.equips) {
            if (!same(host, from)) continue;
            if (to.location === MZ) this.equips.set(slot, to);
            else this.equips.delete(slot);
          }
        }
      } else if (msg.opcode === 110 && raw.length >= 9) {
        const attacker = zone(1), defender = raw[6] ? zone(5) : undefined;
        this.battle = { attacker, defender };
        this.battleLoss = undefined;
        if (attacker.controller === 0) this.attacked.add(keyOf(attacker));
      } else if (msg.opcode === 111 && raw.length === 27) {
        this.battleLoss = raw[13] && raw[1] === 0 ? zone(1) :
          raw[26] && raw[14] === 0 ? zone(14) : undefined;
        this.battle = undefined;
        this.choosingAttack = false;
      } else if (msg.opcode === 112 || msg.opcode === 114) {
        this.battle = undefined;
        this.choosingAttack = false;
        this.battleLoss = undefined;
      } else if (msg.opcode === 113) {
        this.battle = undefined;
        this.choosingAttack = false;
      }
    }
    this.processed = history.length;
    if (!this.chains.size) this.hint = 0;
  }
}

class Engine {
  private readonly p: Prompt;
  private readonly hand: Card[];
  private readonly board: Card[];
  private readonly spells: Card[];
  private readonly gy: Card[];
  private readonly banished: Card[];
  private readonly extra: Card[];
  private readonly foes: Card[];
  private readonly enemyBackrow: Card[];
  private readonly enemyGy: Card[];
  private readonly enemyBanished: Card[];
  private readonly cards: Card[];
  private readonly chains: Chain[];

  constructor(
    private readonly s: State,
    private readonly printed: State,
    private readonly m: Memory,
    private readonly deck: Deck,
  ) {
    if (!s.prompt) throw new Error('missing native prompt');
    this.p = s.prompt;
    this.cards = s.cards;
    this.hand = this.cards.filter(c => c.controller === 0 && c.location === HAND);
    this.board = this.cards.filter(c => c.controller === 0 && c.location === MZ);
    this.spells = this.cards.filter(c => c.controller === 0 && c.location === SZ);
    this.gy = this.cards.filter(c => c.controller === 0 && c.location === GY);
    this.banished = this.cards.filter(c => c.controller === 0 && c.location === BANISHED);
    this.extra = this.cards.filter(c => c.controller === 0 && c.location === EXTRA);
    this.foes = this.cards.filter(c => c.controller === 1 && c.location === MZ);
    this.enemyBackrow = this.cards.filter(c => c.controller === 1 && c.location === SZ);
    this.enemyGy = this.cards.filter(c => c.controller === 1 && c.location === GY);
    this.enemyBanished = this.cards.filter(c => c.controller === 1 && c.location === BANISHED);
    this.chains = [...this.m.chains.entries()].sort((a, b) => a[0] - b[0]).map(([, c]) => c);
  }

  private get resolvingChain() { return this.m.resolving !== undefined ? this.m.chains.get(this.m.resolving) : undefined; }
  private get buildingChain() { return this.m.building !== undefined ? this.m.chains.get(this.m.building) : undefined; }
  private get intent() { return this.resolvingChain?.intent ?? this.m.pending ?? this.buildingChain?.intent ?? this.m.procedure; }
  private get source(): number {
    if (this.s.phase === END && this.p.opcode === 15 && this.hint === H.hand && this.m.hintedCard === C.magnamhut) {
      return C.magnamhut;
    }
    return this.resolvingChain?.card ?? this.m.pending?.card.code ?? this.buildingChain?.card ?? this.m.procedure?.card.code ?? this.p.card?.code ?? this.m.hintedCard;
  }
  private get hint() { return typeof this.p.hint === 'number' ? this.p.hint : this.m.hint; }
  private get myTurn() { return this.s.turnPlayer === 0; }
  private get canBattle() { return this.myTurn && this.s.turn > 1 && this.s.phase === MAIN1; }
  private get inBattle() { return this.s.phase >= BATTLE_START && this.s.phase <= BATTLE; }
  private get attacker(): Card | undefined {
    const a = this.m.battle?.attacker;
    return a ? this.cards.find(c => same(c, a)) : undefined;
  }
  private get enemyChain(): Chain | undefined {
    for (let i = this.chains.length - 1; i >= 0; i--) {
      if (this.chains[i].owner === 1 && !this.chains[i].disabled) return this.chains[i];
    }
    return undefined;
  }
  private get topChain(): Chain | undefined { return this.chains[this.chains.length - 1]; }

  private used(code: number, eff = 1) { return this.m.used.has(`${code}:${eff}`); }
  private countInDeck(code: number): number {
    const total = this.deck.main.filter(x => x === code).length + this.deck.extra.filter(x => x === code).length;
    const known = this.cards.filter(c => c.controller === 0 && c.code === code && c.location !== DECK).length;
    return Math.max(0, total - known);
  }
  private hasInZone(list: readonly Card[], code: number) { return list.some(c => c.code === code); }
  private hasGyTuner() { return this.gy.some(c => DRAGUNITY_TUNERS.has(c.code)); }
  private hasGyEquipTuner() { return this.gy.some(c => EQUIP_JUMP_TUNERS.has(c.code)); }
  private hasEquipTuner() { return this.spells.some(c => EQUIP_JUMP_TUNERS.has(c.code)); }
  private hasFaceupDragunity() { return this.board.some(c => faceup(c) && isDragunity(c)); }
  private hasRavineOnField() { return this.spells.some(c => c.code === C.dragonRavine && faceup(c)); }
  private hasStardustAssaultInDeck() { return this.countInDeck(C.stardustAssault) > 0; }
  private hasAssaultModeReady() {
    return (this.hasInZone(this.hand, C.assaultMode) || this.hasInZone(this.spells, C.assaultMode) ||
      (this.hasInZone(this.hand, C.assaultBeast) && this.countInDeck(C.assaultMode) > 0)) && this.hasStardustAssaultInDeck();
  }
  private hasTerminal() {
    return this.board.some(c => faceup(c) && live(c) && (
      c.code === C.stardustAssault || c.code === C.crystalWing || c.code === C.areadbhair ||
      c.code === C.savage || c.code === C.baronne || c.code === C.disPater || c.code === C.georgius ||
      c.code === C.hieraticSeal && ((c.sequence ?? 0) >= 5 || this.spells.some(x => x.code === C.oubliette))
    ));
  }
  private emptyMainMonsterZones() {
    return 5 - this.board.filter(c => (c.sequence ?? 0) < 5).length;
  }
  private emptySpellZones() {
    return 5 - this.spells.filter(c => (c.sequence ?? 0) < 5).length;
  }
  private hasLinkInGy() { return this.gy.some(c => isLink(c)); }

  private detail(raw: Card): Card {
    const found = this.cards.find(c => same(c, raw) && (!raw.code || c.code === raw.code));
    return found ? { ...found, ...raw, code: artworkCode(raw.code || found.code) } : { ...raw, code: artworkCode(raw.code) };
  }

  private fail(msg: string): never {
    throw new Error(`DragunityPilot protocol error (op=${this.p.opcode}): ${msg}`);
  }

  private emit(answer: Answer, reason: string, code?: number): Decision {
    this.m.trace.push({ turn: this.s.turn, phase: this.s.phase, opcode: this.p.opcode, reason, code });
    return { answer, reason };
  }

  private options(): Choice[] {
    if (!this.p.choices?.length) this.fail('empty native choices');
    return this.p.choices;
  }

  private publicContext() {
    return {
      enemyUsed: this.m.enemyUsed,
      chains: this.chains,
      turnPlayer: this.s.turnPlayer,
      phase: this.s.phase,
      cards: this.cards,
      lp: this.s.lp,
      plannedSpecialSummons: this.hasGyTuner() || this.hasEquipTuner() || this.hand.some(x => isDragunity(x)),
    };
  }

  private removalContext(mode: RemovalMode = 'destroy', targeted = true) {
    return {
      mode,
      targeted,
      cards: this.cards,
      chains: this.chains,
      enemyUsed: this.m.enemyUsed,
      turnPlayer: this.s.turnPlayer,
      phase: this.s.phase,
      lp: this.s.lp,
    };
  }

  private threat(c: Card, mode: RemovalMode = 'destroy', targeted = true): number {
    if (c.controller !== 1) return -200;
    if (c.location === MZ) {
      if (targeted && !publicMonsterTargetable(c, this.publicContext())) return -180;
      const base = publicFieldRemovalValue(c, this.m.enemyUsed, this.removalContext(mode, targeted));
      return base + (faceup(c) ? Math.min(80, Math.floor(atk(c) / 50)) : 20);
    }
    if (c.location === SZ) {
      if (faceup(c) && (isSpell(c) || isTrap(c))) return 150;
      return 115;
    }
    if (c.location === GY) return publicGraveRemovalValue(c, this.removalContext(mode, targeted));
    return 60;
  }

  private utilityFrame(): UtilityFrame {
    return {
      cards: this.cards,
      chains: this.chains,
      used: this.m.used,
      enemyUsed: this.m.enemyUsed,
      turnPlayer: this.s.turnPlayer,
      phase: this.s.phase,
      turn: this.s.turn,
      lp: this.s.lp,
      plannedSpecialSummons: this.hasGyTuner() || this.hasEquipTuner() || this.hand.some(x => isDragunity(x)),
    };
  }

  private ownChainAlreadyHandles(targetKey: string): boolean {
    return this.chains.some(c => c.owner === 0 && !c.disabled && c.counterTarget === targetKey);
  }

  private calledTarget(c: Card): Card | undefined {
    const top = this.topChain;
    if (!top || top.owner !== 1 || top.disabled || top.resolved || this.ownChainAlreadyHandles(top.key)) return;
    const description = top.description ?? 0;
    const offset = description - top.card * 16;
    const effect = offset >= 0 && offset < 16 ? offset : description === 0 || description === 221 ? 0 : top.effect;
    const frame = {
      ...this.utilityFrame(),
      cards: this.cards.map(card => card.type === undefined ? { ...card, type: type(card) } : card),
      chains: [...this.chains.slice(0, -1), { ...top, effect }],
    };
    const code = drawInterruptionCounterTarget(c, frame) ?? calledEffectTarget(c, frame);
    if (code !== undefined) {
      const copies = this.enemyGy.filter(x => x.code === code && isMonster(x));
      return copies.find(x => top.location === GY && top.sequence === x.sequence) ?? copies[0];
    }
    const revival = calledRevivalTargetInstance(c, frame);
    return revival && this.enemyGy.find(x => x.code === revival.code && same(x, revival));
  }

  private senatusEquipCost(c: Card): number {
    return EQUIP_JUMP_TUNERS.has(c.code) ? this.keepValue(c) - 140 : this.keepValue(c);
  }

  private isSenatusEquip(equip: Card, host: Card): boolean {
    return equip.location === SZ && isDragunity(equip) && same(equip.equipTarget ?? this.m.equips.get(keyOf(equip)), host);
  }

  private canReplaceWithSenatus(c: Card): boolean {
    const equip = ranked(this.cards.filter(x => this.isSenatusEquip(x, c)), x => -this.senatusEquipCost(x))[0]?.item;
    if (!equip) return false;
    const link = this.resolvingChain ?? this.topChain;
    const clearsMonsters = Boolean(link && publicEffectClearsBoard(link));
    const clearsSpells = Boolean(link && publicEffectClearsBackrow(link));
    const threatened = [...this.board, ...this.spells].filter(x => !same(x, equip) && faceup(x) && isDragunity(x) &&
      (link?.targets?.length ? link.targets.some(t => same(x, t)) :
        clearsMonsters || clearsSpells ? (x.location === MZ ? clearsMonsters : clearsSpells) :
          this.m.battleLoss ? same(x, this.m.battleLoss) : true));
    const savedValue = threatened.reduce((total, x) => total + this.keepValue(x), 0);
    return savedValue > this.senatusEquipCost(equip);
  }

  private negateScore(chain: Chain, mode: 'omni' | 'monster' | 'spell_trap' | 'destroy'): number {
    if (chain.owner !== 1 || chain.disabled) return -100;
    if (this.ownChainAlreadyHandles(chain.key)) return -100;
    if (publicActivationNegationProtected(chain, this.publicContext())) return -100;
    const assessed = assessPublicEffect(chain, this.publicContext());
    const prio = assessed.priority;
    if (mode === 'destroy') {
      const clears = publicEffectClearsBoard(chain) || publicEffectClearsBackrow(chain);
      return clears ? Math.max(prio * 3, 260) : (prio >= 40 ? prio * 3 : 130);
    }
    if (mode === 'monster') return prio >= 25 ? prio * 3 + 50 : (this.myTurn ? prio * 2 + 40 : prio * 2 + 20);
    if (mode === 'spell_trap') return prio >= 25 ? prio * 3 + 60 : prio * 2 + 30;
    return prio >= 25 ? prio * 3 + 50 : 120;
  }

  private keepValue(c: Card): number {
    if (c.location === MZ) {
      if (BOSS_MONSTERS.has(c.code)) return 900 + Math.floor(atk(c) / 10);
      if (c.code === C.vajrayana || c.code === C.gaeDearg || c.code === C.luin || c.code === C.barcha) return 420;
      if (c.code === C.romulus) return this.used(C.romulus, 1) ? 180 : 380;
      if (c.code === C.dux || c.code === C.senatus || c.code === C.legatus || c.code === C.pilumBearer) return 260;
      if (DRAGUNITY_TUNERS.has(c.code)) return 240;
      return 200 + Math.floor(atk(c) / 20);
    }
    if (c.location === SZ) {
      if (c.code === C.dragonRavine) return this.hasInZone(this.hand, C.dragonRavine) ? 80 : 320;
      if (c.code === C.regained || c.code === C.brandedBeast) return 380;
      if (c.code === C.oubliette || c.code === C.assaultMode || c.code === C.starlightRoad || c.code === C.mirrorForce || c.code === C.dPrison) return 340;
      if (c.code === C.tenki) return 30; // Spent continuous spell: ideal Scrap Dragon fodder!
      if (c.code === C.divineLance) return this.used(C.divineLance, 1) ? 50 : 280;
      if (EQUIP_JUMP_TUNERS.has(c.code)) return 300;
      return 120;
    }
    // Hand keep value
    if (c.code === C.phalanx) return this.hasGyTuner() ? 70 : 40; // Great discard fodder for Ravine!
    if (c.code === C.couse) return this.hasGyTuner() ? 80 : 45;
    if (c.code === C.babyRoc) return 10; // Wants to be discarded!
    if (c.code === C.saronir) return 55;
    if (c.code === C.remus) return this.used(C.remus, 1) ? 50 : 360;
    if (c.code === C.stardustAssault) return this.hasInZone(this.hand, C.assaultTeleport) ? 260 : 25;
    if (c.code === C.assaultTeleport) return this.hasInZone(this.hand, C.stardustAssault) ? 320 : 20;
    if (c.code === C.terraforming) {
      const canDoubleRavine = this.hasRavineOnField() && this.m.ravineUsedCount > 0 && this.countInDeck(C.dragonRavine) > 0 && this.hand.length >= 2;
      if (canDoubleRavine) return 315;
      return this.hasRavineOnField() || this.hasInZone(this.hand, C.dragonRavine) ? 35 : 310;
    }
    if (c.code === C.dragonRavine) {
      const canDoubleRavine = this.hasRavineOnField() && this.m.ravineUsedCount > 0 && this.hand.length >= 2;
      if (canDoubleRavine) return 315;
      return this.hasRavineOnField() ? 65 : 340;
    }
    if (c.code === C.tenki) return this.hasAssaultModeReady() ? 45 : 220;
    if (c.code === C.assaultBeast) return this.hasInZone(this.hand, C.assaultMode) || this.hasInZone(this.spells, C.assaultMode) ? 55 : 230;
    if (c.code === C.dux) return this.hand.filter(x => x.code === C.dux).length > 1 ? 150 : 350;
    if (c.code === C.senatus) return this.hand.filter(x => x.code === C.senatus).length > 1 ? 140 : 355;
    if (c.code === C.legatus) return 310;
    if (c.code === C.mystletainn) {
      const hasPlayableDrag = this.hasFaceupDragunity() || this.hand.some(x => DRAGUNITY_WINGED.has(x.code)) || this.hasInZone(this.gy, C.remus);
      return hasPlayableDrag ? 325 : 140;
    }
    if (c.code === C.divineLance) return this.hasFaceupDragunity() || this.hasInZone(this.hand, C.dux) || this.hasInZone(this.hand, C.legatus) ? 280 : 120;
    if (c.code === C.glow) return 290;
    if (c.code === C.ash || c.code === C.maxx || c.code === C.imperm || c.code === C.called) return 380;
    if (c.code === C.lubellion || c.code === C.magnamhut || c.code === C.druiswurm) return 340;
    if (c.code === C.assaultMode) return this.hasStardustAssaultInDeck() ? 270 : 30;
    if (c.code === C.dragonsMirror) return this.gy.filter(x => isDragon(x)).length >= 5 ? 300 : 60;
    return 180;
  }

  private searchValue(c: Card): number {
    const code = c.code;
    // Delayed Magnamhut end-phase search or Bystial search
    if (this.source === C.magnamhut || this.source === C.lubellion) {
      if (code === C.lubellion && !this.hasInZone(this.hand, C.lubellion) && !this.used(C.lubellion, 1)) return 520;
      if (code === C.magnamhut && !this.hasInZone(this.hand, C.magnamhut)) return 490;
      if (code === C.druiswurm && !this.hasInZone(this.hand, C.druiswurm)) return 470;
      if (code === C.remus && !this.hasInZone(this.hand, C.remus)) return 460;
      if (code === C.saronir) return 400;
      if (code === C.mystletainn) return 350;
      if (code === C.phalanx || code === C.couse) return 300;
      return 200;
    }
    // Romulus / PilumBearer Spell/Trap search
    if (this.source === C.romulus || this.source === C.pilumBearer) {
      if (code === C.dragonRavine && !this.hasRavineOnField() && !this.hasInZone(this.hand, C.dragonRavine)) return 560;
      const hasLance = this.hasInZone(this.hand, C.divineLance) || this.hasInZone(this.spells, C.divineLance);
      const hasGlow = this.hasInZone(this.hand, C.glow) || this.used(C.glow, 1);
      if (code === C.divineLance && !hasLance && !this.used(C.divineLance, 1) && this.hasFaceupDragunity() && this.countInDeck(C.phalanx) + this.countInDeck(C.couse) > 0) return 530;
      if (code === C.glow && !hasGlow && (this.countInDeck(C.mystletainn) > 0 || this.countInDeck(C.armaGram) > 0)) return 515;
      const hasDragSynchro = this.board.some(x => DRAGUNITY_SYNCHROS.has(x.code));
      if (code === C.oubliette && !this.hasInZone(this.hand, C.oubliette) && !this.hasInZone(this.spells, C.oubliette)) {
        return hasDragSynchro ? 500 : 320;
      }
      if (code === C.whirlwind && this.foes.length > 0 && this.board.length === 0) return 450;
      return 260;
    }
    // Gae Dearg search (followed by mandatory discard!)
    if (this.source === C.gaeDearg) {
      if (code === C.babyRoc) return 560; // Discard Baby Roc -> free lv2 Tuner SS!
      if (code === C.remus && !this.used(C.remus, 1) && !this.hasRavineOnField()) return 480;
      if (code === C.legatus && !this.used(C.legatus, 1) && !this.hasInZone(this.hand, C.legatus)) return 460;
      if (code === C.phalanx && !this.hasGyTuner()) return 430;
      if (code === C.couse && !this.hasGyTuner()) return 420;
      if (code === C.tempest) return 390;
      if (code === C.dux) return 360;
      return 200;
    }
    // Dragon Ravine search (lv4 or lower Dragunity)
    if (this.source === C.dragonRavine) {
      if (code === C.legatus && !this.used(C.legatus, 1) && !this.hasInZone(this.hand, C.legatus) && (this.hasRavineOnField() || this.hasFaceupDragunity())) return 520;
      if (code === C.dux && this.hasGyEquipTuner() && !this.hasInZone(this.hand, C.dux)) return 510;
      if (code === C.senatus && !this.used(C.senatus, 1) && this.hand.some(x => isDragunity(x)) && !this.hasInZone(this.hand, C.senatus)) return 500;
      if (code === C.remus && !this.used(C.remus, 1) && !this.hasGyEquipTuner()) return 460;
      if (code === C.pilumBearer && !this.used(C.pilumBearer, 1)) return 450;
      if (code === C.dux) return 440;
      if (code === C.phalanx || code === C.couse) return 360;
      return 220;
    }
    // Dragunity Glow search (lv5+ Dragunity)
    if (this.source === C.glow) {
      if (code === C.mystletainn && this.hasFaceupDragunity() && this.hasGyTuner()) return 510;
      if (code === C.armaGram && this.gy.filter(x => isDragon(x) || isWingedBeast(x)).length >= 2) return 490;
      if (code === C.mystletainn) return 450;
      return 300;
    }
    // Generic search value
    if (code === C.dragonRavine) return 500;
    if (code === C.remus) return 470;
    if (code === C.dux) return 450;
    if (code === C.legatus) return 440;
    if (code === C.senatus) return 430;
    if (code === C.phalanx || code === C.couse) return 410;
    if (code === C.assaultMode) return 400;
    if (code === C.assaultBeast) return 380;
    return 200;
  }

  private equipTargetValue(c: Card): number {
    // Choosing a Dragunity dragon from GY or Deck to equip:
    // Phalanx has NO synchro restriction (can make Savage, Crystal Wing, Baronne, Dis Pater!),
    // Couse can jump multiple times per turn (no HOPT) and act as Lv4 for Areadbhair/Barcha!
    if (c.code === C.phalanx) return 550;
    if (c.code === C.couse) return 520;
    if (c.code === C.warLance && !this.used(C.warLance, 2)) return 490;
    if (c.code === C.luin) return 260;
    if (c.code === C.remus) return 100; // Remus cannot special summon itself from S/T zone!
    return 180;
  }

  private synchroValue(c: Card): number {
    const code = c.code;
    const myAtkMax = Math.max(0, ...this.board.filter(faceup).map(atk));
    const foeMax = Math.max(0, ...this.foes.filter(faceup).map(atk));
    const hasLinkGy = this.hasLinkInGy();
    const hasGyDrag = this.gy.some(x => isDragunity(x));
    const hasBanishedLightDark = [...this.banished, ...this.enemyBanished].some(x => Boolean(attribute(x) & (LIGHT | DARK)));

    // Level 6 Stepping Stones (climb into Lv8/10!)
    const tunerAfterSynchro = this.hasGyEquipTuner() || this.board.some(x => EQUIP_JUMP_TUNERS.has(x.code));
    if (code === C.vajrayana) {
      if (tunerAfterSynchro && this.emptySpellZones() > 0) return 570;
      return 280; // Do NOT summon Vajrayana just to equip Remus!
    }
    if (code === C.luin) {
      if (tunerAfterSynchro && this.emptySpellZones() > 0 && !this.used(C.luin, 1)) return 550;
      return 270;
    }
    if (code === C.gaeDearg) {
      if (!this.used(C.gaeDearg, 1) && this.countInDeck(C.babyRoc) > 0) return 585; // Baby Roc combo!
      if (!this.used(C.gaeDearg, 1) && !tunerAfterSynchro) return 540;
      return 290;
    }
    // Level 8 Stepping Stone (Barcha equips multiple tuners from GY — including the tuner just used as its own Synchro material!)
    if (code === C.barcha) {
      const tunersAfterBarcha = this.gy.filter(x => EQUIP_JUMP_TUNERS.has(x.code)).length +
        this.board.filter(x => faceup(x) && EQUIP_JUMP_TUNERS.has(x.code)).length;
      if (tunersAfterBarcha >= 1 && this.emptySpellZones() >= 1 && this.emptyMainMonsterZones() >= 1) return 638;
      return 280;
    }
    // Level 10 Bosses
    if (code === C.baronne) {
      if (!this.m.dragonLocked) return this.foes.length > 0 ? 670 : 665;
      return 500;
    }
    if (code === C.areadbhair) {
      return hasGyDrag ? 655 : 540;
    }
    if (code === C.disPater) {
      return hasBanishedLightDark ? 650 : 550;
    }
    if (code === C.ascalon) {
      if (this.foes.length > 0 && hasGyDrag) return 665; // Non-OPT banish enemy monsters!
      return 430;
    }
    // Level 8 Bosses
    const enemyBigBoss = this.foes.some(x => faceup(x) && (x.code === C.crystalWing || x.code === C.stardustAssault || atk(x) >= 2800));
    if (code === C.savage) {
      if (hasLinkGy && this.emptySpellZones() > 0) return 660;
      return 420;
    }
    if (code === C.crystalWing) {
      return 630;
    }
    if (code === C.stardust) {
      if (this.hasAssaultModeReady() && !this.hasInZone(this.board, C.stardust)) return 635;
      return 460;
    }
    if (code === C.warLance) {
      if (this.spells.some(x => faceup(x) && isMonster(x))) return 610;
      return 480;
    }
    if (code === C.scrapDragon) {
      const enemyCwLive = this.foes.some(x => faceup(x) && live(x) && x.code === C.crystalWing) && !this.m.enemyUsed.has(`${C.crystalWing}:1`);
      const enemySaLive = this.foes.some(x => faceup(x) && live(x) && x.code === C.stardustAssault);
      const enemyHasNegate = enemyCwLive || enemySaLive;
      const hasFodder = this.spells.some(x => x.code === C.tenki || x.code === C.dragonRavine || (x.code === C.divineLance && this.used(C.divineLance, 1))) || this.board.length >= 2;
      if (!enemyHasNegate && enemyBigBoss && hasFodder) return 635;
      if (this.foes.length + this.enemyBackrow.length > 0 && (hasFodder || foeMax > myAtkMax)) return 595;
      return 390;
    }
    return 350;
  }

  private summonTax(...origins: number[]) {
    return (this.m.taxes.get(C.maxx) ?? 0) +
      (origins.some(x => x === DECK || x === EXTRA) ? this.m.taxes.get(DRAW_HAND_TRAPS.fuwalos) ?? 0 : 0) +
      (origins.includes(HAND) ? this.m.taxes.get(DRAW_HAND_TRAPS.purulia) ?? 0 : 0) +
      (origins.some(x => x === GY || x === BANISHED) ? this.m.taxes.get(DRAW_HAND_TRAPS.nyalus) ?? 0 : 0);
  }

  private stopUnderTax(draws: number) {
    return draws > 0 && (draws >= 2 || this.hasTerminal());
  }

  private georgiusTargets() {
    return [...this.gy.filter(x => !isSynchro(x) || x.status === undefined || Boolean(x.status & 8)),
      ...this.extra.filter(x => isSynchro(x) && hasLinkSummonZone(this.cards, []))]
      .filter(x => isDragunity(x) && level(x) >= 5 && x.code !== C.georgius);
  }

  private canPlaceSealInExtraZone(materials: readonly Card[]) {
    const extraZones = this.cards.filter(x => x.location === MZ && (x.sequence ?? 0) >= 5 &&
      !materials.some(body => same(body, x)));
    return !extraZones.some(x => x.controller === 0) && extraZones.length < 2;
  }

  private canTributeMainZoneSeal(materials: readonly Card[]) {
    return this.spells.some(x => x.code === C.brandedBeast && live(x)) &&
      this.board.some(x => [C.magnamhut, C.druiswurm, C.saronir, C.lubellion].some(code => x.code === code) &&
        faceup(x) && !materials.some(body => same(body, x))) &&
      [...this.foes, ...this.enemyBackrow].some(x => this.threat(x) >= 120) &&
      ([C.magnamhut, C.druiswurm, C.remus].some(code => this.countInDeck(code) > 0) || this.hand.some(isDragon));
  }

  private linkMaterials(code: number) {
    if (code !== C.romulus && code !== C.hieraticSeal && code !== C.georgius) return;
    return planLinkMaterials(this.board.map(c => ({ ...c, link: isLink(c) ? c.link ?? level(c) : undefined })), {
      rating: code === C.georgius ? 4 : 2, min: 2,
      eligible: x => faceup(x) && !BOSS_MONSTERS.has(x.code) &&
        (code === C.georgius || isDragon(x) || code === C.romulus && isWingedBeast(x)) &&
        !(code === C.romulus && Boolean(type(x) & TOKEN)),
      group: g => (code !== C.georgius || g.some(isTuner)) &&
        (code !== C.hieraticSeal || this.canPlaceSealInExtraZone(g) || this.canTributeMainZoneSeal(g)) &&
        hasLinkSummonZone(this.cards, g),
    }, x => -this.keepValue(x) + Number(x.code === C.remus) * 120 +
      Number(code === C.hieraticSeal && (x.sequence ?? 0) >= 5) * 400);
  }

  private linkValue(c: Card): number {
    const code = c.code;
    const materials = this.linkMaterials(code);
    if (!materials) return -100;
    if (code === C.romulus) {
      if (!this.used(C.romulus, 1) &&
          (!this.hasRavineOnField() || this.countInDeck(C.divineLance) > 0 || this.countInDeck(C.glow) > 0 || this.countInDeck(C.oubliette) > 0)) {
        // Prioritize Romulus when using Remus or needing Ravine/Lance/Glow; don't eat Phalanx+WingedBeast if we already have Lance/Phalanx ready
        const hasRemusOnBoard = this.board.some(x => faceup(x) && x.code === C.remus);
        const needSearch = !this.hasRavineOnField() || (!this.hasGyEquipTuner() && !this.board.some(x => EQUIP_JUMP_TUNERS.has(x.code)));
        return (hasRemusOnBoard || needSearch) ? 605 : 555;
      }
      return -80;
    }
    if (code === C.georgius) {
      const arrows = this.emptyMainMonsterZones() + materials.filter(x => (x.sequence ?? 0) < 5).length;
      if (arrows > 0 && (this.georgiusTargets().length || materials.some(x => isDragunity(x) && level(x) >= 5)))
        return 585 + Number(this.hand.some(x => x.code === C.divineLance) && this.enemyGy.some(isMonster)) * 42;
      return -120;
    }
    if (code === C.hieraticSeal) {
      if (!this.hasInZone(this.board, C.hieraticSeal))
        return this.canPlaceSealInExtraZone(materials) ? 360 : 175;
      return -100;
    }
    return -100;
  }

  private specialSummonScore(c: Card): number {
    const tax = this.summonTax(c.location);
    if (this.stopUnderTax(tax)) return -150;
    if (tax && c.location === EXTRA && !BOSS_MONSTERS.has(c.code) && c.code !== C.hieraticSeal &&
        (!this.canBattle || this.foes.length || atk(c) < this.s.lp[1])) return -150;
    if (isSynchro(c)) {
      // Never sacrifice already-established top bosses for a weaker synchro
      const hasStrongBossOnly = this.board.length === 2 && this.board.some(x =>
        x.code === C.crystalWing || x.code === C.stardustAssault || x.code === C.baronne ||
        x.code === C.areadbhair || x.code === C.savage || x.code === C.disPater
      );
      if (hasStrongBossOnly && !BOSS_MONSTERS.has(c.code)) return -150;
      if (hasStrongBossOnly && (c.code === C.stardust || c.code === C.scrapDragon || c.code === C.crystalWing)) return -120;
      return this.synchroValue(c);
    }
    if (isLink(c)) return this.linkValue(c);
    if (c.code === C.atum) {
      const lv6Dragons = this.board.filter(x => faceup(x) && isDragon(x) && level(x) === 6 && !BOSS_MONSTERS.has(x.code));
      return lv6Dragons.length >= 2 ? 535 : -100;
    }
    if (c.code === C.mystletainn) {
      // Wait for Divine Lance to equip+jump Phalanx/Couse first! Only summon when GY has equip-jump tuner or we can send on-field Phalanx/Couse
      const fodder = this.board.filter(x => faceup(x) && isDragunity(x) && !BOSS_MONSTERS.has(x.code) && !DRAGUNITY_SYNCHROS.has(x.code));
      const hasTunerReady = this.hasGyEquipTuner() || this.board.some(x => faceup(x) && EQUIP_JUMP_TUNERS.has(x.code));
      if (fodder.length > 0 && hasTunerReady) return 565;
      return -80;
    }
    if (c.code === C.lubellion) {
      const tribute = this.board.find(x => faceup(x) && isDragon(x) && Boolean(attribute(x) & DARK) && level(x) >= 6 && !BOSS_MONSTERS.has(x.code));
      if (tribute) return 560;
      return -100;
    }
    return 200;
  }

  private whirlwindPair(pool: readonly Card[], selected: readonly Card[] = []) {
    const groups = pool.filter(x => isDragunity(x) && isTuner(x)).flatMap(tuner =>
      pool.filter(x => !same(x, tuner) && isDragunity(x) && isWingedBeast(x)).map(wing => [tuner, wing]));
    return ranked(groups.filter(pair => selected.every(x => pair.some(y => same(x, y)))), pair => {
      const [tuner, wing] = pair;
      const synchro = this.whirlwindSynchros(pair)[0];
      return (synchro ? this.synchroValue(synchro) : 0) + Number(tuner.code === C.couse) * 12 +
        Number(tuner.code === C.phalanx) * 8 + atk(wing) / 100;
    })[0]?.item;
  }

  private whirlwindSynchros(bodies: readonly Card[]) {
    const extra = this.extra.length ? this.extra : this.deck.extra.map((code, sequence) => projected(code, EXTRA, 0, sequence));
    return ranked(extra.filter(c => isSynchro(c) && isDragon(c) && isDragunity(c) &&
      bodies.some(t => isTuner(t) && bodies.some(w => w !== t && !isTuner(w) && isWingedBeast(w) &&
        (level(t) + level(w) === level(c) || t.code === C.couse && 4 + level(w) === level(c))))),
      c => this.synchroValue(c) + Number(c.code === C.gaeDearg && this.countInDeck(C.babyRoc) > 0) * 35).map(x => x.item);
  }

  private glowEquip(c: Card) {
    if (!faceup(c) || !isMonster(c)) return -100;
    if (EQUIP_JUMP_TUNERS.has(c.code) && !((c.status ?? 0) & 1)) return 200;
    if (c.code === C.gaeDearg) return 600 + Number(this.countInDeck(C.babyRoc) > 0) * 50;
    return level(c) >= 5 && isDragunity(c) ? 300 + atk(c) / 40 : -100;
  }

  private activation(c: Card, eff: number, descId: number, chainWindow: boolean): number {
    const code = c.code;
    if (c.location === SZ && c.sequence !== undefined && this.m.impermColumns.has(c.sequence)) return -100;
    const drawTrap = drawHandTrapScore(c, this.utilityFrame(), {
      drawLocked: false, ownDrawTaxActive: this.m.maxxSelf, opponentDrawTaxActive: this.m.taxes.size > 0,
      canContinueWithoutSearch: this.hasTerminal(),
    });
    if (drawTrap !== undefined) return drawTrap;
    const origin = code === C.whirlwind || code === C.atum || code === C.hieraticSeal && c.location === GY ? DECK :
      code === C.glow && c.location === GY || code === C.remus && c.location === GY ||
        [C.stardustAssault, C.stardust, C.ascalon].some(x => x === code) && c.location === GY ||
        code === C.monsterReborn ? GY :
      code === C.legatus && c.location === HAND || code === C.babyRoc ||
        code === C.romulus && eff === 2 || code === C.pilumBearer && c.location === MZ ||
        [C.magnamhut, C.druiswurm, C.saronir, C.armaGram, C.tempest].some(x => x === code) && c.location === HAND ? HAND :
      EQUIP_JUMP_TUNERS.has(code) && c.location === SZ || code === C.warLance && eff === 2 ? SZ :
      code === C.dragonsMirror ? EXTRA : 0;
    if (origin && this.stopUnderTax(this.summonTax(origin)))
      return -100;

    // 1. Handtraps & Generic Utility (SharedUtilityPolicy + direct responsive triggers)
    if (code === C.called) return this.calledTarget(c) ? 595 : -100;
    if (code === C.ash || code === C.maxx || code === C.veiler || code === C.imperm) {
      if (code === C.maxx) {
        if (this.m.maxxSelf || this.myTurn) return -100;
        if (this.enemyChain && publicEffectSpecialSummons(this.enemyChain)) return 595;
        if (this.s.phase === END || this.s.phase === MAIN2 || this.inBattle) return -100;
        if (this.s.phase === MAIN1 && this.foes.length > 0) return 585;
      }
      if (code === C.ash && chainWindow && this.enemyChain && !this.ownChainAlreadyHandles(this.enemyChain.key)) {
        const prio = assessPublicEffect(this.enemyChain, this.publicContext()).priority;
        if (prio >= 25) return 585;
      }
      if (code === C.imperm) {
        if (!chainWindow && this.myTurn && this.foes.some(x => faceup(x) && live(x))) return 565;
        if (chainWindow && this.enemyChain && this.enemyChain.location === MZ &&
            !publicFieldEffectAlreadyNegated(this.enemyChain, this.cards) &&
            this.foes.some(x => x.code === this.enemyChain!.card && x.sequence === this.enemyChain!.sequence &&
              live(x) && publicMonsterTargetable(x, this.publicContext())) &&
            !this.ownChainAlreadyHandles(this.enemyChain.key)) {
          const prio = assessPublicEffect(this.enemyChain, this.publicContext()).priority;
          if (prio >= 25) return 570;
        }
      }
      const score = standardHandTrapScore(c, this.utilityFrame(), {
        stopDraw: () => true,
        protectBoard: this.board.length > 0,
        preserveLightRoute: false,
        priorityFieldTargets: new Set<number>(),
      });
      if (score !== undefined && score > 0) return score + 100;
      return -100;
    }

    // 2. Chain / Opponent-turn Negates & Interruptions
    if (code === C.stardustAssault) {
      if (c.location === GY) return 600; // Always revive in End Phase!
      if (chainWindow && this.enemyChain) {
        const s = this.negateScore(this.enemyChain, 'omni');
        return s > 0 ? 540 + s : -100;
      }
      return -100;
    }
    if (code === C.stardust) {
      if (c.location === GY) return 580; // Always revive in End Phase!
      if (chainWindow && this.enemyChain) {
        const s = this.negateScore(this.enemyChain, 'destroy');
        return s > 0 ? 480 + s : -100;
      }
      return -100;
    }
    if (code === C.starlightRoad) {
      if (chainWindow && this.enemyChain) return 590;
      return -100;
    }
    if (code === C.crystalWing) {
      if (eff === 2) return this.inBattle ? 560 : -100;
      if (chainWindow && this.enemyChain && this.topChain?.owner === 1) {
        const s = this.negateScore(this.enemyChain, 'monster');
        return s > 0 ? 520 + s : -100;
      }
      return -100; // NEVER negate our own monster effects!
    }
    if (code === C.areadbhair) {
      if (this.chains.length === 0 && (this.inBattle || c.location === GY)) return 560; // Banish after battle / pop backrow on destruction
      if (chainWindow && this.enemyChain && this.topChain?.owner === 1) {
        const s = this.negateScore(this.enemyChain, 'monster');
        return s > 0 ? 530 + s : -100;
      }
      return -100;
    }
    if (code === C.savage) {
      if (eff === 1) return this.hasLinkInGy() ? 620 : -100;
      if (eff === 3 && chainWindow && this.enemyChain && this.topChain?.owner === 1) {
        const s = this.negateScore(this.enemyChain, 'omni');
        return s > 0 ? 535 + s : -100;
      }
      return -100;
    }
    if (code === C.baronne) {
      if (eff === 2 && chainWindow && this.enemyChain && this.topChain?.owner === 1) {
        const s = this.negateScore(this.enemyChain, 'omni');
        return s > 0 ? 545 + s : -100;
      }
      if (eff === 1 && !chainWindow && this.myTurn) {
        const bestTarget = Math.max(-100, ...[...this.foes, ...this.enemyBackrow].map(x => this.threat(x)));
        return bestTarget > 40 ? 470 : -100;
      }
      if (this.s.phase === 2 && this.m.baronneNegateUsed.has(keyOf(c)) && this.gy.some(x => level(x) <= 9 && isMonster(x))) {
        return 340; // Standby phase tag-out after negate used
      }
      return -100;
    }
    if (code === C.oubliette) {
      if (chainWindow && this.enemyChain && this.topChain?.owner === 1) {
        const s = this.negateScore(this.enemyChain, 'spell_trap');
        return s > 0 ? 545 + s : -100;
      }
      return -100;
    }
    if (code === C.georgius) {
      if (eff === 1) return this.georgiusTargets().some(x => !this.stopUnderTax(this.summonTax(x.location))) ? 580 : -100;
      const spareEquip = this.spells.some(x => faceup(x) && (x.equipTarget || this.m.equips.has(keyOf(x))));
      if (chainWindow && spareEquip && this.enemyChain && this.topChain?.owner === 1) {
        const s = this.negateScore(this.enemyChain, 'spell_trap');
        return s > 0 ? 520 + s : -100;
      }
      return -100;
    }
    if (code === C.disPater) {
      if (eff === 1 && !chainWindow && this.myTurn) {
        return [...this.banished, ...this.enemyBanished].some(x => faceup(x) && isMonster(x) && Boolean(attribute(x) & (LIGHT | DARK))) ? 500 : -100;
      }
      const opposing = this.topChain;
      if (!chainWindow || opposing?.owner !== 1 || opposing.disabled || opposing.resolved) return -100;
      if (this.ownChainAlreadyHandles(opposing.key)) return -100;
      if (eff === 2 && this.enemyBanished.length && !publicProtocolProtection(opposing, this.publicContext())) {
        return 565 + assessPublicEffect(opposing, this.publicContext()).priority * 3;
      }
      if (eff === 3 && this.banished.length && opposing.location === MZ && !opposing.sourceMoved) {
        const source = this.foes.find(x => x.code === opposing.card && x.sequence === opposing.sequence);
        const value = source ? this.threat(source, 'destroy', false) : 0;
        return value > 0 ? 490 + value : -100;
      }
      return -100;
    }
    if (code === C.warLance) {
      if (eff === 2) return 520; // Equip jump + revive Dragunity tuner!
      const targets = this.foes.filter(x => faceup(x) && live(x));
      if (targets.length > 0 && (!this.myTurn || targets.some(x => this.threat(x) >= 120))) return 460;
      return -100;
    }
    if (code === C.hieraticSeal) {
      if (c.location === GY) return 580; // Tributed -> SS Dragon from Deck!
      if ((c.sequence ?? 0) >= 5 && !this.myTurn && this.foes.some(x => faceup(x))) {
        const bestFoe = Math.max(0, ...this.foes.filter(faceup).map(x => this.threat(x, 'return', false)));
        if (bestFoe >= 130 || this.inBattle || (chainWindow && this.enemyChain)) return 490;
      }
      return -100;
    }
    if (code === C.brandedBeast) {
      if (eff === 2 || this.s.phase === END) return this.gy.some(x => x.code === C.regained) &&
        !this.spells.some(x => x.code === C.regained && faceup(x)) && this.emptySpellZones() > 0 ? 460 : -100;
      const targets = [...this.foes, ...this.enemyBackrow].filter(x => this.threat(x) >= 120);
      const fodder = this.board.filter(x => faceup(x) && isDragon(x) && !BOSS_MONSTERS.has(x.code));
      if (targets.length > 0 && fodder.length > 0 && (!this.myTurn || this.foes.length > 0)) return 450;
      return -100;
    }
    if (code === C.regained) {
      if (!faceup(c)) return this.hand.some(x => x.code === C.magnamhut || x.code === C.druiswurm || x.code === C.saronir) ||
        this.gy.some(x => x.code === C.magnamhut || x.code === C.druiswurm || x.code === C.saronir) ? 510 : 230;
      if (eff === 2) return this.emptyMainMonsterZones() > 0 && !this.stopUnderTax(this.summonTax(GY)) &&
        this.gy.some(x => x.code === C.magnamhut || x.code === C.druiswurm || x.code === C.saronir) ? 545 : -100;
      return this.banished.some(x => faceup(x) && (attribute(x) & (LIGHT | DARK))) ||
        this.enemyBanished.filter(x => faceup(x) && (attribute(x) & (LIGHT | DARK))).length >
          Number(this.board.some(x => x.code === C.disPater && live(x) && !this.used(C.disPater, 2))) ? 510 : -100;
    }
    if (code === C.assaultMode) {
      if (!this.hasStardustAssaultInDeck()) return -100;
      if (!this.myTurn) return 550; // Immediately upgrade Stardust to Assault Mode on opponent's turn!
      if (this.inBattle && this.attacker?.code === C.stardust) return 420; // Extra 3000 ATK swing!
      if (chainWindow && this.enemyChain) return 560; // Dodge targeting/removal!
      return -100;
    }
    if (code === C.mirrorForce) {
      if (this.attacker?.controller === 1) {
        const atkFoes = this.foes.filter(attackPosition);
        if (atkFoes.length >= 2 || atk(this.attacker) >= 1800 || this.board.length === 0) return 520;
      }
      return -100;
    }
    if (code === C.dPrison) {
      if (this.attacker?.controller === 1) {
        const targetVal = this.threat(this.attacker, 'banish', true);
        if (targetVal >= 90 || atk(this.attacker) >= 1500 || this.board.length === 0) return 505;
      }
      return -100;
    }
    if (code === C.mst) {
      if (this.enemyBackrow.length === 0) return -100;
      if (!this.myTurn && this.s.phase === END) return 430; // End-phase MST!
      if (chainWindow && this.enemyChain && (this.enemyChain.location === SZ)) {
        const card = this.cards.find(x => x.controller === this.enemyChain!.owner && x.location === this.enemyChain!.location && x.sequence === this.enemyChain!.sequence);
        if (card && (card.code === C.dragonRavine || card.code === C.tenki || card.code === C.regained || card.code === C.brandedBeast)) return 470;
      }
      if (this.myTurn && this.enemyBackrow.length > 0) return 410;
      return -100;
    }

    // 3. Main Phase Spells & Starters
    if (code === C.assaultTeleport) return 610; // Shuffle Assault Mode monster back, draw 2!
    if (code === C.upstart) return 605;
    if (code === C.duster) return this.enemyBackrow.length > 0 ? 605 : -100;
    if (code === C.lightningStorm) return this.foes.some(attackPosition) || this.enemyBackrow.length > 0 ? 600 : -100;
    if (code === C.droplet) {
      const liveFoes = this.foes.filter(x => faceup(x) && live(x) && (atk(x) >= 1600 || this.threat(x) >= 120));
      const spareFuel = [...this.hand.filter(x => !same(x, c)), ...this.spells.filter(x => !same(x, c) && this.keepValue(x) <= 120)];
      if (liveFoes.length > 0 && spareFuel.length > 0) {
        if (this.myTurn && !chainWindow && liveFoes.some(x => atk(x) >= 2200 || this.threat(x) >= 160)) return 592;
        if (chainWindow && this.enemyChain && this.enemyChain.location === MZ) return 575;
        if (!this.myTurn && this.inBattle && this.attacker?.controller === 1 && atk(this.attacker) >= 2000) return 560;
      }
      return -100;
    }
    if (code === C.consonance) return 580; // Discard Phalanx/Couse -> draw 2!
    if (code === C.remus) {
      if (c.location === HAND) return this.countInDeck(C.dragonRavine) > 0 ? 595 : -100;
      if (c.location === GY) {
        return this.hasFaceupDragunity() && this.emptyMainMonsterZones() > 0 ? 520 : -100;
      }
    }
    if (code === C.terraforming) {
      if (!this.hasRavineOnField() && !this.hasInZone(this.hand, C.dragonRavine)) return 575;
      // Double-Ravine combo: already used Ravine #1, search Ravine #2 to activate again!
      if (this.hasRavineOnField() && this.m.ravineUsedCount > 0 && !this.hasInZone(this.hand, C.dragonRavine) &&
          this.countInDeck(C.dragonRavine) > 0 && this.hand.length >= 2 && !this.hasTerminal()) {
        return 520;
      }
      return -100;
    }
    if (code === C.dragonRavine) {
      if (c.location === HAND) {
        if (!this.hasRavineOnField()) return 575;
        // Re-activate second Dragon Ravine ONLY after current field's effect was actually used!
        if (this.m.ravineUsedCount > 0 && this.hand.length >= 2 && (!this.hasTerminal() || this.hand.length >= 3)) return 510;
        return -100;
      }
      // On-field Dragon Ravine effect (1 = search Dragunity, 2 = foolish Dragon)
      if (this.hand.length === 0) return -100;
      const discardable = this.hand.filter(x => this.keepValue(x) <= 240);
      if (discardable.length === 0 && this.hasTerminal()) return -100;
      const discardHasTuner = this.hand.some(x => x.code === C.phalanx || x.code === C.couse);
      const remusLegatusLine = (this.hasInZone(this.gy, C.remus) && !this.used(C.remus, 2)) &&
        this.countInDeck(C.legatus) > 0 && !this.used(C.legatus, 1) && !this.hasInZone(this.hand, C.legatus);
      const needTunerInGy = !this.hasGyEquipTuner() && !discardHasTuner && !remusLegatusLine;
      const hasStarterInHand = this.hasInZone(this.hand, C.dux) || this.hasInZone(this.hand, C.senatus) || this.hasInZone(this.hand, C.legatus);
      const hasLanceInHand = this.hasInZone(this.hand, C.divineLance);

      if (eff === 3) {
        return (!this.hasGyEquipTuner() || !hasStarterInHand || discardHasTuner || remusLegatusLine) ? 570 : 460;
      }
      if (eff === 2) {
        // Foolish dragon: top priority whenever GY lacks an equip-jump Dragunity tuner (unless doing Remus->Legatus->Romulus)!
        if (needTunerInGy && !hasLanceInHand) return 574;
        if (this.hasInZone(this.hand, C.dux) && !this.hasGyEquipTuner() && !remusLegatusLine) return 572;
        if (this.countInDeck(C.remus) > 0 && this.hasFaceupDragunity() && !this.used(C.remus, 2) && !this.hasInZone(this.gy, C.remus)) return 495;
        if (this.countInDeck(C.tempest) > 0 && this.gy.filter(x => Boolean(attribute(x) & WIND)).length >= 2) return 440;
        return -50;
      } else {
        // Search lv4- Dragunity
        if (remusLegatusLine) return 578; // Modern 1-card Remus -> Ravine -> Legatus -> Romulus combo!
        if (discardHasTuner) return 576; // Discard Phalanx/Couse AND search Dux/Legatus/Senatus in 1 activation!
        if (!needTunerInGy && (!hasStarterInHand || (this.countInDeck(C.legatus) > 0 && !this.used(C.legatus, 1)))) return 570;
        if (hasLanceInHand && !hasStarterInHand) return 568;
        if (needTunerInGy) return 410; // Strictly below eff=2 (574) so we ALWAYS foolish Phalanx first!
        return -50;
      }
    }
    if (code === C.foolish) {
      if (!this.hasGyTuner() && (this.countInDeck(C.phalanx) > 0 || this.countInDeck(C.couse) > 0)) return 565;
      if (this.countInDeck(C.remus) > 0 && this.hasFaceupDragunity() && !this.used(C.remus, 2)) return 520;
      if (this.countInDeck(C.saronir) > 0 && !this.used(C.saronir, 2)) return 500;
      if (this.countInDeck(C.phalanx) > 0) return 460;
      return 300;
    }
    if (code === C.tenki) {
      if (this.countInDeck(C.assaultBeast) > 0 && !this.hasInZone(this.hand, C.assaultBeast)) {
        // Bait opponent's omni-negate (e.g. Stardust Assault) before committing Dragon Ravine!
        const enemyOmni = this.foes.some(x => faceup(x) && (x.code === C.stardustAssault || x.code === C.baronne || x.code === C.savage));
        return enemyOmni ? 585 : 530;
      }
      return -100;
    }
    if (code === C.assaultBeast) {
      if (this.countInDeck(C.assaultMode) > 0 && this.hasStardustAssaultInDeck() &&
          !this.hasInZone(this.hand, C.assaultMode) && !this.hasInZone(this.spells, C.assaultMode)) {
        return 490;
      }
      return -100;
    }
    if (code === C.glow) {
      if (c.location === HAND) return 582;
      if (c.location === GY) return this.emptyMainMonsterZones() > 0 && this.spells.some(x =>
        this.glowEquip(x) >= 300 && this.board.some(host => isDragunity(host) &&
          same(x.equipTarget ?? this.m.equips.get(keyOf(x)), host))) ? 580 : -100;
    }
    if (code === C.whirlwind) {
      if (!this.foes.length || this.board.length || this.emptyMainMonsterZones() < 2) return -100;
      const pool = this.deck.main.filter(code => this.countInDeck(code) > 0)
        .map((code, sequence) => projected(code, DECK, 0, sequence));
      const pair = this.whirlwindPair(pool);
      const threat = this.foes.some(x => live(x) && this.threat(x) >= 120);
      return pair ? threat && this.hand.some(x => x.code === C.droplet) ? 520 : 595 : -100;
    }
    if (code === C.divineLance) {
      // Must activate BEFORE Mystletainn (565) so Romulus/Dux equips Couse/Phalanx from Deck first!
      if (c.location === HAND) return this.hasFaceupDragunity() ? 585 : -100;
      return this.emptySpellZones() > 0 && (this.countInDeck(C.phalanx) > 0 || this.countInDeck(C.couse) > 0) ? 590 : -100;
    }
    if (code === C.dragonsMirror) {
      const nonEssentialDragons = this.gy.filter(x => isDragon(x));
      if (nonEssentialDragons.length >= 5 && this.emptyMainMonsterZones() > 0) return 510;
      return -100;
    }
    if (code === C.monsterReborn) return 500;

    // 4. Dragunity Monster Ignition & Trigger Effects
    if (code === C.phalanx || code === C.couse) {
      if (c.location === SZ) {
        // Only stop if the exact same S/T slot failed to leave the zone 2+ times consecutively (floodgate loop)!
        if (this.m.lastEquipJumpKey === keyOf(c) && this.m.consecutiveEquipJumps >= 2) return -100;
        return this.emptyMainMonsterZones() > 0 ? 588 : -100;
      }
      return -100;
    }
    if (code === C.dux || code === C.mystletainn || code === C.luin || code === C.barcha || code === C.pilumBearer || code === C.romulus || code === C.babyRoc) {
      if (code === C.romulus && eff === 2) {
        return this.hand.some(x => isDragon(x) || isWingedBeast(x)) && this.emptyMainMonsterZones() > 0 ? 480 : -100;
      }
      return 575;
    }
    if (code === C.vajrayana) {
      if (eff === 1) return 585; // Equip tuner from GY!
      // Eff 2: send equipped card to GY to double ATK (3800) - NEVER eat an un-jumped Phalanx/Couse unless lethal!
      const lethal = this.canBattle && this.foes.length === 0 && this.s.lp[1] <= 3800;
      const beatBigFoe = this.canBattle && !this.hasEquipTuner() && this.foes.some(x => faceup(x) && attackPosition(x) && atk(x) >= 1900 && atk(x) < 3800);
      if (lethal || beatBigFoe) return 460;
      return -100;
    }
    if (code === C.gaeDearg) return 565;
    if (code === C.legatus) {
      if (c.location === HAND) {
        return this.emptyMainMonsterZones() > 0 ? 545 : -100;
      }
      return this.enemyBackrow.length > 0 ? 485 : -100; // Never pop own S/T!
    }
    if (code === C.senatus) {
      if (eff === 2) return this.canReplaceWithSenatus(c) ? 555 : -100;
      const dragInHand = this.hand.some(x => isDragunity(x));
      return dragInHand && this.emptySpellZones() > 0 && (this.countInDeck(C.phalanx) > 0 || this.countInDeck(C.couse) > 0) ? 555 : -100;
    }
    if (code === C.armaGram) {
      if (c.location === HAND || c.location === GY) {
        return this.gy.filter(x => isDragon(x) || isWingedBeast(x)).length >= 2 ? 495 : -100;
      }
      if (eff === 2) return this.foes.some(x => faceup(x) && live(x)) ? 470 : -100;
      return 450;
    }
    if (code === C.ascalon) {
      if (c.location === GY) return 550; // Float into <=3000 Dragunity synchro!
      const freshFoes = this.foes.filter(x => !this.m.ascalonTargetsUsed.has(keyOf(x)) && publicMonsterTargetable(x, this.publicContext()));
      return freshFoes.length > 0 && this.gy.some(x => isDragunity(x)) ? 540 : -100;
    }
    if (code === C.scrapDragon) {
      const enemyTargets = [...this.foes, ...this.enemyBackrow].filter(x => this.threat(x) >= 90);
      const enemyBigBoss = this.foes.some(x => faceup(x) && (x.code === C.crystalWing || x.code === C.stardustAssault || atk(x) >= 2800));
      const cheapFodder = this.spells.some(x => this.keepValue(x) <= (enemyBigBoss ? 350 : 120)) || this.board.some(x => !BOSS_MONSTERS.has(x.code) && x.code !== C.scrapDragon);
      if (enemyTargets.length > 0 && cheapFodder) return 540;
      return -100;
    }
    if (code === C.tempest) {
      if (c.location === BANISHED) return 560; // Search WIND Dragon!
      if (c.location === HAND || c.location === GY) {
        return this.gy.filter(x => Boolean(attribute(x) & WIND) || isDragon(x)).length >= 3 && this.emptyMainMonsterZones() > 0 ? 475 : -100;
      }
      return -100;
    }
    if (code === C.atum) return this.emptyMainMonsterZones() > 0 ? 550 : -100;

    // 5. Bystial Engine
    if (code === C.lubellion) {
      if (c.location === HAND) return 560; // Search Magnamhut/Druiswurm/Saronir
      if (c.location === MZ) return (this.countInDeck(C.regained) > 0 || this.countInDeck(C.brandedBeast) > 0) && this.emptySpellZones() > 0 ? 555 : -100;
    }
    if (code === C.magnamhut || code === C.druiswurm || code === C.saronir) {
      if (c.location === HAND) {
        const enemyTarget = this.enemyGy.some(x => Boolean(attribute(x) & (LIGHT | DARK)));
        if (!this.myTurn) {
          const engine = this.spells.some(x => faceup(x) && live(x) && (x.code === C.regained || x.code === C.brandedBeast));
          const ownTarget = this.gy.some(x => Boolean(attribute(x) & (LIGHT | DARK)) && this.keepValue(x) < 350 &&
            x.code !== C.lubellion && x.code !== C.druiswurm);
          return this.emptyMainMonsterZones() > 0 && (enemyTarget || engine && ownTarget && this.s.phase !== END) ? 500 : -100;
        }
        return this.emptyMainMonsterZones() > 0 ? (enemyTarget ? 520 : 465) : -100;
      }
      if (code === C.magnamhut && this.used(code, 2)) return -100;
      return 550; // Trigger effects (Magnamhut end search, Druiswurm send, Saronir foolish)
    }

    return -100;
  }

  private normalSummonScore(c: Card): number {
    const code = c.code;
    if (guardNormalSummon(code, level(c)) !== undefined) return -100;
    if (code === C.dux) return this.hasGyEquipTuner() ? 560 : (this.hasInZone(this.hand, C.divineLance) || this.hasInZone(this.hand, C.mystletainn) ? 470 : 320);
    if (code === C.senatus) return this.hand.some(x => isDragunity(x) && !same(x, c)) ? 555 : 310;
    if (code === C.pilumBearer) return 540;
    if (code === C.legatus) return 400;
    if (code === C.assaultBeast) return this.board.length === 0 && !this.hasInZone(this.hand, C.dux) ? 330 : 120;
    if (code === C.phalanx || code === C.couse || code === C.remus) {
      // Summon tuner if we can immediately synchro or link or Mystletainn
      const hasNonTuner = this.board.some(x => faceup(x) && !isTuner(x));
      if (hasNonTuner || this.hasInZone(this.hand, C.legatus) || this.hasInZone(this.hand, C.mystletainn)) return 460;
      return 160;
    }
    if (code === C.mystletainn) return -100; // Never tribute summon Mystletainn normally
    return 180;
  }

  private setSpellScore(c: Card): number {
    // Always keep at least 1 S/T zone open for Dragunity equips (2 open before terminal)!
    const open = this.emptySpellZones();
    const safe = [0, 1, 2, 3, 4].some(sequence =>
      !this.m.impermColumns.has(sequence) && !this.spells.some(x => x.sequence === sequence));
    if (open <= 1 || !safe) return -100;
    const doneExpanding = this.hasTerminal() || this.s.phase === MAIN2 || !this.canBattle;
    if (!doneExpanding && open <= 2 && this.hand.some(x => isDragunity(x))) return -100;
    const code = c.code;
    if (code === C.oubliette) return this.hasInZone(this.spells, C.oubliette) ? -100 : 280;
    if (code === C.assaultMode) {
      if (!this.hasStardustAssaultInDeck() || this.hasInZone(this.spells, C.assaultMode)) return -100;
      return this.hasInZone(this.board, C.stardust) ? 290 : (open >= 3 ? 210 : -100);
    }
    if (code === C.starlightRoad) {
      if (this.hasInZone(this.spells, C.starlightRoad) || open <= 2) return -100;
      return 235;
    }
    if (code === C.mirrorForce || code === C.dPrison || code === C.imperm || code === C.called || code === C.mst || code === C.brandedBeast || code === C.droplet) {
      return (open >= 2 || doneExpanding) ? 255 : -100;
    }
    return -100;
  }

  private attackScore(a: Card, isExtraAttack = false): number {
    if (!faceup(a) || !attackPosition(a)) return -100;
    if (this.foes.length === 0) return atk(a) > 0 ? 400 + Math.floor(atk(a) / 20) : -100;
    const best = Math.max(...this.foes.map(f => this.attackTarget(a, f)));
    return best > 0 ? best + (isExtraAttack ? 20 : 0) : -100;
  }

  private attackTarget(a: Card, f: Card): number {
    const myAtk = atk(a) + (a.code === C.crystalWing && live(a) && faceup(f) && level(f) >= 5 ? atk(f) : 0);
    // Opponent Crystal Wing gains our ATK if we are Level 5+!
    const foeCrystalWingBoost = faceup(f) && f.code === C.crystalWing && live(f) && level(a) >= 5 ? myAtk : 0;
    const foeEffAtk = atk(f) + foeCrystalWingBoost;
    const equipped = [...this.m.equips.values()].some(x => same(x, f));
    const defender = { ...f, attack: foeEffAtk, defense: def(f), equipped: equipped || undefined };
    const context = this.removalContext('destroy', false);
    if (publicBattleAttackValue({ ...a, attack: Infinity }, defender, context) < 0) return -1000;
    if (faceup(f)) {
      if (attackPosition(f)) {
        if (foeCrystalWingBoost > 0 && myAtk < foeEffAtk) return -250;
        if (myAtk < foeEffAtk) return -200;
        if (myAtk === foeEffAtk) {
          // Only trade if enemy is a higher-value boss than our attacker
          return BOSS_MONSTERS.has(f.code) && !BOSS_MONSTERS.has(a.code) ? 140 : -120;
        }
      } else {
        if (myAtk <= def(f)) return -200;
      }
    }
    const val = publicBattleAttackValue({ ...a, attack: myAtk }, defender, context);
    if (a.code === C.crystalWing && live(a) && faceup(f) && level(f) >= 5 && attackPosition(f)) {
      return Math.max(val, 260 + Math.floor(atk(f) / 30));
    }
    if (a.code === C.fiveHeaded && faceup(f) && !(attribute(f) & LIGHT) && myAtk >= atk(f)) {
      return Math.max(val, 250);
    }
    return val > 0 ? val : !faceup(f) && myAtk >= 1900 ? 130 : -100;
  }

  private position(c: Card): number {
    if (c.code === C.hieraticSeal || c.code === C.phalanx || c.code === C.couse || c.code === C.remus || c.code === C.babyRoc) {
      return 4; // Face-up Defense for tuners/low-ATK extenders
    }
    return publicBattlePosition(c, this.foes, this.canBattle);
  }

  private choose(choice: Choice, score: number): Decision {
    const card = choice.card ? this.detail(choice.card) : undefined;
    const d = artworkDescription(choice.descriptionId ?? choice.card?.description ?? 0);
    const chainWindow = this.p.opcode === 16 || this.p.opcode === 12;
    if (card && (choice.label === L.activate || choice.label === L.chain)) {
      const eff = effectOf(card, d, chainWindow);
      const intent: Intent = { card, label: choice.label, effect: eff };
      if (card.code === C.imperm || card.code === C.veiler) {
        const enemy = this.enemyChain;
        if (enemy?.location === MZ) intent.preferredTarget = this.foes.find(x => x.code === enemy.card && x.sequence === enemy.sequence && live(x));
      }
      if (card.code === C.called) {
        intent.target = this.calledTarget(card);
        if (this.topChain?.owner === 1) intent.counterTarget = this.topChain.key;
      }
      if (chainWindow && this.enemyChain && (
        card.code === C.stardustAssault || card.code === C.stardust || card.code === C.crystalWing ||
        card.code === C.areadbhair || card.code === C.savage || card.code === C.baronne ||
        card.code === C.oubliette || card.code === C.georgius || (card.code === C.disPater && eff === 2) ||
        card.code === C.ash || card.code === C.starlightRoad
      )) {
        intent.counterTarget = this.enemyChain.key;
      }
      this.m.pending = intent;
    } else if (card && choice.label === L.attack) {
      this.m.battle = { attacker: toTarget(card) };
      this.m.choosingAttack = true;
    } else if (card && choice.label === L.special) {
      this.m.procedure = { card, label: choice.label, effect: 0, materials: this.linkMaterials(card.code) };
    }
    return this.emit({ value: choice.value }, `${choice.label} (${Math.round(score)})`, card?.code);
  }

  private command(): Decision {
    const options = this.options();
    const chainWindow = this.p.opcode === 16;
    const pass = options.find(o => o.label === L.pass);
    const battle = options.find(o => o.label === L.battle);
    const main2 = options.find(o => o.label === L.main2);
    const end = options.find(o => o.label === L.end);

    const scored = ranked(options, o => {
      if (o.label === L.pass || o.label === L.shuffle) return 0;
      if (o.label === L.battle) {
        const canSwing = this.board.some(a => this.attackScore(a) > 0);
        return canSwing ? 90 : -100;
      }
      if (o.label === L.main2) return 0; // NEVER skip legal positive-score attacks to enter Main Phase 2!
      if (o.label === L.end) return -1;
      const card = o.card ? this.detail(o.card) : undefined;
      if (!card) return -100;
      const d = artworkDescription(o.descriptionId ?? o.card?.description ?? 0);
      if (o.label === L.activate || o.label === L.chain) {
        return this.activation(card, effectOf(card, d, chainWindow), d, chainWindow);
      }
      if (o.label === L.special) return this.specialSummonScore(card);
      if (o.label === L.normal) return this.normalSummonScore(card);
      if (o.label === L.setSpell) return this.setSpellScore(card);
      if (o.label === L.setMonster) {
        if (this.board.length === 0 && (card.code === C.phalanx || card.code === C.couse || card.code === C.assaultBeast)) return 140;
        return -100;
      }
      if (o.label === L.repos) {
        const want = this.position(card);
        if (want === 1 && defensePosition(card) && this.canBattle && atk(card) >= 1500) return 130;
        if (want === 4 && attackPosition(card) && !this.canBattle && atk(card) < def(card)) return 110;
        return -100;
      }
      if (o.label === L.attack) {
        return this.attackScore(card);
      }
      return -100;
    });

    const forced = scored.find(x => x.item.card?.forced);
    if (this.p.forced && !forced) return this.fail('forced chain lacks a mandatory effect');
    if (forced) return this.choose(forced.item, forced.score);
    const top = scored[0];
    if (chainWindow) {
      if (top && top.score > 0 && top.item.label !== L.pass) return this.choose(top.item, top.score);
      if (pass) return this.emit({ value: pass.value }, 'pass chain window');
    }
    if (top && top.score > 0) {
      if (top.item.label === L.battle || top.item.label === L.main2 || top.item.label === L.end) {
        return this.emit({ value: top.item.value }, top.item.label);
      }
      return this.choose(top.item, top.score);
    }
    if (battle && this.board.some(a => this.attackScore(a) > 0)) return this.emit({ value: battle.value }, L.battle);
    if (main2) return this.emit({ value: main2.value }, L.main2);
    if (end) return this.emit({ value: end.value }, L.end);
    if (pass) return this.emit({ value: pass.value }, L.pass);
    const required = publicRequiredAttack(options, o => o.card ? this.attackScore(this.detail(o.card)) : -100);
    if (required) return this.choose(required, -100);
    return this.fail(`no safe transition for command ${this.p.opcode}: ${options.map(x => x.label).join(', ')}`);
  }

  private selectionValue(c: Card): number {
    const src = this.source;
    const h = this.hint;

    // 2. Source-specific selections
    if (src === C.glow && c.location === SZ) return this.glowEquip(c);
    if (src === C.whirlwind && c.location === EXTRA)
      return this.whirlwindSynchros(this.board)[0]?.code === c.code ? 800 : this.synchroValue(c);
    if (src === C.regained) {
      if (c.location === GY) return Number(c.code === C.druiswurm) * 160 +
        Number(c.code === C.magnamhut && !this.used(C.magnamhut, 2)) * 150 + atk(c) / 30;
      if (c.location === BANISHED) return Number(c.controller === 0) * 200 + this.keepValue(c) / 5;
    }
    if (src === C.dragonRavine) {
      if (c.location === HAND) return 400 - this.keepValue(c); // Discard cost
      if (c.location === DECK && h === H.grave) {
        // Foolish dragon from deck
        if (c.code === C.phalanx && !this.hasInZone(this.gy, C.phalanx)) return 560;
        if (c.code === C.couse && !this.hasInZone(this.gy, C.couse)) return 550;
        if (c.code === C.remus && !this.used(C.remus, 2) && this.hasFaceupDragunity()) return 530;
        if (c.code === C.saronir && !this.used(C.saronir, 2)) return 510;
        if (c.code === C.tempest) return 480;
        if (c.code === C.phalanx || c.code === C.couse) return 460;
        return 250;
      }
      return this.searchValue(c);
    }

    if (src === C.dux || src === C.vajrayana || src === C.mystletainn || src === C.luin || src === C.barcha || src === C.divineLance || src === C.senatus) {
      if (c.location === HAND && h === H.discard) return 400 - this.keepValue(c);
      if (c.location === MZ && src === C.mystletainn) {
        // Send spent Romulus first (puts Link-2 in GY for Savage!), then Phalanx/Couse (equips itself!), then spent winged beasts
        if (c.code === C.romulus && this.used(C.romulus, 1)) return 600;
        if (EQUIP_JUMP_TUNERS.has(c.code) && !this.hasGyEquipTuner()) return 580;
        return 500 - this.keepValue(c);
      }
      if (c.location === MZ && src === C.divineLance) {
        if (c.code === C.georgius && !this.spells.some(x => this.isSenatusEquip(x, c)) &&
            (this.enemyGy.some(isMonster) || !this.hasEquipTuner())) return 630;
        if (c.code === C.romulus || c.code === C.dux || c.code === C.senatus || c.code === C.legatus || c.code === C.vajrayana) return 520;
        return 300;
      }
      if (c.location === GY && src === C.mystletainn && c.code === C.gaeDearg &&
          !this.hasGyEquipTuner() && this.gy.some(x => x.code === C.glow)) return 700;
      if (c.location === GY || c.location === DECK) return this.equipTargetValue(c);
      if (c.location === SZ && src === C.vajrayana) return 400 - this.keepValue(c);
    }

    if (src === C.gaeDearg) {
      if (c.location === DECK) return this.searchValue(c);
      if (c.location === HAND) {
        if (c.code === C.babyRoc) return 600; // Always discard Baby Roc for free Tuner SS!
        if (c.code === C.phalanx && !this.hasGyTuner()) return 540;
        if (c.code === C.couse && !this.hasGyTuner()) return 530;
        if (c.code === C.remus && !this.used(C.remus, 2)) return 510;
        return 400 - this.keepValue(c);
      }
    }

    if (src === C.scrapDragon) {
      if (c.controller === 1) return this.threat(c) + 120;
      return 400 - this.keepValue(c); // Pop cheapest own card (spent Tenki / Lance)
    }

    if (src === C.savage && c.location === GY) {
      return isLink(c) ? 400 + level(c) * 60 + Math.floor(atk(c) / 20) : 100;
    }

    if (src === C.hieraticSeal) {
      if (c.controller === 1) return this.threat(c, 'return', false) + 120;
      if (c.location === MZ && h === H.release) {
        return c.code === C.hieraticSeal ? 550 : 300 - this.keepValue(c); // Tribute itself to trigger SS from Deck!
      }
      if (c.location === DECK || c.location === HAND) {
        if (c.code === C.magnamhut && !this.used(C.magnamhut, 2)) return 540;
        if (c.code === C.druiswurm) return 520;
        if (c.code === C.remus) return 470;
        if (c.code === C.phalanx || c.code === C.couse) return 440;
        return 300;
      }
    }

    if (src === C.atum && c.location === DECK) {
      if (c.code === C.magnamhut && !this.used(C.magnamhut, 2)) return 540;
      if (c.code === C.remus) return 510;
      if (c.code === C.phalanx || c.code === C.couse) return 490;
      if (c.code === C.tempest) return 460;
      return 320;
    }

    if (src === C.disPater) {
      if (c.location === BANISHED) {
        const effect = this.intent?.effect ?? this.resolvingChain?.effect;
        if (effect === 2) return c.controller === 1 ? 560 : -Infinity;
        if (effect === 3) return c.controller === 0 ? 560 - this.keepValue(c) : -Infinity;
        return (c.controller === 0 ? 450 : 380) + Math.floor(atk(c) / 20);
      }
    }

    if (src === C.magnamhut || src === C.druiswurm || src === C.saronir) {
      if (c.location === GY && (h === H.banish || h !== H.hand && this.chains.length > 0)) {
        if (c.controller === 1) return 420 + publicGraveRemovalValue(c, this.removalContext('banish', true));
        if (c.code === C.lubellion) return -200; // Keep Lubellion in GY!
        return 260 - this.keepValue(c);
      }
      if (src === C.druiswurm && c.controller === 1 && c.location === MZ) return this.threat(c, 'send', true) + 120;
      if (src === C.saronir && c.location === DECK) {
        if (c.code === C.lubellion && !this.hasInZone(this.gy, C.lubellion)) return 560;
        if (c.code === C.regained && !this.hasInZone(this.spells, C.regained)) return 500;
        if (c.code === C.brandedBeast && !this.hasInZone(this.spells, C.brandedBeast)) return 460;
        return 300;
      }
      return this.searchValue(c);
    }

    if (src === C.lubellion) {
      if (c.location === DECK && h === H.toField) {
        if (c.code === C.regained && !this.hasInZone(this.spells, C.regained)) return 540;
        if (c.code === C.brandedBeast && !this.hasInZone(this.spells, C.brandedBeast)) {
          const doubleRemoval = this.board.some(x => x.code === C.druiswurm && faceup(x)) &&
            this.foes.some(sent => faceup(sent) && this.threat(sent, 'send') >= 85 &&
              [...this.foes, ...this.enemyBackrow].some(destroyed => !same(sent, destroyed) && this.threat(destroyed) >= 85));
          return doubleRemoval ? 620 : 500;
        }
        return 300;
      }
      return this.searchValue(c);
    }

    if (src === C.foolish && c.location === DECK) {
      if (c.code === C.phalanx && !this.hasGyTuner()) return 560;
      if (c.code === C.couse && !this.hasGyTuner()) return 550;
      if (c.code === C.remus && this.hasFaceupDragunity() && !this.used(C.remus, 2)) return 530;
      if (c.code === C.saronir && !this.used(C.saronir, 2)) return 510;
      if (c.code === C.tempest) return 470;
      return 300;
    }

    if (src === C.called) {
      const target = this.intent?.target;
      if (target) return c.code === target.code && same(c, target) ? 10000 : -Infinity;
      return publicGraveRemovalValue(c, this.removalContext('banish', true));
    }

    if (src === C.imperm || src === C.veiler) {
      const target = this.intent?.preferredTarget;
      return c.controller === 1 && c.location === MZ && live(c) ?
        this.threat(c) + 100 + Number(target?.code === c.code && same(target, c)) * 1000 : -300;
    }

    if (src === C.droplet) {
      if (c.controller === 1 && c.location === MZ) return this.threat(c, 'send', false) + 140;
      // Sending cost for Droplet: prefer Phalanx/Couse/Remus/Saronir/spent S/T over live starters
      if (c.code === C.phalanx || c.code === C.couse || c.code === C.babyRoc || c.code === C.saronir) return 500;
      if (c.location === SZ && this.keepValue(c) <= 120) return 480;
      return 340 - this.keepValue(c);
    }

    if (src === C.mst || src === C.legatus) {
      return c.controller === 1 ? this.threat(c) + 100 : -300;
    }

    if (src === C.baronne || src === C.brandedBeast || src === C.ascalon) {
      if (c.controller === 1) {
        if (src === C.ascalon && this.m.ascalonTargetsUsed.has(keyOf(c))) return -400;
        return this.threat(c, src === C.ascalon ? 'banish' : 'destroy', true) + 100;
      }
      if (c.location === GY && src === C.ascalon) {
        return DRAGUNITY_TUNERS.has(c.code) ? 200 : 420; // Prefer banishing non-tuners first
      }
      return 300 - this.keepValue(c) + Number(src === C.brandedBeast && c.code === C.druiswurm &&
        this.foes.filter(x => faceup(x) && this.threat(x, 'send', true) > 0).length >= 2) * 350;
    }

    if (src === C.areadbhair && c.location === GY) {
      return EQUIP_JUMP_TUNERS.has(c.code) ? 160 : 420;
    }

    if (src === C.tempest && c.location === GY) {
      // Never banish our last Phalanx/Couse or unused Remus!
      if (EQUIP_JUMP_TUNERS.has(c.code)) return 80;
      if (c.code === C.remus && !this.used(C.remus, 2)) return 100;
      return 420;
    }

    if (src === C.georgius && c.location === SZ) {
      const isHost = this.intent?.card && this.isSenatusEquip(c, this.intent.card);
      const onlyLock = isHost && this.enemyGy.some(isMonster) &&
        this.spells.filter(x => this.isSenatusEquip(x, this.intent!.card)).length === 1;
      return 500 - this.keepValue(c) - Number(onlyLock) * 220 - Number(EQUIP_JUMP_TUNERS.has(c.code)) * 80;
    }
    if (src === C.georgius && (c.location === EXTRA || c.location === GY)) {
      if (this.stopUnderTax(this.summonTax(c.location))) return -300;
      if (c.code === C.warLance) return this.spells.some(x => faceup(x) && isMonster(x)) ? 550 : 490;
      if (c.code === C.areadbhair) return 540;
      if (c.code === C.luin) {
        const continuation = this.emptySpellZones() > 0 && this.emptyMainMonsterZones() >= 2 &&
          this.gy.some(tuner => EQUIP_JUMP_TUNERS.has(tuner.code) &&
            this.extra.some(x => isDragon(x) && isSynchro(x) &&
              (level(x) === level(c) + level(tuner) || tuner.code === C.couse && level(x) === level(c) + 4)));
        return continuation ? 575 : 520;
      }
      if (c.code === C.vajrayana) return 500;
      return 350 + Math.floor(atk(c) / 20);
    }

    if (src === C.assaultMode && c.location === MZ) {
      return c.code === C.stardust ? 550 : 200;
    }

    if (src === C.dragonsMirror && c.location === GY) {
      return DRAGUNITY_TUNERS.has(c.code) ? 180 : 400; // Keep 1 tuner if possible
    }

    // 3. Generic hints
    if (h === H.synchro || h === H.xyz) return 500 - this.keepValue(c);
    if (h === H.hand || c.location === DECK) return this.searchValue(c);
    if (h === H.discard || h === H.release || h === H.grave) return 380 - this.keepValue(c);
    if (h === H.banish) {
      if (c.controller === 1) return c.location === MZ ? this.threat(c, 'banish', true) : publicGraveRemovalValue(c, this.removalContext('banish', true));
      return 320 - this.keepValue(c);
    }
    if (h === H.destroy || h === H.bounce) {
      if (c.controller === 1) return this.threat(c, h === H.bounce ? 'return' : 'destroy', true);
      return -200;
    }
    if (h === H.special) return 300 + Math.floor(atk(c) / 15);
    if (c.controller === 1) return this.threat(c);
    return this.searchValue(c);
  }

  private selectCards(): Decision {
    const rawCards = this.p.cards;
    const selected = this.p.selected ?? [];
    if (!Array.isArray(rawCards)) this.fail('empty native card selection');
    const min = this.p.min ?? 1;
    const max = this.p.max ?? min;
    const detailed = rawCards.map(c => this.detail(c));
    if (this.p.opcode === 15 && this.m.senatusReplacement) {
      const host = this.m.senatusReplacement;
      const knownEquips = detailed.filter(c => this.isSenatusEquip(c, host));
      const replacementHint = this.hint === H.replace || String(this.p.hint).includes('代替破坏');
      this.m.senatusReplacement = undefined;
      if (knownEquips.length || replacementHint) {
        const best = ranked(detailed, c => this.isSenatusEquip(c, host) ? -this.senatusEquipCost(c) : -Infinity)[0];
        if (!best || !Number.isFinite(best.score) || min !== 1 || max !== 1) this.fail('Senatus replacement target absent from native selection');
        return this.emit({ indices: [best.index] }, 'destroy the selected Senatus equip', best.item.code);
      }
    }
    const battleTarget = this.p.opcode === 15 && this.m.choosingAttack && this.attacker?.controller === 0 &&
      (this.hint === H.attack || !this.m.pending) &&
      isBattleAttackTargetPrompt(this.myTurn, this.inBattle, this.m.chains.size, min, max,
        detailed.map(c => ({ ...c, sequence: c.sequence ?? -1 })));
    const link = this.m.procedure?.materials;
    const linkMaterial = link?.length && [15, 26].includes(this.p.opcode) && (this.hint === H.link || this.hint === 0) &&
      detailed.every(c => c.controller === 0 && c.location === MZ);
    const pair = this.source === C.whirlwind && detailed.every(x => x.location === DECK)
      ? this.whirlwindPair([...selected.map(x => this.detail(x)), ...detailed], selected) : undefined;
    const scored = ranked(detailed, c => battleTarget ? this.attackTarget(this.attacker!, c) : linkMaterial ?
      Number(link.some(x => same(c, x))) * 10000 - this.keepValue(c) :
      pair ? Number(pair.some(x => same(c, x))) * 10000 + this.searchValue(c) : this.selectionValue(c));
    if (battleTarget && this.p.cancelable && !scored.some(x => x.score > 0)) {
      this.m.choosingAttack = false;
      return this.emit({ cancel: true }, 'decline unsafe battle targets');
    }
    if (linkMaterial && !this.p.finishable && !scored.some(x => link.some(c => same(c, x.item)))) {
      if (this.p.cancelable) return this.emit({ cancel: true }, 'cancel a Link procedure whose planned bodies are unavailable');
      return this.fail('planned Link group is unavailable in the native material offer');
    }
    if ((this.source === C.disPater || this.source === C.called) && scored[0]?.score === -Infinity) {
      this.fail('no offered target for the selected effect');
    }

    if (this.p.opcode === 26) {
      // MSG_SELECT_UNSELECT_CARD: toggle one card per prompt, finish with { cancel: true }
      const wantMore = this.source === C.barcha && detailed.every(c => c.location === GY)
        ? selected.length < Math.min(max, this.emptySpellZones()) && scored.some(x => x.score > 0)
        : selected.length < min || pair !== undefined && selected.length < pair.length || !!linkMaterial && link.some(x =>
          !selected.some(y => same(x, y)) && detailed.some(y => same(x, y)));
      if (this.p.finishable && (!wantMore || !scored.length || (max > 0 && selected.length >= max))) {
        return this.emit({ cancel: true }, 'finish native toggle selection');
      }
      const next = scored[0];
      if (!next) {
        if (this.p.cancelable || this.p.finishable) return this.emit({ cancel: true }, 'cancel empty toggle selection');
        this.fail('no legal native toggle candidate');
      }
      return this.emit({ indices: [next.index] }, 'toggle best native candidate', next.item.code);
    }

    if (!rawCards.length) this.fail('empty native card selection');
    const cappedMax = Math.min(max, rawCards.length);

    if (this.p.opcode === 20) {
      const limit = Math.min(Math.max(1, max), rawCards.length);
      const groups = new Map<number, typeof scored>([[0, []]]);
      for (const item of scored) {
        const weight = Math.max(1, rawCards[item.index]?.tribute ?? item.item.tribute ?? 1);
        for (const [total, pick] of [...groups]) {
          if (pick.length >= limit) continue;
          const next = [...pick, item], key = Math.min(min, total + weight), old = groups.get(key);
          if (!old || old.length > next.length || old.length === next.length &&
              old.reduce((s, y) => s + y.score, 0) < next.reduce((s, y) => s + y.score, 0)) groups.set(key, next);
        }
      }
      const picks = groups.get(min);
      if (!picks) {
        if (this.p.cancelable) return this.emit({ cancel: true }, 'decline insufficient tribute');
        this.fail('no native release group meets the tribute requirement');
      }
      return this.emit({ indices: picks.map(x => x.index) }, 'release sufficient legal tributes', picks[0]?.item.code);
    }

    let count = min;
    if (cappedMax > min) {
      if (this.source === C.barcha) {
        count = Math.min(cappedMax, Math.max(min, Math.min(this.emptySpellZones(), scored.filter(x => x.score > 0).length)));
      } else if (this.source === C.droplet && detailed.every(c => c.controller === 0)) {
        const threatFoes = this.foes.filter(x => faceup(x) && live(x) && (atk(x) >= 1600 || this.threat(x) >= 120)).length;
        const cheapCount = scored.filter(x => x.score >= 120).length;
        count = Math.max(min, Math.min(cappedMax, Math.max(1, Math.min(threatFoes, Math.max(1, cheapCount)))));
      } else {
        count = Math.max(min, Math.min(cappedMax, scored.filter(x => x.score > 0).length));
      }
    }
    count = Math.max(min, Math.min(cappedMax, count));

    const picks = scored.slice(0, count);
    const first = picks[0]?.item;
    if (first && battleTarget && this.attacker) {
      this.m.battle = { attacker: toTarget(this.attacker), defender: toTarget(first) };
      this.m.choosingAttack = false;
    }
    if (first && this.m.pending && (this.source === C.called || this.source === C.mst || this.source === C.imperm)) {
      this.m.pending.target = first;
    }
    if (first && this.source === C.ascalon && first.controller === 1 && first.location === MZ) {
      this.m.ascalonTargetsUsed.add(keyOf(first));
    }
    return this.emit({ indices: picks.map(x => x.index) }, `select ${count} native candidate(s)`, first?.code);
  }

  private selectSum(): Decision {
    const { cards, mandatory = [], target, mode = 0, min = 0, max = 0 } = this.p;
    if (!cards || !integer(target) || !target || !integer(min) || !integer(max) ||
        ![0, 1].includes(mode) || mandatory.length > 63) this.fail('malformed native sum request');

    type Sum = { total: number; floor: number; least: number; picks: number[]; score: number };
    let partial = new Map<string, Sum>([['0', { total: 0, floor: 0, least: Infinity, picks: [], score: 0 }]]);
    const cap = Math.min(63 - mandatory.length, mode || !max ? cards.length : max);

    for (const [i, raw] of [...mandatory, ...cards].entries()) {
      const c = this.detail(raw), fixed = i < mandatory.length, p = c.parameter;
      if (!integer(p) || p > 0xffffffff) this.fail('invalid native sum contribution');
      const low = p >= 0x80000000 ? p & 0x7fffffff : p & 0xffff;
      const high = p >= 0x80000000 ? low : p >>> 16;
      if (!fixed && !low && !high) continue;
      const choices = [...new Set([low, high].filter(n => n > 0))];
      if (!choices.length) this.fail('empty native sum contribution');

      const next = fixed ? new Map<string, Sum>() : new Map(partial);
      const preference = fixed ? 0 : this.selectionValue(c);
      for (const old of partial.values()) {
        if (!fixed && old.picks.length >= cap) continue;
        for (const amount of mode ? [Math.max(...choices)] : choices) {
          const total = old.total + amount;
          const smallest = mode ? Math.min(...choices) : amount;
          const floor = old.floor + smallest;
          const least = Math.min(old.least, smallest);
          if (mode ? floor - least >= target : total > target) continue;
          const picks = fixed ? old.picks : [...old.picks, i - mandatory.length];
          const score = old.score + (fixed ? 0 : preference - 60);
          const key = `${picks.length}:${total}:${mode ? `${floor}:${least}` : ''}`;
          if (score > (next.get(key)?.score ?? -Infinity)) {
            next.set(key, { total, floor, least, picks, score });
          }
        }
      }
      partial = next;
    }

    const best = ranked([...partial.values()].filter(x =>
      mode ? x.total >= target : x.total === target && x.picks.length >= min
    ), x => x.score)[0];

    if (!best) this.fail('no native material group satisfies the sum');
    return this.emit({ indices: best.item.picks }, 'satisfy native synchro/link/sum total');
  }

  private confirmation(): Decision {
    const d = this.p.description;
    if (!integer(d)) this.fail('missing native confirmation description');
    let yes = false;
    if (d === 30 || d === 31) {
      const a = this.attacker;
      if (!a || a.controller !== 0) this.fail('missing attacker for native follow-up');
      const direct = atk(a) >= this.s.lp[1] || !this.foes.some(x => this.attackTarget(a, x) >= 135);
      yes = d === 30 ? this.attackScore(a, true) > 0 : atk(a) > 0 && direct;
    } else if (d === id(C.starlightRoad, 0)) {
      yes = this.emptyMainMonsterZones() > 0;
    } else if (d === id(C.whirlwind, 1)) {
      yes = this.whirlwindSynchros(this.board.filter(faceup)).length > 0 &&
        !(this.hand.some(x => x.code === C.droplet) && this.foes.some(x => live(x) && this.threat(x) >= 120)) &&
        (!this.summonTax(EXTRA) || !this.stopUnderTax(this.summonTax(DECK) + this.summonTax(EXTRA)));
    } else if (d === id(C.warLance, 2)) {
      yes = this.emptyMainMonsterZones() > 0;
    }
    return this.emit({ value: Number(yes) }, yes ? 'accept legal follow-up' : `decline optional follow-up ${d}`);
  }

  private option(): Decision {
    const rank = ranked(this.options(), o => {
      const d = artworkDescription(o.descriptionId ?? o.card?.description ?? Number(o.label));
      if (!integer(d)) this.fail('malformed native option description');
      if (this.source === C.dragonRavine) {
        const discardHasTuner = this.hand.some(x => x.code === C.phalanx || x.code === C.couse);
        const needTuner = !this.hasGyTuner() && !discardHasTuner;
        if (d === id(C.dragonRavine, 2)) return needTuner ? 150 : 40;
        if (d === id(C.dragonRavine, 1)) return needTuner ? 40 : 150;
      }
      if (this.source === C.lightningStorm) {
        return d === id(C.lightningStorm, 1) ? (this.enemyBackrow.length > 0 ? 120 : 10) : (this.foes.some(attackPosition) ? 100 : 0);
      }
      if (d === 80 || d === 81) return d === (this.canBattle ? 80 : 81) ? 50 : 0;
      return 0;
    });
    return this.emit({ value: rank[0].item.value }, rank[0].score > 0 || rank.length === 1
      ? 'choose offered effect option' : `unmapped legal options: ${rank.map(x => x.item.descriptionId ?? x.item.label).join(', ')}`);
  }

  private places(): Decision {
    const { places, count } = this.p;
    if (!integer(count) || !places || places.length < Math.max(count, 1) ||
        places.some(c => ![0, 1].includes(c.controller) || !integer(c.sequence) ||
          c.sequence >= (c.location === MZ ? 7 : c.location === SZ ? 8 : 0))) this.fail('malformed native placement mask');
    const rank = ranked(places, c => {
      if (this.p.opcode === 24) return Number(c.controller === 1) * 100 + Number(c.location === MZ) * 30;
      const side = c.controller === 0 ? 100 : 0;
      if (c.location === MZ) {
        if (this.source === C.hieraticSeal) return side + Number(c.sequence >= 5) * 40;
        // Prefer Main Monster Zones for Synchros so EMZ stays free for Romulus/Hieratic Seal.
        return side + Number(c.sequence < 5) * 40;
      }
      const opposite = this.enemyBackrow.some(t => t.sequence === 4 - c.sequence);
      const blocked = c.controller === 0 && this.m.impermColumns.has(c.sequence);
      return side - Number(blocked) * 1000 + Number(c.sequence < 5) * 40 + Number(opposite) * (this.source === C.imperm ? 20 : -12) + Math.abs(c.sequence - 2);
    });
    return this.emit({ indices: rank.slice(0, Math.max(count, 1)).map(x => x.index) }, 'use offered field slots');
  }

  private counters(): Decision {
    const { cards, count, counterType } = this.p;
    if (!cards || !integer(count) || !count || !integer(counterType) || cards.length > 32 ||
        cards.some(c => !integer(c.available))) this.fail('malformed native counter allocation');
    const counts = cards.map(() => 0);
    let left = count;
    for (const { index, item } of ranked(cards.map(c => this.detail(c)), c => 120 - this.keepValue(c))) {
      counts[index] = Math.min(left, item.available!);
      left -= counts[index];
    }
    if (left) this.fail('insufficient native counters');
    return this.emit({ counts }, 'allocate native counters');
  }

  private announcement(): Decision {
    const filters = this.p.filters;
    if (!filters || filters.some(n => !integer(n) || n > 0xffffffff)) this.fail('malformed native declaration filters');
    const legal = (this.printed.prompt?.announceCards ?? this.printed.cards).filter(c => {
      if (!validId(c.code) || (c.alias && ![78734254, 13857930].includes(c.code)) || (type(c) & TOKEN)) return false;
      if (!filters.length) return true;
      const stack: number[] = [];
      const pop = () => stack.pop() ?? this.fail('native declaration predicate underflow');
      for (const op of filters) {
        if (op >= 0x40000000 && op <= 0x40000005) {
          const b = pop(), a = pop();
          if (op === 0x40000003 && (!b || (a === -2147483648 && b === -1))) return false;
          stack.push([(a + b) | 0, (a - b) | 0, Math.imul(a, b), (a / b) | 0, Number(!!a && !!b), Number(!!a || !!b)][op - 0x40000000]);
        } else if (op === 0x40000006) stack.push(-pop() | 0);
        else if (op === 0x40000007) stack.push(Number(!pop()));
        else if (op >= 0x40000100 && op <= 0x40000104) {
          const value = pop();
          stack.push(Number(op === 0x40000100 ? c.code === value : op === 0x40000101 ? hasSet(c, value) :
            Boolean((op === 0x40000102 ? type(c) : op === 0x40000103 ? race(c) : attribute(c)) & value)));
        } else if ((op & 0xffff0000) === 0x40000000) return this.fail(`unsupported declaration operator ${op}`);
        else stack.push(op | 0);
      }
      if (stack.length !== 1) return this.fail('native declaration must produce one predicate');
      return Boolean(stack[0]);
    });
    const choice = ranked(legal, c => this.foes.filter(x => x.code === artworkCode(c.code)).length * 40 -
      this.hand.filter(x => x.code === artworkCode(c.code)).length * 30)[0];
    if (!choice) this.fail('no legal printed declaration');
    return this.emit({ value: choice.item.code }, 'declare an original printed ID', artworkCode(choice.item.code));
  }

  answer(): Decision {
    const p = this.p;
    if (p.retry || (p.player !== undefined && p.player !== 0)) this.fail('invalid native prompt owner or RETRY');
    switch (p.opcode) {
      case 10: case 11: case 16: return this.command();
      case 12: {
        const code = p.code || p.card?.code;
        if (!validId(code)) this.fail('missing native effect confirmation card ID');
        const d = artworkDescription(integer(p.description) ? p.description :
          integer(p.card?.description) ? p.card.description : 0);
        const copies = this.cards.filter(c => c.controller === (p.player ?? 0) && c.code === code);
        const onField = code === C.savage || (code === C.senatus && d === 96);
        const matching = onField ? copies.filter(c => c.location === MZ) : copies;
        const c = p.card?.location ? this.detail({ ...p.card, code }) :
          matching.length === 1 ? matching[0] : projected(code, onField ? MZ : 0, p.player ?? 0);
        if (code === C.senatus && d === 96) {
          this.m.senatusReplacement = this.canReplaceWithSenatus(c) ? c : undefined;
          return this.emit({ value: Number(Boolean(this.m.senatusReplacement)) }, 'Senatus destruction replacement', code);
        }
        const score = this.activation(c, effectOf(c, d, true), d, true);
        if (score <= 0) return this.emit({ value: 0 }, `hold optional effect ${d}`, c.code);
        return this.choose({ label: L.chain, value: 1, card: c, descriptionId: d }, score);
      }
      case 13: return this.confirmation();
      case 14: return this.option();
      case 15: case 20: case 26: return this.selectCards();
      case 18: case 24: return this.places();
      case 19: {
        if (!validId(p.code)) this.fail('missing native position card ID');
        const c = this.intent?.card.code === p.code ? this.intent.card :
          this.cards.find(x => x.controller === 0 && x.code === p.code && [HAND, EXTRA, GY, BANISHED].includes(x.location)) ??
          projected(artworkCode(p.code));
        const options = this.options();
        if (options.some(x => ![1, 2, 4, 8].includes(x.value))) this.fail('invalid native position mask');
        const wanted = this.position(c);
        const value = [wanted, wanted === 1 ? 4 : 1, 8, 2].find(x => options.some(o => o.value === x));
        if (value === undefined) this.fail('no legal native battle position');
        return this.emit({ value }, 'choose offered battle position', c.code);
      }
      case 21: case 25:
        if (!p.cards?.length || p.cards.length > 64) this.fail('invalid native sort group');
        return this.emit({
          indices: ranked(p.cards.map(c => this.detail(c)),
            c => p.opcode === 25 ? this.searchValue(c) : this.activation(c, effectOf(c, 0, true), 0, true)).map(x => x.index),
        }, 'order every original native candidate');
      case 22: return this.counters();
      case 23: return this.selectSum();
      case 132: {
        const value = this.options().find(x => x.value === 2)?.value;
        if (value === undefined) this.fail('malformed native rock-paper-scissors choices');
        return this.emit({ value }, 'choose scissors');
      }
      case 140: case 141: {
        const count = p.count, options = this.options(), stat = p.opcode === 140 ? race : attribute;
        if (!integer(count) || !count || count > options.length ||
            options.some(x => x.value <= 0 || x.value > 0x80000000 || (x.value & (x.value - 1)) !== 0))
          this.fail('invalid native declaration flags');
        return this.emit({
          indices: ranked(options, x => this.foes.filter(c => stat(c) === x.value).length * 2 -
            this.board.filter(c => stat(c) === x.value).length).slice(0, count).map(x => x.index),
        }, 'declare requested flags');
      }
      case 142: return this.announcement();
      case 143: {
        const option = ranked(this.options(), c => this.foes.filter(x => level(x) === Number(c.label)).length)[0];
        return this.emit({ value: option.item.value }, 'declare offered number');
      }
      default: this.fail('unsupported native prompt');
    }
  }
}

export class DragunityPilot {
  private readonly cardPolicy = new CardPolicy();
  private readonly deck: Deck;
  private readonly memory = new Memory();

  constructor(deck: Deck) {
    this.deck = artworkDeck(deck);
  }

  answer(state: State, history: readonly Message[] = []): Decision | null {
    if (!state.prompt) return null;
    const view = artworkView(state);
    this.memory.observe(view, history);
    return this.cardPolicy.answer(view, history) ??
      new Engine(view, state, this.memory, this.deck).answer();
  }

  status() {
    return {
      program: 'dragunity' as const,
      decisions: this.memory.trace.length,
      turn: this.memory.turn,
      trace: this.memory.trace.slice(-32),
    };
  }
}
