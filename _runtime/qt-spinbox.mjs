// QSpinBox/QDoubleSpinBox with keyboard tracking and CorrectToPreviousValue.
// Display text may be an intermediate edit while value() stays readable.
export function bindQtSpinbox(input, onValue) {
    const min=Number(input.min), max=Number(input.max), step=Number(input.step);
    const decimals=input.dataset.decimals?2:0, factor=10**decimals;
    const clamp=n=>Math.min(max,Math.max(min,Math.round(n*factor)/factor));
    let value=Number(input.value), draft=input.value, selection=null, wheel=0;
    input.type='text';
    input.classList.add('qt-spin-input');
    input.inputMode=decimals?'decimal':'numeric';
    input.setAttribute('role','spinbutton');
    input.setAttribute('aria-valuemin',min);
    input.setAttribute('aria-valuemax',max);
    const container=document.createElement('span');
    container.className='qt-spinbox';
    if(input.classList.contains('sinus-widget'))container.classList.add('sinus-widget');
    input.before(container);
    container.append(input);
    const buttons=[1,-1].map(direction=>{
        const button=document.createElement('button');
        const label=input.labels?.[0]?.textContent?.trim()||'value';
        button.type='button';
        button.tabIndex=-1;
        button.dataset.step=direction;
        button.setAttribute('aria-label',(direction>0?'Increase ':'Decrease ')+label);
        button.textContent=direction>0?'▴':'▾';
        button.addEventListener('pointerdown',event=>event.preventDefault());
        button.addEventListener('click',()=>{input.focus();advance(direction);});
        container.append(button);
        return button;
    });
    function update(next,notify) {
        const changed=next!==value;
        value=next;
        input.setAttribute('aria-valuenow',String(value));
        buttons[0].disabled=value>=max;
        buttons[1].disabled=value<=min;
        if(changed&&notify)onValue?.(value);
    }
    function render() {
        draft=value.toFixed(decimals);
        input.value=draft;
    }
    function read(text) {
        const t=text.trim();
        if(t===''||t==='+'||min<0&&t==='-')return undefined;
        if(decimals&&/^[+-]?\.$/.test(t)&&(!t.startsWith('-')||min<0))return undefined;
        // The reference uses an English decimal-point locale. Qt accepts
        // typed group separators and exponents in QDoubleSpinBox.
        const match=(decimals?/^([+-]?)(\d*|\d{1,3}(?:,\d{3})+)(?:\.(\d{0,2}))?(?:[eE][+-]?\d+)?$/:
            /^([+-]?)(\d+|\d{1,3}(?:,\d{3})+)$/).exec(t);
        if(!match || match[1]==='-'&&min>=0)return null;
        const n=Number(t.replaceAll(',',''));
        if(!Number.isFinite(n)||n>max)return null;
        if(n<min)return n>=0&&!t.includes('.')?undefined:null;
        return n;
    }
    function track() {
        const next=read(input.value);
        if(next===null) {
            input.value=draft;
            if(selection)input.setSelectionRange(...selection);
            selection=null;
            return;
        }
        draft=input.value;
        selection=null;
        if(next!==undefined)update(next,true);
    }
    function commit() {
        track();
        render();
    }
    function advance(count) {
        commit();
        update(clamp(value+count*step),true);
        render();
    }
    input.addEventListener('beforeinput',()=>{selection=[input.selectionStart,input.selectionEnd];});
    input.addEventListener('input',track);
    input.addEventListener('change',commit);
    input.addEventListener('blur',commit);
    input.addEventListener('keydown',event=>{
        const direction={ArrowUp:1,ArrowDown:-1,PageUp:10,PageDown:-10}[event.key];
        if(direction)advance(direction*(event.ctrlKey&&Math.abs(direction)===1?10:1));
        else if(event.key==='Enter'){commit();input.select();}
        else return;
        event.preventDefault();
    });
    container.addEventListener('wheel',event=>{
        if(document.activeElement!==input)return;
        event.preventDefault();
        const unit=event.deltaMode===1?3:event.deltaMode===2?1:100;
        wheel-=event.deltaY/unit;
        const count=Math.trunc(wheel);
        if(count){wheel-=count;advance(count*(event.ctrlKey?10:1));}
    },{passive:false});
    update(value,false);
    render();
    return {get value(){return value;},set(next){update(clamp(next),false);render();}};
}
