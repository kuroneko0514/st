import { assessPublicEffect, publicEffectSummonsSource, publicProtocolProtection, sharedCounterRegistry, publicEffectOnlyNegatesFieldTargets, publicEffectSpecialSummons, publicMonsterTargetable, publicRankFourMaterial, publicRankFourMaterialReviver, publicSynchroMaterialPair, type PublicCard, type PublicEffect, type PublicTarget } from './SharedPublicEffects.ts';
import { artworkCode } from './SharedArtwork.ts';

/** Opponent resource/float knowledge is shared. Each adapter separately values
 * its own costs, available bodies and continuation resources. */
const banishEngines = new Set([
  32061192, 68337209, 96676583, 20938824, 95454996, 21848500, 75500286, 65681983, 24224830,
]);
export function publicBanishEngine(e: PublicEffect) {
  return banishEngines.has(e.card);
}

/** Old observers omit the location. When it is supplied, never match an
 * activation recorded exclusively in a different zone. */
export function hasUsedEffect(used: ReadonlySet<string> | undefined, code: number, effect: number, location?: number) {
  if (!used?.size) return false;
  const key = `${code}:${effect}`;
  if (used.has(key)) return true;
  if (location !== undefined) return used.has(`${key}:${location}`);
  for (const entry of used) if (entry.startsWith(key + ':')) return true;
  return false;
}

/** Known field engines retain future value even outside their activation
 * window. This is a resource estimate, not a claim that an effect is legal now. */
export function publicFieldFollowupValue(c:PublicCard,used:ReadonlySet<string>=new Set()):number {
  if(c.controller!==1||c.location!==4||!((c.position??1)&5)||((c.status??0)&1))return 0;
  return Math.max(0,...sharedCounterRegistry.effects.filter(e=>e.card===c.code&&e.locations?.includes(4)&&
    !hasUsedEffect(used,e.card,e.effect,4)).map(e=>e.priority));
}

/** A card gaining a known effect from banishment is different from an effect
 * which happens to banish something as a cost. Reuse the public effect registry. */
export function publicBanishTriggerValue(c:PublicCard,used:ReadonlySet<string>=new Set()):number {
  return Math.max(0,...sharedCounterRegistry.effects
    .filter(e=>e.card===c.code&&e.banishTriggerFrom?.includes(c.location)&&
      !(e.oncePerTurnUse&&e.locations?.some(location=>hasUsedEffect(used,e.card,e.effect,location)))&&
      !e.oncePerTurnSharedEffects?.some(effect=>hasUsedEffect(used,e.card,effect)))
    .map(e=>assessPublicEffect({card:c.code,effect:e.effect,location:32,owner:1,
      sequence:c.sequence,key:'banish-reward'}).priority));
}

/** These native material prohibitions carry CANNOT_DISABLE, so negation does
 * not make the monsters usable by Albaz or contact fusion. Facedown identities
 * are not inferred by a public opponent planner. */
export function publicOpponentFusionMaterial(c: PublicCard): boolean {
  return c.controller === 1 && c.location === 4 && !!((c.position ?? 0) & 5) && ![38811586, 3410461].includes(c.code);
}

/** A native battle command with no phase exit can require an unfavorable
 * attack. Return only an actually offered attack, retaining the caller's ranking. */
export function publicRequiredAttack<T extends {label:string;card?:PublicCard|null}>(choices:readonly T[],score:(choice:T)=>number):T|undefined {
  if(choices.some(c=>['进入主要阶段 2','结束回合'].includes(c.label)))return;
  return choices.filter(c=>c.label==='攻击'&&c.card).sort((a,b)=>score(b)-score(a))[0];
}

export type RemovalMode = 'destroy' | 'send' | 'banish' | 'banishFaceDown' | 'temporaryBanish' | 'return';

/** Enabling a second attack before the first can discard battle damage.
 * A spent friendly non-Link body is a cheaper position-change target. */
export function publicDoubleAttackWindow(cards:readonly PublicCard[],phase:number,turnPlayer:number,source:number,attacked:ReadonlySet<string>,onlyOneAttacker=false):boolean {
  if(phase<8||phase>128)return false;
  if(turnPlayer===1)return cards.some(c=>c.controller===1&&c.location===4&&!!((c.position??0)&1)&&!((c.type??0)&0x4000000));
  const key=(c:PublicCard)=>`${c.controller}:${c.location}:${c.sequence}`;
  if(!cards.some(c=>c.controller===0&&c.code===source&&c.location===4&&attacked.has(key(c))))return false;
  if(!onlyOneAttacker&&!cards.some(c=>c.controller===1&&c.location===4)&&cards.some(c=>c.controller===0&&c.location===4&&c.code!==source&&!!((c.position??0)&1)&&(c.attack??0)>0&&!attacked.has(key(c))))return false;
  return true;
}
export function publicDoubleAttackTarget(c:PublicCard,source:number,attacked:ReadonlySet<string>):number {
  if(c.location!==4||!((c.position??0)&1)||((c.type??0)&0x4000000))return -1000;
  if(c.controller===0)return c.code===source?-1000:(attacked.has(`${c.controller}:${c.location}:${c.sequence}`)?1000:200)-(c.attack??0)/100;
  return 500;
}

export const REFLECT_DAMAGE_MONSTERS = new Set<number>([
  78371393, // 于贝尔
  4779091,  // 于贝尔-被憎恶的骑士
  31764700, // 于贝尔-极度悲伤的魔龙
  90829280, // 于贝尔精灵
  80453041, // 于贝尔幻影
  47172959, // 于贝尔-永远之爱的守护者
  81260679, // 大日女之御巫
  75771170, // 荒日女之御巫
  57566760, // 贵日女之御巫
]);
const yubelReflectors = new Set<number>([78371393, 4779091, 31764700, 90829280, 80453041, 47172959]);
const equippedReflectors = new Set([18377261, 54862960, 6327734]); // 波礼、迩迩、狐理
const defenseBattleIndestructible = new Set([31305911, 38505587, 26973555]); // 棉花糖、增量棉花糖、未来龙皇
const piercingAttackers = new Set([55410871, 24590232, 7628844, 59531356]);
const avramaxCode = 21887175; // 双穹之骑士 阿斯特拉姆

type BattleCard = PublicCard & {
  specialSummoned?: boolean;
  summonType?: number;
  defense?: number;
  disabled?: boolean;
  equipped?: boolean;
  equipTarget?: PublicTarget | null;
  equippedTo?: PublicTarget | null;
  pierce?: boolean;
  battleIndestructible?: boolean;
  cannotAttack?: boolean;
  cannotAttackThisTurn?: boolean;
  canAttack?: boolean;
  attacked?: boolean;
};

type SummonIdentity = {
  origin?: number;
  specialSummoned: boolean;
  summonedFromExtraDeck: boolean;
  cannotAttackThisTurn: boolean;
};

const battleSlot = (c: PublicCard) => `${c.controller}:${c.sequence}`;
const faceUp = (c: PublicCard) => !!((c.position ?? 1) & 5);

/** Mask before artwork and printed-stat enrichment, including for the second seat. */
export function publicMonsterView<T extends PublicCard & { sequence: number }>(cards: readonly T[], seat: number) {
  return cards.map(c => c.controller !== seat && c.location === 4 && !faceUp(c)
    ? { controller: c.controller, location: c.location, sequence: c.sequence, position: c.position, code: 0 }
    : c);
}

/** Only the addresses in MOVE and SUMMONING are needed. Never identify a set card. */
export class PublicBattleMemory {
  private readonly summons = new Map<string, SummonIdentity>();
  private readonly cancelledAttackers = new Set<string>();
  private battleBoard?: string;
  requiredAttack = false;

  newTurn() {
    this.cancelledAttackers.clear();
    this.requiredAttack = false;
    for (const identity of this.summons.values()) identity.cannotAttackThisTurn = false;
  }

  observe(msg: { opcode: number; raw: string }, seat: number, cannotAttack = false) {
    const { opcode, raw } = msg;
    const byte = (i: number) => parseInt(raw.slice(i * 2, i * 2 + 2), 16);
    if (opcode === 40) this.newTurn();
    if (opcode === 41 && byte(1) === 8) {
      this.cancelledAttackers.clear();
      this.requiredAttack = false;
    }
    const slot = (i: number) => `${byte(i) ^ seat}:${byte(i + 2)}`;
    if (opcode === 50 && raw.length >= 26) {
      const from = slot(5), to = slot(9);
      if (byte(6) === 4 && byte(10) === 4 && from === to) return;
      const transfer = byte(6) === 4 ? this.summons.get(from) : undefined;
      if (byte(6) === 4) {
        this.summons.delete(from);
        this.cancelledAttackers.delete(from);
      }
      if (byte(10) === 4) {
        this.summons.delete(to);
        this.cancelledAttackers.delete(to);
        if (transfer) this.summons.set(to, transfer);
        else if (byte(6) !== 4) this.summons.set(to, {
          origin: byte(6), specialSummoned: false, summonedFromExtraDeck: false, cannotAttackThisTurn: false,
        });
      }
    }
    if ((opcode === 54 || opcode === 60 || opcode === 62) && raw.length >= 18 && byte(6) === 4) {
      const key = slot(5);
      const origin = this.summons.get(key)?.origin;
      this.summons.set(key, {
        specialSummoned: opcode === 62,
        summonedFromExtraDeck: opcode === 62 && origin === 64,
        cannotAttackThisTurn: opcode === 62 && cannotAttack,
      });
      this.cancelledAttackers.delete(key);
      return origin;
    }
  }

  identity(c: PublicCard) {
    return c.location === 4 ? this.summons.get(battleSlot(c)) : undefined;
  }

  attacker<T extends BattleCard>(c: T, knownExtra = false) {
    const specialSummoned = this.identity(c)?.specialSummoned ?? c.specialSummoned ?? (knownExtra || undefined);
    return specialSummoned === undefined ? c : { ...c, specialSummoned };
  }

  // A snapshot may start mid-duel. Only infer a Link Summon when no origin was observed.
  locksAttacks(c: BattleCard) {
    if (!faceUp(c) || c.code !== avramaxCode || c.disabled || (c.status ?? 0) & 1) return false;
    if (c.summonType !== undefined) return (c.summonType & 0xff000000) === 0x4c000000;
    return this.identity(c)?.summonedFromExtraDeck ?? true;
  }

  defenders<T extends BattleCard>(monsters: T[]) {
    const locks = monsters.filter(c => this.locksAttacks(c));
    return locks.length ? locks : monsters;
  }

  menu(turn: number, monsters: readonly BattleCard[], prompt: {
    toM2?: boolean; toEp?: boolean; choices?: readonly { label: string; value: number; card?: PublicCard | null }[];
  }) {
    const board = monsters.map(c => (faceUp(c)
      ? [c.sequence, c.position, c.code, c.attack, c.defense, Number(c.disabled || (c.status ?? 0) & 1), this.locksAttacks(c)]
      : [c.sequence, c.position]).join(':')).sort();
    const key = `${turn}|${board.join('|')}`;
    if (key !== this.battleBoard) this.cancelledAttackers.clear();
    this.battleBoard = key;
    this.requiredAttack = !prompt.toM2 && !prompt.toEp && !prompt.choices?.some(o =>
      o.label === '进入主要阶段 2' || o.label === '结束回合' || !o.card && (o.value === 2 || o.value === 3));
  }

  cancelled(c: PublicCard) {
    return this.cancelledAttackers.has(battleSlot(c));
  }

  cancel(c: PublicCard) {
    if (this.requiredAttack) return false;
    this.cancelledAttackers.add(battleSlot(c));
    return true;
  }
}

function avoidsBattleDamage(defender: BattleCard, cards: readonly BattleCard[] = []): boolean {
  const code = artworkCode(defender.code);
  if (defender.location !== 4 || !((defender.position ?? 1) & 5)) return false;
  if (!REFLECT_DAMAGE_MONSTERS.has(code) && !equippedReflectors.has(code)) return false;
  if (yubelReflectors.has(code) && cards.some(c => c.controller === defender.controller && c.location === 8 && artworkCode(c.code) === 65261141 && !!((c.position ?? 1) & 5) && !c.disabled && !((c.status ?? 0) & 1))) return true;
  const sameSlot = (c: Pick<PublicCard, 'controller' | 'location' | 'sequence'>) =>
    defender.sequence !== undefined && c.controller === defender.controller &&
    c.location === defender.location && c.sequence === defender.sequence;
  const visible = cards.find(c => sameSlot(c) && artworkCode(c.code) === code);
  if (defender.disabled || (defender.status ?? 0) & 1 || visible?.disabled || (visible?.status ?? 0) & 1) return false;
  if (REFLECT_DAMAGE_MONSTERS.has(code)) return true;
  return !!(defender.equipped || visible?.equipped || cards.some(c => {
    const target = c.equippedTo ?? c.equipTarget;
    return c.location === 8 && !!((c.position ?? 1) & 5) && target && sameSlot(target);
  }));
}

/** Preserve larger attacks for direct damage when a cheaper attacker can
 * clear a defender. Native offers decide attack legality and remaining uses. */
function isDefenseBattleIndestructible(defender: BattleCard, cards: readonly BattleCard[] = []): boolean {
  const code = artworkCode(defender.code);
  if (defender.location !== 4 || !((defender.position ?? 0) & 4) || !defenseBattleIndestructible.has(code)) return false;
  const visible = defender.sequence !== undefined ? cards.find(c => c.controller === defender.controller && c.location === defender.location && c.sequence === defender.sequence && artworkCode(c.code) === code) : undefined;
  return !(defender.disabled || (defender.status ?? 0) & 1 || visible?.disabled || (visible?.status ?? 0) & 1);
}
export function publicBattleAttackValue(attacker:BattleCard,defender:BattleCard,context:RemovalContext={}):number {
  const attack=attacker.attack??0,defending=!!((defender.position??0)&12);
  const power=defender.code?(defending?defender.defense??0:defender.attack??0):1850;
  if(avoidsBattleDamage(defender,context.cards))return -1;
  const isSpecial = attacker.specialSummoned ?? (((attacker.type ?? 0) & 0x4802040) !== 0);
  if(!defending&&artworkCode(defender.code)===avramaxCode&&!defender.disabled&&!((defender.status??0)&1)&&attack>0&&isSpecial)return -1;
  const pierces=!!attacker.pierce||!attacker.disabled&&!((attacker.status??0)&1)&&piercingAttackers.has(artworkCode(attacker.code));
  if(defending&&!pierces&&isDefenseBattleIndestructible(defender,context.cards))return -1;
  if(attack<power||defending&&attack===power)return -1;
  const damageValue=defending?-Math.min(40,attack/100):(attack-power)/30;
  return 50+damageValue+publicFieldRemovalValue(defender,undefined,{...context,mode:'destroy'})/5;
}
export interface RemovalContext {
  mode?: RemovalMode;
  enemyUsed?: ReadonlySet<string>;
  lethal?: boolean;
  proactive?: boolean;
  cards?: readonly BattleCard[];
  revealedEffects?: ReadonlySet<number>;
  chains?: readonly PublicEffect[];
  targeted?: boolean;
}

/** The currently resolving friendly removal can answer a lower enemy link.
 * Removing that link's required source takes precedence over future resources.
 * Callers pass only unresolved links, including the lower links in the chain. */
export function publicRemovalInterruptionValue(c:PublicCard,context:RemovalContext):number {
  if(c.controller!==1||![4,8].includes(c.location))return 0;
  if(context.targeted&&!publicMonsterTargetable(c,context))return 0;
  return Math.max(0,...(context.chains??[]).filter(e=>e.owner===1&&!e.disabled&&!e.resolved&&
    e.card===c.code&&e.location===c.location&&e.sequence===c.sequence)
    .map(e=>{const a=assessPublicEffect(e,context);return a.removalStops?a.priority+30:0;}));
}

/** Public targets already committed by our unresolved removal links. Callers
 * exclude resolved links and their currently resolving effect. This reserves
 * a physical target, without pretending that removal negates its effect. */
export function publicPendingRemovalTargets(chains:readonly PublicEffect[]):readonly {controller:number;location:number;sequence:number}[] {
  return chains.filter(e=>e.owner===0&&!e.disabled&&sharedCounterRegistry.effects.some(r=>
    r.card===e.card&&r.effect===e.effect&&(!r.locations||r.locations.includes(e.location))&&
    r.tags.some(t=>['banish','grave_banish','destroy','return'].includes(t))))
    .flatMap(e=>(e.targets??[]).filter(t=>t.controller===1));
}

/** Removing an activated searcher is not a negate. Spend a flexible removal
 * when it breaks materials, stops the source effect, or removes a live follow-up. */
export function publicRemovalWindowValue(c:PublicCard,used:ReadonlySet<string>,context:RemovalContext):number {
  if(publicFieldRemovalValue(c,used,context)<=0)return 0;
  const material=Math.max(publicXyzMaterialRemovalValue(c,context),publicSynchroMaterialRemovalValue(c,context));
  const future=publicFieldFollowupValue(c,used);
  const value=Math.max(material,((c.type??0)&0x4802040)||future>=95?future:0);
  const effect=context.chains?.at(-1);
  if(!effect||effect.owner!==1||effect.card!==c.code||effect.location!==c.location||effect.sequence!==c.sequence)return value;
  const assessment=assessPublicEffect(effect,context);
  if(assessment.removalStops)return Math.max(value,assessment.priority);
  if(c.location===8&&((c.type??0)&(0x20000|0x40000|0x80000)))return Math.max(value,90);
  if(c.level&&publicEffectSpecialSummons(effect)&&publicFieldRemovalValue(c,used,context)>=95)return Math.max(value,95);
  return value;
}

export function publicXyzMaterialRemovalValue(c: PublicCard, context: RemovalContext): number {
  const materials = context.cards?.filter(publicRankFourMaterial) ?? [];
  if (materials.length !== 2 || !publicRankFourMaterial(c)) return 0;
  if (context.targeted && !publicMonsterTargetable(c, context)) return 0;
  if (publicRankFourMaterialReviver(c) && context.cards?.some(x => x.controller === 1 && x.location === 16 && x.level === 4))
    return 105;
  return 94;
}

/** With exactly two visible monsters, removing either compatible material
 * interrupts the immediate Synchro route before an inherent summon window. */
export function publicSynchroMaterialRemovalValue(c: PublicCard, context: RemovalContext): number {
  const field = context.cards?.filter(x => x.controller === 1 && x.location === 4 && !!((x.position ?? 0) & 5)) ?? [];
  if (field.length !== 2 || !publicSynchroMaterialPair(field) ||
      !field.some(x => x.code === c.code && x.controller === c.controller && x.location === c.location && x.sequence === c.sequence)) return 0;
  if (context.targeted && !publicMonsterTargetable(c, context)) return 0;
  return 94;
}
/** Cross negates at resolution without starting a chain. Its public card hint
 * records use this turn; face-up Ryzeal Xyz materials fund the effect. */
export function publicMonsterEffectTax(
  cards: readonly PublicCard[],
  revealedEffects: ReadonlySet<number> = new Set(),
): number {
  const live = (c: PublicCard) => c.controller === 1 && !!((c.position ?? 1) & 5) && !((c.status ?? 0) & 1);
  return !revealedEffects.has(6798031) &&
    cards.some(c => live(c) && c.location === 8 && c.code === 6798031) &&
    cards.some(
      c =>
        c.controller === 1 &&
        c.location === 4 &&
        !!((c.position ?? 1) & 5) &&
        [7511613, 34909328].includes(c.code) &&
        (c.overlays?.length ?? 0) > 0,
    )
    ? 120
    : 0;
}
/** A grave target or the actual self-reviving copy can be interrupted.
 * Removing an unrelated copy of the same name cannot stop a search. */
export function interruptsGraveLink(c: PublicCard, chains: readonly PublicEffect[] = []) {
  return c.controller === 1 && c.location === 16 && chains.some(e =>
    e.owner === 1 && !e.disabled && !e.resolved && (
      e.targets?.some(t => t.controller === 1 && t.location === 16 && t.sequence === c.sequence) ||
      e.location === 16 && e.card === c.code && e.sequence === c.sequence && publicEffectSummonsSource(e)));
}

const thunderFloats = new Set([56713174, 29596581, 83107873, 20318029]);
function rewardsRemoval(c: BattleCard, used: ReadonlySet<string>, mode: RemovalMode) {
  if ((mode === 'banish' || mode === 'temporaryBanish') && publicBanishTriggerValue(c, used) >= 60) return true;
  if (c.location !== 4 && c.location !== 8) return false;
  // Mirrorjade must have been Fusion Summoned and still be able to activate
  // after leaving the Monster Zone. An observed revival rules that out.
  if (c.code === 44146295 && c.location === 4 && mode !== 'return' && mode !== 'banishFaceDown')
    return c.summonType === undefined || (c.summonType & 0xff000000) === 0x43000000;
  if (mode !== 'destroy' && mode !== 'send') return false;
  if (c.code === 48452496) return !hasUsedEffect(used, c.code, 2, 16);
  if (thunderFloats.has(c.code)) return !hasUsedEffect(used, c.code, 0) && !hasUsedEffect(used, c.code, 1);
  // Spirit of Yubel, Barong and Aruha require destruction, not just a send.
  return mode === 'destroy' && (c.code === 90829280 || c.code === 69000994 ||
    c.code === 26236560 && !hasUsedEffect(used, c.code, 1));
}

export function evaluateRemoval(c: BattleCard, used: ReadonlySet<string> = new Set(), context: RemovalContext = {}) {
  const grave = c.location === 16;
  if (c.controller !== 1) return -1;
  if (grave && interruptsGraveLink(c, context.chains)) return 120;
  const base = grave ? graveResource(c, context) : fieldResource(c, used, context);
  if (base <= 0 || !context.mode || context.lethal) return base;
  if (!grave && context.chains?.length) {
    const stop = publicRemovalInterruptionValue(c, context);
    if (stop > 0) return Math.max(stop, base);
  }
  if (rewardsRemoval(c, used, context.mode)) return Math.min(20, base);
  return context.mode === 'temporaryBanish' ? base * 0.6 : base;
}

export function publicFieldRemovalValue(c: PublicCard, used?: ReadonlySet<string>, context: RemovalContext = {}) {
  return c.location === 16 ? -1 : evaluateRemoval(c, used ?? context.enemyUsed, context);
}

function fieldResource(
  c: PublicCard,
  used: ReadonlySet<string> = new Set(),
  context: RemovalContext = {},
): number {
  if (c.controller !== 1 || ![4, 8].includes(c.location)) return -1;
  if (context.targeted && !publicMonsterTargetable(c, context)) return -1;
  // A field negate needs its target to remain on the field. Removing the
  // source first can let its already activated lower link resolve unopposed.
  // Only unresolved links, in chain order, belong in this context.
  if (((c.position ?? 1) & 5) && context.chains?.some((e, index, chain) => e.owner === 0 &&
      publicEffectOnlyNegatesFieldTargets(e) &&
      e.targets?.some(t => t.controller === c.controller && t.location === c.location && t.sequence === c.sequence) &&
      chain.slice(0, index).some(lower => !lower.disabled && lower.owner === c.controller &&
        lower.card === c.code && lower.location === c.location && lower.sequence === c.sequence))) return 0;
  if (context.mode === 'destroy' && c.code === 90590303 && c.location === 4 &&
      (c.position ?? 0) & 1 && !((c.status ?? 0) & 1)) return 0;
  if (context.mode === 'destroy' && c.location === 4 && ((c.position ?? 1) & 5) && !((c as BattleCard).disabled || (c.status ?? 0) & 1) && ([37818794, 55410871, 47172959, 26973555].includes(c.code) || c.code === 42632209 && (c.sequence ?? 0) >= 5)) return 0;
  // Destroying the field spell grants a new deck summon; banish/return avoids
  // that leave-field-to-grave condition. Unknown remaining deck is not exposed.
  if (c.code === 50005218 && (context.mode === 'destroy' || context.mode === 'send') && !hasUsedEffect(used,50005218,1))
    return 0;
  // Removing a resolving non-persistent spell/trap does not negate it. Its
  // imminent rule-based departure contributes no additional field resource.
  if (
    c.location === 8 &&
    context.chains?.some(
      e => e.owner === 1 && e.card === c.code && e.location === 8 && (e.sequence ?? 0) === (c.sequence ?? 0),
    ) &&
    (c.type ?? 0) & 6 &&
    !((c.type ?? 0) & (0x20000 | 0x40000 | 0x80000 | 0x1000000))
  )
    return 0;
  if (c.code === 6798031 && context.cards && publicMonsterEffectTax(context.cards, context.revealedEffects)) return 120;
  // Continuous grave redirection and renewable zone locks survive spending
  // the turn's activated effect. Value them independently of the used set.
  if (c.location === 4 && ((c.position ?? 1) & 5) && !((c.status ?? 0) & 1)) {
    if (c.code === 48626373) return 130;
    if (c.code === 73542331)
      return context.mode === 'destroy' && (c.overlays?.length ?? 0) > 0 ? 0 : 115;
  }
  // Removing a live protection engine reopens negation against the board it shields.
  if(c.code===27541563&&c.location===8&&!!((c.position??1)&5)&&!((c.status??0)&1)&&
    context.cards?.some(x=>x.controller===1&&x.location===4&&!!((x.position??1)&5)&&publicProtocolProtection({card:x.code,owner:1,location:4,effect:0,key:'protected-board'},context)))return 115;
  if(c.code===76218313&&c.location===8&&((c.position??1)&5)&&!((c.status??0)&1))return 125;
  if (c.code === 6637331 && c.location === 4 && ((c.position ?? 1) & 5) && !((c.status ?? 0) & 1) &&
      (context.mode === 'destroy' || context.mode === 'send') && !hasUsedEffect(used,6637331,1,16) &&
      context.cards?.some(x => x.controller === 0 && x.location === 4 && !!((x.position ?? 1) & 5) && ((x.type ?? 0) & 0x4802040) !== 0))
    return 15;
  if([15291624,41685633].includes(c.code)&&c.location===4&&((c.position??1)&5)&&!((c.status??0)&1)) {
    const fuel=context.cards?.filter(x=>x.controller===1&&x.location===16)??[];
    if(context.mode==='destroy'&&(c.code===15291624?fuel.some(x=>x.race===4096):fuel.length>=2))return 0;
    return c.code===15291624?115:105;
  }
  if (c.location === 8)
    return [68337209, 6798031, 24010609].includes(c.code) ? 100 : c.code && (c.position ?? 1) & 5 ? 72 : 35;
  // Opening's public grave replacement protects Fusion monsters even when
  // the protected monster itself is negated. Banish/return bypasses it.
  if (
    context.mode === 'destroy' &&
    (c.type ?? 0) & 0x40 &&
    context.cards?.some(x => x.controller === 1 && x.location === 16 && x.code === 36637374)
  )
    return 0;
  // A funded Detonator can detach instead of letting a face-up Xyz be destroyed.
  if (
    context.mode === 'destroy' &&
    (c.type ?? 0) & 0x800000 &&
    (c.position ?? 1) & 5 &&
    !context.revealedEffects?.has(34909328) &&
    context.cards?.some(
      x =>
        x.controller === 1 &&
        x.location === 4 &&
        x.code === 34909328 &&
        !!((x.position ?? 1) & 5) &&
        !((x.status ?? 0) & 1) &&
        (x.overlays?.length ?? 0) > 0,
    )
  )
    return 0;
  if ([32061192, 69272449, 96676583, 20938824].includes(c.code))
    return context.mode || hasUsedEffect(used, c.code, 2, 32) ? 88 : 20;
  // Destruction can be replaced by a public grave banish, which also enables
  // Chengying's removal. Returning/banishing it does not pay that replacement.
  if (
    c.code === 96633955 &&
    context.mode === 'destroy' &&
    !((c.status ?? 0) & 1) &&
    (c.position ?? 1) & 5 &&
    context.cards?.some(x => x.controller === 1 && x.location === 16)
  )
    return 0;
  // Persistent Branded engines retain removal value after their first search.
  // Removing these bodies before their token effect resolves breaks the
  // body-plus-tuner pair; this is not claimed to negate the token effect.
  if (
    [20001443, 56495147].includes(c.code) &&
    !((c.status ?? 0) & 1) &&
    context.chains?.some(
      e =>
        e.owner === 1 &&
        !e.disabled &&
        e.card === c.code &&
        e.location === 4 &&
        e.sequence === c.sequence &&
        e.effect === 0,
    )
  )
    return 95;
  if ([44146295, 51409648, 38811586].includes(c.code)) return 96;
  if ([95515789, 45883110].includes(c.code)) return 92;
  if (c.code === 24915933) return 85;
  if ([3723262, 30118811, 93039339].includes(c.code)) return 96;
  // Duo is a useful return target when removal is already needed. Its search,
  // recovery and attack boost alone do not demand a proactive return on our main phase.
  if (c.code === 7511613 && context.mode === 'return' && context.proactive) return 85;
  if ([34909328, 7511613, 67680512, 93084621, 2347656, 81497285].includes(c.code)) return 96;
  if (context.mode === 'return' && [22850702, 29301450, 29479265].includes(c.code)) return 96;
  if (
    [
      39138610, 21848500, 95454996, 68059897, 59859086, 46947713, 69248256, 84815190, 96633955, 47710198, 60465049,
      5041348, 9464441,
    ].includes(c.code)
  )
    return 92;
  // Fusion, Synchro and Xyz bodies are board resources just as Link bodies
  // are, even after their summon trigger has resolved.
  return (c.type ?? 0) & 0x4802040 ? 86 : 65;
}

export function publicGraveRemovalValue(c: PublicCard, context: RemovalContext = {}): number {
  return c.location === 16 && c.controller === 1 ? evaluateRemoval(c, context.enemyUsed, context) : graveResource(c, context);
}

function graveResource(c: PublicCard, context: RemovalContext): number {
  if (c.controller === 1 && c.location === 16) {
    // Non-targeting fusion chooses materials at resolution. Removing one
    // possible material is resource denial, not a guaranteed interruption;
    // the public chain does not reveal every alternative fusion route.
    if (
      [95515789, 25451383, 51409648].includes(c.code) &&
      context.chains?.some(e => e.owner === 1 && e.card === c.code && e.location === 16 && !e.disabled)
    )
      return 105;
    if (c.code === 19096726 || c.code === 36577931) return 10;
    if ([68468459, 95515789, 45883110, 44146295, 38811586, 32731036].includes(c.code)) return 85;
    // The same explicit grave-effect registry used for interruptions also
    // describes future grave resources. This estimates value, not legality.
    const graveEffects = sharedCounterRegistry.effects.filter(e => e.card === c.code && e.locations?.includes(16));
    const graveValue = Math.max(0, ...graveEffects
      .filter(e => !e.graveTriggerOnly)
      .map(e => assessPublicEffect({ card: c.code, effect: e.effect, location: 16,
        owner: 1, sequence: c.sequence, key: 'grave-resource' }, { cards: context.cards }).priority));
    if (graveValue > 45) return graveValue;
    // A sent-to-grave/material trigger already had its event. It is not an
    // ignition resource just because the card is still lying in the grave.
    // Actual revival/recovery targets have already been handled above.
    if (graveEffects.length && graveEffects.every(e => e.graveTriggerOnly)) return 45;
  }
  return [
    3723262, 68059897, 95454996, 21848500, 20938824, 32061192, 69272449, 96676583, 30118811, 87052196, 98159737,
    56495147, 20001443,
  ].includes(c.code)
    ? 95
    : 45;
}

export interface BattleOptions {
  readyAttackers?: readonly BattleCard[];
  enemyLP?: number;
  directAttackLocked?: boolean;
}

export function readyToAttack(c: BattleCard) {
  return c.controller === 0 && c.location === 4 && !!((c.position ?? 1) & 1) &&
    !c.cannotAttack && !c.cannotAttackThisTurn && c.canAttack !== false && !c.attacked && (c.attack ?? 0) > 0;
}

export function canClearByBattle(attacker: BattleCard, defender: BattleCard, cards: readonly BattleCard[]) {
  if (!faceUp(defender) || !defender.code || defender.battleIndestructible) return false;
  if (!defender.disabled && !((defender.status ?? 0) & 1) && defenseBattleIndestructible.has(artworkCode(defender.code))) return false;
  const power = (defender.position ?? 1) & 4 ? defender.defense : defender.attack;
  return power !== undefined && (attacker.attack ?? 0) > power && publicBattleAttackValue(attacker, defender, { cards }) > 0;
}

// Match distinct attackers to blockers. Reassign an earlier match if a later
// blocker can only be beaten by the same attacker (e.g. Avramax).
function teamClears(c: BattleCard, cards: readonly BattleCard[], blockers: BattleCard[], options: BattleOptions) {
  const team = (options.readyAttackers ?? cards).filter(a => readyToAttack(a) && a !== c &&
    !(c.location === 4 && c.sequence !== undefined && a.sequence === c.sequence && a.code === c.code));
  if (team.length < blockers.length || (options.enemyLP ?? 1) <= 0) return false;
  const assigned = new Map<BattleCard, BattleCard>();
  function match(blocker: BattleCard, seen: Set<BattleCard>): boolean {
    for (const ally of team) {
      if (seen.has(ally) || !canClearByBattle(ally, blocker, cards)) continue;
      seen.add(ally);
      const previous = assigned.get(ally);
      if (!previous || match(previous, seen)) {
        assigned.set(ally, blocker);
        return true;
      }
    }
    return false;
  }
  return blockers.every(b => match(b, new Set()));
}

/** A weak monster should not expose battle damage merely because an attack position is legal. */
export function publicBattlePosition(c: BattleCard, cards: readonly BattleCard[], canAttackNow: boolean,
  directAttack = false, options: BattleOptions = {}): 1 | 4 {
  const visible = cards.filter(x => x.controller !== 1 || x.location !== 4 || faceUp(x));
  const enemies = visible.filter(x => x.controller === 1 && x.location === 4);
  const attack = c.attack ?? 0, defense = c.defense;
  if (attack <= 0) return 4;
  if (canAttackNow && !c.cannotAttack && !c.cannotAttackThisTurn && c.canAttack !== false) {
    const blockers = cards.filter(x => x.controller === 1 && x.location === 4);
    if (!options.directAttackLocked && (directAttack || !blockers.length)) return 1;
    if (enemies.some(x => publicBattleAttackValue(c, x, { cards: visible }) > 0)) return 1;
    if (c.code !== 90590303 && !options.directAttackLocked && blockers.length &&
        teamClears(c, visible, blockers, options)) return 1;
    if (blockers.length && attack < 2400) return 4;
  }
  if (c.code === 90590303) return 4;
  const safeVsField = enemies.every(x => attack >= (x.attack ?? 0));
  if (safeVsField && ((attack >= 2500 && attack >= (defense ?? 0)) ||
      (defense !== undefined && ((attack >= 2400 && attack > defense) || (attack >= 2000 && attack - defense >= 500))))) return 1;
  return 4;
}
