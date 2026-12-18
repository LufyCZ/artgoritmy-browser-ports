import {Preset} from './Preset.js';
import {xmlDocument,required} from './FilterXmlParser.js';
import {types,createValueFromString} from './types/Type.js';
export function parsePresets(file,xml){
 return Array.from(xmlDocument(xml).querySelectorAll('presets > preset'),el=>{
  const preset=new Preset(required(el,'filterId','Attribute filterId missing.'),required(el,'name','Attribute name missing.'),file,{});
  for(const p of el.querySelectorAll('parameter')){
   const type=p.getAttribute('type');if(!types.includes(type))throw Error('Unknown type ('+type+').');
   const key=required(p,'parId','Attribute parId missing.'),raw=required(p,'value','Attribute value missing.');
   let value;try{value=createValueFromString(raw,type);}catch(e){throw Error('Bad number format of default value ('+e.message+').');}if(!value)throw Error('Bad format of default value.');preset.values[key]=value;
  }
  return preset;
 });
}
