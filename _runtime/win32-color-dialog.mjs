const basicColors = `
ff8080 ffff80 80ff80 00ff80 80ffff 0080ff ff80c0 ff80ff
ff0000 ffff00 80ff00 00ff40 00ffff 0080c0 8080c0 ff00ff
804040 ff8040 00ff00 008080 004080 8080ff 800040 ff0080
800000 ff8000 008000 008040 0000ff 0000a0 800080 8000ff
400000 804000 004000 004040 000080 000040 400040 400080
000000 808000 808040 808080 408080 c0c0c0 400040 ffffff`.trim().split(/\s+/).map(s => '#' + s);
const byte = (value, limit) => Math.min(limit, Math.max(0, Math.trunc(value)));
const roundDiv = (a,b) => Math.floor((a + Math.floor(b / 2)) / b);
const toHex = rgb => '#' + rgb.map(c => c.toString(16).padStart(2, '0')).join('');
const fromHex = hex => [1,3,5].map(i => Number.parseInt(hex.slice(i,i+2),16));

export function colorToHls([r,g,b]) {
    const max = Math.max(r,g,b), min = Math.min(r,g,b);
    const sum = max + min, delta = max - min;
    const light = roundDiv(sum * 240, 510);
    if (!delta) return [160,0,light];
    const sat = roundDiv(delta * 240, sum <= 255 ? sum : 510 - sum);
    const rd = roundDiv((max - r) * 40, delta);
    const gd = roundDiv((max - g) * 40, delta);
    const bd = roundDiv((max - b) * 40, delta);
    const hue = r === max ? bd - gd : g === max ? 80 + rd - bd : 160 + gd - rd;
    return [(hue + 240) % 240,sat,light];
}

export function hlsToColor([h,s,l]) {
    if (!s) return Array(3).fill(Math.floor(l * 255 / 240));
    const bright = l <= 120 ? roundDiv(l * (240 + s),240) : l + s - roundDiv(l * s,240);
    const dark = 2 * l - bright;
    const channel = hue => {
        hue = (hue + 240) % 240;
        const level = hue < 40 ? dark + roundDiv((bright - dark) * hue,40) :
            hue < 120 ? bright : hue < 160 ? dark + roundDiv((bright - dark) * (160 - hue),40) : dark;
        return roundDiv(level * 255, 240);
    };
    return [channel(h + 80), channel(h), channel(h - 80)];
}

function element(tag, attributes = {}, text = '') {
    const el = document.createElement(tag);
    for (const [name,value] of Object.entries(attributes)) el.setAttribute(name,value);
    el.textContent = text;
    return el;
}

const spectrumWidth = 175;
const gradientHeight = 187;
// At 96 DPI, the lightness ramp rounds the thirty transitions to these rows.
const lightnessRows = [0,4,10,16,22,28,35,41,47,53,60,66,72,78,85,91,
    97,103,109,116,122,128,134,141,147,153,159,166,172,178,183,187];

function gradientCanvas(button, width) {
    const canvas = element('canvas', {width,height:gradientHeight,'aria-hidden':'true'});
    button.append(canvas);
    return canvas.getContext('2d');
}

function paintSpectrum(ctx) {
    // The Win32 spectrum paints 60 hues by 30 saturations at lightness 120.
    for (let row = 0; row < 30; row++) {
        const top = Math.floor(row * gradientHeight / 30);
        const bottom = Math.floor((row + 1) * gradientHeight / 30);
        for (let col = 0; col < 60; col++) {
            const left = Math.floor(col * spectrumWidth / 60);
            const right = Math.floor((col + 1) * spectrumWidth / 60);
            ctx.fillStyle = toHex(hlsToColor([col * 4,240 - row * 8,120]));
            ctx.fillRect(left,top,right - left,bottom - top);
        }
    }
}

function paintSpectrumMarker(ctx, background, [x,y]) {
    ctx.putImageData(background,0,0);
    ctx.fillStyle = '#000000';
    ctx.fillRect(x - 9,y - 1,5,3);
    ctx.fillRect(x + 5,y - 1,5,3);
    ctx.fillRect(x - 1,y - 9,3,5);
    ctx.fillRect(x - 1,y + 5,3,5);
}

function paintLightness(ctx, hue, saturation) {
    for (let band = 0; band < lightnessRows.length - 1; band++) {
        const top = lightnessRows[band], bottom = lightnessRows[band + 1];
        ctx.fillStyle = toHex(hlsToColor([hue,saturation,240 - band * 8]));
        ctx.fillRect(0,top,1,bottom - top);
    }
}

// The caller chooses whether to share custom slots and which accepted color to reuse.
export async function chooseWin32Color(modal, {initial = '#000000', customColors = Array(16).fill('#ffffff'), fullOpen = false} = {}) {
    const body = element('div', {class:'colorChooser lightGUI'});
    const left = element('div', {class:'colorSwatches'});
    const right = element('div', {class:'colorAdvanced',hidden:''});
    const expand = element('button', {type:'button','aria-expanded':'false'}, 'Define Custom Colors >>');
    const add = element('button', {type:'button',class:'customAdd'}, 'Add to Custom Colors');
    const colorChip = element('div', {class:'chosenColor','aria-label':'Selected color'});
    const basicIndex = basicColors.indexOf(initial);
    let rgb = fromHex(initial), hls = colorToHls(rgb), current = basicIndex < 0 ? null : ['basic',basicIndex], slot = 0;
    const fields = [[],[]], buttons = {};
    const plane = element('button', {type:'button',class:'colorPlane','aria-label':'Hue and saturation'});
    const lightness = element('button', {type:'button',class:'colorLightness','aria-label':'Lightness ramp'});
    const spectrum = gradientCanvas(plane, spectrumWidth);
    paintSpectrum(spectrum);
    const spectrumPixels = spectrum.getImageData(0,0,spectrumWidth,gradientHeight);
    const ramp = gradientCanvas(lightness, 1);
    let pointerMarker = null;
    const setHls = (value,position) => {
        if (position || value[0] !== hls[0] || value[1] !== hls[1]) pointerMarker = position ?? null;
        hls = value;
        rgb = hlsToColor(hls);
        current = null;
        update();
    };
    function update(skip = null) {
        const color = toHex(rgb);
        colorChip.style.backgroundColor = color;
        colorChip.dataset.color = color;
        [hls,rgb].forEach((values,group) => fields[group].forEach((box,i) => {if (box !== skip) box.value = values[i];}));
        // The native crosshair tracks a plane drag at the pointer pixel.
        // Changes to the HLS fields derive its position from the stored color.
        const position = pointerMarker ?? [
            Math.floor(hls[0] * spectrumWidth / 239),
            Math.floor((240 - hls[1]) * (gradientHeight - 1) / 240),
        ];
        paintSpectrumMarker(spectrum,spectrumPixels,position);
        lightness.style.setProperty('--light-position', 100 - hls[2] * 100 / 240 + '%');
        paintLightness(ramp,hls[0],hls[1]);
        for (const [kind,list] of Object.entries(buttons)) list.forEach((button,index) => {
            // Some callers leave a native slot unset. It is drawn black but
            // recalls white until the user actually adds a color to it.
            const hex = (kind === 'basic' ? basicColors : customColors)[index] ?? '#000000';
            button.style.backgroundColor = hex;
            button.setAttribute('aria-pressed',String(current?.[0] === kind && current[1] === index));
            button.setAttribute('aria-label',kind === 'basic' ? hex : `Custom color ${index + 1} ${hex}`);
        });
    }
    function palette(kind, name, colors) {
        const label = element('p',{},name + ':');
        const grid = element('div',{class:'colorGrid',role:'group','aria-label':name});
        buttons[kind] = colors.map((_,index) => {
            const b = element('button',{type:'button',tabindex:index === (kind === 'basic' ? Math.max(0,basicIndex) : 0) ? '0' : '-1'});
            function focusCell(selected) {
                buttons[kind].forEach((cell,j) => {cell.tabIndex = j === selected ? 0 : -1;});
                buttons[kind][selected].focus();
            }
            b.onclick = () => {
                current = [kind,index];
                rgb = fromHex(colors[index] ?? '#ffffff');
                hls = colorToHls(rgb);
                pointerMarker = null;
                if (kind === 'custom') slot = index;
                focusCell(index);
                update();
            };
            b.ondblclick = () => body.closest('dialog').finish(true);
            b.onkeydown = e => {
                const advance = {ArrowLeft:-1,ArrowRight:1,ArrowUp:-8,ArrowDown:8}[e.key];
                if (advance === undefined) return;
                e.preventDefault();
                focusCell(byte(index + advance,colors.length - 1));
            };
            grid.append(b);
            return b;
        });
        left.append(label,grid);
    }
    palette('basic','Basic colors',basicColors);
    palette('custom','Custom colors',customColors);
    left.append(expand);
    body.append(left,right);
    function showAdvanced(focus) {
        right.hidden = false;
        expand.disabled = true;
        expand.setAttribute('aria-expanded','true');
        if (focus) fields[0][0].focus();
    }
    expand.onclick = () => showAdvanced(true);
    add.onclick = () => {
        customColors[slot] = toHex(rgb);
        slot = slot >= 8 ? (slot - 7) % 8 : slot + 8;
        update();
    };
    const gradients = element('div',{class:'colorGradients'});
    gradients.append(plane,lightness);
    const values = element('div',{class:'colorValues'});
    const chip = element('div',{class:'colorChip'});
    chip.append(colorChip,element('span',{},'Color | Solid'));
    values.append(chip);
    const limits = [[239,240,240],[255,255,255]];
    for (const [group,names] of [['Hue','Sat','Lum'],['Red','Green','Blue']].entries()) {
        const col = element('div',{class:'colorFields'});
        for (const [i,name] of names.entries()) {
            const cap = limits[group][i];
            const box = element('input',{type:'number',step:'1',min:'0',max:cap,'aria-label':name});
            fields[group].push(box);
            const label = element('label',{},name + ':');
            label.append(box);
            col.append(label);
            box.oninput = () => {
                if (!Number.isFinite(box.valueAsNumber)) return;
                const list = (group ? rgb : hls).slice();
                list[i] = byte(box.valueAsNumber, cap);
                if (group) {rgb = list; hls = colorToHls(rgb);}
                else {hls = list; rgb = hlsToColor(hls);}
                if (group || i < 2) pointerMarker = null;
                current = null;
                update(box);
            };
            box.onblur = () => update();
        }
        values.append(col);
    }
    function attachDrag(el, ramp, use) {
        const fromPointer = (e, dragging) => {
            const bounds = el.getBoundingClientRect();
            const x = Math.floor(e.clientX - bounds.left), y = Math.floor(e.clientY - bounds.top);
            const width = Math.round(bounds.width), height = Math.round(bounds.height);
            // The common dialog does not start a drag on the inset borders.
            // The lightness strip also responds in the indicator gutter.
            if (!dragging && (x < 1 || x > width + (ramp ? 14 : -2) ||
                              y < 1 || y > height - 2)) return false;
            const hue = byte(Math.floor((x - 1) * 239 / (width - 3)),239);
            const level = byte(240 - Math.floor((y - 1) * 240 / (height - 3)),240);
            use(hue,level,[byte(x - 1,width - 2),byte(y - 1,height - 3)]);
            return true;
        };
        el.onpointerdown = e => { if (e.button === 0 && fromPointer(e,false)) el.setPointerCapture(e.pointerId); };
        el.onpointermove = e => { if (el.hasPointerCapture(e.pointerId)) fromPointer(e,true); };
    }
    attachDrag(plane,false,(h,s,position) => setHls([h,s,hls[2]],position));
    attachDrag(lightness,true,(_,l) => setHls([hls[0],hls[1],l]));
    plane.onkeydown = e => {
        const d = {ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[e.key];
        if (d) {e.preventDefault();setHls([byte(hls[0]+d[0],239),byte(hls[1]+d[1],240),hls[2]]);}
    };
    lightness.onkeydown = e => {
        const d = {ArrowLeft:-1,ArrowRight:1,ArrowUp:1,ArrowDown:-1}[e.key];
        if (d) {e.preventDefault();setHls([hls[0],hls[1],byte(hls[2]+d,240)]);}
    };
    right.append(gradients,values,add);
    update();
    if (fullOpen) showAdvanced(false);
    const done = modal('Color', body, [{text:'OK',value:true},{text:'Cancel',value:false}]);
    const dialog = body.closest('dialog');
    dialog.classList.add('colorDialog');
    dialog.addEventListener('keydown', e => {
        if (e.key === 'Enter' && e.target.tagName !== 'BUTTON') {e.preventDefault();dialog.finish(true);}
    });
    return await done ? toHex(rgb) : null;
}
