import {StrToInt} from './numeric.mjs';
import {el} from './ui.mjs';

export function configureCommandKeys(command){
  const {box,controls}=command;
  const inputFor=name=>controls.get(name)?.querySelector('input,select,button');
  const iterationBox=controls.get('SpinEditIterCount'),iteration=inputFor('SpinEditIterCount');
  const {MinValue:min,MaxValue:max,Increment:increment,MaxLength}=iterationBox._node.props;
  iteration.type='text';
  iteration.inputMode='numeric';
  iteration.maxLength=MaxLength;
  iteration.setAttribute('role','spinbutton');
  iteration.setAttribute('aria-valuemin',min);
  iteration.setAttribute('aria-valuemax',max);
  iteration.onkeydown=null;
  const clamp=value=>Math.max(min,Math.min(max,value));
  const count=()=>{
    try{return StrToInt(iteration.value);}
    catch{return min;}
  };
  const syncIteration=()=>iteration.setAttribute('aria-valuenow',clamp(count()));
  const setIteration=value=>{
    iteration.value=String(clamp(value));
    iteration.setSelectionRange(0,0);
    syncIteration();
  };
  iteration.addEventListener('focus',()=>iteration.select());
  iteration.addEventListener('input',syncIteration);
  iteration.addEventListener('blur',()=>{
    const value=count();
    if(value!==clamp(value))setIteration(value);
  });
  const step=direction=>{
    iteration.focus();
    setIteration(count()+direction*increment);
  };
  iterationBox.classList.add('command-iteration');
  const arrows=el('div',{class:'command-iteration-arrows'});
  for(const [direction,text,label] of [[1,'▴','Increase iterations'],[-1,'▾','Decrease iterations']]){
    const button=el('button',{'aria-label':label,tabindex:-1},text);
    button.onmousedown=event=>event.preventDefault();
    button.onclick=()=>step(direction);
    arrows.append(button);
  }
  iterationBox.append(arrows);
  syncIteration();

  const pageControl=controls.get('PageControl');
  const tabs=[...pageControl.querySelectorAll('.tab-strip button')];
  const tabIndex=()=>tabs.findIndex(tab=>tab.classList.contains('selected'));
  const activePage=()=>pageControl._node.children[tabIndex()];
  const editable=element=>element&&!element.disabled&&
    (element.type!=='radio'||element.checked)&&!element.closest('[hidden]');
  function stops(nodes){
    return nodes.filter(node=>Number.isInteger(node.props.TabOrder)&&node.props.TabStop!==false)
      .sort((a,b)=>a.props.TabOrder-b.props.TabOrder)
      .flatMap(node=>node.children.length?stops(node.children):[inputFor(node.name)])
      .filter(editable);
  }
  const pageStops=()=>stops(activePage()?.children??[]);
  const tabStops=()=>[
    ...stops(controls.get('Panel1')._node.children),
    tabs[tabIndex()],
    ...pageStops(),
  ].filter(editable);
  box.querySelector('.titlebar button').tabIndex=-1;

  let lastFocus;
  command.body.addEventListener('focusin',event=>{lastFocus=event.target;});
  const focusState=(element=lastFocus)=>({
    element,
    selection:element===iteration?[iteration.selectionStart,iteration.selectionEnd]:null,
  });
  const restoreFocus=state=>{
    if(state?.element?.isConnected&&editable(state.element)){
      state.element.focus();
      if(state.selection)iteration.setSelectionRange(...state.selection);
    }else{
      inputFor('BitBtnLoad').focus();
    }
  };
  box.addEventListener('keydown',event=>{
    if(event.isComposing||event.metaKey)return;
    const {key,shiftKey,target}=event;
    if(event.altKey&&!event.ctrlKey&&['l','s'].includes(key.toLowerCase())){
      event.preventDefault();
      event.stopPropagation();
      if(!event.repeat)inputFor(key.toLowerCase()==='l'?'BitBtnLoad':'BitBtnSave').click();
      return;
    }
    if(event.altKey)return;
    const direction=shiftKey?-1:1;
    if(key==='Tab'){
      event.preventDefault();
      event.stopPropagation();
      if(event.ctrlKey){
        if(command.running)return;
        const index=tabIndex(),oldPage=controls.get(activePage()?.name);
        const next=tabs[(index+direction+tabs.length)%tabs.length];
        next.click();
        if(target===tabs[index])next.focus();
        else if(oldPage?.contains(target))(pageStops()[0]??next).focus();
      }else{
        const items=tabStops();
        const index=items.indexOf(target);
        const next=index<0?(shiftKey?items.length-1:0):(index+direction+items.length)%items.length;
        items[next]?.focus();
      }
    }else if(target===iteration&&!event.ctrlKey&&['ArrowUp','ArrowDown'].includes(key)){
      event.preventDefault();
      step(key==='ArrowUp'?1:-1);
    }
  });
  return {focusState,restoreFocus,syncIteration};
}
