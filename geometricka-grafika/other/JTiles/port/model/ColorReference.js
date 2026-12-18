// Rendering uses packed ARGB, but Java serialization also observes which
// Color objects are shared. Keep those references alongside each packed field.
const stored = new WeakMap();
export const colorClass = 'java.awt.Color';
export const swingColorClass = 'javax.swing.plaf.ColorUIResource';

export function newColor(value, className = colorClass) {
  return Object.freeze({className,value:value|0,falpha:0,cs:null,frgbvalue:null,fvalue:null});
}
export const blackColor = newColor(0xff000000);
export const whiteColor = newColor(0xffffffff);
export const asColor = color => typeof color==='number' ? newColor(color) : color;
export const argb = color => typeof color==='number' ? color : color?.value ?? null;

export function setColorReference(owner, key, color) {
  const ref = asColor(color);
  stored.set(owner,ref);
  owner[key] = argb(ref);
  return ref;
}

export function colorReference(owner, key) {
  const value = owner[key], ref = stored.get(owner);
  if (value == null) return null;
  if (ref && (ref.value|0)===(value|0)) return ref;
  return setColorReference(owner,key,value);
}
