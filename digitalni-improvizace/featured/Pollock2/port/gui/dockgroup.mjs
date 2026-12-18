import {button,el} from './widgets.mjs';

export const isVertical=side=>side==='left'||side==='right';

export function dragSplitter(splitter,event,onMove){
  if(event.button)return;
  const pointer=event.pointerId;
  splitter.setPointerCapture(pointer);
  const move=e=>{if(e.pointerId===pointer)onMove(e);};
  const end=e=>{
    if(e.pointerId!==pointer)return;
    splitter.removeEventListener('pointermove',move);
    for(const name of ['pointerup','pointercancel','lostpointercapture'])splitter.removeEventListener(name,end);
  };
  splitter.addEventListener('pointermove',move);
  for(const name of ['pointerup','pointercancel','lostpointercapture'])splitter.addEventListener(name,end);
}

export class DockGroup {
  constructor(area,side,panels,label){
    this.area=area;
    this.panels=panels;
    this.vertical=isVertical(side);
    this.active=null;
    this.tabButtons=new Map();
    this.tabs=el('div',{class:'dock-tabs',role:'tablist','aria-label':label});
    this.tabs.hidden=true;
    this.divider=el('span',{class:'dock-divider'});
    this.divider.hidden=true;
    area.append(this.divider,this.tabs);
    this.divider.onpointerdown=event=>{
      const axis=this.vertical?'clientY':'clientX';
      const size=this.vertical?'height':'width';
      const start=event[axis],extent=panels.render.getBoundingClientRect()[size];
      const sign=this.order()[0]==='render'?1:-1;
      dragSplitter(this.divider,event,e=>{
        const current=Math.max(0,extent+sign*(e[axis]-start));
        this.area.style.setProperty('--render-size',current+'px');
        const fitted=panels.render.getBoundingClientRect()[size];
        this.area.style.setProperty('--render-size',fitted+'px');
      });
    };
    this.tabs.onkeydown=event=>{
      const tabs=[...this.tabs.children];
      const index=tabs.indexOf(event.target);
      if(index<0)return;
      const last=tabs.length-1;
      const next={ArrowLeft:(index+last)%tabs.length,ArrowRight:(index+1)%tabs.length,Home:0,End:last}[event.key];
      if(next===undefined)return;
      event.preventDefault();
      tabs[next].click();
      tabs[next].focus();
    };
  }
  order(){
    return [...this.area.children].map(item=>item.dataset.dockPanel).filter(Boolean);
  }
  dropPanel(){
    return this.order().map(name=>this.panels[name]).find(panel=>!panel.hidden);
  }
  dropPosition(x,y,rect){
    if(!rect)return null;
    if(x<rect.left||y<rect.top||x>rect.right||y>rect.bottom)return null;
    const point=this.vertical?y-rect.top:x-rect.left;
    const extent=this.vertical?rect.height:rect.width;
    if(point>Math.floor(extent/6)&&point<Math.floor(5*extent/6))return 'tab';
    return point<extent/2?'before':'after';
  }
  place(name,position){
    const other=this.order().find(key=>key!==name);
    const item=this.panels[name];
    if(other&&['before','tab','tab-before'].includes(position))this.panels[other].before(item);
    else this.area.append(item);
    this.active=null;
    if(other){
      if(position==='tab')this.active=name;
      if(position==='tab-before'||position==='tab-after')this.active=other;
    }
    this.refresh();
  }
  refresh(){
    const order=this.order();
    const visible=order.filter(name=>!this.panels[name].hidden);
    if(order.length<2){
      this.active=null;
      this.area.style.removeProperty('--render-size');
    }
    if(this.active&&!visible.includes(this.active)&&visible.length)this.active=visible[0];
    const groupVisible=visible.length>1;
    const showTabs=groupVisible&&this.active!==null;
    const showDivider=groupVisible&&!showTabs;
    this.tabs.hidden=!showTabs;
    this.divider.hidden=!showDivider;
    this.area.dataset.layout=showTabs?'tabs':showDivider?'split':'single';
    if(showDivider)this.panels[visible[1]].before(this.divider);
    if(showTabs){
      for(const name of visible){
        if(!this.tabButtons.has(name)){
          const label=this.panels[name].querySelector('header').querySelector('span').textContent;
          const select=()=>{
            if(this.active===name)return;
            this.active=name;
            this.refresh();
          };
          const tab=button(label,select);
          tab.onpointerdown=event=>{if(event.button===0)select();};
          tab.setAttribute('role','tab');
          this.tabButtons.set(name,tab);
        }
      }
      const buttons=visible.map(name=>this.tabButtons.get(name));
      if(buttons.some((tab,i)=>this.tabs.children[i]!==tab))this.tabs.replaceChildren(...buttons);
    }
    for(const name of order){
      const selected=name===this.active;
      this.panels[name].classList.toggle('inactive-dock-tab',showTabs&&!selected);
      const tab=this.tabButtons.get(name);
      if(tab){
        tab.setAttribute('aria-selected',String(selected));
        tab.tabIndex=selected?0:-1;
      }
    }
  }
  state(){
    const order=this.order();
    if(order.length<2)return null;
    return {order,active:this.active,renderSize:this.area.style.getPropertyValue('--render-size')};
  }
  restore(state){
    if(!state||!Array.isArray(state.order))return;
    const order=this.order();
    for(const name of state.order)if(order.includes(name))this.area.append(this.panels[name]);
    this.active=order.includes(state.active)?state.active:null;
    if(typeof state.renderSize==='string'&&/^\d+(\.\d+)?px$/.test(state.renderSize)){
      this.area.style.setProperty('--render-size',state.renderSize);
    }
    this.refresh();
  }
}
