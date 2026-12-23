/** Deliberately short-lived knowledge from a native public full-Hand reveal.
 * Never read draw identities, hidden queries, private Deck confirmations or
 * Hand positions. A pure Hand shuffle preserves the known multiset. */
export class ComboPublicKnowledge {
  private hand?:number[];
  observe(b:Uint8Array):void{
    const op=b[0];
    if(op===40||op===74){this.hand=undefined;return;}
    if(op===50&&(b.length<17||b[5]===1&&b[6]===2||b[9]===1&&b[10]===2)){this.hand=undefined;return;}
    if(op===90&&(b.length<3||b[1]===1)){this.hand=undefined;return;}
    // This pinned protocol's CONFIRM_CARDS header is recipient, opaque
    // flag, count, then seven-byte code/controller/location/sequence rows.
    if(op!==31||b[1]!==0)return;
    this.hand=undefined;
    if(b.length<4||b.length!==4+b[3]*7){this.hand=undefined;return;}
    const cards:number[]=[];const v=new DataView(b.buffer,b.byteOffset,b.byteLength);
    for(let at=4;at<b.length;at+=7){
      const code=v.getUint32(at,true)&0x7fffffff;
      if(!code||b[at+4]!==1||b[at+5]!==2)return;
      cards.push(code);
    }
    this.hand=cards;
  }
  revealedHand(publicCount:number|undefined):readonly number[]|undefined{
    return Number.isSafeInteger(publicCount)&&publicCount!>=0&&this.hand?.length===publicCount?[...this.hand!]:undefined;
  }
}
