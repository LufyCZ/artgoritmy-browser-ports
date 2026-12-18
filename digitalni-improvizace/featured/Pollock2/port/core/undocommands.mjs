import {clone,Signals} from './utils.mjs';
export class UndoStack extends Signals {
  constructor(){super();this.commands=[];this.index=0;this.macros=[];}
  discard(commands){for(const c of commands){if(c.children)this.discard(c.children);else c.dispose?.();}}
  clear(){this.discard(this.commands);this.commands=[];this.index=0;this.macros=[];this.emit('changed');}
  beginMacro(text){const cmd={text,children:[],redo(){for(const c of this.children)c.redo();},undo(){for(const c of this.children.slice().reverse())c.undo();}};if(!this.macros.length){this.discard(this.commands.splice(this.index));this.commands.push(cmd);}else this.macros.at(-1).children.push(cmd);this.macros.push(cmd);}
  endMacro(){this.macros.pop();if(!this.macros.length){this.index++;this.emit('changed');}}
  push(c){c.redo();if(this.macros.length)this.macros.at(-1).children.push(c);else{this.discard(this.commands.splice(this.index));this.commands.push(c);this.index++;this.emit('changed');}}
  undo(){if(this.index>0){this.commands[--this.index].undo();this.emit('changed');}}
  redo(){if(this.index<this.commands.length){this.commands[this.index++].redo();this.emit('changed');}}
  setIndex(i){
    if(!Number.isFinite(i)||this.macros.length)return;
    const target=Math.min(this.commands.length,Math.max(0,Math.trunc(i)));
    if(target===this.index)return;
    while(this.index>target)this.commands[--this.index].undo();
    while(this.index<target)this.commands[this.index++].redo();
    this.emit('changed');
  }
  canUndo(){return this.index>0;}canRedo(){return this.index<this.commands.length;}
  undoText(){return this.commands[this.index-1]?.text||'';}redoText(){return this.commands[this.index]?.text||'';}
}
export class CurveInsert {constructor(c,curve){this.text=c.tr('Insert curve','CurveInsert');this.redo=()=>c.addCurveCore(curve);this.undo=()=>c.removeCurveCore(curve);this.dispose=()=>{if(curve.scene)curve.scene.removeItem(curve);curve.setLayer(null);};}}
export class CurveRemove {constructor(c,curve){this.text=c.tr('Remove curve','CurveRemove');this.redo=()=>c.removeCurveCore(curve);this.undo=()=>c.addCurveCore(curve);}}
export class CurvePosChange {constructor(c,curve,newPos,oldPos){this.text=c.tr('Change curve pos','CurvePosChange');newPos=clone(newPos);oldPos=clone(oldPos);this.redo=()=>curve.setPos(newPos,oldPos);this.undo=()=>curve.setPos(oldPos,newPos);}}
export class CurvePointsChange {constructor(c,curve,newPoints,oldPoints){this.text=c.tr('Change curve points','CurvePointsChange');newPoints=clone(newPoints);oldPoints=clone(oldPoints);this.redo=()=>curve.setPoints(newPoints);this.undo=()=>curve.setPoints(oldPoints);}}
export class CurvePenChange {constructor(c,curve,newPen,oldPen){this.text=c.tr('Change curve pen','CurvePenChange');newPen=clone(newPen);oldPen=clone(oldPen);this.redo=()=>{curve.pen=clone(newPen);};this.undo=()=>{curve.pen=clone(oldPen);};}}
export class CurveLayerChange {constructor(c,curve,newLayer,oldLayer){this.text=c.tr('Change curve layer','CurveLayerChange');this.redo=()=>curve.setLayer(newLayer);this.undo=()=>curve.setLayer(oldLayer);}}
export class LayerInsert {constructor(c,layer){this.text=c.tr('Insert layer','LayerInsert');this.redo=()=>c.addLayerCore(layer);this.undo=()=>c.removeLayerCore(layer);}}
export class LayerRemove {constructor(c,layer){this.text=c.tr('Remove layer','LayerRemove');this.redo=()=>c.removeLayerCore(layer);this.undo=()=>c.addLayerCore(layer);}}
export class LayerNameChange {constructor(c,layer,newName,oldName){this.text=c.tr('Layer name change','LayerNameChange');this.redo=()=>c.renameLayerCore(layer,newName);this.undo=()=>c.renameLayerCore(layer,oldName);}}
export class LayerZLevelChange {constructor(c,layer,newZ,oldZ){this.text=c.tr('Layer Z Level change','LayerZLevelChange');this.redo=()=>c.setLayerZLevelCore(layer,newZ);this.undo=()=>c.setLayerZLevelCore(layer,oldZ);}}
export class LayerZLevelSwap {constructor(c,a,b){this.text=c.tr('Layer Z Level change','LayerZLevelSwap');this.redo=this.undo=()=>c.swapLayerZLevelCore(a,b);}}
export class BackgroundChange {constructor(c,newBackground,oldBackground){this.text=c.tr('Change scene background','BackgroundChange');newBackground=clone(newBackground);oldBackground=clone(oldBackground);this.redo=()=>{c.d.scene.background=clone(newBackground);};this.undo=()=>{c.d.scene.background=clone(oldBackground);};}}
