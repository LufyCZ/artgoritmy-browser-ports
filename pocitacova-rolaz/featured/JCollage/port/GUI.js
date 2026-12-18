import { MiniGroup } from './MiniGroup.js';
import { Picture } from './Picture.js';
import { d2i, idiv, javaError } from './BufferedImage.js';
import { SpinnerNumberFormat } from '../../../../_runtime/java8-spinner-format.mjs';
import { MenuNavigation } from '../../../../_runtime/swing-menu.mjs';
import { SlotNavigation } from './SlotNavigation.js';
import { ComboNavigation } from '../../../../_runtime/swing-combo.mjs';
import { ImageFileChooser, ImageFiles } from './ImageFileChooser.js';

const $=id=>document.getElementById(id);
const startLimit=(parts,count)=>(parts-d2i(Math.ceil(parts/count))+1)|0;
export class GUI {
  constructor() {
    this.miniatureWidth=170; this.miniatureHeight=125; this.pictureHeight=462; this.pictureWidth=655;
    this.comboLabels=['dlaždice','paprsky','proužky','kružnice','rohové','schodovité','trojúhelníky'];
    this.comboLabelsSkala2=['žádné','V-M','M-V'];
    this.comboLabelsSmer=['vodorovně','svisle']; this.comboLabelsSmer2=['zleva doprava','zprava doleva'];
    this.comboLabelsVyberPrvku=['postupně','začít od'];
    this.comboLabelsRoh=['levý horní','pravý horní','levý spodní','pravý spodní'];
    this.comboLabelsStred=['levý horní roh','pravý horní roh','levý dolní roh','pravý dolní roh','střed obrázku'];
    this.miniGroup=new MiniGroup(this.miniatureHeight,this.miniatureWidth);
    this.pictureMix=new Picture(this.pictureHeight,this.pictureWidth);
    this.pictureMix.canvas=$('picture');
    this.spinner={casti:12,zacatek:1};
    this.spinnerFormat=new SpinnerNumberFormat(navigator.language);
    this.spinnerButtons={};
    this.imageActions=Promise.resolve();
    this.pendingCompositions=new Set();
    this.savePending=false;
    this.knownFiles=new ImageFiles();
    this.initComponents();
    this.menuEnabled('miniMenu',false);this.menuEnabled('pictureMenu',false);
    this.fillComboBox(this.comboLabels,$('prolnuti'));
    this.fillComboBox(this.comboLabelsSkala2,$('scale'));
    this.fillComboBox(this.comboLabelsSmer,$('smer'));
    this.fillComboBox(this.comboLabelsVyberPrvku,$('vyber'));
    this.fillComboBox(this.comboLabelsRoh,$('roh'));
    this.fillComboBox(this.comboLabelsStred,$('stred'));
    this.jComboBox1_typProlnutiActionPerformed();
    this.setDisableButtons();
  }
  fillComboBox(list,box) { box.replaceChildren(...list.map(s=>new Option(s,s))); }
  setDisableButtons() { for(let i=2;i<6;i++) this.setEnableMini(i,false); }
  initComponents() {
    const showMessage=(title,text)=>this.message(title,text);
    this.saveChooser=new ImageFileChooser($('saveDialog'),this.knownFiles,showMessage);
    const openChooser=new ImageFileChooser($('openDialog'),this.knownFiles,showMessage);
    for(let i=0;i<6;i++) {
      const slot=document.createElement('div');slot.className='slot';
      slot.innerHTML=`<label><input type="radio" name="selected" value="${i}" ${i===0?'checked':''}>Obrázek ${i+1}</label><button type="button" class="mini" title="klikněte pro nahrání nového obrázku" aria-label="Nahrát Obrázek ${i+1}"><canvas width="170" height="125"></canvas><span class="placeholder">kliněte pro výběr obrázku</span></button><input type="file" multiple hidden aria-label="Vyberte obrázek ${i+1}">`;
      $('miniatures').append(slot);
      const miniature=this.miniGroup.getMiniature(i);miniature.canvas=slot.querySelector('canvas');
      const upload=slot.querySelector('[type=file]'), thumbnail=slot.querySelector('.mini');
      const receive=({path,file,source})=>{
        const filename=path.split('/').pop();
        this.queueImageAction(async()=>{
          if(source){
            try {file=await source.getFile();}
            catch {throw javaError('IIOException','Cant read miniature image!');}
            this.knownFiles.stage(path,file,source);
          }
          if(i>=2) await this.checkNahratMini(thumbnail,i,file,filename);
          else if(await miniature.loadImage(file,filename)) {
            miniature.repaint();this.setVisibleMiniText(i,false);
            this.checkDvePrvniMiniNastavene(i===0?1:0);
          }
        });
      };
      thumbnail.addEventListener('click',()=>openChooser.show('',upload,receive));
      upload.addEventListener('change',()=>{
        if(upload.closest('dialog'))return;
        // Snapshot each choice before an asynchronous decode can begin.
        const file=upload.files[0];upload.value='';
        if(file){
          this.knownFiles.stage(file.name,file);
          receive({path:file.name,file});
        }
      });
    }
    this.on('prolnuti','change',()=>this.jComboBox1_typProlnutiActionPerformed());
    this.on('scale','change',()=>this.jComboBoxSkalaActionPerformed());
    this.on('vyber','change',()=>this.jComboBox1VyberPrvkuActionPerformed());
    for(const id of ['casti','zacatek']) {
      const editor=$(id);
      this.renderSpinner(id);
      const buttons=this.spinnerButtons[id]=editor.closest('.spinner').querySelectorAll('button');
      const set=value=>{
        if(value!==this.spinner[id]){
          this.spinner[id]=value;
          this.renderSpinner(id);
          if(id==='casti') this.checkMaxValueSpinner2();
        }
      };
      const commit=()=>{
        const value=this.spinnerFormat.parse(editor.value);
        if(value===null||value<Number(editor.min)||value>Number(editor.max))return false;
        set(value);
        return true;
      };
      const step=direction=>{
        if(!commit())return;
        const value=this.spinner[id]+direction;
        if(value>=Number(editor.min)&&value<=Number(editor.max))set(value);
      };
      this.on(id,'blur',()=>{commit();this.renderSpinner(id);});
      this.on(id,'keydown',evt=>{
        if(evt.isComposing)return;
        if(evt.key==='Enter'){evt.preventDefault();commit();}
        else if(evt.key==='Escape'){evt.preventDefault();this.renderSpinner(id);}
        else if(evt.key==='ArrowUp'||evt.key==='ArrowDown'){
          evt.preventDefault();
          step(evt.key==='ArrowUp'?1:-1);
        }
      });
      buttons.forEach((button,index)=>{
        const direction=index===0?1:-1;
        let delay,repeat;
        const stop=()=>{clearTimeout(delay);clearInterval(repeat);};
        // As with Swing's non-focusable arrow buttons, don't blur and
        // revert the editor before trying to commit its draft.
        button.addEventListener('pointerdown',evt=>{
          if(evt.button!==0)return;
          evt.preventDefault();
          editor.focus();
          stop();
          delay=setTimeout(()=>{
            step(direction);
            repeat=setInterval(()=>step(direction),60);
          },300);
        });
        for(const type of ['pointerup','pointerleave','pointercancel'])button.addEventListener(type,stop);
        window.addEventListener('blur',stop);
        button.addEventListener('click',()=>{editor.focus();step(direction);});
      });
    }
    this.on('generate','click',()=>this.requestComposition());
    this.on('generate','keydown',evt=>{
      // Swing only activates this button with Space. Enter has no default command.
      if(evt.key==='Enter'&&!evt.isComposing)evt.preventDefault();
    });
    this.on('miniVertical','click',()=>this.editThumbnail(index=>{
      if(this.miniGroup.getFirstEmptyIndex()!==0)this.miniGroup.verticalFlip(index);
    }));
    this.on('miniHorizontal','click',()=>this.editThumbnail(index=>{
      if(this.miniGroup.getFirstEmptyIndex()!==0)this.miniGroup.horizontalFlip(index);
    }));
    this.on('previous','click',()=>this.editThumbnail(index=>{
      if(this.miniGroup.getFirstEmptyIndex()!==0) this.miniGroup.swap(index,index!==0?index-1:this.miniGroup.getFirstEmptyIndex()-1);
    }));
    this.on('next','click',()=>this.editThumbnail(index=>{
      if(this.miniGroup.getFirstEmptyIndex()!==0) this.miniGroup.swap(index,index===this.miniGroup.getFirstEmptyIndex()-1?0:index+1);
    }));
    this.on('delete','click',()=>this.editThumbnail(index=>this.deleteMiniature(index)));
    this.on('pictureVertical','click',()=>this.queueImageAction(()=>{
      this.pictureMix.flipSvisle();this.pictureMix.repaint();
    }));
    this.on('pictureHorizontal','click',()=>this.queueImageAction(()=>{
      this.pictureMix.flipVodorovne();this.pictureMix.repaint();
    }));
    const menu=new MenuNavigation(document.querySelector('#application nav'),{pressToOpen:true});
    // These Swing menu items open their windows on mousePressed.
    const onMenuPress=(id,action)=>this.on(id,'pointerdown',event=>{
      if(event.button!==0||event.currentTarget.disabled)return;
      event.preventDefault();
      event.stopPropagation();
      const result=action();
      menu.dismiss();
      return result;
    });
    onMenuPress('save',()=>this.requestPictureSave());
    onMenuPress('exit',()=>{$('application').remove();document.title='';});
    onMenuPress('help',()=>this.message('Nápověda','Ovládání:\n Nahráním obrázků: po kliknutí do rámečnů miniatur\n     budete moci vybrat soubor z vašeno počítače.\nVytvoření obrázku: zvolte požadované nastaveni a klikněte na "Zobrazit"\nUložení obrázku: klikněte na tlačítko "Souror" v menu na horní liště\n     a vzberte možnost uložit obrázek.\n'));
    onMenuPress('about',()=>this.message('O Programu','VIN projekt\nObrázková koláž - roláž\nVytvořila:  Daniela Johanová\nDatum: 24.5.2014\nFIT VUT v Brně'));
    new SlotNavigation($('application'));
    new ComboNavigation($('application'),document.querySelectorAll('#options select'));
    for(const label of document.querySelectorAll('#options label')) this.enabled(label.htmlFor,!$(label.htmlFor).disabled);
  }
  editThumbnail(edit) {
    // Capture the radio selection when the user requests the action, not
    // later when a pending decode has finished.
    const index=this.getSelectedIndex();
    return this.queueImageAction(()=>edit(index));
  }
  queueImageAction(fn) {
    const run=this.guard(fn);
    this.imageActions=this.imageActions.then(run,run);
    return this.imageActions;
  }
  on(id,event,fn) { $(id).addEventListener(event,this.guard(fn)); }
  guard(fn) { return async evt=>{try {await fn(evt);}catch(error){await this.reportException(error);}}; }
  reportException(error) {
    const prefix=error.name==='IIOException'?'javax.imageio.':error.name==='ImagingOpException'?'java.awt.image.':'java.lang.';
    return this.message('CHYBA',prefix+error.name+(error.message?': '+error.message:''));
  }
  message(title,text,options=['OK'],initial=0) {
    $('messageTitle').textContent=title;$('messageText').textContent=text;
    const buttons=options.map((text,i)=>{
      const b=document.createElement('button');b.value=String(i);b.textContent=text;if(i===initial)b.autofocus=true;return b;
    });
    $('messageButtons').replaceChildren(...buttons);
    const dialog=$('message');
    dialog.returnValue='';
    return new Promise(resolve=>{
      const listeners=new AbortController();
      const signal=listeners.signal;
      if(buttons.length>1){
        let enterPressed=false;
        dialog.addEventListener('keydown',event=>{
          if(event.isComposing)return;
          if(event.key==='Enter'){
            // Swing uses the default option even when another option has focus.
            event.preventDefault();
            if(!event.repeat)enterPressed=!(event.altKey||event.metaKey||event.shiftKey);
          }else if(event.key==='Tab'&&!(event.ctrlKey||event.altKey||event.metaKey)){
            event.preventDefault();
            const current=buttons.indexOf(document.activeElement);
            const direction=event.shiftKey?-1:1;
            buttons[(current+direction+buttons.length)%buttons.length].focus();
          }
        },{signal});
        dialog.addEventListener('keyup',event=>{
          if(event.key==='Enter'&&enterPressed){
            enterPressed=false;
            buttons[initial].click();
          }
        },{signal});
      }
      dialog.addEventListener('close',()=>{
        listeners.abort();
        resolve(dialog.returnValue===''?-1:Number(dialog.returnValue));
      },{once:true});
      dialog.showModal();
    });
  }
  resetScaleChoices() {
    // Swing temporarily selects -1 when clearing this model, and that
    // action resets the element selector even if scale ends back at zero.
    this.fillComboBox(this.comboLabelsSkala2,$('scale'));
    $('vyber').selectedIndex=0;
    this.jComboBox1VyberPrvkuActionPerformed();
  }
  jComboBox1_typProlnutiActionPerformed() {
    const value=$('prolnuti').selectedIndex;
    this.setDisableMidleAndCorner();this.fillComboBox(this.comboLabelsSmer,$('smer'));
    switch(value) {
      case 1: this.enabled('stred',true);this.setEnableSmerAndSkala(false,false);this.setEnablesStartWith(false);break;
      case 2:
        this.resetScaleChoices();
        this.setEnableSmerAndSkala(true,true);this.setEnablesStartWith(true);break;
      case 3: this.enabled('stred',true);
      case 4: if(value===4)this.enabled('roh',true);
      case 0:
        this.setEnablesStartWith(false);this.resetScaleChoices();this.setEnableSmerAndSkala(false,true);
        if($('generate').disabled)this.pocatecniNastaveni(false);break;
      case 5: this.setEnableSmerAndSkala(true,false);this.fillComboBox(this.comboLabelsSmer2,$('smer'));break;
      case 6: this.setEnableSmerAndSkala(true,true);this.setEnablesStartWith(false);break;
    }
  }
  jComboBox1VyberPrvkuActionPerformed() {
    if($('vyber').selectedIndex===1) {
      $('scale').selectedIndex=0;this.jComboBoxSkalaActionPerformed();this.enabled('zacatek',true);this.checkMaxValueSpinner2();
    } else this.enabled('zacatek',false);
  }
  jComboBoxSkalaActionPerformed() {
    if($('scale').selectedIndex!==0) {$('vyber').selectedIndex=0;this.jComboBox1VyberPrvkuActionPerformed();}
  }
  requestComposition() {
    const options={...this.spinner};
    for(const id of ['prolnuti','smer','scale','vyber','roh','stred'])options[id]=$(id).selectedIndex;
    this.pendingCompositions.add(options);
    return this.queueImageAction(async()=>{
      try{await this.jButton1_zobrazitActionPerformed(options);}
      finally{this.pendingCompositions.delete(options);}
    });
  }
  async jButton1_zobrazitActionPerformed(options) {
    const prvniEmpty=this.miniGroup.getFirstEmptyIndex();
    if(prvniEmpty<=1) await this.message('Varování','Pokud chce zobrazit výstup, musíte nahrát nejméně 2 obrázky!\n');
    else {
      const {prolnuti,smer,scale,vyber,roh,stred}=options;
      const result=await this.upozorneniTrojuhelniky(prolnuti,prvniEmpty);
      if(result===0) {
        this.miniGroup.setPictureSize();const w=this.miniGroup.getSizeW(),h=this.miniGroup.getSizeH();
        const poc=vyber===0?0:options.zacatek;
        this.pictureMix.setPictureOpt(prolnuti,smer,scale,poc,options.casti,roh,stred);
        this.pictureMix.setPictureSize(h,w);this.pictureMix.proccesPictureMix(this.miniGroup);this.pictureMix.repaint();
        $('save').disabled=false;this.menuEnabled('pictureMenu',true);
      }
    }
  }
  checkDvePrvniMiniNastavene(num) {
    this.menuEnabled('miniMenu',true);
    if(this.miniGroup.checkSet(num)) {
      this.setEnableMini(2,true);this.checkSetSpinerCasti();
      if($('generate').disabled)this.pocatecniNastaveni(true);
    }
  }
  pocatecniNastaveni(val) { for(const id of ['prolnuti','casti','scale','generate'])this.enabled(id,val); }
  async checkNahratMini(mini,num,file,filename) {
    if(!mini.disabled&&await this.miniGroup.getMiniature(num).loadImage(file,filename)) {
      this.miniGroup.getMiniature(num).repaint();this.setVisibleMiniText(num,false);
      if(num!==5)this.setEnableMini(num+1,true);
      this.checkSetSpinerCasti();
    }
  }
  deleteMiniature(index) {
    const last=this.miniGroup.getFirstEmptyIndex();
    if(last!==index) {
      this.setEnableMini(last,false);this.miniGroup.deleteItem(index);this.setVisibleMiniText(last-1,true);
      if(!$('zacatek').disabled)this.checkMaxValueSpinner2();
      if(last<=2) {this.setEnablesStartWith(false);this.setEnableSmerAndSkala(false,false);this.pocatecniNastaveni(false);}
      if(last-1===0)this.menuEnabled('miniMenu',false);
      this.checkSetSpinerCasti();
    }
  }
  async upozorneniTrojuhelniky(prolnuti,prvniEmpty) {
    if(prolnuti===6&&prvniEmpty!==2) {
      const vyber=await this.message('Upozornění','Pro trojúhelníkové prolnutí se využívají pouze první dva obrázky\nze seznamu (Obrázek č.1 a č.2).\nKlikněte na "Ano pokračovat" pokudsi přejete automaticky\nodstranit ostatní obrázky z listu a zobrazit výsledek.\nKlikněte na "Ukončit akci" pokud výběr chcete provést sám(a).',['Ano pokračovat','Ukončit akci'],1);
      if(vyber===0) {while(this.miniGroup.getFirstEmptyIndex()!==2)this.deleteMiniature(this.miniGroup.getFirstEmptyIndex()-1);return 0;}
    } else return 0;
    return -1;
  }
  checkMaxValueSpinner2() {
    const last=this.miniGroup.getFirstEmptyIndex(),parts=this.spinner.casti;
    const max=startLimit(parts,last);
    let num=this.spinner.zacatek;num=num>max?max:num;
    this.spinnerModel('zacatek',num,1,max);
  }
  checkSetSpinerCasti() {
    this.miniGroup.setPictureSize();
    const maxPocet=idiv(Math.imul(this.miniGroup.getSizeH(),this.miniGroup.getSizeW()),25);
    const minPocet=this.miniGroup.getFirstEmptyIndex();
    let num=this.spinner.casti;num=num>maxPocet?maxPocet:num;
    this.spinnerModel('casti',num,minPocet,maxPocet);this.checkMaxValueSpinner2();
    // Earlier imports and deletions still constrain requests already in
    // the queue, using each request's parts count before later UI edits.
    for(const options of this.pendingCompositions){
      options.casti=Math.min(options.casti,maxPocet);
      options.zacatek=Math.min(options.zacatek,startLimit(options.casti,minPocet));
    }
  }
  spinnerModel(id,value,min,max) {
    if(min>value||value>max)throw javaError('IllegalArgumentException','(minimum <= value <= maximum) is false');
    this.spinner[id]=value;$(id).min=min;$(id).max=max;this.renderSpinner(id);
  }
  renderSpinner(id) {
    const editor=$(id);
    editor.value=this.spinnerFormat.format(this.spinner[id]);
    editor.setAttribute('aria-valuenow',this.spinner[id]);
    editor.setAttribute('aria-valuemin',editor.min);
    editor.setAttribute('aria-valuemax',editor.max);
  }
  getSelectedIndex() { return Number(document.querySelector('[name=selected]:checked').value); }
  setVisibleMiniText(i,what) { const slot=$('miniatures').children[i];if(slot)slot.querySelector('.placeholder').hidden=!what; }
  setEnableMini(i,what) {
    if(i<2||i>5)return;
    const slot=$('miniatures').children[i];
    slot.querySelector('[type=radio]').disabled=!what;slot.querySelector('.mini').disabled=!what;slot.querySelector('[type=file]').disabled=!what;
    slot.querySelector('label').classList.toggle('disabled',!what);
  }
  setEnablesStartWith(val) { this.enabled('vyber',val);this.enabled('zacatek',false); }
  setDisableMidleAndCorner() { this.enabled('stred',false);this.enabled('roh',false); }
  setEnableSmerAndSkala(smer,skala) { this.enabled('smer',smer);this.enabled('scale',skala); }
  enabled(id,val) {
    $(id).disabled=!val;
    this.spinnerButtons[id]?.forEach(button=>button.disabled=!val);
    document.querySelector(`label[for="${id}"]`)?.classList.toggle('disabled',!val);
  }
  menuEnabled(id,val) { $(id).setAttribute('aria-disabled',String(!val));$(id).querySelectorAll('button').forEach(b=>b.disabled=!val); }
  requestPictureSave() {
    if(this.savePending)return;
    this.savePending=true;
    // Swing handles Save after the earlier image edits and composition.
    return this.queueImageAction(()=>this.savePicture()).finally(()=>{this.savePending=false;});
  }
  async savePicture() {
    if(this.pictureMix.img===null)return;
    const choice=await this.saveChooser.show('obrazek.png');
    if(!choice)return;
    if(choice.missingFolder){await this.message('CHYBA','Nelze uložit soubor!\n');return;}
    try {
      const bytes=this.pictureMix.savePicture();
      // Chromium appends ".png" to an extensionless image/png download.
      const name=choice.path.split('/').pop();
      const type=name.lastIndexOf('.')>0?'image/png':'application/octet-stream';
      const file=new File([bytes],name,{type});
      if(choice.handle) await file.stream().pipeTo(await choice.handle.createWritable());
      else {
        const url=URL.createObjectURL(file);
        const a=document.createElement('a');a.href=url;a.download=name;a.click();
        setTimeout(()=>URL.revokeObjectURL(url),1000);
      }
      this.knownFiles.stage(choice.path,file,choice.handle);
    } catch {await this.message('CHYBA','Nelze uložit soubor!\n');}
  }
}
