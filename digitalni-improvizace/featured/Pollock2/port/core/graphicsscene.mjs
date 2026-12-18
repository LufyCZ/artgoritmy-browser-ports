import {Signals} from './utils.mjs';
import {solid} from '../qt/color.mjs';
export class GraphicsScene extends Signals {
  constructor(){super();this.rect={x:0,y:0,width:600,height:600};this.background=solid([65535,65535,65535,65535]);this.curves=[];this.serial=0;}
  addItem(curve){if(curve.scene!==this){curve.scene=this;curve.order=this.serial++;this.curves.push(curve);}}
  removeItem(curve){this.curves=this.curves.filter(c=>c!==curve);curve.scene=null;curve.selected=false;}
  items(){return this.curves.slice().sort((a,b)=>b.z-a.z||b.order-a.order);}
  selectedItems(){return this.items().filter(c=>c.selected);}
  clearSelection(){for(const c of this.curves)c.selected=false;this.emit('selectionChanged');}
}
