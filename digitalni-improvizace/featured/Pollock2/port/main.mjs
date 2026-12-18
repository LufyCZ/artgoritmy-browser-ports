import {GuiGlobalController} from './gui/guiglobalcontroller.mjs';
import {MainWindow} from './gui/mainwindow.mjs';
import {setColorNames} from './qt/color.mjs';
import {message} from './gui/widgets.mjs';
try {
  const [translations,metadata,manifest,names]=await Promise.all(['port/translations.json','port/gui/actions.json','port/manifest.json','port/qt/colornames.json'].map(async url=>{const r=await fetch(url);if(!r.ok)throw Error(`Cannot open file ${url}`);return r.json();}));
  setColorNames(names);
  const lang=localStorage.getItem('Pollock2/lang'),qtCzech={OK:'OK',Cancel:'Zrušit','Select Color':'Výběr barvy','Basic colors':'Základní barvy','Custom colors':'Vlastní barvy','Add to Custom Colors':'Přidat k vlastním barvám','Hue:':'Odstín:','Sat:':'Sytost:','Val:':'Hodnota:','Red:':'Červená:','Green:':'Zelená:','Blue:':'Modrá:','Alpha channel:':'Alfa kanál:'};
  const tr=(text,context='MainWindow')=>lang==='cs_cz'?(translations[context]?.[text]||((context==='QColorDialog'||context==='QDialogButtonBox')?qtCzech[text]:null)||text):text;
  const controller=new GuiGlobalController(tr),mainWindow=new MainWindow(controller,metadata,manifest,tr);
  window.pollock={controller,mainWindow};document.documentElement.lang=lang==='cs_cz'?'cs':'en';
  window.addEventListener('unhandledrejection',e=>{e.preventDefault();message('Pollock image generator',String(e.reason?.message||e.reason));});
} catch(e) {await message('Pollock image generator',e.message);}
