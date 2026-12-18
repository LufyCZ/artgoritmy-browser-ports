// Unit2: TForm2, recovered handlers 004d8de8–004d928a.
import {bindGridScrollbar} from './GridScrollbar.js';
import {bindSpinEdit} from './MainSpin.js';

export class TForm2 {
  constructor(pattern, selection) {
    this.cells=pattern.cells.slice();
    this.columns=pattern.columns; this.rows=pattern.rows;
    this.selection=selection;
  }
  DrawGrid1SelectCell(column,row) { this.selection.column=column; this.selection.row=row; }
  DrawGrid2SelectCell(column) {
    const {column:x,row:y}=this.selection;
    if(x<0 || x>=50 || y<0 || y>=50) throw Error('Access violation');
    this.cells[x*50+y]=column;
  }
  SpinEdit1Change(value) { this.columns=value; }
  SpinEdit2Change(value) { this.rows=value; }
  Button1Click(pattern) {
    for(let x=0;x<50;x++) for(let y=0;y<50;y++) if(x>=this.columns || y>=this.rows) this.cells[x*50+y]=0;
    pattern.cells.set(this.cells); pattern.columns=this.columns; pattern.rows=this.rows;
  }
}

export function showEditor(pattern, selection, icons, accepted, handleError) {
  const editor=new TForm2(pattern,selection), dialog=document.getElementById('Form2');
  const grid=document.getElementById('DrawGrid1'), palette=document.getElementById('DrawGrid2');
  const viewport=grid.parentElement, cellSize=37, scrollbarSize=17;
  const columns=document.getElementById('Form2SpinEdit1'), rows=document.getElementById('Form2SpinEdit2');
  const ok=document.getElementById('Form2Button1'), cancel=document.getElementById('Form2Button2');
  columns.value=editor.columns; rows.value=editor.rows;
  let gridColumn=0,gridRow=0,paletteColumn=0,visibleColumns=1,visibleRows=1;
  let wheelDelta=0;
  let selectedButton;
  let retainedFocusPhase=null;
  const focusGrid=()=>selectedButton?.focus({preventScroll:true});
  const horizontalBar=bindGridScrollbar(dialog.querySelector('[data-axis=horizontal]'),
    left=>setOrigin(left,Math.round(viewport.scrollTop/cellSize),true),focusGrid);
  const verticalBar=bindGridScrollbar(dialog.querySelector('[data-axis=vertical]'),
    top=>setOrigin(Math.round(viewport.scrollLeft/cellSize),top,true),focusGrid);
  dialog.addEventListener('close',()=>{horizontalBar.stop();verticalBar.stop();},{once:true});
  function image(id,grid=false) {
    if(!icons[id]) throw Error('Access violation');
    const img=document.createElement('img'); img.src=grid?icons[id].grid:icons[id].palette; img.alt=''; return img;
  }
  function markCell(x,y,focus=false) {
    for(const button of grid.children) {
      const selected=+button.dataset.x===x && +button.dataset.y===y;
      button.classList.toggle('selected',selected); button.tabIndex=selected?0:-1;
      button.setAttribute('aria-selected',String(selected));
      if(selected) selectedButton=button;
    }
    updateFocusPhase();
    if(focus)selectedButton?.focus({preventScroll:true});
  }
  function updateFocusPhase() {
    // The XOR focus dots use viewport coordinates even as the focused cell moves.
    const phase=(gridColumn+gridRow-Math.round(viewport.scrollLeft+viewport.scrollTop))&1;
    selectedButton?.classList.toggle('alternate-focus',retainedFocusPhase??(phase!==0));
  }
  function selectCell(x,y,focus=false) {
    retainedFocusPhase=null;
    gridColumn=x;gridRow=y;editor.DrawGrid1SelectCell(x,y);
    markCell(x,y,focus);
  }
  function selectedCellVisible() {
    const x=viewport.scrollLeft/cellSize, y=viewport.scrollTop/cellSize;
    return gridColumn>=x && gridColumn<x+visibleColumns && gridRow>=y && gridRow<y+visibleRows;
  }
  function setOrigin(left,top,fromScrollbar=false) {
    const phase=fromScrollbar && selectedCellVisible()?selectedButton?.classList.contains('alternate-focus'):null;
    viewport.scrollLeft=Math.max(0,Math.min(left,editor.columns-visibleColumns))*cellSize;
    viewport.scrollTop=Math.max(0,Math.min(top,editor.rows-visibleRows))*cellSize;
    // VCL scrolls the already painted focus pixels when the same cell stays visible.
    retainedFocusPhase=selectedCellVisible()?phase:null;
    syncViewport();
  }
  function syncViewport() {
    horizontalBar.update(Math.round(viewport.scrollLeft/cellSize),editor.columns,visibleColumns);
    verticalBar.update(Math.round(viewport.scrollTop/cellSize),editor.rows,visibleRows);
    updateFocusPhase();
  }
  const reveal=(cell,origin,count)=>Math.min(cell,Math.max(origin,cell-count+1));
  function pointerAxis(offset,available,scroll,step,count) {
    count=Math.max(1,count);
    const raw=Math.floor((offset+scroll)/step);
    const edge=offset<0||offset>=available||raw>=count;
    return {cell:offset<0?0:edge?count-1:Math.max(0,raw),edge};
  }
  function bindSelectionDrag(container,hitButton,position,current,select) {
    let pointer,repeat;
    const clearRepeat=()=>{clearInterval(repeat);repeat=undefined;};
    const stop=()=>{clearRepeat();pointer=undefined;};
    container.onpointerdown=event=>{
      event.preventDefault();
      const button=event.target.closest('button');
      if(event.button!==0||!button||!container.contains(button)){
        // The entire grid window takes focus, including space beyond its cells.
        if(event.button===0||event.button===2)container.querySelector('button[tabindex="0"]')?.focus({preventScroll:true});
        return;
      }
      pointer=event.pointerId;
      container.setPointerCapture(pointer);
      select(...hitButton(button));
    };
    container.onpointermove=event=>{
      if(event.pointerId!==pointer)return;
      if(event.pointerType==='mouse'&&!(event.buttons&1)){stop();return;}
      clearRepeat();
      const update=()=>{
        const target=position(event);
        const previous=current();
        const next=target.map(({cell,edge},i)=>edge?previous[i]+Math.sign(cell-previous[i]):cell);
        if(next.some((cell,i)=>cell!==previous[i]))select(...next);
        return target.some(({cell,edge},i)=>edge&&cell!==next[i]);
      };
      // The grid keeps moving through cells when a held pointer is past an edge.
      if(update())repeat=setInterval(()=>{if(!update())clearRepeat();},60);
    };
    const finish=event=>{if(event.pointerId===pointer)stop();};
    container.onpointerup=container.onpointercancel=container.onlostpointercapture=finish;
    container.onmouseup=event=>{if(event.button===0)stop();};
    container.oncontextmenu=event=>event.preventDefault();
    dialog.addEventListener('close',stop,{once:true});
  }
  function adjustViewport(left,top) {
    const width=viewport.offsetWidth-2*viewport.clientLeft;
    const height=viewport.offsetHeight-2*viewport.clientTop;
    const gridWidth=editor.columns*cellSize,gridHeight=editor.rows*cellSize;
    const horizontal=gridWidth>width||(gridHeight>height&&gridWidth>width-scrollbarSize);
    const vertical=gridHeight>height||(horizontal&&gridHeight>height-scrollbarSize);
    visibleColumns=Math.max(1,Math.floor((width-(vertical?scrollbarSize:0))/cellSize));
    visibleRows=Math.max(1,Math.floor((height-(horizontal?scrollbarSize:0))/cellSize));
    // Expose the last complete VCL cell without stretching the image grid.
    grid.style.paddingRight='0px'; grid.style.paddingBottom='0px';
    grid.style.paddingRight=`${horizontal?Math.max(0,viewport.clientWidth-visibleColumns*cellSize):0}px`;
    grid.style.paddingBottom=`${vertical?Math.max(0,viewport.clientHeight-visibleRows*cellSize):0}px`;
    setOrigin(left,top);
  }
  function drawGrid() {
    const left=Math.round(viewport.scrollLeft/cellSize),top=Math.round(viewport.scrollTop/cellSize);
    grid.replaceChildren();
    const gridColumns=Math.max(1,editor.columns),gridRows=Math.max(1,editor.rows);
    grid.style.gridTemplateColumns=`repeat(${gridColumns},37px)`;
    grid.setAttribute('aria-colcount',editor.columns); grid.setAttribute('aria-rowcount',editor.rows);
    // The original fixed array is 50×50; a larger typed grid dimension corrupts memory on access.
    if(editor.columns>50 || editor.rows>50) throw Error('Access violation');
    for(let y=0;y<gridRows;y++) for(let x=0;x<gridColumns;x++) {
      const button=document.createElement('button');
      button.setAttribute('role','gridcell');button.setAttribute('aria-label',`${x+1}, ${y+1}`);
      button.dataset.x=x;button.dataset.y=y;button.tabIndex=-1;
      const id=editor.cells[x*50+y];
      if(id!==0) button.append(image(id,true));
      button.onclick=event=>{if(!event.detail)selectGridCell(x,y);};
      grid.append(button);
    }
    // VCL clamps an out-of-bounds active cell and notifies the same
    // selection handler used by pointer and keyboard navigation.
    const column=Math.min(gridColumn,gridColumns-1);
    const row=Math.min(gridRow,gridRows-1);
    if(column!==gridColumn||row!==gridRow) selectCell(column,row);
    else markCell(column,row);
    if(dialog.open)adjustViewport(left,top);
  }
  function bindDimension(input,change) {
    const resize=value=>{
      try {change(value);drawGrid();} catch(error) {handleError(error);}
    };
    // EDIT publishes the remaining digits when it deletes selected text.
    // That intermediate extent can clamp the active cell before insertion.
    bindSpinEdit(input,resize,resize);
  }
  bindDimension(columns,value=>editor.SpinEdit1Change(value));
  bindDimension(rows,value=>editor.SpinEdit2Change(value));
  viewport.onscroll=syncViewport;
  dialog.onwheel=event=>{
    const gridFocused=grid.contains(document.activeElement);
    if(event.ctrlKey||!gridFocused&&!viewport.contains(event.target)&&!palette.contains(event.target))return;
    event.preventDefault();
    if(!gridFocused)return;
    // VCL routes the wheel to the focused grid. A half-notch rounds to
    // one row, and dispatching a move clears the accumulated delta.
    const unit=event.deltaMode===1?40:event.deltaMode===2?120:1;
    wheelDelta+=event.deltaY*unit;
    const steps=Math.sign(wheelDelta)*Math.round(Math.abs(wheelDelta)/120);
    if(!steps)return;
    wheelDelta=0;
    const row=Math.max(0,Math.min(editor.rows-1,gridRow+steps));
    if(row!==gridRow)selectGridCell(gridColumn,row);
  };
  grid.onkeydown=event=>{
    let x=gridColumn,y=gridRow;
    const left=Math.round(viewport.scrollLeft/cellSize),top=Math.round(viewport.scrollTop/cellSize);
    const pageStep=Math.max(1,visibleRows-1);
    let verticalShift=0;
    if(event.key==='ArrowRight') x++; else if(event.key==='ArrowLeft') x--;
    else if(event.key==='ArrowDown') y++; else if(event.key==='ArrowUp') y--;
    else if(event.key==='Home'){x=0;if(event.ctrlKey)y=0;}
    else if(event.key==='End'){x=editor.columns-1;if(event.ctrlKey)y=editor.rows-1;}
    else if(event.key==='PageUp'||event.key==='PageDown') {
      verticalShift=event.key==='PageUp'?-pageStep:pageStep;
      y+=verticalShift;
    }else return;
    event.preventDefault();
    selectCell(Math.max(0,Math.min(editor.columns-1,x)),Math.max(0,Math.min(editor.rows-1,y)),true);
    setOrigin(reveal(gridColumn,left,visibleColumns),reveal(gridRow,top+verticalShift,visibleRows));
  };
  function selectGridCell(x,y){
    selectCell(x,y,true);
    setOrigin(reveal(x,Math.round(viewport.scrollLeft/cellSize),visibleColumns),
      reveal(y,Math.round(viewport.scrollTop/cellSize),visibleRows));
  }
  bindSelectionDrag(viewport,button=>[+button.dataset.x,+button.dataset.y],event=>{
    const rect=viewport.getBoundingClientRect();
    return [
      pointerAxis(event.clientX-rect.left-viewport.clientLeft,viewport.clientWidth,viewport.scrollLeft,cellSize,editor.columns),
      pointerAxis(event.clientY-rect.top-viewport.clientTop,viewport.clientHeight,viewport.scrollTop,cellSize,editor.rows),
    ];
  },()=>[gridColumn,gridRow],selectGridCell);
  palette.replaceChildren();
  const choose=id=>{
    try {
      editor.DrawGrid2SelectCell(id);
      const button=[...grid.children].find(button=>+button.dataset.x===selection.column && +button.dataset.y===selection.row);
      if(button) button.replaceChildren(...(id===0?[]:[image(id,true)]));
    } catch(error) {handleError(error);}
  };
  const selectTile=(id,focus=false)=>{
    palette.children[paletteColumn].tabIndex=-1;
    paletteColumn=id;
    const button=palette.children[id];button.tabIndex=0;
    if(focus)button.focus({preventScroll:true});
    choose(id);
  };
  for(let id=0;id<15;id++) {
    const button=document.createElement('button');button.append(image(id));
    button.dataset.tile=id;
    button.setAttribute('role','gridcell');button.setAttribute('aria-label',`Část vzoru ${id}`);button.tabIndex=id===0?0:-1;
    button.onclick=event=>{if(!event.detail)selectTile(id);};
    button.onkeydown=event=>{
      let next=id;
      if(event.key==='ArrowLeft')next--;else if(event.key==='ArrowRight')next++;
      else if(event.key==='Home')next=0;else if(event.key==='End')next=14;else return;
      event.preventDefault();
      next=Math.max(0,Math.min(14,next));
      if(next!==id)selectTile(next,true);
    };
    palette.append(button);
  }
  bindSelectionDrag(palette,button=>[+button.dataset.tile],event=>{
    const rect=palette.getBoundingClientRect();
    return [pointerAxis(event.clientX-rect.left-palette.clientLeft,palette.clientWidth,0,36,palette.children.length)];
  },()=>[paletteColumn],id=>selectTile(id,true));
  ok.onclick=()=>{editor.Button1Click(pattern);dialog.close();accepted();};
  cancel.onclick=()=>dialog.close();
  dialog.onkeydown=event=>{
    if(event.key!=='Tab')return;
    const order=[selectedButton,columns,rows,ok,cancel,palette.children[paletteColumn]];
    const index=order.indexOf(document.activeElement);
    if(index<0)return;
    event.preventDefault();
    order[(index+order.length+(event.shiftKey?-1:1))%order.length]?.focus({preventScroll:true});
  };
  try {
    drawGrid();dialog.showModal();
    adjustViewport(0,0);
    selectedButton?.focus({preventScroll:true});
  } catch(error) {handleError(error);}
}
