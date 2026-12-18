// Keep a logical coordinate for documents too large for a browser scroll layer.
// The scrollbar still spans the whole document, and keyboard and wheel moves
// can address individual document pixels even when the thumb is coarser.
const exactScrollExtent = 2 ** 24;

export class ArtworkScrollAxis {
  constructor(viewport,extent,horizontal,{exactPhysicalRange=false}={}){
    this.viewport=viewport;
    this.extent=extent;
    this.dimension=horizontal?'width':'height';
    this.clientSize=horizontal?'clientWidth':'clientHeight';
    this.layoutSize=horizontal?'offsetWidth':'offsetHeight';
    this.scrollSize=horizontal?'scrollWidth':'scrollHeight';
    this.scrollOffset=horizontal?'scrollLeft':'scrollTop';
    this.exactPhysicalRange=exactPhysicalRange;
    this.size=null;
    this.compressed=false;
    this.last=null;
  }
  setSize(size){
    size=Math.max(0,size);
    if(size===this.size)return;
    const previous=this.position();
    const wasCompressed=this.compressed;
    this.size=size;
    const physical=this.exactPhysicalRange?Math.min(size,exactScrollExtent):size;
    this.extent.style[this.dimension]=physical+'px';
    const laidOut=this.extent[this.layoutSize];
    this.compressed=physical<size || (laidOut>0 && laidOut<size);
    this.last=null;
    if(this.compressed)this.extent.style[this.dimension]=exactScrollExtent+'px';
    if(this.compressed||wasCompressed)this.scrollTo(previous);
  }
  physicalMaximum(){
    return this.viewport[this.scrollSize]-this.viewport[this.clientSize];
  }
  maximum(){
    return this.compressed?Math.max(0,this.size-this.viewport[this.clientSize]):this.physicalMaximum();
  }
  position(){
    const physical=this.viewport[this.scrollOffset];
    const maximum=this.physicalMaximum();
    // At an unscaled CSS endpoint, the browser can report either adjacent
    // even integer. Use the actual document edge for that rounded value.
    if(!this.compressed)return physical===Math.fround(maximum)?maximum:physical;
    if(physical===this.last?.physical)return Math.min(this.last.logical,this.maximum());
    const logical=maximum>0?Math.round(physical*this.maximum()/maximum):0;
    this.last={physical,logical};
    return logical;
  }
  scrollTo(position){
    const logical=Math.max(0,Math.min(position,this.maximum()));
    if(!this.compressed){
      this.viewport[this.scrollOffset]=logical;
      return;
    }
    const maximum=this.maximum();
    const physical=maximum>0?Math.round(logical*this.physicalMaximum()/maximum):0;
    this.viewport[this.scrollOffset]=physical;
    this.last={physical:this.viewport[this.scrollOffset],logical};
  }
}
