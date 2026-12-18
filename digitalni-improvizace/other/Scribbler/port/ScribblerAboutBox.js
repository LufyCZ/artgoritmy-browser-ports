import { editorDialog, element } from './ui.js';
export class ScribblerAboutBox {
    constructor(){
        this.box=editorDialog('O programe Scribbler',{hasDefaultButton:true});this.box.body.classList.add('about');
        const close=element('button',{},'Close');close.onclick=()=>this.closeAboutBox();
        this.box.body.append(element('h2',{},'Scribbler'),element('p',{},'Projekt VIN'),
            element('p',{},'Michal Prívozník, xprivo00@stud.fit.vutbr.cz'),close);
    }
    show(){const p=this.box.show();this.box.body.lastChild.focus();return p;}
    closeAboutBox(){this.box.d.close();}
}
