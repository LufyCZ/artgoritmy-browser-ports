import {Reader,Writer} from '../qt/datastream.mjs';
import {clone} from './utils.mjs';
import {strokeCubic,controlPointRect} from '../qt/qstroker.mjs';
export class Curve {
  constructor(controller){this.controller=controller;this.m_layer=null;this.m_moveStart=0;this.pos={x:0,y:0};this.selected=false;this.scene=null;this.selectable=controller.mode===1;}
  setPos(pos,oldPos=null){const op=oldPos||this.pos,x=Math.trunc(op.x),y=Math.trunc(op.y);for(const p of this.m_points){p.x=Math.trunc(p.x+pos.x-x)|0;p.y=Math.trunc(p.y+pos.y-y)|0;}this.pos={...pos};}
  layer(){return this.m_layer;}
  setLayer(layer){if(this.m_layer!==layer){if(this.m_layer)this.m_layer.m_curves.splice(this.m_layer.m_curves.indexOf(this),1);this.m_layer=layer;if(layer){this.z=layer.zLevel();layer.m_curves.push(this);}}}
  read(data){const s=new Reader(data),id=s.u64();if(!this.m_layer)this.setLayer(this.controller.findLayer(id));if(!this.m_layer)throw Error('Curve::read: null layer (the original application would crash)');this.pen=s.pen();this.setPoints(Array.from({length:4},()=>s.point()));}
  write(){const s=new Writer().u64(this.m_layer.id()).pen(this.pen);for(const p of this.m_points)s.point(p);return s.result();}
  points(){return this.m_points;}
  setPoints(points){this.m_points=clone(points);this.path=clone(points);}
  duplicate(){const dup=this.controller.createCurve();dup.setLayer(this.layer());dup.pen=clone(this.pen);dup.setPoints(this.points());return dup;}
  shape(){return [...strokeCubic(this.path,Math.max(this.pen.width,1e-8),this.pen.flags&0x30,null,this.pen.flags&0x1c0,this.pen.miterLimit),[this.path]];}
  boundingRect(){return controlPointRect(this.pen.width===0?this.path:this.shape().flat(2));}
}
