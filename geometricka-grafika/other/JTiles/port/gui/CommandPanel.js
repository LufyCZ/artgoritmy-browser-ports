import {element} from './Dialogs.js';
import {ProjectGroup} from './ProjectGroup.js';
import {ToolsGroup} from './ToolsGroup.js';
import {FiltersGroup} from './FiltersGroup.js';
import {installSwingWheelScrolling} from '../../../../../_runtime/swing-wheel.mjs';
export function CommandPanel(command){
  const elementPanel=element('aside',{id:'command-panel'});
  const filtersGroup=new FiltersGroup(command);
  const inner=element('div',{class:'command-groups'});
  inner.append(ProjectGroup(command),ToolsGroup(command),filtersGroup.element);
  elementPanel.append(inner);
  installSwingWheelScrolling(elementPanel);
  elementPanel.addEventListener('keydown',event=>{
    if(event.defaultPrevented||event.isComposing)return;
    if(event.key==='Enter'&&event.target.matches('button')){
      // The Swing workspace has no default button. Space activates the focused command.
      event.preventDefault();
    }else if(event.key==='Tab'&&!(event.ctrlKey||event.altKey||event.metaKey)){
      const controls=inner.querySelectorAll('button:enabled, select:enabled');
      const first=controls[0],last=controls[controls.length-1];
      if(event.target!==(event.shiftKey?first:last))return;
      event.preventDefault();
      (event.shiftKey?last:first).focus();
    }
  });
  return {element:elementPanel,filtersGroup};
}
