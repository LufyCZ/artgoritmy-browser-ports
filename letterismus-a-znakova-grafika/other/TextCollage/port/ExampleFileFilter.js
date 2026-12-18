/*
 * @(#)ExampleFileFilter.java	1.9 99/04/23
 *
 * Copyright (c) 1998, 1999 by Sun Microsystems, Inc. All Rights Reserved.
 * 
 * Sun grants you ("Licensee") a non-exclusive, royalty free, license to use,
 * modify and redistribute this software in source and binary code form,
 * provided that i) this copyright notice and license appear on all copies of
 * the software; and ii) Licensee does not utilize the software in a manner
 * which is disparaging to Sun.
 * 
 * This software is provided "AS IS," without a warranty of any kind. ALL
 * EXPRESS OR IMPLIED CONDITIONS, REPRESENTATIONS AND WARRANTIES, INCLUDING ANY
 * IMPLIED WARRANTY OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE OR
 * NON-INFRINGEMENT, ARE HEREBY EXCLUDED. SUN AND ITS LICENSORS SHALL NOT BE
 * LIABLE FOR ANY DAMAGES SUFFERED BY LICENSEE AS A RESULT OF USING, MODIFYING
 * OR DISTRIBUTING THE SOFTWARE OR ITS DERIVATIVES. IN NO EVENT WILL SUN OR ITS
 * LICENSORS BE LIABLE FOR ANY LOST REVENUE, PROFIT OR DATA, OR FOR DIRECT,
 * INDIRECT, SPECIAL, CONSEQUENTIAL, INCIDENTAL OR PUNITIVE DAMAGES, HOWEVER
 * CAUSED AND REGARDLESS OF THE THEORY OF LIABILITY, ARISING OUT OF THE USE OF
 * OR INABILITY TO USE SOFTWARE, EVEN IF SUN HAS BEEN ADVISED OF THE
 * POSSIBILITY OF SUCH DAMAGES.
 * 
 * This software is not designed or intended for use in on-line control of
 * aircraft, air traffic, aircraft navigation or aircraft communications; or in
 * the design, construction, operation or maintenance of any nuclear
 * facility. Licensee represents and warrants that it will not use or
 * redistribute the Software for such purposes.
 */
// The application uses exactly one extension per filter, so Hashtable enumeration order is immaterial.
export class ExampleFileFilter {
  constructor() {
    this.filters = new Map(); this.description = null;
    this.fullDescription = null; this.useExtensionsInDescription = true;
  }
  accept(file) {
    if (file == null) return false;
    if (file.directory) return true;
    const extension = this.getExtension(file);
    return extension !== null && this.filters.has(extension);
  }
  getExtension(file) {
    if (file == null) return null;
    const filename = (typeof file === 'string' ? file : file.name).split('/').pop();
    const i = filename.lastIndexOf('.');
    return i > 0 && i < filename.length - 1 ? filename.substring(i + 1).toLowerCase() : null;
  }
  addExtension(extension) { this.filters.set(extension.toLowerCase(), this); this.fullDescription = null; }
  getDescription() {
    if (this.fullDescription === null) {
      if (this.description === null || this.isExtensionListInDescription()) {
        const extensions = [...this.filters.keys()];
        this.fullDescription = this.description === null ? '(' : this.description + ' (';
        if (!extensions.length) throw new Error('java.util.NoSuchElementException: Hashtable Enumerator');
        this.fullDescription += '.' + extensions[0] + extensions.slice(1).map((extension) => ', ' + extension).join('') + ')';
      } else this.fullDescription = this.description;
    }
    return this.fullDescription;
  }
  setDescription(description) { this.description = description; this.fullDescription = null; }
  setExtensionListInDescription(value) { this.useExtensionsInDescription = value; this.fullDescription = null; }
  isExtensionListInDescription() { return this.useExtensionsInDescription; }
}
