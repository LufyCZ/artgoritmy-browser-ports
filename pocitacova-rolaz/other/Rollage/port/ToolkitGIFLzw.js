// AWT's GIF decoder keeps the final dictionary slot writable at 12 bits.
// It also starts with a previous code of zero and uses a dummy dictionary
// insertion after Clear, affecting streams that omit the initial Clear.
export function decodeToolkitIndices(data,minSize,emit,capacity) {
  const clear=1<<minSize, end=clear+1, limit=4096;
  const parent=new Uint16Array(limit), suffix=new Uint8Array(limit);
  const stack=new Uint8Array(limit+1);
  let bits=minSize+1, next=end+1, previous=0, first=0;
  let cursor=0, buffer=0, available=0, written=0;
  while(written<capacity){
    while(available<bits){
      if(cursor===data.length)return 'exhausted';
      buffer|=data[cursor++]<<available;
      available+=8;
    }
    const code=buffer&((1<<bits)-1);
    buffer>>>=bits;
    available-=bits;
    if(code===clear){
      bits=minSize+1;
      next=end;
      continue;
    }
    if(code===end||code>next)return 'stopped';

    let node=code, count=0;
    if(code===next){
      stack[count++]=first;
      node=previous;
    }
    while(node>=clear){
      if(count===limit)return 'stopped';
      stack[count++]=suffix[node];
      node=parent[node];
    }
    first=node&255;
    stack[count++]=first;
    while(count&&written<capacity){emit(stack[--count]);written++;}
    parent[next]=previous;
    suffix[next++]=first;
    previous=code;
    if(next>=(1<<bits)){
      if(bits<12)bits++;
      else next=limit-1;
    }
  }
  return 'complete';
}
