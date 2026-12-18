import { editorDialog, buttons, element, fieldset, slider } from './ui.js';
import { jPreview } from './jPreview.js';
export class newPeriodicalFuncDialog {
    constructor() {
        this.box=editorDialog('Spirograf');this.box.d.classList.add('spiroDialog');this.ret='cancel';
        const rows=element('div',{className:'rows'}), field=fieldset(this.box.body,'');field.append(rows);
        this.preview=new jPreview(element('canvas',{width:326,height:146,className:'preview',id:'jPreview'}));
        this.jMSlider=slider(rows,'jMSlider','m:',1,20,1,v=>{this.preview.setM(this.m=v);this.updatePreview();});
        this.JNSlider=slider(rows,'JNSlider','n:',1,20,1,v=>{this.preview.setN(this.n=v);this.updatePreview();});
        this.JASlider=slider(rows,'JASlider','a:',0,100,100,v=>{this.preview.setA(this.a=v/10.0);this.updatePreview();});
        this.jPhiSlider=slider(rows,'jPhiSlider','phi:',0,360,0,v=>{this.preview.setPhi(this.phi=v*(2*Math.PI/360));this.updatePreview();});
        this.jDtSlider=slider(rows,'jDtSlider','dt:',1,100,1,v=>{this.preview.setDt(this.dt=v/100.0);this.updatePreview();});
        // The shipped Swing app starts unchecked, unlike the source form.
        this.jDoScribblersCheck=element('input',{type:'checkbox',id:'jDoScribblersCheck'});
        const check=element('label',{className:'checkRow'});check.append(this.jDoScribblersCheck,document.createTextNode('Vrátane prepojení'));
        field.append(check);this.box.body.append(this.preview.canvas);buttons(this.box,'Cancel','Ok');
        this.preview.setA(this.a=Number(this.JASlider.value)/10.0);
        this.preview.setN(this.n=Number(this.JNSlider.value));
        this.preview.setM(this.m=Number(this.jMSlider.value));
        this.preview.setPhi(this.phi=Number(this.jPhiSlider.value)/(2*Math.PI));
        this.preview.setDt(this.dt=Number(this.jDtSlider.value)/100.0);
    }
    async show(){const promise=this.box.show();this.updatePreview();const value=await promise;if(value!=='window')this.ret=value;return this.ret;}
    updatePreview(){this.preview.repaint();}
    getA(){return this.a;}getM(){return this.m;}getN(){return this.n;}getPhi(){return this.phi;}getDt(){return this.dt;}
    getRet(){return this.ret;}getDoScribblersChecked(){return this.jDoScribblersCheck.checked;}
}
