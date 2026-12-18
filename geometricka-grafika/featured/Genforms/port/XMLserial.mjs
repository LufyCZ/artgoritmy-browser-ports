export function xmlDocument(text,root) {
  const doc=new DOMParser().parseFromString(text,"application/xml");
  if(doc.querySelector("parsererror") || doc.documentElement.localName!==root) return null;
  return doc.documentElement;
}
export const child=(node,name)=>Array.from(node?.children ?? []).find(n=>n.localName===name);
export const content=(node,name,fallback="")=>child(node,name)?.textContent ?? fallback;
export const escapeXML=s=>String(s).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&apos;");
export const element=(name,value)=>`<${name}>${value}</${name}>`;
export const documentXML=(name,value)=>'\ufeff<?xml version="1.0" encoding="utf-8"?>'+`<${name} xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:xsd="http://www.w3.org/2001/XMLSchema">${value}</${name}>`;
