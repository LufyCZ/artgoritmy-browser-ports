// The five original filters' nested SettingsDialog classes share only DOM construction here.
import {f,int,HSBtoRGB,hex,css} from '../Java.js';
import {element,modal,chooseColor,swingTabCycle} from './Dialogs.js';
import {swingTrack} from './SwingTrack.js';
import {argb,whiteColor} from '../model/ColorReference.js';
import {SpinnerNumberFormat} from '../../../../../_runtime/java8-spinner-format.mjs';
import {swingNumberArrows} from '../../../../../_runtime/swing-chooser-field.mjs';
function settingsModal(title,options){
  const d=modal(title,options);
  const radioStop=()=>d.body.querySelector('input[type=radio]');
  const stops=()=>[...d.dialog.querySelectorAll('form input:enabled,form button:enabled')]
    .filter(control=>control.tabIndex>=0&&(control.type!=='radio'||control===radioStop()));
  const show=d.show;
  d.show=()=>show(stops()[0]);
  // Swing traverses a radio group from its first button even when a
  // different radio is selected. Arrow keys move inside that group.
  swingTabCycle(d.dialog,stops,target=>target.type==='radio'?radioStop():target);
  const cancel=d.buttons.children[1];
  cancel.addEventListener('keydown',e=>{
    if(e.key==='Enter'&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey){
      // Swing's root pane invokes its default OK on Enter even when
      // Cancel has focus. Space still activates the focused button.
      e.preventDefault();
      d.ok.click();
    }
  });
  return d;
}
function check(text,checked=false){const label=element('label'),input=element('input',{type:'checkbox',checked});label.append(input,document.createTextNode(text));return {label,input};}
function slider(id,max,value){
  const input=element('input',{id,type:'range',min:0,max,step:1,value,'aria-label':id});
  // BasicSliderUI truncates its tenth-of-a-range block increment.
  const block=Math.max(1,Math.trunc(max/10));
  const steps={ArrowLeft:-1,ArrowDown:-1,ArrowRight:1,ArrowUp:1,Home:-max,End:max,
    PageUp:block,PageDown:-block};
  input.addEventListener('keydown',e=>{
    if(!Object.hasOwn(steps,e.key))return;
    e.preventDefault();
    const page=e.key==='PageUp'||e.key==='PageDown';
    if(e.shiftKey||e.altKey||e.metaKey||(e.ctrlKey&&!page))return;
    setValue(input,Number(input.value)+steps[e.key],
      ()=>input.dispatchEvent(new Event('input',{bubbles:true})));
  });

  return swingTrack(input);
}
function setValue(input,value,fn){const old=input.value;input.value=value;if(old!==input.value)fn();}
function swatch(){return element('div',{class:'swatch'});}
function colorPanel(initial){
  const p=element('button',{type:'button',tabIndex:-1,class:'swatch color-panel','aria-label':'Vybrat barvu'});
  // The Swing color panel keeps the preceding keyboard focus on a click.
  p.onpointerdown=e=>e.preventDefault();
  p.color=initial;p.style.background=css(argb(initial));
  p.onclick=async()=>{const c=await chooseColor(p.color);if(c!==null){p.color=c;p.style.background=css(argb(c));}};
  return p;
}
function rangePair(d,{min,max,scale=256,optional=true,size=false}){
  const cmin=check(size?'Minimální velikost':'Minimální světlost'),cmax=check(size?'Maximální velikost':'Maximální světlost'),smin=slider('minSlider',scale,0),smax=slider('maxSlider',scale,scale),vmin=size?element('span',{},'0 %'):swatch(),vmax=size?element('span',{},'0 %'):swatch();
  d.body.append(optional?cmin.label:element('label',{htmlFor:smin.id},'Minimální velikost'),smin,vmin,optional?cmax.label:element('label',{htmlFor:smax.id},'Maximální velikost'),smax,vmax);
  function state(which){const s=which==='min'?smin:smax,v=which==='min'?vmin:vmax;if(size)v.textContent=s.value+' %';else v.style.background=hex(HSBtoRGB(0,0,f(Number(s.value)/256)));if(Number(smax.value)<Number(smin.value)){if(which==='min')setValue(smax,smin.value,()=>state('max'));else setValue(smin,smax.value,()=>state('min'));}}
  smin.oninput=()=>state('min');smax.oninput=()=>state('max');
  for(const [c,s,v]of [[cmin,smin,vmin],[cmax,smax,vmax]])c.input.onchange=()=>{s.disabled=!c.input.checked;v.style.background=c.input.checked?hex(HSBtoRGB(0,0,f(Number(s.value)/256))):'#eeeeee';};
  setValue(smin,int(f(min*scale/(size?300:1))),()=>state('min'));setValue(smax,int(f(max*scale/(size?300:1))),()=>state('max'));
  if(optional){cmin.input.checked=min!==0;cmax.input.checked=max!==1;smin.disabled=!cmin.input.checked;smax.disabled=!cmax.input.checked;}
  return {cmin:cmin.input,cmax:cmax.input,smin,smax};
}
export async function showSettings(filter,model){switch(filter.getName()){
  case 'Random Color':return randomColor(filter);
  case 'Random Size':return randomSize(filter);
  case 'Gradient':return gradient(filter);
  case 'Light Gradient':return lightGradient(filter);
  case 'Sinus':return sinus(filter,model);
}}
async function randomColor(filter){const d=settingsModal('Random Color Filter',{columns:3});d.dialog.classList.add('three-columns');const hue=check('Pouze vybraný odstín'),s=slider('hueSlider',256,0),v=swatch();d.body.append(hue.label,s,v);s.oninput=()=>v.style.background=hex(HSBtoRGB(f(Number(s.value)/256),1,1));hue.input.onchange=()=>{s.disabled=!hue.input.checked;v.style.background=hue.input.checked?hex(HSBtoRGB(f(Number(s.value)/256),1,1)):'#eeeeee';};hue.input.checked=filter.hue_only;s.disabled=!filter.hue_only;setValue(s,int(f(filter.hue*256)),s.oninput);
  const pair=rangePair(d,{min:filter.bri_min,max:filter.bri_max});if(!await d.show())return false;filter.hue_only=hue.input.checked;if(filter.hue_only)filter.hue=f(Number(s.value)/256);filter.bri_min=pair.cmin.checked?f(Number(pair.smin.value)/256):0;filter.bri_max=pair.cmax.checked?f(Number(pair.smax.value)/256):1;return true;
}
async function randomSize(filter){const d=settingsModal('Random Size Filter',{columns:3});d.dialog.classList.add('three-columns');const pair=rangePair(d,{min:filter.size_min,max:filter.size_max,scale:300,optional:false,size:true});if(!await d.show())return false;filter.size_min=f(Number(pair.smin.value));filter.size_max=f(Number(pair.smax.value));return true;}
async function gradient(filter){const d=settingsModal('Gradient Filter'),p1=colorPanel(filter.color1),p2=colorPanel(filter.color2),h=element('input',{type:'radio',name:'direction',checked:filter.horizontal}),v=element('input',{type:'radio',name:'direction',checked:!filter.horizontal}),lh=element('label'),lv=element('label');lh.append(h,'Horizontálně');lv.append(v,'Vertikálně');d.body.append(element('span',{},'První barva'),p1,element('span',{},'Druhá barva'),p2,lh,lv);if(!await d.show())return false;filter.color1=p1.color;filter.color2=p2.color;filter.horizontal=h.checked;return true;}
async function lightGradient(filter){const d=settingsModal('Light Gradient Filter',{columns:3});d.dialog.classList.add('three-columns');const pair=rangePair(d,{min:filter.dark,max:filter.light}),sat=check('Měnit nasycení',filter.do_sat),rev=check('Otočit',filter.reverse);d.body.append(sat.label,rev.label,element('span'));if(!await d.show())return false;filter.dark=pair.cmin.checked?f(Number(pair.smin.value)/256):0;filter.light=pair.cmax.checked?f(Number(pair.smax.value)/256):1;filter.do_sat=sat.input.checked;filter.reverse=rev.input.checked;return true;}
async function sinus(filter,model){
  if(model.getRows()<1)throw new Error('java.lang.IllegalArgumentException: (minimum <= value <= maximum) is false');
  const d=settingsModal('Sinus Filter',{columns:1});d.dialog.classList.add('sinus-dialog');const main=element('fieldset'),legend=element('legend',{},'Hlavní nastavení'),row=element('div',{class:'sinus-main'}),sliders=element('div',{class:'sinus-sliders'}),preview=element('canvas',{width:200,height:174,'aria-label':'Sinus preview'}),inputs={};
  const initial=[filter.amplitude,f(filter.periods/2),filter.start,f(f(filter.shift/f(4*f(Math.PI)))+f(0.5))];
  for(const [i,[id,label]]of [['ampSlider','Amplituda'],['perSlider','Perioda'],['startSlider','Počátek'],['shiftSlider','Posun']].entries()){const s=slider(id,256,int(f(initial[i]*256)));inputs[id]=s;sliders.append(element('label',{htmlFor:id},label),s);s.oninput=()=>reload();}
  function values(){return {amplitude:f(Number(inputs.ampSlider.value)/256),periods:f(f(Number(inputs.perSlider.value)/256)*2),start:f(Number(inputs.startSlider.value)/256),shift:f(f(f(Number(inputs.shiftSlider.value)/256)-f(0.5))*f(4*f(Math.PI)))};}
  function reload(){const {amplitude,periods,start,shift}=values(),ctx=preview.getContext('2d'),cols=preview.width,maxAmplitude=Math.trunc(preview.height/2),sy=int(f(start*f(preview.height)));ctx.fillStyle='#fff';ctx.fillRect(0,0,cols,preview.height);ctx.fillStyle='#000';for(let x=0;x<cols;x++){const argument=2*Math.PI*(x/cols),sin=f(amplitude*f(Math.sin(periods*argument+shift))),y=-int(f(sin*f(maxAmplitude)));ctx.fillRect(x,sy+y,1,1);}}
  row.append(sliders,preview);main.append(legend,row);d.body.append(main);reload();
  const actions=element('fieldset'),grid=element('div',{class:'action-grid'});
  actions.append(element('legend',{},'Nastavení akcí'),grid);
  const color=check('Obarvit'),alpha=check('Zeslabit'),size=check('Zmenšit'),grad=check('Přechod');
  const p=colorPanel(whiteColor),cl=element('span',{},'Barva:'),stepLabel=element('label',{htmlFor:'stepSpinner'},'Počet kroků:');
  p.disabled=true;cl.classList.add('disabled');
  color.input.onchange=()=>{p.disabled=!color.input.checked;cl.classList.toggle('disabled',!color.input.checked);};
  const maxSteps=model.getRows(),format=new SpinnerNumberFormat(navigator.language);
  const steps=element('input',{id:'stepSpinner',type:'text',inputMode:'decimal',role:'spinbutton',
    'aria-valuemin':1,'aria-valuemax':maxSteps});
  // Swing keeps the draft separate from the model. The locale formatter
  // narrows it to a Java integer before the model's bounds are checked.
  let committedSteps=1,editedSteps=false;
  const showSteps=()=>{
    steps.value=format.format(committedSteps);
    steps.setAttribute('aria-valuenow',committedSteps);
    editedSteps=false;
  };
  const commitSteps=(revert=true)=>{
    if(!editedSteps){
      if(revert)showSteps();
      return true;
    }
    const value=format.parse(steps.value);
    if(value!==null&&value>=1&&value<=maxSteps){
      const changed=value!==committedSteps;
      committedSteps=value;
      editedSteps=false;
      // Swing refreshes the editor through a model change event. A
      // same-value Enter leaves the draft visible until focus changes.
      if(changed||revert)showSteps();
      return true;
    }
    if(revert)showSteps();
    return false;
  };
  const moveSteps=delta=>{
    if(!steps.disabled&&commitSteps(false)){
      const next=Math.min(maxSteps,Math.max(1,committedSteps+delta));
      if(next!==committedSteps){committedSteps=next;showSteps();}
    }
  };
  const spinner=swingNumberArrows(steps,'Počet kroků',moveSteps);
  grad.input.onchange=()=>{
    const disabled=!grad.input.checked;
    steps.disabled=disabled;
    stepLabel.classList.toggle('disabled',disabled);
    for(const button of spinner.querySelectorAll('button'))button.disabled=disabled;
  };
  grad.input.onchange();
  showSteps();
  grid.append(color.label,cl,p,alpha.label,element('span'),element('span'),size.label,element('span'),element('span'),grad.label,stepLabel,spinner);
  d.body.append(actions);
  steps.addEventListener('input',()=>{editedSteps=true;});
  steps.addEventListener('blur',()=>commitSteps());
  steps.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&editedSteps){
      e.preventDefault();showSteps();
    }else if(e.key==='Enter'&&editedSteps){
      e.preventDefault();commitSteps(false);
    }else if(e.key==='ArrowUp'||e.key==='ArrowDown'){
      e.preventDefault();
      moveSteps(e.key==='ArrowUp'?1:-1);
    }
  });
  d.validate=()=>{if(grad.input.checked)commitSteps();return true;};
  if(!await d.show())return false;Object.assign(filter,values());filter.flags=0;if(color.input.checked){filter.flags|=2;filter.clr=p.color;}if(alpha.input.checked)filter.flags|=4;if(size.input.checked)filter.flags|=8;if(grad.input.checked){filter.flags|=1;filter.steps=committedSteps;}else filter.steps=1;return true;
}
