import type {ComboCard} from './ComboModuleContracts.ts';

const MZONE=4,EXTRA=64;
const faceUp=(position:number|undefined)=>!!((position??0)&5);
const slot=(controller:number,sequence:number)=>controller*7+sequence;

/** Track only public field instances that actually completed a Special Summon
 * from the Extra Deck. Printed monster type cannot establish summon origin. */
export class ComboOpponentExtraSummon {
  private readonly arrived=new Map<number,number>();
  private readonly completing=new Map<number,number>();
  private readonly confirmed=new Map<number,number>();

  observe(bytes:Uint8Array):void {
    const opcode=bytes[0];
    if([55,161,162].includes(opcode)){
      // A swap or field reload can invalidate a slot without a MOVE packet.
      this.arrived.clear();this.completing.clear();this.confirmed.clear();
      return;
    }
    if(opcode===63){
      for(const [key,code] of this.completing)if(this.arrived.get(key)===code){
        this.confirmed.set(key,code);this.arrived.delete(key);
      }
      this.completing.clear();
      return;
    }
    if(opcode===40||opcode===41){
      this.arrived.clear();this.completing.clear();
      return;
    }
    if(![50,53,60,62,64].includes(opcode)||bytes.length<9)return;
    const code=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength).getUint32(1,true)&0x7fffffff;
    const controller=bytes[5],location=bytes[6],sequence=bytes[7],key=slot(controller,sequence);
    const validField=controller<=1&&location===MZONE&&sequence<7;
    if(opcode===62){
      if(validField&&code>0&&this.arrived.get(key)===code)this.completing.set(key,code);
      return;
    }
    if(opcode===53){
      if(validField&&bytes.length>=10&&!faceUp(bytes[9]))this.clearSlot(key);
      return;
    }
    if(opcode===60||opcode===64){
      if(validField)this.clearSlot(key);
      return;
    }
    if(bytes.length<17)return;
    const fromConfirmed=validField&&code>0&&this.confirmed.get(key)===code;
    if(validField)this.clearSlot(key);
    const toController=bytes[9],toSequence=bytes[11];
    if(toController>1||bytes[10]!==MZONE||toSequence>=7)return;
    const destination=slot(toController,toSequence);
    this.clearSlot(destination);
    if(!code||!faceUp(bytes[12]))return;
    if(fromConfirmed)this.confirmed.set(destination,code);
    else if(controller<=1&&location===EXTRA)this.arrived.set(destination,code);
  }

  present(cards:readonly ComboCard[]):boolean {
    return cards.some(card=>card.controller===1&&card.location===MZONE&&faceUp(card.position)&&
      card.code>0&&this.confirmed.get(slot(card.controller,card.sequence))===card.code);
  }

  private clearSlot(key:number):void {
    this.arrived.delete(key);this.completing.delete(key);this.confirmed.delete(key);
  }
}
