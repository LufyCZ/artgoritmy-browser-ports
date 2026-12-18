import {el,button,bindSpinButtons} from './widgets.mjs';
import {parseColor,name,css,solid,colorNames} from '../qt/color.mjs';
import {RandomRange,RandomPoint} from '../core/curvesrenderspec.mjs';
import {QtGradientDialog} from '../3rdparty/qtgradienteditor/qtgradientdialog.mjs';
import {colorDialog as chooseColor} from '../3rdparty/qtgradienteditor/qtcolorbutton.mjs';
import {shouldInvertForeground} from '../core/utils.mjs';
import {bindSpinWheel} from '../qt/wheel.mjs';

export function trackedIntegerSpin(min,max,label,change=()=>{}) {
  let value=0;
  const input=el('input',{type:'number',value,min,max,step:1,'aria-label':label});
  const up=el('button',{type:'button','aria-label':label+' +'});
  const down=el('button',{type:'button','aria-label':label+' −'});
  const arrows=el('span',{class:'gradient-position-arrows'},up,down);
  const element=el('span',{class:'tracked-spin'},input,arrows);
  const updateButtons=()=>{
    up.disabled=input.disabled||value===max;
    down.disabled=input.disabled||value===min;
  };
  updateButtons();
  const accept=next=>{
    if(next===value)return;
    value=next;
    updateButtons();
    change(next);
  };
  // QSpinBox tracks each acceptable value, but an empty or otherwise
  // intermediate draft leaves the last accepted value intact.
  const draftValue=()=>{
    if(!/^-?\d+$/.test(input.value))return null;
    const next=Number(input.value);
    return next>=min&&next<=max?next:null;
  };
  const readDraft=()=>{
    const next=draftValue();
    if(next!==null)accept(next);
  };
  const finish=()=>{readDraft();input.value=value;};
  input.addEventListener('input',readDraft);
  input.addEventListener('change',finish);
  input.addEventListener('blur',finish);
  const spin={
    element,input,
    value:()=>value,
    setEnabled(enabled){
      input.disabled=!enabled;
      updateButtons();
    },
    set(next){
      next=Math.min(max,Math.max(min,next));
      input.value=next;
      accept(next);
    },
  };
  const stepBy=steps=>{
    const draft=draftValue();
    // QSpinBox uses the first step to restore an incomplete draft.
    spin.set(draft===null?value:draft+steps);
  };
  bindSpinButtons(arrows,steps=>{
    input.focus();
    stepBy(steps);
  });
  bindSpinWheel(input,stepBy,input,{horizontal:true});
  input.addEventListener('keydown',event=>{
    const steps={ArrowUp:1,ArrowDown:-1,PageUp:10,PageDown:-10}[event.key];
    if(!steps)return;
    event.preventDefault();
    stepBy(steps);
  });
  return spin;
}

export class RandomRangeEditor {
  constructor(text='',min=-9999,max=9999,tr=s=>s){
    const minLabel=tr('Minimal value','BrushEditor'),maxLabel=tr('Maximal value','BrushEditor');
    this.minEditor=trackedIntegerSpin(min,max,`${text} ${minLabel}`,v=>{if(v>this.max())this.setMax(v);});
    this.maxEditor=trackedIntegerSpin(min,max,`${text} ${maxLabel}`,v=>{if(v<this.min())this.setMin(v);});
    this.minEditor.input.title=minLabel;
    this.maxEditor.input.title=maxLabel;
    this.element=el('div',{class:'range-editor'},el('label',{text}),this.minEditor.element,this.maxEditor.element);
  }
  value(){return new RandomRange(this.min(),this.max());}
  min(){return this.minEditor.value();}
  max(){return this.maxEditor.value();}
  setMin(v){this.minEditor.set(v);}
  setMax(v){this.maxEditor.set(v);}
  setEnabled(on){this.minEditor.setEnabled(on);this.maxEditor.setEnabled(on);}
}
export class RandomPointEditor {
  constructor(index,controller,tr=s=>s){this.controller=controller;this.randomCheckBox=el('input',{type:'checkbox',checked:true,title:tr('Random values according to scene size','BrushEditor')});this.xEditor=new RandomRangeEditor('X:',-9999,9999,tr);this.yEditor=new RandomRangeEditor('Y:',-9999,9999,tr);this.xEditor.setEnabled(false);this.yEditor.setEnabled(false);this.element=el('div',{class:'point-editor'},el('label',{},tr('Point %1','RandomPointEditor').replace('%1',index),this.randomCheckBox),this.xEditor.element,this.yEditor.element);this.randomCheckBox.onchange=()=>this.autoEnabled(this.randomCheckBox.checked);controller.d.scene.on('sceneRectChanged',()=>this.updateSceneRectChanged());this.updateSceneRectChanged();}
  point(){const p=new RandomPoint();p.x=this.xEditor.value();p.y=this.yEditor.value();return p;}
  updateSceneRectChanged(){const r=this.controller.d.scene.rect;if(this.randomCheckBox.checked){this.xEditor.setMin(r.x-Math.trunc(r.width/2));this.xEditor.setMax(r.width+Math.trunc(r.width/2));this.yEditor.setMin(r.y-Math.trunc(r.height/2));this.yEditor.setMax(r.height+Math.trunc(r.height/2));}}
  autoEnabled(checked){this.xEditor.setEnabled(!checked);this.yEditor.setEnabled(!checked);this.updateSceneRectChanged();}
}
export class BrushEditor {
  constructor(tr=s=>s){this.tr=tr;this.index=2+Object.keys(colorNames).indexOf('black');this.m_blockDialog=false;this.gradient=null;this.colorEditor=el('input',{value:'#000000','aria-label':tr('Color:','RenderWidget')});this.dropdown=el('select',{'aria-label':tr('Color:','RenderWidget'),title:tr('Color:','RenderWidget')});this.dropdown.append(el('option',{value:0,text:tr('Gradient','BrushEditor')}),el('option',{value:1,text:'────────',disabled:true}));Object.keys(colorNames).forEach((n,i)=>{const c=parseColor(n),option=el('option',{value:i+2,text:n});option.style.background=name(c);option.style.color=shouldInvertForeground(c)?'white':'black';this.dropdown.append(option);});this.dropdown.value=this.index;this.colorButton=button(tr('C','BrushEditor'),()=>this.colorDialog(),tr('Color selection dialog','BrushEditor'));this.gradientButton=button(tr('G','BrushEditor'),()=>this.gradientDialog(),tr('Gradient selection dialog','BrushEditor'));this.element=el('div',{class:'brush-editor'},el('div',{class:'color-combo'},this.colorEditor,this.dropdown),this.colorButton,this.gradientButton);this.dropdown.onchange=()=>this.activateOption(this.dropdown.selectedOptions[0]);
    // Qt starts its inline completer at the first palette row.
    this.inlineCompletion=this.dropdown.options[0];
    this.colorEditor.oninput=event=>{
      if(event.isComposing||event.inputType!=='insertText'||event.data?.length!==1)return;
      const input=this.colorEditor;
      const size=input.value.length;
      if(input.selectionStart!==size||input.selectionEnd!==size)return;
      const prefix=input.value.toLowerCase();
      const match=Array.from(this.dropdown.options).find(entry=>!entry.disabled&&entry.textContent.toLowerCase().startsWith(prefix));
      this.inlineCompletion=match;
      if(!match||match.textContent.length===size)return;
      // Keep the part the user typed and select only the suggested suffix.
      input.value+=match.textContent.slice(size);
      input.setSelectionRange(size,input.value.length);
    };
    this.colorEditor.onkeydown=async event=>{
      if(event.key!=='Enter'||event.isComposing)return;
      event.preventDefault();
      event.stopPropagation();
      // Editing the line text leaves the combo selection in place. Enter
      // activates a listed option and can switch the brush out of Gradient.
      const input=this.colorEditor;
      const draft=input.value.toLowerCase();
      // Qt's inline completer remembers its last typed match across a paste.
      // Enter uses that match when the editor has selected text.
      const selectedCompletion=input.selectionStart!==input.selectionEnd?this.inlineCompletion:null;
      const option=selectedCompletion??Array.from(this.dropdown.options).find(entry=>!entry.disabled&&entry.textContent.toLowerCase()===draft);
      const onAcceptText=this.onAcceptText;
      // The Scene dialog's default action follows the nested gradient editor.
      if(option)await this.activateOption(option);
      onAcceptText?.();
    };
    this.updateColor();
  }
  activateOption(option){
    this.dropdown.value=option.value;
    this.index=Number(option.value);
    this.colorEditor.value=option.textContent;
    return this.parseColor(this.index);
  }
  brush(){if(this.index===0){if(!this.gradient)throw Error('BrushEditor::brush: null gradient dialog (the original application would crash)');const g=this.gradient.gradient();return {style:15+g.type,color:[0,0,0,65535],colorData:{spec:0,values:[65535,0,0,0,0]},gradient:g,transform:[1,0,0,0,1,0,0,0,1]};}return solid(parseColor(this.colorEditor.value));}
  setBrush(brush){if(brush.gradient){this.index=0;this.dropdown.value=0;this.colorEditor.value=this.tr('Gradient','BrushEditor');this.updateColor();return;}this.colorEditor.value=name(brush.color);this.updateColor();}
  updateColor(){this.parseColor(this.index);}
  async colorDialog(){const current=this.index===0?null:parseColor(this.colorEditor.value),c=await chooseColor(current,s=>this.tr(s,'QColorDialog'),this.colorDialogState??={});if(c)this.setBrush(solid(c));}
  async gradientDialog(){if(!this.gradient)this.gradient=new QtGradientDialog(this.tr);if(await this.gradient.exec()){this.m_blockDialog=true;this.setBrush({gradient:this.gradient.gradient()});this.m_blockDialog=false;}}
  parseColor(index){
    if(index===0){
      this.colorEditor.style.background='';
      this.colorEditor.style.color='';
      if(!this.m_blockDialog)return this.gradientDialog();
      return;
    }
    const color=parseColor(this.colorEditor.value);
    this.colorEditor.value=name(color);
    this.colorEditor.style.background=name(color);
    this.colorEditor.style.color=shouldInvertForeground(color)?'white':'black';
  }
}
