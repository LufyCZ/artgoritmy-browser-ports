import {element,button,dialog} from './Dialogs.js';
import {models,fromRGBA,toRGBA} from './ChooserColorModels.js';
import {f} from '../../Java.js';

const clamp=(v,max)=>Math.max(0,Math.min(max,v));
const cssColor=([r,g,b,a=255])=>`rgba(${r},${g},${b},${a/255})`;
const hexCode=rgba=>rgba.slice(0,3).map(v=>v.toString(16).padStart(2,'0')).join('').toUpperCase();
const axes=[[1,2],[0,2],[0,1]];
const tabs=['Swatches',...Object.keys(models)];

export class DialogColor{
 constructor(color,prevPanel){
   this.prevPanel=prevPanel;
   this.panels={};
   this.tab='Swatches';
   this.swatchPositions={main:0,recent:0};
   this.recent=Array.from({length:35},()=>[238,238,238,255]);
   this.setColor(color);
 }
 selectColor(color,source){
   if(this.selected?.every((v,i)=>v===color[i]))return;
   this.selected=color.slice();
   for(const [tab,state] of Object.entries(this.panels)){
     if(tab!==source){
       state.values=fromRGBA(tab,color);
       state.entered=[];
     }
   }
 }
 setColor([r,g,b,a=255]){
   this.color=[r,g,b,a];
   this.selectColor(this.color);
   this.prevPanel.style.background=cssColor(this.color);
 }
 getColor(){return this.color.slice();}

 swatchPanel(update){
   const grid=element('div',{class:'colorSwatches'}),recent=element('div',{class:'recentSwatches'});
   const grids=[
     {id:'main',el:grid,columns:31,colors:Array.from({length:279},(_,i)=>
       [...DialogColor.swatches.slice(3*i,3*i+3),255])},
     {id:'recent',el:recent,columns:5,colors:this.recent}
   ];
   const style=(cell,color,id)=>{
     cell.style.background=cssColor(color);
     cell.setAttribute('aria-label',(id==='recent'?'Recent ':'')+color.slice(0,3).join(', '));
   };
   for(const {id,el,columns,colors} of grids){
     let cells;
     const move=(index,focus)=>{
       this.swatchPositions[id]=index;
       cells.forEach((cell,i)=>cell.tabIndex=i===index?0:-1);
       if(focus)cells[index].focus();
     };
     cells=colors.map((color,i)=>{
       const cell=button('',()=>{
         move(i,true);
         const next=colors[i];
         this.selectColor(next);
         if(id==='main'){
           this.recent.unshift(next.slice());
           this.recent.pop();
           this.recent.forEach((c,j)=>style(recent.children[j],c,'recent'));
         }
         update();
       });
       style(cell,color,id);
       cell.addEventListener('keydown',e=>{
         let next=i;
         if(e.key==='Home')next=0;
         else if(e.key==='End')next=cells.length-1;
         else if(e.key==='ArrowLeft'&&i%columns)next--;
         else if(e.key==='ArrowRight'&&i%columns!==columns-1)next++;
         else if(e.key==='ArrowUp'&&i>=columns)next-=columns;
         else if(e.key==='ArrowDown'&&i+columns<cells.length)next+=columns;
         else return;
         e.preventDefault();
         move(next,true);
       });
       return cell;
     });
     move(this.swatchPositions[id],false);
     el.append(...cells);
   }
   return element('div',{class:'swatchesLayout'},[grid,
     element('div',{},[element('div',{text:'Recent:'}),recent])]);
 }

 modelPanel(tab,update){
   const {labels,max,defaults}=models[tab];
   const state=this.panels[tab]??={values:fromRGBA(tab,this.selected),entered:[],mode:0};
   const fields=element('div',{class:'colorModelFields'});
   const square=element('canvas',{width:180,height:180,ariaLabel:tab+' color diagram'});
   const scale=element('canvas',{width:19,height:180,ariaLabel:tab+' color scale'});
   const code=tab==='RGB'?element('input',{type:'text',maxLength:6,ariaLabel:'Color Code',spellcheck:false}):null;
   const controls=[];
   const display=i=>state.entered[i]??Math.trunc(f(state.values[i]*max[i]));
   const updateColor=()=>{
     this.selectColor(toRGBA(tab,state.values),tab);
     update();
     paint();
   };
   const updateControl=(i,input)=>{
     if(input.value==='')return;
     const value=clamp(Math.trunc(Number(input.value)),max[i]);
     if(!Number.isFinite(value))return;
     state.values[i]=f(value/max[i]);
     state.entered[i]=value;
     updateColor();
   };
   labels.forEach((name,i)=>{
     const title=element('span',{text:name}),range=element('input',{type:'range',min:0,max:max[i],step:1,ariaLabel:name+' slider'});
     const num=element('input',{type:'number',min:0,max:max[i],step:1,ariaLabel:name});
     const mode=i<3?element('input',{type:'radio',name:'colorMode',checked:i===state.mode,ariaLabel:name+' mode'}):null;
     if(mode)mode.onchange=()=>{state.mode=i;paint();};
     range.oninput=()=>updateControl(i,range);
     num.oninput=()=>updateControl(i,num);
     num.onblur=()=>{num.value=display(i);};
     controls.push({range,num});
     fields.append(element('div',{class:'colorModelRow'},[element('label',{},mode?[mode,title]:[title]),range,num]));
   });
   if(code){
     const commit=()=>{
       if(/^[0-9A-F]{1,6}$/i.test(code.value)){
         const rgb=parseInt(code.value,16);
         this.selectColor([(rgb>>16)&255,(rgb>>8)&255,rgb&255,this.selected[3]]);
         update();
         paint();
       }else code.value=hexCode(this.selected);
     };
     code.onfocus=()=>queueMicrotask(()=>code.select());
     code.oninput=()=>{code.value=code.value.toUpperCase().replace(/[^0-9A-F]/g,'').slice(0,6);};
     code.onblur=commit;
     code.onkeydown=e=>{
       if(e.key==='Enter'){e.preventDefault();commit();code.select();}
     };
     fields.append(element('label',{class:'colorHex'},[element('span',{text:'Color Code'}),code]));
   }
   const paint=()=>{
     const values=state.values;
     const z=state.mode,[x,y]=axes[z];
     controls.forEach(({range,num},i)=>{range.value=num.value=display(i);});
     if(code)code.value=hexCode(this.selected);
     for(const canvas of [square,scale]){
       const {width,height}=canvas,ctx=canvas.getContext('2d'),img=ctx.createImageData(width,height);
       const draft=values.slice(),isSquare=canvas===square,dx=f(1/(width-1)),dy=f(1/(height-1));
       if(!isSquare){draft[x]=defaults[x]??values[x];draft[y]=defaults[y]??values[y];}
       let sy=0;
       for(let py=0;py<height;py++,sy=f(sy+dy)){
         draft[isSquare?y:z]=f(1-sy);
         const row=isSquare?null:toRGBA(tab,draft);
         let sx=0;
         for(let px=0;px<width;px++,sx=f(sx+dx)){
           if(isSquare)draft[x]=sx;
           const [r,g,b]=row??toRGBA(tab,draft),offset=(py*width+px)*4;
           img.data[offset]=r;img.data[offset+1]=g;img.data[offset+2]=b;img.data[offset+3]=255;
         }
       }
       ctx.putImageData(img,0,0);
       ctx.globalCompositeOperation='difference';ctx.fillStyle='white';
       if(isSquare){
         const px=Math.trunc(f(values[x]*(width-1))),py=Math.trunc(f(f(1-values[y])*(height-1)));
         ctx.fillRect(px-8,py,17,1);ctx.fillRect(px,py-8,1,17);
       }else ctx.fillRect(0,Math.trunc(f(f(1-values[z])*(height-1))),width,1);
       ctx.globalCompositeOperation='source-over';
     }
   };
   const pick=(canvas,e)=>{
     const rect=canvas.getBoundingClientRect();
     const z=state.mode,[x,y]=axes[z],v=f(clamp((e.clientY-rect.top)/(rect.height-1),1));
     if(canvas===square){
       state.values[x]=f(clamp((e.clientX-rect.left)/(rect.width-1),1));
       state.values[y]=f(1-v);
       state.entered[x]=state.entered[y]=undefined;
     }else{
       state.values[z]=f(1-v);
       state.entered[z]=undefined;
     }
     updateColor();
   };
   for(const canvas of [square,scale]){
     canvas.onpointerdown=e=>{if(e.button===0){canvas.setPointerCapture(e.pointerId);pick(canvas,e);}};
     canvas.onpointermove=e=>{if(e.buttons&1)pick(canvas,e);};
   }
   paint();
   return element('div',{class:'colorModelLayout'},[square,scale,fields]);
 }

 show(){return new Promise(resolve=>{
   const strip=element('div',{class:'tabs'}),panel=element('div'),preview=element('span',{text:'Sample Text  Sample Text'});
   const sample=element('span',{class:'colorSample',ariaLabel:'Selected color'});
   const update=()=>{
     sample.style.backgroundColor=cssColor(this.selected);
     preview.style.color=cssColor(this.selected);
   };
   const render=()=>{
     for(const tab of strip.children)tab.setAttribute('aria-selected',String(tab.textContent===this.tab));
     panel.replaceChildren(this.tab==='Swatches'?this.swatchPanel(update):this.modelPanel(this.tab,update));
   };
   for(const tab of tabs)strip.append(button(tab,()=>{if(tab!==this.tab){this.tab=tab;render();}}));
   render();
   update();
   let dlg;
   const body=element('div',{class:'colorBody'},[strip,panel,element('fieldset',{class:'colorPreview'},[
     element('legend',{text:'Preview'}),preview,sample]),element('div',{class:'buttons'},[
       button('Cancel',()=>dlg.close(),{iconFile:'50.png'}),
       button('OK',()=>{this.setColor(this.selected);dlg.close();},{iconFile:'02.png'})
     ])]);
   dlg=dialog('Color',body,resolve,{closeOnEscape:false});
 });}
}
