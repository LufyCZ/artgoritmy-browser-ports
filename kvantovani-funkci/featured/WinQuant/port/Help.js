const topicURL=new URL('./help-data/topics.json',import.meta.url);
let pending;
const data=()=>pending??=fetch(topicURL).then(response=>{
    if(!response.ok)throw new Error('Cannot open help file WinQuant.hlp');
    return response.json();
}).catch(error=>{pending=undefined;throw error;});
const node=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text});
function button(label,action){
    return Object.assign(node('button',label),{type:'button',onclick:action});
}

export class WinQuantHelp {
    async open(context){
        const model=await data();
        if(this.dialog?.open){
            this.goto?.(model.contexts[context]??model.home);
            return;
        }

        const dialog=node('dialog'),title=node('div','WinQUANT Help'),toolbar=node('nav');
        const article=node('article'),panel=node('section'),footer=node('div');
        this.dialog=dialog;
        dialog.className='window winquant-help';
        dialog.setAttribute('aria-label','WinQUANT Help');
        title.className='titlebar';
        toolbar.className='help-toolbar';
        toolbar.setAttribute('aria-label','Help navigation');
        article.className='help-content';
        article.lang='cs';
        article.tabIndex=0;
        panel.className='help-picker';
        panel.hidden=true;
        footer.className='dialog-buttons';
        let current,history=[];
        const destination=id=>model.anchors[id]??id;
        const showTopic=id=>{
            current=id;
            const topic=model.topics[destination(id)];
            article.innerHTML=topic.html;
            article.setAttribute('aria-label',topic.title);
            article.hidden=false;
            panel.hidden=true;
            const anchor=article.querySelector('#help-'+CSS.escape(id));
            article.scrollTop=anchor?article.scrollTop+anchor.getBoundingClientRect().top-article.getBoundingClientRect().top:0;
            back.disabled=!history.length;
            previous.disabled=!topic.prev;
            next.disabled=!topic.next;
        };
        const goto=id=>{
            if(current&&id!==current)history.push({id:current,scroll:article.scrollTop});
            showTopic(id);
            article.focus({preventScroll:true});
        };
        this.goto=goto;
        const showPanel=(label,content)=>{
            panel.setAttribute('aria-label',label);
            panel.replaceChildren(node('h2',label),...content);
            article.hidden=true;
            panel.hidden=false;
        };
        const closePanel=()=>{
            panel.hidden=true;
            article.hidden=false;
            article.focus({preventScroll:true});
        };
        const pickerButtons=confirm=>{
            const row=node('div');
            row.className='help-picker-actions';
            row.append(button('Open',confirm),button('Cancel',closePanel));
            return row;
        };
        const chooseTopics=(label,ids)=>{
            const results=node('ul');
            for(const id of ids){
                const row=node('li');
                row.append(button(model.topics[destination(id)].title,()=>goto(id)));
                results.append(row);
            }
            showPanel(label,[results,button('Cancel',closePanel)]);
            results.querySelector('button')?.focus();
        };
        const openIndex=()=>{
            const list=node('select'),filter=node('input');
            list.size=12;
            list.setAttribute('aria-label','Help keywords');
            filter.type='search';
            filter.setAttribute('aria-label','Filter help keywords');
            const update=()=>{
                const query=filter.value.trim().toLocaleLowerCase('cs');
                list.replaceChildren(...Object.keys(model.keywords).filter(term=>term.toLocaleLowerCase('cs').includes(query))
                    .map(term=>new Option(term)));
                if(list.length)list.selectedIndex=0;
            };
            const activate=()=>{
                const ids=model.keywords[list.value];
                if(ids?.length===1)goto(ids[0]);
                else if(ids?.length)chooseTopics(list.value,ids);
            };
            filter.oninput=update;
            list.ondblclick=activate;
            const enter=e=>{if(e.key==='Enter'){e.preventDefault();activate();}};
            filter.onkeydown=list.onkeydown=enter;
            showPanel('Index',[filter,list,pickerButtons(activate)]);
            update();
            filter.focus();
        };
        const openContents=()=>{
            const tree=node('ul');
            tree.className='help-toc';
            for(const {level,label,topic} of model.contents){
                const row=node('li');
                row.style.marginInlineStart=(level-1)*18+'px';
                if(topic)row.append(button(label,()=>goto(topic)));
                else row.append(node('strong',label));
                tree.append(row);
            }
            showPanel('Contents',[tree,button('Cancel',closePanel)]);
            tree.querySelector('button')?.focus();
        };
        const back=button('Back',()=>{
            const entry=history.pop();
            if(entry){
                showTopic(entry.id);
                article.scrollTop=entry.scroll;
                article.focus({preventScroll:true});
            }
        });
        const previous=button('Previous',()=>goto(model.topics[destination(current)].prev));
        const next=button('Next',()=>goto(model.topics[destination(current)].next));
        toolbar.append(button('Summary',()=>goto(model.home)),button('Contents',openContents),button('Index',openIndex),back,previous,next);
        article.addEventListener('click',e=>{
            const link=e.target.closest('[data-topic],[data-related]');
            if(!link)return;
            e.preventDefault();
            if(link.dataset.topic)goto(link.dataset.topic);
            else{
                const ids=model.associates[link.dataset.related]?.filter(id=>id!==destination(current));
                if(ids?.length)chooseTopics('Příbuzná témata',ids);
            }
        });
        footer.append(button('Close',()=>dialog.close()));
        dialog.addEventListener('cancel',e=>{
            if(!panel.hidden){e.preventDefault();closePanel();}
        });
        dialog.addEventListener('close',()=>{
            dialog.remove();
            if(this.dialog===dialog){
                this.dialog=null;
                this.goto=null;
            }
        },{once:true});
        dialog.append(title,toolbar,article,panel,footer);
        document.body.append(dialog);
        showTopic(model.contexts[context]??model.home);
        dialog.showModal();
        article.focus({preventScroll:true});
    }
}
