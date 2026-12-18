import {f,int,hex,opaque,css} from '../Java.js';
import {fromColor,toColor,modelLabels,maximum} from './ColorModel.js';
import {swingTrack} from './SwingTrack.js';
import {argb,asColor,newColor,swingColorClass} from '../model/ColorReference.js';
const recentDefault = newColor(0xffeeeeee,swingColorClass);
export function element(tag,attrs={},text){const e=document.createElement(tag);for(const [k,v]of Object.entries(attrs)){if(k==='class')e.className=v;else if(k.startsWith('on'))e.addEventListener(k.slice(2),v);else if(k in e)e[k]=v;else e.setAttribute(k,v);}if(text!==undefined)e.textContent=text;return e;}
export function swingTabCycle(dialog, stops, focusStop = target => target) {
  dialog.querySelector('.close').tabIndex = -1;
  dialog.addEventListener('keydown', event => {
    if (event.key !== 'Tab' || event.ctrlKey || event.altKey || event.metaKey) return;
    const order = stops();
    if (!order.length) return;
    const current = order.indexOf(focusStop(event.target));
    const direction = event.shiftKey ? -1 : 1;
    const next = current < 0 ? (event.shiftKey ? order.length - 1 : 0)
      : (current + direction + order.length) % order.length;
    event.preventDefault();
    order[next].focus();
  });
}
export function modal(title,{columns=2,cancel=true,defaultButton=true,escape=true,cycleFocus=false,optionPane=false}={}){
  const dialog=element('dialog',{class:'window'}),bar=element('div',{class:'titlebar'},title),close=element('button',{type:'button',class:'close','aria-label':'Zavřít'},'×');bar.append(close);const form=element('form'),body=element('div',{class:'dialog-grid'});body.style.gridTemplateColumns=`repeat(${columns}, minmax(0,1fr))`;const buttons=element('div',{class:'dialog-buttons'}),ok=element('button',{type:defaultButton?'submit':'button'},'OK');buttons.append(ok);let resolve;const result=new Promise(r=>resolve=r);let done=false;
  const finish=v=>{if(done)return;done=true;dialog.close();dialog.remove();resolve(v);};
  form.addEventListener('submit',e=>{e.preventDefault();if(defaultButton)accept();});const accept=()=>{if(api.validate&&!api.validate())return;finish(true);};if(!defaultButton)ok.onclick=accept;
  if(cancel)buttons.append(element('button',{type:'button',onclick:()=>finish(false)},'Zrušit'));
  close.onclick=()=>finish(false);dialog.addEventListener('cancel',e=>{e.preventDefault();if(escape)finish(false);});form.append(body,buttons);dialog.append(bar,form);document.body.append(dialog);
  if(cycleFocus||optionPane)swingTabCycle(dialog,()=>[...form.querySelectorAll('input:enabled,button:enabled')]
    .filter(control=>control.tabIndex>=0));
  if(optionPane)dialog.addEventListener('keydown',event=>{
    // Swing's option pane keeps OK as the default even when Cancel has focus.
    if(event.key!=='Enter'||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return;
    event.preventDefault();
    ok.click();
  });
  if(!defaultButton)dialog.addEventListener('keydown',event=>{
    // Swing buttons in a dialog without a default action respond to Space.
    if(event.key==='Enter'&&event.target.matches('button'))event.preventDefault();
  });
  const api={dialog,body,buttons,ok,result,finish,validate:null,show(initial){
    dialog.showModal();
    const input=initial??body.querySelector('input:not([disabled]),button:not([disabled])');
    (input??ok).focus();input?.select?.();return result;
  }};return api;
}
export async function message(text,title='Chyba',cancel=false){const d=modal(title,{columns:1,cancel,cycleFocus:true});d.body.append(element('div',{class:'message'},text));return d.show();}
export const showInputErrorDialog=()=>message('Chybný vstup!');
export const showSaveErrorDialog=()=>message('Nelze uložit projekt!');
export const showOpenErrorDialog=()=>message('Nelze otevřít projekt!');
export async function showSaveCloseDialog(){
  const d=modal('Uložit?',{columns:1,cancel:false});
  d.body.append(element('div',{},'Projekt byl změněn, přejete si změny uložit?'));
  const options=['Uložit projekt','Zahodit změny','Storno'].map((label,value)=>
    element('button',{type:'button',onclick:()=>d.finish(value)},label));
  d.buttons.replaceChildren(...options);
  swingTabCycle(d.dialog,()=>options);
  d.show();options[2].focus();
  const result=await d.result;return result===false?2:result;
}
export async function showAboutDialog(){const d=modal('O Programu',{columns:1,optionPane:true});d.buttons.children[1].textContent='Cancel';const row=element('div',{class:'about'});row.append(element('img',{src:'app/jTiles/images/icon.png',alt:''}),element('div',{class:'message'},'Program pro tvorbu kachlových grafik\nAntonín Kyselák, FIT VUT v Brně'));d.body.append(row);return d.show();}
export async function chooseColor(initial){
  const palette=await fetch(new URL('../swatches.json',import.meta.url)).then(r=>{if(!r.ok)throw new Error('Cannot load Swing swatches');return r.json();});
  const paletteColors=palette.map(rgb=>newColor(opaque(rgb)));
  const d=modal('Vybrat barvu',{columns:1}),tabs=element('div',{class:'tabs',role:'group','aria-label':'Barevný model'}),content=element('div',{class:'color-content'}),preview=element('div',{class:'color-preview'},'Sample Text  Sample Text'),selected=element('div',{class:'color-sample'}),recent=Array(35).fill(recentDefault),states={},swatchCursor={main:0,recent:0};let selectedColor=asColor(initial),color=argb(selectedColor),active='Swatches',draw=()=>{};
  d.dialog.classList.add('color-dialog');d.buttons.children[1].textContent='Cancel';
  const update=(c,origin)=>{
    const value=argb(c);
    // DefaultColorSelectionModel ignores a new Color that is equal in ARGB.
    if(color!==value)selectedColor=asColor(c);
    color=value;preview.style.color=css(color);selected.style.background=css(color);
    // Swing refreshes each panel's channels when the shared color changes,
    // but does not reset that panel's selected color-plane axis.
    for(const [tab,state] of Object.entries(states))if(tab!==origin)state.values=fromColor(tab,color);
  };
  function swatchKeys(grid,columns,which){
    const cells=[...grid.children];
    cells.forEach((cell,i)=>{
      cell.tabIndex=i===swatchCursor[which]?0:-1;
      cell.addEventListener('focus',()=>{
        cells[swatchCursor[which]].tabIndex=-1;
        cell.tabIndex=0;
        swatchCursor[which]=i;
      });
    });
    grid.addEventListener('keydown',e=>{
      const i=swatchCursor[which],col=i%columns,row=Math.floor(i/columns);
      const horizontal=getComputedStyle(grid).direction==='rtl'?-1:1;
      let next=i;
      switch(e.key){
        case 'ArrowLeft':case 'ArrowRight':{
          const column=col+(e.key==='ArrowRight'?horizontal:-horizontal);
          if(column>=0&&column<columns)next=row*columns+column;
          break;
        }
        case 'ArrowUp':if(row>0)next=i-columns;break;
        case 'ArrowDown':if(i+columns<cells.length)next=i+columns;break;
        case 'Home':next=0;break;
        case 'End':next=cells.length-1;break;
        case 'Enter':e.preventDefault();d.ok.click();return;
        default:return; // Native button Space activates the focused swatch.
      }
      e.preventDefault();
      cells[next].focus();
    });
  }
  function render(tab){
    active=tab;content.replaceChildren();
    for(const button of tabs.children){
      const selected=button.textContent===tab;
      button.classList.toggle('selected',selected);
      button.tabIndex=selected?0:-1;
      button.setAttribute('aria-pressed',String(selected));
    }
    if(tab==='Swatches'){const grid=element('div',{class:'swatches',role:'group','aria-label':'Swatches'}),recentBox=element('div',{class:'recent'}),recentGrid=element('div',{class:'recent-grid',role:'group','aria-label':'Recent'}),wrap=element('div',{class:'palette-wrap'});recentBox.append(element('span',{},'Recent:'),recentGrid);
      const recentButtons=[];const refresh=()=>recentButtons.forEach((b,i)=>b.style.background=hex(argb(recent[i])));
      const select=(c,isRecent=false)=>{update(c);if(!isRecent){recent.pop();recent.unshift(c);refresh();}};
      for(const ref of paletteColors){const c=argb(ref),s=element('button',{type:'button',title:`${(c>>>16)&255}, ${(c>>>8)&255}, ${c&255}`,'aria-label':`RGB ${(c>>>16)&255}, ${(c>>>8)&255}, ${c&255}`,onclick:()=>select(ref)});s.style.background=hex(c);grid.append(s);}
      for(let i=0;i<35;i++){const s=element('button',{type:'button','aria-label':'Recent '+(i+1),onclick:()=>select(recent[i],true)});recentGrid.append(s);recentButtons.push(s);}refresh();swatchKeys(grid,31,'main');swatchKeys(recentGrid,7,'recent');wrap.append(grid,recentBox);content.append(wrap);draw=()=>{};
    }else{const state=states[tab]??(states[tab]={values:fromColor(tab,color),axis:0}),controls=[],labels=modelLabels[tab],row=element('div',{class:'chooser-model'}),plane=element('canvas',{width:182,height:182,tabIndex:0,'aria-label':tab+' color plane'}),bar=element('canvas',{width:18,height:182,tabIndex:0,'aria-label':tab+' color axis'}),channels=element('div',{class:'channels'});row.append(plane,bar,channels);content.append(row);
      const indices=()=>({z:state.axis,y:state.axis!==2?2:1,x:state.axis!==0?0:1});
      let code;
      function sync(){controls.forEach(([range,num],i)=>{const v=int(f(state.values[i]*maximum(tab,i)));range.value=v;num.value=v;});if(code)code.value=(color&0xffffff).toString(16).padStart(6,'0').toUpperCase();}
      function changed(){update(toColor(tab,state.values),tab);sync();draw();}
      labels.forEach((name,i)=>{const label=element('label'),range=element('input',{type:'range',min:0,max:maximum(tab,i),step:1,'aria-label':name}),num=element('input',{type:'number',min:0,max:maximum(tab,i),step:1,'aria-label':name+' value'});if(i<3){const radio=element('input',{type:'radio',name:'color-axis',checked:i===state.axis,'aria-label':name+' axis',onchange:()=>{state.axis=i;draw();}});label.append(radio);}label.append(name);const clamp=value=>Math.max(0,Math.min(maximum(tab,i),int(Number(value))));const input=value=>{if(!Number.isFinite(Number(value)))return;state.values[i]=f(clamp(value)/maximum(tab,i));changed();};range.oninput=()=>input(range.value);
        // Swing restores an empty draft. Number('') otherwise turns it
        // into zero, unlike a real numeric draft that should be clamped.
        let edited=false;
        const commit=()=>{edited=false;if(num.value==='')sync();else input(num.value);};
        num.onbeforeinput=e=>{
          // Swing's color ValueFormatter accepts digit insertions but not
          // punctuation, signs, or exponent notation.
          if(e.data!=null&&e.inputType.startsWith('insert')&&!/^\d+$/.test(e.data))e.preventDefault();
        };
        num.oninput=()=>{edited=true;};
        num.onchange=commit;
        num.onkeydown=e=>{
          // Swing's spinner consumes Enter only while it has a draft.
          // A subsequent Enter can activate the dialog's default OK.
          if(!edited)return;
          if(e.key==='Enter'){e.preventDefault();if(num.value!=='')commit();}
          else if(e.key==='Escape'){
            // The formatted Swing field reverts its own draft first.
            e.preventDefault();edited=false;sync();
          }
          else if((e.key==='ArrowUp'||e.key==='ArrowDown')&&num.value!==''){
            e.preventDefault();
            // The spinner commits and clamps the draft, then steps from
            // that value. A browser number input performs those differently.
            edited=false;input(clamp(num.value)+(e.key==='ArrowUp'?1:-1));
          }
        };
        controls.push([swingTrack(range),num]);channels.append(label,range,num);});
      if(tab==='RGB'){
        code=element('input',{type:'text',maxLength:6,'aria-label':'Color Code'});
        const label=element('label',{},'Color Code'),valid=()=>/^[0-9a-fA-F]{1,6}$/.test(code.value);
        let edited=false;
        const commit=()=>{
          if(valid()){
            update(((color&0xff000000)|Number.parseInt(code.value,16))|0);
            state.values=fromColor(tab,color);states[tab]=state;draw();
          }
          edited=false;sync();
        };
        code.onbeforeinput=e=>{
          if(e.data==null||!e.inputType.startsWith('insert'))return;
          const draft=code.value.slice(0,code.selectionStart)+e.data+code.value.slice(code.selectionEnd);
          // Swing's document filter rejects a non-hex insertion instead
          // of accepting it as part of the uncommitted text.
          if(!/^[0-9a-fA-F]{0,6}$/.test(draft))e.preventDefault();
        };
        code.oninput=()=>{edited=true;};
        code.onchange=commit;
        code.onkeydown=e=>{
          if(!edited)return;
          if(e.key==='Enter'){
            // The field consumes Enter even when the edited text is empty.
            // A valid (possibly shorter) value is canonicalized and selected.
            e.preventDefault();
            if(valid()){commit();code.select();}
          }else if(e.key==='Escape'){
            // First Escape restores the field; only an unedited Escape
            // reaches the color dialog's normal Cancel binding.
            e.preventDefault();edited=false;sync();
          }
        };
        const wrap=element('div',{class:'hex-code'});wrap.append(label,code);channels.append(wrap);
      }
      draw=()=>{const {x,y,z}=indices();for(const [canvas,isPlane]of [[plane,true],[bar,false]]){const ctx=canvas.getContext('2d'),pixels=ctx.createImageData(canvas.width,canvas.height),dx=f(1/(canvas.width-1)),dy=f(1/(canvas.height-1));let fy=0;for(let py=0;py<canvas.height;py++,fy=f(fy+dy)){let fx=0;for(let px=0;px<canvas.width;px++,fx=f(fx+dx)){const v=state.values.slice();if(isPlane){v[x]=fx;v[y]=f(1-fy);}else{v[z]=f(1-fy);for(const i of [x,y])v[i]=(tab==='HSV'||tab==='HSL')?(i===0?state.values[i]:tab==='HSL'&&i===2?f(0.5):1):0;}const c=toColor(tab,v),offset=(py*canvas.width+px)*4;pixels.data[offset]=(c>>>16)&255;pixels.data[offset+1]=(c>>>8)&255;pixels.data[offset+2]=c&255;pixels.data[offset+3]=255;}}
        const xor=(px,py)=>{if(px<0||py<0||px>=canvas.width||py>=canvas.height)return;const i=(py*canvas.width+px)*4;pixels.data[i]^=255;pixels.data[i+1]^=255;pixels.data[i+2]^=255;};
        if(isPlane){const mx=int(f(state.values[x]*f(canvas.width-1))),my=int(f(f(1-state.values[y])*f(canvas.height-1)));for(let i=-8;i<=8;i++){xor(mx+i,my);xor(mx,my+i);}}
        else{const my=int(f(f(1-state.values[z])*f(canvas.height-1)));for(let px=0;px<canvas.width;px++)xor(px,my);}
        ctx.putImageData(pixels,0,0);}}
      const pointer=(canvas,isPlane)=>{
        const coordinate=(distance,rendered,outer,border,inner,backing)=>{
          // Swing measures from the diagram's content, excluding its inset.
          const local=distance*outer/rendered-border;
          const pixel=Math.trunc(local*backing/inner);
          return f(Math.max(0,Math.min(1,pixel/(backing-1))));
        };
        const apply=e=>{
          const rect=canvas.getBoundingClientRect(),{x,y,z}=indices();
          const fx=coordinate(e.clientX-rect.left,rect.width,canvas.offsetWidth,canvas.clientLeft,canvas.clientWidth,canvas.width);
          const fy=coordinate(e.clientY-rect.top,rect.height,canvas.offsetHeight,canvas.clientTop,canvas.clientHeight,canvas.height);
          if(isPlane){state.values[x]=fx;state.values[y]=f(1-fy);}
          else state.values[z]=f(1-fy);
          changed();
        };
        canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);apply(e);};
        canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId))apply(e);};
        canvas.onpointerup=e=>canvas.releasePointerCapture(e.pointerId);
      };
      pointer(plane,true);pointer(bar,false);sync();draw();
    }
  }
  const models=['Swatches','HSV','HSL','RGB','CMYK'];
  for(const tab of models)tabs.append(element('button',{type:'button',onclick:()=>render(tab)},tab));
  tabs.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey||e.shiftKey||!tabs.contains(e.target))return;
    if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;
    e.preventDefault();
    // Swing's model strip is one tab stop. Left/Right changes the
    // selected model and wraps at either end without moving to its controls.
    const delta=e.key==='ArrowRight'?1:-1;
    const index=(models.indexOf(active)+models.length+delta)%models.length;
    render(models[index]);
    tabs.children[index].focus();
  });
  d.body.append(tabs,content,element('div',{},'Preview'),preview,selected);d.buttons.append(element('button',{type:'button',onclick:()=>{update(initial);render(active);}},'Reset'));update(selectedColor);render('Swatches');return await d.show()?selectedColor:null;
}
