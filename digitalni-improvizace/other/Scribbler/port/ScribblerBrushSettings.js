import { editorDialog, buttons, element, fieldset, colorField, slider } from './ui.js';
export class ScribblerBrushSettings {
    constructor(radius,intensity,colour,scribblersColour,size,scribblersSize,fuzzyness) {
        this.box=editorDialog('Nastavenia štetca');this.box.d.classList.add('brushDialog');this.ret='cancel';this.colour=colour;this.scribblersColour=scribblersColour;
        const brush=element('div',{className:'rows'}),links=element('div',{className:'rows'});
        fieldset(this.box.body,'Štetec:').append(brush);
        this.brushColorField=colorField(brush,'jColorChooseTextfield','farba:','Vyber farbu štetca',colour,c=>this.colour=c);
        this.jSizeSlider=slider(brush,'jSizeSlider','šírka:',1,20,size);
        fieldset(this.box.body,'Prepojenia:').append(links);
        this.scribbleColorField=colorField(links,'jScribblingColorChooseTextfield','farba:','Vyber farbu prepojení',scribblersColour,c=>this.scribblersColour=c,()=>this.colour);
        this.jScribblingSizeSlider=slider(links,'jScribblingSizeSlider','šírka:',1,20,scribblersSize);
        this.jScribblingRadiusSlider=slider(links,'jScribblingRadiusSlider','vzdialenosť:',0,100,radius);
        this.jScribblingConnectionsSlider=slider(links,'jScribblingConnectionsSlider','množstvo:',0,100,intensity);
        this.jFuzzynessSlider=slider(links,'jFuzzynessSlider','náhoda:',0,100,fuzzyness);
        buttons(this.box,'zrušiť','ok');
    }
    setRadius(v){this.jScribblingRadiusSlider.value=v;this.jScribblingRadiusSlider.oninput();}
    setIntensity(v){this.jScribblingConnectionsSlider.value=v;this.jScribblingConnectionsSlider.oninput();}
    setColor(v){this.colour=v;this.brushColorField.set(v);}
    setSize(v){this.jSizeSlider.value=v;this.jSizeSlider.oninput();}
    setScribblingSize(v){this.jScribblingSizeSlider.value=v;this.jScribblingSizeSlider.oninput();}
    setScribblersColour(v){this.scribblersColour=v;this.scribbleColorField.set(v);}
    setScribblersFuzzyness(v){this.jFuzzynessSlider.value=v;this.jFuzzynessSlider.oninput();}
    async show(){const value=await this.box.show();if(value!=='window')this.ret=value;return this.ret;}
    getSelectedRadius(){return Number(this.jScribblingRadiusSlider.value);}
    getSelectedIntensity(){return Number(this.jScribblingConnectionsSlider.value);}
    getSelectedColor(){return this.colour;}
    getSelectedScribblersColor(){return this.scribblersColour;}
    getRet(){return this.ret;}
    getSelectedSize(){return Number(this.jSizeSlider.value);}
    getSelecetedScribblerSize(){return Number(this.jScribblingSizeSlider.value);}
    getSelectedScribblerFuzzyness(){return Number(this.jFuzzynessSlider.value);}
}
