import {dialog,el} from './ui.mjs';

let data,open;

function alignTabs(container){
  const rows=[...container.querySelectorAll('.help-tab-row')];
  if(!rows.length)return;
  const measure=el('div',{class:'help-tab-measure','aria-hidden':'true',inert:''});
  const columns=rows.map(row=>{
    const cells=[...row.children].slice(0,-1).map(cell=>{
      const sample=cell.cloneNode(true);
      measure.append(sample);
      return sample;
    });
    return {row,cells};
  });
  container.append(measure);
  const widths=columns.map(({row,cells})=>{
    let start=Number(row.dataset.tabStart);
    const stops=row.dataset.tabStops.split(' ').map(Number);
    return cells.map(cell=>{
      const width=cell.getBoundingClientRect().width;
      const textEnd=start+(width?Math.ceil(width*15)+60:0);
      const next=stops.find(stop=>stop>textEnd)??(Math.floor(textEnd/720)+1)*720;
      const col=(next-start)/15;
      start=next;
      return col+'px';
    });
  });
  measure.remove();
  rows.forEach((row,i)=>row.style.gridTemplateColumns=[...widths[i],'minmax(0,1fr)'].join(' '));
}

export async function showHelp(){
  const manual=await (data??=fetch(new URL('help-layout.json',import.meta.url)).then(response=>{
    if(!response.ok)throw new Error('Cannot open EFX Help');
    return response.json();
  }).catch(error=>{data=null;throw error;}));
  if(open){open.focus();return;}
  const previous=document.activeElement;
  const lifetime=new AbortController();
  const {signal}=lifetime;
  const view=dialog('EFX Help',850,550,false,()=>{
    lifetime.abort();
    open=null;
    if(previous?.isConnected)previous.focus({preventScroll:true});
  });
  const frame=view.box;
  frame.classList.add('help-window');
  frame.setAttribute('role','dialog');
  frame.setAttribute('aria-label','EFX Help');
  frame.style.left='24px';
  frame.style.top='24px';
  document.body.append(frame);
  view.body.style.width='min(850px, calc(100vw - 56px))';
  view.body.style.height='min(550px, calc(100vh - 80px))';
  const layout=el('div',{class:'help-layout',lang:'cs'});
  const toolbar=el('nav',{class:'help-toolbar',lang:'en','aria-label':'Help navigation'});
  const summary=el('button',{type:'button'},'Summary');
  const index=el('button',{type:'button',disabled:'',title:'The archived manual has no keyword index'},'Index');
  const back=el('button',{type:'button'},'Back');
  toolbar.append(summary,index,back);
  const article=el('article',{class:'help-text',tabindex:'0','aria-label':'Help topic'});
  layout.append(toolbar,article);
  view.body.append(layout);

  const history=[];
  let topic,popup,opener;
  function dismissPopup(){
    opener?.setAttribute('aria-expanded','false');
    popup?.remove();
    popup=opener=null;
  }
  function display(next,scroll=0){
    dismissPopup();
    topic=next;
    article.dataset.helpTopic=next;
    article.innerHTML=manual.topics[next].html;
    alignTabs(article);
    article.scrollTop=scroll;
    back.disabled=history.length===0;
  }
  function jump(next){
    if(next===topic){dismissPopup();return;}
    history.push([topic,article.scrollTop]);
    display(next);
  }
  function showPopup(link,target){
    dismissPopup();
    opener=link;
    link.setAttribute('aria-expanded','true');
    popup=el('aside',{class:'help-popup',role:'dialog','aria-label':target.title,tabindex:'0'});
    popup.innerHTML=target.html;
    if(popup.childElementCount===1)popup.classList.add('short');
    layout.append(popup);
    alignTabs(popup);
    const region=layout.getBoundingClientRect(),anchor=link.getBoundingClientRect();
    const x=(anchor.left+anchor.right-popup.offsetWidth)/2-region.left;
    const y=anchor.top-region.top-20;
    popup.style.left=Math.max(0,Math.min(x,region.width-popup.offsetWidth))+'px';
    popup.style.top=Math.max(toolbar.offsetHeight,Math.min(y,region.height-popup.offsetHeight))+'px';
    popup.focus({preventScroll:true});
  }
  summary.onclick=()=>jump(manual.start);
  back.onclick=()=>{
    if(history.length)display(...history.pop());
    if(back.disabled)article.focus({preventScroll:true});
  };
  article.addEventListener('click',event=>{
    const link=event.target.closest('a[data-help-topic]');
    if(!link)return;
    event.preventDefault();
    const {helpTopic,helpMode}=link.dataset;
    if(helpMode==='popup')showPopup(link,manual.topics[helpTopic]);
    else{jump(helpTopic);article.focus({preventScroll:true});}
  });
  document.addEventListener('pointerdown',event=>{
    if(popup&&!popup.contains(event.target)&&!opener.contains(event.target))dismissPopup();
  },{signal,capture:true});
  frame.addEventListener('keydown',event=>{
    if(event.key!=='Escape')return;
    event.preventDefault();
    event.stopPropagation();
    view.close();
  });
  open=article;
  display(manual.start);
  article.focus({preventScroll:true});
}
