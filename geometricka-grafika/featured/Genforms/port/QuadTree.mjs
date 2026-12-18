const names = ["NorthWest", "NorthEast", "SouthWest", "SouthEast"];
export class QuadTree {
  constructor(rect={X:0,Y:0,Width:0,Height:0},parent=null) {
    this.Dimensions={...rect}; this.Parent=parent;
    for(const name of names) this[name]=null;
  }
  get Count() { return 1+names.reduce((n,name)=>n+(this[name]?.Count ?? 0),0); }
  hasChild() { return names.some(name=>this[name]!==null); }
  contains(p) { const d=this.Dimensions; return p.X>=d.X && p.X<d.X+d.Width && p.Y>=d.Y && p.Y<d.Y+d.Height; }
  split(p) {
    if(!this.contains(p)) return false;
    for(const name of names) if(this[name]?.split(p)) return true;
    const d=this.Dimensions, Width=Math.trunc(d.Width/2), Height=Math.trunc(d.Height/2);
    if(Width<2 || Height<2) return true;
    for(let i=0;i<4;i++) this[names[i]]=new QuadTree({X:d.X+(i%2)*Width,Y:d.Y+Math.trunc(i/2)*Height,Width,Height},this);
    return true;
  }
  remove(p) {
    if(!this.contains(p)) return false;
    if(!this.hasChild()) { if(this.Parent) { for(const name of names) this.Parent[name]=null; return true; } }
    else for(const name of names) if(this[name]?.remove(p)) return true;
    return false;
  }
  drawPreview(g,recursive=true) {
    const d=this.Dimensions;
    g.fillRectangle(d.X,d.Y,d.Width-1,d.Height-1,[255,255,255,255]);
    g.rectangle(d.X,d.Y,d.Width-1,d.Height-1,[0,0,0,255]);
    if(recursive) for(const name of names) this[name]?.drawPreview(g);
  }
  async draw(g,order,m,a,p=null) {
    if(!this.hasChild()) {
      const image=await a.getImage(this.Dimensions.Width,m.getNext());
      if(image) { g.drawImage(image,this.Dimensions); if(p) p.step(); }
      return;
    }
    for(const i of order) {
      const child=this[names[i]];
      if(!child) continue;
      if(child.hasChild()) await child.draw(g,order,m,a);
      else {
        const image=await a.getImage(child.Dimensions.Width,m.getNext());
        if(image) { g.drawImage(image,child.Dimensions); if(p) p.step(); }
      }
    }
  }
  updateParent(p=null) { this.Parent=p; for(const name of names) this[name]?.updateParent(this); }
}
export { names as childNames };
