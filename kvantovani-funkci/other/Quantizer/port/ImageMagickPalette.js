// ImageMagick 7.0.6-7's associated-RGBA color cube and Riemersma assignment.
// Copyright ImageMagick Studio LLC. See ImageMagick-LICENSE.txt.
const Q=65535, unit=1/Q, f=Math.fround;
const clamp = x => f(Math.min(Q,Math.max(0,x)));
const byte = q => Math.floor(clamp(q)/257+0.5);
const octant = ([r,g,b,a], bit) =>
  ((r>>bit)&1) | (((g>>bit)&1)<<1) | (((b>>bit)&1)<<2) | (((a>>bit)&1)<<3);
const node = (parent,id) => ({parent,id,children:[],error:0,count:0,totals:[0,0,0,0],index:-1});
const postorder = (n, visit) => {
  for (const child of n.children) if (child) postorder(child,visit);
  visit(n);
};

function classifyInput(rgba) {
  let gray=true, dither=false;
  const seen=new Set();
  for (let i=0; i<rgba.length; i+=4) {
    const [r,g,b,a]=[rgba[i],rgba[i+1],rgba[i+2],rgba[i+3]];
    if (r!==g || r!==b) gray=false;
    if (!dither) {
      seen.add(a===0 ? '0' : [r,g,b,a].join(','));
      if (seen.size>256) dither=true;
    }
    if (dither && !gray) break;
  }
  return {gray,dither};
}

function associated(rgba,at) {
  const a=rgba[at+3];
  if (a===Q) return [rgba[at],rgba[at+1],rgba[at+2],a];
  const k=unit*a;
  return [k*rgba[at],k*rgba[at+1],k*rgba[at+2],a];
}

function colorTree(rgba,width,height,gray) {
  const root=node(null,-1);
  root.parent=root;
  let nodes=1, unique=0, depth=8, initial=true;
  function prune(n) {
    postorder(n, child => {
      const p=child.parent;
      p.count+=child.count;
      for (let c=0;c<4;c++) p.totals[c]+=child.totals[c];
      p.children[child.id]=undefined;
      nodes--;
    });
  }
  function truncate(n,level,target) {
    if (level>target) prune(n);
    else for (const child of n.children) if (child) truncate(child,level+1,target);
  }
  function colors() {
    let count=0;
    postorder(root,n=>{if(n.count)count++;});
    return count;
  }
  for (let y=0;y<height;y++) {
    if (nodes>266817 && depth>1) truncate(root,0,--depth);
    const end=(y+1)*width*4;
    for (let i=y*width*4;i<end;) {
      let n=root, half=32768, stop=i+4;
      const a=rgba[i+3];
      while (stop<end && a===rgba[stop+3] &&
        (a===0 || (rgba[i]===rgba[stop] && rgba[i+1]===rgba[stop+1] && rgba[i+2]===rgba[stop+2]))) stop+=4;
      const count=(stop-i)/4;
      const color=associated(rgba,i), bytes=color.map(byte);
      let mr=32767.5, mg=mr, mb=mr, ma=mr;
      for (let bit=7;bit>=8-depth;bit--) {
        half*=0.5;
        const index=octant(bytes,bit);
        mr+=index&1 ? half : -half;
        mg+=index&2 ? half : -half;
        mb+=index&4 ? half : -half;
        ma+=index&8 ? half : -half;
        if (!n.children[index]) {
          n.children[index]=node(n,index);
          nodes++;
          if (bit===8-depth) unique++;
        }
        n=n.children[index];
        const r=unit*(color[0]-mr), g=unit*(color[1]-mg), b=unit*(color[2]-mb), a=unit*(color[3]-ma);
        n.error+=count*Math.sqrt(r*r+g*g+b*b+a*a);
        root.error+=n.error;
      }
      n.count+=count;
      for (let c=0;c<4;c++) n.totals[c]+=count*unit*clamp(color[c]);
      i=stop;
    }
    if (initial && unique>256) {
      initial=false;
      depth=gray ? 8 : 5;
      truncate(root,0,depth);
    }
  }
  const reduced=unique>256;
  if (reduced) {
    const errors=[];
    postorder(root,n=>errors.push(n.error));
    errors.sort((a,b)=>a-b);
    let cutoff=errors.length>282 ? errors[errors.length-282] : 0;
    let count=unique;
    while (count>256) {
      let next=root.error-1;
      postorder(root,n=>{
        if (n!==root && n.error<=cutoff) prune(n);
        else next=Math.min(next,n.error);
      });
      count=colors();
      cutoff=next;
    }
  }
  const palette=[];
  postorder(root,n=>{
    if (!n.count) return;
    const reciprocal=1/n.count, a=f(reciprocal*Q*n.totals[3]);
    const gamma=a===Q ? 1 : a===0 ? 1e15 : 1/(unit*a);
    const scale=reciprocal*gamma*Q;
    n.index=palette.length;
    palette.push([f(scale*n.totals[0]),f(scale*n.totals[1]),f(scale*n.totals[2]),a]);
  });
  return {root,palette,reduced};
}

function hilbert(width,height,visit) {
  const directions=[[1,2,0],[0,3,1],[3,0,2],[2,1,3]]; // 0 west, 1 east, 2 south, 3 north
  let x=0,y=0;
  function step(dir) {
    if (x>=0 && y>=0 && x<width && y<height) visit(y*width+x);
    if (dir===0) x--;
    else if (dir===1) x++;
    else if (dir===2) y++;
    else if (dir===3) y--;
  }
  // The headings use the native 1-level steps and the corresponding subcurves.
  const sub = [[3,0,0,2],[2,1,1,3],[1,2,2,0],[0,3,3,1]];
  function walk(level,heading) {
    const steps=directions[heading];
    if (level===1) {
      for (const dir of steps) step(dir);
    } else {
      const children=sub[heading];
      for (let i=0;i<3;i++) {
        walk(level-1,children[i]);
        step(steps[i]);
      }
      walk(level-1,children[3]);
    }
  }
  const levels=1+Math.floor(Math.log2(Math.max(width,height)));
  if (levels) walk(levels,3);
  step(-1);
}

export function quantizePalette(rgba,width,height,{ditherWhenReduced=true,reference=null}={}) {
  const {gray,dither}=classifyInput(reference??rgba);
  const {root,palette,reduced}=reference
    ? colorTree(reference,reference.length/4,1,gray)
    : colorTree(rgba,width,height,gray);
  const indices=new Uint8Array(width*height);
  const assocPalette=palette.map(p=>associated(p,0));
  function nearest(color,bytes) {
    let branch=root;
    for (let bit=7;bit>0;bit--) {
      const child=branch.children[octant(bytes,bit)];
      if (!child) break;
      branch=child;
    }
    const alpha=unit*color[3];
    // The delegate's closest-color metric multiplies the target's already
    // associated RGB by its alpha again. The error queue uses one association.
    const target=[alpha*color[0],alpha*color[1],alpha*color[2],color[3]];
    let best=0, distance=Infinity;
    postorder(branch.parent,n=>{
      if (n.index<0) return;
      const p=assocPalette[n.index];
      const r=p[0]-target[0], g=p[1]-target[1], b=p[2]-target[2], a=p[3]-target[3];
      const error=r*r+g*g+b*b+a*a;
      if (error<=distance) { best=n.index; distance=error; }
    });
    return best;
  }
  if (ditherWhenReduced && (reference || dither && reduced)) {
    const cache=new Int16Array(1<<24);
    cache.fill(-1);
    const weights=new Float64Array(16), errors=new Float64Array(64);
    const step=Math.exp(Math.log(Q+1)/15);
    for (let i=15,w=1;i>=0;i--,w*=step) weights[i]=1/w;
    const sum=weights.reduce((a,b)=>a+b,0);
    for (let i=0;i<16;i++) weights[i]/=sum;
    weights[0]+=1-weights.reduce((a,b)=>a+b,0);
    hilbert(width,height,i=>{
      const color=associated(rgba,i*4);
      for (let j=0;j<16;j++) for (let c=0;c<4;c++) color[c]+=weights[j]*errors[j*4+c];
      for (let c=0;c<4;c++) color[c]=clamp(color[c]);
      const bytes=color.map(byte);
      const key=(bytes[0]>>2)|((bytes[1]>>2)<<6)|((bytes[2]>>2)<<12)|((bytes[3]>>2)<<18);
      if (cache[key]<0) cache[key]=nearest(color,bytes);
      const index=cache[key];
      indices[i]=index;
      errors.copyWithin(0,4);
      for (let c=0;c<4;c++) errors[60+c]=color[c]-assocPalette[index][c];
    });
  } else {
    const cache=new Map();
    for (let i=0;i<indices.length;i++) {
      const color=associated(rgba,i*4), key=color.join(',');
      let index=cache.get(key);
      if (index===undefined) {
        index=nearest(color,color.map(byte));
        // Full-size MAP exports can contain millions of distinct samples.
        // Keep repeated-color lookup bounded without changing assignment.
        if (cache.size<262144) cache.set(key,index);
      }
      indices[i]=index;
    }
  }
  return {indices,palette};
}
