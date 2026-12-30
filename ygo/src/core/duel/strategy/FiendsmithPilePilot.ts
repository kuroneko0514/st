import { CardPolicy } from './SharedCardPolicy.ts';
import { excitonGain, spentInterruption } from './SharedBreakerPolicy.ts';
import { zeusBase, zeusGain, zeusMaterial, zeusReload, zeusWipe } from './SharedZeusPolicy.ts';
import { artworkCode, artworkDeck, artworkView } from './SharedArtwork.ts';
import {
  canSafelyAttackTarget, GENERIC_HANDTRAPS, guardBossCostScore, guardGenericEffectYn,
  guardHandTrapPhase, guardNormalSummon, guardTurnOneExtraSummon, isBattleAttackTargetPrompt, REFLECT_DAMAGE_MONSTERS,
  isMaterialSelectionPrompt, parseNativeMessages, resolvePromptCardCode, SHARED_LOC,
  shouldStopPairedUnselect, type GuardrailCard, type GuardrailPrompt, type NativeMessage,
} from './SharedPilotGuardrails.ts';
import {
  publicBattleAttackValue, publicBattlePosition, publicFieldRemovalValue, publicGraveRemovalValue,
  type RemovalMode,
} from './SharedOpponentEvaluation.ts';
import {
  assessPublicEffect, publicActivationNegationProtected, publicEffectClearsBoard, publicEffectRevivesFromGrave,
  publicEffectSpecialSummons, publicMonsterTargetable, publicNegationTargetValue, publicProtocolProtection, publicSelectionDetails,
  type PublicEffect, type PublicTarget,
} from './SharedPublicEffects.ts';
import {
  additionalHandTrapScore, boardSpellScore, calledEffectTarget, calledRevivalTarget, calledRevivalTargetInstance, drawHandTrapScore, drawInterruptionCounterTarget, HAND_TRAPS, isDrawTax,
  standardHandTrapScore, type UtilityFrame,
} from './SharedUtilityPolicy.ts';

export const FP = {
  prosperity: 84211599,
  engraver: 60764609,
  tract: 98567237,
  redTears: 28803166,
  lurrie: 97651498,
  requiem: 2463794,
  sequence: 49867899,
  sanctity: 32991300,
  desirae: 82135803,
  fusionLacrima: 46640168,
  paradise: 99989863,
  moon: 71818935,
  caesar: 79559912,
  necroquip: 45445571, // 死灵公爵
  mirror: 93860227,
  condemnedMaiden: 68018709,
  apollousa: 4280258,
  magnamhut: 33854624,
  druiswurm: 6637331,
  baldrake: 72656408,
  saronir: 60242223,
  lubellion: 32731036,
  regained: 34090915,
  beryl: 63198739,
  lordlyLode: 56506740,
  piercing: 29095457,
  roar: 92501449,
  piti: 46533533,
  abomination: 1966438,
  sharvara: 41165831,
  shyama: 88554436,
  aruha: 26236560,
  rakea: 53624265,
  sarama: 31588572,
  shnara: 31531914,
  sharara: 95136979,
  shachihoko: 68625623,
  yama: 24269961,
  soulRage: 67680512,
  soulAnguish: 93084621,
  soulLord: 21419436,
  soulOfDisaster: 94014327,
  unchainedAbomination: 29479265,
  prison: 27412542,
  reincarnation: 67803035,
  escape: 53417695,
  chamber: 93898740,
  liveKisikil: 36326160,
  liveLilla: 73810864,
  frost: 54257392,
  treat: 82699999,
  sunnySnitch: 37582948,
  deal: 6636319,
  evilKisikil: 9205573,
  evilLilla: 36609518,
  troubleSunny: 93672138,
  regulus: 10604644,
  lily: 83610035,
  bull: 84332527,
  reaper: 21727231,
  empress: 48806195,
  duke: 57111330,
  irregular: 75290703,
  crossCounter: 43270827,
  charge: 57285770,
  standUp: 79775821,
  ring: 84792926,
  sp: 29301450,
  ip: 65741786,
  goddess: 98127546,
  aBao: 4731783,
  promethean: 2772337,
  lyna: 9839945,
  chaosAngel: 22850702,
  m7: 38495396,
  lars: 35103106,
  exciton: 46772449,
  zeus: 90448279,
  typhon: 93039339,
  ash: 14558127,
  belle: 73642296,
  ogre: 59438930,
  droll: 94145021,
  fuwalos: 42141493,
  purulia: 84192580,
  meowls: 87126721,
  nibiru: 27204311,
  gamma: 38814750,
  delta: 74203495,
  driver: 49036338,
  imperm: 10045474,
  droplet: 24299458,
  talent: 25311006,
  monsterReborn: 28958464,
  called: 24224830,
  crossout: 65681983,
  lancea: 34267821,
  duster: 18144506,
  storm: 14532163,
  ruler: 54693926,
  chalice: 25789292,
  evenly: 15693423,
  judgment: 41420027,
  fragrance: 58921041,
  warning: 84749824,
  mistake: 4227096,
  trapEater: 13821299,
  typhoon: 14883228,
  impulse: 40366667,
  slothPot: 98476659,
} as const;

const F = FP;
const { DECK, HAND, MZ, SZ, GY, BANISHED, EXTRA, OVERLAY } = SHARED_LOC;
const MAIN1 = 0x04, MAIN2 = 0x100, END = 0x200;
const FIEND = 0x8, LIGHT = 0x10, DARK = 0x20;
const EFFECT = 0x20, NORMAL = 0x10, TOKEN = 0x4000, LINK = 0x4000000;
const extraTypes = 0x40 | 0x2000 | 0x800000 | LINK;
const announceIsCode = 0x40000100, announceOr = 0x40000005;
const H = {
  release: 500, discard: 501, destroy: 502, banish: 503, send: 504, bounce: 505, add: 506,
  recycle: 507, normal: 508, summon: 509, set: 510, fusion: 511, synchro: 512, xyz: 513,
  faceUp: 514, equip: 518, detach: 519, control: 520, replacement: 521, reveal: 526,
  place: 527, changePosition: 528, tribute: 531, detachMonster: 532, link: 533,
  retain: 534, attack: 549, target: 551, negate: 573, operate: 574, fieldFirst: 575,
} as const;

const codes = (...values: number[]): ReadonlySet<number> => new Set(values);
const smithLinks = codes(F.requiem, F.sequence, F.sanctity);
const fusionSources = codes(F.tract, F.sequence);
const bystials = codes(F.magnamhut, F.druiswurm, F.baldrake, F.saronir);
const primite = codes(F.beryl, F.lordlyLode, F.piercing, F.roar);
const unchainedLow = codes(F.aruha, F.rakea, F.sarama, F.shnara, F.sharara);
const unchainedMain = codes(F.abomination, F.sharvara, F.shyama, F.aruha, F.rakea, F.sarama,
  F.shnara, F.sharara, F.shachihoko);
const unchainedBackrow = codes(F.prison, F.escape, F.chamber, F.reincarnation);
const unchainedLinks = codes(F.yama, F.soulRage, F.soulAnguish, F.soulLord, F.soulOfDisaster, F.unchainedAbomination);
const linkWithOpponent = codes(F.soulRage, F.soulAnguish, F.chamber);
const kisikil = codes(F.liveKisikil, F.frost, F.evilKisikil, F.deal);
const lilla = codes(F.liveLilla, F.treat, F.evilLilla);
const liveTwins = codes(F.liveKisikil, F.liveLilla, F.frost, F.treat);
const evilTwins = codes(F.evilKisikil, F.evilLilla, F.deal, F.troubleSunny);
const beasts = codes(F.regulus, F.lily, F.bull, F.reaper, F.empress, F.duke, F.irregular);
const phaseHandTraps = codes(F.fuwalos, F.purulia, F.meowls, F.droll);
const oneForOneTraps = codes(F.gamma, F.delta, F.lancea, F.impulse);
const pairedSelections = codes(F.bull, F.reaper, F.escape, F.promethean, F.chamber);
const nonMaterialUnselect = codes(...Object.values(F).filter(c => !fusionSources.has(c)));
const noSelectionExemptions: ReadonlySet<number> = new Set();
const materialHints = codes(H.fusion, H.synchro, H.xyz, H.link, H.tribute);
const disposalHints = codes(H.release, H.discard, H.destroy, H.send, H.recycle, H.detach, H.tribute, H.detachMonster);
const strongBosses = codes(F.caesar, F.sp, F.apollousa, F.lars, F.zeus, F.chaosAngel, F.soulRage,
  F.soulLord, F.unchainedAbomination, F.soulOfDisaster, F.troubleSunny, F.regulus, F.aBao, F.goddess,
  F.typhon, F.baldrake);
const mapped = codes(...Object.values(F));
const linkRatings: Readonly<Record<number, number>> = {
  [F.requiem]: 1, [F.sequence]: 2, [F.sanctity]: 3, [F.moon]: 2,
  [F.yama]: 2, [F.soulRage]: 2, [F.soulAnguish]: 3, [F.soulLord]: 3, [F.soulOfDisaster]: 4,
  [F.unchainedAbomination]: 4, [F.deal]: 1, [F.evilKisikil]: 2, [F.evilLilla]: 2, [F.troubleSunny]: 4,
  [F.ip]: 2, [F.sp]: 2, [F.goddess]: 5, [F.apollousa]: 4, [F.aBao]: 4, [F.promethean]: 3, [F.lyna]: 2,
};
const lightFiends = codes(F.engraver, F.redTears, F.lurrie, F.requiem, F.sequence, F.sanctity,
  F.desirae, F.fusionLacrima, F.moon, F.piti, F.exciton, F.goddess);
const rankSixFiends = codes(F.engraver, F.fusionLacrima, F.mirror, F.necroquip, F.sharvara, F.shyama);

type Deck = { main: readonly number[]; extra: readonly number[]; side?: readonly number[] };
type Card = GuardrailCard & {
  race?: number; attribute?: number; alias?: number; status?: number; parameter?: number;
  tribute?: number; available?: number; description?: number; direct?: boolean; forced?: boolean;
  overlays?: readonly number[]; equippedTo?: PublicTarget; specialSummoned?: boolean;
};
type Choice = { label: string; value: number; card?: Card | null; descriptionId?: number };
type Prompt = GuardrailPrompt & {
  card?: Card; cards?: Card[]; selected?: Card[]; mandatory?: Card[];
  choices?: Choice[]; places?: PublicTarget[]; count?: number; target?: number; mode?: number;
  forced?: boolean; hint?: number | string; filters?: readonly number[];
};
type State = {
  session?: string; turn: number; turnPlayer: number; phase: number; lp: number[];
  cards: Card[]; prompt?: Prompt | null; counts?: Record<string, number>[];
};
type Answer = { value: number } | { indices: number[] } | { counts: number[] } | { cancel: true };
type Decision = { answer: Answer; reason: string; code?: number };
type Action = {
  code: number; description: number; kind: 'activate' | 'summon' | 'attack'; key: string;
  declaration?: number;
  dropletCount?: number;
  dropletType?: number;
  calledTarget?: PublicTarget & { code: number };
  calledCode?: number;
  fromHand?: boolean;
};
type Link = PublicEffect & { index: number; targets: PublicTarget[]; action?: Action; fromHand?: boolean };

const atk = (c: Card) => Math.max(0, c.attack ?? c.baseAttack ?? 0);
const level = (c: Card) => c.level || (rankSixFiends.has(c.code) || bystials.has(c.code) || c.code === F.driver ? 6 : c.code === F.lubellion ? 8 : 0);
const isLight = (c: Card) => Boolean((c.attribute ?? 0) & LIGHT) || lightFiends.has(c.code);
const isDarkDragon = (c: Card) => bystials.has(c.code) ||
  Boolean((c.attribute ?? 0) & DARK && (c.race ?? 0) & 0x2000);
const isLink = (c: Card) => Boolean((c.type ?? 0) & LINK || linkRatings[c.code]);
const isEffect = (c: Card) => Boolean((c.type ?? EFFECT) & EFFECT) && !normalMonster(c);
const faceUp = (c: Card) => Boolean((c.position ?? 1) & 5);
const disabled = (c: Card) => c.disabled || Boolean((c.status ?? 0) & 1);
const field = (c: Card) => c.location === MZ || c.location === SZ;
const address = (c: PublicTarget) => `${c.controller}:${c.location}:${c.sequence}`;
const effect = (code: number, description = 0) => Math.floor(description / 16) === code && code > 0 ? description % 16 : -1;
const lightFiend = (c: Card) => lightFiends.has(c.code) || Boolean((c.race ?? 0) & FIEND && (c.attribute ?? 0) & LIGHT);
const fiend = (c: Card) => lightFiend(c) || rankSixFiends.has(c.code) || unchainedMain.has(c.code) ||
  unchainedLinks.has(c.code) || evilTwins.has(c.code) || Boolean((c.race ?? 0) & FIEND);
const matchesCode = (code: number, ...candidates: number[]) => candidates.includes(code);
const normalMonster = (c: Card) => c.code === F.piti || Boolean((c.type ?? 0) & NORMAL && !((c.type ?? 0) & TOKEN));
const BOARD_WIPES = new Set([F.nibiru, 12580477, 53129443, 14532163, 15693423]);
const impulseLockedMonster = (c: Card) => {
  if ((c.type ?? 0) & 6) return false;
  const attr = c.attribute ?? 0;
  if (attr) return Boolean(attr & 25);
  return isLight(c) || matchesCode(c.code, F.lubellion, F.beryl, F.apollousa, F.lyna, F.m7, F.gamma,
    F.nibiru, F.ogre, F.lancea, F.droll, F.fuwalos, F.meowls, F.regulus, F.lily);
};
const lockFrom = (c: Pick<PublicEffect, 'card' | 'effect' | 'location'>) =>
  (c.card === F.evilKisikil || c.card === F.evilLilla) && c.effect === 1 ? 'extra' :
    (c.card === F.aruha || c.card === F.rakea || c.card === F.shnara) && c.effect === 0 ? 'all' : undefined;

function rank<T>(items: readonly T[], score: (item: T) => number) {
  return items.map((item, index) => ({ item, index, score: score(item) }))
    .sort((a, b) => b.score - a.score || a.index - b.index);
}

class Memory {
  turn = 0;
  processed = 0;
  session: string | undefined;
  chain: Link[] = [];
  resolving = 0;
  used = new Set<string>();
  destroyed = new Set<number>();
  normalSummons = new Set<string>();
  locks = new Set<'all' | 'extra'>();
  equips = new Map<string, string>();
  lastSummons = new Set<number>();
  pendingSummons = new Set<number>();
  intent?: Action;
  canceled = new Set<string>();
  attacker?: Card;
  hint = 0;
  attackedXyz = false;
  fusionTarget = 0;
  drollResolved = false;
  drawTaxResolved = false;
  enemyTaxes = new Map<number, number>();
  impermColumns = new Set<number>();
  attacked = new Set<string>();
  directAttackLocked = false;
  sharvaraOnField = false;
  damageHalved = false;
  zeroDamage = false;
  dominusImpulseLock = false;
  handImpulseSeqs = new Set<number>();
  lodeSummon = false;
  lodeAnnounced = false;
  decisions = 0;
  trace: (Decision & { turn: number; opcode: number })[] = [];

  observe(state: State, history: readonly NativeMessage[]) {
    if (this.session !== state.session || this.processed > history.length) {
      this.session = state.session;
      this.turn = -1;
      this.processed = 0;
      this.equips.clear();
      this.dominusImpulseLock = false;
      this.handImpulseSeqs.clear();
    }
    if (this.turn !== state.turn) this.newTurn(state.turn);
    for (const msg of history.slice(this.processed)) {
      // Core-specific relation/hint payloads are separate from shared chain/move parsing.
      if ([2, 50, 53, 55, 60, 62, 63, 83, 93, 95, 110].includes(msg.opcode)) this.relation(msg);
      if (![40, 50, 62, 70, 72, 73, 74, 75, 76].includes(msg.opcode)) continue;
      for (const e of parseNativeMessages([msg])) {
        switch (e.kind) {
          case 'new_turn': this.newTurn(state.turn); break;
          case 'move':
            if (e.code === F.sharvara && e.prevController === 0 && e.prevLocation === MZ) this.sharvaraOnField = false;
            if (e.destroyedByEffect && e.prevController === 0) this.destroyed.add(e.code);
            break;
          case 'sp_summoning':
            if (e.controller === 1) this.pendingSummons.add(e.code);
            break;
          case 'chaining': {
            const offset = effect(e.code, e.desc);
            const link: Link = {
              card: e.code, owner: e.controller, location: e.location, sequence: e.sequence,
              effect: Math.max(offset, 0), description: e.desc, index: e.chainIndex || this.chain.length + 1,
              key: `chain:${e.chainIndex || this.chain.length + 1}`, targets: [],
            };
            if (link.owner === 0 && this.intent?.kind === 'activate' && this.intent.code === e.code)
              link.action = this.intent;
            if (link.owner === 0 && link.card === F.impulse) {
              link.fromHand = link.location === HAND || Boolean(link.action?.fromHand) ||
                this.handImpulseSeqs.delete(link.sequence ?? -1);
            }
            this.chain.push(link);
            if (link.owner === 0) this.used.add(`${e.code}:${offset >= 0 ? offset : e.location}`);
            break;
          }
          case 'chain_solving': this.resolving = e.chainIndex; break;
          case 'chain_negated': {
            const link = this.chain.find(x => x.index === e.chainIndex);
            if (link) link.disabled = true;
            break;
          }
          case 'chain_solved': {
            const link = this.chain.find(x => x.index === e.chainIndex);
            if (link) {
              link.resolved = true;
              const lock = lockFrom(link);
              if (lock && !link.disabled && link.owner === 0) this.locks.add(lock);
              if (!link.disabled && link.card === F.droll) this.drollResolved = true;
              if (!link.disabled && link.owner === 0 && isDrawTax(link.card))
                this.drawTaxResolved = true;
              if (!link.disabled && link.owner === 1 && isDrawTax(link.card))
                this.enemyTaxes.set(link.card, (this.enemyTaxes.get(link.card) ?? 0) + 1);
              if (!link.disabled && link.owner === 0) {
                if (link.card === F.sp && (link.effect === 0 || link.description === 221)) this.directAttackLocked = true;
                if (link.card === F.prosperity) this.damageHalved = true;
                if (link.card === F.exciton) this.zeroDamage = true;
                if (link.card === F.impulse && link.fromHand) this.dominusImpulseLock = true;
                if (link.card === F.sharvara && link.location === HAND) this.sharvaraOnField = true;
              }
              if (link.owner === 0 && link.card === F.lordlyLode && !link.disabled &&
                  (link.effect === 2 || this.lodeAnnounced)) this.lodeSummon = true;
            }
            this.resolving = 0;
            break;
          }
          case 'chain_end':
            this.chain = [];
            this.resolving = 0;
            this.intent = undefined;
            this.fusionTarget = 0;
            this.lodeAnnounced = false;
            this.handImpulseSeqs.clear();
            this.hint = 0;
            break;
        }
      }
    }
    this.processed = history.length;
  }

  private newTurn(turn: number) {
    this.turn = turn;
    this.chain = [];
    this.resolving = 0;
    this.used.clear();
    this.canceled.clear();
    this.destroyed.clear();
    this.normalSummons.clear();
    this.enemyTaxes.clear();
    this.impermColumns.clear();
    this.handImpulseSeqs.clear();
    this.attacked.clear();
    this.directAttackLocked = this.damageHalved = this.zeroDamage = false;
    this.locks.clear();
    this.lastSummons.clear();
    this.pendingSummons.clear();
    this.intent = this.attacker = undefined;
    this.hint = 0;
    this.lodeSummon = this.attackedXyz = this.lodeAnnounced = this.drawTaxResolved = this.drollResolved = false;
    this.fusionTarget = 0;
  }

  private relation(msg: NativeMessage) {
    const b = Uint8Array.from(msg.raw.match(/../g) ?? [], byte => Number.parseInt(byte, 16));
    const gps = (i: number): PublicTarget => ({ controller: b[i], location: b[i + 1], sequence: b[i + 2] });
    if (msg.opcode === 2 && b.length === 7 && b[1] === 3 && b[2] === 0)
      this.hint = new DataView(b.buffer).getUint32(3, true);
    if (msg.opcode === 2 && b.length === 7 && b[1] === 11) {
      const link = this.chain.find(x => x.index === this.resolving);
      const col = link?.sequence ?? -1;
      if (link?.card === F.imperm && link.owner === 1 && link.location === SZ && !link.disabled &&
          col >= 0 && col < 5 && new DataView(b.buffer).getUint32(3, true) === 1 << (8 + col))
        this.impermColumns.add(4 - col);
    }
    if (msg.opcode === 60 && b.length === 9 && b[5] === 0) this.normalSummons.add(address(gps(5)));
    if (msg.opcode === 62 && b.length >= 9) {
      if (!this.pendingSummons.size) this.lastSummons.clear();
      if (b[5] === 1) this.pendingSummons.add(artworkCode(new DataView(b.buffer).getUint32(1, true) & 0x7fffffff));
      else this.pendingSummons.add(0);
    }
    if (msg.opcode === 63) {
      this.lastSummons = new Set(this.pendingSummons);
      this.pendingSummons.clear();
      if (this.intent?.kind === 'summon') this.intent = undefined;
    }
    if (msg.opcode === 83 && b.length === 2 + b[1] * 4) {
      const link = this.chain.at(-1);
      if (link && !link.resolved && !this.resolving)
        for (let i = 2; i < b.length; i += 4) link.targets.push(gps(i));
    }
    if (msg.opcode === 93 && b.length === 9) this.equips.set(address(gps(1)), address(gps(5)));
    if (msg.opcode === 95 && b.length === 5) this.equips.delete(address(gps(1)));
    if (msg.opcode === 50 && b.length === 17) {
      const movedCode = artworkCode(new DataView(b.buffer).getUint32(1, true) & 0x7fffffff);
      const from = gps(5), to = gps(9);
      if (movedCode === F.impulse && from.controller === 0) {
        if (from.location === HAND && to.controller === 0 && to.location === SZ && (b[12] & 5))
          this.handImpulseSeqs.add(to.sequence);
        else if (from.location === SZ) this.handImpulseSeqs.delete(from.sequence);
      }
      if (from.location === MZ || from.location === SZ) this.moveEquip(from, to);
      if (from.location === MZ && this.attacked.delete(address(from)) && to.location === MZ)
        this.attacked.add(address(to));
      if (this.normalSummons.delete(address(from)) && to.location === MZ) this.normalSummons.add(address(to));
    }
    if (msg.opcode === 53 && b.length === 10 && b[9] & 10) this.moveEquip(gps(5));
    if (msg.opcode === 55 && b.length === 17) {
      const first = gps(5), second = gps(13);
      const a = address(first), z = address(second);
      const swap = (key: string) => key === a ? z : key === z ? a : key;
      this.equips = new Map([...this.equips].map(([equip, target]) => [swap(equip), swap(target)]));
      this.normalSummons = new Set([...this.normalSummons].map(swap));
    }
    if (msg.opcode === 110 && b.length === 9 && b[1] === 0) {
      this.attacked.add(address(gps(1)));
      if ((this.attacker?.type ?? 0) & 0x800000) this.attackedXyz = true;
    }
  }

  private moveEquip(from: PublicTarget, to?: PublicTarget) {
    const old = address(from);
    for (const [equip, target] of this.equips) {
      if (equip !== old && target !== old) continue;
      this.equips.delete(equip);
      if (to && to.location === from.location) {
        const next = address(to);
        this.equips.set(equip === old ? next : equip, target === old ? next : target);
      }
    }
  }
}

class Turn {
  readonly p: Prompt;
  readonly own: Card[];
  readonly board: Card[];
  readonly backrow: Card[];
  readonly hand: Card[];
  readonly gy: Card[];
  readonly foes: Card[];
  readonly foeField: Card[];
  readonly foeGy: Card[];
  readonly chains: Link[];
  readonly frame: UtilityFrame;
  readonly ownTurn: boolean;
  readonly inBattle: boolean;
  readonly hint: number;
  readonly source: number;
  private signature?: string;

  constructor(readonly state: State, readonly deck: Deck, readonly mem: Memory) {
    this.p = state.prompt!;
    this.own = state.cards.filter(c => c.controller === 0);
    this.board = this.own.filter(c => c.location === MZ && faceUp(c));
    this.backrow = this.own.filter(c => c.location === SZ);
    this.hand = this.own.filter(c => c.location === HAND);
    this.gy = this.own.filter(c => c.location === GY);
    this.foeField = state.cards.filter(c => c.controller === 1 && field(c));
    this.foes = this.foeField.filter(c => c.location === MZ);
    this.foeGy = state.cards.filter(c => c.controller === 1 && c.location === GY);
    this.ownTurn = state.turnPlayer === 0;
    this.inBattle = state.phase >= 0x08 && state.phase <= 0x80;
    this.chains = mem.chain.filter(x => !x.resolved && !x.disabled);
    const equipped = new Set(mem.equips.values());
    this.frame = { cards: state.cards.map(c => equipped.has(address(c)) ? { ...c, equipped: true } : c), chains: this.chains, used: mem.used, turnPlayer: state.turnPlayer,
      phase: state.phase, turn: state.turn, lp: state.lp };
    this.hint = Number(this.p.hint) || mem.hint;
    this.source = this.selectionSource();
  }

  private fail(reason: string): never {
    throw new Error(`FiendsmithPilePilot: ${reason} (opcode=${this.p.opcode}, turn=${this.state.turn}, source=${this.source || 0}, hint=${this.hint})`);
  }

  private has(code: number, loc: number) {
    return this.own.some(c => c.code === code && c.location === loc);
  }

  private inDeck(code: number, extra = false) {
    const loc = extra ? EXTRA : DECK;
    const initial = extra ? this.deck.extra : this.deck.main;
    if (this.own.some(c => c.location === loc) || this.state.counts?.[0]?.[loc] === 0) return this.has(code, loc);
    return initial.filter(x => x === code).length >
      this.own.filter(c => c.code === code && c.location !== loc).length;
  }

  private used(code: number, offset = 0, location?: number) {
    return this.mem.used.has(`${code}:${offset}`) || location !== undefined && this.mem.used.has(`${code}:${location}`);
  }

  private slots() {
    return 5 - this.own.filter(c => c.location === MZ && c.sequence < 5).length;
  }

  private selectionSource(): number {
    const explicit = resolvePromptCardCode(this.p);
    if (explicit) return explicit;
    const resolving = this.mem.chain.find(c => c.index === this.mem.resolving);
    if (resolving) return resolving.card;
    if (this.mem.intent) return this.mem.intent.code;
    const top = this.chains.at(-1);
    return top?.owner === 0 ? top.card : 0;
  }

  private boardSignature() {
    // Zone order in a pile and native prompt/packet IDs are incidental. Field slots, overlays,
    // statuses that change play, and actual resources determine whether a retry is useful.
    return this.signature ??= JSON.stringify([
      this.state.turn, this.state.phase, this.state.turnPlayer, this.state.lp,
      this.state.counts?.map(counts => [DECK, HAND, MZ, SZ, GY, BANISHED, EXTRA].map(zone => counts[zone] ?? null)),
      this.state.cards.map(c => [
        c.controller, c.location, field(c) ? c.sequence : null, c.code, c.position ?? 0,
        field(c) ? [atk(c), c.defense ?? 0, !!disabled(c), c.type ?? 0, c.attribute ?? 0, c.race ?? 0,
          c.level ?? 0, c.link ?? 0, c.overlays?.slice().sort(), c.equippedTo && address(c.equippedTo)] : null,
      ]).map(card => JSON.stringify(card)).sort(),
      [...this.mem.equips].sort(),
    ]);
  }

  private action(kind: Action['kind'], c: Card, description = 0): Action {
    const fieldSlot = field(c) ? c.sequence : '';
    return { kind, code: c.code, description,
      key: `${this.boardSignature()}:${kind}:${c.code}:${c.location}:${fieldSlot}:${description}` };
  }

  private selectionAction() {
    const link = this.mem.chain.find(x => x.index === this.mem.resolving) ??
      this.mem.chain.findLast(x => !x.resolved && x.owner === 0 && x.card === this.source);
    const intent = this.mem.intent;
    return link?.action ?? (intent?.code === this.source ? intent : undefined);
  }

  private abortSelection(reason: string, action = this.selectionAction()): Decision {
    if (action) this.mem.canceled.add(action.key);
    return { answer: { cancel: true }, reason: action ? `${reason}; action cooled on unchanged board` : reason,
      code: action?.code ?? this.source };
  }

  private crossoutCopy(code: number) {
    // Crossout needs a proven remaining copy, not a reconstruction from the opening list.
    return this.own.find(c => c.location === DECK && c.code === code &&
      !((c.type ?? 0) & (TOKEN | extraTypes)) && (!c.alias || artworkCode(c.alias) === c.code));
  }

  private crossoutTarget() {
    const enemy = this.topEnemy();
    return enemy && this.crossoutCopy(enemy.card)?.code;
  }

  private crossoutDeclaration() {
    const chosen = this.selectionAction()?.declaration;
    const words = this.p.filters;
    if (!chosen || !words?.length || !this.crossoutCopy(chosen)) return undefined;
    // Native Crossout publishes a postfix disjunction of exact card IDs.
    // An alternate print that appears in the whitelist does not make an unlisted ID legal.
    if (words.length % 3 !== 2) return undefined;
    let allowed = false;
    for (let i = 0; i < words.length; i += i ? 3 : 2) {
      if (words[i + 1] !== announceIsCode || i > 0 && words[i + 2] !== announceOr) return undefined;
      if (words[i] === chosen) allowed = true;
    }
    return allowed ? chosen : undefined;
  }

  private detail(c: Card): Card {
    return publicSelectionDetails(c, this.state.cards);
  }

  private gear(c: Card) {
    return this.backrow.filter(e => faceUp(e) &&
      (e.equippedTo ? address(e.equippedTo) : this.mem.equips.get(address(e))) === address(c));
  }

  private negateCapacity(c: Card) {
    return this.gear(c).reduce((n, e) => n + (e.link || linkRatings[e.code] || 0), 0);
  }

  private boss(c: GuardrailCard) {
    return c.controller === 0 && c.location === MZ &&
      (strongBosses.has(c.code) || c.code === F.desirae && this.negateCapacity(c) > 0 ||
        c.code === F.evilKisikil && this.gy.some(x => lilla.has(x.code)) ||
        c.code === F.evilLilla && this.gy.some(x => kisikil.has(x.code)));
  }

  private topEnemy() {
    const top = this.chains.at(-1);
    return top?.owner === 1 ? top : undefined;
  }

  private threat() {
    const enemy = this.topEnemy();
    return enemy ? assessPublicEffect(enemy, this.frame).priority : 0;
  }

  private removal(c: Card, mode: RemovalMode = 'destroy', targeted = true) {
    return publicFieldRemovalValue(c, undefined, { ...this.frame, mode, targeted, proactive: this.ownTurn });
  }

  private graveValue(c: Card) {
    return publicGraveRemovalValue(c, this.frame);
  }

  private reflectBlocker(c: Card) {
    return this.ownTurn && c.controller === 1 && c.location === MZ && faceUp(c) &&
      REFLECT_DAMAGE_MONSTERS.has(c.code) && this.board.some(x => atk(x) > 0) &&
      !this.foes.some(x => address(x) !== address(c) && this.board.some(y => this.safeAttack(y, [x])));
  }

  private spOnSummonTarget() {
    return this.foeField.some(c => this.removal(c, 'banish') >= 45 || this.reflectBlocker(c) &&
      this.removal(c, 'banish') > 0) || this.foeGy.some(c => this.graveValue(c) >= 75);
  }

  private liveNegate(c: Card, targeted = true) {
    if (disabled(c) || !field(c) || !faceUp(c) || targeted && !publicMonsterTargetable(c, this.frame)) return -100;
    const link = this.chains.findLast(x => x.owner === 1 && x.card === c.code &&
      x.location === c.location && x.sequence === c.sequence);
    if (link && !publicProtocolProtection(link, this.frame))
      return Math.max(50, assessPublicEffect(link, this.frame).priority);
    const known = publicNegationTargetValue(c, { ...this.frame, targeted });
    if (known) return known;
    if (c.location === SZ) return (c.type ?? 0) & 0x160000 ? 60 : 0;
    return (c.type ?? 0) & EFFECT ? strongBosses.has(c.code) ? 78 : 35 : 0;
  }

  private enemyTarget(c: Card) {
    return this.topEnemy()?.targets.some(t => address(t) === address(c));
  }

  private canRecruit() {
    return [F.redTears, F.engraver].some(c => this.has(c, HAND) || this.inDeck(c));
  }

  private smithStarter() {
    return this.inDeck(F.requiem, true) && this.canRecruit() &&
      (this.has(F.tract, HAND) || this.has(F.engraver, HAND) || this.has(F.redTears, HAND) || this.has(F.lurrie, HAND));
  }

  private graveFiends() {
    return this.gy.filter(lightFiend);
  }

  private rankBodies() {
    return this.board.filter(c => level(c) === 6 && !c.rank);
  }

  private fusionScore(code: number) {
    if (code === F.fusionLacrima) return this.inDeck(F.caesar, true) &&
      (this.has(F.engraver, GY) || this.rankBodies().some(fiend) || this.own.some(c => c.location === BANISHED && c.code === F.engraver)) ? 280 : 187;
    if (code === F.desirae) return (this.has(F.sequence, GY) || this.has(F.sequence, MZ) ||
      this.has(F.requiem, GY) || this.has(F.sanctity, MZ)) && !this.has(F.desirae, MZ) ? 250 : 155;
    if (code === F.necroquip) return this.own.some(c => c.location === HAND && !matchesCode(c.code, F.ash, F.droll)) ? 175 : 120;
    return 90;
  }

  private canFuse(src: number) {
    const available = src === F.sequence ? this.graveFiends() :
      [...this.hand, ...this.board].filter(c => lightFiend(c) && !this.boss(c));
    return this.inDeck(F.fusionLacrima, true) && available.length >= 2 ||
      this.inDeck(F.desirae, true) && available.length >= 3 && available.some(c => c.code === F.engraver) ||
      src === F.sequence && this.inDeck(F.necroquip, true) && this.gy.filter(fiend).length >= 2;
  }

  private usefulPop(c: Card) {
    if (this.boss(c)) return -450;
    if (c.location === SZ && unchainedBackrow.has(c.code) && !faceUp(c) && !this.used(c.code, 1))
      return this.unchainedDeckBody() ? 320 : 95;
    if (c.location === MZ && unchainedMain.has(c.code) && !matchesCode(c.code, F.sharvara, F.abomination, F.sharara) &&
        !this.used(c.code, 1) && this.unchainedDeckBody(c.code)) {
      if (c.code === F.shachihoko) return this.wipeValue(c.code, 'destroy', true) > 90 ? 305 : -170;
      return 265 - atk(c) / 100;
    }
    if (c.code === F.sharvara && this.inDeck(F.escape) && !this.used(F.sharvara, 1, GY)) return 230;
    if (this.enemyTarget(c)) return 175;
    return 65 - atk(c) / 35 - (this.gear(c).length ? 70 : 0);
  }

  private unchainedDeckBody(exclude = 0) {
    return [...unchainedMain].some(c => c !== exclude && this.inDeck(c));
  }

  private wipeValue(exclude: number, mode: RemovalMode, monstersOnly = false) {
    const enemies = (monstersOnly ? this.foes : this.foeField).reduce((n, c) => n + Math.max(0, this.removal(c, mode, false)), 0);
    const own = this.own.filter(c => field(c) && c.code !== exclude && (!monstersOnly || c.location === MZ))
      .reduce((n, c) => n + (this.boss(c) ? 115 : mode === 'destroy' && this.usefulPopForWipe(c) ? 0 : 35), 0);
    return enemies - own;
  }

  private excitonValue(c: Card) {
    return excitonGain(this.state, c, x => this.boss(x) ? 115 : this.usefulPopForWipe(x) ? 0 : 35,
      x => this.removal(x, 'destroy', false));
  }

  private usefulPopForWipe(c: Card) {
    return unchainedMain.has(c.code) && c.code !== F.shachihoko || unchainedBackrow.has(c.code) && !faceUp(c);
  }

  private normalScore(c: Card) {
    const guard = guardNormalSummon(c.code, level(c));
    if (guard !== undefined) return guard;
    if (oneForOneTraps.has(c.code) || c.code === F.driver) return -250;
    if (c.code === F.shnara && [...unchainedLow].some(x => x !== c.code && this.inDeck(x))) return 164;
    if ((c.code === F.liveKisikil || c.code === F.liveLilla) && !this.own.some(x => x.location === MZ) &&
      !this.used(c.code) && this.twinPartnerAvailable(c.code)) return c.code === F.liveKisikil ? 173 : 170;
    if (c.code === F.beryl && [...primite].some(x => x !== F.beryl && this.inDeck(x))) return 155;
    if (c.code === F.redTears && !this.used(F.redTears) && (this.inDeck(F.engraver) || this.inDeck(F.requiem, true))) return 150;
    if (lightFiend(c) && this.inDeck(F.requiem, true) && this.canRecruit() && !this.board.some(lightFiend)) return 100;
    if (unchainedMain.has(c.code) && this.inDeck(F.yama, true) &&
        (this.board.some(fiend) || this.backrow.some(x => this.usefulPop(x) >= 200) && this.has(F.sharvara, HAND))) return 113;
    if (c.code === F.condemnedMaiden && this.hand.some(x => x.code === F.piercing || x.code === F.called)) return 85;
    return this.state.turn > 1 && atk(c) >= 1500 ? 50 : -100;
  }

  private twinPartnerAvailable(code: number) {
    const partners = kisikil.has(code) ? [F.liveLilla, F.treat] : [F.liveKisikil, F.frost];
    return partners.some(x => this.inDeck(x) || this.has(x, HAND));
  }

  private canSpendMaterial(c: Card, destination: number) {
    if (destination === F.zeus) return zeusBase(c) && zeusGain(this.state.cards, c, x => this.boss(x) ? 115 : 35) >= 75;
    if (destination === F.typhon && spentInterruption(c)) return true;
    if (!this.boss(c)) return true;
    if (destination === F.troubleSunny) return matchesCode(c.code, F.evilKisikil, F.evilLilla);
    if (destination === F.lubellion && c.code === F.baldrake) {
      // A lone Baldrake cannot pay its own tribute. Regained turns it into follow-up.
      return this.inDeck(F.regained) && !this.board.some(x => address(x) !== address(c) && !this.boss(x) &&
        (isLight(x) || (x.attribute ?? 0) & DARK));
    }
    return false;
  }

  private extraMaterialReady(destination: number, reserve?: Card) {
    const available = this.board.filter(c => (!reserve || address(c) !== address(reserve)) && this.canSpendMaterial(c, destination));
    const levelCount = (n: number, predicate = (_c: Card) => true) =>
      available.filter(c => level(c) === n && !c.rank && !isLink(c) && predicate(c)).length;
    if (destination === F.lubellion) return available.some(c => isDarkDragon(c) && level(c) >= 6);
    if (destination === F.caesar) return levelCount(6, fiend) >= 2;
    if (matchesCode(destination, F.m7, F.lars)) return levelCount(6) >= 2;
    if (destination === F.exciton) return levelCount(4) >= 2;
    if (destination === F.zeus) return available.length > 0;
    if (destination === F.typhon) return available.some(c => atk(c) === Math.max(...this.board.map(atk)));
    if (destination === F.mirror) return available.some(c => this.gear(c).length &&
      [...available, ...this.hand, ...this.backrow].some(x => address(x) !== address(c) && fiend(x)));
    if (destination === F.chaosAngel) {
      const byLevel = available.filter(x => level(x) > 0 && !x.rank && !isLink(x));
      const lightOrDark = (c: Card) => isLight(c) || Boolean((c.attribute ?? 0) & DARK);
      return byLevel.some(tuner => {
        if (level(tuner) >= 10 || !((tuner.type ?? 0) & 0x1000) && !lightOrDark(tuner)) return false;
        const others = byLevel.filter(c => c !== tuner && !((c.type ?? 0) & 0x1000) && lightOrDark(c));
        const fills = (start: number, left: number): boolean => left === 0 || others.some((c, i) =>
          i >= start && level(c) <= left && fills(i + 1, left - level(c)));
        return fills(0, 10 - level(tuner));
      });
    }
    const rating = linkRatings[destination];
    if (!rating) return true;
    const pool = destination === F.goddess ? [...available, ...this.foes.filter(faceUp)] : available;
    const min = destination === F.goddess ? 4 : rating === 1 ? 1 : 2;
    const matchesGroup = (group: Card[]) => {
      if (group.filter(c => c.controller === 1).length > 1) return false;
      switch (destination) {
        case F.requiem: return group.every(lightFiend);
        case F.moon:
        case F.sp:
        case F.goddess:
        case F.promethean: return group.every(isEffect);
        case F.sequence:
        case F.sanctity: return group.some(lightFiend);
        case F.yama: return group.every(fiend);
        case F.soulRage:
        case F.soulAnguish:
        case F.soulOfDisaster: return group.some(c => unchainedLinks.has(c.code) ||
          matchesCode(c.code, F.abomination, F.sharvara, F.shyama));
        case F.soulLord:
        case F.aBao: return group.some(fiend);
        case F.unchainedAbomination: return group.some(isLink);
        case F.deal:
        case F.evilKisikil: return group.some(c => kisikil.has(c.code));
        case F.evilLilla: return group.some(c => lilla.has(c.code));
        case F.troubleSunny: return group.some(c => evilTwins.has(c.code));
        case F.ip: return group.every(c => !isLink(c));
        case F.apollousa: return new Set(group.map(c => c.code)).size === group.length &&
          group.every(c => !((c.type ?? 0) & TOKEN));
        case F.lyna: return group.some(isLight);
        default: return true;
      }
    };
    const fits = (start: number, remaining: number, group: Card[]): boolean => {
      if (remaining === 0) return group.length >= min && matchesGroup(group);
      for (let i = start; i < pool.length; i++) {
        const card = pool[i];
        const link = card.link || linkRatings[card.code] || 1;
        const next = [...group, card];
        if (fits(i + 1, remaining - 1, next) || link > 1 && link <= remaining && fits(i + 1, remaining - link, next)) return true;
      }
      return false;
    };
    return fits(0, rating, []);
  }

  private fiendSummonsOnly() {
    return this.mem.locks.has('all') || this.mem.sharvaraOnField && this.board.some(c => c.code === F.sharvara);
  }

  private summonTax(...origins: number[]) {
    if (!this.ownTurn || this.drawLocked()) return 0;
    const taxes = this.mem.enemyTaxes;
    return (taxes.get(HAND_TRAPS.maxx) ?? 0) +
      (origins.includes(HAND) ? taxes.get(F.purulia) ?? 0 : 0) +
      (origins.some(x => x === DECK || x === EXTRA) ? taxes.get(F.fuwalos) ?? 0 : 0) +
      (origins.some(x => x === GY || x === BANISHED) ? taxes.get(F.meowls) ?? 0 : 0);
  }

  private taxAdjusted(score: number, draws: number, payoff = false) {
    if (!draws || score <= 0) return score;
    const established = this.board.some(c => this.boss(c) && !disabled(c));
    if (established && (!payoff || draws > 1)) return -110;
    return score - draws * (payoff ? 65 : 100);
  }

  private directLethal() {
    if (this.mem.zeroDamage) return false;
    return this.ownTurn && !this.mem.directAttackLocked && !this.foes.length &&
      this.board.filter(c => (c.position ?? 1) & 1 && !this.mem.attacked.has(address(c)))
        .reduce((sum, c) => sum + atk(c), 0) >= this.state.lp[1] * (this.mem.damageHalved ? 2 : 1);
  }

  private battleLethal() {
    if (!this.ownTurn || this.state.turn <= 1 || this.mem.zeroDamage) return false;
    if (this.directLethal()) return true;
    const attackers = this.board.filter(c => ((c.position ?? 1) & 1) && atk(c) > 0 && !this.mem.attacked.has(address(c)));
    const need = this.state.lp[1] * (this.mem.damageHalved ? 2 : 1);
    if (attackers.reduce((sum, c) => sum + atk(c), 0) < need) return false;
    const memo = new Map<number, number>();
    const visit = (avail: number, defs: number): number => {
      if (!avail) return 0;
      if (!defs) return this.mem.directAttackLocked ? 0 :
        attackers.reduce((sum, c, i) => sum + (avail & (1 << i) ? atk(c) : 0), 0);
      const key = (avail << this.foes.length) | defs;
      const cached = memo.get(key);
      if (cached !== undefined) return cached;
      let best = 0;
      for (let i = 0; i < attackers.length; i++) {
        const bit = 1 << i;
        if (!(avail & bit)) continue;
        const a = attackers[i];
        if (a.direct && !this.mem.directAttackLocked) best = Math.max(best, atk(a) + visit(avail ^ bit, defs));
        for (let j = 0; j < this.foes.length; j++) {
          const tBit = 1 << j;
          const f = this.foes[j];
          if (!(defs & tBit) || !f.code || !this.safeAttack(a, [f])) continue;
          const defending = Boolean((f.position ?? 1) & 12);
          const stat = defending ? f.defense ?? 0 : atk(f);
          if (atk(a) <= stat) continue;
          const dmg = defending ? 0 : atk(a) - stat;
          best = Math.max(best, dmg + visit(avail ^ bit, defs ^ tBit));
        }
      }
      memo.set(key, best);
      return best;
    };
    return visit((1 << attackers.length) - 1, (1 << this.foes.length) - 1) >= need;
  }

  private calledRevivalTarget(): (PublicTarget & { code: number }) | undefined {
    let topEnemy = -1;
    for (let i = this.chains.length - 1; i >= 0; i--) {
      if (this.chains[i].owner === 1 && !this.chains[i].disabled && !this.chains[i].resolved) {
        topEnemy = i;
        break;
      }
    }
    if (topEnemy < 0) return undefined;
    return calledRevivalTargetInstance(
      { code: F.called, controller: 0, location: HAND },
      { cards: this.state.cards, chains: this.chains.slice(0, topEnemy + 1) },
    );
  }

  private spBoardWipeThreat() {
    const top = this.topEnemy();
    if (!top) return false;
    const wipe = publicEffectClearsBoard(top) || BOARD_WIPES.has(top.card);
    return wipe && this.board.length + this.foes.filter(faceUp).length >= 2 &&
      this.board.some(x => this.boss(x) && !disabled(x));
  }

  private specialScore(c: Card) {
    const guard = guardTurnOneExtraSummon(c.code, this.state.turn);
    if (guard !== undefined) return guard;
    if ((this.fiendSummonsOnly() ||
        c.location === EXTRA && this.mem.locks.has('extra')) && !fiend(c)) return -240;
    if (c.code === F.requiem) {
      if (!this.canRecruit() || this.board.some(x => x.code === F.requiem)) return -60;
      const keepNormal = this.mem.lodeSummon && this.board.filter(lightFiend).every(normalMonster) &&
        (this.has(F.piercing, HAND) || this.has(F.piercing, SZ));
      return keepNormal ? -70 : this.taxAdjusted(184,
        this.summonTax(EXTRA) + this.summonTax(DECK) + this.summonTax(EXTRA), false);
    }
    if (c.code === F.moon) return this.inDeck(F.requiem, true) && this.canRecruit() &&
      !this.board.some(lightFiend) && this.board.filter(x => !this.boss(x)).length >= 2
        ? this.taxAdjusted(152, this.summonTax(EXTRA) * 3) : -90;
    if (c.code === F.sequence) {
      const potential = this.graveFiends().length + this.board.filter(x => lightFiend(x) && !this.boss(x)).length;
      return potential >= 3 && this.inDeck(F.desirae, true) || potential >= 2 && this.inDeck(F.fusionLacrima, true) ||
        this.canFuse(F.sequence) ? this.taxAdjusted(193, this.summonTax(EXTRA) * 2, true) : -60;
    }
    if (c.code === F.sanctity) return this.gy.some(x => x.code === F.engraver || x.code === F.desirae || x.code === F.fusionLacrima) &&
      this.board.filter(x => !this.boss(x)).length >= 2 ? 170 : -130;
    if (c.code === F.caesar) return this.rankBodies().filter(fiend).filter(x => !this.boss(x)).length >= 2 ? this.taxAdjusted(216, this.summonTax(EXTRA), true) : -80;
    if (c.code === F.mirror) return this.board.some(x => this.gear(x).length && !this.boss(x)) ? 148 : -100;
    if (c.code === F.lubellion) return this.inDeck(F.regained) && !this.has(F.regained, SZ) &&
      this.board.some(x => bystials.has(x.code) && (!this.boss(x) || x.code === F.baldrake)) ? 182 : -70;
    if (c.code === F.lars || c.code === F.m7) return this.rankBodies().filter(x => !this.boss(x)).length >= 2 ?
      c.code === F.lars ? this.taxAdjusted(200, this.summonTax(EXTRA), true) :
        this.foeField.length || this.mem.attackedXyz ? this.taxAdjusted(155, this.summonTax(EXTRA), true) :
        this.has(F.engraver, GY) && !this.has(F.engraver, HAND) && this.inDeck(F.tract) &&
          !this.foeGy.some(x => this.has(F.regained, SZ) && (isLight(x) || (x.attribute ?? 0) & DARK))
          ? this.taxAdjusted(143, this.summonTax(EXTRA)) : -90 : -120;
    if (c.code === F.yama) return !this.mem.lodeSummon && !this.used(F.yama) && this.board.filter(x => fiend(x) && !this.boss(x)).length >= 2 ? 196 : -90;
    if (c.code === F.soulRage) return !this.has(F.soulRage, MZ) ? 200 : -80;
    if (c.code === F.soulAnguish) return this.foes.some(x => this.removal(x, 'send') > 45) ? 209 : -80;
    if (c.code === F.soulLord) return this.board.some(x => this.usefulPop(x) >= 200) ? 182 : 124;
    if (c.code === F.unchainedAbomination || c.code === F.soulOfDisaster) return 167;
    if (c.code === F.deal) return this.board.some(c => c.code === F.liveKisikil && !this.used(F.deal)) ? 199 : -90;
    if (c.code === F.frost) return this.board.some(x => lilla.has(x.code)) ? 156 : -40;
    if (c.code === F.evilKisikil || c.code === F.evilLilla) {
      if (this.has(c.code, MZ) || this.mem.lodeSummon) return -80;
      return c.code === F.evilKisikil && this.has(F.evilLilla, MZ) ? 212 : c.code === F.evilLilla ? 205 : 202;
    }
    if (c.code === F.troubleSunny) return this.has(F.evilKisikil, MZ) && this.has(F.evilLilla, MZ) ? 233 : 130;
    if (c.code === F.ip) return this.extraAnswer() && this.board.filter(x => !this.boss(x)).length >= 2 ? 128 : -70;
    if (c.code === F.sp) {
      const activationMaterial = this.board.some(x => this.canSpendMaterial(x, F.sp) && (x.type ?? 0) & extraTypes);
      return activationMaterial && this.spOnSummonTarget() ? this.taxAdjusted(199, this.summonTax(EXTRA), true) :
        this.board.some(x => this.boss(x)) || this.ownTurn && this.state.turn > 1 && this.board.some(x => atk(x) >= 2400) ? -90 : 120;
    }
    if (c.code === F.goddess) return this.foes.some(x => this.removal(x, 'send', false) >= 75) ? 218 : -100;
    if (c.code === F.apollousa) return this.board.filter(x => !this.boss(x)).length >= 3 ? 197 : -75;
    if (c.code === F.aBao) return this.hand.length && (this.gy.length || this.foeField.length) ? 162 : -50;
    if (c.code === F.chaosAngel) {
      if (this.foeField.some(x => this.removal(x, 'banish') >= 85 || this.reflectBlocker(x))) return 220;
      return this.foeField.length ? 184 : this.board.some(x => this.boss(x)) ? -85 : 130;
    }
    if (c.code === F.promethean) return this.has(c.code, GY) || !this.gy.some(x => (x.attribute ?? 0) & 4) ? -90 : 135;
    if (c.code === F.lyna) return this.foeGy.some(x => (x.attribute ?? 0) & LIGHT) ? 147 : -70;
    if (c.code === F.zeus) return this.state.phase === MAIN2 && this.extraMaterialReady(F.zeus) ? 218 : -85;
    if (c.code === F.typhon) return this.state.turn > 1 && this.foes.length &&
      !this.board.some(x => this.boss(x) && !spentInterruption(x)) ? 75 : -150;
    if (c.code === F.exciton) return !(this.state.phase === MAIN1 && this.battleLethal()) &&
      this.excitonValue(c) >= 85 ? 205 : -90;
    if (c.code === F.trapEater) return this.foeField.some(x => x.location === SZ && faceUp(x)) ? 195 : -70;
    return mapped.has(c.code) ? 85 : -150;
  }

  private extraAnswer() {
    return [F.sp, F.goddess, F.apollousa, F.aBao, F.unchainedAbomination].some(x => this.inDeck(x, true));
  }

  private drawLocked() {
    return this.chains.some(x => x.card === F.droll) || this.mem.drollResolved;
  }

  private liveBanish(c: Card) {
    const top = this.topEnemy();
    if (top?.targets.some(t => address(t) === address(c)) && publicEffectRevivesFromGrave(top)) return 350;
    return c.controller === 1 ? 180 + this.graveValue(c) :
      lightFiend(c) ? c.code === F.engraver || smithLinks.has(c.code) ? -100 : 35 :
        bystials.has(c.code) && this.has(F.regained, SZ) ? -40 : 100;
  }

  private bystialActivation(c: Card, offset: number) {
    if (c.location === HAND) {
      if (this.fiendSummonsOnly()) return -120;
      const eligible = [...this.foeGy, ...this.gy].filter(x =>
        Boolean((x.attribute ?? 0) & (LIGHT | DARK)) || lightFiend(x) || bystials.has(x.code) || x.code === F.lubellion);
      const value = Math.max(0, ...eligible.map(x => this.liveBanish(x)));
      if (value >= 350) return 253;
      if (this.ownTurn && value >= 35 && (this.rankBodies().length > 0 || this.inDeck(F.lubellion) ||
          this.has(F.lubellion, GY) || c.code === F.magnamhut || this.foeField.length)) {
        const tax = this.summonTax(HAND);
        const liveDisruption = this.board.some(x => this.boss(x) && !disabled(x)) ||
          this.backrow.some(x => !disabled(x) && matchesCode(x.code, F.imperm, F.piercing, F.called, F.crossout,
            F.escape, F.chamber, F.impulse, F.judgment, F.warning, F.droplet));
        if (tax > 0 && liveDisruption) return -110;
        return this.taxAdjusted(156, tax, false);
      }
      if (!this.ownTurn && value >= 260 && !this.inBattle || !this.ownTurn && this.state.phase === END && value >= 220) return 156;
      return -100;
    }
    if (c.code === F.magnamhut && c.location === MZ) return 219;
    if (c.code === F.baldrake && c.location === MZ && (offset === 1 || offset === -1)) {
      const victim = this.foes.some(x => (this.mem.lastSummons.has(x.code) || !this.mem.lastSummons.size) &&
        (x.type ?? 0) & 0x48020c0 && this.removal(x, 'banish') >= 55);
      const tribute = this.board.some(x => x.code !== c.code && !this.boss(x) &&
        (lightFiend(x) || (x.attribute ?? 0) & (LIGHT | DARK)));
      return victim && tribute ? 224 : -105;
    }
    if (c.code === F.druiswurm && c.location === GY)
      return this.foes.some(x => this.removal(x, 'send') > 45) ? 212 : -100;
    if (c.code === F.saronir && c.location === GY)
      return this.inDeck(F.lubellion) || [...bystials].some(x => x !== c.code && this.inDeck(x)) || this.inDeck(F.regained) ? 205 : -60;
    if (c.code === F.magnamhut && this.state.phase === END) return this.drawLocked() ? -90 : 215;
    return -90;
  }

  private activation(c: Card, description = 0): number {
    const n = effect(c.code, description);
    const top = this.topEnemy();
    const threat = this.threat();
    if (field(c) && disabled(c)) return -200;
    if (c.location === SZ && this.mem.impermColumns.has(c.sequence)) return -220;
    if (this.mem.dominusImpulseLock && impulseLockedMonster(c)) return -220;
    if (phaseHandTraps.has(c.code) || c.code === HAND_TRAPS.maxx) {
      if (!guardHandTrapPhase(c.code, this.ownTurn, this.state.phase, this.state.phase === END)) return -180;
      if (c.code === F.droll)
        return !this.drawLocked() && !this.mem.drawTaxResolved ? 210 : -110;
      if (c.code === HAND_TRAPS.maxx) return !this.drawLocked() && !this.mem.drawTaxResolved &&
        (this.state.phase <= MAIN1 || top && publicEffectSpecialSummons(top)) ? 191 : -110;
      const responding = top && c.code !== F.droll && publicEffectSpecialSummons(top);
      const frame = responding ? { ...this.frame, phase: 8, chains: [top] } : this.frame;
      return drawHandTrapScore(c, frame, {
        drawLocked: this.drawLocked(), ownDrawTaxActive: this.mem.drawTaxResolved,
        opponentDrawTaxActive: this.mem.enemyTaxes.size > 0, canContinueWithoutSearch: false,
      }) ?? -110;
    }
    if (GENERIC_HANDTRAPS.has(c.code)) {
      if (top?.disabled || top && this.mem.chain.some(x => x.owner === 0 && !x.disabled && x.index > top.index)) return -120;
      return standardHandTrapScore(c, this.frame, {
        stopDraw: () => this.smithStarter(), protectBoard: this.board.some(x => this.boss(x)),
        preserveLightRoute: false, priorityFieldTargets: strongBosses, breakingBoard: this.state.turn > 1,
        minimumAshThreat: 55, minimumFieldThreat: 55,
      }) ?? additionalHandTrapScore(c, this.frame) ?? -100;
    }
    if (c.code === F.gamma || c.code === F.delta)
      return this.fiendSummonsOnly() ? -110 : top && threat >= 48 || top && this.ownTurn && this.smithStarter() ? 235 : -100;
    if (c.code === F.lancea) return !this.ownTurn && (top && this.foeGy.length || this.foeGy.some(x => this.graveValue(x) >= 95)) ? 174 : -80;
    if (c.code === F.impulse) {
      if (c.location === HAND) {
        if (!top) return -100;
        const lightVital = !this.mem.dominusImpulseLock &&
          (this.own.some(x => lightFiends.has(x.code) || x.code === F.tract) ||
            this.inDeck(F.engraver) || this.inDeck(F.requiem, true));
        return lightVital ? (threat >= 95 ? 195 : -100) : (threat >= 55 ? 208 : -90);
      }
      return top || this.mem.lastSummons.size ? 208 : -90;
    }
    if (c.code === F.judgment || c.code === F.warning) return top || this.mem.lastSummons.size ? 208 : -90;
    if (c.code === F.called) {
      const target = this.calledRevivalTarget()?.code ?? drawInterruptionCounterTarget(c, this.frame) ??
        calledEffectTarget(c, this.frame) ?? calledRevivalTarget(c, this.frame) ??
        (this.ownTurn && top && this.foeGy.some(x => x.code === top.card) ? top.card : undefined);
      return target ? 240 : -85;
    }
    if (c.code === F.crossout) return this.crossoutTarget() && (threat >= 55 || this.ownTurn) ? 239 : -105;
    if (c.code === F.droplet || c.code === F.chalice) {
      const cost = c.code === F.chalice || [...this.hand, ...this.backrow, ...this.board].some(x => x.code !== c.code && !this.boss(x));
      return cost && this.foes.some(x => this.liveNegate(x, c.code === F.chalice) >= (this.ownTurn ? 72 : 80)) &&
        (this.ownTurn || top || this.inBattle) ? 216 : -100;
    }
    if (c.code === F.talent) return this.ownTurn && (!this.drawLocked() || this.foes.length || (this.state.counts?.[1]?.[HAND] ?? 0) > 0) ? 172 : -105;
    if (c.code === F.monsterReborn) return this.slots() > 0 && this.ownTurn &&
      [...this.gy, ...this.foeGy].some(x => fiend(x) || level(x) === 6 || (x.type ?? 0) & EFFECT) ? 137 : -90;
    if (c.code === F.evenly) return this.foeField.length >= this.own.filter(field).length + 2 ? 226 : -90;
    if (c.code === F.typhoon) return this.foeField.some(x => x.location === SZ && faceUp(x)) ? 181 : -80;
    if (c.code === F.fragrance) return !this.ownTurn && this.state.phase <= MAIN1 ? 168 : -90;
    if (c.code === F.mistake) return !this.ownTurn && threat >= 55 ? 180 : -90;
    if (c.code === F.slothPot) return this.ownTurn && !this.drawLocked() && this.gy.length >= 3 ? 140 : -90;
    const spell = boardSpellScore(c, this.frame, { drawLocked: this.drawLocked(), drawProhibited: false,
      ownValue: x => strongBosses.has(x.code) ? 115 : 35 });
    if (spell !== undefined) return spell;

    if (this.mem.lodeSummon && c.location === MZ && this.ownTurn &&
        !this.mem.normalSummons.has(address(c)) && c.code !== F.lordlyLode) return -180;
    if (c.code === F.engraver) {
      if (c.location === HAND) return !this.drawLocked() && !this.has(F.tract, HAND) &&
        (this.inDeck(F.tract) || this.inDeck(F.paradise) && this.has(F.desirae, MZ)) ? 212 : -100;
      if (c.location === GY) return this.ownTurn && this.slots() > 0 && this.graveFiends().some(x => address(x) !== address(c)) &&
        (this.inDeck(F.sequence, true) || this.inDeck(F.caesar, true) && this.rankBodies().some(fiend) ||
          this.inDeck(F.mirror, true) || this.state.turn > 1) ?
          this.taxAdjusted(202, this.summonTax(GY) + this.summonTax(EXTRA), this.rankBodies().length > 0) : -80;
      return this.gear(c).length + this.mem.equips.size + this.backrow.filter(x => x.equippedTo).length > 0 &&
        this.foes.some(x => this.removal(x, 'send') >= 55) ? 223 : -100;
    }
    if (c.code === F.tract) {
      if (c.location === GY) return this.canFuse(F.tract) ? this.taxAdjusted(176, this.summonTax(EXTRA), true) : -80;
      return !this.drawLocked() && (this.has(F.lurrie, HAND) || this.inDeck(F.lurrie) ||
        this.inDeck(F.redTears) && !this.has(F.redTears, HAND)) ? 216 : -85;
    }
    if (c.code === F.lurrie) return c.location === GY && this.slots() > 0 ? this.taxAdjusted(259, this.summonTax(GY)) : -90;
    if (c.code === F.redTears) {
      if (c.location === GY || n === 1)
        return this.slots() > 0 && this.gy.some(x => x.code === F.sanctity || x.code === F.requiem && this.canRecruit() ||
          x.code === F.sequence && this.has(F.desirae, MZ)) ? 180 : -100;
      return this.inDeck(F.engraver) || this.inDeck(F.tract) || this.inDeck(F.paradise) ? 250 : -80;
    }
    if (c.code === F.requiem) {
      if (c.location === MZ && n !== 1 && this.canRecruit()) {
        const sources = [this.has(F.engraver, HAND) || this.has(F.redTears, HAND) ? HAND : 0,
          this.inDeck(F.engraver) || this.inDeck(F.redTears) ? DECK : 0].filter(Boolean);
        return this.taxAdjusted(245, Math.min(...sources.map(loc => this.summonTax(loc))) + this.summonTax(EXTRA) * 2);
      }
      return this.canEquipSmith(c) ? 183 : -100;
    }
    if (c.code === F.sequence) {
      if (c.location === MZ && n !== 1 && this.canFuse(F.sequence)) return this.taxAdjusted(238, this.summonTax(EXTRA), true);
      return this.canEquipSmith(c) ? 232 : -100;
    }
    if (c.code === F.sanctity) return this.slots() > 0 &&
      this.gy.some(x => x.code === F.desirae || x.code === F.engraver || x.code === F.fusionLacrima) ? 207 : -90;
    if (c.code === F.fusionLacrima) {
      if (c.location === GY || n === 1) return this.state.lp[1] <= 1200 || this.graveFiends().length >= 3 ? 192 : -80;
      return this.own.some(x => (x.location === GY || x.location === BANISHED) && lightFiend(x)) ? 257 : -65;
    }
    if (c.code === F.desirae) {
      if (c.location === GY || n === 1) return this.foeField.some(x => this.removal(x, 'send') > 45) ? 228 : -90;
      if (!this.negateCapacity(c)) return -150;
      const locked = top && this.foeField.some(x => x.code === top.card && address(x) === address({
        controller: 1, location: top.location, sequence: top.sequence ?? -1,
      }) && this.liveNegate(x, false) > 25);
      return locked && threat >= 55 ? 255 : this.ownTurn && !top &&
        this.foeField.some(x => this.liveNegate(x, false) >= 105) ? 221 : -105;
    }
    if (c.code === F.paradise) return c.location === GY ? 219 :
      this.board.some(x => x.code === F.desirae) && this.wipeValue(F.desirae, 'send') >= 80 ? 245 : -120;
    if (c.code === F.caesar) return top && !publicActivationNegationProtected(top, this.frame) &&
      (publicEffectSpecialSummons(top) || assessPublicEffect(top, this.frame).kind === 'summon' || n === 0) && threat >= 35 ? 256 : -130;
    if (c.code === F.necroquip) return c.location === GY ? 171 :
      this.hand.some(x => this.normalScore(x) >= 100) ? 161 : -110;
    if (c.code === F.mirror) return 220;
    if (c.code === F.condemnedMaiden) return this.hand.some(x => matchesCode(x.code, F.piercing, F.called, F.droplet, F.chalice)) ? 138 : -95;
    if (c.code === F.moon) return this.inDeck(F.goddess, true) && this.foes.length && this.board.length >= 3 ? 154 : -105;

    if (bystials.has(c.code)) return this.bystialActivation(c, n);
    if (c.code === F.lubellion) return c.location === HAND ?
      !this.drawLocked() && [...bystials].some(x => this.inDeck(x)) ? 169 : -110 :
      this.inDeck(F.regained) && !this.has(F.regained, SZ) ? 233 : -95;
    if (c.code === F.regained) return n === 0 && this.drawLocked() ? -120 : n === 1 && this.fiendSummonsOnly() ? -105 : 211;
    if (c.code === F.beryl) {
      if (c.location === GY || n === 2) return 214;
      if (n === 1) return this.inDeck(F.piti) && this.has(F.lordlyLode, SZ) &&
        !this.board.some(lightFiend) && !this.unchainedDeckBody() ? 130 : -90;
      return [F.lordlyLode, F.piercing, F.roar].some(x => this.inDeck(x)) ? 240 : -80;
    }
    if (c.code === F.lordlyLode) {
      if (n === 2 || c.location === SZ && faceUp(c) && n < 0) {
        const needsFieldSmith = this.board.some(x => !disabled(x) &&
          (x.code === F.requiem && this.canRecruit() && !this.used(F.requiem) ||
           x.code === F.sequence && this.canFuse(F.sequence) && !this.used(F.sequence))) ||
          this.smithStarter() && !this.used(F.requiem) && !this.used(F.sequence);
        if (needsFieldSmith) return -110;
        return this.slots() > 0 && !this.fiendSummonsOnly() && !this.mem.lodeSummon &&
          (this.inDeck(F.piti) || this.has(F.piti, HAND) || this.has(F.piti, GY)) &&
          !this.board.some(x => x.code === F.piti) ? this.board.some(lightFiend) ? 115 : 165 : -110;
      }
      return !this.drawLocked() && [F.beryl, F.piercing, F.roar].some(x => this.inDeck(x)) ? 206 : -95;
    }
    if (c.code === F.piercing) {
      if (c.location === GY || n === 1) return this.ownTurn ? 191 : -100;
      return this.foeField.some(x => faceUp(x) && (this.liveNegate(x) >= 55 || this.removal(x, 'banish') >= 72)) &&
        (this.ownTurn || top || this.inBattle) ? 229 : -105;
    }
    if (c.code === F.roar) return c.location === GY ? this.foes.length ? 206 : -85 :
      this.state.lp[0] > 2500 && !this.own.some(x => x.location === MZ) && this.inDeck(F.piti) ? 149 : -105;

    if (unchainedMain.has(c.code) || unchainedBackrow.has(c.code) || unchainedLinks.has(c.code))
      return this.unchainedActivation(c, n);
    if (liveTwins.has(c.code) || evilTwins.has(c.code) || c.code === F.sunnySnitch)
      return this.twinActivation(c, n);
    if (beasts.has(c.code)) return this.beastActivation(c, n);
    if (c.code === F.crossCounter) return top && threat >= 65 ? 242 : -100;
    if (matchesCode(c.code, F.charge, F.standUp, F.ring)) return this.ownTurn ? 175 : -85;
    if (c.code === F.sp) {
      if (n === 1) {
        const threatened = this.board.some(x => this.enemyTarget(x)) || this.spBoardWipeThreat();
        const goodOpponent = this.foes.some(x => this.removal(x, 'banish') >= 75);
        return top && (threatened || goodOpponent && !this.ownTurn) ? 235 : -130;
      }
      // If the board is open and our smaller attackers already have lethal, keep direct attacks available.
      return !this.directLethal() && this.spOnSummonTarget() ? 219 : -130;
    }
    if (c.code === F.ip) return !this.ownTurn && this.extraAnswer() &&
      this.board.some(x => x.code !== c.code && !this.boss(x)) &&
      (this.foes.length || this.state.phase === END) ? 185 : -105;
    if (c.code === F.goddess) return n === 0 ? this.foes.length ? 234 : -90 : top ? 247 : -90;
    if (c.code === F.apollousa) return top && atk(c) >= 800 && threat >= 52 ? 247 : -100;
    if (c.code === F.aBao) return n === 1 ? this.drawLocked() ? -90 : 211 :
      this.foeField.some(x => this.removal(x) >= 65) || this.enemyTarget(c) ||
      this.ownTurn && this.gy.some(x => x.code === F.desirae || x.code === F.engraver) ? 207 : -115;
    if (c.code === F.promethean) return c.location === GY || n === 1 ?
      this.board.some(x => (x.attribute ?? 0) & 4 && !this.boss(x)) && this.foes.length ? 217 : -95 : 209;
    if (c.code === F.lyna) return 187;
    if (c.code === F.chaosAngel) return this.foeField.length ? 228 : -105;
    if (c.code === F.m7) return this.foes.length || this.gy.some(x => x.code === F.engraver) ? 183 : -80;
    if (c.code === F.lars) return top && this.foeField.some(x => this.liveNegate(x) >= 52) && threat >= 55 ? 252 : -105;
    if (c.code === F.exciton)
      return !(this.ownTurn && this.state.phase === MAIN1 && this.battleLethal()) &&
        this.excitonValue(c) >= 80 ? 240 : -100;
    if (c.code === F.zeus) return zeusReload(description) ? 218 : zeusWipe(c, this.chains,
      zeusGain(this.state.cards, c, x => this.boss(x) ? 115 : 35) >= 75) ? 246 : -100;
    if (c.code === F.typhon) return this.foes.some(x => this.removal(x, 'return', false) >= 55) ? 215 : -100;
    return -160;
  }

  private canEquipSmith(equip: Card) {
    return this.board.some(c => lightFiend(c) && !smithLinks.has(c.code) && !((c.type ?? 0) & LINK) &&
      (c.code === F.desirae || equip.code === F.requiem && this.ownTurn &&
        this.inDeck(F.mirror, true) && this.board.filter(x => fiend(x) && !this.boss(x)).length +
        this.hand.filter(fiend).length >= 2 && !this.gear(c).length));
  }

  private unchainedActivation(c: Card, n: number) {
    const float = this.unchainedDeckBody(c.code);
    const popping = this.own.filter(x => field(x) && address(x) !== address(c))
      .some(x => this.usefulPop(x) >= 170);
    const foe = this.foeField.some(x => this.removal(x) >= 45);
    if (c.code === F.yama) return c.location === GY || n === 1 ?
      this.slots() > 0 && [...this.gy, ...this.hand].some(x => x.code !== c.code && fiend(x)) ? 242 : -100 :
      this.drawLocked() ? -90 : 251;
    if (c.code === F.prison || c.code === F.reincarnation) {
      if (c.location === GY && c.code === F.prison) return float ? 242 : -100;
      if (c.code === F.reincarnation && n === 1)
        return popping && this.gy.filter(x => unchainedMain.has(x.code) || unchainedBackrow.has(x.code)).length >= 1 ? 195 : -95;
      return this.drawLocked() ? -90 : 219;
    }
    if (c.code === F.escape || c.code === F.chamber) {
      if (c.location === GY || n === 1) return float && this.slots() > 0 ? 251 : -90;
      if (c.code === F.chamber) return this.foes.some(x => faceUp(x) && this.removal(x, 'send') >= 45) &&
        this.board.some(x => unchainedLinks.has(x.code) && x.code !== F.yama) ? 239 : -100;
      return this.own.some(x => field(x) && address(x) !== address(c) &&
        (unchainedMain.has(x.code) || unchainedLinks.has(x.code) || unchainedBackrow.has(x.code)) &&
        this.foeField.some(y => this.removal(y) + (this.enemyTarget(x) ? Math.max(65, this.usefulPop(x)) : this.usefulPop(x)) >= 90))
        ? 235 : -100;
    }
    if (c.code === F.sharvara) {
      if (c.location === GY) return [...unchainedBackrow].some(x => this.inDeck(x)) ? 249 : -90;
      return (popping || this.board.some(x => this.enemyTarget(x) && fiend(x) && !this.boss(x))) && this.slots() > 0 ? 237 : -115;
    }
    if (c.code === F.shyama) return c.location === GY ?
      popping && this.slots() > 0 ? 215 : -105 : popping && this.foeField.some(x => x.location === SZ) ? 224 : -105;
    if (c.code === F.shnara && n !== 1 && c.location === MZ)
      return [...unchainedLow].some(x => x !== c.code && this.inDeck(x)) ? 260 : -90;
    if (c.code === F.sarama && n !== 1 && c.location === MZ)
      return this.gy.some(x => unchainedBackrow.has(x.code)) ? 219 : -110;
    if (matchesCode(c.code, F.aruha, F.rakea, F.sarama, F.shnara))
      return c.location === GY || n === 1 ? float && this.slots() > 0 ? 241 : -100 : popping ? 210 : -110;
    if (c.code === F.abomination) return c.location === MZ || n === 1 ? foe ? 226 : -100 : this.slots() > 0 ? 210 : -95;
    if (c.code === F.sharara) return c.location === GY || n === 1 ? 219 :
      popping && this.hand.some(x => x.code !== c.code && fiend(x)) ? 213 : -95;
    if (c.code === F.shachihoko) return n === 1 || c.location === GY ?
      this.wipeValue(c.code, 'destroy', true) > 75 ? 230 : -110 : popping ? 197 : -120;
    if (c.code === F.soulRage || c.code === F.soulAnguish) {
      if (c.location === GY || n === 1) return this.gy.some(x => x.code !== c.code && fiend(x)) ? 211 : -100;
      return this.foes.some(x => faceUp(x) && this.removal(x, 'send') >= 55) ? 238 : -105;
    }
    if (c.code === F.soulLord) return n === 1 || c.location === GY ? this.topEnemy() ? 238 : -95 :
      this.foes.some(x => this.liveNegate(x) >= 50) && this.board.some(x => this.usefulPop(x) >= 165) ? 235 : -100;
    if (c.code === F.soulOfDisaster) return n === 0 ?
      this.gy.some(x => fiend(x) && (this.mem.destroyed.has(x.code) || !this.mem.processed)) ? 216 : -95 :
        foe || popping ? 224 : -100;
    if (c.code === F.unchainedAbomination) return foe ? 219 : -100;
    return -110;
  }

  private twinActivation(c: Card, n: number) {
    if (c.code === F.sunnySnitch) return !this.drawLocked() && [...liveTwins].some(x => this.inDeck(x)) ? 211 : -95;
    if (c.code === F.liveKisikil || c.code === F.liveLilla)
      return this.slots() > 0 && this.twinPartnerAvailable(c.code) ? 260 : -95;
    if (c.code === F.deal) return (this.inDeck(F.treat) || this.inDeck(F.evilLilla, true)) ? 246 : -105;
    if (c.code === F.frost) return c.location === GY && this.drawLocked() ? -100 : 199;
    if (c.code === F.treat) {
      if (c.location === GY || n === 1) return this.slots() > 0 && this.board.some(x => kisikil.has(x.code)) ? 237 : -90;
      const other = this.chains.at(-2);
      return this.topEnemy() && other?.owner === 0 &&
        (liveTwins.has(other.card) || other.card === F.sunnySnitch) ? 250 : -105;
    }
    if (c.code === F.troubleSunny) {
      if (c.location === GY || n === 1) return this.foeField.some(x => this.removal(x, 'send', false) >= 55) &&
        this.own.some(x => x.code !== c.code && evilTwins.has(x.code) && [HAND, MZ, DECK].some(l => x.location === l)) ? 234 : -85;
      const partners = this.gy.filter(x => kisikil.has(x.code) || lilla.has(x.code));
      return partners.length && (this.enemyTarget(c) || this.foeField.some(x => this.removal(x) >= 60) ||
        this.state.phase === END && !this.ownTurn || this.inBattle && this.ownTurn && this.foes.length === 0) ? 239 : -100;
    }
    if (c.code === F.evilKisikil || c.code === F.evilLilla) {
      if (n === 0) return c.code === F.evilKisikil ? this.drawLocked() ? -105 : 233 :
        this.foeField.some(x => this.removal(x) > 45) ? 240 : -110;
      const partner = c.code === F.evilKisikil ? lilla : kisikil;
      if (this.slots() <= 0 || !this.gy.some(x => partner.has(x.code))) return -105;
      const spAvailable = this.ownTurn && this.inDeck(F.sp, true) && !this.fiendSummonsOnly() &&
        !this.mem.locks.has('extra') &&
        this.extraMaterialReady(F.sp, c) && this.board.some(x => address(x) !== address(c) &&
          this.canSpendMaterial(x, F.sp) && !!((x.type ?? 0) & extraTypes)) && this.spOnSummonTarget();
      if (spAvailable && !this.enemyTarget(c)) return 155;
      const partnerLive = c.code === F.evilLilla ? !this.drawLocked() : this.foeField.some(x => this.removal(x) > 45);
      return this.ownTurn || partnerLive || this.enemyTarget(c) || this.state.phase === END ? 241 : -95;
    }
    return -100;
  }

  private beastActivation(c: Card, n: number) {
    if (c.location === HAND || c.location === GY && n !== 1)
      return this.own.some(x => x.location === GY && (c.code === F.regulus ? beasts.has(x.code) ||
        Boolean((x.race ?? 0) & 0x20) : (x.race ?? 0) & (c.race ?? 0))) ? 176 : -100;
    if (c.code === F.regulus) return this.topEnemy() && this.threat() >= 55 ? 254 : -110;
    if (c.code === F.bull || c.code === F.reaper)
      return this.foeField.some(x => this.removal(x, c.code === F.bull ? 'destroy' : 'return') >= 65) &&
        this.own.some(x => field(x) && !this.boss(x) && x.code !== c.code) ? 210 : -110;
    if (c.code === F.irregular) return this.foeField.length > 1 ? 223 : -100;
    if (c.code === F.lily) return this.drawLocked() ? -100 : 212;
    return 156;
  }

  private choiceAction(o: Choice, c: Card) {
    if (o.label === '发动' || o.label === '连锁发动') {
      const act = this.action('activate', c, o.descriptionId ?? c.description ?? 0);
      act.fromHand = c.location === HAND;
      return act;
    }
    if (o.label === '特殊召唤' || o.label === '通常召唤') return this.action('summon', c);
    if (o.label === '攻击') return this.action('attack', c);
  }

  private choiceScore(o: Choice): number {
    if (!o.card) {
      switch (o.label) {
        case '进入战斗阶段': return this.directLethal() ? 1500 :
          this.board.some(c => (c.position ?? 1) & 1 && (this.foes.length > 0 || !this.mem.zeroDamage) && this.safeAttack(c)) ? 27 : -35;
        case '进入主要阶段 2': return 20;
        case '结束回合':
        case '不连锁／继续': return 0;
        case '洗切手牌': return -500;
        default: this.fail(`unrecognized command "${o.label}"`);
      }
    }
    const c = this.detail(o.card);
    switch (o.label) {
      case '通常召唤': return this.taxAdjusted(this.normalScore(c), this.ownTurn && !this.drawLocked() ? this.mem.enemyTaxes.get(F.purulia) ?? 0 : 0);
      case '特殊召唤': return this.specialScore(c);
      case '发动':
      case '连锁发动': return this.activation(c, o.descriptionId ?? c.description);
      case '覆盖魔法／陷阱':
        if (this.backrow.some(x => x.code === c.code)) return -60;
        if (unchainedBackrow.has(c.code) && c.code !== F.reincarnation &&
          this.hand.some(x => [F.sharvara, F.aruha, F.rakea, F.shachihoko].some(id => id === x.code)) &&
          this.unchainedDeckBody()) return 230;
        return [F.imperm, F.droplet, F.piercing, F.called, F.crossout, F.escape, F.chamber, F.paradise,
          F.warning, F.judgment, F.impulse, F.fragrance, F.chalice, F.regained].some(id => id === c.code) &&
          (c.code !== F.paradise || this.has(F.desirae, MZ) || this.inDeck(F.desirae, true)) ? 35 : -75;
      case '覆盖怪兽':
        if (!this.foes.length || this.board.length || GENERIC_HANDTRAPS.has(c.code) || oneForOneTraps.has(c.code) ||
          this.normalScore(c) >= 100 || level(c) >= 5) return -90;
        return c.code === F.driver ? -90 : (c.defense ?? 0) >= 1700 ? 9 : -50;
      case '改变表示形式': {
        if (c.type && c.type & LINK) return -100;
        const safe = this.safeAttack(c);
        if (!faceUp(c)) return this.normalScore(c) > 100 || safe ? 62 : -90;
        return (c.position ?? 1) & 4 ? safe && this.state.phase === MAIN1 && this.state.turn > 1 ? 60 : -85 :
          (c.defense ?? 0) > atk(c) && (!safe || this.state.turn === 1) ? 31 : -95;
      }
      case '攻击': {
        const direct = c.direct === true;
        if (!this.safeAttack(c, this.foes, direct)) return -300;
        if (direct || !this.foes.length) {
          if (this.mem.directAttackLocked || this.mem.zeroDamage) return -300;
          return atk(c) >= this.state.lp[1] * (this.mem.damageHalved ? 2 : 1) ? 500 : 155 + atk(c) / 80;
        }
        return 270 - atk(c) / 60 + Math.max(...this.foes.filter(x => this.safeAttack(c, [x])).map(x => this.battleValue(c, x))) / 10;
      }
      default: this.fail(`unrecognized card command "${o.label}"`);
    }
  }

  private safeAttack(c: Card, foes = this.foes, direct = false) {
    return canSafelyAttackTarget(c, foes, x => ({ ...x, attack: atk(x) }), direct, this.frame);
  }

  private battleValue(attacker: Card, defender: Card) {
    return publicBattleAttackValue({ ...attacker, attack: atk(attacker) }, defender, this.frame);
  }

  private command(): Decision {
    const choices = this.p.choices ?? [];
    const forced = this.p.opcode === 16 && this.p.forced;
    const legal = forced && choices.some(o => o.card?.forced) ? choices.filter(o => o.card?.forced) :
      forced ? choices.filter(o => o.card) : choices;
    const options = legal.map(choice => {
      const card = choice.card && this.detail(choice.card);
      return { choice, card, action: card ? this.choiceAction(choice, card) : undefined };
    });
    const allowed = options.filter(({ choice, card, action }) => {
      if (action && this.mem.canceled.has(action.key)) return false;
      if (choice.label === '特殊召唤' && card && (card.location === EXTRA || card.code === F.lubellion))
        return this.extraMaterialReady(card.code);
      return true;
    });
    const best = rank(allowed, o => this.choiceScore(o.choice))[0];
    if (!best) this.fail(options.length ? 'no viable command after canceled-action and material checks' : 'empty command prompt');
    const { choice: o, card: c, action } = best.item;
    this.mem.hint = 0;
    this.mem.intent = action;
    this.mem.fusionTarget = 0;
    if (action?.kind === 'attack' && c) this.mem.attacker = c;
    if (action?.kind === 'activate' && c?.code === F.droplet) {
      action.dropletCount = this.dropletCount();
      const top = this.topEnemy();
      const card = top && this.state.cards.find(x => x.code === top.card && x.controller === top.owner &&
        x.location === top.location && x.sequence === top.sequence);
      action.dropletType = (card?.type ?? 0) & 7;
    }
    if (action?.kind === 'activate' && c?.code === F.crossout) action.declaration = this.crossoutTarget();
    if (action?.kind === 'activate' && c?.code === F.called) {
      action.calledTarget = this.calledRevivalTarget();
      const top = this.topEnemy();
      action.calledCode = action.calledTarget?.code ?? drawInterruptionCounterTarget(c, this.frame) ??
        calledEffectTarget(c, this.frame) ?? (this.ownTurn && top && this.foeGy.some(x => x.code === top.card) ? top.card : undefined);
    }
    return { answer: { value: o.value }, code: c?.code,
      reason: `${forced ? 'mandatory ' : ''}${o.label}${c ? ` ${c.code} (effect ${effect(c.code, o.descriptionId ?? c.description)}, priority ${Math.round(best.score)})` : ' — preserve remaining resources'}` };
  }

  private chooseValue(value: number, reason: string, code = this.source): Decision {
    if (!this.p.choices?.some(o => o.value === value)) this.fail(`missing native choice ${value} for ${reason}`);
    return { answer: { value }, reason, code };
  }

  private yesNo() {
    const description = this.p.description ?? this.p.card?.description ?? 0;
    const code = resolvePromptCardCode(this.p) || (description >= 10000 ? Math.floor(description / 16) : this.source);
    const n = effect(code, description);
    const c = this.p.card;
    let accept: boolean | undefined;
    let reason = 'optional follow-up';
    let action: Action | undefined;
    if (this.p.opcode === 12) {
      const located = c?.location && Number.isInteger(c.sequence) ? this.detail({ ...c, code }) : undefined;
      const candidates = this.own.filter(x => x.code === code && [HAND, MZ, SZ, GY, BANISHED].some(loc => loc === x.location) &&
        (!c?.location || x.location === c.location) &&
        (code !== F.baldrake || n < 0 || x.location === (n === 1 ? MZ : HAND)));
      const known = located ?? rank(candidates, x => this.activation(x, description))[0]?.item;
      if (!known || !code) this.fail('effect confirmation has no source card');
      const generic = guardGenericEffectYn(code, description, { hasFoeFaceUpMonster: this.foes.some(faceUp),
        hasFoeAnyCard: this.foeField.length > 0, foeGyLength: this.foeGy.length });
      action = this.action('activate', known, description);
      action.fromHand = known.location === HAND;
      const score = this.activation(known, description);
      if (description === 96 && (code === F.soulOfDisaster || code === F.ring)) {
        accept = code === F.ring || this.foeField.some(x => faceUp(x) && this.removal(x, 'destroy', false) >= 55) ||
          this.own.some(x => field(x) && faceUp(x) && x.code !== code && this.usefulPop(x) >= 170);
        reason = 'preserve the equipped engine with a profitable destruction replacement';
      } else {
        const bypassGeneric = code === F.sp && n === 1 &&
          (this.board.some(x => this.enemyTarget(x)) || this.spBoardWipeThreat());
        accept = generic === false && !bypassGeneric ? false : score > 0 || generic === true && !mapped.has(code);
        reason = generic === false && !bypassGeneric ? 'shared effect safeguard' : `trigger priority ${score}`;
      }
    } else if (code === F.yama && n === 2 || code === F.reincarnation && n === 2) {
      accept = this.own.some(x => field(x) && this.usefulPop(x) >= 190);
    } else if ((code === F.reincarnation || code === F.sunnySnitch || code === F.ring) && n === 0) {
      accept = !this.drawLocked();
    } else if (code === F.piercing && n === 0) {
      accept = false; // Native already confirms the face-up Normal/Primite condition.
    } else if (code === F.roar && n === 0 || code === F.standUp && n === 0 || code === F.caesar && n === 1) {
      accept = true;
    } else if (code === F.necroquip && n === 0) {
      accept = this.state.lp[0] > 1000;
    } else if (description === F.typhon * 16) {
      accept = this.mem.intent?.code === F.typhon && this.extraMaterialReady(code);
    } else if (code === F.zeus && n === 0 || code === F.m7 && n === 1) {
      accept = code === F.zeus && this.extraMaterialReady(code);
    } else if (code === F.shyama && n === 1 || code === F.shachihoko && n === 4) {
      accept = this.foeField.some(x => (code === F.shachihoko || x.location === SZ) && this.removal(x) >= 45);
    } else if (code === F.shachihoko && n === 2) {
      accept = !this.drawLocked();
    } else if (code === F.shachihoko && n === 3) {
      accept = this.foes.some(x => !((x.type ?? 0) & LINK) && (x.position ?? 0) & 1);
    } else if (code === F.chaosAngel && this.mem.intent?.code === F.chaosAngel) {
      accept = !this.board.some(x => (x.type ?? 0) & 0x1000 && !this.boss(x));
    } else if (fusionSources.has(this.source)) {
      accept = false;
      reason = 'use the Fiendsmith effect’s native fusion pool';
    } else if (description === 30 || description === 31 ||
        this.inBattle && this.mem.attacker && (this.hint === H.attack || /直接攻击/.test(String(this.p.hint)))) {
      accept = !!this.mem.attacker && this.safeAttack(this.mem.attacker, this.foes, description !== 30);
      reason = description === 30 ? 're-evaluate legal attacks after battle replay' : 'take legal direct damage';
    }
    if (accept === undefined) this.fail(`unknown yes/no description ${description} for ${code}`);
    if (accept && action) {
      if (this.mem.canceled.has(action.key)) {
        accept = false;
        reason = 'action cooled on unchanged board';
      } else {
        if (code === F.crossout) action.declaration = this.crossoutTarget();
        this.mem.intent = action;
      }
    }
    return this.chooseValue(accept ? 1 : 0, `${accept ? 'accept' : 'decline'} ${code} — ${reason}`, code);
  }

  private option(): Decision {
    const choices = this.p.choices ?? [];
    if (!choices.length) this.fail('empty option prompt');
    const code = this.source || Math.floor((choices[0].descriptionId ?? 0) / 16);
    const recurring = code === F.fusionLacrima || code === F.sharara;
    const offered = (c: Choice) => c.descriptionId ?? Number(c.label);
    const evaluate = (c: Choice) => {
      const id = offered(c);
      const n = effect(code, id);
      if (recurring) {
        if (id === 1152 || /特殊召唤|special summon/i.test(c.label)) return this.slots() > 0 ? 100 : 10;
        if (id === 1190 || /加入手卡|add to hand/i.test(c.label)) return 50;
      }
      if (code === F.talent) {
        if (n === 0 || /抽|draw/i.test(c.label)) return this.drawLocked() ? -50 : this.smithStarter() ? 77 : 105;
        if (n === 1 || /控制权|control/i.test(c.label))
          return this.foes.some(x => this.removal(x, 'send', false) >= 80) && this.slots() > 0 ? 120 : 25;
        if (n === 2 || /卡组|hand/i.test(c.label)) return 75;
      }
      if (code === F.mirror) {
        if (n === 1) return this.drawLocked() || this.inDeck(F.caesar, true) && this.rankBodies().length >= 2 ? 110 : 40;
        if (n === 2) return this.drawLocked() ? 10 : 100;
      }
      if (code === F.m7) return n === 2 ? this.foes.length ? 100 : 20 : n === 3 ? 70 : -Infinity;
      if (code === F.aBao) return n === 2 ? this.foeField.length ? 110 : 20 : n === 3 ? 90 : -Infinity;
      if (code === F.storm) {
        if (n === 0) return this.foes.filter(x => (x.position ?? 0) & 1)
          .reduce((sum, x) => sum + Math.max(0, this.removal(x, 'destroy', false)), 0);
        if (n === 1) return this.foeField.filter(x => x.location === SZ)
          .reduce((sum, x) => sum + Math.max(0, this.removal(x, 'destroy', false)), 0);
      }
      if (code === F.crossCounter && n >= 1 && n <= 3) return n * 25;
      return -Infinity;
    };
    const best = rank(choices, evaluate)[0];
    if (best.score === -Infinity && choices.length !== 1) this.fail(`unknown option descriptions ${choices.map(offered).join(',')}`);
    return { answer: { value: best.item.value }, code, reason: `choose effect ${offered(best.item)} for ${code}` };
  }

  private search(c: Card) {
    const src = this.source;
    const code = c.code;
    const duplicate = this.has(code, HAND) || this.has(code, SZ) ? 65 : 0;
    if (src === F.engraver) return code === F.tract ? 300 - duplicate : code === F.paradise ? 180 : 50;
    if (src === F.tract) return code === F.lurrie && !this.used(F.lurrie) && !this.has(F.lurrie, HAND) ? 310 :
      code === F.redTears && !this.used(F.redTears) ? 265 - duplicate : code === F.engraver ? 235 - duplicate : 95;
    if (src === F.requiem) {
      if (code === F.redTears) return this.used(F.redTears) ? 155 : 315;
      if (code === F.engraver) return this.used(F.redTears) || this.has(F.engraver, GY) ? 285 : 250;
    }
    if (src === F.redTears || src === F.paradise) {
      if (src === F.paradise && code === F.desirae && this.foeField.length && this.graveFiends().length) return 340;
      if (code === F.engraver) return !this.has(code, GY) && !this.used(code, 2) ? 325 : 125;
      if (code === F.paradise) return this.has(F.desirae, MZ) || !this.inDeck(F.fusionLacrima, true) ? 275 : 170;
      if (code === F.tract) return this.canFuse(F.tract) ? 290 : 185;
      if (code === F.redTears) return !this.has(code, GY) ? 255 : 70;
      if (code === F.requiem) return this.canRecruit() ? 220 : 130;
    }
    if (src === F.lubellion) {
      if (code === F.regained) return 310;
      if (code === F.magnamhut) return 285 - duplicate;
      if (code === F.saronir && !this.has(F.lubellion, GY)) return 280 - duplicate;
      if (code === F.druiswurm) return 260 - duplicate + (this.foes.length ? 15 : 0);
      if (code === F.baldrake) return 239 - duplicate;
    }
    if (src === F.saronir) return code === F.lubellion && !this.has(code, GY) ? 330 :
      code === F.druiswurm && this.has(F.regained, SZ) ? 269 : code === F.magnamhut ? 249 : 105;
    if (src === F.magnamhut) return code === F.lubellion && this.inDeck(F.regained) && !this.has(code, GY) ? 300 - duplicate :
      code === F.druiswurm ? 281 - duplicate : code === F.baldrake ? 259 - duplicate : 220 - duplicate;
    if (src === F.beryl || src === F.lordlyLode || src === F.roar) {
      if (code === F.piti) return 300;
      if (code === F.lordlyLode) return this.has(code, SZ) || this.has(code, HAND) ? 115 : 325;
      if (code === F.beryl) return this.board.some(x => x.code === code) || this.has(code, HAND) ? 125 :
        (this.ownTurn && !this.board.length || !this.has(F.piercing, HAND)) ? 310 : 235;
      if (code === F.piercing) return 291 - duplicate;
      if (code === F.roar) return 163 - duplicate;
    }
    if (src === F.sunnySnitch || liveTwins.has(src) || src === F.deal) {
      if (src === F.deal) return code === F.treat ? 325 : code === F.evilLilla && this.inDeck(F.treat) ? 240 : 165;
      if (code === F.liveKisikil || code === F.liveLilla) return (this.used(code) || this.has(code, MZ) ? 168 : 312) - duplicate;
      if (code === F.treat) return 260 - duplicate;
      if (code === F.frost) return 250 - duplicate;
    }
    if (unchainedMain.has(src) || unchainedBackrow.has(src) || unchainedLinks.has(src)) {
      if (code === F.sharvara) return this.hint === H.summon && this.inDeck(F.soulRage, true) ? 317 :
        (this.own.some(x => field(x) && this.usefulPop(x) >= 190) || src === F.yama ? 322 : 263) - duplicate;
      if (code === F.shnara) return this.hint === H.summon ? 220 : 298 - duplicate;
      if (code === F.prison) return this.hint === H.set && this.has(F.soulRage, MZ) ? 240 : 290 - duplicate;
      if (code === F.chamber) return this.board.some(x => unchainedLinks.has(x.code) && x.code !== F.yama) ? 320 - duplicate : 242;
      if (code === F.escape) return this.board.some(x => unchainedMain.has(x.code) || unchainedLinks.has(x.code)) ? 310 - duplicate : 245;
      if (code === F.abomination) return this.hint === H.summon && this.foeField.length ? 315 : 164;
      if (code === F.sarama) return this.gy.some(x => unchainedBackrow.has(x.code)) ? 295 : 210;
      if (code === F.aruha || code === F.rakea) return 284 - duplicate;
      if (code === F.sharara || code === F.shyama) return 240 - duplicate;
    }
    if (src === F.gamma || src === F.delta) return code === F.driver ? 350 : 50;
    if (beasts.has(src) || src === F.ring || src === F.charge || src === F.standUp)
      return code === F.regulus ? 320 - duplicate : code === F.lily ? 290 - duplicate : 175;
    return (this.normalScore(c) >= 100 ? 175 : 100) - duplicate;
  }

  private revive(c: Card) {
    const src = this.source;
    if (src === F.fusionLacrima || src === F.sanctity) {
      if (c.code === F.engraver) return this.inDeck(F.caesar, true) ? 330 : 290;
      if (c.code === F.desirae) return 320;
      if (c.code === F.redTears) return this.used(F.redTears) ? 150 : 270;
      if (c.code === F.fusionLacrima) return 249;
    }
    if (src === F.redTears) {
      if (c.code === F.sanctity) return 320;
      if (c.code === F.requiem) return this.canRecruit() ? 300 : 90;
      if (c.code === F.sequence) return this.has(F.desirae, MZ) ? 280 : 85;
    }
    if (src === F.troubleSunny || src === F.evilKisikil || src === F.evilLilla) {
      if (c.code === F.evilLilla && this.foeField.length) return 350;
      if (c.code === F.evilKisikil) return 330;
      if (c.code === F.evilLilla) return 320;
      return liveTwins.has(c.code) ? 225 : 80;
    }
    if (src === F.regained) return c.code === F.magnamhut && !this.used(c.code, 0, MZ) ? 325 :
      c.code === F.baldrake && this.board.some(x => x.code !== c.code && !this.boss(x)) ? 299 :
        c.code === F.druiswurm ? 279 : 215;
    if (src === F.yama || src === F.soulOfDisaster) return c.code === F.abomination && this.foeField.length ? 330 :
      c.code === F.soulRage && !this.has(c.code, MZ) ? 315 : c.code === F.shnara ? 245 :
        c.code === F.engraver && this.inDeck(F.caesar, true) ? 289 : this.search(c);
    if (src === F.m7 && c.code === F.engraver && !this.has(F.engraver, HAND)) return 350;
    if (src === F.monsterReborn) return (fiend(c) ? 95 : 0) + (level(c) === 6 ? 65 : 0) + atk(c) / 35 -
      (c.controller === 0 && c.code === F.engraver && !this.used(F.engraver, 2) ? 85 : 0);
    return 125 + atk(c) / 30;
  }

  private recycle(c: Card) {
    const src = this.source;
    if (src === F.engraver || src === F.desirae || src === F.fusionLacrima) {
      if (c.code === F.engraver) return -310;
      if (c.code === F.sequence) return this.has(F.desirae, MZ) && !this.board.some(x => x.code === F.desirae && this.negateCapacity(x)) ? -230 : 140;
      if (c.code === F.requiem) return this.inDeck(F.requiem, true) ? 215 :
        this.has(F.desirae, MZ) || this.has(F.redTears, GY) && !this.has(F.sequence, GY) ? 120 : 260;
      if (c.code === F.moon || c.code === F.lurrie) return 287;
      if (c.code === F.redTears) return this.has(F.requiem, GY) || this.has(F.sanctity, GY) ? 125 : 265;
    }
    if (src === F.regained) return c.controller === 1 ? 130 - this.graveValue(c) :
      c.code === F.engraver || smithLinks.has(c.code) || c.code === F.lurrie ? 305 : 215;
    if (src === F.reincarnation) return unchainedBackrow.has(c.code) ? 235 :
      c.code === F.sharvara || unchainedLinks.has(c.code) ? 205 : 145;
    return this.cost(c);
  }

  private cost(c: Card, material = false) {
    const src = this.source;
    const guard = guardBossCostScore(c, src, x => material ? !this.canSpendMaterial(x, src) : this.boss(x));
    if (guard !== undefined && guard < 0) return guard;
    if (material) {
      if (src === F.sp && this.ownTurn && (c.code === F.evilKisikil || c.code === F.evilLilla) &&
          this.extraMaterialReady(F.sp, c)) return 5;
      if (src === F.requiem) return c.code === F.lurrie ? 350 : c.code === F.moon ? 325 : c.code === F.redTears ? 290 : 120;
      if (src === F.mirror && this.gear(c).length) return 315;
      if (src === F.lubellion) return c.code === F.druiswurm && this.foes.length ? 330 :
        c.code === F.saronir ? 300 : c.code === F.baldrake ? 140 : 205;
      if (src === F.caesar) return c.code === F.fusionLacrima ? 315 : c.code === F.engraver ? 270 : 190;
      if (src === F.evilKisikil || src === F.evilLilla) return liveTwins.has(c.code) || c.code === F.deal ? 290 : 80;
      if (src === F.troubleSunny) return c.code === F.evilKisikil || c.code === F.evilLilla ? 345 : -210;
      if (fusionSources.has(src)) {
        const fusion = this.mem.fusionTarget;
        if (c.code === F.engraver) return fusion === F.desirae ? 345 :
          src === F.tract && !this.has(F.engraver, GY) ? 278 : 65;
        if (c.code === F.sequence && this.inDeck(F.desirae, true)) return 85;
        if (c.code === F.redTears) return this.has(F.sanctity, GY) ? 200 : 270;
        if (c.code === F.lurrie) return src === F.tract && c.location === HAND ? 280 : 255;
        return c.location === GY ? 245 : c.location === HAND ? 165 : 215;
      }
      if (c.code === F.sharvara && [...unchainedBackrow].some(id => this.inDeck(id)) || c.code === F.druiswurm && this.foes.length ||
        c.code === F.saronir && this.inDeck(F.lubellion)) return 310;
      if (c.code === F.yama || c.code === F.deal) return 285;
      if (c.code === F.sequence && this.has(F.desirae, MZ)) return 279;
      if (c.code === F.engraver && !this.used(F.engraver, 2)) return 213;
      if (c.code === F.requiem || c.code === F.lurrie || c.code === F.piti || c.code === F.moon) return 269;
      return 205 - atk(c) / 35;
    }
    if (guard !== undefined) return guard;
    if (c.code === F.lurrie && c.location === HAND && !this.used(F.lurrie)) return 370;
    if (c.code === F.driver) return 280;
    if (src === F.baldrake && c.location === MZ) {
      if (c.code === F.druiswurm && this.foes.length > 1) return 315;
      if (c.code === F.magnamhut || c.code === F.saronir) return 260;
      if (c.code === F.lubellion) return this.has(F.regained, SZ) ? 165 : 80;
    }
    if (c.code === F.sharvara || c.code === F.saronir || c.code === F.tract) return 246;
    if (c.code === F.engraver && !this.has(F.engraver, GY)) return this.used(c.code, 2) ? 135 : 235;
    if (src === F.regulus && beasts.has(c.code) && c.location === SZ) return 330;
    if (smithLinks.has(c.code) && c.location === SZ) return this.gear(this.board.find(x => x.code === F.desirae) ?? c)
      .some(x => address(x) === address(c)) ? -250 : 285;
    const copies = this.own.filter(x => x.code === c.code && x.location === c.location).length;
    if (src === F.droplet && c.location === SZ && faceUp(c) && (c.type ?? 0) & 0x6 && !((c.type ?? 0) & 0x20000)) return 310;
    if (copies > 1) return 213;
    if (GENERIC_HANDTRAPS.has(c.code) || this.normalScore(c) >= 100) return 78;
    return 165 - atk(c) / 70;
  }

  private opponentTarget(c: Card) {
    const src = this.source;
    const top = this.topEnemy();
    if (bystials.has(src) && c.location === GY) return this.liveBanish(c);
    if (src === F.called && c.location === GY) {
      const saved = (this.mem.intent?.code === F.called ? this.mem.intent : undefined) ??
        [...this.chains].reverse().find(x => x.owner === 0 && x.card === F.called)?.action;
      const exact = saved?.calledTarget ?? this.calledRevivalTarget();
      if (exact && address(c) === address(exact) && c.code === exact.code) return 600;
      const source = { code: src, controller: 0, location: HAND };
      let topIdx = -1;
      for (let i = this.chains.length - 1; i >= 0; i--) {
        if (this.chains[i].owner === 1 && !this.chains[i].disabled && !this.chains[i].resolved) {
          topIdx = i;
          break;
        }
      }
      const enemyFrame = topIdx >= 0 ? { ...this.frame, chains: this.chains.slice(0, topIdx + 1) } : this.frame;
      const target = saved?.calledCode ?? exact?.code ??
        drawInterruptionCounterTarget(source, enemyFrame) ?? calledEffectTarget(source, enemyFrame) ??
        calledRevivalTarget(source, enemyFrame) ?? top?.card;
      return target === c.code ? 380 : this.graveValue(c);
    }
    if (src === F.monsterReborn && c.location === GY) return this.revive(c) + (this.graveValue(c) - 45) / 3;
    if (c.location === GY) return 90 + this.graveValue(c);
    if (field(c)) {
      if ([F.desirae, F.droplet, F.imperm, F.chalice, F.lars, F.soulLord].some(id => id === src) &&
          (this.hint === H.negate || this.hint === H.operate || src === F.imperm || src === F.chalice || src === F.lars)) {
        const value = this.liveNegate(c, src !== F.desirae && src !== F.droplet);
        const responds = this.chains.some(x => x.owner === 1 && x.card === c.code && x.location === c.location && x.sequence === c.sequence);
        return (value > 0 && responds ? 260 : 0) + value;
      }
      const mode = this.removalMode();
      const value = this.removal(c, mode, src !== F.troubleSunny && src !== F.droplet && src !== F.typhon);
      return value > 0 ? 100 + value + (this.reflectBlocker(c) && mode !== 'destroy' ? 125 : 0) : value * 10;
    }
    if (c.location === HAND && src === F.talent) return c.code === 0 ? 89 : 110 + (GENERIC_HANDTRAPS.has(c.code) ? 30 : 0);
    return 35;
  }

  private removalMode(): RemovalMode {
    if (this.hint === H.banish || this.source === F.sp || this.source === F.piercing || this.source === F.chaosAngel) return 'banish';
    if (this.hint === H.bounce || this.source === F.m7 || this.source === F.typhon || this.source === F.reaper) return 'return';
    if (this.hint === H.send || this.source === F.troubleSunny || this.source === F.engraver ||
        this.source === F.desirae || linkWithOpponent.has(this.source)) return 'send';
    return 'destroy';
  }

  private selectionScore(c: Card, material: boolean, selected: readonly Card[]) {
    const src = this.source;
    const hint = this.hint;
    if (c.location === EXTRA && c.controller === 0) {
      if (fusionSources.has(src)) return this.fusionScore(c.code);
      if (src === F.paradise || src === F.deal) return this.search(c);
      if (linkWithOpponent.has(src)) {
        if (c.code === F.soulAnguish && src === F.soulRage && this.foes.length >= 2) return 333;
        if (c.code === F.unchainedAbomination || c.code === F.soulOfDisaster) return 310;
      }
      return this.specialScore(c);
    }
    if (this.source === F.zeus && c.location === MZ) return this.canSpendMaterial(c, F.zeus) ? zeusMaterial(c) : -600;
    if (material) return c.controller === 1 ? 350 + Math.max(0, this.removal(c, 'send', false)) : this.cost(c, true);
    if (pairedSelections.has(src) && selected.length && !selected.some(x => x.controller === c.controller))
      return 120 + (c.controller === 1 ? this.opponentTarget(c) : this.usefulPop(c));
    if (c.controller === 1) return this.opponentTarget(c);
    if (c.location & OVERLAY || hint === H.detach || hint === H.detachMonster) return this.cost(c, true);
    if (src === F.sp && (c.location === MZ || c.location === SZ || c.location === GY)) {
      const link = this.mem.chain.findLast(x => x.owner === 0 && x.card === src && !x.resolved);
      const description = link?.description ?? this.selectionAction()?.description;
      if (hint === H.fieldFirst || description === src * 16 || description === 221) return -600;
      if (this.enemyTarget(c)) return 345;
      return c.code === F.sp ? 75 : Math.min(60, this.cost(c));
    }
    if (hint === H.retain) return (this.boss(c) ? 300 : 0) + atk(c) / 20;
    if (hint === H.reveal) return c.code === F.piti ? 310 : c.code === F.beryl ? 245 : 210;
    if (hint === H.equip && c.location === MZ && smithLinks.has(src)) return c.code === F.desirae ? 450 :
      this.gear(c).length ? -95 : c.code === F.redTears ? 290 : 250;
    if (hint === H.equip && (beasts.has(src) || src === F.standUp))
      return c.code === F.regulus && this.has(F.regulus, MZ) ? 100 : c.code === F.lily ? 280 : 215;
    if (src === F.paradise && c.location === MZ) return c.code === F.desirae ? 380 : 100 + atk(c) / 20;
    if (src === F.engraver && c.location === SZ) return this.cost(c);
    if (bystials.has(src) && c.location === GY) return this.liveBanish(c);
    if (hint === H.recycle) return this.recycle(c);
    if (hint === H.destroy || hint === H.replacement)
      return c.location === MZ || c.location === SZ ? this.usefulPop(c) : this.cost(c);
    if (src === F.troubleSunny && hint === H.send && c.location !== GY)
      return c.code === F.deal ? 330 : c.code === F.evilKisikil && this.has(F.evilLilla, GY) ? 250 : 170;
    if (c.location === DECK || c.location === HAND && hint === H.summon && src !== F.yama)
      return this.search(c) - (src === F.requiem ? this.summonTax(c.location) * 115 : 0);
    if (hint === H.normal) return this.normalScore(c);
    if ([F.fusionLacrima, F.regained, F.sanctity, F.redTears, F.monsterReborn, F.troubleSunny, F.yama, F.soulOfDisaster].some(id => id === src) &&
        (c.location === GY || c.location === BANISHED || hint === H.summon)) {
      if (src === F.fusionLacrima && hint === 0 && this.mem.intent?.description === src * 16 + 1) return this.recycle(c);
      if (src === F.regained && c.location === BANISHED) return this.recycle(c);
      return this.revive(c);
    }
    if (c.location === GY || c.location === BANISHED)
      return src === F.engraver ? this.recycle(c) : hint === H.add || hint === H.set || src === F.magnamhut ? this.search(c) : this.revive(c);
    if (hint === H.changePosition && c.location === MZ) return -atk(c) / 20;
    if (disposalHints.has(hint) || c.location === HAND || field(c)) return this.cost(c);
    return 30;
  }

  private dropletCount() {
    return this.foes.filter(x => this.liveNegate(x, false) >= (this.ownTurn ? 72 : 80)).length;
  }

  private select(): Decision {
    const p = this.p;
    const pool = (p.cards ?? []).map(c => this.detail(c));
    const selected = (p.selected ?? []).map(c => this.detail(c));
    const min = p.min ?? 1, max = p.max ?? min;
    if (min < 0 || max < 0 || p.opcode === 15 && max < min) this.fail('invalid selection bounds');
    if (p.opcode === 15 && this.mem.attacker && (this.hint === H.attack || this.hint === 0) &&
        isBattleAttackTargetPrompt(this.ownTurn, this.inBattle, this.chains.length, min, max, pool)) {
      const attacker = this.detail(this.mem.attacker);
      const best = rank(pool, c => this.safeAttack(attacker, [c]) ? this.battleValue(attacker, c) : -Infinity)[0];
      if (best.score === -Infinity && p.cancelable)
        return this.abortSelection('abort attack with no safe legal target',
          this.mem.intent?.kind === 'attack' ? this.mem.intent : undefined);
      return { answer: { indices: [best.index] }, code: best.item.code,
        reason: best.score === -Infinity ? `forced attack target ${best.item.code}` : `safe battle target ${best.item.code}` };
    }
    if (this.hint === H.fieldFirst && p.opcode === 15 && p.cancelable && this.source === F.sp &&
        (!pool.some(c => c.controller === 1) || this.foeGy.some(c => this.graveValue(c) >= 75) &&
          !pool.some(c => c.controller === 1 && this.opponentTarget(c) >= 180))) {
      return { answer: { cancel: true }, reason: 'S:P expand field-first selection to include graveyard', code: this.source };
    }
    const paired = pairedSelections.has(this.source);
    const summonCommand = this.selectionAction()?.kind === 'summon';
    const exemptions = summonCommand ? noSelectionExemptions : nonMaterialUnselect;
    const classified = isMaterialSelectionPrompt(p.opcode, this.source, pool, exemptions, fusionSources);
    const material = p.opcode === 20 || materialHints.has(this.hint) || summonCommand && this.hint === H.release ||
      classified && !this.hint && (summonCommand || fusionSources.has(this.source));
    const dropletCost = this.source === F.droplet && pool.length > 0 &&
      pool.every(x => x.controller === 0) && selected.every(x => x.controller === 0);
    const action = this.selectionAction();
    const dropletCount = Math.max(min, action?.dropletCount ?? this.dropletCount());
    const blockType = action?.dropletType ?? 0;
    const needType = dropletCost && blockType && !selected.some(x => (x.type ?? 0) & blockType);
    const ordered = rank(pool, c => {
      const score = this.selectionScore(c, material, selected);
      return score + (needType && score > 0 && (c.type ?? 0) & blockType ? 90 : 0);
    });
    if (p.opcode === 26) {
      const useful = ordered[0]?.score ?? -Infinity;
      const fullPair = selected.some(x => x.controller === 0) && selected.some(x => x.controller === 1);
      const pairedStop = paired && fullPair && shouldStopPairedUnselect(selected, pool, x => this.boss(x));
      if (p.finishable && (dropletCost && selected.length >= dropletCount || material || pairedStop || !pool.length || selected.length >= min && useful <= 0 ||
          max > 0 && selected.length >= max))
        return { answer: { cancel: true }, reason: `finish valid selection for ${this.source} (${selected.length} selected)`, code: this.source };
      if (!ordered.length) this.fail('no legal toggle or finish');
      if (p.cancelable && useful < 0 && (this.source || this.hint))
        return this.abortSelection(`decline harmful optional selection for ${this.source}`);
      return this.selected([ordered[0].index], pool, material ? 'toggle material' : 'toggle card');
    }
    if (p.opcode === 20) {
      const indices: number[] = [];
      let released = 0;
      for (const x of ordered) {
        if (released >= min || indices.length >= max) break;
        indices.push(x.index);
        released += x.item.tribute ?? 1;
      }
      if (released < min) {
        // Count and release weight differ for cards that count as two tributes.
        const byWeight = rank(pool, c => (c.tribute ?? 1) * 1000 + this.selectionScore(c, true, []));
        indices.length = 0;
        released = 0;
        for (const x of byWeight) {
          if (released >= min || indices.length >= max) break;
          indices.push(x.index);
          released += x.item.tribute ?? 1;
        }
      }
      if (released < min) this.fail('no legal tribute group');
      return this.selected(indices, pool, `tribute weight ${released}`);
    }
    if (pool.length < min) this.fail('insufficient legal selection candidates');
    if (p.cancelable && ordered[min - 1] && ordered[min - 1].score < 0 && (this.source || this.hint))
      return this.abortSelection(`decline harmful optional target for ${this.source}`);
    let take = min;
    if (this.source === F.desirae && this.hint === H.negate || this.source === F.droplet && pool.every(x => x.controller === 0) ||
        this.source === F.soulOfDisaster || this.source === F.zeus && this.hint === H.operate) {
      const profitable = ordered.filter(x => x.score >= (this.source === F.droplet ? 205 : 60)).length;
      take = Math.max(min, Math.min(max, profitable));
      if (this.source === F.droplet) take = Math.min(take, dropletCount);
      if (this.source === F.desirae) {
        const source = this.board.find(c => c.code === F.desirae && !disabled(c));
        if (source) take = Math.min(take, Math.max(min, this.negateCapacity(source)));
      }
    }
    return this.selected(ordered.slice(0, take).map(x => x.index), pool, material ? 'select material' : 'select card');
  }

  private selected(indices: number[], pool: Card[], reason: string): Decision {
    const first = pool[indices[0]];
    if (first?.location === EXTRA && fusionSources.has(this.source)) this.mem.fusionTarget = first.code;
    return { answer: { indices }, code: first?.code,
      reason: `${reason} ${indices.map(i => pool[i].code).join(',')} for ${this.source} (hint ${this.hint})` };
  }

  private sum(): Decision {
    const pool = (this.p.cards ?? []).map(c => this.detail(c));
    const mandatory = (this.p.mandatory ?? []).map(c => this.detail(c));
    const target = this.p.target;
    const mode = this.p.mode ?? 0;
    if (target === undefined || ![0, 1].includes(mode)) this.fail('invalid material sum parameters');
    const min = mode ? 0 : this.p.min ?? 0;
    const max = mode ? pool.length : Math.min(this.p.max || pool.length, pool.length);
    const pair = (card: Card): [number, number] => {
      const parameter = (card.parameter ?? level(card)) >>> 0;
      if (parameter & 0x80000000) {
        const scalar = parameter & 0x7fffffff;
        return [scalar, scalar];
      }
      const low = parameter & 0xffff, high = (parameter >>> 16) & 0xffff;
      return [low || high, high || low];
    };
    const weights = (card: Card) => {
      const [low, high] = pair(card);
      return high !== low ? [low, high] : [low];
    };
    const uniformHit = (cards: readonly Card[]) => {
      let loSum = 0, hiSum = 0, loMin = Infinity, hiMin = Infinity;
      for (const c of cards) {
        const [lo, hi] = pair(c);
        loSum += lo;
        hiSum += hi;
        if (lo < loMin) loMin = lo;
        if (hi < hiMin) hiMin = hi;
      }
      if (!mode) return loSum === target || hiSum === target;
      return (loSum >= target && loSum - loMin < target) || (hiSum >= target && hiSum - hiMin < target);
    };
    type Totals = { exact: Set<number>; low: number; high: number; smallest: number };
    const add = (totals: Totals, card: Card): Totals => {
      const values = weights(card);
      if (!mode) return { ...totals, exact: new Set([...totals.exact].flatMap(sum =>
        values.map(weight => sum + weight).filter(total => total <= target))) };
      const low = Math.min(...values);
      return { exact: totals.exact, low: totals.low + low, high: totals.high + Math.max(...values),
        smallest: Math.min(totals.smallest, low) };
    };
    const initial = mandatory.reduce(add, { exact: new Set([0]), low: 0, high: 0, smallest: Infinity });
    const covered = (totals: Totals) => mode ? totals.high >= target && totals.low - totals.smallest < target :
      totals.exact.has(target);
    if (mandatory.length && (uniformHit(mandatory) || min === 0 && covered(initial)))
      return this.selected([], pool, `mandatory materials satisfy sum ${target}`);
    const ordered = rank(pool, c => this.selectionScore(c, true, []));
    const solveColumn = (col: 0 | 1) => {
      let bestCol: { indices: number[]; score: number } | undefined;
      let initSum = 0, initSmallest = Infinity;
      for (const c of mandatory) {
        const w = pair(c)[col];
        initSum += w;
        if (w < initSmallest) initSmallest = w;
      }
      const walkCol = (i: number, picked: number[], sum: number, smallest: number, score: number) => {
        if (mode ? picked.length > 0 && sum - smallest >= target : sum > target) return;
        const ok = mode ? sum >= target && sum - smallest < target : sum === target;
        if (picked.length && picked.length >= min && ok) {
          const value = score / picked.length - (picked.length - 1) * 55;
          if (!bestCol || value > bestCol.score) bestCol = { indices: [...picked], score: value };
          return;
        }
        if (picked.length === max || picked.length + ordered.length - i < min) return;
        for (let j = i; j < ordered.length; j++) {
          const candidate = ordered[j];
          const w = pair(candidate.item)[col];
          if (w <= 0) continue;
          picked.push(candidate.index);
          walkCol(j + 1, picked, sum + w, Math.min(smallest, w), score + candidate.score);
          picked.pop();
        }
      };
      walkCol(0, [], initSum, initSmallest, 0);
      return bestCol;
    };
    const uniformBest = [solveColumn(0), solveColumn(1)]
      .filter((x): x is { indices: number[]; score: number } => Boolean(x))
      .sort((a, b) => b.score - a.score)[0];
    if (uniformBest) return this.selected(uniformBest.indices, pool, `material sum ${target}`);
    let best: { indices: number[]; score: number } | undefined;
    const walk = (i: number, picked: number[], totals: Totals, score: number) => {
      if (mode ? totals.low - totals.smallest >= target : !totals.exact.size) return;
      if (picked.length && picked.length >= min && covered(totals)) {
        const value = score / picked.length - (picked.length - 1) * 55;
        if (!best || value > best.score) best = { indices: [...picked], score: value };
        return;
      }
      if (picked.length === max || picked.length + ordered.length - i < min) return;
      for (let j = i; j < ordered.length; j++) {
        const candidate = ordered[j];
        picked.push(candidate.index);
        walk(j + 1, picked, add(totals, candidate.item), score + candidate.score);
        picked.pop();
      }
    };
    walk(0, [], initial, 0);
    if (!best) this.fail(`no legal material group for sum ${target}`);
    return this.selected(best.indices, pool, `material sum ${target}`);
  }

  private positions(): Decision {
    const places = this.p.places ?? [];
    const count = Math.max(1, this.p.count ?? 1);
    if (places.length < count) this.fail('insufficient legal zones');
    const score = (c: PublicTarget) => {
      if (this.p.opcode === 24)
        return (c.controller === 1 ? 30 : -30) + (c.location === MZ ? 20 : 10) - Math.abs(c.sequence - 2);
      if (c.controller !== 0) return -50;
      if (c.location === MZ) return c.sequence <= 4 ? 40 - Math.abs(c.sequence - 2) : 25;
      if (c.location === SZ && c.sequence < 5) {
        const opposing = this.foeField.find(x => x.location === SZ && x.sequence === 4 - c.sequence);
        if (this.mem.impermColumns.has(c.sequence)) return -1000;
        if (this.source === F.imperm && opposing) return 35;
        return 20 - Math.abs(c.sequence - 2) - (opposing?.code === F.imperm ? 12 : 0);
      }
      return 10;
    };
    const best = rank(places, score).slice(0, count);
    return { answer: { indices: best.map(x => x.index) }, reason: `choose zones ${best.map(x => address(x.item)).join(',')}` };
  }

  private position(): Decision {
    const code = resolvePromptCardCode(this.p);
    const card = this.own.find(c => c.code === code && c.location !== MZ) ?? this.own.find(c => c.code === code);
    const safe = card && this.safeAttack(card);
    const wanted = card?.type && card.type & LINK ||
      this.ownTurn && this.state.turn > 1 && safe ? 1 :
      card ? publicBattlePosition({ ...card, attack: atk(card) }, this.state.cards, false) : 4;
    const rest = wanted === 1 ? [4, 8, 2] : [1, 8, 2];
    const value = [wanted, ...rest].find(x => this.p.choices?.some(o => o.value === x));
    if (value === undefined) this.fail('no legal battle position');
    return this.chooseValue(value, `position ${value} for ${code}`, code);
  }

  private counters(): Decision {
    const pool = (this.p.cards ?? []).map(c => this.detail(c));
    const counts = pool.map(() => 0);
    const requested = this.p.count ?? 0;
    let left = requested;
    for (const x of rank(pool, c => (c.controller === 1 ? 100 : this.boss(c) ? -100 : 0))) {
      counts[x.index] = Math.min(left, x.item.available ?? 0);
      left -= counts[x.index];
    }
    if (left !== 0) this.fail('insufficient legal counters');
    return { answer: { counts }, reason: `allocate ${requested} counters` };
  }

  private announce(): Decision {
    // OCGCore declares the canonical name even when the remaining deck copy has an alternate print ID.
    let chosen: number | undefined;
    if (this.source === F.crossout) {
      chosen = this.crossoutDeclaration();
      if (!chosen) this.fail('locked Crossout declaration is missing from the deck or native filter');
    } else if (this.source === F.lordlyLode || this.source === F.roar) {

      const candidates = this.own.filter(c => normalMonster(c) && [DECK, HAND, GY].some(l => l === c.location));
      chosen = rank(candidates, c => c.code === F.piti ? 400 : atk(c) / 10 + (lightFiend(c) ? 250 : 0))[0]?.item.code ??
        (this.inDeck(F.piti) ? F.piti : undefined);
      if (chosen && this.source === F.lordlyLode) this.mem.lodeAnnounced = true;
    }
    if (!chosen) this.fail('no justified card declaration');
    return { answer: { value: chosen }, code: chosen, reason: `declare ${chosen} for ${this.source}` };
  }

  answer(): Decision {
    if (this.p.retry || this.p.player !== undefined && this.p.player !== 0) this.fail('RETRY or prompt for a different seat');
    switch (this.p.opcode) {
      case 10:
      case 11:
      case 16: return this.command();
      case 12:
      case 13: return this.yesNo();
      case 14: return this.option();
      case 15:
      case 20:
      case 26: return this.select();
      case 18:
      case 24: return this.positions();
      case 19: return this.position();
      case 21:
      case 25: {
        const pool = (this.p.cards ?? []).map(c => this.detail(c));
        const score = (c: Card) => this.p.opcode === 25 ? this.search(c) :
          this.activation(c, c.description) + (c.code === F.liveKisikil || c.code === F.liveLilla ? -50 : 0);
        const order = rank(pool, score);
        if (this.p.opcode === 21) order.reverse();
        return this.selected(order.map(x => x.index), pool, 'order native candidates');
      }
      case 22: return this.counters();
      case 23: return this.sum();
      case 132: {
        const choices = this.p.choices ?? [];
        if (!choices.length) this.fail('empty rock-paper-scissors prompt');
        return this.chooseValue(choices.find(x => x.value === 2)?.value ?? choices[0].value, 'choose rock-paper-scissors');
      }
      case 140:
      case 141: {
        const choices = this.p.choices ?? [];
        const count = this.p.count ?? 1;
        if (choices.length < count) this.fail('insufficient legal declaration flags');
        const key = this.p.opcode === 140 ? 'race' : 'attribute';
        const score = (o: Choice) => this.foes.filter(x => (x[key] ?? 0) & o.value).length * 2 -
          this.board.filter(x => (x[key] ?? 0) & o.value).length;
        return { answer: { indices: rank(choices, score).slice(0, count).map(x => x.index) }, reason: `declare ${key}` };
      }
      case 142: return this.announce();
      case 143: {
        const best = rank(this.p.choices ?? [], o => this.foes.filter(c => level(c) === (o.descriptionId ?? +o.label)).length)[0];
        if (!best) this.fail('empty number declaration');
        return this.chooseValue(best.item.value, 'declare number matching the opponent field');
      }
      default: return this.fail('unsupported native protocol');
    }
  }
}

export class FiendsmithPilePilot {
  private readonly cardPolicy = new CardPolicy();
  private readonly deck: Deck;
  private readonly memory = new Memory();

  constructor(deck: Deck) {
    this.deck = artworkDeck(deck);
  }

  answer(state: State, history: readonly NativeMessage[] = []): Decision | null {
    if (!state.prompt) return null;
    const view = artworkView(state);
    this.memory.observe(view, history);
    const decision = this.cardPolicy.answer(view, history) ??
      new Turn(view, this.deck, this.memory).answer();
    this.memory.decisions++;
    this.memory.trace.push({ ...decision, turn: state.turn, opcode: state.prompt.opcode });
    if (this.memory.trace.length > 32) this.memory.trace.shift();
    return decision;
  }

  status() {
    return { program: 'fiendsmithpile' as const, turn: this.memory.turn, decisions: this.memory.decisions,
      trace: this.memory.trace.slice() };
  }
}
