// Python 2.7 random.Random: MT19937, init_by_array, and the 53-bit random().
export class Random {
  constructor(seed) { this.mt = new Uint32Array(624); this.seed(seed); }
  seed(value) {
    let key=[];
    if(value === undefined) {
      const bytes=crypto.getRandomValues(new Uint8Array(2500));
      for(let i=bytes.length-4;i>=0;i-=4) key.push(((bytes[i]*0x1000000)+(bytes[i+1]<<16)+(bytes[i+2]<<8)+bytes[i+3])>>>0);
    } else {
      let n=BigInt(value); if(n<0n)n=-n;
      do {key.push(Number(n&0xffffffffn));n>>=32n;} while(n);
    }
    const mt=this.mt; mt[0]=19650218;
    for(let i=1;i<624;i++) mt[i]=(Math.imul(1812433253,mt[i-1]^(mt[i-1]>>>30))+i)>>>0;
    let i=1,j=0;
    for(let k=Math.max(624,key.length);k>0;k--) {
      mt[i]=((mt[i]^Math.imul(mt[i-1]^(mt[i-1]>>>30),1664525))+key[j]+j)>>>0;
      if(++i>=624){mt[0]=mt[623];i=1;} if(++j>=key.length)j=0;
    }
    for(let k=623;k>0;k--) {
      mt[i]=((mt[i]^Math.imul(mt[i-1]^(mt[i-1]>>>30),1566083941))-i)>>>0;
      if(++i>=624){mt[0]=mt[623];i=1;}
    }
    mt[0]=0x80000000; this.index=624;
  }
  uint32() {
    const mt=this.mt;
    if(this.index>=624) {
      for(let i=0;i<624;i++) {
        const y=((mt[i]&0x80000000)|(mt[(i+1)%624]&0x7fffffff))>>>0;
        mt[i]=(mt[(i+397)%624]^(y>>>1)^((y&1)?0x9908b0df:0))>>>0;
      }
      this.index=0;
    }
    let y=mt[this.index++]; y^=y>>>11; y^=(y<<7)&0x9d2c5680; y^=(y<<15)&0xefc60000; y^=y>>>18; return y>>>0;
  }
  random() { return ((this.uint32()>>>5)*67108864+(this.uint32()>>>6))/9007199254740992; }
  randint(a,b) { return a+Math.floor(this.random()*(b-a+1)); }
  choice(values) { if(!values.length)throw new Error('list index out of range'); return values[Math.floor(this.random()*values.length)]; }
}
