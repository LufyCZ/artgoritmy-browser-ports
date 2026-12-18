import {el,button,floatingPanel} from './widgets.mjs';
import {RandomRangeEditor,RandomPointEditor,BrushEditor} from './standardeditors.mjs';
import {CurvesRenderSpec} from '../core/curvesrenderspec.mjs';
export class RenderWidget {
  constructor(c,tr=s=>s,onError=e=>{throw e;}){
    this.c=c;this.tr=tr;this.renderButton=button(tr('Render','RenderWidget'),()=>{try{this.render();}catch(e){onError(e);}});this.renderButton.id='render';this.layerComboBox=el('select',{title:tr('Layer','RenderWidget'),'aria-label':tr('Layer','RenderWidget')});this.layerComboBox.onchange=()=>c.setActiveLayer(this.selectedLayer());
    this.pointsVisibleButton=button('>>',()=>this.setControlPointsVisible(!this.isControlPointsVisible()));this.countEditor=new RandomRangeEditor(tr('Count:','RenderWidget'),-9999,9999,tr);this.countEditor.setMin(10);this.countEditor.setMax(20);this.widthEditor=new RandomRangeEditor(tr('Width:','RenderWidget'),-9999,9999,tr);this.widthEditor.setMin(2);this.widthEditor.setMax(2);this.brushEditor=new BrushEditor(tr);this.points=Array.from({length:4},(_,i)=>new RandomPointEditor(i+1,c,tr));this.pointsGroup=el('fieldset',{class:'control-points',hidden:true},el('legend',{text:tr('Control Points','RenderWidget')}),el('div',{class:'row'},this.points.map(p=>p.element)));
    this.body=el('div',{class:'render-body'},el('div',{class:'render-controls'},el('div',{class:'row'},this.renderButton,this.layerComboBox,this.pointsVisibleButton),this.countEditor.element,this.widthEditor.element,el('div',{class:'row'},el('label',{text:tr('Color:','RenderWidget')}),this.brushEditor.element)),this.pointsGroup);this.element=floatingPanel(tr('Rendering','MainWindow'),this.body,()=>this.element.hidden=true,'render-panel');
    // Qt appends new options and renames them in place. Only a new/opened
    // scene or an explicit Z change rebuilds the menu in stacking order.
    c.on('action',action=>{if(action==='Created'||action==='Loaded')this.reload();});
    c.on('layerZLevelChanged',()=>this.reload());
    c.on('layerAdded',layer=>this.appendLayer(layer));
    c.on('layerNameChanged',layer=>{
      const option=this.optionForLayer(layer);
      if(option)option.textContent=layer.name();
    });
    c.on('activeLayerChanged',l=>this.selectLayer(l));c.on('layerAboutToRemove',l=>{
      const opt=this.optionForLayer(l);
      opt?.remove();
      if(c.d.activeLayer===l)c.setActiveLayer(null);
      else this.selectLayer(c.d.activeLayer);
    });this.reload();this.setControlPointsVisible(false);

  }
  isControlPointsVisible(){return !this.pointsGroup.hidden;}
  setControlPointsVisible(visible){this.pointsGroup.hidden=!visible;this.pointsVisibleButton.textContent=visible?'<<':'>>';this.pointsVisibleButton.title=this.tr(visible?'Hide control points editor':'Show control points editor','RenderWidget');}
  selectedLayer(){return this.layerComboBox.options[this.layerComboBox.selectedIndex]?.layer??null;}
  selectLayer(layer){
    const index=Array.from(this.layerComboBox.options).findIndex(option=>option.layer===layer);
    this.layerComboBox.selectedIndex=Math.max(0,index);
  }
  optionForLayer(layer){return Array.from(this.layerComboBox.options).find(o=>o.layer===layer);}
  appendLayer(layer){
    // The native combo stores a Layer pointer. Persisted IDs can collide when
    // the original project loader restores the layer counter.
    const option=el('option',{value:String(layer.id()),text:layer.name()});
    option.layer=layer;this.layerComboBox.append(option);
  }
  reload(){
    this.layerComboBox.replaceChildren(el('option',{value:'',text:this.tr('<CREATE>','RenderWidget')}));
    for(const layer of this.c.d.layers)this.appendLayer(layer);
    this.selectLayer(this.c.d.activeLayer);
  }
  render(){this.c.addCurves(this.renderSpec());}
  colorDialog(){return this.brushEditor.colorDialog();}
  renderSpec(){const spec=new CurvesRenderSpec();spec.layer=this.selectedLayer();spec.brush=this.brushEditor.brush();spec.count=this.countEditor.value();spec.width=this.widthEditor.value();spec.points=this.points.map(p=>p.point());return spec;}
}
