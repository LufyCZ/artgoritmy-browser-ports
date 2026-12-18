import { Color, int } from './java.js';
import { editorDialog, buttons, element, fieldset, colorField } from './ui.js';
import { dimensionSpinner, swingDimensionFormat } from './dimension-spinner.js';
export class ScribblerNewView {
    constructor() {
        this.box=editorDialog('Nový obrázok');this.box.d.classList.add('newDialog');
        const field=fieldset(this.box.body,'Parametre:'),rows=element('div',{className:'newRows'});
        const width=dimensionSpinner('jWidthSpinner','šírku',by=>this.stepDimension('width',by));
        const height=dimensionSpinner('jHeightSpinner','výšku',by=>this.stepDimension('height',by));
        this.jWidthSpinner=width.input;
        this.jHeightSpinner=height.input;
        const ratio=element('label',{className:'ratio'});
        this.jKeepRationCheckbox=element('input',{type:'checkbox',checked:true,id:'jKeepRationCheckbox'});
        ratio.append(this.jKeepRationCheckbox,document.createTextNode('zachovať pomer'));
        rows.append(element('label',{htmlFor:'jWidthSpinner'},'šírka:'),width.wrap,ratio,
            element('label',{htmlFor:'jHeightSpinner'},'výška:'),height.wrap);
        this.colour=new Color(255,255,255);this.ret='cancel';
        colorField(rows,'jColorTextbox','farba plátna:','Vyber farbu',this.colour,c=>this.colour=c);
        field.append(rows);const {b:ok}=buttons(this.box,'Zrušiť','OK');
        this.dimensions={width:1024,height:768};
        this.spinners={width:this.jWidthSpinner,height:this.jHeightSpinner};
        this.dimensionFormat=swingDimensionFormat(navigator.language);
        this.update_aspect_ratio();
        for(const [axis,spinner] of Object.entries(this.spinners)){
            this.renderDimension(axis);
            spinner.oninput=()=>{spinner.draftEdited=true;};
            spinner.onblur=()=>this.commitDimension(axis,true);
            spinner.onkeydown=e=>{
                if(e.isComposing||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
                if(e.key==='Escape'&&spinner.draftEdited){
                    e.preventDefault();
                    this.renderDimension(axis);
                }else if(e.key==='Enter'){
                    e.preventDefault();
                    this.commitDimension(axis,false);
                }else if(e.key==='ArrowUp'||e.key==='ArrowDown'){
                    e.preventDefault();
                    this.stepDimension(axis,e.key==='ArrowUp'?1:-1);
                }
            };
        }
        this.box.d.addEventListener('keydown',e=>{
            if(e.key!=='Tab'||e.altKey||e.ctrlKey||e.metaKey)return;
            if(!e.shiftKey&&e.target===ok){
                e.preventDefault();this.jWidthSpinner.focus();
            }else if(e.shiftKey&&e.target===this.jWidthSpinner){
                e.preventDefault();ok.focus();
            }
        });
        this.jKeepRationCheckbox.onchange=()=>this.update_aspect_ratio();
    }
    renderDimension(axis) {
        const value=this.dimensions[axis],spinner=this.spinners[axis];
        spinner.value=this.dimensionFormat.format(value);
        spinner.draftEdited=false;
        spinner.setAttribute('aria-valuenow',value);
    }
    setDimension(axis,n,normalizeSame=true) {
        const changed=n!==this.dimensions[axis];
        if(changed){
            this.dimensions[axis]=n;
            if(this.jKeepRationCheckbox.checked){
                const other=axis==='width'?'height':'width',f=Math.fround(n);
                const value=int(Math.fround(axis==='width'?f/this.aspect_ratio:f*this.aspect_ratio));
                this.dimensions[other]=value;this.renderDimension(other);
            }
        }
        if(changed||normalizeSame)this.renderDimension(axis);
    }
    commitDimension(axis,revert) {
        const spinner=this.spinners[axis],n=this.dimensionFormat.parse(spinner.value);
        if(n===null){
            if(revert)this.renderDimension(axis);
            return false;
        }
        // The Swing editor ends the edit even if the unchanged number
        // leaves its literal text in place until the next focus loss.
        this.setDimension(axis,n,revert);
        spinner.draftEdited=false;
        return true;
    }
    stepDimension(axis,by) {
        // A step commits first. A no-op at the boundary leaves the draft.
        if(!this.commitDimension(axis,false))return;
        const next=this.dimensions[axis]+by;
        if(next>=1&&next<=2147483647)this.setDimension(axis,next);
    }
    update_aspect_ratio() {this.aspect_ratio=Math.fround(Math.fround(this.dimensions.width)/Math.fround(this.dimensions.height));}
    async show() {
        const pending=this.box.show();this.jWidthSpinner.focus();
        const value=await pending;if(value!=='window')this.ret=value;return this.ret;
    }
    getSelectedWidth() {return this.dimensions.width;}
    getSelectedHeight() {return this.dimensions.height;}
    getSelectedColor() {return this.colour;}
    getRet() {return this.ret;}
}
