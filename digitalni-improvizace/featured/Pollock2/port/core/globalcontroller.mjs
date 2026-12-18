import {Random,Signals,clone,qRound} from './utils.mjs';
import {Reader,Writer,makePen} from '../qt/datastream.mjs';
import {Layer} from './layer.mjs';
import {Curve} from './curve.mjs';
import {GraphicsScene} from './graphicsscene.mjs';
import {GradientCache} from '../qt/gradientcache.mjs';
import * as U from './undocommands.mjs';
export const Magic=0x9182736n;
export class GlobalController extends Signals {
  constructor(tr=(s)=>s){super();this.tr=tr;this.random=new Random();this.mode=0;this.d={scene:new GraphicsScene(),undoStack:new U.UndoStack(),sceneBorder:true};this.d.scene.gradientCache=new GradientCache(()=>this.random.qrand());this.clipboard=null;this.clear();}
  filename(){return this.d.isNew?'untitled':this.d.filename;}isNew(){return this.d.isNew;}isModified(){return this.d.undoStack.index!==this.d.saveIndex;}
  create(){this.clear();this.emit('action','Created');return true;}
  load(bytes,filename){
    const s=new Reader(bytes);if(s.u64()!==Magic)return false;
    this.clear();
    // The archived Qt QRectF::toRect rounds all four fields independently.
    const x=qRound(s.f64()),y=qRound(s.f64()),width=qRound(s.f64()),height=qRound(s.f64());
    this.setSceneRect({x,y,width,height});
    this.d.scene.background=s.brush();const layerCount=s.i32();
    for(let i=0;i<layerCount;i++){const layer=new Layer();layer.read(s.data());if(this.d.maxZLevel<layer.zLevel())this.d.maxZLevel=layer.zLevel();if(this.d.minZLevel<layer.zLevel())this.d.minZLevel=layer.zLevel();if(layer.id()<=this.d.layerId)this.d.layerId=layer.id();this.insertLayer(layer);}
    const curveCount=s.i32();for(let i=0;i<curveCount;i++){const curve=this.createCurve();curve.read(s.data());this.d.scene.addItem(curve);}
    this.d.isNew=false;this.d.filename=filename;this.emit('action','Loaded');return true;
  }
  save(filename=''){
    const s=new Writer().u64(Magic),r=this.d.scene.rect;s.f64(r.x).f64(r.y).f64(r.width).f64(r.height).brush(this.d.scene.background).i32(this.d.layers.length);
    for(const l of this.d.layers)s.data(l.write());s.i32(this.d.scene.curves.length);for(const c of this.d.scene.items())s.data(c.write());
    this.d.filename=filename||this.d.filename;this.d.isNew=false;this.d.saveIndex=this.d.undoStack.index;this.emit('action','Saved');return s.result();
  }
  cut(){this.copy();this.remove();}
  copy(){this.clipboard=this.curvesToData(this.d.scene.selectedItems().map(c=>c.duplicate()));}
  paste(pos,clipboard=this.clipboard){if(!clipboard)return;const s=new Reader(clipboard),curveCount=s.i32(),curves=[];let ref={x:999999,y:999999};if(curveCount){this.beginUndoMacro(this.tr('Clipboard paste','GlobalController'));const layer=this.d.activeLayer||this.addLayer();for(let i=0;i<curveCount;i++){const curve=this.createCurve();curve.setLayer(layer);curve.read(s.data());const b=curve.boundingRect(),p={x:qRound(b.x),y:qRound(b.y)},dx=(ref.x-p.x)|0,dy=(ref.y-p.y)|0;if(((dx+dy)|0)>0)ref={x:p.x,y:p.y};curves.push(curve);}this.d.scene.clearSelection();for(const curve of curves){this.undoCmd(new U.CurveInsert(this,curve));curve.setPos({x:pos.x-ref.x,y:pos.y-ref.y});curve.selected=curve.selectable;}this.endUndoMacro();}}
  remove(){this.removeCurves(this.d.scene.selectedItems());}
  curvesToData(curves){const s=new Writer().i32(curves.length);for(const c of curves)s.data(c.write());return s.result();}
  insertLayer(layer){let i=0;while(i<this.d.layers.length&&this.d.layers[i].zLevel()>layer.zLevel())i++;this.d.layers.splice(i,0,layer);}
  prevLayer(layer){const i=this.d.layers.indexOf(layer);return i>this.d.layers.length-2||i===-1?null:this.d.layers[i+1];}
  nextLayer(layer){const i=this.d.layers.indexOf(layer);return i<1?null:this.d.layers[i-1];}
  addCurves(spec){const r=(a,b)=>this.random.r(a,b),count=r(spec.count.min,spec.count.max);this.beginUndoMacro(this.tr(count>1?'Add curves':'Add curve','GlobalController'));const layer=spec.layer||this.addLayer(),curves=[];for(let i=0;i<count;i++){const curve=this.createCurve();curve.pen=makePen(clone(spec.brush),r(spec.width.min,spec.width.max));curve.setLayer(layer);const points=[];for(let j=0;j<4;j++){
      // MinGW x86 evaluates QPoint's constructor arguments right-to-left.
      const y=r(spec.points[j].y.min,spec.points[j].y.max),x=r(spec.points[j].x.min,spec.points[j].x.max);points.push({x,y});
    }curve.setPoints(points);curves.push(curve);this.undoCmd(new U.CurveInsert(this,curve));}this.endUndoMacro();this.emit('curvesAdded',curves);}
  removeCurve(curve){this.undoCmd(new U.CurveRemove(this,curve));}
  addCurveCore(curve){this.d.scene.addItem(curve);this.emit('curvesAdded',[curve]);}
  removeCurveCore(curve){this.emit('curveAboutToRemove',curve);if(curve.scene)this.d.scene.removeItem(curve);}
  removeCurves(curves){this.beginUndoMacro(this.tr(curves.length>1?'Remove curves':'Remove curve','GlobalController'));this.emit('curvesAboutToRemove',curves);for(const c of curves)this.undoCmd(new U.CurveRemove(this,c));this.endUndoMacro();}
  setCurvePos(curve,pos,oldPos=null){this.undoCmd(new U.CurvePosChange(this,curve,pos,oldPos||{x:qRound(curve.pos.x),y:qRound(curve.pos.y)}));this.emit('curvePosChanged',curve);}
  setSelectedCurvesPos(pos){const cs=this.d.scene.selectedItems();this.beginUndoMacro(this.tr(cs.length>1?'Curves pos change':'Curve pos change','GlobalController'));for(const c of cs)this.undoCmd(new U.CurvePosChange(this,c,pos,{x:qRound(c.pos.x),y:qRound(c.pos.y)}));this.endUndoMacro();this.emit('selectedCurvesPosChanged');}
  setCurvePoints(curve,points){this.undoCmd(new U.CurvePointsChange(this,curve,points,curve.points()));this.emit('curvePointsChanged',curve);}
  setSelectedCurvesPoints(points){const cs=this.d.scene.selectedItems();this.beginUndoMacro(this.tr(cs.length>1?'Curves points change':'Curve points change','GlobalController'));for(const c of cs)this.undoCmd(new U.CurvePointsChange(this,c,points,c.points()));this.endUndoMacro();this.emit('selectedCurvesPointsChanged');}
  setCurvePen(curve,pen){this.undoCmd(new U.CurvePenChange(this,curve,pen,curve.pen));this.emit('curvePenChanged',curve);}
  setSelectedCurvesPen(pen){const cs=this.d.scene.selectedItems();this.beginUndoMacro(this.tr(cs.length>1?'Curves pen change':'Curve pen change','GlobalController'));for(const c of cs)this.undoCmd(new U.CurvePenChange(this,c,pen,c.pen));this.endUndoMacro();this.emit('selectedCurvesPenChanged');}
  setCurveLayer(curve,layer){this.undoCmd(new U.CurveLayerChange(this,curve,layer,curve.layer()));this.emit('curveLayerChanged',curve);}
  setSelectedCurvesLayer(layer){const cs=this.d.scene.selectedItems();this.beginUndoMacro(this.tr(cs.length>1?'Curves layer change':'Curve layer change','GlobalController'));for(const c of cs)this.undoCmd(new U.CurveLayerChange(this,c,layer,c.layer()));this.endUndoMacro();this.emit('selectedCurvesLayerChanged');}
  setActiveLayer(layer){if(this.d.activeLayer!==layer){this.d.activeLayer=layer;this.emit('activeLayerChanged',layer);}}
  findLayer(id){return this.d.layers.find(l=>l.id()===id)||null;}
  addLayer(name='',zLevel=-1){if(name instanceof Layer){this.undoCmd(new U.LayerInsert(this,name));return name;}if(zLevel===-1){zLevel=this.d.maxZLevel;this.d.maxZLevel=(this.d.maxZLevel+1)|0;}const l=new Layer(this.d.layerId++,name||this.tr('Layer_%1','GlobalController').replace('%1',this.d.layers.length+1),zLevel);this.undoCmd(new U.LayerInsert(this,l));return l;}
  addLayerCore(layer){this.insertLayer(layer);this.emit('layerAdded',layer);if(layer.m_curves.length&&layer.m_curves[0].scene!==this.d.scene){for(const c of layer.m_curves)this.d.scene.addItem(c);this.emit('curvesAdded',layer.curves());}}
  removeLayer(layer){this.beginUndoMacro(this.tr('Layer remove','GlobalController'));this.undoCmd(new U.LayerRemove(this,layer));this.endUndoMacro();}
  removeLayerCore(layer){if(layer.m_curves.length&&layer.m_curves[0].scene===this.d.scene){this.emit('curvesAboutToRemove',layer.curves());for(const c of layer.m_curves)this.d.scene.removeItem(c);}this.emit('layerAboutToRemove',layer);this.d.layers=this.d.layers.filter(l=>l!==layer);}
  renameLayer(layer,name){if(layer.name()!==name)this.undoCmd(new U.LayerNameChange(this,layer,name,layer.name()));}
  renameLayerCore(layer,name){layer.m_name=name;this.emit('layerNameChanged',layer);}
  raiseLayer(layer){const l=this.nextLayer(layer);if(l)this.swapLayerZLevel(layer,l);}
  lowerLayer(layer){const l=this.prevLayer(layer);if(l)this.swapLayerZLevel(layer,l);}
  topLayer(layer){if(this.d.layers.length&&this.d.layers[0]!==layer)this.swapLayerZLevel(this.d.layers[0],layer);}
  bottomLayer(layer){if(this.d.layers.length&&this.d.layers.at(-1)!==layer)this.swapLayerZLevel(this.d.layers.at(-1),layer);}
  setBackgroundBrush(brush){this.undoCmd(new U.BackgroundChange(this,brush,this.d.scene.background));}
  setSceneRect(rect){this.d.scene.rect={...rect};this.d.scene.emit('sceneRectChanged',rect);this.emit('changed');}
  setShowSceneBorder(on){this.d.sceneBorder=on;this.emit('changed');}
  setLayerZLevel(layer,z){this.undoCmd(new U.LayerZLevelChange(this,layer,z,layer.zLevel()));}
  swapLayerZLevel(a,b){this.undoCmd(new U.LayerZLevelSwap(this,a,b));}
  swapLayerZLevelCore(a,b){const i=this.d.layers.indexOf(a),j=this.d.layers.indexOf(b);[this.d.layers[i],this.d.layers[j]]=[b,a];const z=a.zLevel();this.setLayerZLevelCore(a,b.zLevel());this.setLayerZLevelCore(b,z);}
  setLayerZLevelCore(layer,z){if(z<this.d.minZLevel)this.d.minZLevel=z;if(z>this.d.maxZLevel)this.d.maxZLevel=z;layer.m_zLevel=z;for(const c of layer.m_curves)c.z=z;this.emit('layerZLevelChanged',layer);}
  clear(){this.d.undoStack.clear();this.d.saveIndex=0;for(const c of this.d.scene.curves)c.scene=null;this.d.scene.curves=[];this.d.layers=[];this.d.activeLayer=null;this.d.isNew=true;this.d.undoEnabled=true;this.d.filename='';this.d.maxZLevel=0;this.d.minZLevel=0;this.d.layerId=0n;this.emit('action','Cleared');}
  beginUndoMacro(text){if(this.d.undoEnabled)this.d.undoStack.beginMacro(text);}
  endUndoMacro(){if(this.d.undoEnabled)this.d.undoStack.endMacro();this.emit('changed');}
  undoCmd(c){if(this.d.undoEnabled)this.d.undoStack.push(c);}
  createCurve(){return new Curve(this);}
}
