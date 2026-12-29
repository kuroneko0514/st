// Original std::mt19937 seed sequence + mtrandom.h rejection sampling.
export class HostRandom {
  values=new Uint32Array(624);at=624;
  constructor(seed:number){this.values[0]=seed>>>0;for(let i=1;i<624;i++)this.values[i]=(Math.imul(1812433253,this.values[i-1]^(this.values[i-1]>>>30))+i)>>>0;}
  next(){if(this.at===624){for(let i=0;i<624;i++){const y=(this.values[i]&0x80000000)|(this.values[(i+1)%624]&0x7fffffff);this.values[i]=this.values[(i+397)%624]^(y>>>1)^((y&1)?0x9908b0df:0);}this.at=0;}let y=this.values[this.at++];y^=y>>>11;y^=(y<<7)&0x9d2c5680;y^=(y<<15)&0xefc60000;y^=y>>>18;return y>>>0;}
  shuffle(codes:number[]){for(let i=0;i<codes.length-1;i++){const width=codes.length-i,max=0xffffffff-0xffffffff%width;let value=this.next();while(value>=max)value=this.next();const at=i+value%width;[codes[i],codes[at]]=[codes[at],codes[i]];}}
}
