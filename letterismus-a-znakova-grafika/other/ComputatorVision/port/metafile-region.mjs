const malformed = () => new Error('Metafile is not valid.');

export function readRegionRectangles(args, start, length) {
  const u = at => args.getUint32(at, true), i = at => args.getInt32(at, true);
  if (length > args.byteLength - start || length < 32 || u(start) !== 32 || u(start + 4) !== 1) throw malformed();
  const count = u(start + 8);
  if (count > Math.floor((length - 32) / 16)) throw malformed();
  const boxes = [];
  for (let n = 0, at = start + 32; n < count; n++, at += 16) {
    boxes.push([i(at),i(at + 4),i(at + 8),i(at + 12)]);
  }
  return boxes;
}

export function readWmfRegion(args) {
  const u = at => args.getUint16(at,true), s = at => args.getInt16(at,true);
  if (args.byteLength < 22 || u(2) !== 6) throw malformed();
  const count = s(10), boxes = [];
  if (count < 0 || count > Math.floor((args.byteLength-22)/8)) throw malformed();
  for (let scan = 0, at = 22; scan < count; scan++) {
    const n = u(at), top = s(at+2), bottom = s(at+4);
    const end = at + 6 + n*2;
    if (n % 2 || end + 2 > args.byteLength || u(end) !== n) throw malformed();
    for (at += 6; at < end; at += 4) boxes.push([s(at),top,s(at+2),bottom]);
    at += 2;
  }
  return boxes;
}

function bandsOf(boxes) {
  const events = [];
  for (const [ax,ay,bx,by] of boxes) {
    if (ax === bx || ay === by) continue;
    const interval = [Math.min(ax,bx),Math.max(ax,bx)];
    events.push([Math.min(ay,by),true,interval], [Math.max(ay,by),false,interval]);
  }
  events.sort((a,b) => a[0] - b[0]);
  const active = new Set(), bands = [];
  let prior = events[0]?.[0];
  for (const [y,enter,interval] of events) {
    if (y > prior && active.size) {
      const spans = [];
      for (const [x0,x1] of [...active].sort((a,b) => a[0] - b[0])) {
        const tail = spans.at(-1);
        if (tail && x0 <= tail[1]) tail[1] = Math.max(x1,tail[1]);
        else spans.push([x0,x1]);
      }
      bands.push({top:prior,bottom:y,spans});
    }
    if (enter) active.add(interval);
    else active.delete(interval);
    prior = y;
  }
  return bands;
}

function intersect(a,b) {
  const out = [];
  for (let i = 0, j = 0; i < a.length && j < b.length;) {
    const lo = Math.max(a[i][0],b[j][0]), hi = Math.min(a[i][1],b[j][1]);
    if (lo < hi) out.push([lo,hi]);
    if (a[i][1] < b[j][1]) i++;
    else j++;
  }
  return out;
}

export function paintRegion(target, boxes, brush, invert = false, frame = null, rawWmf = false, sample=null) {
  if ((!invert && brush === null) || (frame && frame.some(n => n <= 0))) return;
  const {pixels,width,height,clip} = target;
  const bands = bandsOf(boxes);
  const mat = frame && bands.map(({spans}) => spans.map(([l,r]) => [l + frame[0],r - frame[0]]).filter(([l,r]) => l < r));
  let first = 0;
  for (const {top,bottom,spans} of bands) for (let y = Math.max(0,top); y < Math.min(height,bottom); y++) {
    let interior = [];
    if (frame) {
      // Frame the union, not the individual rectangles. The interior kept
      // unpainted must have a complete frame-sized neighborhood in it.
      const lo = y - frame[1], hi = y + frame[1] + 1;
      while (first < bands.length && bands[first].bottom <= lo) first++;
      let covered = lo;
      for (let i = first; covered < hi && i < bands.length && bands[i].top <= covered; i++) {
        interior = i === first ? mat[i] : intersect(interior,mat[i]);
        covered = bands[i].bottom;
        if (!interior.length) break;
      }
      if (covered < hi) interior = [];
    }
    let i = 0;
    for (const [l,r] of spans) for (let x = Math.max(0,l); x < Math.min(width,r); x++) {
      while (i < interior.length && x >= interior[i][1]) i++;
      if (i < interior.length && x >= interior[i][0]) continue;
      const at = y * width + x;
      if (clip && !clip[at]) continue;
      if (invert) pixels[at]=(pixels[at]^0xffffff)&(rawWmf?0xffffff:0xffffffff);
      else {
        const color=sample?sample(x,y):brush;
        if (color!==null) pixels[at]=target.mix?target.mix(color,pixels[at]):color;
      }
    }
  }
}
