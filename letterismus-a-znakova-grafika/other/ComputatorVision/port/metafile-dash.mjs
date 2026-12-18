const stock = {
  1:[18,6],
  2:[3,3],
  3:[9,6,3,6],
  4:[9,3,3,3,3,3],
  8:[1,1],
};

export function dashPattern(style,custom) {
  const steps = custom ? custom.map(n=>3*n) : stock[style];
  if (!steps?.length) return null;
  const ends = [];
  let length = 0;
  for (const n of steps) ends.push(length+=n);
  return {ends,length,period:steps.length%2 ? 2*length : length};
}

export function dashPosition(pattern,phase) {
  let at = phase%pattern.period;
  if (at<0) at += pattern.period;
  const invert = at>=pattern.length;
  if (invert) at -= pattern.length;
  let lo=0, hi=pattern.ends.length;
  while (lo<hi) {
    const m=(lo+hi)>>1;
    if (pattern.ends[m]<=at) lo=m+1;
    else hi=m;
  }
  return ((lo%2)===0)!==invert;
}

export function dashGeometry(a,b,q,r) {
  const direction = b>a?1:-1;
  const project = (major,minor) => {
    const base = Math.floor(major), fraction=major-base;
    const offset=Math.abs(minor-Math.ceil(minor-0.5));
    const forward=direction>0 && offset ? fraction!==0 && fraction>=0.5-offset : fraction>0.5+offset;
    return base+Number(forward);
  };
  const start=project(a,q), end=project(b,r);
  return {start,direction,count:Math.max(0,direction*(end-start))};
}
