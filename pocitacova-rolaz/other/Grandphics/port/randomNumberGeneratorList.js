import { RandomGeneratorRadio } from './randomNumberGeneratorRadio.js';
import { roundInt } from './functions.js';
export class RandomGeneratorList extends RandomGeneratorRadio {
  constructor(items){super(items);this.checks=items.map((_,i)=>i===0);this.checked_count=1;this.last_checked=this.real_position=0;this.max_value=0;}
  getIntValue(){return this.real_position;}
  setChecks(s){this.checks=this.items.map((_,i)=>s[i]==='t');}
  select(index,checked) {
    if(this.random_type) {
      const states=this.checks.slice();states[index]=checked;this.checked_count=0;
      for(let i=0;i<this.items.length;i++){
        if(states[i]){this.checked_count++;if(!this.checks[i]){this.checks[i]=true;this.last_checked=i;}}
        else if(this.checks[i]){
          const next=[...this.checks.keys()].slice(i+1).concat([...this.checks.keys()].slice(0,i)).find(j=>this.checks[j]);
          if(next===undefined){states[i]=true;this.checked_count++;this.last_checked=i;}
          else{this.checks[i]=false;this.last_checked=next;}
          this.real_position=this.last_checked;
        }
      }
    } else {this.checks=this.items.map((_,i)=>i===index);this.checked_count=1;this.last_checked=this.real_position=index;}
    this.max_value=this.checked_count-1;
  }

  genIntValue(frozen) {
    if(arguments.length) {
      if(frozen)return;
      this.genIntValue();let position=-1,i=0;
      while(i<this.items.length&&position<this.int_value){if(this.checks[i++])position++;}
      this.real_position=i-1;
    } else if(!this.random_type) {this.int_value++;if(this.int_value>=this.checked_count)this.int_value=0;this.value=this.int_value;}
    else {this.genValue();this.value=this.int_value=roundInt(this.value,this.round_type);}
  }
  readConfig(s,k) {
    super.readConfig(s,k);this.checked_count=+(s[k+'_checked_count']??1);this.last_checked=+(s[k+'_last_checked']??0);this.real_position=+(s[k+'_real_position']??0);
    this.setChecks(s[k+'_checks']??('t'+'f'.repeat(Math.max(0,this.items.length-1))));
  }
  saveConfig(s,k){super.saveConfig(s,k);s[k+'_value']=String(this.getIntValue());s[k+'_checked_count']=String(this.checked_count);s[k+'_last_checked']=String(this.last_checked);s[k+'_real_position']=String(this.real_position);s[k+'_checks']=this.checks.map(x=>x?'t':'f').join('');}
  configureValue(){
    if(!this.random_type){let v=roundInt(this.param1*this.modifier_mult+this.modifier_add);v=Math.max(0,Math.min(this.items.length-1,v));this.setValue(v);this.select(v,true);this.modifier_add=0;this.modifier_mult=1;}
  }
  rebuildItems(items,index) {
    if(index!==undefined){
      if(this.items.length<=1||index<0||index>=this.items.length)return;
      if(this.checks[index])this.checked_count--;
      this.checks.splice(index,1);this.items=items;this.max_value=this.checked_count-1;
      if(this.checked_count===0){this.checked_count=1;this.checks[0]=true;this.last_checked=this.real_position=0;this.max_value=0;}
      else this.genIntValue(false);
    }else if(items.length===this.items.length)this.items=items;
    else if(items.length<this.items.length){
      this.checks.length=items.length;this.items=items;this.checked_count=this.checks.filter(Boolean).length;
      if(this.checked_count===0){this.checked_count=1;this.checks[0]=true;this.last_checked=this.real_position=0;this.max_value=0;}
      else this.genIntValue(false);
    }else{this.checks=items.map((_,i)=>this.checks[i]??false);this.items=items;}
  }
}
