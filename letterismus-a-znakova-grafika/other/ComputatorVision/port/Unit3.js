import { cssColor, ansi, memoLines } from './runtime.js';
export function wrappedLines(text, width, measure) {
  const result = [];
  for (let line of memoLines(text)) {
    while (measure(line) > width) {
      let end = 1;
      while (end < line.length && measure(line.slice(0, end + 1)) <= width) end++;
      const space = Math.max(line.lastIndexOf(' ', end - 1), line.lastIndexOf('\t', end - 1));
      if (space >= 0) end = space + 1;
      result.push(line.slice(0, end)); line = line.slice(end);
    }
    result.push(line);
  }
  return result;
}
export function densityLines(memo) {
  const style = getComputedStyle(memo), canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
  ctx.font = style.font;
  const cell = ctx.measureText('M').width;
  return wrappedLines(ansi(memo.value), memo.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight), text => {
    let column = 0;
    for (const c of text) column += c === '\t' ? 8 - (column % 8) : 1;
    return column * cell;
  });
}
export const defaultLines = [
  '              ', '´`´`´`´`´`´`´`', ".'.'.'.'.'.'.'", '-~-~-~-~-~-~-~', '!^!^!^!^!^!^!^', ':\":\":\":\":\":\":\"',
  ';|/\\?;|/\\?;|/\\', '==============', '>*>*>*>*>*>*>*', '&&&&&&&&&&&&&&', 'lic7lic7lic7li', 'or5or5or5or5or',
  'JvCt63JvCt63Jv', '$LIzs2e$LIzs2e', 'u0u0u0u0u0u0u0', 'OPZYxaXV96SfOP', 'nTGB8wnTGB8wnT', 'b4dDFb4dDFb4dD',
  'kUhQkUhQkUhQkU', 'AAAAAAAAAAAAAA', 'mRmRmRmRmRmRmR', '#KWE#KWE#KWE#K', '§§§§§§§§§§§§§§',
  'HHHHHHHHHHHHHH', 'NNNNNNNNNNNNNN', 'MMMMMMMMMMMMMM',
];
export function FormCharacters(app) {
  const form = app.form('Characters', 165, 500, 'Charackers');
  app.control(form, 'label', '', 'light', 8, 8, 19, 13);
  const memo = app.control(form, 'textarea', 'Memo1', '', 8, 24, 145, 441);
  memo.wrap = 'soft'; memo.spellcheck = false;
  // The negative-index Delete(-1) in FormCreate leaves the memo's density lines intact.
  memo.value = defaultLines.join('\n') + '\n';
  memo.addEventListener('change', () => { memo.value = ansi(memo.value); });
  app.control(form, 'label', '', 'dark', 8, 472, 21, 13);
  app.control(form, 'button', '', 'OK', 80, 472, 75, 25).onclick = () => app.hide('Characters');
  form.onshow = () => { memo.style.color = cssColor(app.s.SBtextcolor); memo.style.background = cssColor(app.s.SBbackground); };
  return form;
}
