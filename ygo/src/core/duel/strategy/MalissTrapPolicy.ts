/** TB-11 produces a body, not an immediately usable activated effect. These
 * selectors consume the core's legal offer and public board counts only. */
export const TB11_RULES={card:57111661,extraOpponentCards:3,perTurn:1,setTurnCost:'banish-own-face-up-maliss',
  summoned:{canAttackThisTurn:false,canActivateThisTurn:false,extraSummonIsLinkSummon:false}} as const;
type Offered={code:number;controller:number;location:number;position?:number};
const pawns=[32061192,69272449,96676583,20938824],links=[68059897,95454996,21848500];
export function chooseTb11Target(cards:Offered[],options:{opponentFieldCount:number;preferred?:number;mode?:'extend'|'defend'}){
  const legal=cards.map((card,index)=>({card,index})).filter(({card:c})=>c.controller===0&&
    (c.location===1&&pawns.includes(c.code)||c.location===64&&options.opponentFieldCount>=3&&links.includes(c.code)));
  if(options.preferred!==undefined)return legal.find(x=>x.card.code===options.preferred)?.index;
  const order=options.mode==='defend'?[21848500,95454996,68059897,20938824,69272449,96676583,32061192]:[96676583,32061192,69272449,20938824,21848500,95454996,68059897];
  legal.sort((a,b)=>order.indexOf(a.card.code)-order.indexOf(b.card.code));return legal[0]?.index;
}
export function chooseTb11Cost(cards:Offered[],used:ReadonlySet<string>){
  const index=(c:Offered)=>{
    if([32061192,69272449,96676583].includes(c.code))return used.has(`${c.code}:2`)?40:0;
    if([68059897,95454996].includes(c.code))return used.has(`${c.code}:2`)?90:10;
    if(c.code===20938824)return used.has(`${c.code}:2`)?60:30;
    return 100;
  };
  return cards.map((card,i)=>({card,i})).filter(({card:c})=>c.controller===0&&c.location===4&&!!((c.position??1)&5)&&[...pawns,...links].includes(c.code))
    .sort((a,b)=>index(a.card)-index(b.card))[0]?.i;
}
