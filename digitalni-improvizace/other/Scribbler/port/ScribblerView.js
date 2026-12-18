import { Color, int, iabs, iadd, isub, mathRandom } from './java.js';
import { jDraw } from './jDraw.js';
import { Spiro } from './Spiro.js';
import { Utils } from './Utils.js';
import { ScribblerNewView } from './ScribblerNewView.js';
import { ScribblerBrushSettings } from './ScribblerBrushSettings.js';
import { newPeriodicalFuncDialog } from './newPeriodicalFuncDialog.js';
import { ScribblerAboutBox } from './ScribblerAboutBox.js';
import { encodeProject, decodeProject, gzip, gunzip } from './project.js';
import { writeImage } from './imageio.js';
import { $, element, message, fileDialog, download } from './ui.js';
import { bindSwingMenuBar } from './menubar.js';
import { bindSwingToolbar } from './toolbar.js';
export class ScribblerView {
    constructor() {
        this.aboutBox=this.newView=this.drawPanel=this.brushSettings=null;
        this.brushRadius=25;this.brushIntensity=10;this.brushSize=this.brushScribblersSize=1;
        this.brushColor=new Color(0);this.brushScribblersColor=new Color(0);
        this.changed=false;this.editRevision=0;this.scribblersFuzzyness=0;
        this.fileChooser={selectedFile:null,draft:''};
        this.editableProject=null;
        this.exportFileChooser={selectedFile:null,draft:''};
        this.chooserFiles=new Map();
        this.commands=Promise.resolve();
        this.newPeriodicalFuncDlg=null;this.paintMode='Normal';this.rectCorner=null;
        this.pendingStrokePaint=null;
        this.n=this.m=this.a=this.phi=this.dt=0;this.do_scribblers=false;this.random=mathRandom;
        this.updateUndoRedoStatus();this.updateZrusitButtonStatus();
        this.menu=bindSwingMenuBar($('menuBar'),()=>!$('application').hidden&&!document.querySelector('dialog[open]'));
        bindSwingToolbar($('jToolBar1'),$('toolbarDock'),$('statusPanel'));
        for(const b of document.querySelectorAll('[data-action]')) b.onclick=()=>{
            this.menu.close();
            this.runCommand(()=>this[b.dataset.action]());
        };
        $('windowClose').onclick=()=>this.quit();
        new ResizeObserver(()=>this.resizeDrawingPreview()).observe($('mainPanel'));
        $('openFile').onchange=()=>{
            if(this.openingProject)return;
            const input=$('openFile'),file=input.files[0];
            input.value='';
            if(file)this.runCommand(()=>this.openSelectedFile(file));
        };
        document.addEventListener('keydown',e=>{
            if(e.ctrlKey && e.key.toLowerCase()==='q'){
                e.preventDefault();
                // Swing modal editors do not dispatch the main menu's Quit accelerator.
                if(!document.querySelector('dialog[open]'))this.quit();
            }
        });
    }
    async run(action) {
        try {return await action();}catch(error){await message(String(error.message??error),'Error');}
    }
    runCommand(action) {
        // Swing completes the current file or dialog action before
        // dispatching the next command on the event thread.
        const run=()=>{if(!$('application').hidden)return this.run(action);};
        this.commands=this.commands.then(run,run);
        return this.commands;
    }
    async showAboutBox() {if(!this.aboutBox)this.aboutBox=new ScribblerAboutBox();await this.aboutBox.show();}
    makeBrushSettings() {
        return new ScribblerBrushSettings(this.brushRadius,this.brushIntensity,this.brushColor,this.brushScribblersColor,
            this.brushSize,this.brushScribblersSize,this.scribblersFuzzyness);
    }
    async showBrushSettings() {
        if(!this.brushSettings)this.brushSettings=this.makeBrushSettings();
        await this.brushSettings.show();
        if(this.brushSettings.getRet()==='ok') {
            this.brushRadius=this.brushSettings.getSelectedRadius();this.brushIntensity=this.brushSettings.getSelectedIntensity();
            this.brushColor=this.brushSettings.getSelectedColor();this.brushScribblersColor=this.brushSettings.getSelectedScribblersColor();
            this.brushSize=this.brushSettings.getSelectedSize();this.brushScribblersSize=this.brushSettings.getSelecetedScribblerSize();
            this.scribblersFuzzyness=this.brushSettings.getSelectedScribblerFuzzyness();
        } else {this.brushSettings.box.d.remove();this.brushSettings=this.makeBrushSettings();}
    }
    async showNewView() {
        if(!this.newView)this.newView=new ScribblerNewView();
        if(this.changed && await this.clearAll()!==0)return;
        await this.newView.show();
        if(this.newView.getRet()==='ok')this.createNewImage(this.newView.getSelectedWidth(),this.newView.getSelectedHeight(),this.newView.getSelectedColor());
    }
    async clearAll() {
        if(this.changed) {
            const ret=await this.askQuestion('Už ste niečo nakreslili. Chcete to vymazať?','Naozaj vymazať?');
            if(ret!==0)return ret;
        }
        if(this.drawPanel){this.eraseImage();this.drawPanel.repaint();}return 0;
    }
    askQuestion(question,title){return message(question,title,['Áno','Nie'],1);}
    createNewImage(selectedWidth,selectedHeight,selectedColor) {
        if(this.drawPanel===null)this.drawPanel=this.makeDrawPanel();
        this.drawPanel.width=selectedWidth;this.drawPanel.height=selectedHeight;
        this.drawPanel.background=selectedColor;this.placeDrawPanel();
    }
    makeDrawPanel() {
        const canvas=element('canvas',{id:'drawPanel',ariaLabel:'Plátno'}),panel=new jDraw(canvas,this.random);
        this.attachMouse(canvas);return panel;
    }
    attachMouse(canvas) {
        const point=e=>{const r=canvas.getBoundingClientRect();return {x:int(e.clientX-r.left),y:int(e.clientY-r.top)};};
        let pointer=null,buttons=0,uncommittedDrag=false;
        const updateButtons=(next,p)=>{
            const added=next&~buttons,released=buttons&~next;
            buttons=next;
            // Swing sees each physical press/release. Pointer Events report
            // intermediate button transitions as moves, not down/up events.
            for(let bits=released;bits;bits&=bits-1)this.mouseReleased(p);
            for(let bits=added;bits;bits&=bits-1)this.mousePressed(p);
            if(released)uncommittedDrag=false;
            return Boolean(added||released);
        };
        const stop=()=>{
            pointer=null;
            window.removeEventListener('pointermove',move,true);
            window.removeEventListener('pointerup',up,true);
            window.removeEventListener('pointercancel',cancel,true);
            window.removeEventListener('blur',cancelGesture);
        };
        const cancelGesture=()=>{
            stop();
            buttons=0;
            const committed=uncommittedDrag;
            uncommittedDrag=false;
            const panel=this.drawPanel;
            if(panel?.canvas!==canvas||!committed)return;
            // A browser cancellation is not a physical release. Preserve
            // committed freehand pixels, but do not place a rectangle preview.
            if(this.paintMode==='Normal'){
                panel.addSeparator();
                this.updateUndoRedoStatus();
            }else{
                panel.setPaintMode('Normal');
                panel.paintRect(null,null);
                panel.repaint();
            }
        };
        const move=e=>{
            if(pointer!==e.pointerId)return;
            if(this.drawPanel?.canvas!==canvas){cancelGesture();return;}
            this.run(()=>{
                const p=point(e);
                if(!updateButtons(e.buttons,p)&&buttons){
                    this.mouseDragged(p);
                    uncommittedDrag=true;
                }
            });
            if(!e.buttons)stop();
        };
        const up=e=>{
            if(pointer!==e.pointerId)return;
            if(this.drawPanel?.canvas!==canvas){cancelGesture();return;}
            if(!e.buttons)stop();
            this.run(()=>updateButtons(e.buttons,point(e)));
        };
        const cancel=e=>{if(pointer===e.pointerId)cancelGesture();};
        canvas.onpointerdown=e=>{
            if(pointer!==null)return;
            pointer=e.pointerId;
            canvas.setPointerCapture(pointer);
            // Chromium can release capture on a secondary mouse-up even
            // with another button held. Follow the active pointer until its
            // final release, including if it moves outside the canvas.
            window.addEventListener('pointermove',move,true);
            window.addEventListener('pointerup',up,true);
            window.addEventListener('pointercancel',cancel,true);
            window.addEventListener('blur',cancelGesture);
            this.run(()=>updateButtons(e.buttons,point(e)));
        };
        canvas.oncontextmenu=e=>e.preventDefault();
    }
    placeDrawPanel() {
        const p=this.drawPanel;
        if(!p.canvas){p.canvas=element('canvas',{id:'drawPanel',ariaLabel:'Plátno'});this.attachMouse(p.canvas);}
        this.pendingStrokePaint=null;
        $('mainPanel').replaceChildren(p.canvas);
        this.resizeDrawingPreview(true);
    }
    resizeDrawingPreview(repaint=false) {
        const panel=$('mainPanel'),drawing=this.drawPanel;
        if(drawing?.canvas?.parentNode!==panel)return;
        const {canvas}=drawing;
        const width=Math.max(0,Math.min(drawing.width,panel.clientWidth));
        const height=Math.max(0,Math.min(drawing.height,panel.clientHeight));
        if(!repaint&&canvas.width===width&&canvas.height===height)return;
        canvas.width=width;canvas.height=height;
        drawing.repaint();
    }
    queueStrokePaint(point) {
        const drawing=this.drawPanel,radius=this.brushRadius,size=Math.imul(2,radius);
        const left=isub(point.x,radius),top=isub(point.y,radius),right=left+size,bottom=top+size;
        const pending=this.pendingStrokePaint;
        // Swing's RepaintManager unions dirty rectangles before painting a queued batch.
        if(pending?.drawing===drawing){
            pending.left=Math.min(pending.left,left);
            pending.top=Math.min(pending.top,top);
            pending.right=Math.max(pending.right,right);
            pending.bottom=Math.max(pending.bottom,bottom);
            return;
        }
        const paint={drawing,left,top,right,bottom};
        this.pendingStrokePaint=paint;
        requestAnimationFrame(()=>{
            if(this.pendingStrokePaint!==paint)return;
            this.pendingStrokePaint=null;
            if(this.drawPanel!==drawing||!drawing.canvas?.isConnected)return;
            this.run(()=>drawing.repaint(paint.left,paint.top,paint.right-paint.left,paint.bottom-paint.top));
        });
    }
    markChanged(){
        this.changed=true;
        this.editRevision++;
    }
    mouseDragged(point) {
        if(!this.drawPanel)return;
        this.drawPanel.setPaintMode(this.paintMode);
        if(this.paintMode==='Normal') {
            this.markChanged();this.drawPanel.addPoint(point,this.brushColor,this.brushSize);
            if(this.random.nextDouble()*100<this.brushIntensity)this.drawPanel.doFunStuff(point,this.brushRadius,this.brushIntensity,
                this.brushScribblersColor,this.brushScribblersSize,this.scribblersFuzzyness);
            this.queueStrokePaint(point);
        } else if(this.paintMode==='Rect') {
            this.addSpirograf(this.rectCorner,point);this.drawPanel.paintRect(this.rectCorner,point);this.drawPanel.repaint();
        }
    }
    mouseClicked(){}
    mousePressed(point){this.rectCorner=point;this.drawPanel.setPaintMode(this.paintMode);}
    mouseReleased(point) {
        if(this.paintMode==='Normal') {this.drawPanel.addSeparator();this.updateUndoRedoStatus();}
        else {
            this.paintMode='Normal';this.drawPanel.setPaintMode(this.paintMode);this.addSpirograf(this.rectCorner,point);
            this.drawPanel.repaint();this.updateUndoRedoStatus();this.updateZrusitButtonStatus();
        }
    }
    mouseEntered(){} mouseExited(){}
    updateUndoRedoStatus() {
        $('jBackButton').disabled=this.drawPanel===null || !this.drawPanel.canUndo();
        $('jRedoButton').disabled=this.drawPanel===null || !this.drawPanel.canRedo();
    }
    eraseImage(){if(this.drawPanel){this.drawPanel.eraseAll();this.updateUndoRedoStatus();}}
    async saveImage() {
        if(this.fileChooser.selectedFile===null)await this.saveImageAs();
        else {
            const out=this.addExtension(this.fileChooser.selectedFile,'.xml.gz');
            const directory=this.fileChooser.localSelection?.directory;
            const editable=this.editableProject;
            const handle=!directory&&editable&&this.chooserFiles.get(out)===editable.file?editable.handle:null;
            await this.saveImageTo(out,handle,directory);
        }
    }
    async saveImageTo(out,handle=null,directory){
        const revision=this.editRevision;
        const blob=await gzip(encodeProject(this.drawPanel));
        const target=directory?await directory.getFileHandle(out,{create:true}):handle;
        if(target)await blob.stream().pipeTo(await target.createWritable());
        else download(blob,out);
        if(!directory){
            const file=new File([blob],out,{type:blob.type});
            this.chooserFiles.set(out,file);
            if(handle)this.editableProject={file,handle};
        }
        // Compression can finish after the user has edited the canvas.
        if(this.editRevision===revision)this.changed=false;
    }
    async exportImage() {
        const destination=await fileDialog('Save',this.exportFileChooser,{
            description:'Len obrázky',
            accept:file=>['tiff','tif','gif','jpeg','jpg','png'].includes(Utils.getExtension(file)),
            files:this.chooserFiles,
            folderId:'scribbler-export'
        });
        if(destination===null)return;
        const {name,directory}=typeof destination==='string'?{name:destination}:destination;
        await this.exportImageTo(this.drawPanel,this.addExtension(name,'.jpg'),directory);
    }
    addExtension(f,ext){return Utils.getExtension(f)===null?f+ext:f;}
    async exportImageTo(c,file,directory) {
        if(c===null)throw new Error('java.lang.NullPointerException');
        const type=Utils.getExtension(file);
        const {width,height}=c;
        if(width<=0 || height<=0)
            throw new Error(`java.lang.IllegalArgumentException: Width (${width}) and height (${height}) cannot be <= 0`);
        // Java rejects rasters outside its signed pixel count before allocating.
        if(width>Math.floor(2147483647/height))
            throw new Error(`java.lang.IllegalArgumentException: Dimensions (width=${width} height=${height}) are too large`);
        const blob=await writeImage(c.render(width,height).image,type);
        if(blob&&directory){
            const handle=await directory.getFileHandle(file,{create:true});
            await blob.stream().pipeTo(await handle.createWritable());
        }else if(blob){
            download(blob,file);
            this.chooserFiles.set(file,new File([blob],file,{type:blob.type}));
        }
    }
    async saveImageAs() {
        const destination=await fileDialog('Save',this.fileChooser,{
            description:'*.xml.gz',
            accept:file=>Utils.getExtension(file)==='gz',
            files:this.chooserFiles,
            folderId:'scribbler-project-folder'
        });
        if(destination===null)return;
        const {name,directory}=typeof destination==='string'?{name:destination}:destination;
        this.editableProject=null;
        await this.saveImageTo(this.addExtension(name,'.xml.gz'),null,directory);
    }
    async openImage(){
        const browse=$('openFile');
        this.openingProject=true;
        try {
            const selected=await fileDialog('Open',this.fileChooser,{
                description:'*.xml.gz',
                accept:name=>Utils.getExtension(name)==='gz',
                files:this.chooserFiles,
                browse,
                folderId:'scribbler-project-folder'
            });
            // Swing runs Clear before reading the approved path. A missing file
            // then raises an exception on the event thread without opening a dialog.
            if(typeof selected==='string')await this.clearAll();
            else if(selected?.handle)await this.openSelectedFile(selected.file,selected.handle,selected.directory);
            else if(selected)await this.openSelectedFile(selected);
        } finally {
            this.openingProject=false;
        }
    }
    async openSelectedFile(file,handle=null,directory) {
        if(!handle&&this.editableProject?.file===file)handle=this.editableProject.handle;
        this.editableProject=null;
        if(!directory)this.chooserFiles.set(file.name,file);
        this.fileChooser.selectedFile=this.fileChooser.draft=file.name;
        this.fileChooser.localSelection=directory?{directory,name:file.name}:null;
        if(await this.clearAll()===0) {
            const panel=$('mainPanel');
            panel.inert=true;
            try{
                const xml=await gunzip(file,()=>{if(this.drawPanel)panel.replaceChildren();});
                this.drawPanel=decodeProject(xml,null,this.random,{recoverIncomplete:true});this.placeDrawPanel();this.changed=false;
                if(handle)this.editableProject={file,handle};
            }finally{panel.inert=false;}
        }
    }
    BackAction(){this.drawPanel.undo();this.updateUndoRedoStatus();this.drawPanel.repaint();}
    RedoAction(){this.drawPanel.redo();this.updateUndoRedoStatus();this.drawPanel.repaint();}
    async showNewPeriodicalFuncDialog() {
        if(this.newPeriodicalFuncDlg===null)this.newPeriodicalFuncDlg=new newPeriodicalFuncDialog();
        await this.newPeriodicalFuncDlg.show();
        if(this.newPeriodicalFuncDlg.getRet()==='ok') {
            const d=this.newPeriodicalFuncDlg;
            this.a=d.getA();this.dt=d.getDt();this.phi=d.getPhi();this.n=d.getN();this.m=d.getM();
            this.do_scribblers=d.getDoScribblersChecked();this.paintMode='Rect';this.updateZrusitButtonStatus();
        }
    }
    addSpirograf(p1,p2) {
        if(this.m===0 || this.n===0 || this.dt===0)return;
        let offX=p1.x<p2.x?p1.x:p2.x,offY=p1.y<p2.y?p1.y:p2.y;
        let width=p1.x>p2.x?p1.x:p2.x,height=p1.y>p2.y?p1.y:p2.y;
        width=isub(width,offX);height=isub(height,offY);offX=iadd(offX,int(width/2));offY=iadd(offY,int(height/2));
        let size=width>height?height:width,maxx=0,maxy=0,x,y;
        const maxt=2*Math.PI;
        Spiro.init(this.m,this.n,this.a,this.phi,0.1);
        while(Spiro.t<maxt) {
            x=int(size*Spiro.getX());y=int(size*Spiro.getY());
            if(iabs(x)>maxx)maxx=iabs(x);if(iabs(y)>maxy)maxy=iabs(y);Spiro.step();
        }
        if(maxx===0 && maxy===0)return;
        size/=((maxx>maxy?maxx:maxy)/size);size/=2.1;
        Spiro.restart();Spiro.dt=this.dt;
        const end=maxt+this.dt;
        if(Spiro.t<=end)this.markChanged();
        while(Spiro.t<=end) {
            x=int(size*Spiro.getX());y=int(size*Spiro.getY());
            const point={x:iadd(x,offX),y:iadd(y,offY)};
            this.drawPanel.addPoint(point,this.brushColor,this.brushSize);
            if(this.do_scribblers && this.random.nextDouble()*100<this.brushIntensity)
                this.drawPanel.doFunStuff(point,this.brushRadius,this.brushIntensity,this.brushScribblersColor,this.brushScribblersSize,this.scribblersFuzzyness);
            Spiro.step();
        }
        this.drawPanel.addSeparator();
    }
    jZrusitButtonClicked(){this.paintMode='Normal';this.updateZrusitButtonStatus();}
    updateZrusitButtonStatus(){$('jZrusitButton').disabled=this.paintMode==='Normal';}
    quit(){this.menu.close(false);for(const d of document.querySelectorAll('dialog[open]'))d.close('window');$('application').hidden=true;$('application').style.display='none';}
}
