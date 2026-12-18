export const point = (X = -1, Y = -1) => ({X, Y});
export const equal = (a, b) => a.X === b.X && a.Y === b.Y;
export class FillLine {
  constructor(start = point(), end = point(), real = true) { this.Start = {...start}; this.End = {...end}; this.Real = real; }
  get IsStartEmpty() { return equal(this.Start, point()); }
  get IsEndEmpty() { return equal(this.End, point()); }
  get IsEmpty() { return this.IsStartEmpty || this.IsEndEmpty; }
  *points() {
    const p = {...this.Start}, dx = Math.sign(this.End.X - p.X), dy = Math.sign(this.End.Y - p.Y);
    yield {...p};
    while (!equal(p, this.End)) { p.X = (p.X+dx)|0; p.Y = (p.Y+dy)|0; yield {...p}; }
  }
  getPoints() { return [...this.points()]; }
  contains(p) { if (!this.Real) return false; for (const v of this.points()) if(equal(p,v)) return true; return false; }
  intersects(line) {
    if (!this.Real) return false;
    for (const v of this.points()) { if(equal(v,this.End)) break; if(line.contains(v)) return true; }
    return false;
  }
  Equals(line) { return equal(this.Start,line.Start) && equal(this.End,line.End) || equal(this.Start,line.End) && equal(this.End,line.Start); }
  isOpossiteDirection(fl) {
    const f = Math.fround;
    function normalize(line) {
      const x=f((line.End.X-line.Start.X)|0), y=f((line.End.Y-line.Start.Y)|0);
      const n=f(Math.sqrt(f(f(x*x)+f(y*y))));
      return [f(x/n), f(y/n)];
    }
    const a=normalize(this), b=normalize(fl);
    return a[0] === f(-b[0]) && a[1] === f(-b[1]);
  }
  draw(g,size) {
    const half=Math.trunc(size/2);
    g.arrow((Math.imul(this.Start.X,size)+half)|0,(Math.imul(this.Start.Y,size)+half)|0,(Math.imul(this.End.X,size)+half)|0,(Math.imul(this.End.Y,size)+half)|0,
      this.Real ? [0,0,255,255] : [173,216,230,255], !this.Real);
  }
}
export function addToFillOrder(fillOrder, p) {
  if (!fillOrder.length) { const line=new FillLine(); line.Start={...p}; fillOrder.push(line); return; }
  const last=fillOrder.at(-1);
  const absDifference=(a,b)=>{
    const difference=(a-b)|0;
    if(difference===-2147483648) throw new Error('Negating the minimum value of a twos complement number is invalid.');
    return Math.abs(difference);
  };
  const straight=(a,b) => { const x=absDifference(a.X,b.X), y=absDifference(a.Y,b.Y); return x===y && x!==0 || x===0 && y>0 || x>0 && y===0; };
  if(fillOrder.length===1 && fillOrder[0].IsEndEmpty) { if(straight(last.Start,p)) fillOrder[0].End={...p}; return; }
  const line=new FillLine(last.End,p);
  if(fillOrder.some(current=>current.Equals(line))) return;
  line.Real=straight(line.Start,line.End);
  for(const current of fillOrder) {
    if(line.intersects(current) && !current.Equals(last)) line.Real=false;
    if(line.intersects(current) && line.isOpossiteDirection(current)) line.Real=false;
    if(current.contains(p)) return;
  }
  fillOrder.push(line);
}
