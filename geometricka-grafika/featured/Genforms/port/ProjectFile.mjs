import {QuadTree,childNames} from './QuadTree.mjs';
import {FillLine} from './FillLine.mjs';
import {xmlDocument,element as el,documentXML} from './XMLserial.mjs';
const hasName = (node, name) => !node.namespaceURI && node.localName === name;
const children = node => Array.from(node?.children ?? []);
const child = (node, name) => children(node).find(element => hasName(element, name));
const entries = (node, name) => children(node).filter(element => hasName(element, name));
const content = (node, name, fallback) => child(node, name)?.textContent ?? fallback;
function decodeProjectXML(buffer) {
  const data = new DataView(buffer);
  const marker = data.byteLength >= 4 ? data.getUint32(0) : 0;
  if (marker === 0xfffe0000 || marker === 0x0000feff) {
    if (data.byteLength % 4) throw new Error('Invalid UTF-32 project length');
    const littleEndian = marker === 0xfffe0000;
    let text = '';
    for (let offset = 4; offset < data.byteLength; offset += 4) {
      text += String.fromCodePoint(data.getUint32(offset, littleEndian));
    }
    // The original reader treats an explicit generic UTF-32 declaration as little-endian.
    if (!littleEndian && /^<\?xml\s+[^?]*\bencoding\s*=\s*(['"])utf-32\1/i.test(text)) {
      throw new Error('Invalid UTF-32 declaration for a big-endian project');
    }
    return text;
  }
  const bom = data.byteLength >= 2 ? data.getUint16(0) : 0;
  const encoding = bom === 0xfffe ? 'utf-16le' : bom === 0xfeff ? 'utf-16be' : 'utf-8';
  return new TextDecoder(encoding, {fatal: true}).decode(buffer);
}
const number=(node,name)=>{
  const text=content(node,name,"0").trim();
  if(!/^[+-]?\d+$/.test(text)) throw new Error();
  const value=Number(text);
  if(value < -2147483648 || value > 2147483647) throw new Error();
  return value;
};
const readPoint=node=>({X:number(node,"X"),Y:number(node,"Y")});
const pointXML=p=>el("X",p.X)+el("Y",p.Y);
function readTree(node) {
  if(!node || node.getAttribute("xsi:nil")==="true") return null;
  const d=child(node,"Dimensions"), rect={...readPoint(d),Width:number(d,"Width"),Height:number(d,"Height")};
  const tree=new QuadTree(rect);
  for(const name of childNames) tree[name]=readTree(child(node,name));
  return tree;
}
function treeXML(tree) {
  const d=tree.Dimensions;
  const dimensions=el("Location",pointXML(d))+el("Size",el("Width",d.Width)+el("Height",d.Height))+pointXML(d)+el("Width",d.Width)+el("Height",d.Height);
  return el("Dimensions",dimensions)+childNames.map(name=>tree[name]?el(name,treeXML(tree[name])):"").join("");
}
export class ProjectFile {
  constructor() { this.Q=null; this.CX=0; this.CY=0; this.Size=0; this.MethodSettings=Array(6).fill(0n); this.SelectedMethod=0; this.FillOrder=[]; }
  static Load(source) {
    try {
      const text = typeof source === 'string' ? source : decodeProjectXML(source);
      const node=xmlDocument(text,"ProjectFile"); if(!node || node.namespaceURI) return null;
      const p=new ProjectFile();
      const list=child(node,"ListOfQuadTrees");
      if(list && list.getAttribute("xsi:nil")!=="true") p.Q=entries(list,"QuadTree").map(readTree);
      for(const name of ["CX","CY","Size","SelectedMethod"]) p[name]=number(node,name);
      const settings=child(node,"MethodSettings");
      if(settings) p.MethodSettings=entries(settings,"unsignedLong").map(n=>{
        if(!/^\s*\+?\d+\s*$/.test(n.textContent)) throw new Error();
        const v=BigInt(n.textContent); if(v<0n || v>18446744073709551615n) throw new Error(); return v;
      });
      p.FillOrder=entries(child(node,"FillOrder"),"FillLine").map(n=>{
        const line=new FillLine();
        if(child(n,"Start")) line.Start=readPoint(child(n,"Start"));
        if(child(n,"End")) line.End=readPoint(child(n,"End"));
        const real=content(n,"Real","true").trim();
        if(!["true","false","1","0"].includes(real)) throw new Error();
        line.Real=real==="true" || real==="1";
        return line;
      });
      return p;
    } catch { return null; }
  }
  Save() {
    const trees=this.Q ? el("ListOfQuadTrees",this.Q.map(q=>q?el("QuadTree",treeXML(q)):'<QuadTree xsi:nil="true" />').join("")) : "";
    const lines=this.FillOrder.map(l=>el("FillLine",el("Start",pointXML(l.Start))+el("End",pointXML(l.End))+el("Real",l.Real))).join("");
    return documentXML("ProjectFile",trees+el("CX",this.CX)+el("CY",this.CY)+el("Size",this.Size)+el("MethodSettings",this.MethodSettings.map(n=>el("unsignedLong",n)).join(""))+el("SelectedMethod",this.SelectedMethod)+(lines?el("FillOrder",lines):"<FillOrder />"));
  }
}
