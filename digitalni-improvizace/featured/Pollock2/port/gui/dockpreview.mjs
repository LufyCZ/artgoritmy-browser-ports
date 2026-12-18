import {isVertical} from './dockgroup.mjs';
import {el} from './widgets.mjs';

export class DockPreview {
  constructor(){
    this.slot=el('div',{class:'dock-drop-slot','aria-hidden':'true'});
    this.tab=el('div',{class:'dock-preview-tabs','aria-hidden':'true'},el('span'));
    this.target=null;
    this.item=null;
  }
  show(name,item,target){
    if(this.target?.side===target?.side&&this.target?.position===target?.position)return;
    this.clear();
    if(!target)return;
    this.target=target;
    this.item=item;
    this.slot.dataset.panel=name;
    const {area,panel,position,side}=target;
    if(name==='toolbar'){
      item.classList.toggle('vertical-preview',isVertical(side));
      area.dataset.preview='empty';
      area.append(this.slot);
    }else if(position==='tab'){
      area.dataset.preview='tab';
      this.tab.firstChild.textContent=panel.querySelector('header').querySelector('span').textContent;
      area.append(this.tab);
      panel.append(this.slot);
    }else{
      area.dataset.preview=panel?'split':'empty';
      if(panel&&position==='before')panel.before(this.slot);
      else area.append(this.slot);
    }
  }
  clear(){
    if(!this.target)return;
    delete this.target.area.dataset.preview;
    this.slot.remove();
    this.tab.remove();
    this.item.classList.remove('vertical-preview');
    this.target=null;
    this.item=null;
  }
}
