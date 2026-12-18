import {TProjekt,TSymbol,TObraz,TKonstrukce,TEvokace,TGenerovani,THodnoceni} from './Unit4.js';
import {TVirtualThread} from './Unit5.js';
import {runtime,ref,copy} from './runtime.js';
import * as files from './SDIMain.files.js';
import {render,blit,monochrome,symetriebmp,rotacebmp,TForm2} from './Unit2.js';
import {createResultsWindow} from './Unit6.js';
import {showArthurHelp} from './HelpWindow.js';
const $=id=>document.getElementById(id),text=n=>runtime.texty[n]||'';
const [dfm,manifest]=await Promise.all([fetch('port/SDIMain.dfm.json').then(r=>r.json()),fetch('port/manifest.json').then(r=>r.json())]);
const controls=new Map(),tabs=[],elements={};let p,selected=new Set(),active=0,dirty=false,thread=null,form2,lang='en',imagex=0,imagey=0;
let resultsWindow;
const flattened=[];function flatten(n){flattened.push(n);for(const c of n.children)flatten(c);}flatten(dfm);
function el(tag,props={},parent){const e=document.createElement(tag);Object.assign(e,props);parent?.append(e);return e;}
function place(e,node){const a=node.props;e.id=node.name;e.classList.add('control');Object.assign(e.style,{left:(a.Left||0)+'px',top:(a.Top||0)+'px',width:(a.Width||0)+'px',height:(a.Height||0)+'px'});if(a.Visible===false)e.hidden=true;controls.set(node.name,node);elements[node.name]=e;return e;}
function build(n,parent){
 const a=n.props;let e;
 switch(n.class){
 case 'TPageControl':e=place(el('div',{},parent),n);const bar=el('div',{className:'tabs',role:'tablist'},e);for(const tab of n.children){const i=tabs.length,b=el('button',{type:'button',role:'tab',id:tab.name+'Tab'},bar),pane=el('div',{className:'pane',role:'tabpanel',id:tab.name},e);tabs.push({node:tab,button:b,pane});b.onclick=()=>setTab(i);for(const c of tab.children)build(c,pane);}return;
 case 'TLabel':e=el('span',{className:'label',textContent:a.Caption==='_'?'':a.Caption},parent);break;
 case 'TButton':e=el('button',{type:'button',textContent:a.Caption},parent);break;
 case 'TCheckBox':e=el('label',{className:'check'},parent);el('input',{type:'checkbox'},e);el('span',{textContent:a.Caption},e);break;
 case 'TTrackBar':e=el('input',{type:'range',min:a.Min||0,max:a.Max??10,step:1,value:a.Position||0},parent);break;
 case 'TComboBox':{
 e=el('input',{type:'text'},parent);const list=el('datalist',{id:n.name+'Items'},parent);e.setAttribute('list',list.id);e.autocomplete='off';e.maxLength=a.MaxLength||524288;e.addEventListener('input',()=>e.dispatchEvent(new Event('change',{bubbles:true})));
 Object.defineProperties(e,{options:{get:()=>list.querySelectorAll('option')},selectedIndex:{get:()=>[...e.options].findIndex(o=>(o.value||o.textContent)===e.value),set:i=>{e.value=i>=0?(e.options[i]?.value||e.options[i]?.textContent||''):'';}}});
 e.append=(...nodes)=>list.append(...nodes);e.replaceChildren=(...nodes)=>list.replaceChildren(...nodes);for(const s of a['Items.Strings']||[])el('option',{textContent:s},e);break;
 }
 case 'TCSpinEdit':e=el('input',{type:'number',min:a.MinValue||0,max:a.MaxValue||0,step:1,value:a.Value||0},parent);break;
 case 'TEdit':e=el('input',{type:'text',maxLength:a.MaxLength||524288},parent);break;
 case 'TRichEdit':e=el('textarea',{wrap:'off',spellcheck:false,maxLength:a.MaxLength||524288},parent);break;
 case 'TImage':e=el('canvas',{className:'canvas',width:a.Width,height:a.Height},parent);break;
 case 'TBevel':if(n.name==='Bevel1')return;e=el('div',{className:'bevel'},parent);break;
 case 'TStatusBar':e=el('div',{className:'status',role:'status'},parent);break;
 case 'TListView':e=el('div',{className:'symbols',tabIndex:0,role:'listbox'},parent);break;
 default:return;
 }
 place(e,n);e.setAttribute('aria-label',n.name);if(a.Enabled===false)e.disabled=true;
}
for(const n of dfm.children)build(n,$('client'));
const value=id=>Number($(id).value),index=id=>$(id).selectedIndex,check=id=>$(id).querySelector('input').checked;
function setCheck(id,v){$(id).querySelector('input').checked=v;}function enable(id,v){const e=$(id);if(!e)return;e.disabled=!v;e.classList.toggle('disabled',!v);if(e.tagName==='LABEL')e.querySelector('input').disabled=!v;}
function caption(id,s){if($(id))$(id).textContent=s;}function setIndex(id,i){$(id).selectedIndex=i;}function setValue(id,v){$(id).value=v;}
function changed(){dirty=true;}
function nameOnly(s){return s.replace(/^.*[\\/]/,'').replace(/\.[^.]*$/,'');}
function now(){return Date.now()/86400000+25569;}
function date(d){return new Date((d-25569)*86400000).toLocaleString(lang==='cz'?'cs-CZ':'en-GB');}
async function language(v){
 lang=v;const data=await fetch(`app/${v}/arthur.txt`).then(r=>r.arrayBuffer()),lines=files.decode(new Uint8Array(data)).trimEnd().split(/\r?\n/).map(s=>s.trim());runtime.terminaly=lines.slice(0,10);runtime.texty=['',...lines.slice(10,200)];let i=200;
 for(const n of flattened){const a=n.props,e=$(n.name);if(['TLabel','TButton','TTabSheet','TCheckBox'].includes(n.class)&&a.Caption&&a.Caption!=='_'){const s=lines[i++];if(n.class==='TTabSheet')$(n.name+'Tab').textContent=s;else if(n.class==='TCheckBox')e.querySelector('span').textContent=s;else if(e)e.textContent=s;}
 if(n.class==='TComboBox'&&a['Items.Strings']){const e=$(n.name);for(let j=0;j<a['Items.Strings'].length;j++)e.options[j].textContent=lines[i++];}}
 for(const id of ['ComboBox8','ComboBox9','ComboBox12','ComboBox14']){const e=$(id);e.replaceChildren();for(let i=1;i<=4;i++)el('option',{textContent:i+'.'},e);}
 document.documentElement.lang=v==='cz'?'cs':'en';if(p){update();resultsWindow?.refresh();}
}
function setTab(i){active=i;tabs.forEach((t,j)=>{t.pane.hidden=i!==j;t.button.setAttribute('aria-selected',String(i===j));});if(active!==1&&selected.size>1)selected=new Set([selected.values().next().value]);if(p){if(active===1)nastavitsymboly();if(active===2)nastavitobraz();if(active===4)nastavitevokaci();if(active===5)nastavitgenerovani();if(active===6)nastavithodnoceni();symbolList();}}
function names(){const ids=['Label60','Label36','Label41','Label25','Label38','Label40'];ids.forEach((id,i)=>caption(id,p.names[i]));$('title').textContent=text(7)+' '+p.names[0];$('pictureTitle').textContent=text(6)+' '+p.names[1];}
function symbolList(){const list=$('ListView1');list.replaceChildren();p.symboly.forEach((s,i)=>{const b=el('button',{className:'symbol',type:'button',role:'option',title:s.name},list);b.dataset.index=i;b.setAttribute('aria-selected',String(selected.has(i)));const canvas=el('canvas',{},b);blit(canvas,s);el('span',{textContent:`${i+1}. ${s.name}, B=${Math.trunc(s.barva[2]*100/255)}%, P=${p.evokace.vratitpreferenci(i)}%`},b);b.onclick=e=>{if(thread)return;if(active===1&&(e.ctrlKey||e.metaKey)){selected.has(i)?selected.delete(i):selected.add(i);}else if(active===1&&e.shiftKey&&selected.size){const old=selected.values().next().value;for(let k=Math.min(old,i);k<=Math.max(old,i);k++)selected.add(k);}else selected=new Set([i]);imagex=imagey=0;if(active===1)nastavitsymboly();if(active===2)nastavitobraz();if(active===4)nastavitevokaci();symbolList();};b.oncontextmenu=e=>{e.preventDefault();if(active===1)deleteSymbols();};});const first=selected.values().next().value;caption('Label57',text(108)+' '+p.symboly.length+')'+(selected.size?'   '+text(109)+' '+(first+1)+'. '+text(107).toLowerCase():''));}
function sym(){return p.symboly[selected.values().next().value];}
function preview(id,s){const c=$(id);if(!s){c.getContext('2d').clearRect(0,0,c.width,c.height);return;}const img={width:Math.min(50,s.width),height:Math.min(50,s.height),pixels:new Uint8Array(Math.min(50,s.width)*Math.min(50,s.height)*4)};for(let y=0;y<img.height;y++)for(let x=0;x<img.width;x++){const off=((y-(id==='Image1'?imagey:0))*s.width+x-(id==='Image1'?imagex:0))*4;img.pixels.set(s.pixels.slice(off,off+4),(y*img.width+x)*4);}blit(c,img);c.style.width=img.width+'px';c.style.height=img.height+'px';}
function hslLabels(){for(const [first,nums,labels] of [[3,[7,8,9],[3,4,28]],[6,[16,17,18],[47,49,66]]])for(let i=0;i<3;i++){caption('Label'+nums[i],Math.trunc(value('TrackBar'+(first+i))*(i?100:359)/255)+(i?' %':' °'));caption('Label'+labels[i],text([52,113,24][i]));}}
function nastavitsymboly(){imagex=imagey=0;const s=sym(),yes=!!s&&s.typ===0,no=!!s&&s.typ!==0;for(const [id,v] of Object.entries({Button33:!!s,Button35:!!s,TrackBar3:yes,TrackBar4:yes,TrackBar5:!!s,ComboBox1:no,ComboBox13:no}))enable(id,v);for(let i=1;i<=6;i++){enable('CheckBox'+i,no);setCheck('CheckBox'+i,!!s&&!!(s.symetrie&(1<<(i-1))));}for(let j=0;j<3;j++)setValue('TrackBar'+(3+j),s?.barva[j]||0);setIndex('ComboBox1',0);setIndex('ComboBox13',s?.hrany[0]||0);caption('Label62',s?(selected.values().next().value+1)+'. '+s.name:'');caption('Label43',s?text(s.typ===0?114:115):'');caption('Label2',s?text(104)+' '+s.width+'x'+s.height:'');preview('Image1',s);edgePreview();hslLabels();}
function edgePreview(){const s=sym();if(s&&s.typ&&index('ComboBox1')<0)throw Error('Access violation.');if(!s){preview('Image4',null);return;}setIndex('ComboBox13',s.hrany[index('ComboBox1')]);blit($('Image4'),monochrome(50,files.hsl2rgb(p,s.typ?s.barvyhran[index('ComboBox1')]:s.barva)));$('Image4').style.height='25px';}
function resetRenderingRegion(previousSymmetry){
 // The region indexes are local to the current picture's symmetry.
 if(p.obraz.symetrie!==previousSymmetry)p.generovani.kde=0;
}
function zmenasymetrieobrazu(){const o=p.obraz;enable('ComboBox3',selected.size>0&&o.symetrie>0);enable('ComboBox5',o.symetrie>0);enable('ComboBox6',o.symetrie>0);if(o.symetrie===0){setIndex('ComboBox3',0);setIndex('ComboBox5',0);setIndex('ComboBox6',0);}const ids=[[132],[134,133],[135,136],[138,137,140,139],[137,140],[138,139],[134,133,135,136],[138,137,140,139],[138,137,140,139]][o.symetrie]||[132];const cb=$('ComboBox2');cb.replaceChildren();for(const i of ids)el('option',{textContent:text(i)},cb);setIndex('ComboBox2',p.generovani.kde);}
function manualPreview(){const s=sym();if(!s){preview('Image2',null);return;}const img={width:s.width,height:s.height,pixels:s.pixels.slice()};symetriebmp(index('ComboBox10'),img);rotacebmp(index('ComboBox11'),img);preview('Image2',img);}
function nastavitobraz(){const o=p.obraz;caption('Label11',o.rozmermatice+'x'+o.rozmermatice+' '+text(141));setIndex('ComboBox3',0);setIndex('ComboBox10',0);setIndex('ComboBox11',0);setIndex('ComboBox4',o.symetrie);setIndex('ComboBox5',o.typsymetrie);setIndex('ComboBox6',o.akcesymetrie);enable('ComboBox10',selected.size>0);enable('ComboBox11',selected.size>0);for(let j=0;j<3;j++)setValue('TrackBar'+(6+j),o.barvapozadi[j]);blit($('Image3'),monochrome(50,files.hsl2rgb(p,o.barvapozadi)));$('Image3').style.height='25px';zmenasymetrieobrazu();manualPreview();hslLabels();}
function nastavitevokaci(){const e=p.evokace;enable('TrackBar9',selected.size>0);setValue('TrackBar9',selected.size?e.vratitpreferenci(selected.values().next().value):0);for(const [i,v] of [[10,e.jas],[11,e.kontrast],[12,e.barevnost]])setValue('TrackBar'+i,v);for(const [i,j] of [[50,10],[51,11],[52,12],[53,9]])caption('Label'+i,value('TrackBar'+j)+' %');preview('Image5',sym());['ComboBox8','ComboBox9','ComboBox12','ComboBox14'].forEach((id,i)=>setIndex(id,e.priority[i]));}
function nastavitgenerovani(){setValue('CSpinEdit2',p.generovani.pocetiteraci);for(const [i,b] of [[8,1],[7,2],[10,4],[9,8]])setCheck('CheckBox'+i,!!(p.generovani.nastaveni&b));setIndex('ComboBox2',p.generovani.kde);}
function nastavithodnoceni(){const h=p.hodnoceni;setIndex('ComboBox15',h.alg);setIndex('ComboBox7',0);setIndex('ComboBox16',h.shodasymbolu);setValue('TrackBar13',h.shodabarev[0]);caption('Label67','+/- '+h.shodabarev[0]+' %');setValue('CSpinEdit3',h.pocethledani);}
function update(){names();caption('Label64',date(p.datumvytvoreni));caption('Label65',date(p.datumzmeny));setValue('Edit1',p.autor);setValue('Edit2',p.nazev);setValue('RichEdit3',p.popis);setValue('RichEdit1',p.grammar);setValue('Edit5',p.functionText||'');caption('Label42','');nastavitsymboly();nastavitobraz();nastavitevokaci();nastavitgenerovani();nastavithodnoceni();symbolList();}
function draw(){blit($('picture'),form2.image);}function showPicture(){$('pictureWindow').hidden=false;form2.zobrazit();draw();names();}
export function dialog(title,content,buttons,beforeClose){return new Promise(resolve=>{const d=el('dialog',{className:'dialog'},$('modals'));el('div',{className:'title',textContent:title},d);const body=el('div',{className:'body'},d);if(typeof content==='string')el('div',{className:'message',textContent:content},body);else content(body);const foot=el('footer',{},d);let pending=false;const finish=v=>{d.close();d.remove();resolve(v);};buttons.forEach(([name,result])=>{const b=el('button',{type:'button',textContent:name},foot);b.onclick=async()=>{if(pending)return;if(beforeClose){pending=true;try{if(!await beforeClose(result))return;}finally{pending=false;}}finish(result);};});d.oncancel=e=>{e.preventDefault();if(!pending)finish(null);};if(d.className.split(' ').includes('results'))d.show();else d.showModal();});}
async function message(n,kind='error',choices=0){return dialog('Arthur - '+text(kind==='confirmation'?188:kind==='warning'?189:190),text(n),choices===1?[[text(185),true],[text(186),false]]:choices===2?[[text(185),true],[text(186),false],[text(187),null]]:[[text(184),true]]);}
async function error(e){if(e.message?.startsWith('Access violation'))await dialog('Arthur - '+text(190),'Access violation.',[[text(184),true]]);else await message(e.id||((e instanceof RangeError)?33:106));}
function safe(fn){return async(...args)=>{try{return await fn(...args);}catch(e){await error(e);}};}
function positive(s){return /^[+]?(?:\d+|0x[0-9a-f]+|\$[0-9a-f]+)$/i.test(s.trim())&&Number(s.replace('$','0x'))>0;}
async function newSettings(symbol){let fields,ok;
 const result=await dialog(text(symbol?170:174),body=>{el('h2',{textContent:text(symbol?171:175)},body);fields=[];for(const [label,value,disabled,max] of symbol?[[172,'',false,250],[173,String(p.obraz.rozmerprvku),p.symboly.length>0,4]]:[[176,String(p.obraz.rozmermatice),false,4],[177,String(p.obraz.rozmerprvku),p.symboly.length>0,4]]){const row=el('label',{className:'field'},body);el('span',{textContent:text(label)},row);const input=el('input',{type:'text',value,disabled,maxLength:max},row);input.style.width=symbol&&fields.length===0?'160px':'64px';fields.push(input);}const validate=()=>{ok=symbol?/^[a-z0-9]+$/i.test(fields[0].value)&&positive(fields[1].value):fields.every(e=>positive(e.value));body.parentElement.querySelector('footer button').disabled=!ok;};fields.forEach(e=>e.oninput=validate);setTimeout(validate,0);},[[text(184),true],[text(187),false]]);
 return result&&ok?fields.map(e=>e.value):null;
}
let saved;try{saved=JSON.parse(localStorage.getItem('Arthur.files')||'{}');}catch{saved={};}
const toBase64=b=>{let s='';for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(s);};
function storedFile(name,b){try{saved[name]=toBase64(b);localStorage.setItem('Arthur.files',JSON.stringify(saved));}catch{throw new files.ArthurError(143);}}
function download(name,bytes){const url=URL.createObjectURL(new Blob([bytes]));const a=el('a',{download:name,href:url},document.body);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
async function picker(exts){let chosen=null;
 const result=await dialog('Arthur - '+text(107)+' / '+text(99),body=>{
 body.parentElement.classList.add('fileDialog');const list=el('select',{size:12,ariaLabel:'Bundled files'},body);list.id='bundledFiles';for(const file of [...manifest,...Object.keys(saved)].filter(f=>exts.includes(f.split('.').pop().toLowerCase()))){const option=el('option',{value:file,textContent:file},list);if(!manifest.includes(file))option.dataset.saved='true';}
 list.onchange=()=>{chosen={name:list.value,saved:list.selectedOptions[0]?.dataset.saved==='true'};};list.ondblclick=()=>body.parentElement.querySelector('footer button').click();
 const input=el('input',{type:'file',accept:exts.map(e=>'.'+e).join(',')},body);input.id='openFile';input.onchange=()=>{chosen=input.files[0]?{file:input.files[0],name:input.files[0].name}:null;};
 },[[text(184),true],[text(187),false]]);
 if(!result||!chosen)return null;
 const bytes=chosen.file?new Uint8Array(await chosen.file.arrayBuffer()):chosen.saved?Uint8Array.from(atob(saved[chosen.name]),c=>c.charCodeAt(0)):new Uint8Array(await fetch('app/'+chosen.name.split('/').map(encodeURIComponent).join('/')).then(r=>{if(!r.ok)throw new files.ArthurError(13);return r.arrayBuffer();}));return {name:chosen.name,bytes};
}
async function saveFile(ext,defaultName,bytes,idx){
 let input,name;
 const existing=filename=>Object.keys(saved).find(key=>key.toLowerCase()===filename.toLowerCase());
 const yes=await dialog('Arthur - '+text(120),body=>{
  body.parentElement.classList.add('fileDialog');
  input=el('input',{type:'text',className:'filename',value:defaultName},body);
  input.id='saveName';
 },[[text(184),true],[text(187),false]],async accept=>{
  if(!accept)return true;
  const typed=input.value||defaultName;
  // The chooser adds a default suffix, then checks the Windows case-insensitive name.
  const chosen=/\.[^.\\/]+$/.test(typed)?typed:typed+'.'+ext;
  // Arthur's own suffix check is case-sensitive and happens after the chooser.
  name=chosen.endsWith('.'+ext)?chosen:chosen+'.'+ext;
  const match=existing(chosen);
  if(match){
   const replace=await dialog('Arthur - '+text(188),
    lang==='cz'?'Soubor již existuje. Chcete jej nahradit?':'File already exists. Do you want to replace it?',
    [[text(185),true],[text(186),false]]);
   if(!replace){input.focus();return false;}
   if(name===chosen)name=match;
  }
  return true;
 });
 if(!yes)return false;
 if(typeof bytes==='function')bytes=bytes();
 storedFile(name,bytes);download(name,bytes);
 if(idx!==undefined){p.names[idx]=nameOnly(name);names();}
 return true;
}
async function openType(type){const exts=type==='sym'?['sym','bmp']:[type];if(type==='pro'&&!await message(61,'confirmation',1))return;const f=await picker(exts);if(!f)return;const old=p,snapshot=copy(p),ext=f.name.split('.').pop().toLowerCase(),name=nameOnly(f.name),r=new files.Reader(f.bytes);try{
 if(type==='pro'){p=files.readProject(f.bytes);p.names[0]=name;selected.clear();form2.zmenarozmeruobrazu();setTab(0);dirty=false;}
 else if(type==='sym'){files.readSymbol(r,p,name,ext==='bmp');selected=new Set([p.symboly.length-1]);dirty=true;}
 else if(type==='obr'){const symmetry=p.obraz.symetrie;const missing=files.readObraz(r,p,await message(124,'confirmation',1));resetRenderingRegion(symmetry);if(missing)await message(51,'warning');p.names[1]=name;form2.zmenarozmeruobrazu();changed();}
 else if(type==='kon'){p.grammar=files.richEditLines(files.decode(f.bytes));p.konstrukce=new TKonstrukce();p.names[2]=name;changed();}
 else if(type==='evo'){files.readEvokace(r,p,await message(123,'confirmation',1));p.names[3]=name;changed();}
 else if(type==='gen'){if(files.readGenerovani(r,p))await message(142,'warning');p.names[4]=name;changed();}
 else if(type==='hod'){files.readHodnoceni(r,p);p.names[5]=name;changed();}
 }catch(e){p=type==='pro'?old:snapshot;throw e;}update();if(type==='pro'||type==='hod')resultsWindow?.refresh();if(type==='pro'||type==='obr'){form2.vykreslitobraz();showPicture();}else if(type==='sym'&&p.symboly.length===1){form2.zmenarozmeruobrazu();draw();}}
async function saveType(type){const w=new files.Writer();let bytes,idx={pro:0,obr:1,kon:2,evo:3,gen:4,hod:5}[type],name=idx!==undefined?p.names[idx]:sym()?.name||text(3);
 if(type==='pro'){bytes=()=>{p.datumzmeny=now();return files.writeProject(p);};}if(type==='sym'){files.writeSymbol(w,sym());bytes=w.done();}if(type==='obr'){files.writeObraz(w,p,true);bytes=w.done();}if(type==='kon')bytes=files.encode(files.crlf(p.grammar));if(type==='evo'){files.writeEvokace(w,p);bytes=w.done();}if(type==='gen'){files.writeGenerovani(w,p);bytes=w.done();}if(type==='hod'){files.writeHodnoceni(w,p);bytes=w.done();}
 const yes=await saveFile(type,name,bytes,idx);if(yes&&type==='pro'){dirty=false;caption('Label65',date(p.datumzmeny));}return yes;
}
async function newType(type){if(type==='sym'){const v=await newSettings(true);if(!v)return;const s=new TSymbol(),k=Number(v[1].replace('$','0x'));Object.assign(s,monochrome(k,[0,0,0]),{name:v[0]});if(!p.symboly.length){p.obraz.rozmerprvku=k;form2.zmenarozmeruobrazu();}p.symboly.push(s);selected=new Set([p.symboly.length-1]);}
 else{const id={pro:63,obr:58,kon:54,evo:55,gen:56,hod:57}[type];if(!await message(id,'confirmation',1))return;
 if(type==='pro'){p=new TProjekt();p.names=Array.from({length:6},(_,i)=>text(i<2?3:i<4?1:2));p.datumvytvoreni=p.datumzmeny=now();selected.clear();form2.zmenarozmeruobrazu();setTab(0);}
 if(type==='obr'){const v=await newSettings(false);if(!v)return;const symmetry=p.obraz.symetrie;p.obraz=new TObraz(...v.map(s=>Number(s.replace('$','0x'))));resetRenderingRegion(symmetry);p.names[1]=text(3);form2.zmenarozmeruobrazu();}
 if(type==='kon'){p.konstrukce=new TKonstrukce();p.grammar='';p.names[2]=text(1);}if(type==='evo'){p.evokace=new TEvokace();p.names[3]=text(1);}if(type==='gen'){p.generovani=new TGenerovani();p.names[4]=text(2);}if(type==='hod'){p.hodnoceni=new THodnoceni();p.functionText='';p.names[5]=text(2);}}
 update();if(type==='pro'||type==='hod')resultsWindow?.refresh();if(type==='pro'||type==='obr'){form2.vykreslitobraz();draw();}if(type==='pro')showPicture();dirty=type!=='pro';}
async function deleteSymbols(){if(!selected.size||thread||!await message(62,'confirmation',1))return;for(const i of [...selected].sort((a,b)=>b-a)){p.symboly.splice(i,1);p.evokace.zrusitpreferenci(i);for(let x=0;x<p.obraz.rozmermatice;x++)for(let y=0;y<p.obraz.rozmermatice;y++){const q=p.obraz.obsazeni(x,y);if(q?.index===i)p.obraz.odebratprvek(x,y);else if(q&&q.index>i)q.index--;}}selected.clear();changed();update();form2.vykreslitpozadiobrazu();draw();}
function testSyntax(){const k=p.konstrukce;k.text.clear();const lines=p.grammar.replace(/\r/g,'').split('\n');if(!p.grammar)lines.length=0;for(const l of lines)k.pridatpravidlo(l.toLowerCase());let x=0,y=0,code=k.syntaktickaanalyza(ref(()=>x,v=>x=v),ref(()=>y,v=>y=v));caption('Label42',code<0?text(112):text(code));if(code>=0){const at=lines.slice(0,y).reduce((n,s)=>n+s.length+1,0)+x;$('RichEdit1').focus();$('RichEdit1').setSelectionRange(at,at+1);}return code<0;}
async function execute(action){if(thread)return;if(action!==2&&!testSyntax()){await message(111);return;}if(action===3){let x=0,code=p.hodnoceni.syntaktickaanalyzafunkce((p.functionText||'').toLowerCase().trim(),ref(()=>x,v=>x=v));if(code>=0){await message(code);$('Edit5').focus();$('Edit5').setSelectionRange(x,x+1);return;}}
 let drawRequested=false;thread=new TVirtualThread(p,{koefztmavnuti:0.2,status:s=>caption('StatusBar',s),draw:coords=>{if(coords)for(let i=0;i<8;i+=2)if(coords[i]>=0)form2.vykreslitprvkyobrazu(coords[i],coords[i+1]);drawRequested=true;},clear:()=>{form2.vykreslitpozadiobrazu();drawRequested=true;}});const current=thread,iterator=current.Execute(action),disabled=new Map();document.querySelectorAll('#client input,#client select,#client textarea,#client button').forEach(e=>{let pane=false;for(let parent=e.parentElement;parent;parent=parent.parentElement)if(parent.className.split(' ').includes('pane')||parent.id==='ListView1')pane=true;if(!pane&&!['Button12','Button13','Button14','Button2'].includes(e.id))return;disabled.set(e,e.disabled);e.disabled=true;});enable(action===1?'Button37':'Button4',true);
 await new Promise(resolve=>{const pump=()=>{try{const end=performance.now()+12;let result;do{result=iterator.next();}while(!result.done&&performance.now()<end);if(drawRequested&&!$('pictureWindow').hidden){draw();drawRequested=false;}if(result.done)resolve();else setTimeout(pump,0);}catch(e){current.chyba=true;current.hlaska=33;resolve();}};setTimeout(pump,0);});
 for(const [e,d] of disabled)e.disabled=d;thread=null;changed();if(action===2&&p.hodnoceni.algvysl===0){p.hodnoceni.nazvysymb.clear();for(const s of p.symboly)p.hodnoceni.nazvysymb.push_back(s.name);}nastavitgenerovani();nastavithodnoceni();resultsWindow?.refresh();caption('StatusBar','');if(current.chyba)await message(current.hlaska<0?33:current.hlaska);if(action>1)results();if(action!==2){if(!(action===1&&(p.generovani.nastaveni&4)))form2.prekreslit=3;showPicture();}}
function results(){
 if(!resultsWindow){
   resultsWindow=createResultsWindow($('modals'),{project:()=>p,text,download:(name,b)=>saveFile('txt',name,b),changed});
   resultsWindow.refresh();
 }
 resultsWindow.show();
}
function bind(id,fn,event='click'){$(id).addEventListener(event,safe(fn));}
for(const [type,ids] of Object.entries({pro:[27,28,30],sym:[31,32,33],obr:[5,9,10],kon:[15,16,17],evo:[18,19,20],gen:[21,22,23],hod:[24,25,26]})){bind('Button'+ids[0],()=>newType(type));bind('Button'+ids[1],()=>openType(type));bind('Button'+ids[2],()=>saveType(type));}
bind('Button35',deleteSymbols);bind('Button1',testSyntax);bind('Button6',()=>execute(1));bind('Button7',()=>execute(2));bind('Button8',()=>execute(3));bind('Button37',()=>thread?.terminate());bind('Button4',()=>thread?.terminate());bind('Button38',results);bind('Button11',showPicture);bind('Button12',()=>saveFile('bmp',p.names[1],files.writeBMP(form2.exportImage())));bind('Button13',async()=>{if(p.obraz.rozmerprvku<=3){await message(102);return;}form2.prepnutirastru();draw();});bind('Button14',async()=>{if(p.obraz.rozmerprvku*p.obraz.rozmermatice<=10){await message(101);return;}form2.prepnutiossymetrie();draw();});bind('Button2',async()=>{if(await message(60,'confirmation',1)){p.obraz.smazatvse();changed();form2.vykreslitpozadiobrazu();draw();}});bind('hidePicture',()=>{$('pictureWindow').hidden=true;});
bind('Button34',async()=>{thread?.terminate();if(dirty){const result=await message(100,'confirmation',2);if(result===null)return;if(result)await saveType('pro');}resultsWindow?.close();$('mainWindow').hidden=true;$('pictureWindow').hidden=true;});
bind('Button39',()=>showArthurHelp(lang));
for(const [id,key] of [['Edit1','autor'],['Edit2','nazev'],['RichEdit3','popis'],['RichEdit1','grammar'],['Edit5','functionText']])bind(id,()=>{p[key]=$(id).value;if(key==='grammar'){p.konstrukce.smazatvse();caption('Label42','');}changed();},'input');
for(let i=3;i<=8;i++)bind('TrackBar'+i,()=>{const n=i<6?i-3:i-6;if(i<6){const s=sym();if(!s)return;s.barva[n]=value('TrackBar'+i);if(s.typ===0){Object.assign(s,monochrome(s.width,files.hsl2rgb(p,s.barva)));s.bmp=null;form2.prekreslit|=1;preview('Image1',s);edgePreview();}symbolList();}else{p.obraz.barvapozadi[n]=value('TrackBar'+i);form2.prekreslit|=2;blit($('Image3'),monochrome(50,files.hsl2rgb(p,p.obraz.barvapozadi)));$('Image3').style.height='25px';}hslLabels();changed();},'input');
for(let i=1;i<=6;i++)bind('CheckBox'+i,()=>{const s=sym();if(s){if(check('CheckBox'+i))s.symetrie|=1<<(i-1);else s.symetrie&=~(1<<(i-1));changed();}},'change');
bind('ComboBox1',edgePreview,'change');bind('ComboBox13',()=>{const s=sym();if(s){s.hrany[index('ComboBox1')]=index('ComboBox13');changed();}},'change');
bind('Image4',()=>{const s=sym();if(!s||s.typ!==1){if(!s)throw Error('Access violation.');return;}let input;return dialog('Color',body=>{input=el('input',{type:'color'},body);input.value='#'+files.hsl2rgb(p,s.barvyhran[index('ComboBox1')]).map(n=>n.toString(16).padStart(2,'0')).join('');},[[text(184),true],[text(187),false]]).then(ok=>{if(ok){files.zmenabarvyhrany(p,s,index('ComboBox1'),[1,3,5].map(i=>parseInt(input.value.slice(i,i+2),16)));setValue('TrackBar5',s.barva[2]);hslLabels();edgePreview();symbolList();changed();}});});
$('Image1').addEventListener('contextmenu',e=>e.preventDefault());let oldx=0,oldy=0;
bind('Image1',e=>{const s=sym();if(!s)throw Error('Access violation.');if(e.button===2){oldx=e.offsetX;oldy=e.offsetY;}else if(e.button===0&&s.typ===1){const x=e.offsetX-imagex,y=e.offsetY-imagey,off=(y*s.width+x)*4;files.zmenabarvyhrany(p,s,index('ComboBox1'),[...s.pixels.slice(off,off+3)]);setValue('TrackBar5',s.barva[2]);hslLabels();edgePreview();symbolList();changed();}},'mousedown');bind('Image1',e=>{if(!(e.buttons&2)||!sym())return;const limit=Math.min(0,50-sym().width);imagex=Math.max(limit,Math.min(0,imagex+e.offsetX-oldx));imagey=Math.max(limit,Math.min(0,imagey+e.offsetY-oldy));oldx=e.offsetX;oldy=e.offsetY;preview('Image1',sym());},'mousemove');
bind('ComboBox4',()=>{if(form2.osysymetrie)form2.vykreslitosy();p.obraz.symetrie=index('ComboBox4')&255;p.generovani.kde=0;zmenasymetrieobrazu();if(form2.osysymetrie)form2.vykreslitosy();draw();changed();},'change');bind('ComboBox5',()=>{p.obraz.typsymetrie=index('ComboBox5')&255;changed();},'change');bind('ComboBox6',()=>{p.obraz.akcesymetrie=index('ComboBox6')&255;changed();},'change');bind('ComboBox10',manualPreview,'change');bind('ComboBox11',manualPreview,'change');
for(const [i,key] of [[10,'jas'],[11,'kontrast'],[12,'barevnost']])bind('TrackBar'+i,()=>{p.evokace[key]=value('TrackBar'+i);caption('Label'+({10:50,11:51,12:52}[i]),value('TrackBar'+i)+' %');changed();},'input');bind('TrackBar9',()=>{if(selected.size)p.evokace.nastavitpreferenci(selected.values().next().value,value('TrackBar9'));caption('Label53',value('TrackBar9')+' %');symbolList();changed();},'input');bind('Button3',async()=>{if(await message(59,'confirmation',1)){p.evokace.smazatpreference();nastavitevokaci();symbolList();changed();}});
['ComboBox8','ComboBox9','ComboBox12','ComboBox14'].forEach((id,k)=>bind(id,()=>{const old=p.evokace.priority[k],n=index(id)&255,i=p.evokace.priority.indexOf(n);if(i>=0){p.evokace.priority[i]=old;p.evokace.priority[k]=n;}['ComboBox8','ComboBox9','ComboBox12','ComboBox14'].forEach((id,j)=>setIndex(id,p.evokace.priority[j]));changed();},'change'));
for(const [i,bit] of [[8,1],[7,2],[10,4],[9,8]])bind('CheckBox'+i,()=>{p.generovani.nastaveni=check('CheckBox'+i)?p.generovani.nastaveni|bit:p.generovani.nastaveni&~bit;changed();},'change');bind('ComboBox2',()=>{p.generovani.kde=index('ComboBox2')&255;changed();},'change');
for(const [id,obj,key] of [['CSpinEdit2','generovani','pocetiteraci'],['CSpinEdit3','hodnoceni','pocethledani']])bind(id,()=>{const raw=$(id).value;if(/^-?\d+$/.test(raw))p[obj][key]=Number(raw)|0;else setValue(id,p[obj][key]);changed();},'input');
bind('ComboBox15',()=>{p.hodnoceni.alg=index('ComboBox15')&255;changed();},'change');bind('ComboBox16',()=>{p.hodnoceni.shodasymbolu=index('ComboBox16')&255;changed();},'change');bind('ComboBox7',()=>{if(index('ComboBox7')<0)throw Error('Access violation.');setValue('TrackBar13',p.hodnoceni.shodabarev[index('ComboBox7')]);caption('Label67','+/- '+value('TrackBar13')+' %');},'change');bind('TrackBar13',()=>{p.hodnoceni.shodabarev[index('ComboBox7')]=value('TrackBar13');caption('Label67','+/- '+value('TrackBar13')+' %');changed();},'input');
$('picture').oncontextmenu=e=>e.preventDefault();bind('picture',e=>{if(thread)return;const x=Math.trunc(e.offsetX/p.obraz.rozmerprvku),y=Math.trunc(e.offsetY/p.obraz.rozmerprvku);if(e.button===0&&selected.size){const coords=Array(8).fill(-1);p.ulozitprvekobrazu(selected.values().next().value,x,y,index('ComboBox10'),index('ComboBox11'),index('ComboBox3')>0,0,0,0,coords);changed();for(let i=0;i<8;i+=2)if(coords[i]>=0)form2.vykreslitprvkyobrazu(coords[i],coords[i+1]);draw();}else if(e.button===2){p.obraz.odebratprvek(x,y);changed();form2.vykreslitpozadiobrazu(x,y);draw();}},'mousedown');bind('ListView1',e=>{if(active===1&&e.key==='Delete')return deleteSymbols();},'keydown');bind('language',()=>language($('language').value),'change');
window.addEventListener('keydown',e=>{if(e.key==='F1'){e.preventDefault();$('Button39').click();}});window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue='';}});
await language('en');p=new TProjekt();p.names=Array.from({length:6},(_,i)=>text(i<2?3:i<4?1:2));p.datumvytvoreni=p.datumzmeny=now();form2=new TForm2(()=>p);update();setTab(0);
// A read-only handle allows the verification script to inspect the translated model.
window.Arthur={get projekt(){return p;},get thread(){return thread;},get selected(){return [...selected];}};
if(typeof ResizeObserver!=='undefined')new ResizeObserver(([entry])=>{
 const w=entry.contentRect.width,h=entry.contentRect.height-23,client=$('client'),pageWidth=w>=632?w-15:617;
 client.style.width=w+'px';client.style.height=h+'px';$('PageControl1').style.width=pageWidth+'px';$('ListView1').style.width=pageWidth+'px';$('ListView1').style.height=(h>=453?h-393:60)+'px';$('RichEdit1').style.width=pageWidth-40+'px';$('RichEdit3').style.width=pageWidth-128+'px';$('StatusBar').style.top=h-20+'px';$('StatusBar').style.width=w+'px';
}).observe($('mainWindow'));
