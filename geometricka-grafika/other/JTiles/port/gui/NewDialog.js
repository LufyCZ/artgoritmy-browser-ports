import {parseIntJava} from '../Java.js';
import {element,modal,showInputErrorDialog} from './Dialogs.js';
export async function NewDialog(){const d=modal('Nový projekt',{cancel:false,cycleFocus:true}),inputs={};
  d.dialog.classList.add('new-dialog');
  for(const [key,label,value]of [['name','Název:','Bez názvu'],['rows','Počet řádků:','40'],['cols','Počet sloupců:','40'],['width','Šířka buňky [px]:','15'],['height','Výška buňky [px]:','15'],['space','Šířka mezery [px]:','2'],['margin','Okraj [px]:','10'],['corners','Zaoblení rohů [px]:','6']]){const input=element('input',{type:'text',id:'new-'+key,value});input.onfocus=()=>input.select();inputs[key]=input;d.body.append(element('label',{htmlFor:input.id},label),input);}
  let result;d.validate=()=>{try{result={name:inputs.name.value};for(const key of ['rows','cols','width','height','space','margin','corners'])result[key]=parseIntJava(inputs[key].value);if(!result.name.replace(/^[\x00-\x20]+|[\x00-\x20]+$/g,'').length)throw new Error();return true;}catch{showInputErrorDialog();return false;}};
  d.buttons.classList.add('new-buttons');return await d.show()?result:null;
}
