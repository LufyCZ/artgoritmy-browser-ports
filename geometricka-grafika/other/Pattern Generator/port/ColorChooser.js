import { f } from './JavaRandom.js';
import { swatches } from './swatches.js';
import { models, colorToModel, shownValue, modelRGBA } from '../../../../_runtime/swing-color.mjs';
import { chooserFields, mountModelEditor, swingChooserFocus } from '../../../../_runtime/swing-chooser-editor.mjs';

export function hsbToRGB(hue, saturation, brightness) {
  hue = f(hue); saturation = f(saturation); brightness = f(brightness);
  if (saturation === 0) return new Array(3).fill(Math.trunc(f(f(brightness * 255) + 0.5)));
  const h = f(f(hue - f(Math.floor(hue))) * 6), fraction = f(h - f(Math.floor(h)));
  const p = f(brightness * f(1 - saturation));
  const q = f(brightness * f(1 - f(saturation * fraction)));
  const t = f(brightness * f(1 - f(saturation * f(1 - fraction))));
  return [[brightness, t, p], [q, brightness, p], [p, brightness, t], [p, q, brightness], [t, p, brightness], [brightness, p, q]][Math.trunc(h)].map(c => Math.trunc(f(f(c * 255) + 0.5)));
}
export function rgbToHSB(r, g, b) {
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const brightness = f(max / 255), saturation = max === 0 ? 0 : f((max - min) / max);
  let hue = 0;
  if (saturation !== 0) {
    const redc = f((max - r) / (max - min)), greenc = f((max - g) / (max - min)), bluec = f((max - b) / (max - min));
    hue = r === max ? f(bluec - greenc) : g === max ? f(f(2 + redc) - bluec) : f(f(4 + greenc) - redc);
    hue = f(hue / 6); if (hue < 0) hue = f(hue + 1);
  }
  return [hue, saturation, brightness];
}
export function colorChannels(tab, [r, g, b, a = 255]) {
  return colorToModel(tab,[r,g,b,a]).map((v,i)=>shownValue(tab,i,v));
}
export function fromColorChannels(tab, values) {
  return modelRGBA(tab,values.map((v,i)=>f(v/models[tab].max[i])));
}
const cssColor = ([r, g, b, a = 255]) => `rgba(${r},${g},${b},${a / 255})`;
function swatchKeyboard(grid, columns) {
  let cursor = 0;
  const sync = () => [...grid.children].forEach((cell, index) => {
    cell.tabIndex = index === cursor ? 0 : -1;
    cell.onfocus = () => {
      grid.children[cursor].tabIndex = -1;
      cell.tabIndex = 0;
      cursor = index;
    };
  });
  grid.onkeydown = e => {
    if(e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const count = grid.children.length, column = cursor % columns;
    let next = cursor;
    switch(e.key) {
      case 'ArrowLeft': if(column > 0) next--; break;
      case 'ArrowRight': if(column + 1 < columns) next++; break;
      case 'ArrowUp': next -= columns; break;
      case 'ArrowDown': next += columns; break;
      case 'Home': next = 0; break;
      case 'End': next = count - 1; break;
      default: return; // A focused button already uses Space to choose its color.
    }
    e.preventDefault();
    if(next >= 0 && next < count) grid.children[next].focus();
  };
  return sync;
}
export function chooseColor(initial, apply) {
  const dialog = document.querySelector('#colorDialog');
  let color = initial.length===3 ? [...initial,255] : [...initial], tab = 'Swatches';
  const panels = new Map();
  const tabs = [...document.querySelector('#colorTabs').children];
  const accept = () => { apply(color); dialog.close(); };
  const palette = document.querySelector('#swatches'), channels = document.querySelector('#colorChannels');
  const swatchPanel = document.querySelector('#swatchPanel');
  const activePanel = () => tab === 'Swatches' ? swatchPanel : channels;
  const recentGrid = document.querySelector('#recentSwatches');
  const recent = new Array(35).fill(null).map(() => [238,238,238,255]);
  const syncPalette = swatchKeyboard(palette, 31), syncRecent = swatchKeyboard(recentGrid, 7);
  const preview = () => { document.querySelector('#colorPreview').style.color = cssColor(color); };
  const recentPalette = () => {
    recentGrid.replaceChildren(...recent.map(c => {
      const button = document.createElement('button');
      button.style.background = cssColor(c); button.title = c.slice(0,3).join(', '); button.setAttribute('aria-label', button.title);
      button.onclick = () => { color = [...c]; preview(); }; return button;
    }));
    syncRecent();
  };
  const update = () => {
    tabs.forEach(b => {
      const selected = b.dataset.tab === tab;
      b.setAttribute('aria-selected', String(selected));
      b.tabIndex = selected ? 0 : -1;
    });
    swatchPanel.hidden = tab !== 'Swatches';
    channels.hidden = tab === 'Swatches'; channels.replaceChildren();
    preview();
    if (tab === 'Swatches') return;
    mountModelEditor(channels,{
      tab,color,panels,
      onColor:value=>{color=value;preview();},onAccept:accept,
    });
  };
  palette.replaceChildren();
  for (let i = 0; i < swatches.length; i += 3) {
    const c = [...swatches.slice(i, i + 3),255], button = document.createElement('button');
    button.style.background = cssColor(c); button.title = c.slice(0,3).join(', '); button.setAttribute('aria-label', button.title);
    button.onclick = () => { color = c; recent.unshift([...c]); recent.pop(); recentPalette(); preview(); }; palette.append(button);
  }
  syncPalette();
  const selectTab = (index, enterPanel = false) => {
    if(channels.contains(document.activeElement)) document.activeElement.blur();
    tab = tabs[index].dataset.tab;
    update();
    (enterPanel ? chooserFields(activePanel())[0] : tabs[index]).focus();
  };
  tabs.forEach((b,index) => { b.onclick = () => selectTab(index); });
  const reset = document.querySelector('#colorReset');
  const cancel = document.querySelector('#colorCancel');
  const ok = document.querySelector('#colorOK');
  ok.onclick = accept;
  cancel.onclick = () => dialog.close();
  reset.onclick = () => { color = initial.length===3 ? [...initial,255] : [...initial]; update(); };
  dialog.onkeydown = e => {
    if(e.defaultPrevented || e.isComposing || e.metaKey) return;
    if(e.altKey) {
      if(!e.shiftKey && !e.ctrlKey && e.key.toLowerCase() === 'r') {
        e.preventDefault(); reset.focus(); reset.click();
      }
      return;
    }
    if(!e.shiftKey && !e.ctrlKey && e.key === 'Enter') {
      // Enter invokes the chooser's default OK. Space activates the focused button.
      e.preventDefault(); accept();
    } else {
      swingChooserFocus(e,{tabs,index:tabs.findIndex(button=>button.dataset.tab===tab),
        panel:activePanel(),buttons:[ok,cancel,reset],selectTab});
    }
  };
  recentPalette(); update(); dialog.showModal();
}
