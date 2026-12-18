import { strToInt, strToFloat, roundExtended, rgbToColor, colorToARGB } from './Delphi.mjs';
import { Bitmap } from './GDI.mjs';

export const sizes=['800x600','1024x768','1280x1024','1600x1200'];
function tokens(line) {
  // Delphi TStringList.DelimitedText uses only byte values 1..32 as
  // whitespace. A quote opens a string only at the start of a field.
  const end=line.indexOf('\0');
  if(end>=0)line=line.slice(0,end);
  const fields=[];
  let i=0;
  while(i<line.length) {
    if(line.charCodeAt(i)<=32) {i++;continue;}
    if(line[i]!=='"') {
      const start=i++;
      while(i<line.length&&line.charCodeAt(i)>32)i++;
      fields.push(line.slice(start,i));
      continue;
    }
    let value='',closed=false;
    i++;
    while(i<line.length) {
      const ch=line[i++];
      if(ch==='"') {
        if(line[i]==='"')i++;
        else {closed=true;break;}
      }
      value+=ch;
    }
    // AnsiExtractQuotedStr subtracts the closing-quote byte even at EOF.
    fields.push(closed?value:value.slice(0,-1));
  }
  return fields;
}
export class TForm1 {
  constructor(ini, form3, decimalSeparator=',') {
    const s=ini.form4 || {};
    this.decimalSeparator=decimalSeparator;this.form3=form3;this.sizeIndex=Number(s.rozmery??0);this.sizeText=sizes[this.sizeIndex]??'';
    this.stretch=Number(s.roztahnout??1)!==0;
    this.backgroundMode=Number(s.pozadiCo??0);this.backgroundColor=Number(s.pozadiBarva??0xffffff);
    this.width=800;this.height=600;this.backgroundImage=new Bitmap(0,0);
    this.resize();
  }
  // 0046fad4: resize both bitmaps, fill only the solid-color bitmap.
  resize() {
    const at=this.sizeText.indexOf('x');
    // 0046a52c parses both components before 0046fad4 changes the canvas.
    const width=strToInt(at<0?'':this.sizeText.slice(0,at));
    const height=strToInt(at<0?this.sizeText:this.sizeText.slice(at+1));
    this.width=width;this.height=height;
    this.solid=new Bitmap(this.width,this.height,this.backgroundColor);
    // Image mode can be selected before any bitmap is loaded. There is
    // nothing to blit in that state, including into the BMP reserved bytes.
    if(this.backgroundImage.width&&this.backgroundImage.height)
      this.backgroundImage=new Bitmap(this.width,this.height).copy(this.backgroundImage);
  }
  render(forExport=false) {
    const bitmap=new Bitmap(this.width,this.height);
    // The Windows bitmap is initially opaque white. A background blit
    // replaces the reserved byte only where it actually copies a pixel.
    if(forExport&&this.backgroundMode===1) bitmap.reserved=new Uint8Array(this.width*this.height).fill(255);
    bitmap.copy(this.backgroundMode===0?this.solid:this.backgroundImage);
    let penWidth=1;
    for(const s of this.form3.strokes) {
      // TPen.SetWidth ignores negative values, retaining the preceding pen.
      if(s.width>=0)penWidth=s.width;
      bitmap.polyBezier(s.coords,penWidth,s.color);
    }
    return bitmap;
  }
  // 0046f0b8: Exit at invalid markers or an unlisted canvas size is intentional.
  Nastprojekt1Click(text) {
    const eof=text.indexOf('\x1a');
    if(eof>=0)text=text.slice(0,eof);
    const lines=text.split(/\r\n|\n|\r/);let at=0;
    if(!lines[at++]?.includes('<ppg v'))return false;
    if(!lines[at++]?.includes('<canvas>'))return false;
    const line=lines[at++]??'', canvas=tokens(line);
    if(canvas.length<3)return false;
    // 0046f212 converts the second character, before looking up the size.
    this.backgroundColor=strToInt(line[1]??'');this.backgroundMode=0;
    const index=sizes.indexOf(canvas[0]+'x'+canvas[1]);
    if(index===-1)return false;
    this.sizeIndex=index;this.sizeText=sizes[index];
    this.backgroundColor=rgbToColor(strToInt(canvas[2]));this.resize();
    if(!lines[at++]?.includes('<strokes>'))return false;
    this.form3.strokes.length=0;
    for(;at<lines.length;at++) {
      const line=lines[at].replaceAll('.',',');
      if(line.includes('</ppg>'))break;
      if(at===lines.length-1 && !line)break;
      const values=tokens(line), get=i=>{if(i>=values.length)throw new Error(`List index out of bounds (${i})`);return values[i];};
      const coords=Array.from({length:8},(_,i)=>roundExtended(strToFloat(get(i+2),this.decimalSeparator)));
      const width=roundExtended(strToFloat(get(1),this.decimalSeparator)),color=rgbToColor(strToInt(get(0)));
      this.form3.strokes.push({coords,width,color});
    }
    return true;
  }
  Uloitprojekt1Click() {
    if(!this.form3.strokes.length)throw new Error('Nebyla vygenerována žádná křivka. Není co ukládat.');
    return ['<ppg v1.1>','<canvas>',`${this.width} ${this.height} ${colorToARGB(this.backgroundColor)}`,'<strokes>',...this.form3.strokes.map(s=>[colorToARGB(s.color),s.width,...s.coords].join(' ')),'</ppg>',''].join('\r\n');
  }
  save(ini) {
    ini.form4={roztahnout:+this.stretch,rozmery:this.sizeIndex,pozadiCo:this.backgroundMode,pozadiBarva:this.backgroundColor};
  }
}
