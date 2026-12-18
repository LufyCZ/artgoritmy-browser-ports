import {el} from '../../gui/widgets.mjs';
import {clamp,qRound} from '../../core/utils.mjs';

// The original strip's 176 logical pixels are scaled to the wider browser
// strip. Keep the Qt integer pixel mapping for thumb position and dragging.
const width=176;
const endExtent=17;
const minGrip=18;
const singleStep=4;
const thumbDragMargin=132; // Windows style's 1.375 × 96 DPI.
const pressDelay=500;
const repeatInterval=50;
const pct=v=>(v*100/width)+'%';

export class QtGradientScrollBar {
  constructor(controls,pageStep,onChange){
    this.pageStep=pageStep;
    this.onChange=onChange;
    this.value=this.max=0;
    this.before=el('span',{class:'gradient-scroll-before','aria-hidden':'true'});
    this.thumb=el('span',{class:'gradient-scroll-thumb','aria-hidden':'true'});
    this.after=el('span',{class:'gradient-scroll-after','aria-hidden':'true'});
    const bar=this.element=el('div',{class:'gradient-scrollbar',role:'scrollbar',tabIndex:0,
      'aria-label':'Gradient stops scroll','aria-controls':controls,
      'aria-orientation':'horizontal','aria-valuemin':'0'},this.before,this.thumb,this.after);
    bar.hidden=true;
    bar.onkeydown=e=>{
      const moves={ArrowLeft:-singleStep,ArrowDown:-singleStep,ArrowRight:singleStep,ArrowUp:singleStep,
        PageUp:-this.pageStep,PageDown:this.pageStep};
      if(e.key==='Home')this.aim(0);
      else if(e.key==='End')this.aim(this.max);
      else if(Object.hasOwn(moves,e.key))this.aim(this.value+moves[e.key]);
      else return;
      e.preventDefault();
    };
    bar.onpointerdown=e=>{
      if(e.button||!this.max||this.press)return;
      e.preventDefault();
      bar.focus({preventScroll:true});
      bar.setPointerCapture(e.pointerId);
      const x=clamp(this.coordinate(e),0,width-1);
      const hit=this.hit(x);
      this.press={id:e.pointerId,hit,offset:x-this.left,outside:false,startValue:this.value,
        target:this.valueAt(x-Math.floor((this.grip-1)/2))};
      if(hit!=='thumb')this.activatePress();
    };
    bar.onpointermove=e=>{
      const press=this.press;
      if(press?.id!==e.pointerId)return;
      const x=this.coordinate(e);
      const {top,bottom}=bar.getBoundingClientRect();
      if(press.hit==='thumb'){
        const beyond=x<-thumbDragMargin||x>=width+thumbDragMargin||
          e.clientY<top-thumbDragMargin||e.clientY>=bottom+thumbDragMargin;
        this.aim(beyond?press.startValue:this.valueAt(x-press.offset));
        return;
      }
      const outside=e.clientY<top||e.clientY>=bottom||this.hit(x)!==press.hit;
      if(outside===press.outside)return;
      press.outside=outside;
      if(outside)this.stopRepeat();
      else this.activatePress();
    };
    const release=e=>{if(this.press?.id===e.pointerId)this.cancel();};
    bar.onpointerup=release;
    bar.onpointercancel=release;
    bar.onlostpointercapture=release;
  }
  coordinate(e){
    const bounds=this.element.getBoundingClientRect();
    return qRound((e.clientX-bounds.left)*width/bounds.width);
  }
  hit(x){
    if(x<0||x>=width)return null;
    if(x<endExtent)return 'before';
    if(x>=width-endExtent)return 'after';
    if(x<this.left)return 'previous';
    if(x>=this.left+this.grip)return 'next';
    return 'thumb';
  }
  valueAt(left){
    return this.span>0?clamp(qRound((left-endExtent)*this.max/this.span),0,this.max):this.value;
  }
  activatePress(){
    this.delay=setTimeout(()=>{
      this.repeat=setInterval(()=>this.pressStep(true),repeatInterval);
      this.pressStep(true);
    },pressDelay);
    this.pressStep(false);
  }
  pressStep(repeating){
    if(!this.element.getClientRects().length){this.cancel();return;}
    const press=this.press;
    const page=press.hit==='next'||press.hit==='previous';
    const step=page?this.pageStep:singleStep;
    const next=this.value+(press.hit==='next'||press.hit==='after'?step:-step);
    // The Windows style stops a held page action at the value under the
    // original click once the next step would be within two pages of it.
    if(repeating&&page&&Math.abs(next-press.target)<2*this.pageStep){
      this.stopRepeat();
      this.aim(press.target);
    }else this.aim(next);
  }
  stopRepeat(){
    clearTimeout(this.delay);
    clearInterval(this.repeat);
  }
  cancel(){
    this.stopRepeat();
    this.press=null;
  }
  aim(value){
    const next=clamp(value,0,this.max);
    if(next!==this.value)this.onChange(next);
  }
  update(value,max){
    this.value=value;
    this.max=max;
    const track=width-2*endExtent;
    this.grip=max?Math.max(minGrip,Math.trunc(this.pageStep*track/(max+this.pageStep))):track;
    this.span=track-this.grip;
    this.left=endExtent+(max?qRound(this.span*value/max):0);
    this.element.hidden=max===0;
    if(!max)this.cancel();
    this.element.setAttribute('aria-valuemax',String(max));
    this.element.setAttribute('aria-valuenow',String(value));
    this.thumb.style.left=pct(this.left);
    this.thumb.style.width=pct(this.grip);
    this.before.style.width=this.after.style.width=pct(endExtent);
    this.before.classList.toggle('inactive',value===0);
    this.after.classList.toggle('inactive',value===max);
  }
}
