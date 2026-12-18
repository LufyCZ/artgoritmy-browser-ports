import {xmlDocument} from '../graphics/factory/FilterXmlParser.js';
export class XmlTransformer{
 constructor(file,xml){this.file=file;this.doc=xmlDocument(xml);}
 saveChanges(){localStorage.setItem('Collage/file/'+this.file,new XMLSerializer().serializeToString(this.doc));}
}
