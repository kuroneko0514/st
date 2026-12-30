import { hasLinkSummonZone } from './SharedLinkMaterials.ts';
import type { NativeAnswer } from '../NativeDuelClient.ts';
import { artworkCode, artworkDeck, artworkView } from './SharedArtwork.ts';
import {
  GENERIC_CODES, SHARED_LOC as L, SHARED_POS as P, parseNativeMessages, resolvePromptCardCode,
  guardNormalSummon, guardHandTrapPhase, guardGenericEffectYn, guardTurnOneExtraSummon,
  guardBossCostScore, isBattleAttackTargetPrompt, isMaterialSelectionPrompt, canSafelyAttackTarget,
  solveWeightedTribute, solveSelectSum, type GuardrailCard, type GuardrailPrompt, type NativeMessage,
} from './SharedPilotGuardrails.ts';
import { publicBattleAttackValue, publicFieldRemovalValue } from './SharedOpponentEvaluation.ts';

export const RESCUE_ACE_CARDS = {
  slayer: 2263869, // 月女神之镞
  oneForOne: 2295440, // 一对一
  arbitrator: 2725599, // 救援ACE队 仲裁消防战车
  princess: 2772337, // 赐炎之咎姬
  phoenix: 2857636, // 梦幻崩影·凤凰
  mst: 5318639, // 旋风
  photon: 8165596, // No.90 银河眼光子卿
  snakeAsh: 9674034, // 蛇眼梣树灵
  aggregator: 9940036, // 分体论聚合员
  imperm: 10045474, // 无限泡影
  regulus: 10604644, // 兽带斗神“王者”轩辕十四
  sargas: 11132674, // 巨大喷流“冠军”尾宿五
  garura: 11765832, // 共命之翼 迦楼罗
  gorgon: 12067160, // 美丽的磁律机坏
  book: 14087893, // 月之书
  ash: 14558127, // 灰流丽
  vision: 20508881, // 绚岚之见神
  whale: 20665527, // 登陆群舰 游走巨鲸
  bear: 21501961, // 恐依的情侣款凶熊！！
  maxx: 23434538, // 增殖的G
  alert: 26372118, // A警报！
  nibiru: 27204311, // 原始生命态 尼比鲁
  sp: 29301450, // S：P小夜骑士
  rota: 32807846, // 增援
  turbulence: 37495766, // 救援ACE队 涡轮湍流消防战车
  hydrant: 37617348, // 救援ACE队 消防栓
  impulse: 38339996, // 救援ACE队 脉冲灭火员
  unicorn: 38342335, // 梦幻崩影·独角兽
  vallon: 40673853, // 超念铳士 瓦隆
  preventer: 41443249, // 救援ACE队 火灾防控者
  linkuriboh: 41999284, // 连接栗子球
  fuwalos: 42141493, // 欢聚友伴·茸茸长尾山雀
  zealantis: 45112597, // 世海龙 西兰提斯
  oak: 45663742, // 蛇眼橡树灵
  silvia: 46396218, // 背信圣徒 森厄狼母
  quick: 47425162, // 救援ACE队 消防摩托车
  superPoly: 48130397, // 超融合
  flamberge: 48452496, // 蛇眼炎龙
  hiita: 48815792, // 灼热之火灵使 希塔
  extravagance: 49238328, // 强欲而金满之壶
  mudragon: 54757758, // 沼地的泥龙王
  raging: 57134592, // 转生炎兽 烈火凤凰
  ogre: 59438930, // 幽鬼兔
  knight: 59531356, // 中生代化石骑士 骷髅骑士
  almiraj: 60303245, // 转生炎兽 独角兔
  emergency: 61292243, // E紧急！
  contain: 62777823, // C控制！
  hq: 63899465, // 救援ACE队总部
  attacker: 64612053, // 救援ACE队 空中灭火机
  airLifter: 65734501, // 救援ACE队 空中起吊员
  ip: 65741786, // I：P百变莱娜
  deception: 66328392, // 罪宝的欺骗
  meister: 67750322, // 骷髅大王
  reinforce: 71948047, // R增强！
  diabellstar: 72270339, // 黑魔女 迪亚贝尔斯塔尔
  mu: 73391962, // 告死圣徒 濡血蝠鬼
  belle: 73642296, // 屋敷童
  saryuja: 74997493, // 锁龙蛇-骷髅四面鬼
  wanted: 80845034, // “罪宝狩猎之恶魔”
  wagon: 83656563, // 中生代化石机动车 骷髅旅行车
  prosperity: 84211599, // 金满而谦虚之壶
  bonfire: 85106525, // 篝火
  accesscode: 86066372, // 访问码语者
  wolf: 87871125, // 转生炎兽 日光狼
  original: 89023486, // 原罪宝-蛇眼
  smallWorld: 89558743, // 小世界现象
  engine: 90000652, // 救援ACE队 消防战车人
  poplar: 90241276, // 蛇眼炎磷
  typhon: 93039339, // 灾厄之星 提·丰
  malong: 93125329, // 金云兽-马龙
  dingirsu: 93854893, // 宵星之机神 丁吉尔苏
  droll: 94145021, // 小丑与锁鸟
  hallowed: 94845588, // 神圣蓟花
  theseus: 96334243, // 忒修斯魔栖物
  controller: 98045062, // 敌人操纵器
  pegasus: 98506199, // 风飞马@火灵天星
  extinguish: 99162522, // E扑灭！
  rescue: 99984170, // R救援！
} as const;
const C = RESCUE_ACE_CARDS;

// Native prompts often carry only a physical slot. Base stats from zh-CN/cards.cdb.
const stats: Record<number, [number, number, number, number, number, number]> = {
  [C.arbitrator]: [4, 4, 32, 3000, 0, 0x4000021],
  [C.princess]: [3, 4, 8, 2700, 0, 0x4000021],
  [C.phoenix]: [2, 4, 8, 1900, 0, 0x4000021],
  [C.photon]: [8, 16, 1, 2500, 3000, 0x800021],
  [C.snakeAsh]: [1, 4, 128, 800, 1000, 0x21],
  [C.aggregator]: [9, 32, 16777216, 2600, 3000, 0x800021],
  [C.regulus]: [8, 1, 32, 2800, 1600, 0x21],
  [C.sargas]: [8, 4, 32, 2800, 1500, 0x800021],
  [C.garura]: [6, 32, 512, 1500, 2400, 0x61],
  [C.gorgon]: [3, 32, 524288, 100, 0, 0x4000021],
  [C.ash]: [3, 4, 16, 0, 1800, 0x1021],
  [C.whale]: [4, 4, 32, 2600, 0, 0x4000021],
  [C.maxx]: [2, 1, 2048, 500, 200, 0x21],
  [C.nibiru]: [11, 16, 256, 3000, 600, 0x21],
  [C.sp]: [2, 32, 1, 1600, 0, 0x4000021],
  [C.turbulence]: [9, 4, 32, 3000, 3000, 0x21],
  [C.hydrant]: [1, 4, 32, 0, 0, 0x21],
  [C.impulse]: [3, 4, 1, 1500, 1500, 0x21],
  [C.unicorn]: [3, 32, 8, 2200, 0, 0x4000021],
  [C.vallon]: [5, 32, 1048576, 2500, 2200, 0x800021],
  [C.preventer]: [8, 4, 32, 2800, 2800, 0x21],
  [C.linkuriboh]: [1, 32, 16777216, 300, 0, 0x4000021],
  [C.fuwalos]: [4, 8, 512, 100, 600, 0x21],
  [C.zealantis]: [4, 2, 262144, 2500, 0, 0x4000021],
  [C.oak]: [1, 4, 128, 900, 200, 0x21],
  [C.silvia]: [6, 32, 33554432, 1900, 1500, 0x61],
  [C.quick]: [3, 4, 1, 1400, 1400, 0x21],
  [C.flamberge]: [8, 4, 8192, 3000, 2500, 0x21],
  [C.hiita]: [2, 4, 2, 1850, 0, 0x4000021],
  [C.mudragon]: [4, 2, 8388608, 1900, 1600, 0x61],
  [C.raging]: [4, 4, 16777216, 2800, 0, 0x4000021],
  [C.ogre]: [3, 16, 1048576, 0, 1800, 0x1021],
  [C.knight]: [6, 1, 256, 2400, 1100, 0x61],
  [C.almiraj]: [1, 4, 16777216, 0, 0, 0x4000021],
  [C.attacker]: [6, 4, 32, 2200, 2200, 0x21],
  [C.airLifter]: [4, 4, 1, 1700, 1700, 0x21],
  [C.ip]: [2, 32, 16777216, 800, 0, 0x4000021],
  [C.meister]: [4, 32, 8, 1700, 400, 0x21],
  [C.diabellstar]: [7, 32, 2, 2500, 2000, 0x21],
  [C.mu]: [6, 32, 33554432, 2000, 2400, 0x61],
  [C.belle]: [3, 1, 16, 0, 1800, 0x1021],
  [C.saryuja]: [4, 1, 8192, 2800, 0, 0x4000021],
  [C.wagon]: [6, 1, 256, 1700, 1500, 0x61],
  [C.accesscode]: [4, 32, 16777216, 2300, 0, 0x4000021],
  [C.wolf]: [2, 4, 16777216, 1800, 0, 0x4000021],
  [C.engine]: [7, 4, 32, 2500, 2500, 0x21],
  [C.poplar]: [1, 4, 128, 700, 200, 0x21],
  [C.typhon]: [12, 32, 8, 2900, 2900, 0x800021],
  [C.malong]: [6, 16, 8192, 2200, 1000, 0x3021],
  [C.dingirsu]: [8, 32, 32, 2600, 2100, 0x800021],
  [C.droll]: [1, 8, 2, 0, 0, 0x21],
  [C.theseus]: [5, 2, 16, 2200, 1800, 0x1041],
  [C.pegasus]: [7, 8, 16777216, 2300, 1500, 0x2021],
};

export interface RescueAceDeck {
  main: readonly number[];
  extra: readonly number[];
  side?: readonly number[];
}
type Place = Pick<GuardrailCard, 'controller' | 'location' | 'sequence'>;
interface Card extends GuardrailCard {
  attribute?: number;
  race?: number;
  status?: number;
  equipped?: boolean;
  description?: number | string;
  direct?: boolean | number;
  forced?: boolean;
  tribute?: number;
  parameter?: number;
  available?: number;
}
interface Choice { label: string; value: number; card?: Card | null; descriptionId?: number }
interface Prompt extends GuardrailPrompt {
  card?: Card;
  cards?: Card[];
  selected?: Card[];
  mandatory?: Card[];
  places?: Place[];
  choices?: Choice[];
  hint?: number | string;
  count?: number;
  mode?: number;
  target?: number;
  forced?: boolean;
  toBp?: boolean;
  toM2?: boolean;
  toEp?: boolean;
}
interface State {
  turn: number;
  turnPlayer: number;
  phase: number;
  lp: readonly number[];
  cards: readonly Card[];
  prompt?: Prompt | null;
  seat?: number;
}
interface Decision { answer: NativeAnswer; reason: string; code?: number }
type Link = Extract<ReturnType<typeof parseNativeMessages>[number], { kind: 'chaining' }> & {
  targets: Place[]; negated?: boolean; solved?: boolean;
};
const ace = new Set<number>([C.airLifter,C.impulse,C.hydrant,C.preventer,C.turbulence,C.engine,C.attacker,C.quick,C.arbitrator]);
const back = new Set<number>([C.contain,C.extinguish,C.rescue,C.alert,C.emergency,C.reinforce]);
const bosses = new Set<number>([C.hydrant,C.turbulence,C.arbitrator,C.regulus,C.photon,C.silvia,C.accesscode,C.whale,C.raging]);
const starters = new Set<number>([C.airLifter,C.rota,C.hydrant,C.emergency,C.wanted,C.diabellstar,C.original,C.bonfire,C.snakeAsh]);
const linkDestinations=new Set(Object.values(C).filter(id=>(stats[id]?.[5]??0)&0x4000000) as number[]);
const known = new Set<number>(Object.values(C));
const isAce = (c: Card) => ace.has(c.code);
const face = (c: Card) => !!((c.position || P.FACE_UP) & P.FACE_UP);
const live = (c: Card) => face(c) && !c.disabled && !((c.status ?? 0)&1);
const same = (a: Place,b: Place) => a.controller===b.controller && a.location===b.location && a.sequence===b.sequence;
const has = (cards: readonly Card[],code:number) => cards.some(c=>c.code===code);
const oneOf = (n:number,...ids:number[]) => ids.includes(n);
const link = (c:Card) => !!(c.link || ((c.type??0)&0x4000000));
function facts(c: Card): Card {
  const base=stats[c.code];
  if (!base) return c;
  const [level,attribute,race,attack,defense,type]=base;
  return {level,attribute,race,attack,defense,type,...c};
}
function fail(msg:string):never {throw new Error('RescueAcePilot: '+msg)}
function ranked<T>(xs:readonly T[],score:(x:T)=>number){
  return xs.map((item,index)=>({item,index,score:score(item)})).sort((a,b)=>b.score-a.score);
}

// History is cumulative. Only solved, unnegated links impose lingering restrictions.
class Memory {
  turn=-1;
  offset=0;
  chain=new Map<number,Link>();
  solving=0;
  hint=0;
  source=0;
  intent=0;
  attacker?: Card;
  taxed=false;
  fireExtra=false;
  setFour=false;
  revived=false;
  normal=false;
  get current(){return this.chain.get(this.solving) ?? [...this.chain.values()].reverse().find(e=>!e.solved)}
  observe(turn:number,seat:number,messages?:readonly NativeMessage[]){
    if(turn!==this.turn){
      const offset=this.offset;
      Object.assign(this,new Memory(),{turn,offset});
    }
    if(!messages)return;
    if(messages.length<this.offset)this.offset=0;
    for(const m of messages.slice(this.offset)){
      const b=Uint8Array.from(m.raw.match(/../g)??[],x=>parseInt(x,16));
      if(m.opcode===2 && b[2]===seat && b.length>=7){
        const id=new DataView(b.buffer).getUint32(3,true);
        if(b[1]===3)this.hint=id;
        if(b[1]===2||b[1]===10)this.source=artworkCode(id);
      }
      if(m.opcode===60 && b[5]===seat)this.normal=true;
      if(m.opcode===83){
        for(let i=2;i+3<b.length;i+=4)this.current?.targets.push({controller:b[i]^seat,location:b[i+1],sequence:b[i+2]});
      }
      if(m.opcode===110 && b[1]===seat)this.attacker={controller:0,location:b[2],sequence:b[3],code:0};
      if(m.opcode===113)this.attacker=undefined;
      const [e]=parseNativeMessages([m]);
      if(!e)continue;
      if(e.kind==='new_turn')Object.assign(this,new Memory(),{turn});
      if(e.kind==='chain_end'){
        this.chain.clear(); this.solving=this.hint=this.source=this.intent=0;
      }
      if(e.kind==='chaining'){
        this.chain.set(e.chainIndex,{...e,controller:e.controller^seat,targets:[]});
        this.intent=this.source=this.hint=0;
      }
      if(e.kind==='chain_solving'){this.solving=e.chainIndex;this.hint=this.source=0}
      if(e.kind==='chain_solved'||e.kind==='chain_negated'){
        const a=this.chain.get(e.chainIndex||this.solving);
        if(!a)continue;
        if(e.kind==='chain_negated'){a.negated=true;continue}
        a.solved=true;this.solving=0;
        if(a.negated)continue;
        if(a.controller===1 && oneOf(a.code,C.maxx,C.fuwalos))this.taxed=true;
        if(a.controller===0 && a.location===L.MZ){
          if(a.code===C.quick)this.fireExtra=true;
          if(a.code===C.turbulence && a.desc===C.turbulence*16+1)this.setFour=true;
          if(a.code===C.princess)this.revived=true;
        }
      }
    }
    this.offset=messages.length;
  }
}

class Policy {
  cards:Card[];
  field:Card[];
  hand:Card[];
  gy:Card[];
  removed:Card[];
  spells:Card[];
  foes:Card[];
  monsters:Card[];
  enemy?:Link;
  own:boolean;
  battle:boolean;
  hydrant:boolean;
  princess:boolean;
  hint:number;
  src:number;
  constructor(readonly s:State,readonly p:Prompt,readonly mem:Memory,readonly deck:RescueAceDeck,seat:number){
    const relative=<T extends Place>(c:T):T=>({...c,controller:c.controller^seat});
    this.cards=s.cards.map(c=>facts(relative(c)));
    const detail=(raw:Card)=>{
      const c=relative(raw);
      const visible=this.cards.find(x=>same(x,c)&&(!c.code||x.code===c.code));
      return facts({...c,...visible,description:c.description,direct:c.direct,forced:c.forced});
    };
    this.p={...p,card:p.card&&detail(p.card),cards:p.cards?.map(detail),selected:p.selected?.map(detail),
      places:p.places?.map(relative),choices:p.choices?.map(x=>({...x,card:x.card&&detail(x.card)}))};
    const mine=(loc:number)=>this.cards.filter(c=>!c.controller && c.location===loc);
    this.field=mine(L.MZ);
    this.hand=mine(L.HAND);
    this.spells=mine(L.SZ);
    this.gy=mine(L.GY);
    this.removed=mine(L.BANISHED);
    this.foes=this.cards.filter(c=>c.controller===1 && oneOf(c.location,L.MZ,L.SZ));
    this.monsters=this.foes.filter(c=>c.location===L.MZ);
    this.enemy=[...mem.chain.values()].reverse().find(e=>e.controller===1&&!e.negated&&!e.solved);
    this.own=s.turnPlayer===seat;
    this.battle=s.phase>=8&&s.phase<=128;
    this.hydrant=has(this.field.filter(live),C.hydrant);
    this.princess=has(this.field.filter(live),C.princess);
    this.hint=Number(p.hint)||mem.hint;
    const desc=Math.floor((p.description??0)/16);
    this.src=resolvePromptCardCode(this.p)||(known.has(desc)?desc:0)||mem.intent||mem.current?.code||mem.source;
  }
  private available(id:number){return has(this.hand,id)||has(this.spells,id)}
  private threatened(c:Card){
    return [...this.mem.chain.values()].some(e=>e.controller===1&&!e.solved&&!e.negated&&e.targets.some(t=>same(t,c)));
  }
  private dodge(c:Card){
    return this.threatened(c)&&[...this.mem.chain.values()].some(e=>e.controller===1&&
      oneOf(e.code,C.imperm,GENERIC_CODES.veiler)&&e.targets.some(t=>same(t,c)));
  }
  private canFlip(c:Card){return face(c)&&!link(c)&&!((c.type??0)&0x4000)}
  private get recoverable(){
    return this.removed.some(c=>isAce(c)&&c.level!==8&&face(c));
  }
  private get needBoss(){
    return !this.mem.setFour&&!has(this.field.filter(live),C.turbulence);
  }
  private get fodder(){
    return [...this.field,...this.hand].filter(c=>isAce(c)&&!bosses.has(c.code));
  }
  private get fireOnly(){return this.princess||this.mem.fireExtra}
  private cost(c:Card,material=false){
    const id=c.code;
    if(c.controller)return 400;
    if(material&&id===C.raging&&this.src===C.zealantis)return 230;
    if(this.src===C.emergency&&this.dodge(c))return 350;
    if(this.threatened(c)&&!bosses.has(id))return 280;
    if(c.location===L.HAND&&this.hand.filter(x=>x.code===id).length>1)return 260;
    if(id===C.preventer&&this.recoverable)return 245;
    if(material&&id===C.hydrant&&this.mem.setFour&&this.available(C.rescue)&&
      !this.mem.taxed&&!this.princess&&this.own)return 1;
    if(id===C.flamberge||id===C.poplar||id===C.deception)return 210;
    if(id===C.emergency&&this.mem.setFour&&this.available(C.emergency))return 118;
    if(id===C.princess&&c.location===L.MZ)return this.mem.revived||!this.gy.some(x=>x.attribute===4)?255:-180;
    if(material&&id===C.ip&&this.src===C.sp)return 270;
    const guard=guardBossCostScore(c,this.src,x=>bosses.has(x.code));
    if(guard!==undefined)return guard;
    if(c.location===L.MZ&&oneOf(id,C.airLifter,C.diabellstar,C.snakeAsh,C.oak))return 185;
    if(starters.has(id)||id===C.turbulence)return -150;
    if(id===C.preventer)return material?12:65;
    if(id===C.hq||id===C.rescue)return -30;
    return 125-(c.attack??0)/100;
  }
  private attack(c:Card){
    return canSafelyAttackTarget(c,this.monsters,x=>x,!!c.direct,{cards:this.cards})?100+(c.attack??0)/100:-300;
  }


  // Check exact Link ratings before committing. A Link material can count as one or its full rating.
  private linkPlan(id:number, remaining:Card[], selected:Card[]=[]){
    const target=stats[id]?.[0];
    const fire=oneOf(id,C.raging,C.arbitrator,C.wolf);
    const different=oneOf(id,C.unicorn,C.phoenix,C.saryuja);
    const min=target===1||id===C.zealantis?1:2;
    const pool=remaining.filter(c=>!c.controller&&face(c)&&this.cost(c,true)>0&&(!fire||c.attribute===4)&&
      (id!==C.ip||!link(c)&&!bosses.has(c.code))&&(id!==C.linkuriboh||c.level===1)&&(id!==C.almiraj||(c.attack??0)<=1000));
    let best:Card[]|undefined;
    let value=-Infinity;
    const visit=(start:number,group:Card[],points:number)=>{
      if(points===target){
        if(group.length<min||group.length<selected.length)return;
        if(id===C.ip&&(!hasLinkSummonZone(this.cards,group)||!this.field.some(x=>face(x)&&!bosses.has(x.code)&&((x.type??0)&32)&&
          this.cost(x,true)>0&&!group.some(m=>same(m,x)))))return;
        if(id===C.hiita&&!group.some(x=>x.attribute===4))return;
        if(different&&new Set(group.map(x=>x.code)).size!==group.length)return;
        if(this.src===C.ip&&id!==C.ip&&!has(group,C.ip))return;
        const score=group.reduce((v,x)=>v+this.cost(x,true)-260,0);
        if(score>value){best=group;value=score}
        return;
      }
      if(points>target)return;
      const required=selected[group.length];
      for(let i=start;i<(required?start+1:pool.length);i++){
        const c=required??pool[i];
        const next=required?start:i+1;
        visit(next,[...group,c],points+1);
        const rating=link(c)?c.link||stats[c.code]?.[0]||1:1;
        if(rating>1)visit(next,[...group,c],points+rating);
      }
    };
    visit(0,[],0);
    return best;
  }
  private extra(c:Card){
    const id=c.code;
    const guard=guardTurnOneExtraSummon(id,this.s.turn);
    if(guard!==undefined)return guard;
    if(this.mem.taxed||this.fireOnly&&c.attribute!==4)return -300;
    const spare=this.field.filter(x=>face(x)&&this.cost(x,true)>0);
    const fire=spare.filter(x=>x.attribute===4);
    if(id===C.typhon)return this.monsters.length&&spare.length&&!this.field.some(x=>bosses.has(x.code))?40:-200;
    if(id===C.zealantis)return this.monsters.length&&has(this.field,C.raging)&&this.s.turn>1?74:-200;
    if(link(c)){
      if(!this.linkPlan(id,this.field))return -200;
      if(id===C.linkuriboh||id===C.almiraj)return 69;
    }else if(spare.filter(x=>x.level===c.level&&!link(x)).length<2)return -200;
    switch(id){
      case C.princess:return !this.mem.revived&&[...this.gy,...spare].some(x=>x.attribute===4)?111:-100;
      case C.arbitrator:return !this.hydrant||!this.available(C.hq)?107:88;
      case C.whale:case C.raging:return this.princess?108:72;
      case C.accesscode:return this.foes.length?117:60;
      case C.ip:{
        const extra=this.cards.filter(x=>!x.controller&&x.location===L.EXTRA);
        const sp=extra.length?has(extra,C.sp):this.deck.extra.includes(C.sp);
        return (this.s.turn===1||this.s.phase===256)&&sp&&!this.princess&&spare.length>=3?85:-100;
      }
      case C.sp:return this.foes.length&&spare.some(link)?120:!this.own&&this.monsters.length?78:-100;
      case C.hiita:return fire.length&&this.cards.some(x=>x.controller&&x.location===L.GY&&x.attribute===4)?101:52;
      case C.wolf:return 63;
      case C.unicorn:case C.dingirsu:case C.gorgon:return this.foes.length?91:-100;
      case C.phoenix:return this.foes.some(x=>x.location===L.SZ)?89:-100;
      case C.photon:case C.sargas:case C.vallon:return 87;
      case C.saryuja:return spare.length>=4?61:-100;
      default:return -100;
    }
  }
  private effect(c:Card,n:number){
    const id=c.code, mz=c.location===L.MZ, gy=c.location===L.GY;
    const active=this.monsters.some(live);
    const aceField=this.field.some(x=>face(x)&&isAce(x));
    const guarded=guardGenericEffectYn(id,n<0?0:id*16+n,{
      hasFoeFaceUpMonster:active,hasFoeAnyCard:!!this.foes.length,
      foeGyLength:this.cards.filter(x=>x.controller&&x.location===L.GY).length});
    if(guarded===false||!guardHandTrapPhase(id,this.own,this.s.phase,this.s.phase===512)||mz&&!live(c))return -300;
    if(this.princess&&oneOf(id,C.diabellstar,C.regulus,C.hallowed,C.superPoly,C.nibiru,C.linkuriboh))return -300;
    const tax=this.mem.taxed;
    const response=this.enemy||!this.own;
    const safeCost=[...this.hand,...this.field,...this.spells].some(x=>!x.controller&&x.code!==id&&this.cost(x)>0);
    switch(id){
      case C.turbulence:
        if(n===2)return this.foes.length?230:-300;
        if(mz||n===1)return !this.mem.setFour&&this.spells.filter(x=>x.sequence<5).length<5?400:-300;
        return this.needBoss?272:-100;
      case C.hydrant:return 300;
      case C.airLifter:return n===1?this.hand.some(x=>isAce(x)&&x.code!==id)?212:-100:310;
      case C.impulse:return mz&&n!==1?active?201:-100:tax&&this.own?-100:255;
      case C.emergency:
        if(gy)return this.needBoss&&this.available(C.turbulence)&&this.gy.filter(x=>isAce(x)||back.has(x.code)).length<=2?-100:141;
        if(this.field.some(x=>isAce(x)&&this.dodge(x)))return 500;
        if(!this.fodder.length)return -150;
        if(!this.own&&!this.enemy&&!this.battle&&this.hydrant)return -100;
        if(tax&&!this.needBoss)return -150;
        return this.needBoss||!this.hydrant?263:!this.own&&this.enemy?162:-100;
      case C.preventer:
        if(gy||n===2)return this.recoverable&&(!tax||!this.hydrant)?264:-100;
        if(mz||n===1)return this.field.some(x=>isAce(x)&&face(x)&&x.code!==id)&&
          this.monsters.some(x=>this.canFlip(x))&&(this.own||this.enemy||this.battle)?218:-100;
        return tax?-100:157;
      case C.hq:return c.location===L.SZ?148:this.available(C.hydrant)||has(this.hand,C.airLifter)?252:176;
      case C.alert:return this.hydrant||this.gy.some(isAce)?224:-100;
      case C.rescue:return tax&&(!this.needBoss||!has(this.gy,C.turbulence))?-100:
        this.gy.some(isAce)||this.hydrant&&this.cards.some(x=>x.controller&&x.location===L.GY)?238:-100;
      case C.contain:case C.extinguish:
        if(!aceField||!active||!this.own&&!this.enemy&&!this.battle)return -200;
        return (id===C.contain&&this.enemy?.location===L.MZ?295:id===C.extinguish?275:245)+(this.hydrant?12:0);
      case C.reinforce:return gy||this.battle||this.field.some(x=>this.threatened(x))?212:-100;
      case C.arbitrator:return n===1&&!this.foes.length?-100:248;
      case C.quick:return tax&&!mz?-100:205;
      case C.attacker:case C.engine:return tax&&!mz?-100:232;
      case C.princess:return gy?this.monsters.length?229:-100:tax&&!this.needBoss?-100:261;
      case C.wanted:return gy?135:242;
      case C.diabellstar:return mz?274:!tax&&safeCost?236:-100;
      case C.original:return gy?126:(!tax||!this.hydrant&&this.needBoss)&&
        [...this.field,...this.spells].some(x=>face(x)&&x.code!==id&&this.cost(x)>0)?265:-100;
      case C.oneForOne:return !tax&&!this.hydrant&&this.hand.some(x=>x.type&&x.type&1&&this.cost(x)>0)?237:-100;
      case C.bonfire:case C.rota:case C.smallWorld:return 247;
      case C.snakeAsh:case C.oak:return n===1?tax||!this.field.concat(this.spells).some(x=>face(x)&&x.code!==id&&this.cost(x)>0)?-100:168:273;
      case C.poplar:return tax&&c.location===L.HAND?-100:256;
      case C.flamberge:return gy?!tax?219:-100:n===1||active?225:-100;
      case C.deception:case C.hallowed:case C.mu:return tax?-100:186;
      case C.sp:return n===1?active&&response?205:-100:226;
      case C.ip:return !tax&&!this.fireOnly&&active&&this.field.some(x=>x.code!==id&&this.cost(x,true)>0)?189:-100;
      case C.ash:case C.belle:case C.ogre:case C.meister:case C.silvia:case C.photon:
        return this.mem.current?.controller===0?-200:response||this.p.opcode===16?286:-100;
      case C.regulus:return mz?this.enemy?278:-100:tax?-100:181;
      case C.imperm:return active&&(this.own||this.enemy||this.battle)?269:-100;
      case C.book:case C.vallon:return this.monsters.some(x=>this.canFlip(x))&&(this.own||this.enemy||this.battle)?195:-100;
      case C.maxx:case C.fuwalos:case C.droll:return 288;
      case C.nibiru:return this.monsters.length>this.field.length&&!this.field.some(x=>bosses.has(x.code))?276:-100;
      case C.extravagance:case C.prosperity:return 340;
      case C.superPoly:return this.monsters.length>=2&&safeCost?256:-100;
      case C.vision:return this.hand.some(x=>oneOf(x.code,C.emergency,C.alert,C.rescue,C.mst))?189:-100;
      case C.mst:case C.wagon:case C.phoenix:return this.foes.some(x=>x.location===L.SZ)?215:-100;
      case C.slayer:case C.controller:case C.knight:case C.typhon:return this.monsters.length?207:-100;
      case C.unicorn:case C.pegasus:case C.malong:case C.aggregator:return this.foes.length?210:-100;
      case C.linkuriboh:return gy&&!this.field.some(x=>x.level===1&&x.code!==C.hydrant)?-100:173;
      case C.almiraj:return gy||this.field.some(x=>this.threatened(x))?190:-100;
      case C.zealantis:return this.monsters.length&&!this.hydrant?194:-100;
      case C.hiita:case C.raging:case C.whale:return tax?-100:169;
      case C.accesscode:case C.wolf:case C.sargas:case C.garura:case C.dingirsu:
      case C.saryuja:case C.bear:case C.mudragon:return 167;
      default:return -100;
    }
  }


  private summon(c:Card){
    const guard=guardNormalSummon(c.code,c.level??0);
    if(guard!==undefined)return guard;
    switch(c.code){
      case C.airLifter:return 290;
      case C.hydrant:return this.hydrant?-100:280;
      case C.snakeAsh:case C.poplar:return this.mem.taxed?-100:234;
      case C.oak:return 183;
      case C.quick:return 179;
      case C.impulse:return this.monsters.length||this.available(C.emergency)?149:-100;
      default:return -200;
    }
  }
  private command():Decision {
    const {opcode:op,toBp,toM2,toEp}=this.p;
    const choices=[...(this.p.choices??[])];
    const addExit=(value:number,label:string)=>{
      if(!choices.some(x=>x.value===value))choices.push({value,label});
    };
    if(op===11&&toBp)addExit(6,'进入战斗阶段');
    if(op===10&&toM2)addExit(2,'进入主要阶段 2');
    if(op!==16&&toEp)addExit(op===11?7:3,'结束回合');
    if(op===16&&!this.p.forced)addExit(-1,'不连锁／继续');
    const action=(x:Choice)=>op===16?x.card?'发动':'不连锁／继续':
      x.label|| (op===11?['通常召唤','特殊召唤','改变表示形式','覆盖怪兽','覆盖魔法／陷阱','发动','进入战斗阶段','结束回合','洗切手牌']:
        ['发动','攻击','进入主要阶段 2','结束回合'])[x.value&0xffff];
    const score=(x:Choice)=>{
      const c=x.card;
      const a=action(x);
      if(!c){
        if(op===11&&x.value===6)return this.field.some(y=>(y.position??1)===1&&this.attack(y)>0)?12:-0.5;
        if(op===10&&x.value===2)return 6;
        return x.value===-1||x.value===(op===11?7:3)?0:-500;
      }
      const d=x.descriptionId||Number(x.card?.description);
      const n=Math.floor(d/16)===c.code?d%16:-1;
      switch(a){
        case '通常召唤':return this.summon(c);
        case '特殊召唤':return c.location===L.EXTRA?this.extra(c):this.effect(c,n);
        case '反转召唤':return 138;
        case '改变表示形式':return this.s.turn>1&&this.s.phase===4&&!!((c.position??0)&4)&&this.attack(c)>0?65:-100;
        case '发动':case '连锁发动':return this.effect(c,n);
        case '攻击':case '直接攻击':return this.attack(c);
        case '覆盖魔法／陷阱':
          if(has(this.spells,c.code)||this.needBoss&&this.spells.filter(y=>y.sequence<5).length>=1&&
            (this.available(C.turbulence)||this.available(C.emergency)))return -100;
          return back.has(c.code)||oneOf(c.code,C.imperm,C.mst,C.book,C.controller,C.superPoly,C.wanted,C.vision)?44:-100;
        default:return -300;
      }
    };
    const forced=choices.filter(x=>x.card?.forced);
    const best=ranked(forced.length?forced:choices,score)[0];
    if(!best)fail('empty native command menu');
    const x=best.item;
    this.mem.attacker=action(x).includes('攻击')?x.card??undefined:undefined;
    this.mem.intent=this.mem.attacker?0:x.card?.code??0;
    this.mem.source=this.mem.hint=0;
    if(action(x)==='通常召唤')this.mem.normal=true;
    return {answer:{value:x.value},code:x.card?.code,reason:action(x)};
  }
  private search(id:number){
    const missing=!this.available(id);
    const fuel=this.gy.filter(x=>isAce(x)||back.has(x.code)||x.code===C.hq).length;
    switch(id){
      case C.airLifter:return missing&&(!this.mem.normal||this.available(C.hq))?290:120;
      case C.hydrant:return !this.hydrant&&missing?283:60;
      case C.emergency:return missing&&(this.needBoss||!this.hydrant)?320:110;
      case C.hq:return missing?265:50;
      case C.turbulence:return this.needBoss&&missing&&(fuel>=2||this.mem.taxed)?310:90;
      case C.preventer:return missing&&fuel?249:145;
      case C.impulse:return missing?194:100;
      case C.rescue:return this.gy.some(isAce)?241:99;
      case C.alert:return this.hydrant?235:85;
      case C.original:return !this.hydrant&&missing?321:76;
      case C.poplar:return missing?268:110;
      case C.snakeAsh:return missing?239:100;
      case C.deception:case C.hallowed:case C.diabellstar:return 233;
      case C.quick:return 188;
      default:return missing?130:77;
    }
  }
  private revive(c:Card){
    if(this.princess&&c.attribute!==4)return -500;
    if(c.code===C.hydrant&&!this.hydrant)return 330;
    if(c.code===C.turbulence&&this.needBoss)return 310;
    if(c.code===C.preventer)return has(this.field,C.preventer)?126:260;
    if(c.code===C.airLifter)return 236;
    if(c.code===C.princess)return 218;
    return 100+(c.attack??0)/30;
  }
  private setScore(id:number){
    if(!back.has(id))return -500;
    const order=this.hydrant?[C.contain,C.extinguish,C.rescue,C.alert,C.emergency,C.reinforce]:
      [C.extinguish,C.contain,C.emergency,C.rescue,C.alert,C.reinforce];
    return 300-20*order.findIndex(x=>x===id)-(this.available(id)?125:0);
  }
  private selectScore(c:Card,material:boolean):number{
    const id=c.code,src=this.src,loc=c.location;
    if(src===C.ip&&loc===L.EXTRA)return this.extra(c);
    if(src===C.superPoly&&loc===L.EXTRA)return id===C.garura?240:170;
    if(material)return this.cost(c,true);
    if(src===C.rescue&&c.controller&&!this.hydrant)return -500;
    if(src===C.rescue||src===C.hiita&&loc===L.GY||src===C.whale&&loc===L.GY)return this.revive(c);
    if(c.controller){
      if(oneOf(src,C.preventer,C.book,C.vallon)&&!this.canFlip(c))return -500;
      if(src===C.contain&&!live(c))return -250;
      const responding=this.enemy&&same(this.enemy,c);
      return 400+publicFieldRemovalValue(c)+(responding?400:0)+(c.attack??0)/100;
    }
    if(src===C.sp)return guardBossCostScore(c,src,x=>bosses.has(x.code))??0;
    if(src===C.turbulence&&loc===L.DECK)return this.setScore(id);
    if(src===C.hq)return loc===L.BANISHED?310:back.has(id)?250:this.revive(c)*-1;
    if(oneOf(src,C.turbulence,C.preventer)&&loc===L.GY){
      if((src===C.preventer||this.available(C.preventer))&&!this.recoverable&&isAce(c)&&c.level!==8)
        return id===C.hydrant&&!this.hydrant?330:id===C.airLifter?310:270;
      return back.has(id)?id===C.emergency?213:250:id===C.hydrant||id===C.turbulence?38:123;
    }
    if(src===C.emergency){
      if(loc===L.GY)return this.setScore(id);
      if(loc!==L.DECK)return this.cost(c);
      if(id===C.turbulence&&this.needBoss&&this.own)return 390;
      if(id===C.hydrant&&!this.hydrant)return 370;
      if(id===C.preventer&&this.field.some(isAce))return 340;
      return this.revive(c);
    }
    if(src===C.impulse&&loc===L.DECK){
      if(!this.hydrant&&id===C.hydrant&&this.spells.some(x=>back.has(x.code)))return 420;
      if(id===C.preventer&&this.field.some(isAce)&&this.monsters.some(x=>this.canFlip(x)))return 410;
      if(id===C.attacker)return 398;
      if(id===C.engine)return 386;
      return this.revive(c);
    }
    if(src===C.arbitrator&&id===C.hq&&this.hydrant)return 350;
    if(src===C.preventer&&loc===L.BANISHED)return c.level===8?-500:this.revive(c);
    if(src===C.princess&&loc===L.GY)return this.revive(c);
    if(src===C.airLifter&&loc===L.HAND&&this.needBoss&&this.own&&id===C.turbulence)return 390;
    if(src===C.engine||src===C.oak||src===C.airLifter&&loc===L.HAND)return this.revive(c);
    if(src===C.original&&loc===L.GY)return id===C.poplar?190:100;
    if(src===C.original||src===C.oneForOne){
      if(loc===L.DECK||src===C.original&&loc===L.HAND||this.hint===509)return id===C.hydrant&&!this.hydrant?400:this.search(id);
      return this.cost(c);
    }
    if(src===C.smallWorld&&loc===L.DECK&&this.hint!==506){
      // A bridge and the desired starter must share exactly one printed property.
      const matches=(target:number)=>stats[id]&&stats[target]&&stats[id].slice(0,5).filter((v,i)=>v===stats[target][i]).length===1;
      return matches(C.airLifter)?300:matches(C.hydrant)?230:this.search(id);
    }
    if(src===C.diabellstar&&loc===L.DECK)return this.search(id);
    if(src===C.slayer&&loc===L.EXTRA)return id===C.knight&&this.monsters.length>1||id===C.wagon&&this.foes.length>this.monsters.length?300:
      oneOf(id,C.malong,C.aggregator)?280:100;
    if(src===C.prosperity&&loc===L.EXTRA)return this.deck.extra.filter(x=>x===id).length>1?210:oneOf(id,C.sp,C.ip,C.princess,C.arbitrator)?12:125;
    if(src===C.hallowed&&loc===L.EXTRA)return id===C.mu&&!this.hydrant?260:id===C.silvia?220:70;
    if(src===C.reinforce)return loc===L.GY?this.setScore(id):this.threatened(c)?5000:c.attack??0;
    if(src===C.wolf&&loc===L.GY)return id===C.ash?300:this.search(id);
    if(src===C.accesscode&&loc===L.GY)return c.link??stats[id]?.[0]??1;
    if(loc===L.DECK||this.hint===506||src===C.alert)return this.search(id);
    return this.cost(c);
  }


  private selection():NativeAnswer{
    const {opcode:op,cards=[],selected=[],min=1,max=min,finishable,cancelable}=this.p;
    if(min<0||max<0||op!==20&&min>max)fail('invalid selection bounds');
    const setting=(this.src===C.turbulence||!this.src&&op===26&&cards.some(c=>back.has(c.code)))&&cards.every(x=>x.location===L.DECK);
    const material=isMaterialSelectionPrompt(op,this.src,cards,new Set([C.turbulence,C.hq,C.emergency,C.prosperity]),new Set([C.superPoly]))&&
      (op===20||cards.some(c=>c.location===L.MZ));
    const attack=(this.mem.attacker||this.hint===549)&&op===15&&!this.src&&
      isBattleAttackTargetPrompt(this.own,this.battle,this.mem.chain.size,min,max,cards);
    const attacker=this.field.find(x=>this.mem.attacker&&same(x,this.mem.attacker))??this.mem.attacker;
    const score=(c:Card)=>attack&&attacker?publicBattleAttackValue(attacker,c,{cards:this.cards}):this.selectScore(c,material);
    if(op===20||op===23){
      const indices=op===20?solveWeightedTribute(cards,min,max,score):solveSelectSum(this.p,score);
      if(!indices){if(cancelable)return {cancel:true};fail('unsatisfiable tribute or sum')}
      return {indices};
    }
    if((material&&op===26||op===15&&this.src===C.ip&&this.own&&cards.every(c=>c.location===L.MZ))&&
      linkDestinations.has(this.src)&&!finishable){
      const plan=this.linkPlan(this.src,cards,selected);
      if(plan){
        if(op===15&&min===2)return {indices:plan.map(x=>cards.indexOf(x))};
        const next=ranked(plan.slice(selected.length),c=>this.cost(c,true))[0];
        if(next)return {indices:[cards.indexOf(next.item)]};
      }else if(cancelable)return {cancel:true};
    }
    const rows=ranked(cards,score);
    if(setting){
      const names=new Set(selected.map(x=>x.code));
      const limit=Math.min(4,5-this.spells.filter(x=>x.sequence<5).length,op===26?4:max);
      const indices:number[]=[];
      for(const r of rows){
        if(names.size>=limit)break;
        if(!back.has(r.item.code)||names.has(r.item.code))continue;
        names.add(r.item.code);indices.push(r.index);
        if(op===26)break;
      }
      if(indices.length>=(op===26?1:min))return {indices};
      if(finishable||cancelable)return {cancel:true};
      fail('no distinct Rescue-ACE set group');
    }
    if(op===26){
      if(finishable||cancelable&&(!rows.length||rows[0].score<0))return {cancel:true};
      if(!rows.length)fail('empty toggle');
      return {indices:[rows[0].index]};
    }
    if(cancelable&&(!rows.length||rows[0].score<0))return {cancel:true};
    const count=Math.max(min,Math.min(max,rows.filter(r=>r.score>0).length,
      this.src===C.hq?4:this.src===C.prosperity&&cards.every(c=>c.location===L.EXTRA)?6:
      cards.every(x=>x.controller===1)?max:1));
    if(count>rows.length)fail('insufficient selection candidates');
    if(this.src===C.ip&&rows[0]?.item.location===L.EXTRA)this.mem.intent=rows[0].item.code;
    return {indices:rows.slice(0,count).map(r=>r.index)};
  }
  answer():Decision{
    const {opcode:op,choices=[],cards=[],places=[],count=1}=this.p;
    if(oneOf(op,10,11,16))return this.command();
    const result=(answer:NativeAnswer,reason:string)=>({answer,reason,code:this.src});
    if(oneOf(op,15,20,23,26))return result(this.selection(),'选择目标、素材或费用');
    if(op===12||op===13){
      const c=this.p.card??this.cards.find(x=>!x.controller&&x.code===this.src)??{code:this.src,location:L.MZ,controller:0,sequence:0};
      const d=this.p.description??0;
      const n=Math.floor(d/16)===c.code?d%16:-1;
      const yes=op===13&&this.p.description===30?this.field.some(x=>this.attack(x)>0):this.effect(c,n)>0;
      if(yes)this.mem.intent=c.code;
      return result({value:yes?1:0},yes?'发动效果':'保留资源');
    }
    if(op===14||op===143||op===19||op===132){
      const defense=!this.own||this.s.turn===1||this.src===C.hydrant||this.s.phase>=256;
      const best=ranked(choices,x=>{
        if(op===19)return x.value===(defense?4:1)?3:x.value&5?2:1;
        if(op===132)return Number(x.value===2);
        const d=x.descriptionId||Number(x.label);
        if(this.src===C.oak)return Number(d===1152);
        if(this.src===C.controller)return Number(d===C.controller*16+1&&this.fodder.length>0);
        if(oneOf(this.src,C.prosperity,C.extravagance))return d===6||d===this.src*16+1?1:0;
        return 0;
      })[0];
      if(!best)fail('empty option menu');
      return result({value:best.item.value},'选择效果或表示形式');
    }
    if(op===18||op===24){
      const best=ranked(places,x=>x.location===L.SZ?
        this.foes.some(y=>y.location===L.SZ&&!face(y)&&y.sequence===4-x.sequence)?-1:1:
        x.sequence>=5?5:Math.abs(2-x.sequence));
      if(best.length<Math.max(1,count))fail('insufficient places');
      return result({indices:best.slice(0,Math.max(1,count)).map(x=>x.index)},'放置并避开对方盖卡列');
    }
    if(op===21||op===25)return result({indices:cards.map((_,i)=>i)},'保持顺序');
    if(op===22){
      let left=count;
      const counts=cards.map(x=>{const n=Math.min(left,x.available??0);left-=n;return n});
      if(left)fail('insufficient counters');
      return result({counts},'移除指示物');
    }
    if(op===140||op===141){
      if(count>choices.length)fail('insufficient flags');
      return result({indices:ranked(choices,x=>Number(op===141&&x.value===4)).slice(0,count).map(x=>x.index)},'宣言种族或属性');
    }
    return fail('unsupported native opcode '+op);
  }
}

export class RescueAcePilot {
  private readonly deck:RescueAceDeck;
  private readonly mem=new Memory();
  private decisions=0;
  private readonly variant:string;
  constructor(deck:RescueAceDeck,private readonly seat?:number){
    if(!deck||![deck.main,deck.extra,deck.side??[]].every(xs=>Array.isArray(xs)&&xs.every(x=>Number.isInteger(x)&&x>0)))fail('invalid deck');
    this.deck=artworkDeck(deck);
    this.variant=this.deck.main.includes(C.diabellstar)?'diabellstar':this.deck.main.includes(C.slayer)?'pure':
      this.deck.main.includes(C.superPoly)?'tcg':'meta';
  }
  answer(state:State,messages?:readonly NativeMessage[]):Decision|null{
    const p=state.prompt;
    const seat=this.seat??state.seat??p?.player??0;
    if(!oneOf(seat,0,1)||!oneOf(state.turnPlayer,0,1)||!Array.isArray(state.cards)||!Number.isInteger(state.turn))fail('invalid state');
    if(p?.retry||p?.player!==undefined&&p.player!==seat)fail('RETRY or wrong seat');
    this.mem.observe(state.turn,seat,messages);
    if(!p)return null;
    const view=artworkView({...state,prompt:p});
    const result=new Policy(view,view.prompt,this.mem,this.deck,seat).answer();
    this.decisions++;
    return result;
  }
  status(){
    return {program:'rescueace' as const,variant:this.variant,turn:Math.max(0,this.mem.turn),
      decisions:this.decisions,drawTax:this.mem.taxed,fireExtra:this.mem.fireExtra,setFour:this.mem.setFour};
  }
}
