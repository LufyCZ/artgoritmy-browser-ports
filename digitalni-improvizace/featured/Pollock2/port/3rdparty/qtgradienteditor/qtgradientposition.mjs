import {el,button} from '../../gui/widgets.mjs';
import {clamp,qRound} from '../../core/utils.mjs';
import {bindSpinWheel} from '../../qt/wheel.mjs';

const precision=1000;
const stepSize=.01;
const rounded=value=>qRound(value*precision)/precision;

// The Qt control's range is derived from the extreme selected stops, not
// from the current stop alone. Keep the unformatted value between steps.
export class QtGradientPosition {
  constructor(model,label,tr){
    this.model=model;
    this.min=0;
    this.max=1;
    this.value=0;
    this.input=el('input',{type:'text',role:'spinbutton',inputMode:'decimal','aria-label':label,title:label});
    this.up=button('',()=>this.step(1),tr('Increase position'));
    this.down=button('',()=>this.step(-1),tr('Decrease position'));
    for(const b of [this.up,this.down]){
      b.tabIndex=-1;
      b.onmousedown=e=>e.preventDefault();
    }
    const steppers=el('span',{class:'gradient-position-arrows'},this.up,this.down);
    this.element=el('span',{class:'gradient-position'},this.input,steppers);
    this.input.onblur=()=>this.commitDraft();
    this.input.onkeydown=e=>{
      const steps={ArrowUp:1,ArrowDown:-1,PageUp:10,PageDown:-10}[e.key];
      if(steps!==undefined){
        e.preventDefault();
        this.step(steps);
      }else if(e.key==='Enter'){
        e.preventDefault();
        this.commitDraft();
      }
    };
    bindSpinWheel(this.input,steps=>{
      if(this.validDraft()===undefined)this.render();
      else this.step(steps);
    },this.element);
    this.sync();
  }
  sync(){
    if(this.applying)return;
    const stop=this.model.currentStop();
    if(!stop){
      this.stop=null;
      this.actual=undefined;
      this.render();
      return;
    }
    if(stop!==this.stop||stop.pos!==this.actual){
      this.stop=stop;
      this.actual=stop.pos;
      this.value=rounded(stop.pos);
    }
    const first=this.model.firstSelected(),last=this.model.lastSelected(),pos=stop.pos;
    this.min=first?rounded(first.pos===0?pos:Math.max(0,pos-first.pos-.0004999)):0;
    this.max=last?rounded(last.pos===1?pos:Math.min(1,pos+1-last.pos+.0004999)):1;
    this.value=clamp(this.value,this.min,this.max);
    this.render();
  }
  render(){
    this.input.disabled=!this.stop;
    this.input.value=this.value.toFixed(3);
    this.input.setAttribute('aria-valuemin',String(this.min));
    this.input.setAttribute('aria-valuemax',String(this.max));
    this.input.setAttribute('aria-valuenow',String(rounded(this.value)));
    this.up.disabled=!this.stop||this.value>=this.max;
    this.down.disabled=!this.stop||this.value<=this.min;
  }
  validDraft(){
    const t=this.input.value.trim();
    if(!/^(?:\d+(?:\.\d{0,3})?|\.\d{1,3})$/.test(t))return undefined;
    const value=Number(t);
    return value>=this.min&&value<=this.max?value:undefined;
  }
  commitDraft(){
    if(this.stop&&this.input.value!==this.value.toFixed(3)){
      const draft=this.validDraft();
      if(draft!==undefined)this.commit(draft);
    }
    this.render();
  }
  step(steps){
    if(!this.stop)return;
    const base=this.input.value===this.value.toFixed(3)?this.value:this.validDraft()??this.value;
    this.commit(clamp(base+steps*stepSize,this.min,this.max));
  }
  commit(value){
    const stop=this.stop;
    if(value!==this.value){
      this.applying=true;
      try{this.model.moveStops(value);}finally{this.applying=false;}
      if(stop===this.model.currentStop()){
        this.actual=stop.pos;
        this.value=stop.pos===value?value:rounded(stop.pos);
      }
    }
    this.sync();
  }
}
