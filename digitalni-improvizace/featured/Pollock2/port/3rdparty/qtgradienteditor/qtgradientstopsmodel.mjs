// Based on the bundled Qt gradient editor, Copyright (C) 2012 Nokia Corporation.
// Original LGPL 2.1 / GPL 3.0 notices: app/src/3rdparty/qtgradienteditor/qtgradientstopsmodel.cpp.
import {clamp,clone,qRound,Signals} from '../../core/utils.mjs';
export function stopColor(stops,pos){
  if(!stops.length)return [pos,pos,pos,1].map(v=>qRound(v*65535));
  const index=stops.findIndex(stop=>stop.pos>=pos);
  if(index<0)return clone(stops.at(-1).color);
  const next=stops[index];
  if(index===0||next.pos===pos)return clone(next.color);
  const previous=stops[index-1],weight=(pos-previous.pos)/(next.pos-previous.pos);
  return previous.color.map((v,k)=>qRound((next.color[k]-v)*weight+v));
}
export class QtGradientStopsModel extends Signals {
  constructor(){super();this.list=[];this.selection=new Set();this.current=null;}
  stops(){return this.list.slice().sort((a,b)=>a.pos-b.pos);}
  at(pos){return this.list.find(s=>s.pos===pos)||null;}
  color(pos){return stopColor(this.stops(),pos);}
  selectedStops(){return [...this.selection];}currentStop(){return this.current;}isSelected(s){return this.selection.has(s);}
  addStop(pos,color){pos=clamp(pos,0,1);if(this.at(pos))return null;const s={pos,color:clone(color)};this.list.push(s);this.emit('changed');return s;}
  removeStop(stop){if(!this.list.includes(stop))return;if(this.current===stop)this.current=null;this.selection.delete(stop);this.list=this.list.filter(s=>s!==stop);this.emit('changed');}
  moveStop(stop,newPos){if(!this.list.includes(stop)||this.at(newPos))return;stop.pos=clamp(newPos,0,1);this.emit('changed');}
  swapStops(a,b){if(a===b||!this.list.includes(a)||!this.list.includes(b))return;[a.pos,b.pos]=[b.pos,a.pos];this.emit('changed');}
  changeStop(stop,color){if(!this.list.includes(stop))return;stop.color=clone(color);delete stop.colorData;this.emit('changed');}
  selectStop(stop,select){if(!this.list.includes(stop)||this.selection.has(stop)===select)return;if(select)this.selection.add(stop);else this.selection.delete(stop);this.emit('selection');}
  setCurrentStop(stop){if(stop&&!this.list.includes(stop))return;this.current=stop;this.emit('selection');}
  firstSelected(){return this.stops().find(s=>this.selection.has(s));}lastSelected(){return this.stops().reverse().find(s=>this.selection.has(s));}
  clone(){const model=new QtGradientStopsModel();for(const s of this.stops())model.addStop(s.pos,s.color);return model;}
  moveStops(newPosition){const current=this.current;if(!current)return;let newPos=clamp(newPosition,0,1);if(newPos===current.pos)return;let offset=newPos-current.pos;const first=this.firstSelected(),last=this.lastSelected();if(first&&last)offset=clamp(offset,-first.pos,1-last.pos);if(!offset)return;const list=this.stops().filter(s=>s===current||this.selection.has(s));if(offset>0)list.reverse();for(const stop of list){let pos=clamp(stop.pos+offset,0,1);if(stop===current)pos=newPos;const old=this.at(pos);if(old&&!list.includes(old))this.removeStop(old);this.moveStop(stop,pos);}}
  clear(){for(const s of [...this.list])this.removeStop(s);}clearSelection(){this.selection.clear();this.emit('selection');}
  flipAll(){const stops=new Map(this.stops().map(s=>[s.pos,s])),swapped=new Set();for(const [pos,s]of [...stops].reverse()){if(swapped.has(s))continue;const other=stops.get(1-pos);if(other){swapped.add(other);this.swapStops(s,other);}else this.moveStop(s,1-pos);}}
  selectAll(){for(const s of this.list)this.selection.add(s);this.emit('selection');}
  deleteStops(){for(const s of this.selectedStops())this.removeStop(s);if(this.current)this.removeStop(this.current);}
}
