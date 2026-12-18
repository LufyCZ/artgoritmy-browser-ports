import {createColorEditor} from './ColorEditor.js';

export function dialog(title, content, buttons = [['OK', 'ok']], id, modal = true) {
  const box = document.createElement('dialog'); if (id) box.id = id;
  const heading = document.createElement('h2'); heading.textContent = title;
  heading.id = `${id || 'message'}-title`; box.setAttribute('aria-labelledby', heading.id); box.append(heading);
  if (typeof content === 'string') { const p = document.createElement('p'); p.textContent = content; box.append(p); }
  else box.append(content);
  const actions = document.createElement('div'); actions.className = 'dialog-actions'; box.append(actions);
  let finish;
  const result = new Promise(resolve => { finish = resolve; });
  for (const [label, value] of buttons) {
    const button = document.createElement('button'); button.textContent = label;
    button.addEventListener('click', () => box.close(value)); actions.append(button);
  }
  box.addEventListener('close', () => { finish(box.returnValue || 'cancel'); box.remove(); });
  document.body.append(box); if (modal) box.showModal(); else box.show();
  return {box, result};
}
export function displayError(message) { return dialog('', message).result; }
// The default GTK chooser presents three shades per color family and a
// separate grayscale row. Keep the same swatch colors, order, and names.
const colorFamilies = [
  ['Scarlet Red', 'ef2929', 'cc0000', 'a40000'],
  ['Orange', 'fcaf3e', 'f57900', 'ce5c00'],
  ['Butter', 'fce94f', 'edd400', 'c4a000'],
  ['Chameleon', '8ae234', '73d216', '4e9a06'],
  ['Sky Blue', '729fcf', '3465a4', '204a87'],
  ['Plum', 'ad7fa8', '75507b', '5c3566'],
  ['Chocolate', 'e9b96e', 'c17d11', '8f5902'],
  ['Aluminum 1', '888a85', '555753', '2e3436'],
  ['Aluminum 2', 'eeeeec', 'd3d7cf', 'babdb6'],
];
const grayNames = ['Black', 'Very Dark Gray', 'Darker Gray', 'Dark Gray', 'Medium Gray',
  'Light Gray', 'Lighter Gray', 'Very Light Gray', 'White'];
const grays = ['000000', '2e3436', '555753', '888a85', 'babdb6', 'd3d7cf', 'eeeeec', 'f3f3f3', 'ffffff'];

const COLOR_SETTINGS_KEY = 'Quantizer.colorChooser';
const DEFAULT_COLOR = [1, 1, 1, 1];
const stockHex = new Set([...colorFamilies.flatMap(family => family.slice(1)), ...grays]);
const toHex = rgb => rgb.slice(0, 3).map(v => Math.round(v * 255).toString(16).padStart(2, '0')).join('');
const fromHex = hex => [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
const matches = (a, b) => !!a && !!b && a.every((value, i) => value === b[i]);
const isRgba = color => Array.isArray(color) && color.length === 4 &&
  color.every(value => Number.isFinite(value) && value >= 0 && value <= 1);
const isStock = color => {
  const hex = toHex(color);
  return color[3] === 1 && stockHex.has(hex) && matches(color, [...fromHex(hex), 1]);
};
let colorSettings = {selected: null, custom: []};

function readColorSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(COLOR_SETTINGS_KEY));
    if (saved && Array.isArray(saved.custom)) {
      colorSettings = {
        selected: isRgba(saved.selected) ? saved.selected : null,
        custom: saved.custom.filter(isRgba).slice(0, 8),
      };
    }
  } catch { /* The chooser still works when browser storage is unavailable. */ }
  return colorSettings;
}

function rememberColor(settings, color, commit = false) {
  settings.selected = color;
  if (commit && !isStock(color) && !settings.custom.some(other => matches(color, other))) {
    settings.custom = [color, ...settings.custom].slice(0, 8);
  }
  try { localStorage.setItem(COLOR_SETTINGS_KEY, JSON.stringify(settings)); }
  catch { /* The in-memory history still serves this page. */ }
}

export async function chooseColor(original) {
  const settings = readColorSettings();
  const initial = original ? [...original.slice(0, 3), original[3] ?? 1] : settings.selected ?? DEFAULT_COLOR;
  // GTK sets the widget's color when opening an existing mark. A non-preset
  // color is available in its custom row even before an edit is committed.
  if (original) rememberColor(settings, initial, true);
  let selected = initial, editor = null, context = null;
  const content = document.createElement('div'), palettes = document.createElement('div');
  palettes.className = 'chooser-palette';
  content.append(palettes);
  const swatches = [];
  function markSelected() {
    // When a shade occurs in two rows, GTK selects the first matching swatch.
    const active = swatches.find(({color}) => matches(color, selected));
    for (const {button} of swatches) button.setAttribute('aria-pressed', String(button === active?.button));
  }
  function showEditor(color) {
    context?.remove(); context = null;
    palettes.hidden = true;
    editor = createColorEditor(color);
    content.append(editor.element); editor.focus();
  }
  function palette(name, entries) {
    const row = document.createElement('div');
    row.className = 'color-swatches'; row.setAttribute('role', 'group'); row.setAttribute('aria-label', name);
    for (const [label, color] of entries) {
      const button = document.createElement('button');
      button.type = 'button'; button.className = 'color-swatch';
      button.title = label; button.setAttribute('aria-label', label);
      button.style.background = `rgba(${color.slice(0, 3).map(v => 255 * v).join(',')},${color[3]})`;
      button.style.color = color[0] * 0.299 + color[1] * 0.587 + color[2] * 0.114 >= 0.5 ? '#000' : '#fff';
      function select() {
        selected = color;
        rememberColor(settings, color);
        for (const {button: other} of swatches) other.setAttribute('aria-pressed', String(other === button));
      }
      const activate = () => button.closest('dialog').close('ok');
      button.addEventListener('click', select);
      button.addEventListener('dblclick', activate);
      const customize = event => {
        event.preventDefault();
        context?.remove();
        context = document.createElement('button');
        context.type = 'button'; context.className = 'chooser-customize-menu';
        context.textContent = 'Customize';
        context.addEventListener('click', () => showEditor(color));
        button.after(context); context.focus();
      };
      button.addEventListener('contextmenu', customize);
      button.addEventListener('keydown', event => {
        if (event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey)) { customize(event); return; }
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        if (button.getAttribute('aria-pressed') === 'true') activate();
        else select();
      });
      row.append(button); swatches.push({button, color});
    }
    return row;
  }
  const colors = [1, 2, 3].flatMap(shade => colorFamilies.map(family =>
    [['Light ', '', 'Dark '][shade - 1] + family[0], [...fromHex(family[shade]), 1]]));
  palettes.append(palette('Color palette', colors), palette('Grayscale palette',
    grays.map((hex, i) => [grayNames[i], [...fromHex(hex), 1]])));
  const heading = document.createElement('div'); heading.textContent = 'Custom';
  heading.className = 'custom-swatches-title';
  const custom = palette('Custom colors', settings.custom.map(color =>
    [`Custom color #${toHex(color).toUpperCase()}${color[3] === 1 ? '' : `, alpha ${color[3]}`}`, color]));
  const add = document.createElement('button');
  add.type = 'button'; add.className = 'chooser-add-color'; add.textContent = '+';
  add.setAttribute('aria-label','Add Color'); add.title = 'Add Color';
  add.addEventListener('click', () => showEditor([0.75,0.25,0.25,1]));
  custom.prepend(add); palettes.append(heading, custom);
  content.addEventListener('pointerdown', e => {
    if (context && !context.contains(e.target)) { context.remove(); context = null; }
  });
  content.addEventListener('keydown', e => {
    if (e.key === 'Escape' && context) {
      e.preventDefault();
      const swatch = context.previousElementSibling;
      context.remove(); context = null;
      swatch.focus();
    }
  });
  markSelected();
  const d = dialog('Please choose a color', content, [['Select', 'ok'], ['Cancel', 'cancel']], 'color-dialog');
  if (await d.result !== 'ok') return null;
  const color = editor ? editor.getColor() : selected;
  rememberColor(settings, color, true);
  return color;
}
export function download(blob, name) {
  const url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = name;
  a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}
