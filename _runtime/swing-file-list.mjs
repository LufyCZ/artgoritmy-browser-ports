export function swingFileList(list,{
  onSelect,onApprove,onParent,retainTypeAhead=false,retainTypeAheadOnNavigation=false,renderOption,rowsPerColumn=0,tableNavigation=false
}) {
  let entries=[],options=[],selected=-1,lead=0;
  let typed='',prefix='',lastTyped=0;
  const resetSearch=()=>{typed=prefix='';lastTyped=0;};
  list.tabIndex=0;
  list.setAttribute('role','listbox');

  const select=(index,notify=true)=>{
    const option=options[index];
    if(!option)return;
    options[selected]?.setAttribute('aria-selected','false');
    selected=lead=index;
    option.setAttribute('aria-selected','true');
    list.setAttribute('aria-activedescendant',option.id);
    if(rowsPerColumn){
      const width=option.offsetWidth,left=Math.floor(index/rowsPerColumn)*width;
      if(left<list.scrollLeft)list.scrollLeft=left;
      else if(width&&left+width>list.scrollLeft+list.clientWidth)
        list.scrollLeft=Math.ceil((left+width-list.clientWidth)/width)*width;
    }else option.scrollIntoView({block:'nearest'});
    if(notify)onSelect(entries[index]);
  };
  const page=direction=>{
    if(!rowsPerColumn){
      const height=options[0]?.offsetHeight;
      if(!height)return;
      // JTable finds the row a viewport away from the top of the selected cell.
      const row=lead+Math.floor(direction*list.clientHeight/height);
      select(Math.max(0,Math.min(row,options.length-1)));
      return;
    }
    const width=options[0]?.offsetWidth;
    if(!width)return;
    const row=lead%rowsPerColumn,lastColumn=Math.floor((entries.length-1)/rowsPerColumn);
    const columns=Math.max(1,Math.ceil(list.clientWidth/width));
    let column=Math.max(0,Math.min(lastColumn,Math.floor(lead/rowsPerColumn)+direction*columns));
    // Swing keeps the current row, including when the last column is short.
    if(column*rowsPerColumn+row>=entries.length)column--;
    select(column*rowsPerColumn+row);
  };
  const stepRow=direction=>{
    const index=lead+direction;
    select(rowsPerColumn&&entries.length!==1?index:Math.max(0,Math.min(index,entries.length-1)));
  };
  const actions={
    Enter:onApprove && (()=>onApprove(entries[selected])),
    Backspace:onParent,
    ArrowDown:()=>stepRow(1),
    ArrowUp:()=>stepRow(-1),
    Home:()=>{if(!tableNavigation)select(0);},
    End:()=>{if(!tableNavigation)select(entries.length-1);}
  };
  const wrappedActions={
    ArrowLeft:()=>select(lead-rowsPerColumn),
    ArrowRight:()=>select(lead+rowsPerColumn),
    PageUp:()=>page(-1),
    PageDown:()=>page(1)
  };
  list.addEventListener('keydown',event=>{
    if(event.metaKey||event.altKey||event.isComposing)return;
    const key=event.key;
    if(event.ctrlKey){
      if(tableNavigation&&!event.shiftKey&&(key==='Home'||key==='End')){
        event.preventDefault();
        if(!retainTypeAheadOnNavigation)resetSearch();
        select(key==='Home'?0:entries.length-1);
      }
      return;
    }
    const usesPageActions=rowsPerColumn||tableNavigation&&(key==='PageUp'||key==='PageDown');
    const action=Object.hasOwn(actions,key)?actions[key]:
      usesPageActions&&Object.hasOwn(wrappedActions,key)&&wrappedActions[key];
    if(action){
      event.preventDefault();
      if(!retainTypeAheadOnNavigation&&(!retainTypeAhead||(key!=='Enter'&&key!=='Backspace')))resetSearch();
      action();
      return;
    }
    if(['ArrowLeft','ArrowRight','PageUp','PageDown',' '].includes(key)){
      event.preventDefault();
      if(!retainTypeAheadOnNavigation)resetSearch();
      return;
    }
    if(key.length!==1)return;
    const lower=key.toLowerCase(),now=performance.now();
    const fresh=!prefix||now-lastTyped>=1000;
    const seekNext=fresh||prefix===lower;
    typed=fresh?lower:typed+lower;
    if(!retainTypeAheadOnNavigation)prefix=seekNext?lower:prefix+lower;
    else if(fresh||!seekNext)prefix=typed;
    lastTyped=now;
    const start=lead+(seekNext?1:0);
    for(let offset=0;offset<entries.length;offset++){
      const index=(start+offset)%entries.length;
      if(entries[index].text.toLowerCase().startsWith(prefix)){select(index);break;}
    }
  });
  return {
    setRowsPerColumn(rows){
      rowsPerColumn=rows;
    },
    setTableNavigation(enabled){
      tableNavigation=enabled;
    },
    clearSelection(){
      options[selected]?.setAttribute('aria-selected','false');
      selected=-1;
      if(rowsPerColumn){lead=0;resetSearch();}
      list.removeAttribute('aria-activedescendant');
    },
    replace(items,selectedIndex=-1){
      entries=items;
      selected=-1;
      lead=0;
      if(!retainTypeAhead)resetSearch();
      list.removeAttribute('aria-activedescendant');
      options=items.map((entry,index)=>{
        const {text,className}=entry;
        const option=document.createElement('div');
        if(className)option.className=className;
        option.id=list.id+'-file-'+index;
        if(renderOption)renderOption(option,entry);
        else option.textContent=text;
        option.setAttribute('role','option');
        option.setAttribute('aria-selected','false');
        option.onclick=()=>{list.focus();select(index);};
        option.ondblclick=()=>{select(index);onApprove(entry);};
        return option;
      });
      list.replaceChildren(...options);
      select(selectedIndex,false);
    }
  };
}
