import {element,button,dialog,message,numberSpinner} from './Dialogs.js';
import {parseFloatJava,floatString} from '../../Java.js';
export class DialogKernel{
 constructor(kernel){this.setKernel(kernel);}
 setKernel(kernel){this.kernel=structuredClone(kernel);this.width=kernel.width;this.height=kernel.height;this.cells=kernel.data.map(floatString);}
 getKernel(){return structuredClone(this.kernel);}
 show(){return new Promise(resolve=>{
 const ws=numberSpinner(this.width,'INT',1,undefined,'Width',()=>resize()),hs=numberSpinner(this.height,'INT',1,undefined,'Height',()=>resize()),width=ws.input,height=hs.input,table=element('table'),data=element('fieldset',{class:'kernelData'},[element('legend',{text:'Data'}),table]);
 // JTable retains an active editor's draft separately from the table model.
 // Only model values feed the kernel when its OK button is clicked.
 let draft=null;
 const commit=()=>{if(draft){this.cells[draft.index]=draft.input.value;draft=null;}};
 const redraw=()=>{
   draft=null;table.replaceChildren();
   for(let y=0;y<this.height;y++){
     const row=element('tr');
     for(let x=0;x<this.width;x++){
       const index=y*this.width+x,input=element('input',{type:'text',value:this.cells[index]??'',ariaLabel:`Row ${y+1} column ${x+1}`});
       input.onfocus=()=>{if(draft&&draft.input!==input)commit();};
       input.oninput=()=>{draft={index,input};};
       input.onkeydown=e=>{
         if(e.key==='Enter'||e.key==='Tab')commit();
         else if(e.key==='Escape'&&draft?.input===input){e.preventDefault();e.stopPropagation();draft=null;input.value=this.cells[index]??'';}
       };
       row.append(element('td',{},[input]));
     }
     table.append(row);
   }
 };
 const resize=()=>{const w=width.modelValue,h=height.modelValue;if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1)return;const next=Array(w*h).fill(null);for(let y=0;y<Math.min(h,this.height);y++)for(let x=0;x<Math.min(w,this.width);x++)next[y*w+x]=this.cells[y*this.width+x];this.width=w;this.height=h;this.cells=next;redraw();};
 redraw();let d;
 const body=element('div',{class:'kernelBody'},[element('fieldset',{class:'kernelSize'},[element('legend',{text:'Size'}),element('label',{text:'Width'}),ws.el,element('label',{text:'Height'}),hs.el]),data,element('div',{class:'buttons'},[button('Cancel',()=>d.close(),{iconFile:'50.png'}),button('OK',async()=>{let values;try{values=this.cells.map(v=>parseFloatJava(v===null?'0':v));}catch{await message('Bad number format');return;}this.kernel={width:this.width,height:this.height,data:values};d.close();},{iconFile:'02.png'})])]);d=dialog('Convolution kernel',body,resolve,{closeOnEscape:false});
 });}
}
