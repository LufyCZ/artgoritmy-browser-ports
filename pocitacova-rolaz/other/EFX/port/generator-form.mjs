import {generatorSpecs,sampleGenerator,setGeneratorValue} from './generators.mjs';
import {Round,extended,integer,mul} from './numeric.mjs';
import {dialog,renderForm,setValue,el,message} from './ui.mjs';
import {generatorScrollbar} from './generator-scrollbar.mjs';
const openForms=new WeakMap();
export function closeGenerator(gen){openForms.get(gen)?.close();}
export function setGeneratorVisibility(gen,visible){
  openForms.get(gen)?.setVisible(visible);
}
export function showGenerator(gen,name,forms,rng){
  if(!gen)throw Error('Generator not assigned.');
  if(openForms.has(gen)){openForms.get(gen).activateEditor();return;}
  const spec=generatorSpecs[gen.type];if(!spec.params.length)throw Error('Params out of range');
  const d=dialog(spec.name+' - '+name,forms.TGENFORM.props.ClientWidth,forms.TGENFORM.props.ClientHeight,false,()=>{
    d.cancelScroll();openForms.delete(gen);
  });
  d.shade.style.zIndex=110;d.shade.style.left='280px';d.shade.style.top='35px';openForms.set(gen,d);
  let openedValues=gen.values.slice();
  let index=0,expanded=true,multiplier=1,warning=false;
  const selectEdit=()=>{edit.focus();edit.select();};
  const position=n=>Math.trunc(n*multiplier);
  async function commit(){
    const text=edit.value.trim(),n=Number(text),[,min,max]=spec.params[index];
    const error=!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(text)||!Number.isFinite(n)
      ? 'Please enter a real number.' : n<min||n>max ? 'Number out of range.' : null;
    if(error){
      warning=true;
      try{await message(error,'Warning');}
      finally{warning=false;selectEdit();}
      return null;
    }
    setGeneratorValue(gen,index,n);
    return n;
  }
  const graph=()=>{
    if(!expanded)return;const histogram=new Int32Array(256);
    for(let i=0;i<2001;i++){const bin=Math.trunc(sampleGenerator(gen,rng)*255);if(bin<0||bin>255)throw Error('Access violation');histogram[bin]++;}
    const host=controls.get('PaintBox');host.replaceChildren();const canvas=el('canvas',{width:255,height:141,'aria-label':'Generator histogram'});host.append(canvas);
    const ctx=canvas.getContext('2d');ctx.fillStyle='#f0f0f0';ctx.fillRect(0,0,255,141);ctx.strokeStyle='#008000';ctx.strokeRect(1.5,1.5,252,138);ctx.fillStyle='#000';
    const unit=extended(9259542123273814145n,-71);
    for(let i=0;i<255;i++){
      const height=histogram[i];
      // The native one-pixel-wide GDI rectangles do not fill a one-row bar.
      if(height<=1)continue;
      const left=integer(mul(extended(i*255),unit)),right=integer(mul(extended((i+1)*255),unit));
      ctx.fillRect(left,141-height,right-left,height);
    }
  };
  const display=(redraw=true)=>{
    const [,min,max]=spec.params[index];setValue(controls,'LabelMin',min);setValue(controls,'LabelMax',max);setValue(controls,'Edit',gen.values[index]);
    multiplier=1;while(Round(max*multiplier)-Round(min*multiplier)<2)multiplier*=10;
    scroll.setBounds(Round(min*multiplier),Round(max*multiplier),position(gen.values[index]));
    if(redraw)graph();
  };
  const slide=()=>{
    setGeneratorValue(gen,index,scroll.position/multiplier);
    edit.value=gen.values[index];graph();
  };
  const controls=renderForm(forms.TGENFORM,d.body,node=>guard(()=>{
    if(node.name==='SpeedButtonUp'||node.name==='SpeedButtonDown'){
      expanded=node.name==='SpeedButtonDown';controls.get('Panel1').hidden=!expanded;controls.get('SpeedButtonUp').hidden=!expanded;controls.get('SpeedButtonDown').hidden=expanded;d.body.style.height=(expanded?262:113)+'px';graph();
    }
  }));
  const edit=controls.get('Edit').querySelector('input');
  const scroll=generatorScrollbar(controls.get('ScrollBar'),()=>guard(slide));
  d.cancelScroll=scroll.cancel;
  d.box.querySelector('.titlebar button').tabIndex=-1;
  for(const name of ['SpeedButtonUp','SpeedButtonDown'])controls.get(name).querySelector('button').tabIndex=-1;
  const tabs=controls.get('TabControl').querySelector('.tab-strip');tabs.replaceChildren();
  tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label','Generator parameters');
  const buttons=spec.params.map(([label],i)=>{
    const button=el('button',{type:'button',role:'tab'},label);
    button.onclick=()=>guard(()=>choose(i));tabs.append(button);return button;
  });
  const updateTabs=()=>buttons.forEach((button,i)=>{
    button.classList.toggle('selected',i===index);
    button.tabIndex=i===index?0:-1;
    button.setAttribute('aria-selected',i===index);
  });
  d.setVisible=visible=>{
    if(!visible)d.cancelScroll();
    if(d.shade.hidden===!visible)return;
    d.shade.hidden=!visible;
    // The paint box receives a new paint when the tool is shown again.
    // A collapsed graph stays hidden and therefore consumes no samples.
    if(visible)guard(graph);
  };
  d.activateEditor=()=>{
    d.setVisible(true);
    // The original gear reinitializes this editor's fields and Escape
    // baseline without invalidating the paint box or changing placement.
    openedValues=gen.values.slice();
    index=0;
    updateTabs();
    display(false);
    selectEdit();
  };
  async function choose(next){
    if(next===index||warning||await commit()===null)return;
    index=next;updateTabs();display();selectEdit();
  }
  async function accept(){
    if(warning)return;
    const n=await commit();if(n===null)return;
    // VCL first paints the accepted real number. If the thumb moves,
    // its change event then quantizes the value and paints a second time.
    // That order matters when rounding changes the sampler's RNG use.
    graph();
    if(scroll.setPosition(position(n)))slide();
    selectEdit();
  }
  function guard(action){return Promise.resolve().then(action).catch(e=>message(e.message));}
  d.box.addEventListener('keydown',e=>{
    if(e.isComposing||e.altKey||e.metaKey)return;
    const fromTab=buttons.includes(e.target);
    const cycle=direction=>choose((index+direction+buttons.length)%buttons.length);
    let action;
    if(e.key==='Tab'&&!warning)action=e.ctrlKey?()=>cycle(e.shiftKey?-1:1):
      ()=>e.target===edit?buttons[index].focus():selectEdit();
    else if(!e.ctrlKey&&fromTab&&(e.key==='ArrowRight'||e.key==='ArrowLeft'))action=()=>{
      const next=Math.max(0,Math.min(index+(e.key==='ArrowRight'?1:-1),buttons.length-1));
      return choose(next);
    };
    else if(!e.ctrlKey&&e.target===edit&&e.key==='Enter')action=accept;
    else if(!e.ctrlKey&&e.target===edit&&e.key==='Escape')action=()=>{
      // Escape restores the text cached when the editor opened, not
      // the generator parameter already committed by a previous action.
      edit.value=openedValues[index];selectEdit();
    };
    if(action){e.preventDefault();e.stopPropagation();guard(action);}
  });
  d.box.querySelector('.titlebar button').onclick=()=>d.close();updateTabs();display();selectEdit();
}
