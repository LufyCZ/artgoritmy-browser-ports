import {readFirstProfileSection,readProfileInteger,writeProfileSection} from './profile-preset.mjs';
export {parseProfileInteger as parseFilterInteger} from './profile-preset.mjs';

export function decodeFilterPreset(text){
  const values=readFirstProfileSection(text,'filter');
  const tab=Math.trunc(((readProfileInteger(values.get('dimension'),3)&0xff)-3)/2);
  if(tab< -1||tab>3)throw new RangeError('Tab index out of bounds.');
  const size=2*tab+3;
  return {
    size,coefficient:values.get('coefficient')??'1',bias:values.get('bias')??'0',
    cells:Array.from({length:size*size},(_,i)=>values.get(`h${i%size}-${Math.floor(i/size)}`)??'0'),
  };
}

export function encodeFilterPreset({size,coefficient,bias,cells}){
  const entries=[['Dimension',String(size)],['Coefficient',coefficient],['Bias',bias]];
  for(let col=0;col<size;col++)for(let row=0;row<size;row++){
    entries.push([`H${col}-${row}`,cells[row*size+col]]);
  }
  return writeProfileSection('Filter',entries);
}
