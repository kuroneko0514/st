import { CardPolicy } from './SharedCardPolicy.ts';
import { excitonGain } from './SharedBreakerPolicy.ts';
import { artworkCode, artworkDeck, artworkMessages, artworkView } from './SharedArtwork.ts';
import {
  canSafelyAttackTarget, GENERIC_CODES, GENERIC_HANDTRAPS, guardBossCostScore, guardGenericEffectYn, guardHandTrapPhase,
  guardNormalSummon, guardTurnOneExtraSummon, isBattleAttackTargetPrompt, isMaterialSelectionPrompt,
  parseNativeMessages, REFLECT_DAMAGE_MONSTERS, resolvePromptCardCode, shouldStopPairedUnselect,
  SHARED_LOC, type GuardrailCard, type GuardrailPrompt, type NativeMessage,
  solveSelectSum,
} from './SharedPilotGuardrails.ts';
import {
  publicBattleAttackValue, publicBattlePosition, publicFieldRemovalValue, publicGraveRemovalValue,
  publicRequiredAttack, type RemovalMode,
} from './SharedOpponentEvaluation.ts';
import {
  assessPublicEffect, publicActivationNegationProtected, publicEffectClearsBackrow, publicEffectClearsBoard,
  publicEffectSpecialSummons, publicMonsterTargetable,
  publicNegationTargetValue, publicSelectionDetails, type PublicEffect, type PublicTarget,
} from './SharedPublicEffects.ts';
import {
  BanishFloodgateTracker, graveShuffleTargetValue,
  calledEffectTarget, DRAW_HAND_TRAPS, HAND_TRAPS, isDrawTax, drawHandTrapScore, graveInterruptionTargetValue, publicGoatDeclaration,
  standardHandTrapScore, type UtilityFrame,
} from './SharedUtilityPolicy.ts';

export const LIGHTSWORN_CARDS = {
  bahamut: 440556, // 龙神鲨
  scheiren: 572850, // 珠泪哀歌族·塞壬人鱼
  solar: 691925, // 太阳交换
  amritara: 821049, // 维萨斯-阿密哩多罗
  cryme: 1329620, // 壹世坏清澈的残响
  requiem: 2463794, // 刻魔的镇魂棺
  beast: 3717252, // 影依兽
  apollousa: 4280258, // 召命之神弓-阿波罗萨
  michael: 4779823, // 光道主·大天使 米迦勒
  tearKash: 4928565, // 珠泪哀歌族型俱舍怒威族
  hedgehog: 4939890, // 影依刺猬
  elShaddollFusion: 6417578, // 与神之假身的接触
  druiswurm: 6637331, // 深渊之兽 德鲁伊鳞虫
  heartbeat: 6767771, // 劈穿壹世坏的弦声
  trivikarma: 7436169, // 三步业
  photonLord: 8165596, // No.90 银河眼光子卿
  duamutef: 11335209, // 荷鲁斯的祝福-多姆泰夫
  garura: 11765832, // 共命之翼 迦楼罗
  ash: 14558127, // 灰流丽
  seyfert: 15381421, // 辉光龙 赛弗特龙
  sarcophagus: 16528181, // 王之棺
  athena: 18843291, // 光道雅典娜 密涅瓦
  punishment: 19959563, // 惩戒之龙
  construct: 20366274, // 神影依·拿非利
  schism: 21011044, // 影依的伪典
  chaosAngel: 22850702, // 混沌之双翼
  calledBy: 24224830, // 墓穴的指名者
  droplet: 24299458, // 禁忌的一滴
  aegis: 25218587, // 光道埃癸斯盾
  talents: 25311006, // 三战之才
  disPater: 27572350, // 深渊之神兽 狄斯·帕忒耳
  kaleido: 28226490, // 珠泪哀歌族·卡雷多哈特
  redTears: 28803166, // 红泪之魔 落泪
  sp: 29301450, // S：P小夜骑士
  maiden: 30100551, // 光道圣女 密涅瓦
  squamata: 30328508, // 影依蜥蜴
  lubellion: 32731036, // 深渊之兽 赫界龙
  magnamhut: 33854624, // 深渊之兽 玛格巨龙
  grief: 33878367, // 壹世坏涡旋的反响
  regained: 34090915, // 复烙印
  lars: 35103106, // 进化帝·胁空鸟龙
  havnis: 37961969, // 珠泪哀歌族·小美人鱼
  exciton: 46772449,
  judgmentSynchro: 41659072, // 炽天龙 裁决
  fuwalos: 42141493, // 欢聚友伴·茸茸长尾山雀
  shaddollFusion: 44394295, // 影依融合
  reaper: 45742626, // 巡死神 收割者
  enlightenment: 46186135, // 神光之龙
  fiendsmithLacrima: 46640168, // 刻魔 落泪之日
  hapi: 47330808, // 荷鲁斯的先导-哈碧
  blackGoat: 49299410, // 嗤笑的黑山羊
  sequence: 49867899, // 刻魔的大圣棺
  apkallone: 50907446, // 神影依·七贤巨鲲魔
  shigure: 52038441, // 朔夜时雨
  mothman: 52350806, // 未界域的天蛾人
  mudragon: 54757758, // 沼地的泥龙王
  snow: 55623480, // 妖精传姬-白雪
  judgment: 57774843, // 裁决之龙
  wulf: 58996430, // 光道兽 沃尔夫
  garoth: 59019082, // 光道战士 加洛斯
  ogre: 59438930, // 幽鬼兔
  dragon: 59481082, // 光道之龙
  saronir: 60242223, // 深渊之兽 萨隆魔龙
  engraver: 60764609, // 刻印群魔的刻魔锻冶师
  keldo: 63542003, // 宿神像 凯尔多
  hopeHarbinger: 63767246, // No.38 希望魁龙 银河巨神
  ip: 65741786, // I：P百变莱娜
  dragostapelia: 69946549, // 捕食植物 犀角龙
  nessie: 70711847, // 未界域的尼斯水怪
  moon: 71818935, // 闭锁天之月
  baldrake: 72656408, // 深渊之兽 巴尔德鸟龙兽
  vampire: 73082255, // 真血公 吸血鬼
  felis: 73176465, // 光道弓手 费莉丝
  reino: 73956664, // 珠泪哀歌族·雷诺哈特
  wendigo: 74009824, // 神影依·文迪戈
  merrli: 74078255, // 珠泪哀歌族·梅洛人鱼
  omega: 74586817, // PSY骨架王·Ω
  sulliek: 74920585, // 壹世坏奏响的哀唱
  perlereino: 77103950, // 壹世坏-珍珠世界
  raiden: 77558536, // 光道暗杀者 莱登
  shaddollDragon: 77723643, // 影依龙
  caesar: 79559912, // DDD 怒涛大王 决策凯撒
  foolish: 81439173, // 愚蠢的埋葬
  foolishAlt: 81439174, // 愚蠢的埋葬
  desirae: 82135803, // 刻魔 震怒之日
  reborn: 83764718, // 死者苏生
  rebornAlt: 83764719, // 死者苏生
  imsety: 84941194, // 荷鲁斯的荣光-伊姆塞特
  toad: 90809975, // 饼蛙
  dingirsu: 93854893, // 宵星之机神 丁吉尔苏
  necroquip: 93860227, // 优丽的灵镜姬
  charge: 94886282, // 光之援军
  winda: 94977269, // 神影依·米德拉什
  windaAlternate: 94977270, // 神影依·米德拉什
  lumina: 95503687, // 光道召唤师 露米娜丝
  weiss: 96576187, // 光道恶魔 魏丝
  ariel: 97518132, // 影依巫女 艾莉娅儿
  lurrie: 97651498, // 魔轰神 路里
  tract: 98567237, // 刻魔的咏圣
  mudora: 99937011, // 剑神官 姆多拉

  // Additional physical IDs in the Fiendsmith side deck.
  marron: 11548522, // 迷犬 小栗子
  chengying: 96633955, // 相剑大公-承影
  coralDragon: 42566602, // 瑚之龙
  tsurugi: 52445243, // 三刃大师
  emeral: 581014, // 大薰风骑士 翠玉
  uraloop: 9763474, // 盛悴之致命毒蜥
  galaxyCyclone: 5133471, // 银河旋风
  titanocider: 67037924, // 巨神封印之矢
} as const;

const C = {
  ...LIGHTSWORN_CARDS,
  grass: 11110587,
  kelbek: 25926710,
  agido: 62320425,
  qebehsenuef: 74725513, // 荷鲁斯的加护-凯布山纳夫
  falco: 37445295, // 影依猎鹰
  rulkallos: 84330567, // 珠泪哀歌族·鲁莎卡人鱼
  lost: 18973184, // 失烙印
  kitkallos: 92731385, // 珠泪哀歌族·水仙女人鱼
  foolish: artworkCode(LIGHTSWORN_CARDS.foolish),
  reborn: artworkCode(LIGHTSWORN_CARDS.reborn),
} as const;

export type LightswornDeck = { main: readonly number[]; extra: readonly number[]; side?: readonly number[] };
type Card = GuardrailCard & {
  race?: number; attribute?: number; alias?: number; status?: number; summonType?: number;
  parameter?: number; tribute?: number; available?: number; description?: number; direct?: boolean; forced?: boolean;
  overlays?: readonly number[]; equippedTo?: PublicTarget; equipTarget?: PublicTarget; equipped?: boolean; specialSummoned?: boolean;
};
type Choice = { label: string; value: number; card?: Card | null; descriptionId?: number; forced?: boolean };
type Prompt = GuardrailPrompt & {
  card?: Card; cards?: Card[]; selected?: Card[]; mandatory?: Card[]; choices?: Choice[];
  places?: PublicTarget[]; count?: number; target?: number; mode?: number; hint?: number | string; forced?: boolean;
  filters?: readonly number[]; announceCards?: Card[];
};
type State = {
  session?: string; turn: number; turnPlayer: number; phase: number; lp: number[];
  cards: Card[]; counts?: Record<string, number>[]; prompt?: Prompt | null;
};
type Answer = { value: number } | { indices: number[] } | { counts: number[] } | { cancel: true };
type Decision = { answer: Answer; reason: string; code?: number };
type Intent = { kind: 'activate' | 'summon' | 'attack'; card: Card; description: number };
type Chain = PublicEffect & { index: number; targets: PublicTarget[]; resolved?: boolean; setImperm?: boolean };

const { DECK, HAND, MZ, SZ, GY, BANISHED, EXTRA, OVERLAY } = SHARED_LOC;
const REPLAY_ATTACK = 30, OPTIONAL_TRIGGER = 221;
const OPTION_ADD_TO_HAND = 1190, OPTION_SPECIAL_SUMMON = 1152;
const MAIN = 4, MAIN2 = 0x100, END = 0x200;
const MONSTER = 1, SPELL = 2, TRAP = 4, EFFECT = 0x20, FUSION = 0x40, TUNER = 0x1000;
const SYNCHRO = 0x2000, XYZ = 0x800000, LINK = 0x4000000;
const WATER = 2, WIND = 8, LIGHT = 16, DARK = 32, FIEND = 8, AQUA = 0x40, DRAGON = 0x2000;
const H = {
  release: 500, discard: 501, destroy: 502, banish: 503, send: 504, bounce: 505, add: 506,
  recycle: 507, summon: 509, set: 510, fusion: 511, synchro: 512, xyz: 513, faceUp: 514, equip: 518,
  detach: 519, control: 520, replacement: 521, place: 527, tribute: 531, link: 533, retain: 534,
  attack: 549, target: 551, negate: 573, operate: 574, fieldFirst: 575,
} as const;

const oneOf = (value: number, ...options: number[]) => options.includes(value);
const codes = (...values: number[]): ReadonlySet<number> => new Set(values);
const knownCards = new Set<number>(Object.values(C).map(artworkCode));
const lightsworn = codes(C.dragon, C.weiss, C.lumina, C.raiden, C.wulf, C.felis, C.garoth, C.athena, C.maiden, C.michael);
const lightSpells = codes(C.charge, C.solar, C.aegis);
const judgmentDragons = codes(C.judgment, C.punishment);
const shaddoll = codes(C.hedgehog, C.beast, C.squamata, C.shaddollDragon, C.ariel, C.falco);
const shaddollFusions = codes(C.construct, C.winda, C.apkallone, C.wendigo);
const shaddollSpells = codes(C.shaddollFusion, C.elShaddollFusion, C.schism);
const tearFusers = codes(C.scheiren, C.havnis, C.merrli);
const tearMonsters = codes(...tearFusers, C.reino, C.tearKash, C.kaleido, C.rulkallos, C.kitkallos);
const tearFusionTargets = codes(C.winda, C.kaleido, C.rulkallos, C.dragostapelia, C.garura, C.mudragon);
const tearSpells = codes(C.perlereino, C.sulliek, C.cryme, C.heartbeat, C.grief);
const horus = codes(C.imsety, C.hapi, C.duamutef, C.qebehsenuef);
const bystials = codes(C.magnamhut, C.druiswurm, C.saronir, C.baldrake);
const shufflers = codes(C.keldo, C.mudora);
const lightFiends = codes(C.engraver, C.redTears, C.lurrie, C.moon, C.requiem, C.sequence, C.desirae, C.fiendsmithLacrima);
const smithFusions = codes(C.desirae, C.fiendsmithLacrima);
const fusionSources = codes(...shaddollSpells, ...tearFusers, C.sequence, C.tract);
const sourceExpands = codes(C.athena, C.aegis, C.desirae, C.maiden, C.ariel, C.michael);
const lightRace = new Map<number, number>([[C.dragon, DRAGON], [C.michael, DRAGON], [C.wulf, 0x8000], [C.felis, 0x8000],
  [C.raiden, 1], [C.garoth, 1], [C.weiss, FIEND], [C.lumina, 2], [C.athena, 4], [C.maiden, 4]]);
const materialHints = codes(H.fusion, H.synchro, H.xyz, H.link, H.tribute);
const nonMaterialUnselect = codes(C.athena, C.aegis, C.schism, C.sarcophagus, C.droplet, C.snow, C.sp, C.imsety,
  C.sulliek, C.cryme, C.engraver, C.necroquip, C.apkallone, C.dingirsu, C.blackGoat, ...shufflers);
const endboard = codes(C.enlightenment, C.winda, C.kaleido, C.rulkallos, C.dragostapelia, C.desirae,
  C.caesar, C.apollousa, C.sp, C.ip, C.photonLord, C.hopeHarbinger, C.lars, C.toad, C.disPater);
const interactionBackrow = codes(C.schism, C.aegis, C.sulliek, C.cryme, C.calledBy, C.droplet, C.blackGoat, C.elShaddollFusion);
const levelFour = codes(C.dragon, C.weiss, C.raiden, C.wulf, C.felis, C.garoth, C.squamata, C.shaddollDragon,
  C.ariel, C.scheiren, C.reino, C.mothman, C.keldo, C.mudora, C.snow, C.redTears, C.seyfert);
const extraSynchro = new Map<number, number>([
  [C.michael, 7], [C.judgmentSynchro, 8], [C.athena, 8], [C.amritara, 8], [C.omega, 8],
  [C.chaosAngel, 10], [C.disPater, 10], [C.chengying, 10], [C.coralDragon, 6], [C.tsurugi, 6],
]);
const extraXyz = new Map<number, number>([
  [C.exciton, 4], [C.maiden, 4], [C.lars, 6], [C.bahamut, 4], [C.emeral, 4], [C.toad, 2],
  [C.reaper, 6], [C.caesar, 6], [C.vampire, 8], [C.hopeHarbinger, 8], [C.photonLord, 8], [C.dingirsu, 8],
]);
const linkRating = new Map<number, number>([
  [C.requiem, 1], [C.sequence, 2], [C.moon, 2], [C.ip, 2], [C.sp, 2], [C.apollousa, 4], [C.uraloop, 2],
]);
const tunerCodes = codes(C.raiden, C.weiss, C.felis, C.ash, C.ogre, C.shigure, C.falco, C.coralDragon);
const waterCodes = codes(C.reino, C.rulkallos, C.ariel, C.tearKash, C.duamutef, C.bahamut, C.toad, C.caesar, C.mudragon, C.coralDragon, C.chengying);
const windCodes = codes(C.wendigo, C.hapi, C.apollousa, C.shigure, C.fuwalos, C.emeral);
const lightCodes = codes(...lightFiends, ...lightsworn, ...judgmentDragons, C.enlightenment, C.construct,
  C.chaosAngel, C.lubellion, C.snow, C.seyfert, C.photonLord, C.omega);
const darkCodes = codes(C.hedgehog, C.beast, C.squamata, C.shaddollDragon, C.falco, ...bystials, C.winda, C.apkallone, C.kaleido, C.vampire,
  C.scheiren, C.havnis, C.merrli, C.nessie, C.mothman, C.dragostapelia, C.sp, C.ip, C.disPater, C.chaosAngel, C.punishment, C.imsety, C.garura, C.necroquip, C.dingirsu, C.kitkallos);
const field = (c: PublicTarget) => c.location === MZ || c.location === SZ;
const face = (c: Card) => Boolean((c.position ?? 1) & 5);
const disabled = (c: Card) => Boolean(c.disabled || (c.status ?? 0) & 1);
const atk = (c: Card) => Math.max(0, c.attack ?? c.baseAttack ?? 0);
const address = (c: PublicTarget) => `${c.controller}:${c.location}:${c.sequence}`;
const effect = (code: number, desc: number) => code > 0 && Math.floor(desc / 16) === code ? desc % 16 : -1;
const level = (c: Card) => c.level || (levelFour.has(c.code) ? 4 : horus.has(c.code) ||
  judgmentDragons.has(c.code) || c.code === C.lubellion ? 8 : bystials.has(c.code) ||
  oneOf(c.code, C.engraver, C.necroquip, C.fiendsmithLacrima) ? 6 :
  oneOf(c.code, C.lumina, C.havnis, C.ash, C.ogre, C.shigure, C.hedgehog) ? 3 :
  oneOf(c.code, C.merrli, C.falco) ? 2 : oneOf(c.code, C.tearKash, C.nessie) ? 7 : extraSynchro.get(c.code) ?? 0);
const attribute = (c: Card) => c.attribute || (darkCodes.has(c.code) ? DARK : lightCodes.has(c.code) ? LIGHT :
  waterCodes.has(c.code) ? WATER : windCodes.has(c.code) ? WIND : 0);
const isTuner = (c: Card) => Boolean((c.type ?? 0) & TUNER) || tunerCodes.has(c.code);
const isLink = (c: Card) => Boolean((c.type ?? 0) & LINK) || linkRating.has(c.code);
const isExtra = (c: Card) => Boolean((c.type ?? 0) & (FUSION | SYNCHRO | XYZ | LINK)) ||
  extraSynchro.has(c.code) || extraXyz.has(c.code) || linkRating.has(c.code) || shaddollFusions.has(c.code) ||
  smithFusions.has(c.code) || oneOf(c.code, C.necroquip, C.enlightenment, C.garura, C.mudragon, C.kaleido, C.rulkallos, C.dragostapelia);
const isLightFiend = (c: Card) => lightFiends.has(c.code) || Boolean(attribute(c) & LIGHT && (c.race ?? 0) & FIEND);
const isAqua = (c: Card) => c.race ? Boolean(c.race & AQUA) :
  oneOf(c.code, C.kitkallos, C.rulkallos, C.toad) || tearFusers.has(c.code);
const equippedMikanko = codes(18377261, 54862960, 6327734);
const isDragon = (c: Card) => Boolean((c.race ?? 0) & DRAGON) || judgmentDragons.has(c.code) || bystials.has(c.code) ||
  c.code === C.lubellion || c.code === C.seyfert || c.code === C.michael;
const spellsAndTraps = codes(...lightSpells, ...shaddollSpells, ...tearSpells, C.trivikarma, C.sarcophagus, C.regained, C.lost,
  C.calledBy, C.droplet, C.talents, C.foolish, C.grass, C.reborn, C.blackGoat, C.tract, C.galaxyCyclone, C.titanocider);
const isMonster = (c: Card) => c.type === undefined ? !spellsAndTraps.has(c.code) : Boolean(c.type & MONSTER);
const live = (c: Card) => face(c) && !disabled(c);
const FLOODGATE_BACKROW = codes(30241314, 81674782, 47355498, 73599290, 82732705, 53334471, 90846359, 24207889, 58921041, 61740673, 23516703, 65261141);

function ranked<T>(items: readonly T[], evaluate: (item: T) => number) {
  return items.map((item, index) => ({ item, index, score: evaluate(item) }))
    .sort((a, b) => b.score - a.score || a.index - b.index);
}

class Memory {
  banish = new BanishFloodgateTracker();
  turn = 0;
  session?: string;
  cursor = 0;
  chains: Chain[] = [];
  chainingLink = 0;
  solvingLink = 0;
  resolving = 0;
  hint = 0;
  announcedSource = 0;
  intent?: Intent;
  fusion = 0;
  used = new Map<string, number>();
  declined = new Set<string>();
  extraSummoned = new Set<string>();
  summoned = new Set<string>();
  equipped = new Map<string, string>();
  impermColumns = new Set<number>();
  private setBackrow = new Set<string>();
  lastEnemySummons = new Set<string>();
  pendingSummons = new Set<string>();
  attacked = new Set<string>();
  currentBattleCard?: PublicTarget;
  battleFoe?: PublicTarget;
  summonOrigins = new Map<string, number>();
  drawTaxOwn = false;
  spDirectLock = false;
  drawLocked = false;
  drawTaxes = new Map<number, number>();
  taxedSummons = 0;
  decisions = 0;
  trace: (Decision & { turn: number; opcode: number })[] = [];

  private clearChain() {
    this.chains = [];
    this.chainingLink = this.solvingLink = this.resolving = this.hint = this.announcedSource = this.fusion = 0;
    this.intent = undefined;
  }

  private clearTurn() {
    this.clearChain();
    this.used.clear();
    this.declined.clear();
    this.attacked.clear();
    this.currentBattleCard = this.battleFoe = undefined;
    this.summonOrigins.clear();
    this.pendingSummons.clear();
    this.lastEnemySummons.clear();
    this.spDirectLock = this.drawLocked = this.drawTaxOwn = false;
    this.drawTaxes.clear();
    this.impermColumns.clear();
    this.taxedSummons = 0;
  }

  observe(state: State, history: readonly NativeMessage[]) {
    if (this.session !== state.session || this.cursor > history.length || state.turn < this.turn) {
      this.cursor = 0;
      this.banish = new BanishFloodgateTracker();
      this.extraSummoned.clear();
      this.summoned.clear();
      this.equipped.clear();
      this.setBackrow.clear();
      this.clearTurn();
    }
    if (this.turn !== state.turn) this.clearTurn();
    this.turn = state.turn;
    this.session = state.session;
    const fresh = artworkMessages(history.slice(this.cursor));
    let packetTurn = state.turn - fresh.filter(m => m.opcode === 40).length;
    for (const msg of fresh) {
      if (msg.opcode === 40) packetTurn++;
      for (const event of parseNativeMessages([msg])) {
        switch (event.kind) {
          case 'new_turn': this.clearTurn(); break;
          case 'chain_end': this.clearChain(); break;
          case 'chaining': {
            const index = event.chainIndex || this.chains.length + 1;
            const offset = effect(event.code, event.desc);
            const n = Math.max(0, offset);
            const setImperm = event.code === GENERIC_CODES.imperm && event.location === SZ && event.sequence < 5 &&
              this.setBackrow.delete(address(event));
            this.chains.push({ card: event.code, owner: event.controller, location: event.location, sequence: event.sequence,
              effect: n, description: event.desc, key: `chain:${index}`, index, targets: [], setImperm });
            this.chainingLink = index;
            if (event.controller === 0) {
              const key = `${event.code}:${n}:${event.location}`;
              this.used.set(key, (this.used.get(key) ?? 0) + 1);
            }
            break;
          }
          case 'chain_solving':
            this.resolving = event.chainIndex;
            this.solvingLink = event.chainIndex;
            this.chainingLink = 0;
            break;
          case 'chain_negated': {
            const chain = this.chains.find(c => c.index === event.chainIndex);
            if (chain) chain.disabled = true;
            break;
          }
          case 'chain_solved': {
            const chain = this.chains.find(c => c.index === event.chainIndex);
            if (chain) {
              chain.resolved = true;
              if (!chain.disabled) {
                if (chain.setImperm && chain.sequence !== undefined)
                  this.impermColumns.add(chain.owner === 0 ? chain.sequence : 4 - chain.sequence);
                if (chain.card === C.sp && chain.owner === 0 && chain.effect === 0) this.spDirectLock = true;
                if (isDrawTax(chain.card)) {
                  if (chain.owner === 1) this.drawTaxes.set(chain.card, (this.drawTaxes.get(chain.card) ?? 0) + 1);
                  else this.drawTaxOwn = true;
                }
                if (chain.card === GENERIC_CODES.droll) this.drawLocked = true;
              }
            }
            this.resolving = 0;
            this.solvingLink = 0;
            break;
          }
          case 'move':
          case 'sp_summoning':
            break;
        }
      }
      this.observeLocations(msg, packetTurn, state.cards);
    }
    this.setBackrow = new Set(state.cards.filter(c => c.location === SZ && !face(c)).map(address));
    this.cursor = history.length;
  }

  drawCost(location: number) {
    const tax = location === HAND ? DRAW_HAND_TRAPS.purulia : oneOf(location, DECK, EXTRA) ? DRAW_HAND_TRAPS.fuwalos :
      oneOf(location, GY, BANISHED) ? DRAW_HAND_TRAPS.nyalus : 0;
    return this.drawLocked ? 0 : (this.drawTaxes.get(HAND_TRAPS.maxx) ?? 0) + (this.drawTaxes.get(tax) ?? 0);
  }

  private observeLocations(msg: NativeMessage, turn: number, cards: readonly Card[]) {
    const b = Uint8Array.from(msg.raw.match(/../g) ?? [], byte => parseInt(byte, 16));
    this.banish.observe(msg.opcode, b, turn, cards);
    const gps = (i: number) => ({ controller: b[i], location: b[i + 1], sequence: b[i + 2] });
    if (msg.opcode === 2 && b.length === 7 && b[2] === 0) {
      const value = new DataView(b.buffer).getUint32(3, true);
      if (b[1] === 3) this.hint = value;
      if (b[1] === 2 || b[1] === 10) this.announcedSource = value;
    }
    if (msg.opcode === 71) this.chainingLink = 0;
    if (msg.opcode === 83 && b.length === 2 + b[1] * 4) {
      const targetIndex = this.solvingLink || this.chainingLink;
      const chain = targetIndex ? this.chains.find(c => c.index === targetIndex && !c.resolved) : undefined;
      if (chain) {
        for (let i = 2; i < b.length; i += 4) {
          const next = gps(i);
          if (!chain.targets.some(t => address(t) === address(next))) chain.targets.push(next);
        }
      }
    }
    if (msg.opcode === 53 && b.length >= 10 && b[6] === SZ && b[8] & 10) this.setBackrow.add(address(gps(5)));
    if (msg.opcode === 93 && b.length === 9) this.equipped.set(address(gps(1)), address(gps(5)));
    if (msg.opcode === 95 && b.length === 5) this.equipped.delete(address(gps(1)));
    if (msg.opcode === 50 && b.length >= 17) {
      const from = gps(5), to = gps(9), old = address(from), next = address(to);
      if (from.location !== MZ && to.controller === 0 && to.location === MZ) this.summonOrigins.set(next, from.location);
      if (from.location === SZ) this.setBackrow.delete(old);
      if (to.location === SZ && b[12] & 10) this.setBackrow.add(next);
      const wasExtra = this.extraSummoned.delete(old);
      const wasSummoned = this.summoned.delete(old);
      if (to.location === MZ && (from.location === EXTRA || wasExtra)) this.extraSummoned.add(next);
      if (to.location === MZ && wasSummoned) this.summoned.add(next);
      this.equipped.delete(old);
      if (from.location === MZ && to.location !== MZ)
        for (const [gear, wearer] of this.equipped) if (wearer === old) this.equipped.delete(gear);
    }
    if (msg.opcode === 62 && b.length >= 9) this.pendingSummons.add(address(gps(5)));
    if (msg.opcode === 63) {
      this.lastEnemySummons = new Set([...this.pendingSummons].filter(slot => slot.startsWith('1:')));
      for (const slot of this.pendingSummons) {
        this.summoned.add(slot);
        if (slot.startsWith('0:')) this.taxedSummons += this.drawCost(this.summonOrigins.get(slot) ?? 0);
        this.summonOrigins.delete(slot);
      }
      this.pendingSummons.clear();
      if (this.intent?.kind === 'summon') this.intent = undefined;
    }
    if (msg.opcode === 60 && b.length >= 9) {
      this.summoned.delete(address(gps(5)));
      this.summonOrigins.delete(address(gps(5)));
      if (this.intent?.kind === 'summon') this.intent = undefined;
    }
    if (msg.opcode === 110 && b.length === 9) {
      const attacker = gps(1), target = gps(5);
      if (attacker.controller === 0) this.attacked.add(address(attacker));
      this.currentBattleCard = target.location !== MZ ? undefined : attacker.controller === 0 ? attacker : target;
      this.battleFoe = target.location !== MZ ? undefined : attacker.controller === 1 ? attacker : target;
    }
    if (msg.opcode === 114) this.currentBattleCard = this.battleFoe = undefined;
  }
}

class Position {
  readonly p: Prompt;
  readonly own: Card[];
  readonly hand: Card[];
  readonly board: Card[];
  readonly gy: Card[];
  readonly banished: Card[];
  readonly foes: Card[];
  readonly foeField: Card[];
  readonly foeGy: Card[];
  readonly chains: Chain[];
  readonly enemy?: Chain;
  readonly pendingEnemy?: Chain;
  readonly source: number;
  readonly desc: number;
  readonly hint: number;
  readonly ours: boolean;
  readonly battle: boolean;
  readonly main: boolean;
  readonly frame: UtilityFrame;
  readonly deckCount: number;
  readonly avoidMill: boolean;
  readonly preventDeckout: boolean;

  constructor(readonly state: State, readonly deck: LightswornDeck, readonly mem: Memory) {
    this.p = state.prompt!;
    this.avoidMill = mem.banish.detect(state.cards, state.turn).handDeckMonstersToBanish;
    this.own = state.cards.filter(c => c.controller === 0);
    this.hand = this.own.filter(c => c.location === HAND);
    this.board = this.own.filter(c => c.location === MZ && face(c));
    this.gy = this.own.filter(c => c.location === GY);
    this.banished = this.own.filter(c => c.location === BANISHED && face(c));
    this.foeField = state.cards.filter(c => c.controller === 1 && field(c));
    this.foes = this.foeField.filter(c => c.location === MZ);
    this.foeGy = state.cards.filter(c => c.controller === 1 && c.location === GY);
    this.chains = mem.chains.filter(c => !c.resolved && !c.disabled);
    const top = this.chains.at(-1);
    this.enemy = top?.owner === 1 ? top : undefined;
    this.pendingEnemy = this.chains.findLast(c => c.owner === 1 && (!mem.resolving || c.index < mem.resolving));
    const resolving = mem.chains.find(c => c.index === mem.resolving);
    const explicit = resolvePromptCardCode(this.p);
    const described = Math.floor((this.p.description ?? 0) / 16);
    this.source = explicit || resolving?.card || (knownCards.has(described) ? described : 0) ||
      (mem.intent?.kind !== 'attack' ? mem.intent?.card.code : 0) || (top?.owner === 0 ? top.card : 0) || mem.announcedSource;
    this.desc = this.p.description ?? this.p.card?.description ??
      (resolving?.card === this.source ? resolving?.description : undefined) ??
      (mem.intent?.card.code === this.source ? mem.intent?.description : undefined) ?? 0;
    this.hint = Number(this.p.hint) || mem.hint;
    this.ours = state.turnPlayer === 0;
    this.battle = state.phase >= 8 && state.phase <= 0x80;
    this.main = state.phase === MAIN || state.phase === MAIN2;
    this.deckCount = state.counts?.[0]?.[DECK] ?? state.counts?.[0]?.deck ?? (this.own.some(c => c.location === DECK) ?
      this.own.filter(c => c.location === DECK).length : Math.max(0, deck.main.length - this.own.filter(c =>
        c.location !== EXTRA && !isExtra(c) && deck.main.includes(c.code)).length));
    // A reduced snapshot may omit the deck entirely. Only switch to recovery with a known count.
    this.preventDeckout = this.deckCount <= 5 && (state.counts?.[0]?.[DECK] !== undefined ||
      state.counts?.[0]?.deck !== undefined || this.own.some(c => c.location === DECK) || deck.main.length > 5);
    this.frame = { cards: state.cards, chains: this.chains, used: new Set(mem.used.keys()),
      turn: state.turn, turnPlayer: state.turnPlayer, phase: state.phase, lp: state.lp };
  }

  private fail(reason: string): never {
    throw new Error(`Lightsworn turn ${this.state.turn} opcode ${this.p.opcode}, source ${this.source}, hint ${this.hint}: ${reason}`);
  }

  private detail(c: Card) { return publicSelectionDetails(c, this.state.cards); }

  private has(code: number, location: number) {
    return this.own.some(c => c.code === code && c.location === location &&
      (location !== MZ && location !== SZ || live(c)));
  }

  private inDeck(code: number, location: number = DECK) {
    if (this.has(code, location)) return true;
    if (location === DECK && this.own.some(c => c.location === DECK)) return false;
    const list = location === EXTRA ? this.deck.extra : this.deck.main;
    const unseen = this.own.filter(c => c.code === code && c.location !== location).length +
      this.own.reduce((n, c) => n + (c.overlays?.filter(id => id === code).length ?? 0), 0);
    return list.filter(id => id === code).length > unseen;
  }

  private deckHas(eligible: (code: number) => boolean, location: number = DECK) {
    const list = location === EXTRA ? this.deck.extra : this.deck.main;
    return list.some(code => eligible(code) && this.inDeck(code, location)) ||
      this.own.some(c => c.location === location && eligible(c.code));
  }

  private uses(code: number, offset: number, location?: number) {
    if (location !== undefined) return this.mem.used.get(`${code}:${offset}:${location}`) ?? 0;
    const key = `${code}:${offset}:`;
    return [...this.mem.used].reduce((n, [k, count]) => n + (k.startsWith(key) ? count : 0), 0);
  }

  private novel(code: number, group: readonly Card[]) {
    return !group.some(c => c.code === code);
  }

  private slots() { return Math.max(0, 5 - this.own.filter(c => c.location === MZ && c.sequence < 5).length); }

  private scheduledMills() {
    return this.ours ? this.board.filter(live).reduce((sum, c) => sum +
      (c.code === C.raiden ? 2 : c.code === C.lumina || c.code === C.michael ? 3 :
        c.code === C.judgment || c.code === C.enlightenment ? 4 : 0), 0) : 0;
  }

  private canMill(count: number, draws = 0) {
    return (!count || !this.avoidMill) && this.deckCount >= count + draws + this.scheduledMills() + 1;
  }

  private interaction(c: Card): number {
    if (c.location !== MZ || !live(c)) return 0;
    switch (c.code) {
      case C.enlightenment: return this.state.lp[0] > 2000 ? 175 : 62;
      case C.winda: return 160;
      case C.desirae: return this.gear(c) ? 160 : 90;
      case C.sp: return this.board.some(x => address(x) !== address(c)) ? 145 : 115;
      case C.photonLord:
      case C.caesar:
      case C.lars: return c.overlays && c.overlays.length < (c.code === C.lars ? 2 : 1) ? 30 : 145;
      case C.apollousa: return atk(c) >= 800 || c.attack === undefined ? 160 : 35;
      case C.hopeHarbinger:
      case C.toad:
      case C.rulkallos:
      case C.dragostapelia:
      case C.kaleido:
      case C.disPater: return 145;
      case C.ip: return this.inDeck(C.sp, EXTRA) && this.board.some(x => address(x) !== address(c) && !endboard.has(x.code)) ? 123 : 45;
      case C.baldrake: return this.board.some(x => address(x) !== address(c) && attribute(x) & (LIGHT | DARK) && !endboard.has(x.code)) ? 115 : 35;
      default: return 0;
    }
  }

  private protected(c: GuardrailCard) {
    return c.controller === 0 && c.location === MZ && (this.interaction(c) >= 100 ||
      c.code === C.desirae && (this.has(C.sequence, GY) || this.has(C.requiem, GY)) ||
      judgmentDragons.has(c.code) && this.enlightenmentPartner(c.code) ||
      c.code === C.athena && this.board.some(x => x.code !== C.athena && lightsworn.has(x.code)));
  }

  private enlightenmentPartner(code: number) {
    const partner = code === C.judgment ? C.punishment : C.judgment;
    return this.inDeck(C.enlightenment, EXTRA) && (this.has(partner, GY) || this.has(partner, MZ));
  }

  private gear(c: Card) {
    return this.own.filter(g => g.location === SZ && isLink(g) &&
      (this.mem.equipped.get(address(g)) === address(c) || g.equippedTo && address(g.equippedTo) === address(c)))
      .reduce((n, g) => n + (g.link || linkRating.get(g.code) || 0), 0);
  }

  private removal(c: Card, mode: RemovalMode = 'destroy', targeted = true) {
    if (c.controller !== 1 || !field(c)) return -220;
    return publicFieldRemovalValue(c, undefined, { ...this.frame, mode, targeted });
  }

  private negate(c: Card, targeted = true) {
    if (c.controller !== 1 || !field(c) || !live(c) || c.location === MZ && targeted && !publicMonsterTargetable(c, this.frame)) return -180;
    const pending = this.pendingEnemy;
    if (pending?.location === c.location && pending.sequence === c.sequence && pending.card === c.code)
      return 135 + assessPublicEffect(pending, this.frame).priority;
    if (c.location === SZ) {
      if (FLOODGATE_BACKROW.has(c.code)) return 130;
      const persistent = Boolean((c.type ?? 0) & 0x10e0000);
      const rem = this.removal(c, 'destroy', targeted);
      if (persistent && rem > 0) return Math.max(65, publicNegationTargetValue(c, { ...this.frame, targeted }), rem);
    }
    return Math.max(5, publicNegationTargetValue(c, { ...this.frame, targeted }));
  }

  private shuffleValue(c: Card) {
    if (c.location !== GY) return -300;
    if (this.preventDeckout)
      return c.controller === 0 && c.code && !isExtra(c) && !this.deck.extra.includes(c.code) ? 100 : -300;
    return graveShuffleTargetValue(c, this.frame);
  }

  private graveThreat(c: Card) {
    if (c.controller !== 1) return -150;
    if (this.chains.some(link => link.owner === 0 && link.card !== this.source &&
        (bystials.has(link.card) || shufflers.has(link.card) || link.card === C.calledBy) &&
        link.targets.some(target => address(target) === address(c)))) return -200;
    if (this.chains.some(link => link.owner === 1 && (link.targets.some(target => address(target) === address(c)) ||
        link.location === GY && link.card === c.code && link.sequence === c.sequence &&
        (tearFusers.has(c.code) || horus.has(c.code) || c.code === C.kaleido || c.code === C.rulkallos)))) return 260;
    return Math.max(graveInterruptionTargetValue(c, this.frame), publicGraveRemovalValue(c, this.frame));
  }

  private extraOpponent() {
    return this.foes.some(c => face(c) && (this.mem.extraSummoned.has(address(c)) ||
      c.summonType !== undefined && oneOf(c.summonType & 0x0f000000, 0x03000000, 0x06000000, 0x08000000, 0x0c000000) ||
      c.specialSummoned === true && isExtra(c)));
  }

  private reflects(foe: Card) {
    if (!live(foe)) return false;
    return REFLECT_DAMAGE_MONSTERS.has(foe.code) || equippedMikanko.has(foe.code) &&
      (foe.equipped || this.state.cards.some(g => g.location === SZ && face(g) &&
        (this.mem.equipped.get(address(g)) === address(foe) ||
          [g.equippedTo, g.equipTarget].some(t => t && address(t) === address(foe)))));
  }

  private coffinSend(c: Card, foe: Card) {
    return horus.has(c.code) && face(c) && this.has(C.sarcophagus, SZ) &&
      !this.uses(C.sarcophagus, 1, SZ) && this.removal(foe, 'send', false) > 0;
  }

  private safeBattle(c: Card, foes = this.foes, direct = Boolean(c.direct)) {
    if ((!foes.length || direct) && this.mem.spDirectLock) return false;
    return !foes.length || direct ? canSafelyAttackTarget(c, foes, x => ({ ...x, attack: atk(x) }), direct) :
      foes.some(foe => this.battleTarget(c, foe) > 0);
  }

  private battleTarget(c: Card, foe: Card) {
    if (this.coffinSend(c, foe)) return 120 + this.removal(foe, 'send', false) / 3;
    if (this.reflects(foe)) return -1000;
    return publicBattleAttackValue({ ...c, attack: atk(c) }, foe, this.frame);
  }

  // Explore attacks against public targets. A defender is removed at most once;
  // face-down cards and known protection cannot be counted for guaranteed lethal.
  private projectedDamage(group = this.board, foes = this.foes, coffinAvailable = true): number {
    const attackers = group.filter(c => (c.position ?? 1) & 1 && !this.mem.attacked.has(address(c)));
    if (!foes.length) return this.mem.spDirectLock ? 0 : attackers.reduce((n, c) => n + atk(c), 0);
    const search = (remaining: Card[], defenders: Card[], coffin = true): number => {
      if (!defenders.length) return this.mem.spDirectLock ? 0 : remaining.reduce((n, c) => n + atk(c), 0);
      let best = 0;
      for (const [i, attacker] of remaining.entries()) {
        for (const [j, defender] of defenders.entries()) {
          if (!face(defender)) continue;
          const left = remaining.filter((_, n) => n !== i), targets = defenders.filter((_, n) => n !== j);
          if (coffin && this.coffinSend(attacker, defender)) best = Math.max(best, search(left, targets, false));
          if (this.reflects(defender) || this.removal(defender, 'destroy', false) <= 0) continue;
          const defense = Boolean((defender.position ?? 1) & 4);
          const power = defense ? defender.defense ?? 0 : atk(defender);
          if (atk(attacker) <= power) continue;
          const damage = defense ? 0 : atk(attacker) - power;
          best = Math.max(best, damage + search(left, targets, coffin));
        }
        if (attacker.direct && !this.mem.spDirectLock)
          best = Math.max(best, atk(attacker) + search(remaining.filter((_, n) => n !== i), defenders, coffin));
      }
      return best;
    };
    return search(attackers, foes, coffinAvailable);
  }

  private lethal() { return this.ours && this.state.turn > 1 && this.projectedDamage() >= this.state.lp[1]; }

  private wipe(code: number) {
    const source = this.board.find(c => c.code === code);
    const mode = code === C.enlightenment ? 'banish' : 'destroy';
    const enemies = this.foeField;
    const gain = enemies.reduce((sum, c) => sum + Math.max(0, this.removal(c, mode, false)), 0);
    const lost = this.own.filter(c => field(c) && c !== source && (!source || address(c) !== address(source))).reduce((sum, c) =>
      sum + (this.protected(c) ? 120 : interactionBackrow.has(c.code) ? 65 : c.code === C.sarcophagus ? 70 :
        lightsworn.has(c.code) && this.has(C.athena, MZ) && mode === 'banish' ? 0 : 20), 0);
    const activeFoeGrave = code === C.enlightenment ? this.foeGy.filter(c => this.graveThreat(c) >= 115).length : 0;
    const lostGrave = code === C.enlightenment ? this.gy.filter(c => this.graveResource(c) >= 130).length * 9 : 0;
    const opensLethal = this.ours && this.state.turn > 1 && source && enemies.length &&
      !this.mem.spDirectLock && atk(source) >= this.state.lp[1];
    if (opensLethal && gain > 0) return 320;
    let synchroCost = 0;
    if (code === C.judgmentSynchro) {
      const remainingLp = Math.ceil(this.state.lp[0] / 2);
      if (remainingLp < 1000) return -230;
      synchroCost += remainingLp <= 1500 ? 60 : remainingLp <= 2500 ? 35 : 15;
      const hasNonDragonFollowup = this.ours && this.main && (
        this.hand.some(x => (isMonster(x) && !isDragon(x) && (oneOf(x.code, C.weiss, C.scheiren, C.tearKash, C.engraver) || horus.has(x.code))) ||
          oneOf(x.code, C.shaddollFusion, C.elShaddollFusion, C.tract, C.reborn)) ||
        this.gy.some(x => !isDragon(x) && (tearFusers.has(x.code) || horus.has(x.code) && this.has(C.sarcophagus, SZ) ||
          oneOf(x.code, C.engraver, C.snow, C.weiss)))
      );
      if (hasNonDragonFollowup) synchroCost += 45;
    }
    const trade = gain + activeFoeGrave * 45 - lost - lostGrave - synchroCost;
    return (gain > 0 || activeFoeGrave > 0) && trade >= 45 ? 115 + Math.min(trade, 175) : -200;
  }

  private normalScore(c: Card) {
    const guard = guardNormalSummon(c.code, level(c));
    if (guard !== undefined || c.code === C.shigure) return guard ?? -250;
    if (oneOf(c.code, C.wulf, C.felis, ...judgmentDragons)) return -300;
    if (this.avoidMill && oneOf(c.code, C.raiden, C.merrli, C.reino, C.garoth, C.redTears)) return -120;
    if (c.code === C.reino) return this.deckHas(code => tearFusers.has(code) && !this.uses(code, 1)) ? 195 : 50;
    if (c.code === C.redTears) return this.inDeck(C.engraver) && !this.uses(c.code, 0) ? 177 : 54;
    if (c.code === C.lumina) return this.hand.length > 1 && this.gy.some(x => lightsworn.has(x.code) && level(x) <= 4) ? 185 : 54;
    if (c.code === C.raiden) return this.canMill(4) && !this.uses(c.code, 0) ? 172 : 52;
    if (c.code === C.merrli) return this.canMill(3) && !this.uses(c.code, 0) ? 163 : 50;
    if (c.code === C.dragon) return this.board.some(x => isTuner(x) && level(x) === 4) ? 162 : 46;
    if (c.code === C.weiss) return this.inDeck(C.requiem, EXTRA) && this.smithRecruitAvailable() ? 157 : this.board.some(x => !isTuner(x)) ? 139 : 23;
    if (c.code === C.seyfert) return 130;
    if (c.code === C.lurrie) return this.inDeck(C.requiem, EXTRA) && this.smithRecruitAvailable() ? 130 : -30;
    if (c.code === C.garoth) return this.board.some(x => lightsworn.has(x.code) && x.code !== c.code) ? 146 : 44;
    if (shaddoll.has(c.code)) return this.board.some(x => isTuner(x) && level(x) + level(c) === 8) ? 126 : -20;
    return this.board.length && level(c) === 4 ? 87 : atk(c) >= 1700 ? 32 : -20;
  }

  private smithRecruitAvailable() {
    return [C.redTears, C.engraver].some(code => this.inDeck(code) || this.has(code, HAND));
  }

  private extraScore(code: number, asFusion = false): number {
    const guarded = guardTurnOneExtraSummon(code, this.state.turn);
    if (guarded !== undefined) return guarded;
    const goodMill = this.canMill(4) && !this.mem.drawCost(EXTRA);
    const hasFoe = this.foeField.length > 0;
    const spare = this.board.filter(c => !this.protected(c));
    switch (code) {
      case C.exciton:
        return !this.lethal() && excitonGain(this.state, { code, controller: 0, location: EXTRA }) >= 90 ? 225 : -180;
      case C.athena: return this.avoidMill ? -60 : 178 + 10 * Math.min(2, spare.filter(c => lightsworn.has(c.code)).length);
      case C.maiden: return !this.uses(code, 1) && this.canMill(6) ? 170 : -60;
      case C.michael: return hasFoe && this.state.lp[0] > 1000 ? 186 : this.scheduledMills() >= this.deckCount - 4 ? -60 : 58;
      case C.enlightenment: return this.state.lp[0] > 2000 ? 254 : hasFoe ? 162 : 74;
      case C.judgmentSynchro: return hasFoe && this.state.lp[0] > 1000 ? 156 : -35;
      case C.vampire: return goodMill && !this.uses(code, 0) ? 194 : hasFoe ? 50 : -50;
      case C.reaper: return this.canMill(5) && this.enemyDeckCount() > 5 && !this.mem.drawCost(EXTRA) ? 161 : -40;
      case C.photonLord: return this.has(code, MZ) ? 75 : 203;
      case C.hopeHarbinger: return this.has(code, MZ) ? 74 : this.has(C.photonLord, MZ) ? 212 : 185;
      case C.dingirsu: return hasFoe ? 223 : this.board.some(c => this.protected(c)) ? 105 : -35;
      case C.lars: return 195;
      case C.bahamut: return this.inDeck(C.toad, EXTRA) && !this.has(C.toad, MZ) ? 211 : -70;
      case C.caesar: return 215;
      case C.toad: return 221;
      case C.omega: return this.enemyHandCount() ? 136 : hasFoe ? 87 : 45;
      case C.amritara: return this.inDeck(C.cryme) || this.inDeck(C.sulliek) ? 170 : hasFoe ? 75 : 54;
      case C.chaosAngel: return hasFoe ? 224 : this.board.some(c => isExtra(c)) ? 148 : 121;
      case C.disPater: return this.state.cards.some(c => c.controller === 1 && c.location === BANISHED && face(c)) ? 232 : this.banished.some(face) ? 180 : 152;
      case C.moon: return this.inDeck(C.requiem, EXTRA) && this.smithRecruitAvailable() &&
        !this.board.some(c => isLightFiend(c)) ? 159 : -65;
      case C.requiem: return this.smithRecruitAvailable() && !this.has(C.requiem, GY) ? 196 : -65;
      case C.sequence: return !this.uses(code, 0) && this.deckHas(id => smithFusions.has(id), EXTRA) ? 194 : -60;
      case C.necroquip: return this.board.some(c => this.gear(c) && c.code !== C.desirae) ?
        this.inDeck(C.caesar, EXTRA) && this.board.concat(this.gy.filter(c => !this.uses(C.engraver, 2)))
          .some(c => c.code === C.engraver) ? 223 : 181 : -80;
      case C.desirae: return 233 + (this.has(C.requiem, GY) || this.has(C.sequence, GY) ? 15 : 0);
      case C.fiendsmithLacrima: return this.gy.some(c => c.code === C.redTears && !this.uses(c.code, 0) ||
        c.code === C.engraver && !this.uses(c.code, 2)) ? 231 : 187;
      case C.apollousa: return spare.length >= 3 || spare.some(c => (c.link || linkRating.get(c.code) || 0) >= 2) ? 216 : 138;
      case C.ip: return this.inDeck(C.sp, EXTRA) && !this.has(C.ip, MZ) && !this.has(C.sp, MZ) && spare.length >= 3 ? 153 : -55;
      case C.sp: return hasFoe || this.foeGy.some(c => this.graveThreat(c) >= 115) ? 219 :
        this.has(C.sp, MZ) ? -35 : 143;
      case C.construct: return this.slots() > 1 ? 223 : 193;
      case C.winda: {
        return this.has(C.winda, MZ) || this.deferWinda() ? -80 : !this.ours || this.state.phase === MAIN2 ? 267 :
          this.source === C.schism ? 135 : this.state.turn === 1 ? 237 : 185;
      }
      case C.apkallone: return this.foeField.some(c => this.negate(c) >= 75) ? 248 : 169;
      case C.wendigo: return 96;
      case C.rulkallos: return this.has(code, MZ) ? 153 : 274;
      case C.kaleido: return this.has(code, MZ) ? 152 : hasFoe ? 280 : 240;
      case C.dragostapelia: return hasFoe ? 243 : 232;
      case C.garura: return this.canMill(0, 1) ? 137 : 75;
      case C.mudragon: return 116;
      default: return asFusion ? -50 : this.state.turn === 1 ? -80 : hasFoe ? 35 : 15;
    }
  }

  private enemyDeckCount() { return this.state.counts?.[1]?.[DECK] ?? this.state.counts?.[1]?.deck ?? 40; }
  private enemyHandCount() {
    return this.state.counts?.[1]?.[HAND] ?? this.state.counts?.[1]?.hand ?? (this.state.cards.filter(c => c.controller === 1 && c.location === HAND).length || 1);
  }

  private synchroGroup(code: number, group: Card[]) {
    const total = extraSynchro.get(code);
    if (!total || group.reduce((n, c) => n + level(c), 0) !== total ||
        code === C.judgmentSynchro && group.some(c => !(attribute(c) & LIGHT))) return false;
    return group.some((tuner, i) => (isTuner(tuner) || code === C.chaosAngel && Boolean(attribute(tuner) & (LIGHT | DARK))) &&
      group.every((c, j) => i === j || (code === C.amritara ? isTuner(c) || Boolean(attribute(c) & LIGHT) : !isTuner(c)) &&
        (code !== C.chaosAngel || Boolean(attribute(c) & (LIGHT | DARK)))) &&
      (code !== C.disPater || group.some((c, j) => i !== j && isDragon(c))) &&
      (code !== C.michael || group.every((c, j) => i === j || Boolean(attribute(c) & LIGHT))) &&
      (code !== C.amritara || group.filter((c, j) => i !== j && !isTuner(c)).length === 1));
  }

  private linkGroup(code: number, group: Card[]) {
    const total = linkRating.get(code);
    if (!total) return false;
    if (code === C.requiem) return group.length === 1 && isLightFiend(group[0]);
    if (code === C.sequence && !group.some(isLightFiend) || code === C.ip && group.some(isLink) ||
        code === C.apollousa && new Set(group.map(c => c.code)).size !== group.length) return false;
    if (group.length < 2 || code !== C.apollousa && group.length !== 2) return false;
    if (oneOf(code, C.moon, C.sp) && group.some(c => c.type !== undefined && !(c.type & EFFECT))) return false;
    let sums = [0];
    for (const c of group) {
      const rating = c.link || linkRating.get(c.code) || 1;
      sums = sums.flatMap(n => rating === 1 ? [n + 1] : [n + 1, n + rating]);
    }
    return sums.includes(total);
  }

  private extraGroup(code: number, group: Card[]) {
    if (linkRating.has(code)) return this.linkGroup(code, group);
    if (extraSynchro.has(code)) return this.synchroGroup(code, group);
    const rank = extraXyz.get(code);
    if (!rank || group.length !== 2) return false;
    return group.every(c => level(c) === rank &&
      (code !== C.bahamut || attribute(c) === WATER) &&
      (code !== C.caesar || ((c.race ?? 0) & FIEND) !== 0 || isLightFiend(c) || c.code === C.necroquip));
  }

  private canMakeExtra(code: number, group = this.board.filter(c => !this.protected(c))) {
    const needs = code === C.requiem ? 1 : 2;
    const max = code === C.apollousa ? 4 : extraSynchro.has(code) ? Math.min(5, group.length) : needs;
    const walk = (i: number, chosen: Card[]): boolean => {
      if (chosen.length >= needs && this.extraGroup(code, chosen)) return true;
      if (chosen.length >= max) return false;
      return group.slice(i).some((c, j) => walk(i + j + 1, [...chosen, c]));
    };
    return walk(0, []);
  }

  private summonPenalty(location: number) {
    const draws = this.mem.drawCost(location);
    if (!draws || !this.ours) return 0;
    const established = this.board.some(c => this.interaction(c) >= 100) ||
      this.own.some(c => c.location === SZ && live(c) && interactionBackrow.has(c.code));
    if (established && (this.state.turn === 1 || this.lethal() || !this.foes.length)) return 320;
    return draws * (this.mem.taxedSummons >= 2 ? 140 : established ? 110 : 44);
  }

  private specialScore(c: Card) {
    const code = c.code;
    if (horus.has(code)) return this.has(C.sarcophagus, SZ) && this.slots() ? 182 + (code === C.imsety ? 10 : 0) : -90;
    if (code === C.lubellion) {
      const tribute = this.board.some(x => !this.protected(x) && isDragon(x) && level(x) >= 6 && attribute(x) === DARK);
      return tribute && this.deckHas(id => id === C.regained || id === C.lost) ? 203 : tribute && this.foes.length > 0 ? 70 : -180;
    }
    if (judgmentDragons.has(code)) {
      if (this.enlightenmentPartner(code)) return 235;
      return code === C.judgment && this.foeField.length ? 205 :
        this.ours && this.state.turn > 1 && this.projectedDamage([...this.board, { ...c, position: 1 }]) >= this.state.lp[1] ? 225 :
        this.deckHas(id => id === C.enlightenment, EXTRA) && this.canMill(code === C.judgment ? 4 : 0) ? 145 : 65;
    }
    if (c.location !== EXTRA) return atk(c) > 0 ? 85 : 12;
    if (code === C.enlightenment) {
      const pair = [...judgmentDragons].some(id => this.has(id, GY) &&
        this.board.some(x => x.code !== id && judgmentDragons.has(x.code)));
      return pair ? this.extraScore(code) : -225;
    }
    if (code === C.necroquip && !this.board.some(x => this.gear(x) && !this.protected(x))) return -220;
    if (code !== C.necroquip && (extraXyz.has(code) || extraSynchro.has(code) || linkRating.has(code)) &&
        !this.canMakeExtra(code)) return -260;
    if (this.has(C.winda, MZ) && this.state.turn > 1 && this.foes.length === 0 && this.extraScore(code) < 175) return -125;
    return this.extraScore(code);
  }

  private graveResource(c: Card): number {
    if (tearFusers.has(c.code)) return this.uses(c.code, 1) ? 49 : 172;
    if (c.code === C.engraver) return this.uses(c.code, 2) ? 65 : 166;
    if (c.code === C.sequence || c.code === C.requiem) return this.has(C.desirae, MZ) || this.inDeck(C.desirae, EXTRA) ? 148 : 59;
    if (c.code === C.snow || c.code === C.schism || shufflers.has(c.code) || horus.has(c.code)) return 156;
    if (judgmentDragons.has(c.code)) return this.enlightenmentPartner(c.code) ? 280 : 122;
    if (lightsworn.has(c.code)) {
      const unique = this.gy.filter(x => x.code === c.code).length <= 1;
      return (unique ? 89 : 31) + (c.code === C.weiss || c.code === C.raiden ? 19 : 0);
    }
    if (c.code === C.lubellion || bystials.has(c.code)) return 113;
    if (c.code === C.trivikarma || c.code === C.redTears || c.code === C.blackGoat) return 101;
    if (shaddoll.has(c.code)) return this.inDeck(C.winda, EXTRA) && (this.has(C.schism, SZ) || this.has(C.schism, HAND)) ? 120 : 42;
    return 32 + atk(c) / 200;
  }

  private liveTear() { return this.board.some(c => live(c) && (tearMonsters.has(c.code) || c.code === C.amritara)); }

  private liveFoe(score: (c: Card) => number) {
    return Math.max(0, ...this.foeField.map(score));
  }

  private threatenedOwn() {
    return this.chains.some(e => e.owner === 1 && e.targets.some(t => this.board.some(c => address(c) === address(t) && this.protected(c))));
  }

  private counter(kind: 'monster' | 'spell' | 'summon' | 'any', targeted = false) {
    const e = this.enemy;
    if (!e || publicActivationNegationProtected(e, this.frame)) return -150;
    const source = this.foeField.find(c => address(c) === address({ controller: 1, location: e.location, sequence: e.sequence ?? -1 }));
    if (source && disabled(source)) return -160;
    const valid = kind === 'any' || (kind === 'summon' ? publicEffectSpecialSummons(e) :
      kind === 'spell' ? e.location === SZ && (source?.type === undefined || Boolean(source.type & SPELL)) :
        e.location !== SZ && (!targeted || e.location === MZ && source && this.negate(source) > 0));
    if (!valid) return -150;
    const threat = assessPublicEffect(e, this.frame).priority;
    return threat >= 48 || this.threatenedOwn() ? 147 + threat : -30;
  }

  private commandActivation(c: Card, description = 0): number {
    const code = c.code;
    const n = effect(code, description);
    const gy = c.location === GY, hand = c.location === HAND;
    const proactive = this.ours && this.main && !this.chains.length;
    const faceFoe = this.foes.some(x => live(x) && this.negate(x) > 0);
    const foe = this.liveFoe(x => this.removal(x));
    if (field(c) && disabled(c) || c.location === SZ && this.mem.impermColumns.has(c.sequence)) return -300;
    if (this.avoidMill && (oneOf(code, C.foolish, C.grass, C.athena, C.raiden) ||
        gy && oneOf(code, C.kelbek, C.agido, C.squamata, C.saronir) ||
        !gy && oneOf(code, C.reino, C.redTears, C.tearKash) ||
        code === C.dragon && c.location === MZ || code === C.construct && !gy && n !== 1 ||
        code === C.sarcophagus && n !== 1 && !(description === 221 && this.battle) ||
        hand && code === C.imsety || code === C.lumina && n === 1)) return -300;
    if (GENERIC_HANDTRAPS.has(code)) {
      if ((code === C.fuwalos || code === GENERIC_CODES.purulia || code === GENERIC_CODES.droll) &&
          !guardHandTrapPhase(code, this.ours, this.state.phase, this.state.phase === END)) return -300;
      const draw = drawHandTrapScore(c, this.frame, { drawLocked: this.mem.drawLocked, ownDrawTaxActive: this.mem.drawTaxOwn,
        opponentDrawTaxActive: this.mem.drawTaxes.size > 0, canContinueWithoutSearch: this.board.length > 1 });
      if (draw !== undefined) return draw;
      if (code === GENERIC_CODES.veiler) return this.counter('monster', true);
      return standardHandTrapScore(c, this.frame, { stopDraw: () => this.hand.length >= 2 && this.slots() > 0,
        protectBoard: this.board.some(x => this.protected(x)), preserveLightRoute: true, priorityFieldTargets: endboard,
        minimumAshThreat: 60, minimumFieldThreat: 60 }) ?? -125;
    }
    const guard = guardGenericEffectYn(code, description, { hasFoeFaceUpMonster: faceFoe,
      hasFoeAnyCard: this.foeField.length > 0, foeGyLength: this.foeGy.length });
    if (guard === false && !(code === C.sp && n === 1 && this.threatenedOwn())) return -230;

    if (bystials.has(code) && hand) {
      const threat = Math.max(0, ...this.foeGy.filter(x => isMonster(x) && attribute(x) & (LIGHT | DARK)).map(x => this.graveThreat(x)));
      if (threat >= 100) return 98 + threat;
      const safeFuel = this.gy.some(x => isMonster(x) && attribute(x) & (LIGHT | DARK) && this.graveResource(x) < 112);
      const payoff = this.has(C.lubellion, GY) || code === C.magnamhut || this.inDeck(C.disPater, EXTRA) &&
        this.board.some(x => isTuner(x) && level(x) === 4) || this.inDeck(C.reaper, EXTRA) && this.board.some(x => level(x) === 6);
      return proactive && payoff && (safeFuel || threat > 0) ? 136 - this.summonPenalty(HAND) : -120;
    }
    if (tearFusers.has(code) && gy) return this.fusionOptions(code).length && this.slots() ? 264 - this.summonPenalty(EXTRA) : -170;
    if (shufflers.has(code)) {
      if (hand) return this.hand.some(x => x.code !== code && shufflers.has(x.code)) ? 108 : -90;
      if (c.location === MZ && this.ours && this.state.turn > 1 && this.state.phase < MAIN2 &&
          !this.mem.attacked.has(address(c))) return -170;
      if (this.chains.some(e => e.owner === 0 && shufflers.has(e.card))) return -170;
      return [...this.gy, ...this.foeGy].some(x => address(x) !== address(c) && this.shuffleValue(x) > 0) ? 219 : -170;
    }
    let summonSource = 0;
    if (code === C.requiem && n !== 1 && !gy) {
      const deckSmith = this.inDeck(C.engraver) || this.inDeck(C.redTears);
      const handSmith = this.has(C.engraver, HAND) || this.has(C.redTears, HAND);
      summonSource = handSmith && !deckSmith ? HAND :
        deckSmith && !handSmith ? DECK :
        handSmith && deckSmith ? (this.summonPenalty(HAND) <= this.summonPenalty(DECK) ? HAND : DECK) : DECK;
    } else if (code === C.disPater && n !== 0 && n !== 1) {
      summonSource = BANISHED;
    } else if (code === C.sequence && n !== 1 && !gy || code === C.tract && gy ||
      oneOf(code, C.shaddollFusion, C.elShaddollFusion, C.schism) ||
      code === C.bahamut) {
      summonSource = EXTRA;
    } else if (code === C.engraver && gy || code === C.snow && gy ||
      code === C.reborn || code === C.redTears && gy || code === C.lumina && n !== 1 || code === C.weiss && gy ||
      gy && oneOf(code, C.wulf, C.felis, C.falco, C.lurrie)) {
      summonSource = GY;
    } else if (hand && oneOf(code, C.dragon, C.weiss, C.havnis, C.scheiren, C.tearKash, C.nessie, C.mothman)) {
      summonSource = HAND;
    }
    return this.effectScore(c, description, n, proactive, faceFoe, foe) - (summonSource ? this.summonPenalty(summonSource) : 0);
  }

  private effectScore(c: Card, description: number, n: number, proactive: boolean, faceFoe: boolean, foe: number): number {
    const code = c.code, gy = c.location === GY, hand = c.location === HAND;
    switch (code) {
      case C.charge: return !this.mem.drawLocked && this.canMill(3) && this.deckHas(id => lightsworn.has(id)) ? 246 : -240;
      case C.solar: return !this.mem.drawLocked && this.canMill(2, 2) && this.hand.some(x => lightsworn.has(x.code)) ?
        this.hand.some(x => x.code === C.wulf || x.code === C.felis) ? 250 : 208 : -200;
      case C.dragon:
        if (hand) return this.slots() && this.gy.some(x => lightsworn.has(x.code)) ? 216 : -130;
        if (gy) return !this.mem.drawLocked && this.deckHas(id => judgmentDragons.has(id)) ? 205 : -120;
        return this.deckHas(id => id !== code && (lightsworn.has(id) || id === C.aegis)) ? 244 : -140;
      case C.weiss: return hand ? this.canMill(2) && this.slots() ? 229 : -130 :
        this.slots() && this.gy.some(x => lightsworn.has(x.code) && x.code !== code) ? 250 : -145;
      case C.lumina:
        return n === 1 ? 80 : this.slots() && this.hand.length && this.gy.some(x => lightsworn.has(x.code) && level(x) <= 4) ? 196 : -140;
      case C.raiden: return n === 1 ? 80 : this.canMill(2) ? 185 : -180;
      case C.wulf: return gy && this.slots() ? 225 : -155;
      case C.felis: return gy ? this.slots() ? 225 : -155 : this.foes.some(x => this.removal(x) >= 65) &&
        (this.canMill(3) || this.ours && atk(c) < Math.max(...this.foes.map(atk))) ? 190 : -165;
      case C.garoth: return this.canMill(2, 2) ? 147 : -70;
      case C.athena: return n === 0 || !proactive ? 251 : this.canMill(2) &&
        this.gy.some(x => lightsworn.has(x.code) && (this.graveResource(x) < 75 || this.has(C.punishment, HAND))) ? 145 : -150;
      case C.maiden: return gy || n === 2 ? this.canMill(3) ? 204 : -150 : this.canMill(3, 3) ? 189 : -175;
      case C.michael:
        return n === 2 || this.state.phase === END ? 75 : gy ? this.deckCount < 15 ? 220 : 82 :
          this.state.lp[0] > 1000 && this.liveFoe(x => this.removal(x, 'banish')) >= 20 ? 211 : -175;
      case C.exciton:
        return !this.lethal() && excitonGain(this.state, c) >= 80 ? 245 : -180;
      case C.judgment:
        if (n === 2 || this.state.phase === END) return 50;
        return this.state.lp[0] > 1000 ? this.wipe(code) : -230;
      case C.judgmentSynchro:
        if (n === 1 || this.state.phase === END) return 50;
        return this.wipe(code);
      case C.enlightenment:
        if (n === 1 || n === 2 || gy || this.state.phase === END) return 175;
        return this.state.lp[0] > 2000 ? this.wipe(code) : -250;
      case C.punishment: {
        const foes = this.foeGy.filter(x => !lightsworn.has(x.code) && this.graveThreat(x) >= 115).length;
        if (n === 1 || this.enemy === undefined && this.chains.at(-1)?.owner === 0) return this.canMill(4) ? 150 : -160;
        const lost = this.gy.filter(x => !lightsworn.has(x.code) && this.graveResource(x) >= 125).length;
        return this.state.lp[0] > 1000 && (foes >= 2 && foes > lost || this.foeGy.some(x =>
          !lightsworn.has(x.code) && this.graveThreat(x) >= 240) && lost <= 1) ? 224 : -200;
      }
      case C.aegis: return gy ? 208 : this.liveFoe(x => this.negate(x)) >= 60 ? 204 : -205;
      case C.shaddollFusion:
      case C.elShaddollFusion:
        return this.slots() && this.fusionOptions(code).length ? code === C.shaddollFusion && this.extraOpponent() ? 286 :
          !this.ours && (this.enemy || this.threatenedOwn()) ? 204 : proactive ? 216 : -115 : -160;
      case C.schism:
        if (!this.main || !this.slots() || !this.fusionOptions(code).length) return -160;
        if (this.ours) return foe >= 85 || this.state.phase === MAIN2 ? 190 : -65;
        if (this.chains.some(e => e.owner === 1 && (publicEffectClearsBackrow(e) ||
            e.targets.some(t => address(t) === address(c))))) return 270;
        if (this.fusionOptions(code).some(x => this.foes.some(f => face(f) &&
            attribute(f) === (x === C.construct ? LIGHT : x === C.wendigo ? WIND : DARK) &&
            this.removal(f, 'send', false) >= 55))) return 250;
        return this.enemy && (publicEffectSpecialSummons(this.enemy) || this.enemy.card === 44362883 && this.enemy.location === SZ) ? 264 :
          this.enemy && this.foes.some(f => live(f) && this.negate(f) >= 60) ? 219 : -110;
      case C.construct: return gy ? 178 : n === 1 ? foe > 0 ? 240 : -150 : this.deckHas(id => shaddoll.has(id) || shaddollSpells.has(id)) ? 246 : -80;
      case C.winda: return gy && this.gy.some(x => shaddollSpells.has(x.code)) ? 187 : -185;
      case C.wendigo: return gy ? 123 : this.battle && !this.ours && this.board.some(x => this.protected(x)) ? 153 : -175;
      case C.apkallone: return gy ? 218 : this.liveFoe(x => this.negate(x)) > 0 ? 252 : -180;
      case C.hedgehog: return !this.mem.drawLocked ? 179 : -110;
      case C.beast: return this.canMill(0, gy ? 1 : 2) && !this.mem.drawLocked ? 182 : -175;
      case C.squamata: return gy ? 219 : this.foes.length ? 199 : -210;
      case C.shaddollDragon: return gy ? this.foeField.some(x => x.location === SZ && this.removal(x) > 0) ? 218 : -205 :
        this.foeField.length ? 201 : -180;
      case C.ariel: return gy ? this.foeGy.some(x => this.graveThreat(x) >= 65) ? 221 : -180 : this.slots() ? 161 : -140;
      case C.falco: return this.slots() ? 133 : -155;
      case C.sarcophagus:
        if (n === 1 || description === 221 && this.battle) {
          const fighter = this.board.find(x => this.mem.currentBattleCard && address(x) === address(this.mem.currentBattleCard));
          const target = this.foes.find(x => this.mem.battleFoe && address(x) === address(this.mem.battleFoe));
          if (!fighter || !horus.has(fighter.code) || !target || this.removal(target, 'send', false) <= 0) return -160;
          const power = (target.position ?? 1) & 12 ? target.defense ?? 0 : atk(target);
          return !this.ours || !face(target) || this.reflects(target) || atk(fighter) <= power ||
            this.removal(target, 'destroy', false) <= 0 ? 251 : -160;
        }
        if (hand || c.location === SZ && !face(c)) return 251;
        return this.uses(code, 0, SZ) < 4 && this.hand.some(x => this.cost(x, 'send') >= 72) && this.deckHas(id => horus.has(id) &&
          !this.has(id, GY) && !this.has(id, MZ)) ? 225 : -160;
      case C.imsety: return hand ? !this.has(C.sarcophagus, SZ) && !this.has(C.sarcophagus, HAND) &&
        !this.mem.drawLocked && this.inDeck(C.sarcophagus) && this.hand.length >= 2 ? 255 : -155 : foe > 0 ? 222 : -180;
      case C.qebehsenuef: return this.board.some(x => x.code !== code && horus.has(x.code)) ? 176 : -90;
      case C.hapi: return this.foeGy.some(x => this.graveThreat(x) > 45) || this.banished.length || this.gy.length >= 2 ? 169 : -160;
      case C.duamutef: return this.canMill(0, new Set(this.board.filter(x => x.sequence < 5).map(x => x.code)).size) && !this.mem.drawLocked ? 178 : -165;
      case C.lubellion: return hand ? !this.mem.drawLocked && this.deckHas(id => bystials.has(id)) ? 202 : -170 :
        this.deckHas(id => id === C.regained || id === C.lost) ? 223 : -170;
      case C.magnamhut: return this.deckHas(id => id !== code && (bystials.has(id) || id === C.lubellion || id === C.dragon ||
        id === C.seyfert || judgmentDragons.has(id))) || this.gy.some(x => x.code !== code && isDragon(x)) ? 228 : -70;
      case C.druiswurm: return this.foes.some(x => this.removal(x, 'send') > 0) ? 247 : -175;
      case C.saronir: return this.deckHas(id => id === C.regained || id === C.lost || id === C.lubellion || bystials.has(id) && id !== code) ? 210 : -110;
      case C.baldrake: return this.board.some(x => x.code !== code && x.code !== C.desirae && !this.protected(x) &&
        attribute(x) & (LIGHT | DARK)) && faceFoe ? 233 : -190;
      case C.regained:
        if (hand || this.own.some(x => x.code === code && x.location === SZ && !face(x))) return 178;
        if (n === 1) return this.slots() && this.gy.some(x => bystials.has(x.code)) ? 232 : -155;
        return !this.mem.drawLocked && this.canMill(0, 1) ? 202 : -163;
      case C.lost: return hand || this.deckHas(id => bystials.has(id) || id === C.lubellion) ? 149 : -150;
      case C.reino: return gy ? this.slots() && this.hand.some(x => tearSpells.has(x.code) || tearMonsters.has(x.code)) ? 230 : -170 :
        this.deckHas(id => tearMonsters.has(id) && id !== code) ? 254 : -160;
      case C.scheiren: return this.slots() && this.hand.some(x => x.code !== code && isMonster(x)) && this.canMill(3) ? 246 : -150;
      case C.merrli: return this.canMill(3) ? 211 : -170;
      case C.havnis: return this.enemy?.location === MZ && this.slots() && this.canMill(3) ? 217 : -170;
      case C.tearKash:
        if (hand) return this.slots() && this.canMill(3) && this.hand.concat(this.gy).some(x => x.code !== code && tearMonsters.has(x.code)) ? 201 : -180;
        return this.canMill(gy ? 2 : 3) ? 200 : !gy && this.enemyDeckCount() > 3 ? 77 : -155;
      case C.kaleido:
        return gy ? this.slots() ? 251 : -165 : this.liveFoe(x => this.removal(x, 'return')) > 0 ? 254 : -180;
      case C.rulkallos: return gy ? this.slots() ? 256 : -150 : this.counter('summon');
      case C.sulliek:
        return gy ? !this.mem.drawLocked && this.deckHas(id => tearMonsters.has(id)) ? 200 : -150 :
          this.liveTear() && faceFoe ? this.counter('monster', true) > 0 ? 269 : proactive ? 155 : -90 : -160;
      case C.cryme: return gy ? !this.mem.drawLocked && this.banished.some(x => tearMonsters.has(x.code)) ? 172 : -160 :
        this.liveTear() ? this.counter('any') + 18 : -200;
      case C.perlereino:
        return hand || n < 1 ? !this.mem.drawLocked ? 242 : 122 : foe > 0 ? 229 : -190;
      case C.grief: return gy ? !this.mem.drawLocked && this.banished.some(x => tearSpells.has(x.code)) ? 173 : -150 : proactive && this.slots() && this.deckHas(id => tearMonsters.has(id)) ? 191 : -170;
      case C.heartbeat: return gy ? !this.mem.drawLocked && this.gy.some(x => tearSpells.has(x.code) && x.code !== code) ? 174 : -155 :
        this.foeField.some(x => x.location === SZ && this.removal(x, 'return') > 0) ? 199 : -166;
      case C.trivikarma:
        return gy && !this.mem.drawLocked && this.deckHas(id => tearSpells.has(id)) ? 216 : faceFoe && this.liveTear() ? 152 : -160;
      case C.engraver:
        if (hand) return !this.mem.drawLocked && this.inDeck(C.tract) && !this.has(C.tract, HAND) ? 223 : -140;
        if (gy) return this.slots() && this.gy.some(x => x.code !== code && isLightFiend(x)) ? 232 : -155;
        return this.gear(c) && foe > 0 ? 231 : -155;
      case C.redTears: return gy ? !this.ours && this.slots() && this.gy.some(x => x.code === C.requiem || x.code === C.sequence) ? 205 : -145 :
        this.deckHas(id => id === C.engraver || id === C.tract) ? 251 : -145;
      case C.tract:
        if (gy) return this.fusionOptions(code).length && this.slots() ? 236 : -160;
        return !this.mem.drawLocked && this.deckHas(id => isLightFiend({ code: id, controller: 0, location: DECK, sequence: 0 })) ? 234 : -160;
      case C.requiem:
        if (n === 1 || gy) return this.board.some(x => this.equipValue(x) > 0) ? this.has(C.desirae, MZ) ? 246 : 184 : -180;
        return this.smithRecruitAvailable() && (this.ours || !this.enemy || this.threatenedOwn()) ? 254 : -130;
      case C.sequence:
        if (n === 1 || gy) return this.board.some(x => this.equipValue(x) > 0) ? this.has(C.desirae, MZ) ? 258 : 149 : -170;
        return this.slots() && this.fusionOptions(code).length ? 255 : -180;
      case C.desirae:
        return gy ? this.foeField.length && this.gy.some(x => x.code !== code && isLightFiend(x)) ? 243 : -160 :
          this.gear(c) && this.liveFoe(x => this.negate(x, false)) >= 55 ? this.enemy ? 275 : proactive ? 184 : -105 : -170;
      case C.fiendsmithLacrima:
        return gy ? this.state.lp[1] <= 1200 ? 340 : this.gy.some(x => isLightFiend(x) && this.graveResource(x) < 120) ? 171 : -145 : 224;
      case C.lurrie: return gy && this.slots() ? 192 : -120;
      case C.necroquip: return !this.mem.drawLocked && this.canMill(0, 1) ? 177 :
        this.own.filter(x => x.location === SZ && x.sequence < 5).length < 5 &&
        this.state.cards.some(x => x.location === GY && isMonster(x)) ? 155 : -154;
      case C.foolish: return this.deckHas(id => id === C.wulf || id === C.weiss || id === C.dragon || shaddoll.has(id) ||
        tearFusers.has(id) || horus.has(id) || id === C.engraver || id === C.snow) ? 218 : -95;
      case C.reborn: return this.slots() && this.gy.concat(this.foeGy).some(x => isMonster(x) && this.revive(x) >= 90) ? 190 : -105;
      case C.calledBy: return calledEffectTarget(c, this.frame) || this.foeGy.some(x => isMonster(x) && this.graveThreat(x) >= 160) ? 248 : -115;
      case C.droplet: return this.liveFoe(x => this.negate(x, false)) >= 55 &&
        this.hand.concat(this.board).some(x => x.code !== code && this.cost(x, 'send') >= 60) ? this.enemy ? 265 : 220 : -185;
      case C.talents: return proactive && (!this.mem.drawLocked && this.canMill(0, 2) || this.foes.length || this.enemyHandCount()) ? 191 : -155;
      case C.shigure: return this.foes.some(x => this.negate(x) >= 45 &&
        (this.mem.lastEnemySummons.has(address(x)) || this.mem.lastEnemySummons.size === 0 && live(x))) ? 193 : -160;
      case C.snow:
        if (!gy) return faceFoe ? 202 : -170;
        return this.slots() && this.own.filter(x => x !== c && oneOf(x.location, HAND, MZ, SZ, GY) &&
          this.banishCost(x) > 5).length >= 7 && (this.enemy?.location === MZ || this.ours && (proactive || this.battle)) ? 214 : -178;
      case C.seyfert: return gy ? this.gy.some(x => judgmentDragons.has(x.code) || x.code === C.lubellion) ? 189 : -160 :
        this.hand.some(x => x.code !== code && isDragon(x)) && !this.mem.drawLocked ? 181 : -85;
      case C.nessie:
      case C.mothman: return gy ? !this.mem.drawLocked && this.canMill(0, code === C.mothman ? 1 : 0) ? 165 : -170 :
        proactive && this.hand.length > 1 && this.slots() && this.canMill(0, 1) ? 186 : -145;
      case C.blackGoat: return this.goatName(c.location) ? 209 : -190;
      case C.caesar: return gy ? -175 : this.counter('summon') + 8;
      case C.apollousa: return atk(c) >= 800 || c.attack === undefined ? this.counter('monster') + 4 : -175;
      case C.photonLord: return n === 1 ? 80 : this.counter('monster') + 8;
      case C.hopeHarbinger: return n === 1 ? this.battle && !this.ours && this.board.some(x => x.code !== code && this.protected(x)) ? 186 : -160 :
        n === 2 ? 142 : this.counter('spell') + 8;
      case C.lars: return this.liveFoe(x => this.negate(x)) >= 55 ? this.enemy ? 263 : proactive ? 185 : -95 : -175;
      case C.toad: return gy ? 176 : this.counter('any') + 12;
      case C.bahamut: return this.inDeck(C.toad, EXTRA) && this.slots() ? 258 : -185;
      case C.vampire: return this.canMill(4) && this.enemyDeckCount() >= 4 ? 228 : -190;
      case C.reaper: return this.canMill(5) && this.enemyDeckCount() >= 5 ? 210 : -190;
      case C.dragostapelia: return faceFoe ? this.enemy?.location === MZ ? 253 : proactive ? 191 : -70 : -180;
      case C.dingirsu: return n === 1 && !this.foeField.length ? -150 : this.foeField.length || this.banished.some(x => (x.race ?? 0) & 32) ? 234 : -160;
      case C.chaosAngel: return this.liveFoe(x => this.removal(x, 'banish')) > 0 ? 249 : -210;
      case C.disPater:
        if (n === 0) return this.state.cards.some(x => x.controller === 1 && x.location === BANISHED && face(x)) ?
          this.counter('monster') + 11 : -170;
        if (n === 1) {
          const source = this.foeField.find(x => this.enemy?.location === MZ && x.location === MZ &&
            x.code === this.enemy.card && x.sequence === this.enemy.sequence);
          return source && this.banished.some(face) && this.removal(source, 'destroy', false) >= 55 ?
            125 + this.removal(source, 'destroy', false) / 3 : -170;
        }
        return this.slots() && this.state.cards.some(x => x.location === BANISHED && face(x) && isMonster(x) &&
          attribute(x) & (LIGHT | DARK)) ? 206 : -170;
      case C.ip: return !this.ours && this.main && this.inDeck(C.sp, EXTRA) &&
        this.board.some(x => x.code !== code && !this.protected(x)) && (this.enemy || this.foeField.length) ? 212 : -140;
      case C.sp:
        if (n === 1) return this.enemy && (this.liveFoe(x => x.location === MZ && face(x) ? this.removal(x, 'banish') : 0) >= 40 ||
          this.threatenedOwn()) ? 249 : -170;
        return !this.lethal() && (this.liveFoe(x => this.removal(x, 'banish')) > 0 || this.foeGy.some(x => this.graveThreat(x) >= 75)) ? 235 : -180;
      case C.garura: return !this.mem.drawLocked && this.canMill(0, 1) ? 180 : -165;
      case C.mudragon: return this.threatenedOwn() ? 214 : -163;
      case C.omega: return gy ? this.deckCount < 10 || this.foeGy.some(x => this.graveThreat(x) > 100) ? 186 : -70 :
        n === 1 ? this.banished.length ? 146 : -90 : this.enemyHandCount() && !this.lethal() ? 169 : -140;
      case C.amritara: return n === 1 ? this.ours && this.foes.length && this.board.some(x => !this.protected(x) && x.code !== code) ? 122 : -170 :
        !this.mem.drawLocked && (this.inDeck(C.sulliek) || this.inDeck(C.cryme)) ? 197 : -160;
      default: return -190;
    }
  }

  private goatName(location: number) {
    if (location === GY) return publicGoatDeclaration(this.frame, endboard);
    const e = this.enemy;
    if (e?.location === BANISHED && publicEffectSpecialSummons(e) && !this.deck.main.includes(e.card)) return e.card;
    return undefined;
  }

  private mill(c: Card, source = this.source) {
    const id = c.code;
    const free = this.slots();
    if (source === C.sarcophagus) return (this.has(id, GY) || this.has(id, MZ) ? 5 : 210) +
      (id === C.imsety ? 20 : id === C.hapi ? 10 : 0) - (this.has(id, HAND) ? 25 : 0);
    if (source === C.saronir) return id === C.lubellion ? this.has(id, GY) || this.has(id, MZ) ? 36 : 275 :
      id === C.regained || id === C.lost ? this.has(C.lubellion, GY) && this.inDeck(id) ? 48 : 100 : this.graveResource(c);
    if (source === C.redTears) return id === C.engraver ? !this.has(id, GY) && !this.uses(id, 2) ? 290 : 125 :
      id === C.tract && this.fusionOptions(C.sequence).length === 0 ? 164 : 85;
    if (id === C.wulf) return free ? 238 : 105;
    if (id === C.felis) return source !== C.foolish && source !== C.charge && source !== C.solar && free ?
      237 + (this.board.some(x => level(x) === 4 && !isTuner(x)) ? 28 : 0) : 26;
    if (id === C.weiss) return !this.uses(id, 1) && free && this.gy.some(x => lightsworn.has(x.code) && x.code !== id) ?
      272 + (this.gy.some(x => x.code === C.dragon && !this.uses(x.code, 1)) ? 10 : 0) : 85;
    if (id === C.dragon) return this.deckHas(x => judgmentDragons.has(x)) && !this.uses(id, 2) && !this.mem.drawLocked ? 230 : 91;
    if (id === C.aegis) return !this.own.some(x => x.code === id && x.location === SZ) ? this.board.some(x => lightsworn.has(x.code)) ? 220 : 160 : 35;
    if (id === C.schism) return source === C.apkallone && this.gy.some(x => x.code === C.winda || x.code === C.construct) ? 243 :
      this.has(C.construct, MZ) || this.has(C.apkallone, GY) ? 184 : 58;
    if (id === C.squamata) return !this.uses(id, 0) && !this.uses(id, 1) ? 233 : 45;
    if (id === C.shaddollDragon) return !this.uses(id, 0) && !this.uses(id, 1) &&
      this.foeField.some(x => x.location === SZ && this.removal(x) > 10) ? 276 : 63;
    if (id === C.beast) return !this.uses(id, 1) && !this.uses(id, 0) && this.canMill(0, 1) && !this.mem.drawLocked ? 203 : 55;
    if (id === C.hedgehog) return !this.uses(id, 0) && !this.uses(id, 1) && !this.mem.drawLocked ?
      this.hand.some(x => shaddoll.has(x.code)) ? 177 : 222 : 55;
    if (id === C.ariel) return !this.uses(id, 0) && !this.uses(id, 1) && this.foeGy.some(x => this.graveThreat(x) >= 100) ? 266 : 65;
    if (id === C.falco) return !this.uses(id, 0) && !this.uses(id, 1) && free ? 156 : 52;
    if (tearFusers.has(id)) {
      if (this.uses(id, 1) || !free) return 52;
      const fusions = this.fusionOptions(id, c);
      return (fusions.length ? 263 : 150) + (id === C.merrli ? 4 : id === C.havnis ? 2 : 0);
    }
    if (id === C.reino) return this.hand.some(x => x.code !== id && (tearMonsters.has(x.code) || tearSpells.has(x.code))) &&
      !this.uses(id, 1) && free ? 238 : 56;
    if (id === C.tearKash) return this.canMill(2) && !this.uses(id, 2) ? 248 : 74;
    if (id === C.sulliek || id === C.trivikarma) return !this.mem.drawLocked && !this.uses(id, 1) ? 197 : 72;
    if (horus.has(id)) return this.has(C.sarcophagus, SZ) && this.novel(id, this.gy.concat(this.board)) ? 204 : 81;
    if (id === C.engraver) return this.gy.some(x => isLightFiend(x) && x.code !== id) ? 239 : 154;
    if (id === C.druiswurm) return c.location === MZ && this.foes.some(x => this.removal(x, 'send') > 0) ? 229 : 54;
    if (id === C.saronir) return this.inDeck(C.lubellion) || this.inDeck(C.regained) ? 201 : 64;
    if (id === C.lubellion) return this.board.some(x => bystials.has(x.code)) ? 219 : 132;
    if (id === C.snow || shufflers.has(id) || id === C.blackGoat) return 168;
    if (judgmentDragons.has(id)) return this.enlightenmentPartner(id) ? 284 : 63;
    return lightsworn.has(id) && this.novel(id, this.gy) ? 121 : 38;
  }

  private cost(c: Card, kind: 'discard' | 'send' | 'return') {
    if (c.controller !== 0 || this.protected(c)) return -330;
    const id = c.code;
    if (c.location === GY || c.location === BANISHED) return 205 - this.graveResource(c);
    if (c.location === SZ) {
      if (interactionBackrow.has(id) || id === C.sarcophagus || id === C.regained) return -135;
      return 110;
    }
    if (c.location === MZ) return this.mill(c) * 0.6 - atk(c) / 100;
    if (kind === 'return' && this.source === C.weiss)
      return id === C.wulf ? 290 : id === C.felis ? 282 : id === C.aegis ? 262 :
        id === C.dragon && this.deckHas(x => judgmentDragons.has(x)) ? 248 : 90;
    if (kind === 'discard' && id === C.lurrie && this.slots()) return 310;
    if (kind === 'discard' && (id === C.nessie || id === C.mothman)) return 197;
    if (horus.has(id)) return this.novel(id, this.gy.concat(this.board)) && (this.has(C.sarcophagus, SZ) ||
      this.source === C.imsety || this.has(C.sarcophagus, HAND)) ? 250 : 129;
    if (judgmentDragons.has(id)) return this.enlightenmentPartner(id) ? 231 : 75;
    if (id === C.wulf || id === C.felis) return 176;
    if (id === C.engraver) return this.has(C.tract, HAND) || this.gy.some(x => x.code !== id && isLightFiend(x)) ? 179 : 59;
    if (id === C.lubellion) return this.board.some(x => bystials.has(x.code)) || this.has(C.magnamhut, HAND) ? 182 : 57;
    if (id === C.snow || shufflers.has(id) || id === C.trivikarma || id === C.blackGoat) return 173;
    if (id === C.dragon) return this.deckHas(x => judgmentDragons.has(x)) && !this.uses(id, 2) ? 164 : 63;
    if (id === C.saronir) return this.mill(c);
    if (tearFusers.has(id) || shaddoll.has(id)) {
      const byEffect = oneOf(this.source, C.tract, C.apkallone, C.scheiren, C.reino, C.sulliek, C.cryme, C.heartbeat, C.mothman);
      return byEffect ? this.mill(c) + 10 : this.hand.filter(x => x.code === id).length > 1 ? 120 : 70;
    }
    if (GENERIC_HANDTRAPS.has(id) || id === C.shigure) return this.hand.filter(x => x.code === id).length > 1 ? 100 : 12;
    if (id === C.charge || id === C.solar || id === C.shaddollFusion || id === C.sarcophagus || id === C.tract) {
      return this.hand.filter(x => x.code === id).length > 1 || this.has(id, SZ) ? 103 : 15;
    }
    return this.hand.filter(x => x.code === id).length > 1 ? 100 : 68;
  }

  private banishCost(c: Card) {
    if (this.protected(c) || c.code === this.source && c.location === GY) return -300;
    if (c.location === MZ && oneOf(c.code, C.regained, C.sarcophagus)) return -210;
    if (c.location === GY && lightsworn.has(c.code)) {
      const duplicate = this.gy.filter(x => x.code === c.code).length > 1;
      const distinct = new Set(this.gy.filter(x => lightsworn.has(x.code)).map(x => x.code)).size;
      const needJudgment = this.has(C.judgment, HAND) && distinct <= 4 && !duplicate;
      if (needJudgment) return -90;
      const newBanish = this.novel(c.code, this.banished);
      return (duplicate ? 174 : 105) + (newBanish && this.has(C.punishment, HAND) ? 26 : 0);
    }
    return c.location === GY ? 183 - this.graveResource(c) * 1.15 :
      this.cost(c, 'send') - (c.location === MZ || c.location === SZ ? 110 : 75);
  }

  private searchValue(c: Card) {
    const id = c.code;
    const missing = this.novel(id, this.hand);
    switch (this.source) {
      case C.charge:
        if (id === C.dragon) return missing && this.gy.some(x => lightsworn.has(x.code)) ? 278 : 132;
        if (id === C.weiss) return missing && !this.uses(id, 0) &&
          this.hand.some(x => x.code !== id && (lightsworn.has(x.code) || lightSpells.has(x.code))) ? 259 : 125;
        if (id === C.lumina) return missing && this.hand.length && this.gy.some(x => lightsworn.has(x.code) && level(x) <= 4) ? 247 : 100;
        if (id === C.raiden) return missing && !this.uses(id, 0) ? 233 : 111;
        if (id === C.wulf || id === C.felis) return this.has(C.solar, HAND) || this.has(C.weiss, HAND) ? 185 : -42;
        return missing ? 137 : 49;
      case C.dragon: {
        const graveKinds = new Set(this.gy.filter(x => lightsworn.has(x.code)).map(x => x.code)).size;
        const banishedKinds = new Set(this.banished.filter(x => lightsworn.has(x.code)).map(x => x.code)).size;
        return (missing ? 55 : -85) + (this.enlightenmentPartner(id) ? 246 :
          id === C.judgment ? (graveKinds >= 4 ? 201 : 146) : (banishedKinds >= 4 ? 206 : 97));
      }
      case C.engraver: return id === C.tract ? 290 : 42;
      case C.tract: return id === C.lurrie && this.slots() && this.inDeck(C.requiem, EXTRA) ? 289 :
        id === C.redTears && missing && !this.uses(id, 0) ? 240 :
        id === C.weiss && missing && this.hand.some(x => lightsworn.has(x.code) || lightSpells.has(x.code)) ? 213 :
        id === C.engraver && missing ? 189 : 129;
      case C.imsety: return id === C.sarcophagus ? 290 : 50;
      case C.magnamhut:
        if (id === C.lubellion && missing && !this.has(id, GY) && !this.has(id, MZ) && this.deckHas(x => x === C.regained || x === C.lost)) return 264;
        if (id === C.druiswurm && missing) return 241;
        if (id === C.saronir && missing && this.inDeck(C.lubellion)) return 232;
        if (id === C.dragon && missing) return 218;
        if (judgmentDragons.has(id) && missing && this.enlightenmentPartner(id)) return 281;
        break;
      case C.lubellion: return (missing ? 70 : 0) + (id === C.magnamhut ? 192 : id === C.druiswurm ? 168 : 142);
      case C.construct:
      case C.winda:
      case C.wendigo:
      case C.apkallone:
      case C.hedgehog:
        if (id === C.schism && missing && !this.has(id, SZ) && this.inDeck(C.winda, EXTRA)) return 275;
        if (id === C.shaddollFusion && missing) return 251;
        if (id === C.elShaddollFusion && missing) return 213;
        if (shaddoll.has(id) && missing) return 155 + this.mill(c) / 4;
        break;
      case C.grief:
      case C.perlereino:
      case C.sulliek:
        if (id === C.reino && missing && !this.uses(id, 0)) return 253;
        if (id === C.scheiren && missing && !this.uses(id, 0) && this.hand.some(isMonster)) return 245;
        if (id === C.havnis && missing && !this.uses(id, 0)) return 225;
        if (id === C.tearKash && missing && !this.uses(id, 0)) return 207;
        break;
      case C.trivikarma:
      case C.amritara:
        if (id === C.perlereino && missing && !this.has(id, SZ)) return 258;
        if (id === C.cryme && missing && !this.has(id, SZ)) return this.liveTear() && this.hand.some(isMonster) ? 244 : 191;
        if (id === C.sulliek && missing && !this.has(id, SZ)) return 221;
        break;
      case C.photonLord:
        return this.hint === H.add && !this.mem.drawLocked ? 100 : 135;
    }
    return (missing ? 75 : 0) + this.normalScore(c) / 3 + this.graveResource(c) / 6;
  }

  private revive(c: Card) {
    const id = c.code;
    if (c.controller === 1) {
      if (endboard.has(id)) return 247 + atk(c) / 110;
      return 90 + atk(c) / 50 + (this.mem.summoned.has(address(c)) ? 5 : 0);
    }
    const interaction = endboard.has(id) ? 237 : 0;
    if (interaction && !this.has(id, MZ) && id !== C.ip && id !== C.desirae) return interaction;
    if (this.source === C.redTears) return id === C.sequence && this.has(C.desirae, MZ) ? 269 :
      id === C.requiem && this.smithRecruitAvailable() ? 235 : 180;
    if (this.source === C.requiem) return id === C.redTears && !this.uses(id, 0) && this.inDeck(C.engraver) ? 280 :
      id === C.engraver && !this.has(id, MZ) ? 250 : 119;
    if (id === C.dragon) return !this.uses(id, 1) && this.deckHas(x => lightsworn.has(x) && x !== id) ? 274 : 151;
    if (id === C.reino) return !this.uses(id, 0) && this.deckHas(x => tearFusers.has(x)) ? 270 : 140;
    if (id === C.merrli) return !this.uses(id, 0) && this.canMill(3) ? 250 : 126;
    if (id === C.redTears) return !this.uses(id, 0) && this.inDeck(C.engraver) ? 255 : 139;
    if (id === C.raiden) return !this.uses(id, 0) && this.canMill(4) ? 235 : this.canMill(2) ? 149 : 55;
    if (id === C.felis || id === C.weiss) return 178 + (this.board.some(x => !isTuner(x) && level(x) === 4) ? 42 : 0);
    if (id === C.wulf) return 177 + (this.board.some(x => isTuner(x) && level(x) === 4) ? 42 : 0);
    if (id === C.druiswurm && this.foes.some(x => live(x) && atk(x) > 1700)) return 234;
    if (id === C.magnamhut && !this.uses(id, 1)) return 230;
    if (id === C.engraver && this.inDeck(C.caesar, EXTRA) && this.board.some(x => x.code === C.necroquip || x.code === C.fiendsmithLacrima)) return 261;
    if (id === C.lumina && this.hand.length && this.gy.some(x => x.code !== id && lightsworn.has(x.code))) return 220;
    if (id === C.snow && this.foes.some(x => this.negate(x) >= 75)) return 240;
    return Math.max(interaction, 112 + atk(c) / 55);
  }

  private equipValue(c: Card) {
    if (c.controller !== 0 || c.location !== MZ || !live(c) || isLink(c) || !isLightFiend(c)) return -160;
    if (c.code === C.desirae) return this.gear(c) < 3 ? 285 - this.gear(c) * 20 : -50;
    if (this.gear(c)) return -85;
    return this.inDeck(C.necroquip, EXTRA) ? c.code === C.engraver ? 153 : 207 :
      c.code === C.engraver && this.foeField.length ? 176 : -140;
  }

  private fusionGroup(code: number, group: Card[], source: number) {
    const ids = group.map(c => c.code);
    if (tearFusers.has(source) && !group.some(c => c.code === source && c.location === GY)) return false;
    if (group.some(c => c.code === C.kaleido)) return false;
    if (code === C.kaleido) return group.length === 3 && ids.includes(C.reino) &&
      group.filter(c => c.code !== C.reino && isAqua(c)).length === 2;
    if (code === C.desirae) return group.length === 3 && ids.includes(C.engraver) && group.every(isLightFiend);
    if (group.length !== 2) return false;
    if (code === C.fiendsmithLacrima) return group.every(isLightFiend);
    if (code === C.rulkallos) return ids.includes(C.kitkallos) && group.some(c => c.code !== C.kitkallos && tearMonsters.has(c.code));
    if (code === C.construct || code === C.winda || code === C.wendigo) {
      const attr = code === C.construct ? LIGHT : code === C.winda ? DARK : WIND;
      return group.some((c, i) => shaddoll.has(c.code) || shaddollFusions.has(c.code) ?
        Boolean(attribute(group[1 - i]) & attr) : false);
    }
    if (code === C.apkallone) return group.every(c => shaddoll.has(c.code) || shaddollFusions.has(c.code)) &&
      Boolean(attribute(group[0]) && attribute(group[1]) && attribute(group[0]) !== attribute(group[1]));
    if (code === C.dragostapelia) return group.some((c, i) => (Boolean((c.type ?? 0) & FUSION) || shaddollFusions.has(c.code) ||
      smithFusions.has(c.code) || c.code === C.garura || c.code === C.mudragon || c.code === C.rulkallos) && Boolean(attribute(group[1 - i]) & DARK));
    if (code === C.mudragon || code === C.garura) {
      const [a, b] = group;
      const race = (c: Card) => c.race || (isAqua(c) ? AQUA : isLightFiend(c) ? FIEND : isDragon(c) ? DRAGON :
        shaddoll.has(c.code) || c.code === C.winda || c.code === C.apkallone ? 2 : 0);
      if (!attribute(a) || attribute(a) !== attribute(b) || !race(a) || !race(b)) return false;
      return code === C.mudragon ? race(a) !== race(b) : race(a) === race(b) && a.code !== b.code;
    }
    return false;
  }

  private deferWinda() {
    if (!this.ours || !this.main || !this.slots()) return false;
    if (this.has(C.sarcophagus, SZ) && this.slots() >= 2 &&
        new Set(this.gy.filter(c => horus.has(c.code)).map(c => c.code)).size >= 2) return true;
    return !this.avoidMill && (
      this.hand.some(c => oneOf(c.code, C.dragon, C.weiss, C.scheiren, C.reino, C.imsety) && !this.uses(c.code, 0)) ||
      this.board.some(c => oneOf(c.code, C.raiden, C.lumina, C.maiden, C.vampire, C.sequence) &&
        live(c) && !this.uses(c.code, 0)));
  }

  private fusionOptions(source: number, prospective?: Card) {
    const shadow = shaddollSpells.has(source);
    const smith = source === C.sequence || source === C.tract;
    const locations = source === C.sequence ? [GY] : source === C.schism ? [GY, MZ] :
      tearFusers.has(source) ? [GY, MZ, HAND] : [HAND, MZ];
    let pool = this.own.filter(c => isMonster(c) && locations.some(l => l === c.location) && !this.protected(c));
    if (source === C.shaddollFusion && this.extraOpponent())
      pool = pool.concat(this.own.filter(c => c.location === DECK && isMonster(c)));
    if (prospective && !pool.some(c => c.code === prospective.code && c.location === GY))
      pool = pool.concat({ ...prospective, location: GY });
    const options = [...new Set([...this.deck.extra, ...this.own.filter(c => c.location === EXTRA).map(c => c.code)])].filter(code =>
      this.inDeck(code, EXTRA) && (shadow ? shaddollFusions.has(code) : smith ? smithFusions.has(code) : tearFusionTargets.has(code)));
    return options.filter(code => {
      if (code === C.winda && this.deferWinda()) return false;
      const size = code === C.kaleido || code === C.desirae ? 3 : 2;
      if (source === C.shaddollFusion && this.extraOpponent() && !this.own.some(c => c.location === DECK)) return true;
      if (tearFusers.has(source)) {
        const trigger = pool.find(c => c.code === source && c.location === GY);
        if (!trigger) return false;
        return this.bestGroup(pool.filter(c => c !== trigger), size - 1, size - 1, () => 0,
          group => this.fusionGroup(code, [trigger, ...group], source)) !== undefined;
      }
      return this.bestGroup(pool, size, size, () => 0, group => this.fusionGroup(code, group, source)) !== undefined;
    });
  }

  private bestGroup(pool: Card[], min: number, max: number, score: (c: Card) => number, valid: (group: Card[]) => boolean) {
    let best: { indices: number[]; score: number } | undefined;
    const order = ranked(pool, score);
    const firstValid = order.every(x => x.score === 0);
    const visit = (first: number, group: Card[], indices: number[], value: number) => {
      if (group.length >= min && valid(group)) {
        if (!best || value > best.score) best = { indices, score: value };
        return;
      }
      if (group.length >= max || group.length + order.length - first < min) return;
      for (let i = first; i < order.length; i++) {
        const next = order[i];
        visit(i + 1, [...group, next.item], [...indices, next.index], value + next.score);
        if (best && firstValid) return;
      }
    };
    visit(0, [], [], 0);
    return best?.indices;
  }

  private material(c: Card, selected: readonly Card[]) {
    if (c.controller !== 0) return -350;
    const source = this.source;
    if (source === C.enlightenment) return judgmentDragons.has(c.code) ? c.location === GY ? 294 : 284 : -410;
    const boss = guardBossCostScore(c, source === C.sp && this.hint === H.link ? 0 : source, x => this.protected(x));
    if (boss !== undefined) return boss;
    if (source === C.lubellion) return c.code === C.druiswurm && this.foes.length ? 280 :
      c.code === C.saronir && (this.inDeck(C.lubellion) || this.inDeck(C.regained)) ? 255 :
      c.code === C.magnamhut ? 155 : 165;
    if (source === C.necroquip) return c.location === SZ && isLink(c) ? 231 :
      c.code === C.engraver && this.inDeck(C.caesar, EXTRA) ? -260 : this.gear(c) ? 212 : this.cost(c, 'send');
    if (source === C.ip && c.code === C.ip) return 300;
    if (source === C.requiem && c.code === C.moon) return 265;
    if (source === C.requiem && c.code === C.redTears && !this.uses(c.code, 0) && this.inDeck(C.engraver)) return 60;
    if (source === C.athena) return (lightsworn.has(c.code) ? 185 : 90) - atk(c) / 75;
    if (source === C.photonLord || source === C.hopeHarbinger || source === C.vampire || source === C.dingirsu)
      return (horus.has(c.code) ? 211 : 130) - atk(c) / 90;
    if (this.mem.fusion && fusionSources.has(source)) {
      if (tearFusers.has(source) && c.code === source && c.location === GY && !selected.some(x => x.code === source && x.location === GY))
        return 420;
      if (this.mem.fusion === C.kaleido && c.code === C.reino && !selected.some(x => x.code === C.reino)) return 290;
      if (this.mem.fusion === C.desirae && c.code === C.engraver && !selected.some(x => x.code === C.engraver)) return 310;
      if (source === C.sequence && c.code === C.engraver && this.mem.fusion === C.fiendsmithLacrima && !this.uses(c.code, 2)) return -75;
      if (source === C.sequence && c.code === C.requiem && this.mem.fusion === C.desirae && !this.has(C.sequence, MZ) && !this.has(C.sequence, GY))
        return -80;
      if (source === C.sequence && c.code === C.redTears && this.mem.fusion === C.desirae) return 235;
      if (source === C.shaddollFusion && c.location === DECK) {
        if (c.code === C.felis) return 263;
        return 280 + this.mill(c, source) / 2;
      }
      if (source === C.schism) return c.location === GY ? 265 - this.graveResource(c) * 0.6 : 66 - atk(c) / 100;
      if (tearFusers.has(source)) return c.location === GY ? 219 - this.graveResource(c) * 0.4 :
        c.location === HAND ? this.cost(c, 'return') * 0.3 + 50 : 64 - atk(c) / 80;
      if (source === C.shaddollFusion || source === C.elShaddollFusion) return 125 + this.mill(c, source) / 2 -
        (c.location === MZ ? atk(c) / 80 : 0);
    }
    if (c.location === DECK) return 100 + this.mill(c, source) / 2;
    if (c.location === GY || c.location === BANISHED) return 208 - this.graveResource(c);
    if (c.location === HAND) return this.cost(c, source === C.tract ? 'discard' : 'send');
    if (c.code === C.druiswurm && this.hint !== H.xyz && this.foes.length) return 240;
    if (c.code === C.dragon && this.hint !== H.xyz && !this.uses(c.code, 2) && this.deckHas(id => judgmentDragons.has(id))) return 220;
    if (c.code === C.duamutef && this.hint === H.xyz) return 206;
    return 156 - atk(c) / 50 - (live(c) && c.code === C.athena ? 68 : 0) -
      (!this.uses(c.code, 0) && oneOf(c.code, C.lumina, C.raiden, C.reino, C.sequence, C.requiem) ? 43 : 0);
  }

  private opponentValue(c: Card) {
    if (c.location === GY || c.location === BANISHED) {
      if (this.source === C.calledBy && c.code === this.pendingEnemy?.card) return 320;
      return this.graveThreat(c);
    }
    if (c.location === HAND) return isMonster(c) ? Math.max(this.normalScore(c), atk(c) / 30) : this.graveResource(c);
    if (this.hint === H.negate || this.source === C.droplet || this.source === C.dragostapelia ||
        this.source === C.shigure || this.source === C.snow) {
      const current = this.source === C.shigure && this.mem.lastEnemySummons.has(address(c)) ? 80 : 0;
      return current + this.negate(c, this.source !== C.droplet && this.source !== C.desirae);
    }
    const mode: RemovalMode = this.hint === H.banish || this.source === C.sp || this.source === C.chaosAngel || this.source === C.michael ? 'banish' :
      this.hint === H.bounce || this.hint === H.recycle || this.source === C.kaleido || this.source === C.heartbeat ? 'return' :
      this.hint === H.send || this.source === C.schism || this.source === C.dingirsu ? 'send' : 'destroy';
    return this.removal(c, mode, !oneOf(this.source, C.schism, C.dingirsu, C.imsety));
  }

  private selectionScore(c: Card, material: boolean, selected: readonly Card[], pool: readonly Card[]) {
    const source = this.source, hint = this.hint, id = c.code;
    if (material) return this.material(c, selected);
    if (c.location === EXTRA && c.controller === 0) return this.extraScore(id, fusionSources.has(source));
    if (c.location === OVERLAY || hint === H.detach) {
      if (source === C.photonLord && c.code === C.photonLord) return 30;
      return 240 - this.graveResource(c) + (horus.has(id) && this.has(C.sarcophagus, SZ) ? 112 : 0);
    }
    if (source === C.sp && c.controller === 0) {
      const threatened = this.chains.some(e => e.owner === 1 && e.targets.some(t => address(t) === address(c)));
      if (effect(source, this.desc) === 1 && threatened && face(c) && c.location === MZ) return 240;
      if (effect(source, this.desc) !== 1) return -290;
      return guardBossCostScore(c, source, x => this.protected(x)) ?? -220;
    }
    if (source === C.disPater && c.location === BANISHED) {
      if (hint === H.summon) return this.revive(c);
      const branch = effect(source, this.desc);
      if (branch === 0) return c.controller === 1 ? 273 + this.graveThreat(c) / 3 : -210;
      if (branch === 1) return c.controller === 0 ? 175 - this.graveResource(c) / 3 : -210;
      return (c.controller === 1 ? 240 : 155) - this.graveResource(c) / 3;
    }
    if (source === C.vampire && hint === H.summon) return this.revive(c);
    if (c.controller === 1) return this.opponentValue(c);
    if (source === C.enlightenment && hint === H.banish) return this.material(c, selected);
    if (source === C.athena && hint === H.banish || source === C.snow || source === C.tearKash && hint === H.banish) return this.banishCost(c);
    if (c.location === DECK) {
      if (hint === H.send || oneOf(source, C.athena, C.foolish, C.sarcophagus, C.redTears, C.kaleido, C.reino))
        return this.mill(c);
      if (source === C.lubellion && hint !== H.add) return id === C.regained && this.gy.some(x => bystials.has(x.code)) ? 285 :
        id === C.lost ? 240 : 214;
      if (source === C.grief) return this.revive(c) + (id === C.reino ? 28 : 0);
      if (hint === H.summon) return this.revive(c);
      if (source === C.heartbeat && hint === H.recycle) return -210;
      return this.searchValue(c);
    }
    if (hint === H.equip) return this.equipValue(c);
    if (c.location === GY || c.location === BANISHED) {
      if (source === C.regained && (hint === H.recycle || c.location === BANISHED))
        return (c.code === C.engraver || c.code === C.weiss ? 235 : 180) - (this.enlightenmentPartner(id) && judgmentDragons.has(id) ? 170 : 0);
      if (source === C.engraver || source === C.desirae || source === C.fiendsmithLacrima && hint === H.recycle)
        return 230 - this.graveResource(c) + (id === C.lurrie && this.inDeck(C.tract) ? 85 : 0);
      if (bystials.has(source) || source === C.ariel) return this.banishCost(c) - 145;
      if (hint === H.summon || source === C.lumina || source === C.weiss || source === C.vampire || source === C.regained ||
          source === C.redTears || source === C.reborn || source === C.fiendsmithLacrima || source === C.falco || source === C.grief)
        return this.revive(c);
      if (hint === H.add || shaddollFusions.has(source) || source === C.hapi || source === C.magnamhut)
        return this.searchValue(c);
      if (source === C.michael) return this.deckCount < 15 ? 270 - this.graveResource(c) : 150 - this.graveResource(c);
      return 128 - this.graveResource(c);
    }
    if (c.location === HAND) {
      if (hint === H.summon || source === C.requiem) return this.revive(c);
      if (source === C.weiss) return this.cost(c, 'return');
      if (source === C.solar || source === C.lumina || source === C.tract || source === C.apkallone || hint === H.discard)
        return this.cost(c, 'discard');
      return this.cost(c, 'send');
    }
    if (field(c)) {
      if (hint === H.retain || hint === H.replacement || source === C.wendigo) return 80 + this.interaction(c) + atk(c) / 50;
      if (source === C.necroquip) return this.material(c, selected);
      if (source === C.droplet) {
        const types = [MONSTER, SPELL, TRAP];
        const type = types.find(t => (c.type ?? MONSTER) & t) ?? 0;
        const repeats = selected.some(x => Boolean((x.type ?? MONSTER) & type));
        return this.cost(c, 'send') + (repeats ? 0 : 14);
      }
      if (source === C.maiden || hint === H.destroy || hint === H.banish && source !== C.snow) return -290;
      if (pool.some(x => x.controller === 1) && hint !== H.target) return -210;
      return guardBossCostScore(c, source, x => this.protected(x)) ?? this.cost(c, 'send');
    }
    return -100;
  }

  private selection() {
    const p = this.p;
    const pool = (p.cards ?? []).map(c => this.detail(c));
    const selected = (p.selected ?? []).map(c => this.detail(c));
    const min = p.min ?? 1, max = p.max ?? min;
    if (!Number.isInteger(min) || !Number.isInteger(max) || min < 0 || max < 0 || p.opcode !== 26 && p.opcode !== 20 && max < min)
      return this.fail('invalid selection bounds');
    const attacker = this.mem.intent?.kind === 'attack' ? this.mem.intent.card : undefined;
    if (p.opcode === 15 && attacker && !resolvePromptCardCode(p) && (this.hint === H.attack || !this.hint) &&
        isBattleAttackTargetPrompt(this.ours, this.battle, this.mem.chains.length, min, max, pool)) {
      const attackable = ranked(pool, foe => {
        if (!this.safeBattle(attacker, [foe], false)) return this.battleTarget(attacker, foe) - 1000;
        const value = this.battleTarget(attacker, foe);
        const remaining = this.board.filter(c => address(c) !== address(attacker));
        const damage = (foe.position ?? 1) & 1 ? Math.max(0, atk(attacker) - atk(foe)) : 0;
        const defenders = this.foes.filter(x => address(x) !== address(foe));
        const winsBattle = !this.reflects(foe) && face(foe) && this.removal(foe, 'destroy', false) > 0 &&
          atk(attacker) > ((foe.position ?? 1) & 4 ? foe.defense ?? 0 : atk(foe));
        const lethal = winsBattle && damage + this.projectedDamage(remaining, defenders) >= this.state.lp[1] ||
          this.coffinSend(attacker, foe) && this.projectedDamage(remaining, defenders, false) >= this.state.lp[1];
        return lethal ? value + 600 : value;
      })[0];
      if (attackable.score < 0 && p.cancelable) return this.stop('cancel attack with no safe native target');
      return this.select([attackable.index], pool, attackable.score > 0 ? 'safe battle target' : 'required attack target');
    }
    if (this.source === C.sp && this.hint === H.fieldFirst && p.opcode === 15 && p.cancelable &&
        effect(this.source, this.desc) !== 1 && !pool.some(c => c.controller === 1) &&
        this.foeGy.some(c => this.graveThreat(c) >= 75)) return this.stop('expand S:P target pool to the graveyard', false);
    if (shufflers.has(this.source) && pool.every(c => c.location === GY)) {
      const targets = ranked(pool, c => this.shuffleValue(c));
      const useful = targets.filter(x => x.score > 0).length;
      if ((p.finishable || p.cancelable) && (!useful || p.opcode === 26 && selected.length >= 3))
        return this.stop('no further beneficial shuffle targets', false);
      const take = p.opcode === 26 ? 1 : Math.max(min, Math.min(max, useful));
      return this.select(targets.slice(0, take).map(x => x.index), pool, 'shuffle grave resources');
    }
    const allExtra = pool.length > 0 && pool.every(c => c.location === EXTRA);
    const summon = this.mem.intent?.kind === 'summon' && this.mem.intent.card.code === this.source;
    const fusion = fusionSources.has(this.source) && this.mem.fusion && !allExtra;
    const classified = isMaterialSelectionPrompt(p.opcode, this.source, pool, nonMaterialUnselect, fusionSources);
    const material = !allExtra && (p.opcode === 20 || materialHints.has(this.hint) || Boolean(fusion) ||
      p.opcode === 26 && classified || summon && this.hint === H.release);
    const score = (c: Card) => this.selectionScore(c, material, selected, pool);
    const order = ranked(pool, score);
    const best = order[0];
    const paired = this.source === C.sp && effect(this.source, this.desc) === 1 || this.source === C.engraver &&
      pool.some(c => c.controller === 1) && pool.some(c => c.controller === 0 && c.location === SZ);
    if (p.opcode === 26) {
      const pair = paired && selected.some(c => c.controller === 0) && selected.some(c => c.controller === 1);
      const enough = selected.length >= min;
      if (p.finishable && (material || pair && shouldStopPairedUnselect(selected, pool, c => this.protected(c)) ||
          !best || enough && (best.score < 0 || max > 0 && selected.length >= max)))
        return this.stop(`finish native selection with ${selected.length} selected`, false);
      if (!best) return this.fail('empty toggle pool with no legal finish');
      if (best.score < 0 && p.cancelable) return this.stop('decline harmful optional toggle');
      const other = paired && selected.length === 1 ? order.find(x => x.item.controller !== selected[0].controller) : undefined;
      return this.select([(other ?? best).index], pool, material ? 'toggle summon material' : 'toggle effect target');
    }
    if (p.opcode === 20) {
      const group = this.bestGroup(pool, 0, Math.min(max, pool.length), score,
        cards => cards.reduce((sum, c) => sum + (c.tribute ?? 1), 0) >= min);
      if (!group) return p.cancelable ? this.stop('decline selection with insufficient tribute weight') :
        this.fail('offered cards cannot satisfy required tribute weight');
      if (p.cancelable && group.some(i => score(pool[i]) < 0)) return this.stop('preserve live interruption from tribute');
      return this.select(group, pool, 'satisfy tribute weight');
    }
    if (pool.length < min) return this.fail('insufficient offered targets');
    if (p.cancelable && min > 0 && order[min - 1].score < 0) return this.stop('decline harmful optional targets');
    let take = min;
    if (sourceExpands.has(this.source) && oneOf(this.hint, H.negate, H.banish, H.destroy, H.recycle)) {
      const useful = order.filter(x => x.score >= (this.source === C.athena ? 70 : this.source === C.michael ? 85 : 54)).length;
      take = Math.max(min, Math.min(max, useful, this.source === C.athena && this.hint === H.banish ?
        Math.max(1, this.deckCount - this.scheduledMills() - 1) : max));
    }
    if (this.source === C.athena && this.hint === H.send) {
      const races = new Set<number>();
      const chosen: number[] = [];
      for (const x of order) {
        const race = x.item.race || lightRace.get(x.item.code) || 0;
        if (races.has(race) || chosen.length >= max || chosen.length >= min && x.score < 115) continue;
        races.add(race);
        chosen.push(x.index);
      }
      if (chosen.length < min) return this.fail('Athena cannot mill the required distinct races');
      return this.select(chosen, pool, 'Athena precise distinct-race mill');
    }
    if (this.source === C.droplet && this.hint === H.send && pool.every(c => c.controller === 0)) {
      const extra = this.foes.filter(c => this.negate(c, false) >= 85).length;
      const fuel = order.filter(x => x.score >= 95).length;
      take = Math.max(min, Math.min(max, extra, fuel));
    }
    if (material && this.mem.fusion && take >= 2 && fusionSources.has(this.source)) {
      const group = this.bestGroup(pool, take, take, score, cards => this.fusionGroup(this.mem.fusion, [...selected, ...cards], this.source));
      if (group) return this.select(group, pool, 'legal fusion material group');
      if (!tearFusers.has(this.source) || pool.some(c => c.code === this.source)) return this.fail('offered materials cannot form chosen fusion');
      // Some scripts preselect the mandatory Tear monster and expose only its partners.
    }
    if (paired && take === 2) {
      const pair = this.bestGroup(pool, 2, 2, score, cards => cards[0].controller !== cards[1].controller);
      if (pair) return this.select(pair, pool, 'pair engine cost with opposing target');
    }
    return this.select(order.slice(0, take).map(x => x.index), pool, material ? 'select material' : 'select effect target');
  }

  private select(indices: number[], pool: readonly Card[], reason: string): Decision {
    const first = pool[indices[0]];
    if (first?.controller === 0 && first.location === EXTRA && fusionSources.has(this.source)) this.mem.fusion = first.code;
    return { answer: { indices }, code: first?.code, reason: `${reason} [${indices.map(i => pool[i].code).join(', ')}] for ${this.source}, hint ${this.hint}` };
  }

  private stop(reason: string, decline = true): Decision {
    if (decline && this.mem.intent) this.mem.declined.add(this.intentKey(this.mem.intent));
    return { answer: { cancel: true }, reason, code: this.source || undefined };
  }

  private intentKey(intent: Intent) {
    return `${intent.kind}:${intent.card.code}:${address(intent.card)}:${intent.description}`;
  }

  private commandScore(choice: Choice, c?: Card) {
    if (!c) {
      switch (choice.label) {
        case '进入战斗阶段': return this.state.turn === 1 ? -280 : this.lethal() ? 665 :
          this.board.some(x => (x.position ?? 1) & 1 && this.safeBattle(x)) ? 75 : -150;
        case '进入主要阶段 2': return 15;
        case '结束回合':
        case '不连锁／继续': return 0;
        case '洗切手牌': return -300;
        default: return this.fail(`unknown native command "${choice.label}"`);
      }
    }
    const activation = choice.descriptionId ?? c.description ?? 0;
    switch (choice.label) {
      case '通常召唤': return this.normalScore(c);
      case '特殊召唤': return this.specialScore(c) - this.summonPenalty(c.location);
      case '发动':
      case '连锁发动': return this.commandActivation(c, activation);
      case '攻击': {
        if (!this.safeBattle(c)) return -320 + Math.max(-1000, ...this.foes.map(x => this.battleTarget(c, x)));
        if (!this.foes.length || c.direct) return atk(c) >= this.state.lp[1] ? 700 : 260 + atk(c) / 80;
        return 355 - atk(c) / 75 + Math.max(...this.foes.map(x => this.battleTarget(c, x))) / 10;
      }
      case '覆盖魔法／陷阱': {
        const id = c.code;
        if (this.own.some(x => x.code === id && x.location === SZ)) return -95;
        if (id === C.schism) return this.fusionOptions(id).length ? 112 : 43;
        if (id === C.aegis) return this.board.some(x => lightsworn.has(x.code) && live(x)) ? 67 : -50;
        if (id === C.sulliek || id === C.cryme) return this.liveTear() ? 77 : -55;
        if (id === C.blackGoat) return this.board.length && !this.has(id, GY) ? 32 : -65;
        return interactionBackrow.has(id) ? 46 : -95;
      }
      case '覆盖怪兽': return !this.board.length && !GENERIC_HANDTRAPS.has(c.code) && c.code !== C.shigure &&
        level(c) < 5 && (shaddoll.has(c.code) || this.foes.length && (c.defense ?? 0) >= 1800) ? 34 : -150;
      case '改变表示形式': {
        if (!face(c)) return shaddoll.has(c.code) && this.foes.length || this.normalScore(c) > 85 ? 120 : -80;
        if ((c.position ?? 1) & 4) return this.state.turn > 1 && this.state.phase === MAIN && this.safeBattle(c) ? 85 : -130;
        return !this.safeBattle(c) && (c.defense ?? 0) > atk(c) ? 61 : -115;
      }
      default: return this.fail(`unknown native card command "${choice.label}"`);
    }
  }

  private command(): Decision {
    const choices = this.p.choices ?? [];
    const from = (o: Choice): Intent | undefined => {
      if (!o.card) return undefined;
      const card = this.detail(o.card);
      const kind = o.label === '攻击' ? 'attack' : o.label.includes('召唤') ? 'summon' :
        o.label === '发动' || o.label === '连锁发动' ? 'activate' : undefined;
      return kind ? { card, kind, description: o.descriptionId ?? card.description ?? 0 } : undefined;
    };
    const forced = this.p.opcode === 16 && this.p.forced;
    const legal = forced ? choices.filter(o => o.card && (o.forced || o.card.forced)) : choices;
    if (!legal.length) return this.fail(forced ? 'no native mandatory chain option' : 'empty command prompt');
    const order = ranked(legal, o => {
      const intent = from(o);
      const card = intent?.card ?? (o.card ? this.detail(o.card) : undefined);
      if (!forced && intent && this.mem.declined.has(this.intentKey(intent))) return -Infinity;
      return this.commandScore(o, card);
    });
    let best = order[0];
    let required = '';
    if (best.score < 0 && !forced) {
      const attack = this.p.opcode === 10 ? publicRequiredAttack(legal, c => order.find(x => x.item === c)?.score ?? -Infinity) : undefined;
      const battle = this.p.opcode === 11 && this.ours && this.state.turn > 1 ? legal.find(c => c.label === '进入战斗阶段') : undefined;
      const fallback = attack ?? battle;
      if (!fallback) return this.fail('no safe native command or legal phase exit');
      best = order.find(x => x.item === fallback)!;
      required = attack ? 'required attack, minimize battle loss' : 'required battle phase';
    }
    const intent = from(best.item);
    if (intent || this.p.opcode !== 16 && this.p.opcode !== 10) this.mem.intent = intent;
    if (intent) this.mem.fusion = 0;
    this.mem.hint = 0;
    this.mem.announcedSource = 0;
    return { answer: { value: best.item.value }, code: best.item.card?.code,
      reason: required || `${best.item.label}${best.item.card ? ` ${best.item.card.code}, priority ${Math.round(best.score)}` :
        best.item.label === '进入战斗阶段' && this.lethal() ? ' for projected lethal' : ' to retain live resources'}` };
  }

  private value(value: number, reason: string, code = this.source || undefined): Decision {
    if (!this.p.choices?.some(c => c.value === value)) return this.fail(`missing native option ${value} for ${reason}`);
    return { answer: { value }, code, reason };
  }

  private dingirsuReplacement(card: Card) {
    const materials = card.overlays?.length ?? 1; // The core only offers this effect when it can detach.
    if (materials === 0) return false;
    const resolving = this.chains.find(c => c.index === this.mem.resolving);
    const fieldCards = this.own.filter(field);
    let endangered = fieldCards;
    if (resolving?.card === C.judgment && resolving.owner === 0) {
      endangered = fieldCards.filter(c => c.location !== resolving.location || c.sequence !== resolving.sequence);
    } else if (resolving?.targets.length) {
      endangered = fieldCards.filter(c => resolving.targets.some(t => address(t) === address(c)));
    } else if (resolving && (publicEffectClearsBoard(resolving) || publicEffectClearsBackrow(resolving))) {
      endangered = fieldCards.filter(c => c.location === MZ ? publicEffectClearsBoard(resolving) : publicEffectClearsBackrow(resolving));
    } else if (!resolving && this.battle && this.mem.currentBattleCard) {
      const cardInBattle = address(this.mem.currentBattleCard);
      endangered = fieldCards.filter(c => address(c) === cardInBattle);
    }
    const value = endangered.reduce((sum, c) => sum + (
      address(c) === address(card) ? 80 : this.protected(c) ? 120 :
        interactionBackrow.has(c.code) || c.code === C.sarcophagus ? 65 : 20
    ), 0);
    return value >= (materials > 1 ? 40 : 65);
  }

  private yesNo() {
    const { p, desc, source } = this;
    const n = effect(source, desc);
    const original = p.card ? this.detail(p.card) : this.own.find(c => c.code === source) ?? this.mem.intent?.card;
    let yes: boolean | undefined;
    if (p.opcode === 12 && source === C.dingirsu && desc === 96) {
      if (!original) return this.fail('Dingirsu destruction replacement without its source card');
      return this.value(Number(this.dingirsuReplacement(original)), 'Dingirsu destruction replacement');
    }
    if (p.opcode === 13 && desc === REPLAY_ATTACK) {
      const attacker = this.mem.intent?.kind === 'attack' ? this.mem.intent.card : undefined;
      const current = attacker && this.board.find(c => c.code === attacker.code && address(c) === address(attacker));
      yes = Boolean(current && this.safeBattle(current, this.foes, false));
    } else if (p.opcode === 13) {
      if (source === C.maiden && n === 0) yes = this.foeField.some(c => this.removal(c, 'destroy', false) > 0);
      if (source === C.shaddollFusion) yes = this.extraOpponent();
      if (source === C.elShaddollFusion) yes = false;
      if (source === C.schism && n === 0) {
        const fused = this.mem.fusion || this.board.find(c => shaddollFusions.has(c.code))?.code;
        const attr = fused === C.construct ? LIGHT : fused === C.wendigo ? WIND : DARK;
        yes = this.foes.some(c => attribute(c) === attr && face(c) && this.removal(c, 'send', false) > 0) ||
          this.foes.some(c => !face(c)) && this.foeField.length > 0;
      }
      if (source === C.schism && n !== 0) yes = false;
      if (source === C.imsety && n === 2) yes = !this.mem.drawLocked && this.canMill(0, 1);
      if (source === C.enlightenment && n === 3) yes = this.slots() >= 2 && this.scheduledMills() + 5 < this.deckCount;
      if (source === C.vampire && n === 1) yes = this.slots() > 0;
      if (source === C.toad && (n === 3 || n === 4)) yes = this.own.filter(c => c.location === SZ && c.sequence < 5).length < 5;
      if (source === C.fiendsmithLacrima) yes = this.slots() > 0;
      if (source === C.photonLord) yes = this.deckHas(id => id === C.photonLord);
    }
    if (yes === undefined && original && (knownCards.has(source) || GENERIC_HANDTRAPS.has(source)) &&
        (p.opcode === 12 || n >= 0 || desc === OPTIONAL_TRIGGER)) yes = this.commandActivation(original, desc) > 0;
    if (yes === undefined) return this.fail(`unrecognized optional effect description ${desc}`);
    if (yes && p.opcode === 12 && original) {
      this.mem.intent = { kind: 'activate', card: original, description: desc };
      this.mem.fusion = 0;
    }
    return this.value(Number(yes), `${yes ? 'Accept' : 'Decline'} optional ${desc === REPLAY_ATTACK ? 'battle replay' : `effect ${source} (${desc})`}`);
  }

  private option() {
    const choices = this.p.choices ?? [];
    if (!choices.length) return this.fail('empty effect branch prompt');
    const ordered = ranked(choices, o => {
      const desc = o.descriptionId ?? Number(o.label);
      const source = this.source || Math.floor(desc / 16);
      const n = effect(source, desc);
      switch (source) {
        case C.talents:
          return n === 1 ? (this.foes.length && this.slots() ? this.liveFoe(x => this.removal(x, 'send', false)) + 90 : -40) :
            n === 2 ? this.enemyHandCount() ? 135 : -40 : n === 0 && !this.mem.drawLocked && this.canMill(0, 2) ? 166 : -55;
        case C.dingirsu:
          return n === 1 && this.foeField.length ? 220 : n === 2 ? 110 : -80;
        case C.necroquip:
          return n === 2 && !this.mem.drawLocked && this.canMill(0, 1) ? 190 : n === 1 ? 90 : -60;
        case C.hapi:
          return n === 2 && this.foeGy.filter(c => this.graveThreat(c) >= 110).length < 2 ? 165 :
            n === 3 ? 140 : 75;
        case C.tearKash:
          return n === 1 && this.canMill(3) ? 190 : n === 2 ? 90 : -40;
        case C.disPater:
          return n === 0 ? 205 : n === 1 ? 110 : -80;
        case C.fiendsmithLacrima:
          if (/特殊召唤|special summon/i.test(o.label)) return this.slots() ? 225 : -60;
          if (/手卡|hand/i.test(o.label)) return 130;
          return oneOf(desc, OPTION_SPECIAL_SUMMON, H.summon) ? this.slots() ? 220 : -60 :
            oneOf(desc, OPTION_ADD_TO_HAND, H.add) ? 125 : -Infinity;
        default: {
          if (n < 0 || !knownCards.has(source)) return -Infinity;
          const original = this.mem.intent?.card ?? this.own.find(c => c.code === source);
          return original ? this.commandActivation(original, desc) : -Infinity;
        }
      }
    });
    const best = ordered[0];
    if (best.score === -Infinity) return this.fail('no recognized effect branch');
    return this.value(best.item.value, `choose effect branch ${best.item.descriptionId ?? best.item.label}`);
  }

  private sum(): Decision {
    const { p } = this;
    if (p.target === undefined || !Number.isInteger(p.target) || p.target < 0 || ![0, 1].includes(p.mode ?? 0))
      return this.fail('malformed native material sum');
    const target = p.target;
    const pool = (p.cards ?? []).map(c => this.detail(c));
    const mandatory = (p.mandatory ?? []).map(c => this.detail(c));
    const order = ranked(pool, c => this.material(c, mandatory));
    const material = (c: Card) => ({ parameter: c.parameter ?? level(c) });
    const best = solveSelectSum({
      ...p, mandatory: mandatory.map(material), cards: order.map(x => material(x.item)),
    }, (_, i) => order[i].score, (value, count) => value / Math.max(1, count) - count * 52);
    if (!best) return this.fail(`no legal material group for sum ${target}`);
    return this.select(best.map(i => order[i].index), pool, `satisfy native material sum ${target}`);
  }

  private places() {
    const places = this.p.places ?? [];
    const count = Math.max(1, this.p.count ?? 1);
    if (places.length < count) return this.fail('insufficient legal zones');
    const score = (p: PublicTarget) => this.p.opcode === 24 ?
      (p.controller === 1 ? 100 : 0) + (p.location === MZ ? 20 : 0) - Math.abs(p.sequence - 2) :
      (p.controller === 0 ? 100 : 0) + (p.location === MZ && p.sequence >= 5 ? -10 : 10) -
      Math.abs(p.sequence - 2) - (p.controller === 0 && p.location === SZ && this.mem.impermColumns.has(p.sequence) ? 150 : 0);
    return { answer: { indices: ranked(places, score).slice(0, count).map(x => x.index) }, reason: 'select legal native zones' };
  }

  private position() {
    const id = resolvePromptCardCode(this.p);
    const original = this.mem.intent?.card.code === id ? this.mem.intent.card : this.own.find(c => c.code === id) ??
      this.foeGy.find(c => c.code === id);
    const card = original && { ...original, position: 1 };
    const wanted = card && isLink(card) ? 1 :
      card && this.ours && this.state.turn > 1 && this.safeBattle(card) ? 1 :
      card ? publicBattlePosition({ ...card, attack: atk(card) }, this.state.cards, false) : 4;
    const rest = wanted === 1 ? [4, 8, 2] : [1, 8, 2];
    const value = [wanted, ...rest].find(x => this.p.choices?.some(o => o.value === x));
    if (value === undefined) return this.fail('no legal battle position');
    return this.value(value, `choose position ${value} for ${id}`, id);
  }

  private counters() {
    const pool = this.p.cards ?? [];
    const counts = pool.map(() => 0);
    const requested = this.p.count ?? 0;
    let left = requested;
    for (const x of ranked(pool, c => c.controller === 1 ? 100 : this.protected(c) ? -100 : 0)) {
      counts[x.index] = Math.min(left, x.item.available ?? 0);
      left -= counts[x.index];
    }
    if (!Number.isInteger(requested) || requested < 0 || left) return this.fail('insufficient legal counters');
    return { answer: { counts }, reason: `allocate ${requested} native counters` };
  }

  private flags() {
    const choices = this.p.choices ?? [];
    const count = this.p.count ?? 1;
    if (count < 1 || choices.length < count) return this.fail('insufficient legal declaration flags');
    const ordered = ranked(choices, choice => {
      if (this.p.opcode === 141 && this.source === C.mudragon) return this.board.filter(c => attribute(c) === choice.value &&
        (this.protected(c) || this.chains.some(e => e.owner === 1 && e.targets.some(t => address(t) === address(c))))).length * 12;
      const key = this.p.opcode === 140 ? 'race' : 'attribute';
      return this.foes.filter(c => (c[key] ?? 0) & choice.value).length * 2 - this.board.filter(c => (c[key] ?? 0) & choice.value).length;
    });
    return { answer: { indices: ordered.slice(0, count).map(x => x.index) }, reason: 'declare from native attribute or race flags' };
  }

  private declare() {
    if (this.source !== C.blackGoat) return this.fail('unknown card declaration source');
    const location = this.mem.intent?.card.code === C.blackGoat ? this.mem.intent.card.location :
      this.own.find(c => c.code === C.blackGoat)?.location ?? GY;
    const id = this.goatName(location);
    if (!id || this.p.announceCards?.length && !this.p.announceCards.some(c => c.code === id && isMonster(c)))
      return this.fail('no public monster satisfying the Black Goat declaration');
    return { answer: { value: id }, reason: `declare public monster ${id} for Black Goat`, code: id };
  }

  answer(): Decision {
    const p = this.p;
    if (p.retry || p.player !== undefined && p.player !== 0) return this.fail('RETRY or prompt for a different seat');
    switch (p.opcode) {
      case 10: case 11: case 16: return this.command();
      case 12: case 13: return this.yesNo();
      case 14: return this.option();
      case 15: case 20: case 26: return this.selection();
      case 18: case 24: return this.places();
      case 19: return this.position();
      case 21: case 25: {
        const pool = (p.cards ?? []).map(c => this.detail(c));
        const score = (c: Card) => p.opcode === 25 ? this.mill(c) :
          tearFusers.has(c.code) || c.code === C.weiss || c.code === C.athena ? 20 :
          c.code === C.wulf || c.code === C.felis ? 240 : this.commandActivation(c, c.description);
        return this.select(ranked(pool, score).sort((a, b) => p.opcode === 21 ? a.score - b.score || a.index - b.index : 0)
          .map(x => x.index), pool, p.opcode === 21 ? 'order native chain links' : 'order native card pile');
      }
      case 22: return this.counters();
      case 23: return this.sum();
      case 132: {
        const pick = p.choices?.find(c => c.value === 2) ?? p.choices?.[0];
        return pick ? this.value(pick.value, 'choose rock-paper-scissors') : this.fail('empty rock-paper-scissors prompt');
      }
      case 140: case 141: return this.flags();
      case 142: return this.declare();
      case 143: {
        const best = ranked(p.choices ?? [], o => this.foes.filter(c => level(c) === (o.descriptionId ?? Number(o.label))).length)[0];
        return best ? this.value(best.item.value, 'declare number matching public monster levels') : this.fail('empty number declaration');
      }
      default: return this.fail('unsupported native protocol');
    }
  }
}

export class LightswornPilot {
  private readonly cardPolicy = new CardPolicy();
  private readonly deck: LightswornDeck;
  private readonly memory = new Memory();

  constructor(deck: LightswornDeck) {
    this.deck = { ...artworkDeck(deck), side: deck.side?.map(artworkCode) };
  }

  answer(state: State, history: readonly NativeMessage[] = []): Decision | null {
    if (!state.prompt) return null;
    const view = artworkView(state);
    this.memory.observe(view, history);
    const answer = this.cardPolicy.answer(view, history) ??
      new Position(view, this.deck, this.memory).answer();
    this.memory.decisions++;
    this.memory.trace.push({ ...answer, turn: state.turn, opcode: state.prompt.opcode });
    if (this.memory.trace.length > 32) this.memory.trace.shift();
    return answer;
  }

  status() {
    return artworkView({ program: 'lightsworn' as const, turn: this.memory.turn, decisions: this.memory.decisions,
      trace: this.memory.trace });
  }
}
