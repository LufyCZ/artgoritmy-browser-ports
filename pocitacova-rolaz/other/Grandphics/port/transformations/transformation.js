import { specs } from '../specs.js';
import { colors } from '../fox-colors.js';
import { allocatePixels, FXRGB, I } from '../functions.js';
import { RandomGenerator } from '../randomNumberGenerator.js';
import { RandomGeneratorInt } from '../randomNumberGeneratorInt.js';
import { RandomGeneratorSpin } from '../randomNumberGeneratorSpin.js';
import { RandomGeneratorBool } from '../randomNumberGeneratorBool.js';
import { RandomGeneratorRadio } from '../randomNumberGeneratorRadio.js';
import { RandomGeneratorList } from '../randomNumberGeneratorList.js';
const generators={Real:RandomGenerator,Int:RandomGeneratorInt,Spin:RandomGeneratorSpin,Bool:RandomGeneratorBool,Radio:RandomGeneratorRadio,List:RandomGeneratorList};
const modules=Object.fromEntries(await Promise.all(Object.keys(specs).filter(k=>k!=='openImage').map(async k=>[k,(await import('./'+k+'.js')).algorithms])));
export const transformationIDs={openImage:1,threshold:2,binaryThreshold:3,grayscale:4,desaturate:5,valueComponentDecomposeHSV:6,inversion:7,brightness:8,colorSwitch:9,saturation:10,contrast:11,swapSides:12,mirror:13,crop:14,resize:15,random:1000};
export class Transformation {
  constructor(kind,env) {
    this.kind=kind;this.env=env;this.spec=specs[kind];this.name=this.spec.name;this.short_name=this.spec.short_name;this.ID=transformationIDs[kind];
    this.order=env.transforms.length;if(kind!=='openImage'&&this.order>100)throw new Error('Access violation: source list exceeds the original 100-item array.');this.source=Math.max(0,this.order-1);this.is_frozen=false;this.first_run=false;this.is_source_mask=false;this.is_result_mask=false;
    this.image_width=this.image_height=this.image_size=0;this.fileName='';this.fileType=-1;this.same=false;this.s=false;this.progress=0;this.randomized=false;
    this.new_sizes=new Array(8);this.fit_from=new Array(8);this.fit_to=new Array(8);this.readed_from_config=[false,false,false,false];this.bgColor=FXRGB(255,255,255);
    if(kind==='random')for(const name of ['alphar','alphag','alphab','minusAlphar','minusAlphag','minusAlphab','maskr','maskg','maskb']){let value;Object.defineProperty(this,name,{get(){if(value===undefined)throw new Error('Access violation: uninitialized native value '+name+'.');return value;},set(v){value=v;},configurable:true});}
    this.fxProgress={setTotal:n=>{this.total=n;},forceRefresh:()=>this.onprogress?.(this.progress,this.total)};
    this.controls={};
    for(const [name,spec] of Object.entries(this.spec.controls)) {
      let aa=spec.args;
      if(['List','Radio'].includes(spec.kind)&&aa[0]==='sources')aa=[env.transforms.map(t=>t.short_name)];
      const g=new generators[spec.kind](...aa);g.kind=spec.kind;g.key=this.spec.keys[name];this[name]=this.controls[name]=g;
      for(const method of ['setMinValue','setMaxValue','setValue'])if(method in spec)g[method](spec[method]==='true'?true:spec[method]==='false'?false:+spec[method]);
    }
    if(kind!=='openImage') {
      this.sourceData=this.controls.sourceData=new RandomGeneratorList(env.transforms.map(t=>t.short_name));this.sourceData.kind='List';this.sourceData.key='source';
      this.sourceData.setChecks('f'.repeat(Math.max(0,this.order-1))+'t');this.sourceData.real_position=this.order;
      Object.assign(this,modules[kind]);
      if(kind==='binaryThreshold') {for(const method of ['genValues','selfTest','setRandomized'])this[method]=modules.threshold[method];}
      const source=env.transforms[this.source];
      if(kind==='crop'||kind==='resize') {
        this.image_width=source.image_width;this.image_height=source.image_height;
        if(kind==='resize'){this.newWidth.setValue(this.image_width);this.newHeight.setValue(this.image_height);}
        else {for(const [g,size,v] of [[this.left,this.image_width,1],[this.right,this.image_width,3],[this.top,this.image_height,1],[this.bottom,this.image_height,3]]){g.setMaxValue(size-1);g.setValue(Math.trunc(size/4)*v);}}
      }
      if(kind==='colorSwitch'){this.r_to.setValue(1);this.g_to.setValue(2);this.b_to.setValue(0);}
      this.getDefaults();
    }
  }
  getImageWidth(){return this.image_width;}
  getImageHeight(){return this.image_height;}
  setRandomized(){}
  genValues(){this.sourceData.genIntValue(this.is_frozen);this.source=this.sourceData.getIntValue();return true;}
  selfTest(){return true;}
  resizeRules(){this.new_image_width=this.env.transforms[this.source].image_width;this.new_image_height=this.env.transforms[this.source].image_height;}
  resizeImage(){
    this.resizeRules();
    if(!this.image_data||this.image_width!==this.new_image_width||this.image_height!==this.new_image_height){
      this.image_width=this.new_image_width;this.image_height=this.new_image_height;this.image_size=Math.imul(this.image_width,this.image_height)>>>0;
      this.image_data=allocatePixels(this.image_size);return true;
    }
    return false;
  }
  createTransform(){this.resizeImage();this.doTransform();}
  calculate(){if(this.kind==='openImage')return false;if(this.genValues()&&this.selfTest()){this.resizeImage();this.doTransform();this.refreshControls?.();return true;}return false;}
  repaint(){this.calculate();this.renderImage?.();return true;}
  onCmdSame(){
    if(this.kind==='brightness'){this.s=!this.s;this.same.setValue(this.s);}
    else if(this.kind==='contrast'){this.same=!this.same;this.sameValue.setValue(this.same);}
    this.setRandomized();this.updateEnabled();
  }
  configurationChanged(name){
    if(name!=='sourceData'&&!['mirror','crop','resize'].includes(this.kind)&&(this.kind!=='random'||['resultSizeWidth','resultSizeHeight','shiftX','shiftY','sizeX','sizeY','rotation'].includes(name)))this.setRandomized();
    this.updateEnabled();
  }
  updateEnabled(){
    if(this.kind==='threshold'||this.kind==='binaryThreshold')for(const k of ['rg_g','rg_lg','rg_hg','rg_b','rg_lb','rg_hb'])this[k][this.same?'disable':'enable']();
    if(this.kind==='brightness'||this.kind==='contrast')for(const k of ['g','b'])this[k][(this.kind==='brightness'?this.s:this.same)?'disable':'enable']();
    if(this.kind==='random') {
      for(const k of ['sourceMask','sourceMaskApply','sourceMaskColor','suitSourceMaskX','suitSourceMaskY'])this[k][this.is_source_mask?'enable':'disable']();
      for(const k of ['resultMask','resultMaskColor','resultPixelPlacing','suitResultMaskX','suitResultMaskY'])this[k][this.is_result_mask?'enable':'disable']();
    }
    this.refreshControls?.();
  }
  parameterChanged(name){
    if(this.kind==='threshold'||this.kind==='binaryThreshold') {
      const color=name.match(/^rg_([lh]?)([rgb])$/)?.[2];
      if(color){const lo=this['rg_l'+color],cut=this['rg_'+color],hi=this['rg_h'+color];if(!name.startsWith('rg_h')){cut.setMinValue(lo.getIntValue()+1);lo.setMaxValue(cut.getIntValue()-1);}if(!name.startsWith('rg_l')){cut.setMaxValue(hi.getIntValue());hi.setMinValue(cut.getIntValue());}}
    }
    this.updateEnabled();
  }
  getDefaults(){this.readTransformation(this.env.defaults[this.name]||{},false);}
  readTransformation(s,saved=true){
    for(const [name,g] of Object.entries(this.controls)) {
      if(!g.key||name==='sourceData'&&!saved)continue;
      if(['brightness','contrast'].includes(this.kind)&&s.same_values_checked?.toLowerCase()==='yes'&&['g','b'].includes(name))continue;
      if(['threshold','binaryThreshold'].includes(this.kind)&&s.is_same?.toLowerCase()==='yes'&&/^rg_[lh]?[gb]$/.test(name))continue;
      if(this.kind==='random'&&((s.is_source_mask?.toLowerCase()!=='yes'&&['sourceMask','sourceMaskApply','sourceMaskColor','suitSourceMaskX','suitSourceMaskY'].includes(name))||(s.is_result_mask?.toLowerCase()!=='yes'&&['resultMask','resultMaskColor','resultPixelPlacing','suitResultMaskX','suitResultMaskY'].includes(name))))continue;
      if(this.kind==='random'&&['resultSizeWidth','resultSizeHeight','sizeX','sizeY'].includes(name)) {
        if(!(g.key+'_value' in s))continue;
        this.readed_from_config[['resultSizeWidth','resultSizeHeight','sizeX','sizeY'].indexOf(name)]=true;
      }
      g.readConfig(s,g.key);
    }
    if(this.kind==='threshold'||this.kind==='binaryThreshold')this.same=s.is_same?.toLowerCase()==='yes';
    if(this.kind==='brightness')this.s=this.same.getBoolValue();
    if(this.kind==='contrast')this.same=this.sameValue.getBoolValue();
    if(this.kind==='random') {
      this.is_source_mask=s.is_source_mask?.toLowerCase()==='yes';this.is_result_mask=s.is_result_mask?.toLowerCase()==='yes';
      if(s.background_color){const value=s.background_color;if(/^#[\da-f]{6}$/i.test(value))this.bgColor=FXRGB(parseInt(value.slice(1,3),16),parseInt(value.slice(3,5),16),parseInt(value.slice(5,7),16));else {const named=value.toLowerCase().replace(/\s/g,'');if(Object.hasOwn(colors,named))this.bgColor=colors[named];else if(Number.isFinite(+value))this.bgColor=+value>>>0;}}
      if(saved)this.first_run=true;
    }
    if(saved&&this.sourceData)this.source=this.sourceData.getIntValue();
    if(['brightness','contrast','threshold','binaryThreshold'].includes(this.kind))this.setRandomized();
    this.updateEnabled();
  }
  saveTransformation(){
    const s={};
    for(const [name,g] of Object.entries(this.controls)) {
      if(!g.key)continue;
      if((this.kind==='threshold'||this.kind==='binaryThreshold')&&this.same&&/^rg_[lh]?[gb]$/.test(name))continue;
      if(['brightness','contrast'].includes(this.kind)&&(this.kind==='brightness'?this.s:this.same)&&['g','b'].includes(name))continue;
      if(this.kind==='random'&&((!this.is_source_mask&&['sourceMask','sourceMaskApply','sourceMaskColor','suitSourceMaskX','suitSourceMaskY'].includes(name))||(!this.is_result_mask&&['resultMask','resultMaskColor','resultPixelPlacing','suitResultMaskX','suitResultMaskY'].includes(name))))continue;
      g.saveConfig(s,g.key);
    }
    if(this.kind==='threshold'||this.kind==='binaryThreshold')s.is_same=this.same?'yes':'no';
    if(this.kind==='random'){s.is_source_mask=this.is_source_mask?'yes':'no';s.is_result_mask=this.is_result_mask?'yes':'no';s.background_color='#'+[this.bgColor&255,(this.bgColor>>>8)&255,(this.bgColor>>>16)&255].map(n=>n.toString(16).padStart(2,'0')).join('');}
    return s;
  }
  setAsDefault(){this.env.defaults[this.name]=this.saveTransformation();this.env.persistDefaults();}
  rebuildSources(index){
    this.order=index;for(const name of ['sourceData','sourceMask','resultMask'])if(this[name])this[name].rebuildItems(this.env.transforms.slice(0,index).map(t=>t.short_name));
    this.env.rebuildWindow?.(this);
  }
  removeSource(index,newOrder){
    const items=this.env.transforms.slice(0,newOrder).map(t=>t.short_name);
    for(const name of ['sourceData','sourceMask','resultMask'])this[name]?.rebuildItems(items,index);
    // FOX calls its source-change handler after deleting a slot. In
    // constant mode that handler clears the old checked row without
    // choosing a new one. On Repaint, List resolves the empty mask to
    // its last slot. The two optional mask lists do not get this callback.
    if(this.sourceData&&!this.sourceData.random_type){
      this.sourceData.checks.fill(false);
      this.sourceData.checked_count=1;
      this.sourceData.max_value=0;
    }
    this.order=newOrder;
    this.env.rebuildWindow?.(this);
  }
}
