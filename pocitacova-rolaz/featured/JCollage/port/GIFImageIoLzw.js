import { javaError } from './BufferedImage.js';

export function decodeImageIoLzw(readBlock,minSize,emit) {
  const clear=1<<minSize, end=clear+1, limit=4096;
  const parent=new Int16Array(limit), suffix=new Uint8Array(limit);
  const first=new Uint8Array(limit), length=new Uint16Array(limit);
  const sequence=new Uint8Array(limit);
  let bits,next,previous;
  const reset=()=>{
    bits=minSize+1;
    next=end+1;
    previous=-1;
    parent.fill(-1);
    length.fill(1);
    for(let i=0;i<clear;i++)suffix[i]=first[i]=i;
  };
  reset();

  // ImageIO seeds the entire lookahead from the first sub-block, including
  // zero padding when it contains fewer than four bytes. Subsequent
  // sub-blocks are fetched during refill, even on the end code.
  let block=readBlock(), cursor=4, used=0, ended=false;
  let buffer=0;
  for(let i=0;i<4;i++)buffer|=(block[i]??0)<<(i*8);
  const codeAtCursor=()=>{
    if(used+bits>32)return end;
    const code=(buffer>>>used)&((1<<bits)-1);
    used+=bits;
    while(!ended&&used>=8){
      buffer>>>=8;
      used-=8;
      if(cursor>=block.length){
        block=readBlock();
        cursor=0;
        if(!block.length){ended=true;break;}
      }
      buffer|=block[cursor++]<<24;
    }
    return code;
  };

  while(true){
    let code=codeAtCursor();
    if(code===clear){
      reset();
      code=codeAtCursor();
    }
    if(code===end)return;
    if(previous>=0&&next<limit){
      // Out-of-sequence codes use the previous string's first byte for the
      // new entry, and undefined entries decode as single-byte strings.
      suffix[next]=first[code<next?code:previous];
      first[next]=first[previous];
      length[next]=length[previous]+1;
      parent[next++]=previous;
      if(next===(1<<bits)&&next<limit)bits++;
    }
    const size=length[code];
    for(let i=size-1,item=code;i>=0;i--){
      if(item<0)throw javaError('ArrayIndexOutOfBoundsException','-1');
      sequence[i]=suffix[item];
      item=parent[item];
    }
    emit(sequence,size);
    previous=code;
  }
}
