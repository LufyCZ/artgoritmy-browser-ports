import {el,iconButton,floatingPanel} from './widgets.mjs';
export class ObjectInspector {
  constructor(c,tr=s=>s){this.c=c;this.tr=tr;this.selected=null;this.buttons={};const toolbar=el('div',{class:'row'});for(const [name,icon,text,fn]of [['add','add','Add Layer',()=>c.addLayer()],['delete','delete','Add Layer',()=>this.selected&&c.removeLayer(this.selected)],['top','top','Top Layer',()=>this.selected&&c.topLayer(this.selected)],['raise','raise','Raise Layer',()=>this.selected&&c.raiseLayer(this.selected)],['lower','lower','Lower Layer',()=>this.selected&&c.lowerLayer(this.selected)],['bottom','bottom','Bottom Layer',()=>this.selected&&c.bottomLayer(this.selected)]]){const b=iconButton(icon,tr(text,'ObjectInspector'),fn);this.buttons[name]=b;toolbar.append(b);}this.count=el('span',{class:'layer-count',title:tr('Layer Count','ObjectInspector')});toolbar.append(this.count);this.table=el('table',{class:'layer-table'},el('thead',{},el('tr',{},el('th',{text:tr('Layer','LayerView')}),el('th',{text:tr('Curves','LayerView')}))));this.tbody=el('tbody');this.table.append(this.tbody);this.element=floatingPanel(tr('Layers','MainWindow'),el('div',{class:'inspector-body'},toolbar,this.table),()=>this.element.hidden=true,'layers-panel');this.element.hidden=true;
    for(const signal of ['action','changed','layerAdded','layerNameChanged','layerZLevelChanged','curvesAdded','curveAboutToRemove','curvesAboutToRemove'])c.on(signal,()=>this.schedule());c.on('layerAboutToRemove',l=>{if(this.selected===l){this.selected=null;c.setActiveLayer(null);}this.schedule();});c.on('activeLayerChanged',l=>{this.selected=l;this.updateActionsEnabled();});c.d.undoStack.on('changed',()=>this.schedule());this.refresh();}
  schedule(){if(this.pending)return;this.pending=true;queueMicrotask(()=>{this.pending=false;this.refresh();});}
  refresh(){const c=this.c;if(!c.d.layers.includes(this.selected))this.selected=null;this.count.textContent=c.d.layers.length;this.tbody.replaceChildren();for(const layer of c.d.layers){const title=el('td',{text:layer.name(),tabIndex:0}),count=el('td',{text:String(layer.m_curves.length)}),row=el('tr',{class:layer===this.selected?'selected':''},title,count);row.layer=layer;row.onclick=event=>{this.selectLayer(layer);if(!event.target.closest('input'))title.focus();};row.onkeydown=event=>{
      if(event.key==='F2'&&!event.ctrlKey&&!event.altKey&&!event.metaKey&&!event.shiftKey){
        event.preventDefault();event.stopPropagation();this.editLayer(layer,title);
      }else this.navigateLayer(event,layer);
    };row.ondblclick=()=>{
      c.d.scene.clearSelection();for(const curve of layer.m_curves)if(curve.selectable)curve.selected=true;
      c.d.scene.emit('selectionChanged');
    };title.addEventListener('dblclick',()=>this.editLayer(layer,title));this.tbody.append(row);}this.updateActionsEnabled();}
  editLayer(layer,title){
    if(title.querySelector('input'))return;
    this.selectLayer(layer);
    const input=el('input',{value:layer.name(),'aria-label':this.tr('Layer','LayerView')});
    title.replaceChildren(input);input.focus();input.select();
    let done=false;
    const finish=(commit,restoreFocus=false)=>{
      if(done)return;
      done=true;
      if(commit)this.c.renameLayer(layer,input.value);
      this.schedule();
      if(restoreFocus)queueMicrotask(()=>{
        const row=Array.from(this.tbody.children).find(row=>row.layer===layer);
        row?.firstElementChild?.focus();
      });
    };
    input.onblur=()=>finish(true);
    input.onkeydown=event=>{
      event.stopPropagation();
      if(event.isComposing)return;
      if(event.key==='Enter'||event.key==='Escape'){
        event.preventDefault();
        finish(event.key==='Enter',true);
      }
    };
  }
  selectLayer(layer){this.selected=layer;this.c.setActiveLayer(layer);this.updateActionsEnabled();}
  navigateLayer(event,layer){
    if(event.ctrlKey||event.altKey||event.metaKey||event.shiftKey)return;
    const layers=this.c.d.layers,i=layers.indexOf(layer);
    let next;
    switch(event.key){
      case 'ArrowUp': next=Math.max(0,i-1);break;
      case 'ArrowDown': next=Math.min(layers.length-1,i+1);break;
      case 'Home': next=0;break;
      case 'End': next=layers.length-1;break;
      default:return;
    }
    event.preventDefault();
    event.stopPropagation();
    this.selectLayer(layers[next]);
    this.tbody.children[next]?.firstElementChild?.focus();
  }
  updateActionsEnabled(){for(const row of this.tbody.children)row.classList.toggle('selected',row.layer===this.selected);const i=this.c.d.layers.indexOf(this.selected);this.buttons.delete.disabled=i<0;this.buttons.top.disabled=this.buttons.raise.disabled=i<=0;this.buttons.lower.disabled=this.buttons.bottom.disabled=i<0||i===this.c.d.layers.length-1;}
}
