import {el,dialog} from './widgets.mjs';
import {BrushEditor,trackedIntegerSpin} from './standardeditors.mjs';

export class SceneConfigDialog {
  constructor(c,tr=s=>s,onError=e=>{throw e;}) {
    this.c=c;
    this.tr=tr;
    this.onError=onError;
    const width=tr('Width:','SceneConfigDialog');
    const height=tr('Height:','SceneConfigDialog');
    this.widthEditor=trackedIntegerSpin(0,9999,width);
    this.heightEditor=trackedIntegerSpin(0,9999,height);
    this.widthEditor.input.id='scene-width';
    this.heightEditor.input.id='scene-height';
    this.colorEditor=new BrushEditor(tr);
    this.showBorder=el('input',{type:'checkbox'});
    this.body=el('div',{class:'scene-config'},
      el('fieldset',{},el('legend',{text:tr('Size','SceneConfigDialog')}),
        el('div',{class:'scene-dimension'},el('label',{htmlFor:'scene-width'},width),this.widthEditor.element),
        el('div',{class:'scene-dimension'},el('label',{htmlFor:'scene-height'},height),this.heightEditor.element)),
      el('div',{class:'row'},tr('Color:','SceneConfigDialog'),this.colorEditor.element),
      el('label',{},this.showBorder,tr('Show border','SceneConfigDialog')));
  }

  async show() {
    if(this.d?.element.isConnected){
      this.d.element.focus();
      return;
    }
    const c=this.c,r=c.d.scene.rect;
    this.widthEditor.set(Math.trunc(r.width));
    this.heightEditor.set(Math.trunc(r.height));
    this.showBorder.checked=c.d.sceneBorder;
    this.colorEditor.m_blockDialog=true;
    this.colorEditor.setBrush(c.d.scene.background);
    this.colorEditor.m_blockDialog=false;
    const ok=this.tr('OK','QDialogButtonBox');
    const cancel=this.tr('Cancel','QDialogButtonBox');
    const current=this.d=dialog(this.tr('Scene','SceneConfigDialog'),this.body,[ok,cancel],false);
    this.colorEditor.onAcceptText=()=>{
      if(current.element.open)current.finish(ok);
    };
    current.element.addEventListener('keydown',event=>{
      if(event.defaultPrevented||event.isComposing)return;
      if(event.key==='Escape'){
        event.preventDefault();
        current.finish(null);
      }else if(event.key==='Enter'&&(event.target===this.widthEditor.input||event.target===this.heightEditor.input)){
        event.preventDefault();
        event.target.blur();
        current.finish(ok);
      }
    });
    if(await current.promise!==ok)return;
    try {
      c.setSceneRect({x:0,y:0,width:this.widthEditor.value(),height:this.heightEditor.value()});
      c.setBackgroundBrush(this.colorEditor.brush());
      c.setShowSceneBorder(this.showBorder.checked);
      c.emit('changed');
    } catch(e) { this.onError(e); }
  }
}
