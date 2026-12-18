import {pdfThumbnail} from './PdfThumbnail.js';
import {pdfSignature} from './PdfSignature.js';

// Container, XMP profile and packet boundaries follow ImageMagick 7.0.6-7.
// Copyright ImageMagick Studio LLC. See ImageMagick-LICENSE.txt.
const enc = new TextEncoder();
const producer = 'file:///mingw64/share/doc/ImageMagick-7/index.html';
const filter = '/Filter [ /RunLengthDecode ]\n';
const pad2 = n => String(n).padStart(2, '0');

export function pdfPackbits(bytes) {
  const out = new Uint8Array(bytes.length + Math.ceil(bytes.length/127) + 8);
  let at=0, pos=0;
  while (pos < bytes.length) {
    const remaining = bytes.length-pos;
    const same = at => bytes[at] === bytes[at+1] && bytes[at] === bytes[at+2];
    if (remaining >= 3 && same(pos)) {
      let n=3;
      while (n < 127 && n < remaining && bytes[pos] === bytes[pos+n]) n++;
      out[at++]=257-n;
      out[at++]=bytes[pos];
      pos+=n;
    } else {
      let n=remaining;
      if (remaining > 3) {
        n=1;
        const limit=Math.min(127,remaining-3);
        while (n < limit && !same(pos+n)) n++;
      }
      out[at++]=n-1;
      out.set(bytes.subarray(pos,pos+n),at);
      at+=n;
      pos+=n;
    }
  }
  out[at++]=128;
  return out.subarray(0,at);
}

function isGray(data) {
  for (let i=0; i<data.length; i+=4) if (data[i] !== data[i+1] || data[i] !== data[i+2]) return false;
  return true;
}

function utf16Title(title) {
  // The old Windows writer copies the UTF-8 bytes as code units if the
  // filename includes a four-byte character it cannot convert.
  const fallback = /[\u{10000}-\u{10ffff}]/u.test(title);
  const input = fallback ? enc.encode(title) : title;
  const output = new Uint8Array(2 + 2*(input.length + Number(!fallback)));
  const view = new DataView(output.buffer);
  view.setUint16(0,0xfeff);
  for (let i=0; i<input.length; i++) view.setUint16(2+i*2,fallback ? input[i] : input.charCodeAt(i));
  return output;
}

function dates(time) {
  const y=time.getFullYear(), m=pad2(time.getMonth()+1), d=pad2(time.getDate());
  const h=pad2(time.getHours()), min=pad2(time.getMinutes()), s=pad2(time.getSeconds());
  const offset=-time.getTimezoneOffset(), sign=offset < 0 ? '-' : '+';
  return {
    info: `D:${y}${m}${d}${h}${min}${s}`,
    xmp: `${y}-${m}-${d}T${h}:${min}:${s}${sign}${pad2(Math.floor(Math.abs(offset)/60))}:${pad2(Math.abs(offset)%60)}`,
  };
}

function xmpProfile(title, date) {
  title=title.replace(/[()\\]/g,'\\$&');
  return `<?xpacket begin="\ufeff" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/" x:xmptk="Adobe XMP Core 4.0-c316 44.253921, Sun Oct 01 2006 17:08:23">
   <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
      <rdf:Description rdf:about=""
            xmlns:xap="http://ns.adobe.com/xap/1.0/">
         <xap:ModifyDate></xap:ModifyDate>
         <xap:CreateDate></xap:CreateDate>
         <xap:MetadataDate>${date}</xap:MetadataDate>
         <xap:CreatorTool>${producer}</xap:CreatorTool>
      </rdf:Description>
      <rdf:Description rdf:about=""
            xmlns:dc="http://purl.org/dc/elements/1.1/">
         <dc:format>application/pdf</dc:format>
         <dc:title>
           <rdf:Alt>
              <rdf:li xml:lang="x-default">${title}</rdf:li>
           </rdf:Alt>
         </dc:title>
      </rdf:Description>
      <rdf:Description rdf:about=""
            xmlns:xapMM="http://ns.adobe.com/xap/1.0/mm/">
         <xapMM:DocumentID>uuid:6ec119d7-7982-4f56-808d-dfe64f5b35cf</xapMM:DocumentID>
         <xapMM:InstanceID>uuid:a79b99b4-6235-447f-9f6c-ec18ef7555cb</xapMM:InstanceID>
      </rdf:Description>
      <rdf:Description rdf:about=""
            xmlns:pdf="http://ns.adobe.com/pdf/1.3/">
         <pdf:Producer>${producer}</pdf:Producer>
      </rdf:Description>
      <rdf:Description rdf:about=""
            xmlns:pdfaid="http://www.aiim.org/pdfa/ns/id/">
         <pdfaid:part>3</pdfaid:part>
         <pdfaid:conformance>B</pdfaid:conformance>
      </rdf:Description>
   </rdf:RDF>
</x:xmpmeta>
<?xpacket end="w"?>
`;
}

export function encodePdf(rgba, width, height, filename, archival = false, now = new Date()) {
  const gray=isGray(rgba), count=width*height;
  const color=new Uint8Array(count*(gray ? 1 : 3)), alpha=new Uint8Array(count);
  for (let i=0, at=0, p=0; i<count; i++, p+=4) {
    color[at++]=rgba[p];
    if (!gray) {
      color[at++]=rgba[p+1];
      color[at++]=rgba[p+2];
    }
    alpha[i]=rgba[p+3];
  }
  const thumb=pdfThumbnail(rgba,width,height);
  const img=pdfPackbits(color), small=pdfPackbits(thumb.color), mask=pdfPackbits(alpha);
  const signature=pdfSignature(rgba,gray), title=filename.replace(/\.[^.]*$/, '');
  const date=dates(now);
  const parts=[], offsets=[];
  let length=0;
  const add=part => {
    const bytes=typeof part === 'string' ? enc.encode(part) : part;
    parts.push(bytes);
    length+=bytes.length;
  };
  const object=(...body) => {
    offsets.push(length);
    add(`${offsets.length} 0 obj\n`);
    body.forEach(add);
    add('endobj\n');
  };
  const dict=text => `<<\n${text}>>\n`;
  const stream=(header, data) => [dict(header),'stream\n',data,'\nendstream\n'];
  const r=id => `${id+Number(archival)} 0 R`;
  const size=(w,h) => `/Width ${w}\n/Height ${h}\n`;
  const content=`q\n${width} 0 0 ${height} 0 0 cm\n/Im0 Do\nQ\n`;
  const imageHeader='/Type /XObject\n/Subtype /Image\n';
  add(archival ? '%PDF-1.6 \n' : '%PDF-1.4 \n');
  if (archival) add(Uint8Array.of(37,0xe2,0xe3,0xcf,0xd3,10));
  object(dict((archival ? '/Metadata 2 0 R\n' : '')+`/Pages ${r(2)}\n/Type /Catalog\n`));
  if (archival) {
    const xmp=enc.encode(xmpProfile(title,date.xmp));
    object(...stream(`/Subtype /XML\n/Length ${xmp.length}\n/Type /Metadata\n`,xmp));
  }
  object(dict(`/Type /Pages\n/Kids [ ${r(3)} ]\n/Count 1\n`));
  object(dict(`/Type /Page\n/Parent ${r(2)}\n/Resources <<\n/XObject << /Im0 ${r(8)} >>\n/ProcSet ${r(6)} >>\n`+
    `/MediaBox [0 0 ${width} ${height}]\n/CropBox [0 0 ${width} ${height}]\n/Contents ${r(4)}\n/Thumb ${r(11)}\n`));
  object(...stream(`/Length ${r(5)}\n`,content));
  object(`${content.length}\n`);
  object('[ /PDF /Text /ImageC ]\n');
  object(dict(''));
  object(...stream(imageHeader+'/Name /Im0\n'+filter+size(width,height)+
    `/ColorSpace ${r(10)}\n/BitsPerComponent 8\n/SMask ${r(15)}\n/Length ${r(9)}\n`,img));
  object(`${img.length}\n`);
  object(gray ? '/DeviceGray\n' : '/DeviceRGB\n');
  object(...stream(filter+size(thumb.width,thumb.height)+
    `/ColorSpace ${r(10)}\n/BitsPerComponent 8\n/Length ${r(12)}\n`,small));
  object(`${small.length}\n`);
  object(dict(''));
  object(`${small.length}\n`);
  object(...stream(imageHeader+'/Name /Ma0\n'+filter+size(width,height)+
    `/ColorSpace /DeviceGray\n/BitsPerComponent 8\n/Length ${r(16)}\n`,mask));
  object(`${mask.length}\n`);
  object('<<\n/Title (',utf16Title(title),`)\n/CreationDate (${date.info})\n/ModDate (${date.info})\n/Producer (${producer})\n>>\n`);
  const xref=length;
  const sizeOfIndex=offsets.length+1;
  add(`xref\n0 ${sizeOfIndex}\n0000000000 65535 f \n`);
  add(offsets.map(offset => `${String(offset).padStart(10,'0')} 00000 n \n`).join(''));
  add(`trailer\n<<\n/Size ${sizeOfIndex}\n/Info ${r(17)}\n/Root 1 0 R\n/ID [<${signature}> <${signature}>]\n>>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(parts,{type:'application/pdf'});
}
