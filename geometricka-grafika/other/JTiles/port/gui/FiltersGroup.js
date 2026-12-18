import {element} from './Dialogs.js';
import {FilterList} from '../filters/FilterList.js';
import {ComboNavigation} from '../../../../../_runtime/swing-combo.mjs';

export class FiltersGroup {
  constructor(command){
    this.element=element('fieldset',{id:'filters_group'});
    this.element.append(element('legend',{},'Filtry'));
    const row=element('div',{class:'filter-row'});
    this.filterBox=element('select',{id:'filterBox','aria-keyshortcuts':'Alt+F'});
    for(const [i,filter] of FilterList.list.entries())
      this.filterBox.append(element('option',{value:i},filter.getName()));
    row.append(element('label',{htmlFor:'filterBox'},'Vyberte filtr'),this.filterBox);
    this.textDesc=element('textarea',{id:'filter-description',readOnly:true,tabIndex:-1,rows:5,'aria-label':'Popis:'});
    this.filterBox.onchange=()=>this.textDesc.value=this.getSelectedFilter().getDescription();
    this.filterBox.onchange();
    const actions=element('div',{class:'filter-apply'});
    actions.append(element('button',{'data-command':'filter_set',onclick:()=>command('filter_set')},'Použít'));
    this.element.append(row,element('label',{htmlFor:'filter-description'},'Popis:'),this.textDesc,actions);
  }
  attachPicker(application,dismissMenu){
    // Unlike the standard Metal combo used elsewhere, the archived FiltersGroup
    // calls showPopup whenever focus enters this selector.
    this.navigation=new ComboNavigation(application,[this.filterBox],{openOnFocus:true});
    document.addEventListener('keydown',e=>{
      if(e.defaultPrevented||e.isComposing||e.ctrlKey||e.metaKey||e.shiftKey||!e.altKey||e.key.toLowerCase()!=='f'
        ||this.filterBox.disabled||application.hidden||document.querySelector('dialog[open]'))return;
      e.preventDefault();
      dismissMenu();
      this.filterBox.focus();
    });
  }
  getSelectedFilter(){return FilterList.list[this.filterBox.selectedIndex];}
  enableButtons(enable){
    if(!enable)this.navigation?.close();
    for(const e of this.element.querySelectorAll('select,textarea,button'))e.disabled=!enable;
  }
}
