import {encode} from './SDIMain.files.js';
const decimal = new Intl.NumberFormat().formatToParts(1.1).find(part => part.type === 'decimal').value;
function fmt(n, places = 4) {
 if (!Number.isFinite(n)) return String(n);
 if (Math.abs(n) >= 1e18) {
   // VCL FormatFloat falls back to general formatting above 18 integer digits.
   const [mantissa, exponent] = n.toExponential(14).split('e');
   return mantissa.replace(/\.?0+$/, '').replace('.', decimal) + 'E' + Number(exponent);
 }
 return n.toFixed(places).replace(/\.?0+$/, '').replace('.', decimal);
}

function readPositiveEdit(input, previous) {
 const raw = input.value.replace(/^[\x09-\x0d ]+|[\x09-\x0d ]+$/g, '');
 const number = decimal === '.' ? raw : raw.includes('.') ? '' : raw.replace(decimal, '.');
 if (/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d*)?$/i.test(number)) {
   const value = Number.parseFloat(number);
   if (Number.isFinite(value) && value > 0) return value;
 }
 input.value = fmt(previous,10);
 input.setSelectionRange(0,0);
 return previous;
}
export function informationRows(h,text){
 const j=h.vysledky.length,rows=Array.from({length:18+h.pocty[1]},()=>Array(7).fill(''));
 let k=0;for(let i=0;i<h.pocetprom;i++)if(h.promalg[i]===0){rows[1+k][0]=h.promorig[i]+' =';rows[1+k][1]=fmt(h.vysledky[j-h.promvysl[i]])+' '+h.promjedn[i];rows[1+k][2]=text(i+144);k++;}
 for(let i=0;i<7;i++)rows[16][i]=text(i+162);rows[17]=['i','n_i','P_i','H_i','U_i','A_i',"A'_i"];
 for(let i=0;i<h.pocty[1];i++){const k=2+(i<<1),v=h.pocty[k],s=h.pocty[k+1];let str=(i+1)+' ';
 if(((v>>24)&255)===255)str+=`hsl(${Math.trunc((v&255)*359/255)},${Math.trunc(((v>>8)&255)*100/255)},${Math.trunc(((v>>16)&255)*100/255)}) `;
 else str+=(h.nazvysymb[v]||'')+' ('+(v+1)+'.) ';
 str+='['+'n-|+'[s&255]+'n><v'[(s>>8)&255]+'n!/\\'[(s>>16)&255]+((s>>24)&255)+']';rows[18+i][0]=str;
 for(let a=0;a<6;a++)rows[18+i][a+1]=a===4?fmt(h.vysledky[a*h.pocty[1]+i]*100)+' %':fmt(h.vysledky[a*h.pocty[1]+i]);}
 return rows;
}
export function structureRows(h,text){
 const j=h.vysledky.length,rows=[];let m=0,n=0,l=0,T=0,O=0;const cell=(x,y,v)=>{rows[y]??=Array(8).fill('');rows[y][x]=v;};
 for(let ui=0;ui<h.pocty.length;ui+=2){const u=ui>>1,k=j-4*(h.pocty.length>>1)+4*u,v=Math.abs(h.pocty[ui+1]);if(h.pocty[ui+1]>0){let str=`(${h.pocty[ui]},${h.pocty[ui]}) =`;cell(0,4+l,(u+1)+'. '+text(5));let y=0;for(let x=0;x<h.pocetprom;x++)if(h.promalg[x]===1){cell(y*2,5+l,h.promorig[x]+str);cell(y*2+1,5+l,fmt(h.vysledky[k-4+y]));y++;}
 for(let i=0;i<v*v;i++){str=`[${Math.trunc(i/v)+1},${i%v+1}] =`;let y=0;for(let x=0;x<h.pocetprom;x++)if(h.promalg[x]===1){cell(y*2,7+l+i,h.promorig[x]+str);cell(y*2+1,7+l+i,fmt(h.vysledky[n+i*4+y]));y++;}}
 l+=v*v+4;T+=h.vysledky[k-4];O+=h.vysledky[k-3];m++;}n+=v*v*4;}
 if(!m)return [[''],['']];
 T/=m;O/=m;let y=0;for(let x=0;x<h.pocetprom;x++)if(h.promalg[x]===1){cell(y*2,1,text(x+144));cell(y*2,2,h.promorig[x]+' =');y++;}const vals=[T,O,T*O,T*(9-O)];for(let y=0;y<4;y++)cell(y*2+1,2,fmt(vals[y]));
 return Array.from({length:rows.length},(_,i)=>rows[i]||Array(8).fill(''));
}
export function searchRows(h,text){
 const rows=Array.from({length:6},()=>Array(3).fill('')),metrics=[];
 rows[1]=[text(16),h.textfunkce,''];rows[2]=[text(27),fmt(h.vysledky.at(-1)),''];
 rows[4]=[text(18),String(h.pocty[0]),''];rows[5]=[text(53),String(h.pocty[1]),''];
 for(let ui=2;ui<h.pocty.length;ui++)for(let k=0;k<h.pocetprom;k++)if(h.promalg[k]===h.pocty[ui])
   metrics.push([h.promorig[k]+' =',fmt(h.vysledky[k])+' '+h.promjedn[k],text(k+144)]);
 if(metrics.length)rows.push(['','',''],...metrics);
 return rows;
}
export function aktualizacevstupu(h){const v=h.vysledky,j=v.length;if(h.algvysl===0){v[j-7]=v[j-4]/h.t_ref;v[j-13]=v[j-4]/h.c_M;v[j-14]=v[j-13]===0?1e16:h.t_ref/v[j-13];v[j-11]=h.c_M;v[j-12]=h.t_ref;}}
function fillResults(body,{project,text,download,changed}){
 const initial=project().hodnoceni;
 let table,rows,widths=[];
 const make=(tag,parent,props={})=>{const e=document.createElement(tag);Object.assign(e,props);parent.append(e);return e;};
 const recalc=()=>{
   const h=project().hodnoceni;
   switch(h.algvysl){
     case 0: rows=informationRows(h,text); break;
     case 1: rows=structureRows(h,text); break;
     case 100: rows=searchRows(h,text); break;
     default: rows=[[''],['']];
   }
   table.replaceChildren();
   const columnCount=rows[0].length;
   widths=Array(columnCount).fill(h.algvysl===1&&columnCount>1?96:144);
   const group=make('colgroup',table), columns=widths.map(()=>make('col',group));
   const resize=()=>{
     table.style.width=widths.reduce((sum,width)=>sum+width,0)+'px';
     columns.forEach((column,index)=>{column.style.width=widths[index]+'px';});
   };
   for(const [y,row] of rows.entries()){
     const tr=make('tr',table);
     for(const [x,textContent] of row.entries()){
       const td=make('td',tr,{textContent});
       td.style.minWidth='0';
       td.style.maxWidth='none';
       if(y!==0)continue;
       td.style.cursor='col-resize';
       td.onmousedown=event=>{
         if(event.button!==0)return;
         event.preventDefault();
         const start=event.clientX, width=widths[x];
         const move=event=>{widths[x]=Math.max(0,width+event.clientX-start);resize();};
         const up=()=>{
           globalThis.window.removeEventListener('mousemove',move);
           globalThis.window.removeEventListener('mouseup',up);
         };
         globalThis.window.addEventListener('mousemove',move);
         globalThis.window.addEventListener('mouseup',up);
       };
     }
   }
   resize();
 };
 const bar=make('div',body,{className:'resultsControls'});
 const inputs=make('div',bar,{className:'informationSettings'});make('div',inputs,{textContent:text(178)});
 for(const [label,key,unit] of [['c_M','c_M','b/s'],['t_ref','t_ref','s']]){const row=make('label',inputs);make('span',row,{textContent:label+' = '});const e=make('input',row,{type:'text',maxLength:10,value:fmt(initial[key],10),disabled:initial.algvysl!==0});make('span',row,{textContent:' '+unit+' '});e.oninput=()=>{const h=project().hodnoceni;h[key]=readPositiveEdit(e,h[key]);aktualizacevstupu(h);changed();};}
 const levels=make('div',bar,{className:'levels'});make('span',levels,{textContent:text(179)});
 if(initial.algvysl===1){
   const list=make('div',levels,{className:'patternLevels'});
   list.setAttribute('role','group');
   list.setAttribute('aria-label',text(179));
   const checks=[];
   for(let pos=0;pos<initial.pocty.length;pos+=2){
     const index=pos/2, count=initial.pocty[pos+1], size=initial.pocty[pos];
     const row=make('div',list);
     const cb=make('input',row,{type:'checkbox',checked:count>0,tabIndex:index===0?0:-1});
     const label=`${index+1}. ${count*count} ${text(4)} ${size}x${size}`;
     cb.setAttribute('aria-label',label);
     make('span',row,{textContent:label}).onclick=()=>cb.focus();
     checks.push(cb);
     cb.onfocus=()=>checks.forEach(check=>{check.tabIndex=check===cb?0:-1;});
     cb.onchange=()=>{
       const counts=project().hodnoceni.pocty;
       counts[pos+1]=(cb.checked?1:-1)*Math.abs(counts[pos+1]);
     };
     cb.onkeydown=event=>{
       if(event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return;
       const next={ArrowUp:Math.max(0,index-1),ArrowDown:Math.min(checks.length-1,index+1),Home:0,End:checks.length-1};
       if(!Object.hasOwn(next,event.key))return;
       event.preventDefault();
       checks[next[event.key]].focus();
     };
   }
 }
 const actions=make('div',bar,{className:'resultActions'});make('div',actions,{textContent:text(180)});const update=make('button',actions,{type:'button',textContent:text(181),disabled:![0,1].includes(initial.algvysl)});update.onclick=recalc;
 const save=make('button',actions,{type:'button',textContent:text(182),disabled:![0,1,100].includes(initial.algvysl)});save.onclick=()=>{const content=rows.map(row=>row.map((s,i)=>{const n=Math.trunc(widths[i]/8);return (String(s)+' '.repeat(n)).slice(0,n);}).join('')).join('\r\n')+'\r\n';download(project().names[0],encode(content));};const area=make('div',body,{className:'tableArea'});table=make('table',area);recalc();
}

export function createResultsWindow(container, options) {
 const {text}=options;
 const window=document.createElement('dialog');
 window.className='dialog results';
 const title=document.createElement('div'), body=document.createElement('div');
 title.className='title';
 body.className='body';
 const footer=document.createElement('footer'), close=document.createElement('button');
 close.type='button';
 close.onclick=()=>window.close();
 footer.append(close);
 window.append(title,body,footer);
 container.append(window);
 return {
   refresh(){
     title.textContent=text(9);
     window.setAttribute('aria-label',title.textContent);
     close.textContent=text(184);
     body.replaceChildren();
     fillResults(body,options);
   },
   show(){if(!window.open)window.show();},
   close(){if(window.open)window.close();}
 };
}
