import {el,button,draggable} from './widgets.mjs';
import {DockGroup,dragSplitter,isVertical} from './dockgroup.mjs';
import {DockPreview} from './dockpreview.mjs';
const opposite={left:'right',right:'left',top:'bottom',bottom:'top'};
// Qt's startup layout for a side-docked Rendering panel.
const restoredRenderingWidth=757;
const restoredOppositeLayersWidth=170;

export class DockLayout {
  constructor(root,workspace,toolbar,panels,tr=s=>s){
    this.root=root;this.items={toolbar,...panels};this.areas={};this.toolbarAreas={};this.groups={};
    this.preview=new DockPreview();
    this.lastArea={toolbar:'top',layers:'left',render:'bottom'};this.lastPlacement={};
    this.panelWorkspace=el('div',{class:'panel-workspace'},...workspace.children);
    workspace.append(this.panelWorkspace);
    for(const side of ['left','right','top','bottom']){
      const toolbarArea=el('div',{class:'toolbar-area toolbar-'+side});
      this.toolbarAreas[side]=toolbarArea;workspace.append(toolbarArea);
      const area=el('div',{class:'dock-area dock-'+side});
      this.areas[side]=area;this.panelWorkspace.append(area);
      this.groups[side]=new DockGroup(area,side,panels,tr('Window','MainWindow'));
      const splitter=el('span',{class:'dock-splitter'});area.append(splitter);
      splitter.onpointerdown=event=>{
        const vertical=isVertical(side),key=vertical?'width':'height',axis=vertical?'clientX':'clientY';
        const start=event[axis],size=area.getBoundingClientRect()[key];
        const sign=side==='left'||side==='top'?1:-1;
        dragSplitter(splitter,event,e=>this.resizeArea(side,size+sign*(e[axis]-start)));
      };
    }
    this.visibility=new MutationObserver(records=>{
      for(const {target} of records){
        const group=this.groups[target.dataset.dock];
        group?.refresh();
      }
    });
    for(const [name,item]of Object.entries(this.items)){
      const handle=name==='toolbar'?el('span',{class:'toolbar-handle',title:'ToolBar'}):item.querySelector('header');
      if(name==='toolbar'){item.prepend(handle);draggable(item,handle);}
      else{
        item.dataset.dockPanel=name;
        this.visibility.observe(item,{attributes:true,attributeFilter:['hidden']});
        const label=tr('Undock','QDockWidget'),undock=button('⧉',()=>this.float(name),label);
        undock.className='undock-panel';
        undock.setAttribute('aria-label',label);
        handle.querySelector('button').before(undock);
        handle.ondblclick=e=>{if(e.target.closest('button'))return;const side=item.dataset.dock;if(side)this.float(name);else this.dock(name,this.lastArea[name]);};
      }
      let beforeDrag=null,drag=null;
      item.onDragStart=event=>{
        const toolbar=name==='toolbar';
        const rect=toolbar?null:this.rect(item);
        // A successful drop does not replace the last floating placement.
        beforeDrag=toolbar?null:item.dataset.dock?item.floatingGeometry:rect;
        if(item.dataset.dock)this.float(name,rect);
        // A preview moves the panels. Hit testing uses their pre-preview bounds.
        const bounds=(toolbar?workspace:this.panelWorkspace).getBoundingClientRect();
        const targets=toolbar?[]:Object.entries(this.groups).flatMap(([side,group])=>{
          const panel=group.dropPanel();
          return panel?[{side,panel,rect:panel.getBoundingClientRect()}]:[];
        });
        drag={bounds,targets,undockOnly:!toolbar&&event.ctrlKey};
      };
      item.onDragMove=e=>this.preview.show(name,item,this.dropTarget(name,drag,e));
      item.onDragEnd=e=>{
        const target=this.dropTarget(name,drag,e);
        this.preview.clear();
        if(target)this.dock(name,target.side,beforeDrag,target.position);
      };
      item.onDragCancel=()=>this.preview.clear();
    }
    this.dock('toolbar','top');this.dock('layers','left');
    let fitFrame=0;
    const observer=new ResizeObserver(()=>{
      if(fitFrame)return;
      fitFrame=requestAnimationFrame(()=>{fitFrame=0;this.fitAreas();});
    });
    for(const element of [this.panelWorkspace,...Object.values(this.areas)])observer.observe(element);
  }
  dropTarget(name,drag,event){
    if(drag.undockOnly)return null;
    const {bounds,targets}=drag;
    const x=event.clientX-bounds.left,y=event.clientY-bounds.top;
    if(x<0||y<0||x>bounds.width||y>bounds.height)return null;
    for(const {side,panel,rect} of targets){
      const position=this.groups[side].dropPosition(event.clientX,event.clientY,rect);
      if(position)return {side,position,panel,area:this.areas[side]};
    }
    const edges=[['left',x],['right',bounds.width-x],['top',y],['bottom',bounds.height-y]];
    const [side,distance]=edges.sort((a,b)=>a[1]-b[1])[0];
    if(distance>35)return null;
    const area=name==='toolbar'?this.toolbarAreas[side]:this.areas[side];
    return {side,position:'after',panel:targets.find(target=>target.side===side)?.panel,area};
  }
  resizeArea(side,requested){
    const area=this.areas[side],vertical=isVertical(side),key=vertical?'width':'height';
    const style=getComputedStyle(this.panelWorkspace);
    const gap=parseFloat(vertical?style.columnGap:style.rowGap)||0;
    const available=(vertical?this.panelWorkspace.clientWidth:this.panelWorkspace.clientHeight)-2*gap
      -this.areas[opposite[side]].getBoundingClientRect()[key];
    const minimum=Math.max(vertical?100:50,parseFloat(getComputedStyle(area)[vertical?'minWidth':'minHeight'])||0);
    // The native QGraphicsView keeps a 71-pixel minimum beside a resized dock.
    const maximum=Math.max(minimum,available-71);
    const size=Math.max(minimum,Math.min(maximum,requested))+'px';
    if(area.style[key]!==size)area.style[key]=size;
  }
  fitAreas(){
    if(this.preview.target)return;
    // An automatic opposite dock can regain its preferred size after the
    // first pass frees space from an oversized dock.
    for(let pass=0;pass<2;pass++){
      for(const [side,area]of Object.entries(this.areas)){
        const key=isVertical(side)?'width':'height',size=parseFloat(area.style[key]);
        if(Number.isFinite(size)&&area.getBoundingClientRect()[key])this.resizeArea(side,size);
      }
    }
  }
  restoreRenderingWidth(){
    const side=this.items.render.dataset.dock;
    if(!isVertical(side))return;
    const other=opposite[side];
    const layers=this.items.layers;
    if(!layers.hidden&&layers.dataset.dock===other){
      this.areas[other].style.width=restoredOppositeLayersWidth+'px';
    }
    this.resizeArea(side,restoredRenderingWidth);
  }
  rect(item){
    const r=item.getBoundingClientRect();
    return {left:r.left+'px',top:r.top+'px',width:r.width+'px',height:item.style.height||''};
  }
  activeTab(){
    return Object.values(this.groups).find(group=>group.active)?.active;
  }
  dock(name,side,floatingGeometry=null,position=this.lastPlacement[name]){
    if(!this.areas[side])return;
    const item=this.items[name];if(!item.dataset.dock)item.floatingGeometry=floatingGeometry||this.rect(item);
    const former=this.groups[item.dataset.dock];
    item.dataset.dock=side;this.lastArea[name]=side;item.classList.add('docked');
    for(const key of ['position','left','top','bottom','margin','width','height'])item.style[key]='';
    if(name==='toolbar')this.toolbarAreas[side].append(item);
    else {
      const group=this.groups[side];
      group.place(name,position);
      if(former&&former!==group)former.refresh();
    }
  }
  float(name,geometry=null){
    const item=this.items[name],r=item.getBoundingClientRect(),group=this.groups[item.dataset.dock];
    if(name!=='toolbar'&&group){
      const order=group.order();
      const position=order[0]===name?'before':'after';
      this.lastPlacement[name]=group.active?'tab-'+position:position;
    }
    delete item.dataset.dock;item.classList.remove('docked','inactive-dock-tab');this.root.append(item);
    if(name!=='toolbar')group?.refresh();
    const g=geometry||item.floatingGeometry||{};
    Object.assign(item.style,{position:'fixed',left:g.left||r.left+'px',top:g.top||r.top+'px',bottom:'auto',margin:'0',
      width:name==='toolbar'?'':g.width||r.width+'px',height:name==='toolbar'?'':g.height||''});
  }
  state(){
    const state={sizes:Object.fromEntries(Object.entries(this.areas).map(([side,area])=>[side,{width:area.style.width,height:area.style.height}]))};
    for(const [name,item]of Object.entries(this.items)){
      const floating=!item.dataset.dock;
      state[name]={
        side:item.dataset.dock||null,lastArea:this.lastArea[name],lastPlacement:this.lastPlacement[name],hidden:item.hidden,
        geometry:floating?{left:item.style.left,top:item.style.top,width:item.style.width,height:item.style.height}:item.floatingGeometry
      };
    }
    state.groups=Object.fromEntries(Object.entries(this.groups).flatMap(([side,group])=>{
      const saved=group.state();
      return saved?[[side,saved]]:[];
    }));
    return state;
  }
  restore(state,{resetFloating}={}){
    for(const [side,size]of Object.entries(state?.sizes||{}))if(this.areas[side])for(const key of ['width','height'])if(typeof size[key]==='string'&&/^\d+(\.\d+)?px$/.test(size[key]))this.areas[side].style[key]=size[key];
    for(const [name,s]of Object.entries(state||{})){
      if(!this.items[name]||!s||typeof s!=='object')continue;
      if(this.areas[s.lastArea])this.lastArea[name]=s.lastArea;
      const item=this.items[name];
      if(s.side&&this.areas[s.side])this.dock(name,s.side);
      else if(name===resetFloating){
        this.float(name);
        for(const key of ['position','left','top','bottom','margin','width','height'])item.style[key]='';
        item.floatingGeometry=null;
      }else this.float(name,s.geometry);
      if(typeof s.hidden==='boolean')item.hidden=s.hidden;
      if(['before','after','tab-before','tab-after'].includes(s.lastPlacement))this.lastPlacement[name]=s.lastPlacement;
    }
    this.visibility.takeRecords();
    for(const [side,group]of Object.entries(this.groups)){
      group.restore(state?.groups?.[side]);
      group.refresh();
    }
  }
}
