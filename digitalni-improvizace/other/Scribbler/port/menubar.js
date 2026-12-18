export function bindSwingMenuBar(bar,isActive){
    const menus=Array.from(bar.querySelectorAll('details'));
    const summary=menu=>menu.querySelector('summary');
    const items=menu=>Array.from(menu.querySelectorAll('.menu button:not(:disabled)'));
    const current=()=>menus.find(menu=>menu.open);
    const wrap=(i,n)=>(i%n+n)%n;
    let previousFocus=null, pressedPointer=null;

    function select(menu,first=false){
        if(!current())previousFocus=document.activeElement;
        for(const candidate of menus)candidate.open=candidate===menu;
        (first?items(menu)[0]??summary(menu):summary(menu)).focus({preventScroll:true});
    }
    function close(restore=true){
        if(!current())return;
        const focus=document.activeElement;
        for(const menu of menus)menu.open=false;
        if(bar.contains(focus)){
            if(restore&&previousFocus?.isConnected&&previousFocus!==document.body&&!bar.contains(previousFocus)){
                previousFocus.focus({preventScroll:true});
            }else focus.blur();
        }
        previousFocus=null;
    }

    function toggle(menu){
        if(menu.open)close();
        else select(menu);
    }

    for(const menu of menus){
        const heading=summary(menu);
        heading.addEventListener('click',event=>{
            event.preventDefault();
            if(event.pointerType!=='mouse')toggle(menu);
        });
    }
    bar.addEventListener('pointerdown',event=>{
        if(event.pointerType!=='mouse'||!event.isPrimary||event.button!==0||!isActive())return;
        const heading=event.target.closest('summary');
        if(!heading&&!event.target.closest('.menu button'))return;
        pressedPointer=event.pointerId;
        event.preventDefault();
        if(heading)toggle(heading.parentElement);
    });
    document.addEventListener('pointerup',event=>{
        if(pressedPointer!==event.pointerId||event.button!==0)return;
        pressedPointer=null;
        if(!current()||!isActive())return;
        if(!bar.contains(event.target))close();
        else {
            const item=event.target.closest('.menu button');
            if(item?.closest('details').open&&!item.disabled)item.click();
        }
    });
    document.addEventListener('pointercancel',event=>{
        if(pressedPointer!==event.pointerId)return;
        pressedPointer=null;
        close();
    });
    bar.addEventListener('click',event=>{
        // The mouse release already ran the command, including after a drag.
        if(event.pointerType==='mouse'&&event.target.closest('.menu button'))event.stopImmediatePropagation();
    },true);
    bar.addEventListener('pointerover',event=>{
        const target=event.target;
        const menu=target.closest('details');
        if(!menu)return;
        if(target.closest('summary')&&current()&&current()!==menu)select(menu);
        const item=target.closest('.menu button');
        if(item&&menu.open&&!item.disabled)item.focus({preventScroll:true});
    });
    document.addEventListener('pointerdown',event=>{
        if(!bar.contains(event.target))close(false);
    });
    document.addEventListener('focusin',event=>{
        if(!bar.contains(event.target))close(false);
    });
    document.addEventListener('keydown',event=>{
        if(event.defaultPrevented||!isActive())return;
        const key=event.key;
        if(event.altKey&&!event.ctrlKey&&!event.metaKey){
            const menu=menus.find(item=>summary(item).accessKey.toLowerCase()===key.toLowerCase()&&key.length===1);
            if(menu){
                event.preventDefault();
                select(menu,true);
            }
            return;
        }
        if(event.altKey||event.metaKey||event.shiftKey||(event.ctrlKey&&key!=='Enter'))return;
        const opened=current();
        if(key==='F10'){
            event.preventDefault();
            select(menus[0]);
            return;
        }
        if(!opened)return;
        const choices=items(opened);
        const i=choices.indexOf(document.activeElement);
        if(key==='Escape')close();
        else if(key==='ArrowLeft'||key==='ArrowRight'){
            const index=menus.indexOf(opened)+(key==='ArrowRight'?1:-1);
            select(menus[wrap(index,menus.length)]);
        }else if(key==='ArrowDown'||key==='ArrowUp'){
            if(choices.length){
                const down=key==='ArrowDown',j=i<0?(down?0:choices.length-1):wrap(i+(down?1:-1),choices.length);
                choices[j].focus({preventScroll:true});
            }
        }else if(key==='Enter'||key===' '){
            if(i!==-1)choices[i].click();
        }else if(key!=='Home'&&key!=='End')return;
        event.preventDefault();
    });
    return {close};
}
