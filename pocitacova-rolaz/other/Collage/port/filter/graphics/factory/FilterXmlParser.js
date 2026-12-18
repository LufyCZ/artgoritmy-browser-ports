import {Filter} from './Filter.js';
import {createValueFromString,types} from './types/Type.js';
import {ModuleBlending} from './modules/ModuleBlending.js';
import {ModuleBlur} from './modules/ModuleBlur.js';
import {ModuleClear} from './modules/ModuleClear.js';
import {ModuleCollage} from './modules/ModuleCollage.js';
import {ModuleConvolution} from './modules/ModuleConvolution.js';
import {ModuleGrayscale} from './modules/ModuleGrayscale.js';
import {ModuleInversion} from './modules/ModuleInversion.js';
import {ModuleStepsToneCurve} from './modules/ModuleStepsToneCurve.js';
import {ModuleThreshold} from './modules/ModuleThreshold.js';
import {ModuleToneCurve} from './modules/ModuleToneCurve.js';
export const modules={BLENDING:ModuleBlending,BLUR:ModuleBlur,CLEAR:ModuleClear,COLLAGE:ModuleCollage,CONVOLUTION:ModuleConvolution,GRAYSCALE:ModuleGrayscale,INVERSION:ModuleInversion,TC_STEPS:ModuleStepsToneCurve,THRESHOLD:ModuleThreshold,TONE_CURVE:ModuleToneCurve};
export function xmlDocument(xml){const doc=new DOMParser().parseFromString(xml,'application/xml');if(doc.querySelector('parsererror'))throw Error(doc.querySelector('parsererror').textContent);return doc;}
export function required(el,key,message){if(!el.hasAttribute(key))throw Error(message);return el.getAttribute(key);}
export function parseFilter(xml){
 const doc=xmlDocument(xml),root=doc.querySelector('filter');if(!root)return null;
 const filter=new Filter(required(root,'id','Attribute id missing.'),required(root,'name','Attribute name missing.'));
 for(const el of root.querySelectorAll(':scope > parameters > parameter')){
   const type=el.getAttribute('type');if(!types.includes(type))throw Error('Unknown attribute type ('+type+').');
   const variable=required(el,'variable','Attribute variable missing.'),caption=required(el,'caption','Attribute caption missing.');
   const raw=required(el,'defaultValue','Attribute default value missing.');
   if(['INT_ARRAY','FLOAT_ARRAY','PICTURE'].includes(type))throw Error('Type '+type+' not allowed for parameter.');
   const limits={};if(type==='INT'||type==='FLOAT')for(const k of ['min','max']){const v=createValueFromString(el.getAttribute(k),type);if(v)limits[k]=v;}
   let defaultValue;try{defaultValue=createValueFromString(raw,type);}catch(e){throw Error('Bad number format of default value ('+e.message+').');}
   if(!defaultValue)throw Error('Bad format of default value.');
   filter.addParameter({type,variable,caption,description:el.getAttribute('description')||'',defaultValue,limits});
 }
 for(const el of root.querySelectorAll(':scope > values > value')){
   const name=required(el,'variable','Value variable missing.'),type=required(el,'type','Value type missing.'),raw=required(el,'value','Value data missing.');
   if(!types.includes(type))throw Error('Unknown parameter type ('+type+').');
   const value=createValueFromString(raw,type);if(!value)throw Error('Bad value format ('+raw+').');filter.addConstant(name,value);
 }
 for(const el of root.querySelectorAll(':scope > modules > module')){
   const type=required(el,'type','Module type attribute missing.'),output=required(el,'outputVariable','Module output variable attribute missing.');
   if(!modules[type])throw Error('Unknown module type ('+type+').');
   const conns=Array.from(el.querySelectorAll('connection'),c=>({to:required(c,'input','Connection input missing.'),from:required(c,'variable','Connection variable missing.')}));
   filter.addModule(new modules[type](),conns,output);
 }
 return filter;
}
