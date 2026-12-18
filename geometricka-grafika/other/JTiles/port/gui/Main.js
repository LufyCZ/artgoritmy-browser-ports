import {element,message} from './Dialogs.js';
import {PaintPanel} from './PaintPanel.js';
import {CommandPanel} from './CommandPanel.js';
import {Commands} from './Commands.js';
import {FilterList} from '../filters/FilterList.js';
import {Project} from '../project/Project.js';
import {MenuNavigation} from '../../../../../_runtime/swing-menu.mjs';
export class Main {
  constructor(){FilterList.initList();this.application=document.querySelector('#application');this.title=document.querySelector('#window-title');this.commands=new Commands(this);const command=cmd=>this.afterProjectOpen(()=>this.commands.actionPerformed(cmd)),menu=element('nav',{'aria-label':'Hlavní menu'});
    const menus=[
      ['Projekt','p',[['Nový','prj_novy','n','Ctrl+N'],['Otevřít','prj_otevrit','o','Ctrl+O'],['Uložit','prj_ulozit','u','Ctrl+S'],['Exportovat obrázek','prj_export','u','Ctrl+E'],null,['Konec','prj_konec','k','Alt+F4']]],
      ['Historie','h',[['Zpět','prj_back','z','Ctrl+Z'],['Znovu','prj_forward','n','Ctrl+Y']]],
      ['Nápověda','n',[['Nápověda online','prj_help','o','F1'],['O Programu','prj_about','o','']]],
    ];
    for(const [label,mnemonic,items] of menus){
      const details=element('details',{class:'menu','data-menu-mnemonic':mnemonic});
      const summary=element('summary',{tabIndex:-1},label),popup=element('div',{class:'menu-popup items',role:'menu'});
      for(const item of items){
        if(item===null){popup.append(element('hr'));continue;}
        const [text,cmd,letter,key]=item;
        const button=element('button',{role:'menuitem',tabIndex:-1,'data-command':cmd,'data-menu-mnemonic':letter,onclick:()=>command(cmd)});
        button.append(element('span',{},text),element('span',{class:'shortcut'},key));
        popup.append(button);
      }
      details.append(summary,popup);
      menu.append(details);
    }
    const menuNavigation=new MenuNavigation(menu,{pressToOpen:true});
    const panel=CommandPanel(command),split=element('main');
    this.filtersGroup=panel.filtersGroup;
    const divider=element('div',{class:'divider',role:'separator','aria-orientation':'vertical',tabIndex:-1,'aria-label':'Změnit šířku panelu'});
    const viewport=element('section',{id:'viewport',tabIndex:-1,'aria-label':'Plátno'});
    const extent=element('div',{id:'artwork-extent'}),canvas=element('canvas',{id:'artwork','aria-hidden':'true'});
    viewport.append(extent);split.append(panel.element,divider,viewport,canvas);this.application.append(menu,split);
    this.filtersGroup.attachPicker(this.application,()=>menuNavigation.dismiss(false));
    this.paintPanel=new PaintPanel(canvas,viewport,extent);
    let drag=null;
    const availableWidth=()=>Math.max(0,split.clientWidth-divider.offsetWidth);
    const clampSidebar=width=>{
      const available=availableWidth();
      const minimum=Math.min(22,available/2); // Swing scroll-pane minimum in desktop Metal.
      return Math.max(minimum,Math.min(available-minimum,width));
    };
    const resizeSidebar=width=>{
      split.style.setProperty('--sidebar',width+'px');
      split.toggleAttribute('data-sidebar-collapsed',width===0);
      const remaining=availableWidth()-width;
      split.toggleAttribute('data-artwork-collapsed',remaining===0);
      split.toggleAttribute('data-artwork-narrow',remaining<4);
    };
    divider.addEventListener('pointerdown',e=>{
      if(e.button!==0||drag)return;
      const width=panel.element.getBoundingClientRect().width;
      drag={id:e.pointerId,x:e.clientX,width,position:width};
      divider.setPointerCapture(e.pointerId);
    });
    divider.addEventListener('pointermove',e=>{
      if(drag?.id!==e.pointerId)return;
      // Use the movement relative to the original grab point, not the
      // pointer's absolute coordinate inside the split pane.
      drag.position=clampSidebar(drag.width+e.clientX-drag.x);
      divider.style.transform=`translateX(${drag.position-drag.width}px)`;
      divider.style.zIndex=2;
    });
    const finishDrag=(e,commit)=>{
      if(drag?.id!==e.pointerId)return;
      if(commit)resizeSidebar(drag.position);
      drag=null;
      divider.style.transform='';divider.style.zIndex='';
      if(divider.hasPointerCapture(e.pointerId))divider.releasePointerCapture(e.pointerId);
    };
    divider.addEventListener('pointerup',e=>finishDrag(e,true));
    for(const name of ['pointercancel','lostpointercapture'])
      divider.addEventListener(name,e=>finishDrag(e,false));
    divider.addEventListener('keydown',e=>{
      if(e.altKey||e.metaKey||e.shiftKey)return;
      if(e.ctrlKey){if(e.key==='Tab')e.preventDefault();return;}
      const available=availableWidth(),width=panel.element.getBoundingClientRect().width;
      const delta={ArrowLeft:-3,ArrowUp:-3,ArrowRight:3,ArrowDown:3}[e.key];
      if(e.key!=='Home'&&e.key!=='End'&&delta===undefined)return;
      e.preventDefault();
      const target=e.key==='Home'?0:e.key==='End'?available:width+delta;
      resizeSidebar(Math.max(0,Math.min(available,target)));
    });
    this.fileInput=element('input',{type:'file',id:'open-project',accept:'.jtp',hidden:true});this.application.append(this.fileInput);
    this.fileInput.onchange=()=>{
      if(this.fileInput.closest('dialog'))return;
      const file=this.fileInput.files[0];
      this.fileInput.value='';
      if(file)this.openProjectFile(file);
    };
    Project.onChange=()=>this.update();this.enableButtons(false);this.update();
    document.addEventListener('keydown',e=>{if(e.defaultPrevented||this.application.hidden||document.querySelector('dialog[open]'))return;
      if(!e.ctrlKey&&!e.altKey&&!e.shiftKey&&!e.metaKey&&split.contains(e.target)){
        if(e.key==='F8'||e.key==='F6'){
          e.preventDefault();
          const next=e.key==='F8'?divider:panel.element.contains(e.target)?viewport:
            panel.element.querySelector('[data-command="prj_novy"]');
          next.focus({preventScroll:true});
          return;
        }
      }
      let cmd;if(e.ctrlKey&&!e.altKey&&!e.shiftKey&&!e.metaKey)cmd={n:'prj_novy',o:'prj_otevrit',s:'prj_ulozit',e:'prj_export',z:'prj_back',y:'prj_forward'}[e.key.toLowerCase()];if(e.key==='F1')cmd='prj_help';if(e.altKey&&e.key==='F4')cmd='prj_konec';if(cmd){
      e.preventDefault();
      this.afterProjectOpen(()=>{
        const control=document.querySelector(`[data-command="${cmd}"]`);
        if(control&&!control.disabled){menuNavigation.dismiss();return this.commands.actionPerformed(cmd);}
      });
    }});
    window.addEventListener('beforeunload',e=>{if(Project.isChanged()&&!this.application.hidden){e.preventDefault();e.returnValue='';}});
  }
  openProjectFile(file){
    this.afterProjectOpen(async()=>{
      try{if(await Project.open(file)){this.repaint();this.enableButtons(true);}}
      catch(error){await message(error.message,'Výjimka');}
    },true);
  }
  afterProjectOpen(action, opening=false){
    // Swing's Open handler reads the project on the event thread. A queued
    // command must see its final result, including new enabled states.
    const previous=this.pendingProjectAction;
    if(!previous&&!opening)return action();
    const current=(previous??Promise.resolve()).then(action);
    this.pendingProjectAction=current;
    const done=()=>{if(this.pendingProjectAction===current)this.pendingProjectAction=null;};
    current.then(done,done);
    return current;
  }
  enableButtons(enable){for(const b of document.querySelectorAll('#tools_group button'))b.disabled=!enable;this.filtersGroup.enableButtons(enable);}
  update(){for(const [cmd,enabled]of [['prj_ulozit',Project.isChanged()],['prj_export',Project.exportEnabled],['prj_back',Project.backEnabled],['prj_forward',Project.forwardEnabled]])for(const b of document.querySelectorAll(`[data-command="${cmd}"]`))b.disabled=!enabled;}
  repaint(){this.paintPanel.model=Project.getModel();this.paintPanel.repaint();this.update();}
}
const main=new Main();
// Keep asynchronous toolkit failures visible as the desktop exception would be.
window.addEventListener('error',e=>{e.preventDefault();message(e.error?.message??e.message,'Výjimka');});
window.addEventListener('unhandledrejection',e=>{e.preventDefault();message(e.reason?.message??String(e.reason),'Výjimka');});
