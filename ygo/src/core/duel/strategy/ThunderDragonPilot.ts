import { sourceFieldSendable, sourceSelectionMax, sourceSelectionSum } from '../SourceSelection.ts';
import { GENERIC_HANDTRAPS, isBattleAttackTargetPrompt } from './SharedPilotGuardrails.ts';
import type { NativePrompt } from '../NativeDuelClient.ts';
import { planLinkMaterials, hasLinkSummonZone, type LinkMaterialRule } from './SharedLinkMaterials.ts';
import { spellcasterLinkRank, spellcasterLinkActivation, spellcasterLinkSelection } from './SharedSpellcasterLinks.ts';
import { CHAOS as C, chaosActivation, chaosSelection } from './SharedChaosEngine.ts';
import {
  spellProtectionScore,
  publicSpellSuppressed,
  spellProtectionTarget,
  barrierDeclaration,
  preSummonSpellPriority,
} from './SharedSpellTactics.ts';
import { artworkDeck, artworkView, artworkMessages } from './SharedArtwork.ts';
import {
  publicEffectSpecialSummons,
  publicEffectOnlyNegatesFieldTargets,
  publicEffectThreatensFieldTarget,
  sharedCounterRegistry,
  publicSelectionDetails,
  choosePublicCounter,
  publicChainNegationTargetValue,
  PublicNamedNegation,
  PublicConfirmedSelection,
  type PublicEffect,
  type PublicTarget,
} from './SharedPublicEffects.ts';
import {
  publicFieldRemovalValue,
  publicBattleAttackValue,
  publicBattlePosition,
  publicRequiredAttack,
} from './SharedOpponentEvaluation.ts';
import {
  HAND_TRAPS,
  DRAW_HAND_TRAPS,
  NAMED_COUNTERS,
  isDrawTax,
  standardHandTrapScore,
  namedStarterProtection,
  calledEffectTarget,
  calledRevivalTargetInstance,
  drawInterruptionCounterTarget,
  drawHandTrapScore,
  graveInterruptionScore,
  graveInterruptionTargetValue,
  additionalHandTrapScore,
  boardSpellScore,
  controlTrapScore,
  DD_CROW,
  BYSTIALS,
  utilityPlans,
  utilitySelection,
  expandFieldFirstSelection,
  type UtilityCard,
  type UtilityFrame,
} from './SharedUtilityPolicy.ts';

export const THUNDER_DRAGON = {
 thunder:31786629,roar:29596581,hawk:83107873,dark:56713174,matrix:20318029,lord:5206415,
 solar:44586426,lupine:92998610,fusion:95238394,colossus:15291624,titan:41685633,
 allure:1475311,sarc:75500286,buster:76218313,carrier:83152482,ip:65741786,sheep:50277355,
 verte:70369116,striker:73539069,linkuriboh:41999284,apo:4280258,avramax:21887175,
 goddess:98127546,dweller:21044178,access:86066372,unicorn:38342335,
 corridor:72090076,flag:19211362,keystone:44440058,duo:55591586,poly:24094653,greater:7614732,hundred:82045034,discharge:18444733,twin:54752875,storm:12081875,sp:29301450,typhon:93039339,curious:98095162,bls:49202162,zeroboros:66403530,beyond:21521304,
} as const;
const M = THUNDER_DRAGON;
const monsters=new Set<number>([M.thunder,M.roar,M.hawk,M.dark,M.matrix,M.lord,M.duo]);
const bosses=new Set<number>([M.colossus,M.titan,M.apo,M.avramax,M.goddess,C.harbinger,C.seals,M.sp]);
const starters=new Set<number>([M.solar,M.lupine,M.sarc,M.fusion,C.space,C.lubellion]);
type Card = UtilityCard & {
  overlays?: number[];
  level?: number;
  link?: number;
  linkMarker?: number;
  rank?: number;
  defense?: number;
  description?: number;
  direct?: boolean;
  parameter?: number;
  tribute?: number;
  available?: number;
};
type Choice = { value: number; label: string; card?: Card | null; descriptionId?: number; description?: number };
type Prompt = {
  opcode: number;
  player?: number;
  retry?: boolean;
  card?: Card;
  code?: number;
  description?: number;
  choices?: Choice[];
  cards?: Card[];
  selected?: Card[];
  mandatory?: Card[];
  target?: number;
  mode?: number;
  min?: number;
  max?: number;
  count?: number;
  forced?: boolean;
  finishable?: boolean;
  cancelable?: boolean;
  places?: PublicTarget[];
};
type State = { turn: number; turnPlayer: number; phase: number; lp: number[]; cards: Card[]; prompt?: Prompt };
type Message = { opcode: number; raw: string; index?: number };
type Answer = { value: number } | { indices: number[] } | { counts: number[] } | { cancel: true };
type Link = PublicEffect & { resolved?: boolean };
const slot = (a: UtilityCard, b: UtilityCard) =>
  a.controller === b.controller && a.location === b.location && a.sequence === b.sequence;
const face = (c: Card) => !!((c.position ?? 1) & 5);
const effect = (c: Card) =>
  c.description !== undefined && c.description >= c.code * 16 && c.description < c.code * 16 + 16
    ? c.description - c.code * 16
    : 0;

export class ThunderDragonPilot {
  private materialPlan: Card[] = [];
  private equips = new Map<string, PublicTarget>();
  private attackedBodies = new Set<string>();
  private copiedThunder?: number;
  private cursor = 0;
  private confirmed = new PublicConfirmedSelection();
  private used = new Set<string>();
  private enemyUsed = new Set<string>();
  private chains = new Map<number, Link>();
  private chainingLink?: number;
  private resolving?: number;
  private active?: Card;
  private hint = 0;
  private hintedCard?: number;
  private normalSummons = 0;
  private thunderHandUsed = false;
  private drawLocked = false;
  private ownTax = false;
  private readonly enemyTaxes = new Map<number, number>();
  private readonly arrivalOrigins = new Map<number, number>();
  private readonly summonOrigins = new Set<number>();
  private observedSpecials = 0;
  private givenDraws = 0;
  private readonly impermColumns = new Set<number>();
  private directAttackLocked = false;
  private named = new PublicNamedNegation();
  private announced?: number;
  private calledTarget?: PublicTarget & { code: number };
  private summonTarget?: number;
  private titanProcedure = false;
  private attacker?: Card;
  private pendingSummon?: Card;
  private recentSummon?: Card;
  private utilityQueue: string[] = [];
  private utilitySource?: number;
  readonly trace: any[] = [];
  constructor(readonly deck: { main: number[]; extra: number[] }) {
    this.deck = artworkDeck(deck);
  }
  status() {
    return { program: 'thunderdragon', stage: 'development', trace: this.trace };
  }
  private observe(messages: Message[], turn: number) {
    for (const m of messages.slice(this.cursor)) {
      const b = Uint8Array.from(m.raw.match(/../g) ?? [], x => parseInt(x, 16)),
        v = new DataView(b.buffer);
      this.confirmed.observe(m.opcode, b);
      const address = (offset: number) => `${b[offset]}:${b[offset + 1]}:${b[offset + 2]}`;
      if (m.opcode === 93 && b.length === 9)
        this.equips.set(address(1), { controller: b[5], location: b[6], sequence: b[7] });
      if (m.opcode === 95 && b.length === 5) this.equips.delete(address(1));
      if (m.opcode === 50 && b.length >= 13) {
        for (const [key, target] of this.equips)
          if (key === address(5) || `${target.controller}:${target.location}:${target.sequence}` === address(5))
            this.equips.delete(key);
      }

      if (m.opcode === 40) {
        this.hintedCard = undefined;
        this.titanProcedure = false;
        this.used.clear();
        this.enemyTaxes.clear();
        this.arrivalOrigins.clear();
        this.summonOrigins.clear();
        this.observedSpecials = 0;
        this.givenDraws = 0;
        this.impermColumns.clear();
        this.directAttackLocked = false;
        this.chainingLink = this.calledTarget = this.summonTarget = undefined;
        this.attacker = undefined;
        this.attackedBodies.clear();
        this.normalSummons = 0;
        this.thunderHandUsed = false;

        this.enemyUsed.clear();
        this.drawLocked = this.ownTax = false;
      }
      // The native zone hint is emitted only when a set Imperm actually applies its column effect.
      if (m.opcode === 2 && b.length >= 7 && b[1] === 11 && this.resolving !== undefined) {
        const link = this.chains.get(this.resolving);
        const column = link?.sequence ?? -1;
        if (link?.card === HAND_TRAPS.imperm && link.location === 8 && !link.disabled &&
            column >= 0 && column < 5 && (v.getUint32(3, true) === 1 << (8 + column) || link.owner === 1 && v.getUint32(3, true) === 1 << (24 + column)))
          this.impermColumns.add(link.owner === 0 ? column : 4 - column);
      }
      if (m.opcode === 2 && b.length >= 7 && b[1] === 3) this.hint = v.getUint32(3, true);
      if (m.opcode === 2 && b.length >= 7 && b[1] === 10) this.hintedCard = v.getUint32(3, true);
      if (m.opcode === 50 && b.length >= 13 && b[9] === 0 && b[10] === 4 && b[6] !== 4)
        this.arrivalOrigins.set(b[11], b[6] || 1);
      if ((m.opcode === 60 || m.opcode === 62) && b.length >= 9 && b[5] === 0) {
        const origin = this.arrivalOrigins.get(b[7]);
        this.arrivalOrigins.delete(b[7]);
        if (m.opcode === 62) {
          this.observedSpecials++;
          if (origin !== undefined) this.summonOrigins.add(origin);
        } else if (!this.drawLocked && (origin === 2 || origin === undefined)) {
          this.givenDraws += this.enemyTaxes.get(DRAW_HAND_TRAPS.purulia) ?? 0;
        }
      }
      if (m.opcode === 63 && this.observedSpecials) {
        if (!this.drawLocked) {
          this.givenDraws += (this.enemyTaxes.get(HAND_TRAPS.maxx) ?? 0) +
            (this.summonOrigins.has(1)||this.summonOrigins.has(64)?this.enemyTaxes.get(DRAW_HAND_TRAPS.fuwalos) ?? 0:0) +
            (this.summonOrigins.has(2)?this.enemyTaxes.get(DRAW_HAND_TRAPS.purulia) ?? 0:0) +
            (this.summonOrigins.has(16)||this.summonOrigins.has(32)?this.enemyTaxes.get(DRAW_HAND_TRAPS.nyalus) ?? 0:0);
        }
        this.summonOrigins.clear();
        this.observedSpecials = 0;
      }
      if ((m.opcode === 60 || m.opcode === 62) && b.length >= 9)
        this.pendingSummon = {
          code: v.getUint32(1, true) & 0x7fffffff,
          controller: b[5],
          location: b[6],
          sequence: b[7],
          position: b[8],
        };
      if (m.opcode === 60 && b[5] === 0) this.normalSummons++;
      if (m.opcode === 61 || m.opcode === 63) {
        if(m.opcode===63&&this.pendingSummon?.controller===0){
          this.used.add(`summoned:${this.pendingSummon.code}`);
          if(this.pendingSummon.code===M.titan)this.titanProcedure=false;
          if(this.pendingSummon.code===this.summonTarget)this.summonTarget=undefined;
        }
        this.recentSummon = this.pendingSummon;
        this.pendingSummon = undefined;
      }
      if (m.opcode === 70 && b.length >= 17) {
        this.hintedCard = undefined;
        const card = v.getUint32(1, true) & 0x7fffffff,
          description = v.getUint32(12, true),
          n = effect({ code: card, description, controller: b[9], location: b[6] });
        this.chainingLink = b[16];
        this.chains.set(b[16], {
          card,
          description,
          effect: n,
          owner: b[9],
          location: b[6],
          sequence: b[7],
          key: String(b[16]),
        });
        if (b[9] === 0) {
          this.used.add(`${card}:${n}`);
          this.used.add(`${card}:${n}:${b[6]}`);
          if (b[6] === 2 && [M.thunder, M.roar, M.hawk, M.dark, M.matrix].includes(card as never)) this.thunderHandUsed = true;
        } else this.enemyUsed.add(`${card}:${n}:${b[6]}`);
      }
      if (m.opcode === 71) this.chainingLink = undefined;
      if (m.opcode === 83 && this.resolving === undefined && this.chainingLink !== undefined) {
        const link = this.chains.get(this.chainingLink);
        if (link) {
          link.targets ??= [];
          for (let i = 2; i + 3 < b.length; i += 4)
            { const next: PublicTarget = { controller: b[i], location: b[i + 1], sequence: b[i + 2] }; if (!(link.targets as PublicTarget[]).some(t => t.controller === next.controller && t.location === next.location && t.sequence === next.sequence)) (link.targets as PublicTarget[]).push(next); }
        }
      }
      if (m.opcode === 72) { this.resolving = b[1]; this.chainingLink = undefined; }
      if (m.opcode === 75 || m.opcode === 76) {
        const link = this.chains.get(b[1]);
        if (link) link.disabled = true;
      }
      if (m.opcode === 50 && b.length >= 13 && b[10] === 32 && b[12] & 5) {
        const link = this.resolving === undefined ? undefined : this.chains.get(this.resolving);
        if (link && !link.disabled) this.named.observeBanish(link.card, v.getUint32(1, true) & 0x7fffffff, b[6], turn);
      }
      if (m.opcode === 73) {
        const link = this.chains.get(b[1]);
        if (link && !link.disabled) {
          if (link.owner === 0 && link.card === M.sp && link.effect === 0) this.directAttackLocked = true;
          if (link.card === DRAW_HAND_TRAPS.droll) this.drawLocked = true;
          if (isDrawTax(link.card)) {
            if (link.owner === 0) this.ownTax = true;
            else this.enemyTaxes.set(link.card, (this.enemyTaxes.get(link.card) ?? 0) + 1);
          }
        }
        if (link) link.resolved = true;
        this.resolving = undefined;
      }
      if (m.opcode === 74) {
        this.summonOrigins.clear();
        this.observedSpecials = 0;
        this.titanProcedure = false;
        this.hintedCard = undefined;
        this.chains.clear();
        this.chainingLink = this.calledTarget = undefined;
        this.resolving = undefined;
        this.active = undefined;

        this.copiedThunder = undefined;
        this.announced = undefined;
        this.utilityQueue = [];
        this.utilitySource = undefined;

      }
    }
    this.cursor = messages.length;
  }
  answer(state: State, messages: Message[]): { answer: Answer; reason: string } | undefined {
    state = artworkView(state);
    messages = artworkMessages(messages);
    this.observe(messages, state.turn);
    const p = state.prompt;
    if (!p || (p.player !== undefined && p.player !== 0) || p.retry) return;
    const own = state.cards.filter(c => c.controller === 0),
      enemy = state.cards.filter(c => c.controller === 1);
    const field = own.filter(c => c.location === 4 && face(c)),
      hand = own.filter(c => c.location === 2),
      grave = own.filter(c => c.location === 16),
      enemies = enemy.filter(c => c.location === 4);
    const has = (id: number, loc: number) => own.some(c => c.code === id && c.location === loc),
      used = (id: number, n = 0) => this.used.has(`${id}:${n}`);
    const detail = (c: Card) => publicSelectionDetails(this.confirmed.card(c), state.cards);
    const chain = [...this.chains.values()],
      last = chain.at(-1),
      opposing = last?.owner === 1 && !last.disabled && !last.resolved ? last : undefined;
    const resolving = this.resolving === undefined ? undefined : this.chains.get(this.resolving);
    const source = resolving?.owner === 0 ? resolving.card :
      p.opcode===15&&state.phase===512&&this.hint===506&&this.hintedCard===C.magnamhut?C.magnamhut:this.active?.code??p.code;
    const plannedSpecialSummons = true;
    const frame: UtilityFrame = {...state,used:this.used,enemyUsed:this.enemyUsed,chains:chain,plannedSpecialSummons};
    const ours=state.turnPlayer===0, normalSpent=this.normalSummons>=1;
    const terminal=field.some(c=>bosses.has(c.code));
    const drawsFor = (location: number) => {
      const tax = location === 2 ? DRAW_HAND_TRAPS.purulia :
        location === 16 || location === 32 ? DRAW_HAND_TRAPS.nyalus : DRAW_HAND_TRAPS.fuwalos;
      return this.drawLocked ? 0 : (this.enemyTaxes.get(HAND_TRAPS.maxx) ?? 0) + (this.enemyTaxes.get(tax) ?? 0);
    };
    const normalDraws = this.drawLocked ? 0 : this.enemyTaxes.get(DRAW_HAND_TRAPS.purulia) ?? 0;
    const hasLiveTerminal = field.some(c => bosses.has(c.code) && !((c.status ?? 0) & 1));
    const canSummon = (locations: readonly number[], urgent = false) => {
      const draws = locations.reduce((sum, location) => sum + drawsFor(location), 0);
      return !draws || urgent || !hasLiveTerminal && draws <= 1 && this.givenDraws + draws <= 2;
    };
    const canExtend = canSummon([64]);
    const searchLocked=this.drawLocked||enemies.some(x=>face(x)&&!((x.status??0)&1)&&[M.colossus,71564252].includes(x.code as never));
    const extraLocked=enemy.some(x=>x.location===8&&face(x)&&!((x.status??0)&1)&&x.code===M.buster);
    const carrierHost=field.find(x=>x.code===M.colossus)??field.filter(x=>x.attribute===32&&(x.attack??0)>=2400).sort((a,b)=>(b.attack??0)-(a.attack??0))[0];
    const utilityContext={banishValue:(c:UtilityCard)=>banish(c),drawLocked:this.drawLocked,allowProactiveNegation:p.opcode!==16,graveDependent:true,protectedCards:bosses};
    const spent=(id:number)=>used(id,0)||used(id,1);
    const remove=(c:Card)=>c.controller!==1?-1000:publicFieldRemovalValue(c,this.enemyUsed,{...frame,mode:'destroy'});
    const handValue=(c:Card)=>hand.filter(x=>x.code===c.code).length>1?20:starters.has(c.code)?170:monsters.has(c.code)?100:80;
    const banish=(c:UtilityCard):number=>!spent(c.code)&&c.code===M.roar?1800:!spent(c.code)&&c.code===M.dark?1700:
      !spent(c.code)&&c.code===M.matrix?1300:!spent(c.code)&&c.code===M.hawk?900:
      c.code===C.lubellion?(field.some(x=>BYSTIALS.includes(x.code))?-3000:-600):c.code===M.fusion?-1000:bosses.has(c.code)?-800:200;
    const search=(c:Card):number=>{
      const id=c.code;
      if(id===M.hawk&&!spent(id)&&!has(id,2)&&own.some(x=>[16,32].includes(x.location)&&monsters.has(x.code)&&x.code!==id))return 1800;
      if(id===M.fusion&&!has(id,2)&&!used(id))return 1700;
      if(id===M.solar&&!normalSpent&&!has(id,2))return 1600;
      if(id===M.dark&&!spent(id)&&!has(id,2))return 1300;
      if(id===M.roar&&!spent(id)&&!has(id,2))return 1200;
      if(id===M.matrix&&!has(id,2))return 1100;
      return 500-(has(id,2)?300:0);
    };
    const revival=(c:UtilityCard):number=>c.code===M.titan?3000:c.code===M.colossus?2800:
      c.code===M.solar&&!used(c.code)?1900:c.code===M.roar&&!spent(c.code)?1800:
      c.code===M.dark&&!spent(c.code)?1700:c.code===M.matrix&&!spent(c.code)?1300:(c.attack??0)/10;
    const chaosPlan={drawLocked:this.drawLocked,allowSpecialSummons:canExtend,ownBanishValue:banish,revivalValue:revival,
      discardValue:(c:UtilityCard)=>c.code===M.hawk?-1500:c.code===M.roar?(has(M.hawk,2)?1500:1400):
        hand.filter(x=>x.code===c.code).length>1?800:c.code===M.dark?1300:c.code===M.buster?600:-handValue(c)};
    const protectionCost = (c: Card) => {
      // Face-up banished Thunder monsters can still feed Thunder Dragon Fusion.
      // Preserve the Fusion Spell itself and names earmarked for a revival.
      const plannedRevival = c.code === M.roar && has(M.hawk,2) && !spent(M.hawk) ||
        c.code === M.colossus && has(M.sheep,4) && !used(M.sheep);
      return banish(c) - (c.code === M.fusion || c.code === M.lord || plannedRevival ? 1200 : 0);
    };
    const lordTarget = (c: Card) => !isThunder(c) || ((c.status ?? 0) & 1) ? -1 :
      c.code === M.colossus ? 180 : c.code === M.titan ? 170 : c.code === M.storm ? 120 : 35;
    const copyValue = (c: Card) => {
      const available = (x: Card) => x.code!==c.code||x!==c&&x.sequence!==undefined&&!slot(x,c);
      if (c.code === M.thunder) return searchLocked ? 0 : own.filter(x=>x.code===M.thunder&&x.location===1).length * 105;
      if (c.code === M.hawk) {
        if (!canSummon([16])) return 0;
        return Math.max(0, ...own.filter(x=>available(x)&&[16,32].includes(x.location)&&
          monsters.has(x.code)&&x.code!==M.hawk&&(x.location===16||face(x))).map(x=>revival(x)/12));
      }
      if (c.code === M.roar) return searchLocked ? 0 : Math.max(0,...own.filter(x=>available(x)&&[16,32].includes(x.location)&&
        x.code!==M.roar&&(monsters.has(x.code)||x.code===M.fusion)).map(x=>search(x)/12));
      if (c.code === M.dark) return !searchLocked&&has(M.dark,1)?95:0;
      if (c.code === M.matrix) return field.some(x=>isThunder(x)&&x.code!==M.storm)?30:0;
      return 0;
    };
    const ownEquipped=(c:Card)=>[...this.equips.values()].some(t=>slot(t as Card,c));
    const druisSendLive=field.some(x=>x.code===C.druiswurm&&!bosses.has(x.code)&&!ownEquipped(x))&&!used(C.druiswurm,1)&&enemies.some(x=>face(x)&&((x.type??0)&0x4802040)!==0&&publicFieldRemovalValue(x,this.enemyUsed,{...frame,mode:'send'})>=85);
    const expend=(c:Card):number=>c.controller===1?2000+remove(c):bosses.has(c.code)||ownEquipped(c)?-3000:
      c.code===M.carrier||c.code===M.lord?-2500:(c.type??0)&0x4000?2200:
      c.code===C.druiswurm&&druisSendLive?2400:
      c.code===C.atum&&used(C.atum)?2300:
      c.code===M.sheep&&used(M.sheep,0)?2100:
      [C.white,C.black].includes(c.code as never)&&!used(c.code)?1900:
      monsters.has(c.code)?banish(c)+1000:500;
    const spare=field.filter(c=>!bosses.has(c.code)&&c.code!==M.carrier&&c.code!==M.lord&&!ownEquipped(c));
    const linkPlan=(id:number):Card[]|undefined=>{
      const base:LinkMaterialRule={rating:own.find(x=>x.code===id)?.link??2,min:2};
      if(id===M.carrier)Object.assign(base,{rating:2,max:2,group:(xs:Card[])=>xs[0].race===xs[1].race||xs[0].attribute===xs[1].attribute});
      if(id===M.sheep)Object.assign(base,{rating:2,max:2,differentNames:true});
      if(id===M.ip)Object.assign(base,{rating:2,max:2,eligible:(x:Card)=>!((x.type??0)&0x4000000)});
      if(id===M.apo)Object.assign(base,{rating:4,differentNames:true,eligible:(x:Card)=>!((x.type??0)&0x4000)});
      if(id===M.avramax)Object.assign(base,{rating:4,eligible:(x:Card)=>!!((x.type??0)&0x4802040)});
      if([M.access,M.unicorn,M.sp,M.verte].includes(id as never))Object.assign(base,{rating:id===M.access?4:id===M.unicorn?3:2,eligible:(x:Card)=>!!((x.type??0)&32)});
      if(id===M.unicorn)base.differentNames=true;
      if(id===M.linkuriboh)Object.assign(base,{rating:1,min:1,max:1,eligible:(x:Card)=>x.level===1});
      if(id===M.striker)Object.assign(base,{rating:1,min:1,max:1,eligible:(x:Card)=>x.race===8192&&(x.level??0)<=4});
      if([C.seals,C.romulus].includes(id as never))base.eligible=x=>x.race===8192;
      if(id===M.storm)Object.assign(base,{rating:4,eligible:(x:Card)=>isThunder(x)});
      if(id===M.bls)Object.assign(base,{rating:3,min:3,max:3,differentNames:true});
      if(id===M.goddess)Object.assign(base,{rating:5,min:4,max:5,eligible:(x:Card)=>!!((x.type??0)&32),group:(xs:Card[])=>xs.filter(x=>x.controller===1).length===1});
      const group=base.group;
      base.group=xs=>(!group||group(xs))&&hasLinkSummonZone(state.cards,xs);
      const pool=id===M.goddess?[...spare,...enemies]:id===M.carrier&&carrierHost?spare.filter(x=>!slot(x,carrierHost)):spare;
      if (id === M.bls) {
        const baseGroup = base.group;
        const protectedPlan = planLinkMaterials(pool, {...base, group: (xs:readonly Card[]) =>
          !!baseGroup?.(xs) && xs.some(x => (x.level ?? 0) >= 7)}, expend);
        if (protectedPlan) return protectedPlan;
      }
      return planLinkMaterials(pool,base,expend);
    };
    const isThunder = (c:Card) => c.race===4096||monsters.has(c.code)||[M.solar,M.colossus,M.twin].some(id=>id===c.code);
    const titanHand = (c:Card) => c.controller===0&&c.location===2&&isThunder(c);
    const titanField = (c:Card) => c.controller===0&&c.location===4&&c.code!==M.titan&&isThunder(c)&&
      (Boolean((c.type??0)&64)||c.code===M.colossus||c.code===M.twin);
    const healthyColossus = (c:Card) => c.code===M.colossus&&!((c.status??0)&1);
    const titanCostScore = (c:Card) => c.location===2?banish(c):healthyColossus(c)?-3000:0;
    const titanProcedureScore = () => {
      if(extraLocked||has(M.titan,4))return -1;
      const fusions=field.filter(titanField),fuel=hand.filter(titanHand);
      if(!fusions.length||!fuel.length)return -1;
      const canBreakBoard=enemy.some(c=>[4,8].includes(c.location)&&remove(c)>=90)&&
        fuel.some(cost=>hand.some(c=>c!==cost&&monsters.has(c.code)&&!spent(c.code)&&c.code!==M.duo&&c.code!==M.lord));
      const roarReplacesBody=fuel.some(c=>c.code===M.roar&&!spent(c.code))&&
        own.some(c=>c.location===1&&monsters.has(c.code)&&c.code!==M.roar);
      const expendableFusion=fusions.some(c=>!healthyColossus(c))||fusions.filter(healthyColossus).length>1;
      return canBreakBoard?365:expendableFusion||roarReplacesBody?305:-1;
    };
    // Allocate one attack per body, clearing defenders before counting any direct damage.
    const damageBudget = (attackers: Card[], defenders: Card[]): number => {
      const memo = new Map<string,number>();
      const allocate = (remainingAttackers:Card[],remainingDefenders:Card[]):number => {
        if (!remainingDefenders.length) return this.directAttackLocked ? 0 :
          remainingAttackers.reduce((sum,c)=>sum+(c.attack??0),0);
        const key=`${remainingAttackers.map(c=>attackers.indexOf(c)).join(',')}:${remainingDefenders.map(c=>defenders.indexOf(c)).join(',')}`;
        const cached=memo.get(key);
        if(cached!==undefined)return cached;
        let damage=0;
        for(const a of remainingAttackers)for(const b of remainingDefenders){
          if(!face(b)||b.code===47172959&&!((b.status??0)&1)||publicBattleAttackValue(a,b,battleContext)<=0)continue;
          const hit=((b.position??1)&1)?Math.max(0,(a.attack??0)-(b.attack??0)):0;
          damage=Math.max(damage,hit+allocate(remainingAttackers.filter(c=>c!==a),remainingDefenders.filter(c=>c!==b)));
        }
        memo.set(key,damage);
        return damage;
      };
      return allocate(attackers,defenders);
    };
    const beyondPlan = () => {
      const materials = spare.filter(c=>c.level===6);
      const zeroed = enemies.map(c=>face(c)?{...c,attack:0}:c);
      let best: {cards:Card[];damage:number} | undefined;
      for (const [i,a] of materials.entries()) for (const b of materials.slice(i+1)) {
        const attacker = {code:M.beyond,controller:0,location:4,attack:3000,position:1};
        const damage = damageBudget([attacker,...readyAttackers.filter(x=>x!==a&&x!==b)],zeroed);
        if (!best || damage>best.damage) best={cards:[a,b],damage};
      }
      return best;
    };
    const rank=(c:Card):number=>{
      const id=c.code;
      const carrierLock=id===M.carrier&&!has(id,4)&&has(M.colossus,4)&&spare.length>=2&&own.some(x=>[1,2].includes(x.location)&&x.code===M.buster);
      if (id === M.beyond) {
        const plan = beyondPlan();
        if (!plan || !ours || state.turn <= 1 || state.phase !== 4) return -1;
        if (plan.damage >= state.lp[1]) return 610;
        return canSummon([64],enemies.some(x=>(x.attack??0)>=state.lp[0])) &&
          enemies.some(x=>face(x)&&((x.position??1)&1)&&(x.attack??0)>=3000)?250:-1;
      }
      const extraSummons = id === C.atum || id === M.sheep && spare.some(x=>x.code===M.roar&&!spent(x.code)) ? [64,1] :
        id === M.verte ? [64,64] : [64];
      if(!canSummon(extraSummons)&&!carrierLock)return -1;
      if(((c.type??0)&0x4000000)&&!linkPlan(id))return -1;
      if(id===C.atum)return !has(id,4)&&spare.filter(x=>x.level===6&&x.race===8192).length>=2&&!has(C.lubellion,4)?260:-1;
      if(id===C.romulus)return !has(id,4)&&!has(C.ravine,2)&&!has(C.ravine,8)&&spare.filter(x=>x.race===8192).length>=2?265:-1;
      if(id===C.seals)return !has(id,4)&&spare.filter(x=>x.race===8192).length>=2?230:-1;
      if(id===C.vampire||id===C.harbinger)return !has(id,4)&&spare.filter(x=>x.level===8).length>=2?(id===C.harbinger?240:235):-1;
      if(id===M.typhon)return enemies.some(x=>(x.attack??0)>=3000)&&!terminal?190:-1;
      if(id===M.sp)return !has(id,4)&&!!linkPlan(id)&&enemy.some(x=>[4,8,16].includes(x.location))?250:-1;
      if(id===M.curious)return !has(id,4)&&!has(M.colossus,4)&&spare.length>=3?240:-1;
      if(id===M.bls){
        const materials=linkPlan(id);
        return !has(id,4)&&materials ? materials.some(x=>(x.level??0)>=7)?275:state.turn>1?235:-1 : -1;
      }
      if(id===M.zeroboros)return enemies.length>=3&&!terminal&&spare.reduce((n,x)=>n+Math.max(1,x.link??0),0)>=4?245:-1;
      if(id===M.storm)return !has(id,4)&&spare.filter(x=>x.race===4096).reduce((n,x)=>n+Math.max(1,x.link??0),0)>=4?230:-1;
      if(id===M.colossus)return !has(id,4)?355:-1;
      if(id===M.titan)return titanProcedureScore();
      if(id===M.carrier)return !has(id,4)&&!!carrierHost&&spare.length>=2&&own.some(x=>[1,2].includes(x.location)&&x.code===M.buster)?270:-1;
      if(id===M.linkuriboh)return field.some(x=>x.code===M.matrix&&!spent(x.code))?255:-1;
      if(id===M.striker)return field.some(x=>[C.white,C.black].includes(x.code as never)&&!used(x.code))?335:-1;
      if(id===M.sheep){
        const canTriggerDark=!searchLocked&&spare.some(x=>x.code===M.dark&&!spent(x.code));
        const canTriggerRoar=spare.some(x=>x.code===M.roar&&!spent(x.code));
        const canTriggerMatrix=!searchLocked&&spare.some(x=>x.code===M.matrix&&!spent(x.code));
        const strikerBlockingEmz=spare.some(x=>x.code===M.striker&&(x.sequence??0)>=5)&&spare.length>=3;
        return !has(id,4)&&spare.length>=2&&(canTriggerDark||canTriggerRoar||druisSendLive)?310:
          !has(id,4)&&spare.length>=2&&(canTriggerMatrix||strikerBlockingEmz)?245:-1;
      }
      if(id===M.verte){
        if(!has(M.fusion,2)&&has(M.fusion,1)&&spare.length>=2){
          if(!has(M.titan,4)&&own.filter(x=>[4,16,32].includes(x.location)&&monsters.has(x.code)).length>=3)return 230;
          if(!has(M.colossus,4)&&has(M.colossus,64)&&own.some(x=>[4,16,32].includes(x.location)&&x.code===M.thunder)&&own.filter(x=>[4,16,32].includes(x.location)&&x.race===4096).length>=2)return 215;
        }
        return -1;
      }
      if(id===M.unicorn&&hand.length&&enemies.some(x=>publicFieldRemovalValue(x,this.enemyUsed,{...frame,mode:'return'})>=100&&remove(x)<=0))return 315;
      if(id===M.ip)return !has(id,4)&&(druisSendLive||(field.length>=3&&!this.enemyTaxes.size))&&spare.filter(x=>!((x.type??0)&0x4000000)).length>=2?220:-1;
      if(id===M.apo)return !has(id,4)&&spare.length>=2?260:-1;
      if(id===M.avramax)return !has(id,4)&&spare.filter(x=>((x.type??0)&0x4802040)!==0).length>=2?230:-1;
      if(id===M.goddess)return enemies.some(x=>(x.attack??0)>=3000)&&spare.length>=3?260:-1;
      if(id===M.dweller)return !has(id,4)&&spare.filter(x=>x.level===4).length>=2?220:-1;
      const linkPoints=spare.reduce((sum,x)=>sum+Math.max(1,x.link??0),0);
      if((c.link??0)>linkPoints)return -1;
      const link=spellcasterLinkRank(c,source===M.ip?{...frame,turnPlayer:0}:frame,new Set());
      if(link!==undefined)return spare.length>=2?link:-1;
      return -1;
    };
    const counter = (c: Card, mode: 'monster_chain' | 'spell_trap_chain' | 'effect_chain', cost = 1) =>
      choosePublicCounter(
        chain,
        [
          {
            id: 'thunderdragon-counter',
            card: c.code,
            value: 290,
            source: { controller: c.controller, location: c.location, sequence: c.sequence ?? 0 },
            capability: {
              mode,
              negation: 'activation',
              cost,
              flexibility: mode === 'effect_chain' ? 3 : 1,
              minimumPriority: 75,
            },
          },
        ],
        frame,
      ).action === 'counter'
        ? 290
        : -1;
    const titanBudget=()=>enemy.filter(x=>[4,8].includes(x.location)&&remove(x)>0).length-chain.filter(e=>e.owner===0&&e.card===M.titan&&!e.resolved&&!e.disabled).length;
    const activation = (raw: Card): number => {
      const c = detail(raw),
        id = c.code,
        n = effect(raw);
      if ((c.status ?? 0) & 1 || this.named.active(id, state.turn) || publicSpellSuppressed(c, frame)) return -1;
      const identity = {card:id,effect:n,description:raw.description,location:c.location===2&&((c.type??0)&6)?8:c.location,owner:0,key:'offered'};
      const tags = sharedCounterRegistry.effects.find(e=>e.card===id&&e.effect===n&&(!e.locations||e.locations.includes(identity.location)))?.tags ?? [];
      const knownSources = tags.flatMap(tag=>tag==='hand_special'?[2]:tag==='grave_special'?[16]:tag==='banished_special'?[32]:
        tag==='deck_special'?[1]:tag==='extra_special'||tag==='fusion_summon'?[64]:[]);
      const summonSources = id===M.hawk&&c.location===2?[16]:id===M.roar&&c.location!==2?[1]:
        id===M.lupine||id===M.beyond&&n===0||id===M.lord?[]:
        [M.fusion,M.poly,M.greater,M.verte].includes(id as never)&&c.location!==16?[64]:
        BYSTIALS.includes(id)&&c.location===2?[2]:id===C.creator?[32]:id===C.atum?[1]:id===C.vampire||id===C.regained&&c.location===8&&n===1?[16]:id===C.diabolos&&n===0?[c.location]:knownSources.length?knownSources:
        publicEffectSpecialSummons(identity)?[64]:[];
      const bystialStopsEffect = BYSTIALS.includes(id)&&opposing?.location===16&&
        (graveInterruptionScore(c,frame)??0)>0;
      const summonAllowed = canSummon(summonSources, bystialStopsEffect);
      if (!summonAllowed) return -1;
      if (c.location === 8 && c.sequence !== undefined && this.impermColumns.has(c.sequence)) return -1;
      const isHandNonFieldST = c.location === 2 &&
        ((((c.type ?? 0) & 6) !== 0 && !((c.type ?? 0) & 0x80000)) ||
          [M.fusion, M.allure, M.sarc, M.poly, M.greater, M.hundred, M.discharge, C.space, C.melody, C.regained,
            NAMED_COUNTERS.called, NAMED_COUNTERS.crossout].includes(id as never));
      if (isHandNonFieldST && this.impermColumns.size > 0) {
        const occupied = new Set(own.filter(x => x.location === 8 && (x.sequence ?? 0) < 5).map(x => x.sequence));
        if (![0, 1, 2, 3, 4].some(seq => !occupied.has(seq) && !this.impermColumns.has(seq))) return -1;
      }
      const named =
        namedStarterProtection(c, frame, starters) ??
        drawInterruptionCounterTarget(c, frame) ??
        calledRevivalTargetInstance(c, frame)?.code ??
        calledEffectTarget(c, frame);
      if (named !== undefined) {
        this.announced = named;
        const revInst = id === NAMED_COUNTERS.called ? calledRevivalTargetInstance(c, frame) : undefined;
        this.calledTarget = revInst?.code === named ? revInst : undefined;
        return 330;
      }
      const spellcaster = spellcasterLinkActivation(c, n, frame, this.drawLocked);
      if (spellcaster !== undefined) return spellcaster;
      const chaos=chaosActivation(c,n,frame,{...chaosPlan,allowSpecialSummons:summonAllowed});
      if(chaos!==undefined)return chaos;
      if(id===NAMED_COUNTERS.called||id===NAMED_COUNTERS.crossout)return -1;
      if(id===M.thunder)return this.drawLocked?-1:hand.filter(x=>x.code===id).length>=2&&terminal?210:320;
      if(id===M.sarc)return 350;
      if(id===M.poly||id===M.greater){
        const polyPool=[...hand,...spare];
        const canTitan=has(M.titan,64)&&polyPool.filter(x=>monsters.has(x.code)).length>=3;
        const canColossus=!has(M.colossus,4)&&has(M.colossus,64)&&polyPool.some(x=>x.code===M.thunder)&&polyPool.filter(x=>x.race===4096).length>=2;
        const canTwin=!has(M.titan,4)&&has(M.twin,64)&&polyPool.filter(x=>x.code===M.thunder).length>=2;
        return canTitan||canColossus||canTwin?285:-1;
      }
      if(id===M.hundred)return grave.some(x=>x.race===4096)?280:-1;
      if(id===M.discharge)return c.location===2||!face(c)?320:enemy.some(x=>x.location===8)?290:-1;
      if(id===M.duo)return n===2&&this.drawLocked?-1:270;
      if(id===M.storm){
        if(raw.description===96){
          const protectedThunder = field.filter(isThunder).filter(x=>opposing?.targets?.some(t=>slot(t as Card,x)) ||
            !opposing && (state.phase&0x78)!==0 || opposing && !opposing.targets?.length);
          const best = Math.max(0,...protectedThunder.map(lordTarget));
          const costs = grave.map(protectionCost).sort((a,b)=>b-a).slice(0,3);
          return costs.length===3&&best>0&&(best>=120||costs.filter(v=>v>=900).length>=2)?315:-1;
        }
        return own.some(x=>[16,32].includes(x.location)&&copyValue(x)>0)?292:-1;
      }
      if(id===C.harbinger)return n===0?counter(c,'spell_trap_chain',0):290;
      if(id===M.typhon)return enemies.length?300:-1;
      if(id===M.sp){
        if(n===1)return opposing&&enemies.some(face)?290:-1;
        if(ours&&state.turn>1&&state.phase===4&&damageBudget(readyAttackers,enemies)>=state.lp[1])return -1;
        return enemy.some(x=>[4,8,16].includes(x.location))?290:-1;
      }
      if([M.curious,M.bls,M.zeroboros,M.beyond].includes(id as never))return 280;
      if(id===M.allure)return !this.drawLocked&&hand.some(x=>x.attribute===32)?340:-1;
      if(id===M.solar)return n===2?-1:330;
      if(id===M.lupine)return 330;
      if(id===M.roar){
        if(c.location!==2)return 330;
        return own.some(x=>[16,32].includes(x.location)&&x.code!==id&&(monsters.has(x.code)||x.code===M.fusion))?275:-1;
      }
      if(id===M.hawk)return c.location===2?340:hand.some(x=>handValue(x)<90)?260:-1;
      if(id===M.dark){
        if(c.location!==2)return searchLocked?-1:330;
        if(searchLocked)return -1;
        if(has(M.titan,4))return titanBudget()>0?340:-1;
        if(!ours)return 210;
        if(p.opcode===16&&last?.owner===0)return -1;
        if(![4,256].includes(state.phase))return -1;
        const banisher=hand.some(x=>[M.lupine,M.allure,C.space].includes(x.code as never));
        return !banisher?210:-1;
      }
      if(id===M.matrix){
        if(c.location!==2)return searchLocked?-1:330;
        return has(M.titan,4)&&titanBudget()>0?340:
          ours&&!extraLocked&&!has(M.colossus,4)&&field.some(x=>x.race===4096)?240:-1;
      }
      if(id===M.fusion){
        if(c.location===16)return this.drawLocked?-1:320;
        const materials=own.filter(x=>[4,16,32].includes(x.location)&&monsters.has(x.code));
        return has(M.colossus,4)&&materials.length<3?-1:295;
      }
      if(id===M.colossus)return 350;
      if(id===M.titan)return raw.description===96?350:titanBudget()>0?340:-1;
      if(id===M.lord){
        if(n===1)return ours?260:-1;
        if(ours||!field.some(x=>lordTarget(x)>=120)||grave.length<2||!grave.some(isThunder))return -1;
        if(opposing&&(opposing.targets?.length||publicEffectOnlyNegatesFieldTargets(opposing)||publicEffectThreatensFieldTarget(opposing)))return -1;
        const revealedThreat=enemies.some(x=>face(x)&&!((x.status??0)&1)&&
          sharedCounterRegistry.effects.some(e=>e.card===x.code&&e.locations?.includes(4)&&
            (e.tags.includes('targeted_field_negate')||e.plainFieldTarget&&publicEffectThreatensFieldTarget(
              {card:x.code,effect:e.effect,location:4}))&&!this.enemyUsed.has(`${x.code}:${e.effect}:4`)));
        return revealedThreat||state.phase===2&&enemy.some(x=>x.location===2)?300:-1;
      }
      if(id===M.carrier)return field.some(x=>x.attribute===32)&&own.some(x=>[1,2].includes(x.location)&&x.code===M.buster)?310:-1;
      if(id===M.buster)return -1;
      if(id===M.sheep)return 300;
      if(id===M.verte)return n===1&&state.lp[0]>2000?190:-1;
      if(id===M.striker)return -1;
      if(id===M.ip)return !ours&&spare.length>=2&&(opposing!==undefined||state.phase===256)?280:-1;
      if(id===M.apo)return counter(c,'monster_chain',0);
      if(id===M.goddess)return n===0?300:counter(c,'effect_chain',0);
      if(id===M.avramax)return 300;
      if(id===M.dweller)return !ours?285:-1;
      if(id===M.linkuriboh)return c.location===16?field.some(x=>x.code===M.matrix&&!spent(x.code))?250:-1:300;
      if([M.corridor,M.flag,M.keystone].includes(id as never))return n===0?300:this.drawLocked?-1:280;
      if (id === DRAW_HAND_TRAPS.droll && !ours && [256, 512].includes(state.phase)) return -1;
      const standard = standardHandTrapScore(c, frame, {
        stopDraw: () => ours&&!terminal,
        protectBoard: terminal,
        preserveLightRoute: false,
        priorityFieldTargets: bosses,
        breakingBoard: ours,
        minimumFieldThreat: 80,
        minimumAshThreat: 80,
      });
      if (standard !== undefined) return standard;
      const draw = drawHandTrapScore(c, frame, {
        drawLocked: this.drawLocked,
        ownDrawTaxActive: this.ownTax,
        opponentDrawTaxActive: this.enemyTaxes.size > 0,
        canContinueWithoutSearch: terminal,
      });
      if (draw !== undefined) return draw;
      const gy = graveInterruptionScore(c, frame);
      if (gy !== undefined) return gy;
      const add = additionalHandTrapScore(c, frame, { drawLocked: this.drawLocked }, this.recentSummon);
      if (add !== undefined) return add;
      const protection = spellProtectionScore(c, frame);
      if (protection !== undefined) return protection;
      const board = boardSpellScore(c, frame, {
        drawLocked: this.drawLocked,
        drawProhibited: false,
        ownValue: handValue,
      });
      if(board!==undefined)return preSummonSpellPriority(c,frame,board);
      const trap = controlTrapScore(
        c,
        frame,
        bosses,
        starters,
        0,
        this.pendingSummon && detail(this.pendingSummon),
        this.recentSummon,
      );
      if (trap !== undefined) return trap;
      return -1;
    };
    const position = (c: Card) =>
      publicBattlePosition(
        c,
        state.cards,
        ours && state.turn > 1 && state.phase >= 4 && state.phase <= 128,
        false,
      );
    const totalAtk=field.filter(x=>(x.position??0)&1).reduce((s,x)=>s+(x.attack??0),0);
    const singleBossOrEquipped=field.filter(x=>bosses.has(x.code)).length===1||[...this.equips.values()].some(t=>t.controller===0&&t.location===4);
    const readyAttackers=field.filter(x=>((x.position??0)&1)&&!this.attackedBodies.has(`${x.controller}:${x.location}:${x.sequence}`));
    const battleContext = {cards:state.cards.map(c=>({...c,equippedTo:this.equips.get(`${c.controller}:${c.location}:${c.sequence}`)}))};
    const enemyEquipped=(b:Card)=>[...this.equips.values()].some(t=>slot(t as Card,b));
    const rawBattle=(a:Card,b:Card)=>{
      if(b.code===47172959&&face(b)&&!((b.status??0)&1))return -1;
      if(b.code===C.druiswurm&&face(b)&&!((b.status??0)&1)&&!this.enemyUsed.has('6637331:1:16')&&singleBossOrEquipped&&state.lp[1]>totalAtk-(b.attack??0))return -1;
      if(((b.position??0)&1)&&(a.attack??0)===(b.attack??0)&&remove(b)<=0)return -1;
      return publicBattleAttackValue(a,b,battleContext);
    };
    const battle=(a:Card,b:Card)=>{
      const base=rawBattle(a,b);
      if(base<=0)return base;
      let score=base+(enemyEquipped(b)?150:0);
      const otherCanBeatB=readyAttackers.some(x=>!slot(x,a)&&rawBattle(x,b)>0);
      const exclusiveHard=enemies.some(e=>!slot(e,b)&&rawBattle(a,e)>0&&!readyAttackers.some(x=>!slot(x,a)&&rawBattle(x,e)>0));
      if(otherCanBeatB&&exclusiveHard)score-=200;
      return score;
    };
    const emit = (answer: Answer, reason: string) => {
      this.trace.push({
        turn: state.turn,
        phase: state.phase,
        opcode: p.opcode,
        hint: this.hint,
        source,
        candidates: p.cards ?? p.choices ?? p.places,
        answer,
        reason,
        hand: hand.map(c => c.code),
        field: field.map(c => c.code),
      });
      return { answer, reason };
    };
    const choose = (o: Choice) => {
      this.titanProcedure=o.label==='特殊召唤'&&o.card?.code===M.titan&&o.card.location===64;
      if (o.card) {
        this.active = detail(o.card);
        if (o.card.code === NAMED_COUNTERS.called && ['发动', '连锁发动'].includes(o.label)) {
          const rev = calledRevivalTargetInstance(this.active, frame);
          const named =
            namedStarterProtection(this.active, frame, starters) ??
            drawInterruptionCounterTarget(this.active, frame) ??
            rev?.code ??
            calledEffectTarget(this.active, frame);
          this.announced = named;
          this.calledTarget = rev && rev.code === named ? rev : undefined;
        }
        if(o.label==='特殊召唤'){
          this.materialPlan=o.card.code===M.beyond?beyondPlan()?.cards??[]:
            ((this.active.type??0)&0x4000000)?linkPlan(o.card.code)??[]:[];
        }
        const plan = utilityPlans(frame, utilityContext).find(
          x => x.card === o.card!.code && x.location === o.card!.location,
        );
        if (plan && !BYSTIALS.includes(o.card.code)) {
          this.utilityQueue = [...plan.selectors];
          this.utilitySource = o.card.code;
        }
        if (['特殊召唤', '通常召唤'].includes(o.label)) this.summonTarget = o.card.code;
        if (o.label === '攻击') {

          this.attacker = detail(o.card);

          this.attackedBodies.add(`${o.card.controller}:${o.card.location}:${o.card.sequence}`);
        }
      }
      return emit({ value: o.value }, 'rank legal Thunder Dragon routes and shared responses');
    };
    if (this.utilityQueue.length && source === this.utilitySource) {
      const d = utilitySelection(p, this.utilityQueue[0], frame, utilityContext);
      if (d) {
        if (d.advance) this.utilityQueue.shift();
        return emit(d.answer, 'shared utility selection');
      }
    }
    if (expandFieldFirstSelection(p, this.hint)) return emit({ cancel: true }, 'expand native field-first selection');
    if ([10, 11, 16].includes(p.opcode)) {
      if(p.opcode===11&&ours&&state.turn>1&&damageBudget(readyAttackers,enemies)>=state.lp[1]){
        const battlePhase=p.choices?.find(o=>o.label==='进入战斗阶段');
        if(battlePhase)return choose(battlePhase);
      }
      const ranked = (p.choices ?? [])
        .filter(o => o.card)
        .map(o => {
          if(['发动','连锁发动'].includes(o.label))
            o={...o,card:{...o.card!,description:o.description??o.descriptionId??o.card!.description}};
          const c = detail(o.card!),
            id = c.code;
          let score = -1;
          if (['发动', '连锁发动'].includes(o.label)) score = activation(o.card!);
          if(o.label==='特殊召唤')score=c.location===64?rank(c):canSummon([c.location])?(id===C.lubellion?315:[C.white,C.black].includes(id as never)?325:285):-1;
          if(o.label==='通常召唤'&&(c.level??0)<=4)score=id===M.solar?345:id===M.lupine?340:id===C.seyfert?335:id===M.matrix&&!spent(id)?240:
            id===M.buster?-1:GENERIC_HANDTRAPS.has(id)?-1:((c.type??0)&0x1000)?-1:!field.length?160:-1;
          if(o.label==='通常召唤'&&(c.level===5||c.level===6)&&monsters.has(id)&&!has(M.colossus,4)&&has(M.colossus,64)&&this.thunderHandUsed&&!extraLocked&&spare.length>=1&&canSummon([64])&&
            (!normalDraws||!hasLiveTerminal&&this.givenDraws+normalDraws+drawsFor(64)<=2)&&spare.some(x=>expend(x)>0))score=245;
          if(o.label==='通常召唤'&&normalDraws&&(hasLiveTerminal||this.givenDraws+normalDraws>2))score=-1;
          if(o.label==='覆盖魔法／陷阱'&&((c.type??0)&4||(c.type??0)&65536))score=has(id,8)?15:40;
          if (o.label === '改变表示形式' && (!face(c) || (c.position ?? 0) !== position(c))) score = 45;
          if (o.label === '攻击') score = c.direct ? this.directAttackLocked ? -1 : (c.attack ?? 0) : Math.max(-1, ...enemies.map(x => battle(c, x)));
          return { o, score };
        })
        .sort((a, b) => b.score - a.score);
      if (ranked[0]?.score > 0) return choose(ranked[0].o);
      if (p.opcode === 16)
        return p.forced && ranked[0] ? choose(ranked[0].o) : emit({ value: -1 }, 'reserve optional interaction');
      const required = publicRequiredAttack(p.choices ?? [], o =>
        o.card ? Math.max(-1000, ...enemies.map(c => battle(detail(o.card!), c))) : -1000,
      );
      if (required) return choose(required);
      const next =
        p.choices?.find(o => o.label === (ours && state.turn > 1 ? '进入战斗阶段' : '结束回合')) ??
        p.choices?.find(o => ['结束回合', '进入主要阶段 2'].includes(o.label));
      if (next) return choose(next);
    }
    if (p.opcode === 12) {
      const code=p.code||p.card?.code;
      const description=[p.description,p.card?.description].find(value=>typeof value==='number');
      const matches=own.filter(c=>c.code===code&&[2,4,8,16,32].includes(c.location)&&
        (code!==M.titan||c.location===4));
      const sourceCard=p.card??(matches.length===1?matches[0]:undefined);
      if(!code||(!sourceCard&&(code!==M.titan||description!==96)))return;
      const card={...(sourceCard??{controller:0,location:4}),code,description};
      return activation(card)>0?choose({value:1,label:'发动',card}):emit({value:0},'decline optional effect');
    }
    if (p.opcode === 13) return emit({ value: 1 }, 'accept native continuation');
    if (p.opcode === 14) {
      let desc: number | undefined;
      if (source === M.bls) {
        const body = field.find(c=>c.code===M.bls);
        const power = body?.attack ?? 3000;
        const enemyRemoval = Math.max(0,...enemy.filter(c=>[4,8].includes(c.location)).map(c=>
          publicFieldRemovalValue(c,this.enemyUsed,{...frame,mode:'banish'})));
        const remainingDamage = damageBudget(readyAttackers.filter(c=>c!==body),enemies);
        const boost = remainingDamage+power+1500>=state.lp[1]&&remainingDamage+power<state.lp[1]&&
          !this.directAttackLocked ? 120 : power < 4000 && enemies.some(c=>face(c)&&(c.attack??0)>=power) ? 110 : 70;
        const nextTurn = state.lp[1]>power+1500 && state.lp[1]<=power*2 &&
          !enemies.some(c=>(c.attack??0)>=power) && remainingDamage<state.lp[1] ? 145 : 45;
        const selected = (p.choices??[]).map(o=>({o,score:[boost,nextTurn,enemyRemoval][Number(o.descriptionId??o.description??o.label)-M.bls*16-1]??-1}))
          .sort((a,b)=>b.score-a.score)[0];
        if(selected?.score>=0)return emit({value:selected.o.value},'choose BLS removal, growth or next-turn double attack');
      }
      if (source === M.storm && this.copiedThunder !== undefined) {
        const top = this.copiedThunder===M.thunder? !has(M.thunder,2) :
          this.copiedThunder===M.hawk? !has(M.hawk,2) && own.some(x=>[16,32].includes(x.location)&&monsters.has(x.code)) :
          this.copiedThunder===M.roar? !has(M.roar,2) && !has(M.fusion,2) : false;
        desc=M.storm*16+(top?1:2);
      }
      if (source === 83326048) desc = barrierDeclaration(frame);
      if (source === 84211599) return emit({ value: p.choices?.at(-1)?.value ?? 0 }, 'dig six from expendable extra');
      const o = p.choices?.find(o => Number(o.descriptionId ?? o.description ?? o.label) === desc) ?? p.choices?.[0];
      if (o) return emit({ value: o.value }, 'select offered effect branch');
    }
    if (p.opcode === 22) {
      let remaining = p.count ?? 0;
      const counts = (p.cards ?? []).map(c => {
        const n = Math.min(remaining, c.available ?? 0);
        remaining -= n;
        return n;
      });
      if (!remaining) return emit({ counts }, 'pay native spell counters');
      return;
    }
    if (p.opcode === 23) {
      const native=p as unknown as NativePrompt;
      if(sourceFieldSendable(native,[]))return emit({indices:[]},'mandatory materials satisfy the native sum');
      const cards=p.cards??[];
      const min=p.mode?1:Math.max(1,p.min??0);
      const max=Math.min(cards.length,p.mode?cards.length:sourceSelectionMax(native)??cards.length);
      const indices:number[]=[];
      const find=(start:number,count:number):boolean=>{
        if(!count)return sourceFieldSendable(native,indices);
        if(!p.mode&&sourceSelectionSum(native,indices).every(sum=>sum>(p.target??0)))return false;
        for(let i=start;i<=cards.length-count;i++){
          indices.push(i);
          if(find(i+1,count-1))return true;
          indices.pop();
        }
        return false;
      };
      for(let count=min;count<=max;count++)
        if(find(0,count))return emit({indices},'native synchro level sum');
      this.trace.push({opcode:p.opcode,reason:'no legal native sum'});
      return;
    }
    if(p.opcode===143&&p.choices?.length)return emit({value:(source===C.seyfert?p.choices.find(x=>x.label==='4'):undefined)?.value??p.choices[0].value},'select legal announced level');
    if (p.opcode === 142 && this.announced) return emit({ value: this.announced }, 'declare observed name');
    if ([18, 24].includes(p.opcode)) {
      const places = (p.places ?? [])
        .map((c, i) => ({
          c,
          i,
          value:c.controller===0&&c.location===4 ? c.sequence>=5 ?
            ((own.find(x=>x.code===this.summonTarget)?.type??0)&0x4000000)?100:-100:
            field.some(x=>x.code===M.sheep&&((x.sequence===5&&[0,2].includes(c.sequence))||(x.sequence===6&&[2,4].includes(c.sequence))))?180:
            ([30,50,29,48,28][c.sequence]??0):c.controller===0&&c.location===8&&this.impermColumns.has(c.sequence)?-1000:0,
        }))
        .sort((a, b) => b.value - a.value);
      return emit(
        { indices: places.slice(0, Math.max(1, p.count ?? 1)).map(x => x.i) },
        'reserve extra monster zone for protected Synchro or link',
      );
    }
    if (p.opcode === 19) {
      const c = own.find(x => x.code === p.code),
        attack = c ? position(c) === 1 : false;
      const o = p.choices?.find(o => o.value === (attack ? 1 : 4)) ?? p.choices?.[0];
      if (o) return emit({ value: o.value }, 'choose battle position');
    }
    if ([21, 25].includes(p.opcode)) return emit({ indices: (p.cards ?? []).map((_, i) => i) }, 'order native cards');
    if(this.titanProcedure&&!chain.length&&[15,26].includes(p.opcode)){
      const selected=(p.selected??[]).map(detail);
      if(p.opcode===26&&selected.some(titanHand)&&selected.some(titanField)&&p.finishable)
        return emit({cancel:true},'finish Titan alternative summon materials');
      const pool=(p.cards??[]).map((card,i)=>({card:detail(card),i})).filter(x=>!selected.some(c=>slot(c,x.card)));
      const best=(keep:(c:Card)=>boolean)=>pool.filter(x=>keep(x.card)).sort((a,b)=>titanCostScore(b.card)-titanCostScore(a.card))[0];
      const fromHand=best(titanHand),fromField=best(titanField);
      if(p.opcode===26){
        const next=selected.some(titanHand)?fromField:fromHand??(!selected.length?fromField:undefined);
        if(next)return emit({indices:[next.i]},'banish complementary Thunder material for Titan');
      }else if(fromHand&&fromField&&(p.min??2)<=2&&(p.max??2)>=2)
        return emit({indices:[fromHand.i,fromField.i]},'banish one hand Thunder and one field Fusion for Titan');
      this.trace.push({opcode:p.opcode,reason:'no legal pair for Titan alternative summon'});
      return;
    }
    if (p.opcode === 26 && p.finishable) return emit({ cancel: true }, 'finish native materials');
    if(p.opcode===15&&this.hint===549&&this.attacker&&p.cards?.every(
      (c):c is Card&{sequence:number}=>c.sequence!==undefined)&&
      isBattleAttackTargetPrompt(ours,!!(state.phase&0xf8),chain.length,p.min??0,p.max??0,p.cards)){
      const attacker=this.attacker;
      this.attacker=undefined;
      const targets=p.cards.map((c,i)=>({i,value:battle(attacker,detail(c))})).sort((a,b)=>b.value-a.value);
      return emit(targets[0].value<=0&&p.cancelable?{cancel:true}:{indices:[targets[0].i]},'select a safe native battle target');
    }
    if (p.cards?.length && [15, 20, 26].includes(p.opcode)) {
      const value = (raw: Card): number => {
        const c = detail(raw),
          id = c.code,
          loc = c.location;
        if (p.opcode === 26 && p.selected?.some(x => slot(x, c))) return -10000;
        if(this.materialPlan.some(x=>slot(x,c))&&(this.hint===533||this.summonTarget===M.beyond&&!chain.length))return 10000+expend(c);
        if(this.hint===533)return expend(c);
        if (source === NAMED_COUNTERS.called) {
          const chainsForCalled = chain.at(-1)?.card === NAMED_COUNTERS.called && chain.at(-1)?.owner === 0
            ? chain.slice(0, -1)
            : chain;
          const rev = this.calledTarget ??
            calledRevivalTargetInstance({ code: NAMED_COUNTERS.called, controller: 0, location: 8 }, { ...frame, chains: chainsForCalled });
          if (rev) {
            if (slot(c, rev as Card) && id === rev.code) return 1500;
            return c.controller === 1 && id === rev.code ? 500 : -1000;
          }
          return c.controller === 1 && id === this.announced ? 1000 : -1000;
        }
        if(source===DD_CROW)return graveInterruptionTargetValue(c,frame);
        if ([HAND_TRAPS.imperm, 97268402, 52038441].includes(source as never) && c.controller === 1)
          return (
            publicChainNegationTargetValue(c, frame)
          );
        if (source === 14087893 || source === 27243130) return spellProtectionTarget(c, source, frame);
        const spellcaster = spellcasterLinkSelection(c, source, this.hint, frame);
        if (spellcaster !== undefined) return spellcaster;
        if(source===C.baldrake&&c.location===4&&c.controller===0&&(bosses.has(id)||ownEquipped(c)))return -3000;
        const chaos=chaosSelection(c,source,this.hint,frame,chaosPlan);
        if(chaos!==undefined)return chaos;
        if(source===M.titan&&this.hint===502)return remove(c);
        if(source===M.typhon)return c.controller===1?publicFieldRemovalValue(c,this.enemyUsed,{...frame,mode:'return'}):-2000;
        if(source===M.sp)return c.controller===1?publicFieldRemovalValue(c,this.enemyUsed,{...frame,mode:'banish'}):(resolving?.effect??(this.active?effect(this.active):0))===1&&id===M.sp?1000:-1000;
        if(source===M.curious)return loc===1?id===M.roar?2000:id===C.lubellion?1800:100:search(c);
        if(source===M.bls)return c.controller===1?publicFieldRemovalValue(c,this.enemyUsed,{...frame,mode:'banish'}):-2000;
        if(source===M.zeroboros)return c.controller===1?remove(c):-2000;
        if(source===M.discharge)return loc===1?banish(c):remove(c);
        if(source===M.hundred)return revival(c);
        if(source===M.duo)return loc===1?search(c):loc===32?1000-banish(c):banish(c);
        if(source===M.storm){
          if(this.active?.description===96||this.hint===503&&p.min===3&&p.max===3)return protectionCost(c);
          if(this.copiedThunder===M.hawk && this.hint===509)return revival(c);
          if(this.copiedThunder===M.roar && this.hint===506)return search(c);
          if(this.copiedThunder===M.matrix && loc===4)return c.attack??0;
          return copyValue(c);
        }
        const lordSummonCost = source === M.lord && !chain.length &&
          (p.opcode === 26 || this.active?.location === 2 || this.summonTarget === M.lord && this.active?.location !== 4);
        if (lordSummonCost) {
          if (loc === 2) return 2000 + banish(c);
          if (loc === 4) return bosses.has(id) || ownEquipped(c) ? -3000 : expend(c);
        }
        if(source===M.lord&&loc===4)return lordTarget(c);
        if(source===M.lord&&loc===16)return protectionCost(c);
        if(source===M.fusion||source===M.verte||source===M.poly||source===M.greater){
          const polyNonBoss=[...hand,...spare].filter(x=>monsters.has(x.code)).length;
          if(loc===64)return id===M.titan&&[M.poly,M.greater].includes(source as never)&&has(M.colossus,4)&&polyNonBoss<3?-1000:id===M.titan&&!has(id,4)?3000:id===M.colossus&&!has(id,4)?2000:id===M.twin?500:1000;
          if(loc===1)return id===M.fusion?3000:search(c);
          return loc===16||loc===32?5000+(id===M.thunder?300:0):expend(c)-4000;
        }
        if(c.controller===1)return remove(c);
        if(source===M.sarc||source===M.lupine)return loc===32?search(c):banish(c)-(loc===1&&own.some(x=>x.code===id&&x.location===32)?1400:0);
        if(source===M.allure)return banish(c);
        if(source===M.solar&&loc===1)return id===M.roar?2000:id===M.dark?1800:100;
        if(source===M.lord&&loc===1)return id===M.roar?2000:id===M.dark?1800:id===M.fusion?1700:100;
        if(source===M.carrier)return loc===4?id===M.colossus?3000:c.attribute===32?2000:-1000:id===M.buster?3000:100;
        if(source===M.hawk&&loc===2)return -handValue(c);
        if(source===M.roar&&loc===1)return id===M.dark&&!spent(id)?2500:id===M.matrix&&!spent(id)?1800:search(c);
        if(source===M.hawk||source===M.sheep)return revival(c);
        if(source===M.roar&&[16,32].includes(loc))return search(c);
        if(source===M.matrix&&loc===4)return c.attack??0;
        if([M.colossus,M.titan].includes(source as never)&&loc===16)return banish(c);
        if([M.corridor,M.flag,M.keystone].includes(source as never))return loc===32?1000-banish(c):id===M.corridor?2000:search(c);
        if(loc===1)return search(c);
        if(loc===64)return rank(c);
        if(loc===16||loc===32)return this.hint===509?revival(c):banish(c);
        if(loc===4||loc===8)return expend(c);
        if(loc===2)return -handValue(c);
        return 0;
      };
      if (p.opcode === 20) {
        const req = Math.max(1, p.min ?? 1);
        const cap = Math.max(1, p.max ?? p.cards.length);
        const items = p.cards.map((rawCard, i) => {
          const c = detail(rawCard);
          return {
            i,
            weight: Math.max(1, rawCard.tribute ?? c.tribute ?? 1),
            adjScore: Math.min(value(rawCard), 2900) - 3000,
          };
        });
        let best: { indices: number[]; score: number } | undefined;
        const picked: number[] = [];
        const dfs = (start: number, totalWeight: number, totalScore: number) => {
          if (totalWeight >= req) {
            if (!best || totalScore > best.score || totalScore === best.score && picked.length < best.indices.length) {
              best = { indices: [...picked], score: totalScore };
            }
            return;
          }
          if (picked.length >= cap) return;
          for (let idx = start; idx < items.length; idx++) {
            const it = items[idx];
            picked.push(it.i);
            dfs(idx + 1, totalWeight + it.weight, totalScore + it.adjScore);
            picked.pop();
          }
        };
        dfs(0, 0, 0);
        if (!best) {
          if (p.cancelable) return emit({ cancel: true }, 'cancel impossible tribute selection');
          this.trace.push({ opcode: p.opcode, reason: 'no legal tribute combination' });
          return;
        }
        return emit({ indices: best.indices }, 'select weighted native tributes');
      }
      const ranked = p.cards.map((c, i) => ({ c, i, v: value(c) })).sort((a, b) => b.v - a.v);
      if(source===M.storm&&this.active?.description!==96&&!(this.hint===503&&p.min===3&&p.max===3)&&
          this.copiedThunder===undefined&&ranked[0]&&p.cards.every(c=>[16,32].includes(c.location)))
        this.copiedThunder=ranked[0].c.code;
      if (this.hint === 509 && ranked[0]) this.summonTarget = ranked[0].c.code;
      const count=p.opcode===26?1:[M.thunder,C.melody].includes(source as never)?Math.min(p.max??1,ranked.length):
        [C.levianeer,C.emperor].includes(source as never)&&this.hint!==503?Math.max(p.min??1,Math.min(p.max??1,ranked.filter(x=>x.v>0).length)):
        source===M.hawk&&p.cards.every(c=>c.location===2)?Math.max(p.min??0,Math.min(p.max??1,ranked.filter(x=>x.v>-90).length)):
        Math.max(1,p.min??1);
      return emit(
        { indices: ranked.slice(0, count).map(x => x.i) },
        'select resources, legal materials and public targets',
      );
    }
    return;
  }
}
