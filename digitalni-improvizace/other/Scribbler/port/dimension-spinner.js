import { SpinnerNumberFormat } from '../../../../_runtime/java8-spinner-format.mjs';
import { element } from './ui.js';

export function swingDimensionFormat(locale) {
    const format=new SpinnerNumberFormat(locale);
    return {
        parse(text){
            const value=format.parse(text);
            return value!==null&&value>=1?value:null;
        },
        format:value=>format.format(value),
    };
}

export function dimensionSpinner(id,axis,step) {
    const wrap=element('span',{className:'dimensionSpinner'});
    const input=element('input',{type:'text',id,inputMode:'decimal',role:'spinbutton',spellcheck:false});
    input.setAttribute('aria-valuemin','1');
    input.setAttribute('aria-valuemax','2147483647');
    wrap.append(input);
    for(const direction of [1,-1]){
        const label=(direction===1?'Zväčšiť ':'Zmenšiť ')+axis;
        const arrow=element('button',{type:'button',tabIndex:-1,ariaLabel:label,className:direction===1?'up':'down'});
        arrow.onclick=()=>{input.focus();step(direction);};
        let pointer=null,timer;
        const stop=()=>clearTimeout(timer);
        const start=()=>{
            stop();
            const repeat=()=>{step(direction);timer=setTimeout(repeat,60);};
            timer=setTimeout(repeat,300);
        };
        arrow.onpointerdown=e=>{
            if(e.button!==0||pointer!==null)return;
            e.preventDefault();
            input.focus();
            pointer=e.pointerId;
            const listeners=new AbortController();
            const finish=event=>{
                if(event.pointerId!==undefined&&event.pointerId!==pointer)return;
                pointer=null;stop();listeners.abort();
            };
            for(const type of ['pointerup','pointercancel','blur']){
                window.addEventListener(type,finish,{capture:true,signal:listeners.signal});
            }
            input.addEventListener('blur',finish,{signal:listeners.signal});
            start();
        };
        arrow.onpointerleave=stop;
        arrow.onpointerenter=e=>{if(pointer===e.pointerId&&(e.buttons&1))start();};
        wrap.append(arrow);
    }
    return {wrap,input};
}
