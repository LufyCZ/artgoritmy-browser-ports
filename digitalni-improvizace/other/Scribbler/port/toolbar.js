// BasicToolBarUI moves the existing toolbar, including its enabled actions.
// The status panel occupies BorderLayout.SOUTH, so that edge is not dockable.
export function bindSwingToolbar(tool,dock,status) {
    const grip=tool.querySelector('.toolbar-grip');
    const floating=document.createElement('section');
    floating.className='toolbar-float';
    floating.setAttribute('aria-label','jToolBar1');
    floating.hidden=true;
    const title=document.createElement('header');
    title.className='toolbar-float-title';
    const caption=document.createElement('span');
    caption.textContent='jToolBar1';
    const close=document.createElement('button');
    close.type='button';
    close.textContent='×';
    close.setAttribute('aria-label','Close floating toolbar');
    // Swing's toolbar commands and the floating window decoration do not take focus.
    for (const button of [...tool.querySelectorAll('button'),close]) {
        button.tabIndex=-1;
        button.addEventListener('mousedown',event=>event.preventDefault());
    }
    title.append(caption,close);
    floating.append(title);
    const guide=document.createElement('div');
    guide.className='toolbar-drag-guide';
    guide.hidden=true;
    guide.setAttribute('aria-hidden','true');
    document.body.append(floating,guide);
    let lastDock='North';
    let gesture=null;

    function setPlacement(side) {
        tool.dataset.placement=side;
        const edge=side==='Floating'?lastDock:side;
        tool.setAttribute('aria-orientation',edge==='North'?'horizontal':'vertical');
    }

    function redock(side) {
        lastDock=side;
        setPlacement(side);
        dock.insertBefore(tool,dock.firstChild);
        floating.hidden=true;
    }

    function placeFloat(x,y) {
        const maxX=Math.max(0,document.documentElement.clientWidth-floating.offsetWidth);
        const maxY=Math.max(0,document.documentElement.clientHeight-floating.offsetHeight);
        floating.style.left=Math.max(0,Math.min(x,maxX))+'px';
        floating.style.top=Math.max(0,Math.min(y,maxY))+'px';
    }

    function dockAt(x,y,wanted) {
        const b=dock.getBoundingClientRect();
        // Swing tests the whole BorderLayout, including the status row.
        // The lower corners can still select East or West.
        const bottom=status.getBoundingClientRect().bottom;
        if(x<b.left||x>=b.right||y<b.top||y>=bottom)return null;
        const hit=Math.min(wanted,Math.floor(b.width/3),Math.floor(b.height/3));
        if(y-b.top<hit)return 'North';
        if(b.right-x<=hit)return 'East';
        if(x-b.left<hit)return 'West';
        return null;
    }

    function begin(event,titleDrag=false) {
        if(gesture||event.button!==0||event.target.closest('button'))return;
        const capture=event.currentTarget,b=tool.getBoundingClientRect(),last=tool.lastElementChild.getBoundingClientRect();
        const home=floating.hidden?b:floating.getBoundingClientRect();
        const vertical=tool.getAttribute('aria-orientation')==='vertical';
        gesture={
            pointer:event.pointerId,capture,titleDrag,startX:event.clientX,startY:event.clientY,
            dx:event.clientX-home.left,dy:event.clientY-home.top,
            width:vertical?b.width:last.right-b.left+3,
            height:vertical?last.bottom-b.top+3:b.height,
            thickness:vertical?b.width:b.height,moved:false
        };
        // A floating host has an additional browser title strip above its grip.
        if(!titleDrag&&floating.hidden)gesture.dy+=title.offsetHeight||20;
        event.preventDefault();
        capture.setPointerCapture(event.pointerId);
    }

    function move(event) {
        if(!gesture||event.pointerId!==gesture.pointer)return;
        const g=gesture;
        if(!g.moved&&event.clientX===g.startX&&event.clientY===g.startY)return;
        g.moved=true;
        const x=event.clientX-g.dx,y=event.clientY-g.dy;
        if(g.titleDrag){placeFloat(x,y);return;}
        const b=dock.getBoundingClientRect();
        const side=dockAt(event.clientX,event.clientY,g.thickness);
        const boxes={
            North:[b.left,b.top,b.width,tool.getAttribute('aria-orientation')==='horizontal'?g.thickness:31],
            East:[b.right-64,b.top,64,b.height],
            West:[b.left,b.top,64,b.height]
        };
        const [left,top,width,height]=boxes[side]??[x,y,g.width,g.height+20];
        guide.hidden=false;
        guide.classList.toggle('dock-target',side!==null);
        Object.assign(guide.style,{left:left+'px',top:top+'px',width:width+'px',height:height+'px'});
    }

    function finish(event,commit) {
        if(!gesture||event.pointerId!==gesture.pointer)return;
        const g=gesture;
        gesture=null;
        guide.hidden=true;
        if(g.capture.hasPointerCapture(g.pointer))g.capture.releasePointerCapture(g.pointer);
        if(!commit||!g.moved||g.titleDrag)return;
        const side=dockAt(event.clientX,event.clientY,g.thickness);
        if(side){redock(side);return;}
        setPlacement('Floating');
        floating.append(tool);
        floating.hidden=false;
        placeFloat(event.clientX-g.dx,event.clientY-g.dy);
    }

    function bindDrag(surface,isTitle) {
        surface.addEventListener('pointerdown',event=>begin(event,isTitle));
        surface.addEventListener('pointermove',move);
        surface.addEventListener('pointerup',event=>finish(event,true));
        surface.addEventListener('pointercancel',event=>finish(event,false));
        surface.addEventListener('lostpointercapture',event=>finish(event,false));
    }
    bindDrag(tool,false);
    bindDrag(title,true);
    grip.ondragstart=()=>false;
    close.addEventListener('click',()=>redock(lastDock));
    window.addEventListener('resize',()=>{
        if(!floating.hidden)placeFloat(floating.offsetLeft,floating.offsetTop);
    });
    setPlacement('North');
}
