import {runtime} from './Runtime.js';
import {initFiles} from './Files.js';
import {createForms,message,prepareJpegPreviews} from './UI.js';
import {install as Main} from './Main.js';
import {install as Alphabet} from './Alphabet.js';
import {install as Chars} from './Chars.js';
import {install as Help} from './Help.js';
import {install as InsertingTypes} from './InsertingTypes.js';
import {install as About} from './About.js';
import {bindMenuNavigation} from '../../../../_runtime/win32-menu.mjs';
const R=runtime();window.ChessMess=R;
R.pending=new Set();R.errors=[];
R.ShowMessage=text=>message(text);R.MessageDlg=(text,type,buttons)=>message(text,buttons.includes(R.mbYes));
R.event=(form,method,...args)=>{
  const task=(async()=>{
    try{await form[method](...args);}catch(error){R.errors.push(error.message);await R.ShowMessage(error.message);}
  })();
  R.pending.add(task);task.finally(()=>R.pending.delete(task));return task;
};
function wireMenu(form, mnemonics){
  const bar=form.el.querySelector('.menu');
  form.el.tabIndex=-1;
  for(const [index,entry] of [...bar.children].entries()){
    const [heading,...items]=mnemonics[index];
    entry.dataset.mnemonic=heading;
    entry.firstElementChild.setAttribute('role','button');
    entry.querySelectorAll('button').forEach((button,j)=>{button.dataset.mnemonic=items[j];});
  }
  const blocked=()=>!form.Visible||!form.Enabled||document.querySelector('dialog[open]');
  document.addEventListener('keydown',event=>{
    if(blocked()||!form.el.contains(event.target)&&event.target!==document.body)return;
    if(event.key==='Enter'&&!event.ctrlKey&&!event.altKey&&!event.metaKey&&bar.querySelector('button:disabled[data-menu-current]')){
      form.dismissMenu();
      event.preventDefault();
      event.stopImmediatePropagation();
    }
    // The DFM assigns shortcuts to the headings, but neither shortcut
    // activates the menu in the original executable.
    if(form===R.Form4&&event.ctrlKey&&!event.altKey&&!event.shiftKey&&!event.metaKey&&['s','f'].includes(event.key.toLowerCase()))
      event.preventDefault();
  },true);
  form.dismissMenu=bindMenuNavigation(form.el,bar,{blocked,highlightDisabled:true});
}
try {
  const [definitions,manifest]=await Promise.all(['forms','manifest'].map(async n=>{const r=await fetch('port/'+n+'.json');if(!r.ok)throw Error('Cannot open file '+n);return r.json();}));
  await initFiles(R,manifest);
  await prepareJpegPreviews(R,definitions.Form7);
  createForms(R,definitions);
  for(const install of [Main,Alphabet,Chars,Help,InsertingTypes,About])install(R);
  for(const name of ['Form4','Form3','Form5','Form6','Form7','Form1'])if(R[name].FormCreate)await R[name].FormCreate(R[name]);
  wireMenu(R.Form4,[['s','o','u','l','k'],['n','p','o']]);
  wireMenu(R.Form6,[['s','o','u']]);
  R.ready=true;
  document.querySelector('#loading').remove();
}catch(error){R.errors.push(error.message);await R.ShowMessage(error.message);}
