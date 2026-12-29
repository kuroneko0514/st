import { zeusBase, zeusMaterial, zeusGain, zeusNativeWipe, zeusReload } from './SharedZeusPolicy.ts';
import type { NativeAnswer } from '../NativeDuelClient.ts';
import { artworkCode, artworkDeck, artworkView } from './SharedArtwork.ts';
import {
  SHARED_LOC as L, GENERIC_HANDTRAPS, guardNormalSummon, guardHandTrapPhase, guardGenericEffectYn,
  guardBossCostScore, guardTurnOneExtraSummon, isBattleAttackTargetPrompt, isMaterialSelectionPrompt,
  canSafelyAttackTarget, parseNativeMessages, resolvePromptCardCode, solveWeightedTribute, solveSelectSum,
  type GuardrailCard, type GuardrailPrompt, type NativeMessage, type ParsedNativeEvent,
} from './SharedPilotGuardrails.ts';
import { publicBattleAttackValue, publicFieldRemovalValue, publicGraveRemovalValue } from './SharedOpponentEvaluation.ts';
import { publicSelectionDetails } from './SharedPublicEffects.ts';

export const K9_CARDS = {
  no104: 2061963, // No.104 假面魔蹈士 闪光
  box: 2606417, // 大逆转箱
  sheep: 3129527, // 睡羊 替罪羊
  sulfefnir: 3422200, // 水晶机巧-柠晶龙
  recycler: 4334811, // 废铁回收员
  dragonKnight: 4881365, // 翼龙龙骑士
  chimera: 5370235, // 电子暗黑嵌合体
  druiswurm: 6637331, // 深渊之兽 德鲁伊鳞虫
  imperm: 10045474, // 无限泡影
  infinity: 10443957, // 电子龙·无限
  regulus: 10604644, // 兽带斗神“王者”轩辕十四
  luin: 12496261, // 龙骑兵团骑士-祭杖龙骑士
  ash: 14558127, // 灰流丽
  ashAlt: 14558128, // 灰流丽
  redEyes: 17242022, // 真红眼超越黑龙
  genius: 22423493, // 机壳守护神 路径灵
  maxx: 23434538, // 增殖的G
  core: 23893227, // 电子龙核
  called: 24224830, // 墓穴的指名者
  droplet: 24299458, // 禁忌的一滴
  river: 24701066, // 无限起动 大河式风击龙
  talent: 25311006, // 三战之才
  sulfador: 25865565, // 水晶机巧-柠晶救龙
  nibiru: 27204311, // 原始生命态 尼比鲁
  ripper: 27420823, // K9-17号 “撕裂者”
  jokull: 28642461, // K9-66a号 霜妖
  sp: 29301450, // S：P小夜骑士
  princess: 29510428, // 召煌女 五型查询姬
  thystvern: 29838323, // 水晶机巧-紫晶龙
  inclusion: 31552317, // 水晶机巧包体
  lubellion: 32731036, // 深渊之兽 赫界龙
  beast: 32756828, // 烙印之兽
  dragster: 33158448, // 方程式运动员 电光赛道名将
  magna: 33854624, // 深渊之兽 玛格巨龙
  regained: 34090915, // 复烙印
  nash: 34876719, // 伟人庇护战车骑士
  bond: 37630732, // 力量结合
  gadget: 40216089, // 白金零件
  wizard: 40235813, // 时间黑魔术师
  vallon: 40673853, // 超念铳士 瓦隆
  clockKnight: 41739381, // 机械驱动的骑士
  fuwalos: 42141493, // 欢聚友伴·茸茸长尾山雀
  eleskeletus: 47736165, // 水晶机巧-圣天骸晶
  noroi: 47960073, // K9-04号 咒
  c104: 49456901, // 混沌No.104 假面魔蹈士 阴影
  release: 53792930, // K9-EX强制解除
  cluster: 53829527, // 水晶机巧晶簇
  lantern: 55031170, // K9-66b号 灯鬼
  wurm: 56100345, // 电子暗黑亚龙
  herz: 56364287, // 电子龙芯
  tenki: 57103969, // 炎舞-「天玑」
  nova: 58069384, // 电子龙·新星
  disablaster: 58707981, // 无孔炮塔-无效爆破炮手
  ogre: 59438930, // 幽鬼兔
  saronir: 60242223, // 深渊之兽 萨隆魔龙
  emergency: 60600126, // 电子紧急呼救
  cxNash: 61374414, // 混沌超量 伟人庇护混沌骑士
  realm: 64753988, // 电子暗黑世界
  prism: 65400671, // 水晶机巧-继承玻纤·棱镜
  ip: 65741786, // I：P百变莱娜
  jacks: 67515699, // K9-666号 “杰克组合”
  cyber: 70095154, // 电子龙
  georgius: 70522875, // 龙骑兵团支配者-乔治
  belle: 73642296, // 屋敷童
  dice: 76630812, // 天使与恶魔的骰子
  fisherman: 76660178, // 大海的传说-渔人
  panther: 77482666, // 疾风之豹战士
  fortress: 79229522, // 嵌合要塞龙
  barian: 79791695, // 混沌超量 冀望皇龙 混沌异晶龙
  trident: 80159717, // 龙骑兵团骑士-三叉龙骑士
  caseFile: 80181649, // “K9案件”
  foolish: 81439173, // 愚蠢的埋葬
  claw: 82562802, // 电子暗黑恶爪
  smiger: 83443619, // 水晶机巧-烟晶虎
  rampage: 84058253, // 嵌合狂暴龙
  purulia: 84192580, // 欢聚友伴·抖抖海月水母
  prosperity: 84211599, // 金满而谦虚之壶
  night: 84797028, // 机械驱动之夜
  megafleet: 87116928, // 嵌合巨舰龙
  areadbhair: 88234821, // 龙骑兵团骑士-毒枪龙骑士
  werewolf: 90303227, // K9-EX “狼人”
  zeus: 90448279, // 天霆号 阿宙斯
  lupus: 91025875, // K9-ØØ号 野狼
  elements: 92221402, // 混沌态元素
  izuna: 92248362, // K9-17号 饭纲
  typhon: 93039339, // 灾厄之星 提·丰
  droll: 94145021, // 小丑与锁鸟
  veiler: 97268402, // 效果遮蒙者
  tristaros: 99471856, // 水晶机巧-三位玉晶
  no101: 48739166, // No.101 寂静荣誉方舟骑士
  c101: 12744567, // 混沌No.101 寂静荣誉暗黑骑士
} as const;
export interface K9Deck {
  main: readonly number[];
  extra: readonly number[];
  side?: readonly number[];
}

type Place = Pick<GuardrailCard, 'controller' | 'location' | 'sequence'>;
interface Card extends GuardrailCard {
  attribute?: number;
  race?: number;
  alias?: number;
  linkMarker?: number;
  status?: number;
  overlays?: readonly number[];
  parameter?: number;
  tribute?: number;
  available?: number;
  description?: number | string;
  equipped?: boolean;
  equipTarget?: Place | null;
  equippedTo?: Place | null;
  direct?: boolean | number;
  forced?: boolean;
}
interface Choice { label: string; value: number; card?: Card | null; descriptionId?: number }
interface Prompt extends GuardrailPrompt {
  card?: Card;
  cards?: Card[];
  selected?: Card[];
  mandatory?: Card[];
  places?: Place[];
  choices?: Choice[];
  announceCards?: readonly Card[];
  filters?: readonly number[];
  toBp?: boolean;
  toM2?: boolean;
  toEp?: boolean;
  kind?: string;
  hint?: number | string;
  count?: number;
  target?: number;
  mode?: number;
  forced?: boolean;
}
interface State {
  turn: number;
  turnPlayer: number;
  phase: number;
  lp: readonly number[];
  counts?: readonly Record<string, number>[];
  cards: readonly Card[];
  prompt?: Prompt | null;
}

interface Decision { answer: NativeAnswer; reason: string; code?: number }
type Link = Extract<ParsedNativeEvent, { kind: 'chaining' }> & { negated?: boolean };
const C = K9_CARDS;
const ids = (...codes: number[]) => new Set(codes);
const k9 = ids(C.izuna, C.jokull, C.lantern, C.noroi, C.lupus);
const k9Extra = ids(C.ripper, C.jacks, C.werewolf);
const machines = ids(C.nova, C.infinity, C.zeus, C.eleskeletus, C.dragster, C.prism, C.genius,
  C.gadget, C.clockKnight, C.fortress, C.megafleet, C.rampage, C.river);
const fusions = ids(C.rampage, C.megafleet, C.fortress, C.redEyes);
const lightXyz = ids(C.nova, C.infinity, C.zeus, C.werewolf, C.no104);
const bystials = ids(C.magna, C.druiswurm, C.saronir);
const nonMaterials = ids(C.werewolf, C.sulfador, C.cluster, C.droplet, C.sp, C.prosperity, C.dragonKnight);
const bosses = ids(...k9Extra, C.infinity, C.nash, C.c104, C.c101, C.barian, C.typhon, C.zeus,
  C.regulus, C.eleskeletus, C.dragster, C.areadbhair, C.sp, C.redEyes);
const boss = (c: GuardrailCard) => bosses.has(c.code) || (c.attack ?? 0) >= 2800 || (c.link ?? 0) >= 3;
const face = (c: Card) => !!((c.position ?? 1) & 5);
const field = (c: Card) => c.location === L.MZ || c.location === L.SZ;
const has = (cards: readonly Card[], code: number) => cards.some(c => c.code === code);
const priority = (code: number, ...order: number[]) => {
  const index = order.indexOf(code);
  return index < 0 ? 0 : 200 - index * 10;
};
const effectIndex = (code: number, desc: number) => Math.floor(desc / 16) === code ? desc % 16 : -1;
const rank = <T>(items: readonly T[], score: (item: T) => number) =>
  items.map((item, index) => ({ item, index, score: score(item) })).sort((a,b) => b.score - a.score);
function fail(reason: string): never { throw new Error('K9Pilot: ' + reason); }

// Track restrictions on the actual summoned bodies. A turn boundary alone does not clear them.
class History {
  private cursor = 0;
  private lastRaw = '';
  private turn = -1;
  chain: Link[] = [];
  solving?: Link;
  machine = false;
  synchro = false;
  fusion = false;
  readonly impermColumns = new Set<number>();
  readonly noLight = new Map<number, number>();
  readonly noroi = new Map<number, number>();
  private reset() {
    this.impermColumns.clear();
    this.chain = [];
    this.solving = undefined;
    this.machine = this.synchro = this.fusion = false;
  }
  observe(turn: number, messages: readonly NativeMessage[], seat: number) {
    if (turn !== this.turn) {
      this.reset();
      this.turn = turn;
    }
    if (!messages.length) return;
    if (messages[this.cursor - 1]?.raw !== this.lastRaw) this.cursor = 0;
    for (const msg of messages.slice(this.cursor)) {
      const [e] = parseNativeMessages([msg]);
      if (!e) continue;
      switch (e.kind) {
        case 'new_turn': this.reset(); break;
        case 'chaining': this.chain.push(e); break;
        case 'chain_end': this.chain = []; this.solving = undefined; break;
        case 'chain_negated': {
          const link = this.chain.find(x => x.chainIndex === e.chainIndex);
          if (link) link.negated = true;
          break;
        }
        case 'chain_solving': this.solving = this.chain.find(x => x.chainIndex === e.chainIndex); break;
        case 'chain_solved': {
          const link = this.chain.find(x => x.chainIndex === e.chainIndex);
          if (link && !link.negated && link.code === C.imperm && link.location === L.SZ && link.sequence < 5)
            this.impermColumns.add(link.controller === seat ? link.sequence : 4 - link.sequence);
          if (link && !link.negated && link.controller === seat) {
            const { code, location } = link;
            if ((code === C.sulfador && location !== L.MZ) || (code === C.tristaros && location === L.GY))
              this.machine = true;
            if ((code === C.smiger || code === C.thystvern) && location === L.MZ)
              this.synchro = this.machine = true;
            if (code === C.sheep) this.fusion = true;
          }
          this.solving = undefined;
          break;
        }
        case 'move': {
          // MSG_MOVE sequence bytes, including the leading opcode.
          const from = parseInt(msg.raw.slice(14,16),16), to = parseInt(msg.raw.slice(22,24),16);
          if (e.prevController === seat && e.prevLocation === L.MZ) {
            for (const map of [this.noLight, this.noroi]) {
              const old = map.get(from);
              map.delete(from);
              if (old && e.newController === seat && e.newLocation === L.MZ) map.set(to,old);
            }
          }
          const link = this.solving;
          if (!link || link.controller !== seat || e.newController !== seat || e.newLocation !== L.MZ) break;
          if (link.code === C.jokull || link.code === C.lantern) this.noLight.set(to,e.code);
          if (link.code === C.noroi) this.noroi.set(to,e.code);
          break;
        }
      }
    }
    this.cursor = messages.length;
    this.lastRaw = messages[this.cursor - 1].raw;
  }
}

export class K9Pilot {
  private readonly deck: K9Deck;
  private readonly history = new History();
  private decisions = 0;
  private source = 0;
  private destination = 0;
  private attacker?: Card;
  private turn = -1;
  private readonly seat?: number;

  constructor(deck: K9Deck, seat?: number) {
    if (![deck?.main,deck?.extra,deck?.side ?? []].every(a => Array.isArray(a) && a.every(x => Number.isInteger(x) && x > 0)))
      fail('invalid deck');
    if (seat !== undefined && seat !== 0 && seat !== 1) fail('invalid seat');
    this.seat = seat;
    this.deck = artworkDeck(deck);
  }
  status() {
    const {machine, synchro, fusion} = this.history;
    return { program: 'k9', decisions: this.decisions, locks: {machine, synchro, fusion},
      variant: this.deck.main.includes(C.tristaros) ? (this.deck.extra.includes(C.prism) ? 'md_crystron' : 'crystron')
        : this.deck.main.includes(C.core) ? 'cydra' : this.deck.main.includes(C.wizard) ? 'dark_tw' : 'k9' };
  }

  answer(state: State, messages: readonly NativeMessage[] = []): Decision | null {
    if (!state.prompt) return null;
    const seat = this.seat ?? state.prompt.player ?? 0;
    if (state.prompt.retry || (state.prompt.player ?? seat) !== seat || ![0,1].includes(seat)) fail('invalid prompt or retry');
    if (state.turn !== this.turn) {
      this.turn = state.turn;
      this.source = this.destination = 0;
      this.attacker = undefined;
    }
    const h = this.history;
    h.observe(state.turn,messages,seat);
    const p = artworkView(state.prompt);
    const own = state.turnPlayer === seat;
    const battle = state.phase >= 8 && state.phase <= 128;
    const relative = <T extends Place>(c: T) => ({...c, controller: c.controller ^ seat});
    const cards = artworkView(state.cards).map(relative);
    const detail = (c: Card): Card => publicSelectionDetails(relative(c),cards);
    const mine = cards.filter(c => !c.controller);
    const hand = mine.filter(c => c.location === L.HAND);
    const board = mine.filter(c => c.location === L.MZ);
    const grave = mine.filter(c => c.location === L.GY);
    const foes = cards.filter(c => c.controller && field(c));
    const monsters = foes.filter(c => c.location === L.MZ);
    const up = monsters.filter(face);
    const gy = cards.filter(c => c.controller && c.location === L.GY);
    const counts = state.counts?.[1-seat];
    const visibleHand = cards.filter(c => c.controller && c.location === L.HAND).length;
    const foeHand = counts?.hand ?? counts?.[L.HAND] ?? (visibleHand || undefined);
    const chain = h.solving ?? h.chain.at(-1);
    const enemy = chain && chain.controller !== seat ? chain : undefined;
    const desc = p.description || Number(p.card?.description) || 0;
    const explicit = resolvePromptCardCode(p) || (desc >= 0x10000 ? artworkCode(Math.floor(desc/16)) : 0);
    const src = explicit || h.solving?.code || this.source || chain?.code || 0;
    const choices = [...(p.choices ?? [])];
    const op = p.opcode;
    const done = (answer: NativeAnswer, reason: string, code = src): Decision => {
      this.decisions++;
      return { answer, reason, ...(code ? {code} : {}) };
    };
    const locked = (c: Card, map: Map<number,number>) => face(c) && map.get(c.sequence) === c.code;
    const canLight = (c: Card) => !locked(c,h.noLight);
    const power = (c: Card) => Math.max(0,c.attack ?? c.baseAttack ?? 0);
    const lethalHit = (attacker: Card, target: Card) =>
      target.position === 1 && target.attack !== undefined && power(attacker) - target.attack >= state.lp[1-seat] &&
      publicBattleAttackValue(attacker,target,{cards}) > 0;
    const targetScore = (attacker: Card, target: Card) =>
      lethalHit(attacker,target) ? 1000 : publicBattleAttackValue(attacker,target,{cards});
    const attackScore = (c: Card, direct = false) => {
      if (!canSafelyAttackTarget(c, monsters, x => x, direct, {cards})) return -1;
      if (direct || !monsters.length) return power(c) >= state.lp[1-seat] ? 900 + power(c)/100 :
        (c.code === C.werewolf ? 450 : 180) + power(c)/100;
      return Math.max(...monsters.map(x => targetScore(c,x)));
    };
    const battlePriority = () => {
      if (!own || state.turn <= 1 || state.phase !== 4) return -1;
      const ready = board.filter(c => (c.position ?? 1) === 1 && attackScore(c,!!c.direct)>0);
      if (!ready.length) return -1;
      // Count each body once. Only the core can offer a second attack.
      const damage = ready.reduce((sum,c) => sum + (!monsters.length || c.direct ? power(c) : 0),0);
      if (damage >= state.lp[1-seat] || ready.some(c => monsters.some(t => lethalHit(c,t)))) return 1000;
      if (!monsters.length && ready.some(c => power(c) >= 2500 || boss(c)))
        return state.turn >= 5 ? 410 : 225;
      return state.turn >= 5 && ready.some(boss) ? 200 : 45;
    };
    const special = (c: Card) => {
      const id = c.code;
      if (c.location !== L.EXTRA) return id === C.cyber ? 350 : 170;
      if (board.some(x => locked(x,h.noroi)) && !k9Extra.has(id)) return -500;
      if (h.machine && !machines.has(id) && c.race !== 32) return -500;
      if (h.synchro && id !== C.dragster && id !== C.eleskeletus && !((c.type ?? 0)&0x2000)) return -500;
      if (h.fusion && !fusions.has(id)) return -500;
      if (lightXyz.has(id) && board.some(x => !canLight(x)) && !has(board,C.nova) &&
          !board.some(x => x.rank || k9Extra.has(x.code)) && board.filter(canLight).length < 2) return -500;
      const guard = guardTurnOneExtraSummon(id,state.turn);
      if (guard !== undefined) return guard;
      switch (id) {
        case C.infinity: return 340;
        case C.nova: return has(board,C.ripper) || !this.deck.extra.includes(C.ripper) ? 265 : 201;
        case C.ripper: return has(board,id) ? 65 : 280;
        case C.werewolf: return 310;
        case C.jacks: return monsters.length ? 220 : 40;
        case C.nash: return up.length && (!own || up.some(boss)) ? 295 : 205;
        case C.cxNash: return board.some(x => x.code === C.nash && (x.overlays?.length ?? 2) >= 2) ? -1 : 195;
        case C.barian: return 185;
        case C.zeus: return state.phase === 256 && board.some(x => zeusBase(x) && zeusGain(cards, x) >= 60) ? 230 : -1;
        case C.typhon: return monsters.length && !board.some(boss) ? 50 : -1;
        case C.megafleet: case C.fortress: case C.redEyes: return monsters.length ? 320 : -1;
        case C.sp: return foes.length || gy.length ? 135 : -1;
        case C.eleskeletus: return 190;
        case C.prism: return 175;
        default: return 120;
      }
    };


    const normal = (c: Card) => {
      // Only the four summon procedures waive tribute. With no own body a legal
      // summon offered by the core cannot require one of our monsters.
      const free = k9.has(c.code) && c.code !== C.lupus && !c.tribute &&
        (foeHand !== undefined ? foeHand >= 2 : !board.length);
      const high = k9.has(c.code) || bystials.has(c.code) ||
        ids(C.cyber,C.wurm,C.sulfador,C.sulfefnir,C.dragonKnight,C.regulus,C.lubellion,C.disablaster,C.georgius).has(c.code);
      const blocked = guardNormalSummon(c.code, high ? 5 : c.level ?? 0,free);
      if (blocked !== undefined || c.tribute) return -500;
      if (c.code === C.noroi) return 245;
      if (c.code === C.izuna) return 228;
      if (k9.has(c.code)) return 210;
      return priority(c.code,C.core,C.recycler,C.panther,C.tristaros,C.chimera,C.smiger,C.thystvern) || 70;
    };
    const effect = (c: Card, description: number) => {
      const id = c.code, n = effectIndex(id,description);
      const reactive = op === 16 || op === 12;
      const guard = guardGenericEffectYn(id,description,{
        hasFoeFaceUpMonster: !!up.length, hasFoeAnyCard: !!foes.length, foeGyLength: gy.length,
      });
      if (guard === false || !guardHandTrapPhase(id,own,state.phase,state.phase === 512)) return -1;
      if (GENERIC_HANDTRAPS.has(id)) {
        if (id === C.imperm || id === C.veiler) return up.length && (enemy || own || state.phase === 256) ? 370 : -1;
        if (id === C.nibiru && (own || monsters.length <= board.length)) return -1;
        if (chain && !enemy && ids(C.ash,C.ogre,C.belle).has(id)) return -1;
        return 380;
      }
      if (bystials.has(id)) {
        if (c.location !== L.HAND) return 270;
        const live = gy.some(x => (x.attribute ?? 0x30) & 0x30);
        return live ? 330 : own && has(grave,C.lubellion) ? 145 : -1;
      }
      switch (id) {
        case C.izuna: return c.location === L.MZ ? 410 : 335;
        case C.lupus: return c.location === L.MZ ? (!own ? 390 : -1) : 325;
        case C.jokull: case C.lantern: return c.location === L.MZ ? 355 : id === C.jokull ? 310 : 300;
        case C.noroi: return n === 2 || op === 11 && c.location === L.MZ ? -1 : 350;
        case C.ripper:
          if (n === 2) return 350;
          if (n === 1 || n < 0 && reactive)
            return chain && (!enemy || !(enemy.location & (L.HAND | L.GY))) ? -1 : 500;
          return c.overlays?.length === 1 && !foes.length ? -1 : 352;
        case C.caseFile: case C.elements: case C.tenki: return 320;
        case C.release:
          if (c.location === L.GY) return 330;
          if (n === 2) return foes.length ? 300 : -1;
          return foes.length && (!own || monsters.length || enemy) ? 305 :
            own && state.turn > 1 && state.phase === 4 && state.lp[1-seat] <= 6600 ? 240 : -1;
        case C.werewolf:
          return chain && !enemy ? -1 : (own ? foes.length + gy.length : foeHand ?? 1) ? 400 : -1;
        case C.jacks: case C.typhon: case C.no101: case C.c101: return monsters.length ? 310 : -1;
        case C.nash: return up.length ? 315 : -1;
        case C.cxNash: return 305;
        case C.no104: return reactive && enemy ? 330 : -1;
        case C.c104: return enemy || foes.some(x => x.location === L.SZ) || op === 13 ? 380 : -1;
        case C.zeus: return zeusReload(description) || zeusNativeWipe(c, h.chain, seat, zeusGain(cards, c) >= 60) ? 340 : -1;
        case C.sp: return n === 1 ? enemy && up.length ? 290 : -1 : foes.length || gy.length ? 310 : -1;
        case C.ip: return !own && up.length ? 235 : -1;
        case C.infinity:
          if (reactive || n === 1) return enemy ? 420 : -1;
          return up.some(x => (x.position ?? 1) === 1) ? 330 : -1;
        case C.nova: return c.location === L.GY || !reactive && n !== 1 ? 345 : battle && monsters.length ? 180 : -1;
        case C.regulus: return c.location === L.HAND ? 178 : enemy ? 405 : -1;
        case C.inclusion: return 212;
        case C.sulfefnir: return 195;
        case C.sulfador: return c.location === L.MZ ? 350 : 108;
        case C.smiger: case C.thystvern: return c.location === L.GY ? 240 : 38;
        case C.tristaros: return c.location === L.GY ? 95 : enemy ? 395 : -1;
        case C.cluster: return foes.some(face) ? 285 : -1;
        case C.core: case C.emergency: case C.realm: case C.claw: case C.wurm: return 215;
        case C.lubellion: return 198;
        case C.beast: case C.called: case C.droplet: return enemy || own && up.length ? 300 : -1;
        case C.wizard: return n === 1 && (!monsters.length || board.some(boss)) ? -1 : 205;
        case C.dragonKnight: return 250;
        case C.panther: return 190;
        case C.dice: return monsters.length && (battle || c.location === L.GY) ? 180 : -1;
        case C.sheep: return !own && state.phase === 512 ? 130 : 22;
        default: return 140;
      }
    };
    if (op === 10 || op === 11 || op === 16) {
      this.source = this.destination = 0;
      this.attacker = undefined;
      if (p.toBp) choices.push({label:'进入战斗阶段',value:6});
      if (p.toM2) choices.push({label:'进入主要阶段 2',value:2});
      if (p.toEp) choices.push({label:'结束回合',value:op === 10 ? 3 : 7});
      if (op === 16 && !p.forced && !choices.some(x => x.value === -1)) choices.push({label:'不连锁',value:-1});
      const action = (x: Choice) => op === 16 ? '连锁发动' : op === 10 ?
        ['发动','攻击','进入主要阶段 2','结束回合'][x.value & 0xffff] :
        ['通常召唤','特殊召唤','改变表示形式','覆盖怪兽','覆盖魔法／陷阱','发动','进入战斗阶段','结束回合'][x.value & 0xffff];
      const rows = rank(choices,x => {
        if (!x.card) {
          if (op === 16) return x.value === -1 && !p.forced ? 0 : -Infinity;
          if (op === 11 && x.value === 6) return battlePriority();
          return op === 10 && x.value === 2 ? 5 : x.value === (op === 10 ? 3 : 7) ? 0 : -Infinity;
        }
        const c = detail(x.card);
        if (c.controller) return -Infinity;
        switch (action(x)) {
          case '通常召唤': return normal(c);
          case '特殊召唤': return special(c);
          case '改变表示形式': return x.label === '反转召唤' || (c.position === 4 && state.turn > 1 && state.phase === 4 && attackScore(c)>0) ? 55 : -1;
          case '覆盖魔法／陷阱': return ids(C.release,C.cluster,C.imperm,C.called,C.droplet,C.beast,C.box,C.dice,C.sheep).has(c.code) || ((c.type ?? 0)&4) ? 30 : -1;
          case '攻击': return attackScore(c,x.label === '直接攻击' || !!c.direct || c.code === C.dragonKnight);
          case '发动': case '连锁发动':
            return effect(c,x.descriptionId || Number(x.card?.description) || Number(x.label) || 0) +
              (p.forced && c.forced ? 2000 : 0);
          default: return -Infinity;
        }
      });
      const best = rows[0];
      if (!best || !Number.isFinite(best.score) || best.score < 0 && !p.forced) fail('no safe native command');
      const x = best.item;
      if (x.card) {
        if (action(x) === '攻击') this.attacker = detail(x.card);
        else if (action(x) === '特殊召唤') this.destination = x.card.code;
        else this.source = x.card.code;
      }
      return done({value:x.value},x.label || action(x),x.card?.code ?? 0);
    }
    if (op === 12 || op === 13) {
      const card = p.card ? detail(p.card) : mine.find(x => x.code === src) ?? {code:src,controller:0,location:0,sequence:0};
      const yes = op === 13 && desc === C.zeus * 16 ? state.phase === 256 && board.some(zeusBase) :
        desc === 30 || desc === 31 ? !!this.attacker && attackScore(this.attacker,desc === 31)>0 :
        effect(card,desc)>0;
      if (yes && src) this.source = src;
      return done({value:Number(yes)},yes ? '接受效果或战斗确认' : '保留资源');
    }
    if (op === 14 || op === 19 || op === 143) {
      const order = own && state.turn > 1 && state.phase < 256 ? [1,4,8,2] : [4,1,8,2];
      const [best] = rank(choices,x => {
        if (op === 19) return priority(x.value,...order);
        const d = x.descriptionId || Number(x.card?.description) || Number(x.label) || 0;
        const id = Math.floor(d/16);
        if (k9.has(id) && effectIndex(id,d) === 0) return 300;
        if (id === C.wizard && d%16 === 1) return monsters.length && !board.some(boss) ? 100 : -1;
        return 0;
      });
      if (!best) fail('empty options');
      return done({value:best.item.value},'选择召唤方式、效果或表示形式');
    }
    if (op === 18 || op === 24) {
      // Native count zero still encodes one controller/location/sequence triple.
      const count = Math.max(1,p.count ?? 1);
      const places = p.places?.length ? p.places : choices.map(x => x.card ?? (x as Choice & Place));
      const rows = rank(places,place => {
        const x = relative(place);
        if (![0,1].includes(place.controller) || !Number.isInteger(x.sequence) || x.sequence < 0 ||
            x.sequence > (x.location === L.MZ ? 6 : x.location === L.SZ ? 7 : -1)) return -Infinity;
        const column = x.controller ? 4-x.sequence : x.sequence;
        const mirroredSet = !x.controller && foes.some(c => c.location === L.SZ && c.sequence === 4-column && !face(c));
        const risk = x.location === L.SZ && x.sequence < 5 ?
          h.impermColumns.has(column) ? 60 : mirroredSet ? 15 : 0 : 0;
        return Number(x.controller === Number(op === 24))*100 - risk - Math.abs(2-x.sequence);
      }).filter(x => Number.isFinite(x.score));
      if (!Number.isInteger(count) || count > rows.length) fail('invalid native place menu');
      const indices = rows.slice(0,count).map(x => x.index);
      return done({indices},'选择可用区域');
    }
    if (op === 132) return done({value:2},'猜拳');
    if (op === 140 || op === 141) return done({indices:choices.slice(0,p.count ?? 1).map((_,i)=>i)},'宣言');


    const pool = (p.cards ?? []).map(detail);
    const selected = (p.selected ?? []).map(detail);
    const min = p.min ?? 1, max = p.max || pool.length;
    const dest = this.destination || (this.deck.extra.includes(src) ? src : 0);
    const cost = (c: Card) => {
      if (c.controller) return 600 + publicFieldRemovalValue(c);
      if (c.location & L.OVERLAY) {
        if (c.code === C.lupus || c.code === C.jacks || c.code === C.no104) return -50;
        return priority(c.code,C.izuna,C.sulfefnir,C.smiger,C.thystvern,C.herz);
      }
      if (dest === C.infinity && c.code === C.nova || dest === C.cxNash && c.code === C.nash) return 500;
      if (lightXyz.has(dest) && !canLight(c)) return -1000;
      if (src === C.lupus && c.code === C.lupus) return 450;
      const guard = guardBossCostScore(c,src,boss);
      if (guard !== undefined) return guard;
      if (c.location === L.MZ && (c.code === C.tristaros || c.code === C.nova)) return -120;
      return priority(c.code,C.smiger,C.thystvern,C.sulfefnir,C.herz,C.saronir,C.jokull,C.lantern,C.izuna) ||
        60 - (c.attack ?? 0)/100;
    };
    if (op === 20 || op === 23) {
      const solve = (cards: Card[]) => op === 20 ? solveWeightedTribute(cards,min,max,cost) :
        solveSelectSum({...p,cards,mandatory:p.mandatory?.map(detail)},cost);
      // Shared solvers minimize group size first. Try preserving bosses even if it takes more bodies.
      const safe = pool.map((_,i) => i).filter(i => pool[i].controller || !boss(pool[i]));
      let indices = solve(safe.map(i => pool[i]))?.map(i => safe[i]);
      if (!indices && p.cancelable) return done({cancel:true},'放弃高代价召唤');
      indices ??= solve(pool);
      if (!indices) fail('unsatisfiable native material constraints');
      return done({indices},'满足解放权重或同调等级');
    }
    if (op === 22) {
      const counts = pool.map(()=>0);
      let left = p.count ?? 0;
      for (const x of rank(pool,cost)) {
        counts[x.index] = Math.min(left,x.item.available ?? 0);
        left -= counts[x.index];
      }
      if (left) fail('insufficient counters');
      return done({counts},'移除指示物');
    }
    if (![15,21,25,26].includes(op)) fail('unsupported opcode ' + op);
    if (op === 15 && this.attacker && !explicit &&
        isBattleAttackTargetPrompt(own,battle,h.chain.length,min,max,pool)) {
      const attacker = this.attacker;
      const [best] = rank(pool,c => targetScore(attacker,c));
      if (best.score <= 0 && p.cancelable) return done({cancel:true},'避免反伤',attacker.code);
      return done({indices:[best.index]},'选择安全攻击对象',attacker.code);
    }
    const material = isMaterialSelectionPrompt(op,src,pool,nonMaterials,fusions) ||
      (!src && !!dest && pool.every(x => x.location === L.MZ));
    const search = (id: number) => {
      const pair = hand.some(x => x.level === 5 || k9.has(x.code));
      if (src === C.izuna) return priority(id,has(grave,C.lupus) ? C.release : C.lupus,C.jokull,C.release);
      if (src === C.noroi) return priority(id,C.jokull,C.lantern,C.izuna);
      if (src === C.ripper || src === C.lantern) {
        const ready = has(hand,C.release) || mine.some(x => x.location === L.SZ && x.code === C.release);
        if (!ready && id === C.release) return 260;
        if (src === C.lantern) return priority(id,C.caseFile,C.release);
        return priority(id,C.lantern,C.izuna,C.jokull,C.caseFile);
      }
      if (src === C.jokull) return priority(id,C.lantern,C.izuna,C.noroi);
      if (src === C.sulfador) return priority(id,C.smiger,C.thystvern,C.sulfefnir,C.inclusion);
      if (src === C.sulfefnir) return priority(id,C.tristaros,C.sulfador,C.smiger);
      if (src === C.tristaros) return priority(id,C.sulfador,C.sulfefnir,C.smiger);
      if (src === C.recycler || src === C.foolish) return priority(id,C.thystvern,C.sulfefnir,C.smiger,C.wurm,C.herz);
      if (src === C.inclusion || src === C.thystvern) return priority(id,C.sulfador,C.sulfefnir,C.tristaros);
      if (src === C.smiger) return priority(id,C.cluster,C.inclusion);
      if (src === C.wurm) return priority(id,C.herz,C.cyber);
      if (src === C.lubellion) return priority(id,C.magna,C.regained,C.druiswurm,C.beast);
      if (src === C.wizard || src === C.panther || src === C.dragonKnight)
        return priority(id,C.dragonKnight,C.panther,C.dice,C.box,C.sheep);
      return priority(id,pair ? C.jokull : C.noroi,C.izuna,C.jokull,C.lantern,C.core,C.realm,C.wurm,C.emergency,C.cyber);
    };
    const zone = (c: Card) => field(c) ? L.MZ : c.location;
    const score = (c: Card) => {
      const id = c.code;
      if ((src === C.zeus || !src && dest === C.zeus) && c.location === L.MZ) return zeusMaterial(c);
      if (c.location & L.OVERLAY) return cost(c);
      if (material) return cost(c);
      if (c.controller) {
        if (c.location === L.HAND) return 500 + Number(GENERIC_HANDTRAPS.has(id))*150 + Number(boss(c))*50;
        if (c.location === L.GY) return 500 + publicGraveRemovalValue(c) + (enemy?.code === id ? 100 : 0);
        return 600 + publicFieldRemovalValue(c) + Number(boss(c))*60;
      }
      if (c.location === L.EXTRA) {
        if (src === C.nash) return priority(id,C.no104,C.no101,C.c101,C.c104);
        if (src === C.cxNash) return priority(id,C.c104,C.c101,C.no101);
        if (src === C.prosperity) return -special(c);
        return special(c);
      }
      if (c.location === L.DECK) return search(id) - Number(has(hand,id) && src !== C.izuna)*65;
      if (c.location === L.GY || c.location === L.BANISHED) {
        if (bystials.has(src)) return id === C.lubellion ? -100 : 30;
        if (src === C.lantern) return priority(id,C.jokull,C.izuna,C.noroi,C.lupus);
        if (src === C.cluster) return priority(id,C.thystvern,C.smiger,C.sulfador);
        return search(id) || priority(id,C.tristaros,C.sulfador,C.izuna);
      }
      if (src === C.release) return (c.overlays?.length === 0 ? 300 : 0) + priority(id,C.jacks,C.ripper);
      if (src === C.jokull) return priority(id,C.izuna,C.lantern,C.dragonKnight,C.sulfador,C.noroi);
      if (src === C.sulfefnir || src === C.sulfador || src === C.smiger || src === C.thystvern) {
        if (c.location === L.HAND) return priority(id,C.smiger,C.thystvern,C.inclusion);
        return priority(id,C.sulfefnir,C.inclusion,C.caseFile,C.smiger,C.thystvern) || cost(c);
      }
      return cost(c);
    };
    const doubleBanish = src === C.werewolf && own && pool.some(x => x.controller && (field(x) || x.location === L.GY));
    const eligible = rank(pool,score).filter(({item:c}) => {
      if (doubleBanish) return c.controller && !selected.some(x => zone(x) === zone(c));
      if (src === C.sulfador && c.location === L.DECK) return !has(selected,c.code);
      return true;
    });
    if (op === 26) {
      const more = doubleBanish || src === C.sulfador && pool.some(c => c.location === L.DECK) ||
        src === C.cluster && eligible.some(x => x.item.controller) || src === C.dragonKnight;
      if (p.finishable && (!eligible.length || selected.length >= max && !!p.max ||
          !more && selected.length >= min || eligible[0].score < 0))
        return done({cancel:true},'已选足有效目标或素材');
    }
    if ((!eligible.length || eligible[0].score < 0 && material) && p.cancelable)
      return done({cancel:true},'放弃不利选择');
    if (op === 26 && !pool.length && selected.length) {
      // Toggle indices continue after the selectable list. Undo the costliest material first.
      const [undo] = rank(selected,c => -cost(c));
      return done({indices:[undo.index]},'撤回已选素材');
    }
    if (!eligible.length) fail('empty selection');
    const chosen = eligible[0].item;
    if (chosen.location === L.EXTRA && src !== C.nash && src !== C.prosperity) this.destination = chosen.code;
    let count = op === 26 ? 1 : op === 21 || op === 25 ? pool.length : Math.max(1,min);
    if (op === 15 && (src === C.cluster || src === C.dragonKnight || src === C.sulfador))
      count = Math.max(count,Math.min(max,eligible.filter(x => x.item.controller || x.item.location === L.DECK).length));
    const group = eligible.slice(0,count);
    if (doubleBanish && op === 15 && max > 1) {
      const other = eligible.find(x => zone(x.item) !== zone(chosen));
      group.splice(1,group.length,...(other ? [other] : []));
    }
    if (group.length < count) fail('insufficient candidates');
    return done({indices:group.map(x => x.index)},material ? '优先消耗低价值素材' : '选择效果对象',src || dest);
  }
}
