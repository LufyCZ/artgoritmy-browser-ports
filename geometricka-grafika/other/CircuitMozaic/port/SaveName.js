import {circuitOpenName} from './OpenName.js';

// The VCL picker and the application apply separate filename rules.
const suffixes={pattern:'.DAT',jpeg:'.jpg',bmp:'.bmp'};

export function circuitSaveTarget(draft,kind) {
  const suffix=suffixes[kind],writerSuffix=suffix.toLowerCase();
  const name=circuitOpenName(draft);
  if(!name)return null;
  const picker=name.toLowerCase().endsWith(writerSuffix)?name:name+suffix;
  return {picker,output:picker.includes(writerSuffix)?picker:picker+writerSuffix};
}

export function circuitImageFilterDraft(draft,type) {
  if(!draft.trim())return draft;
  const suffix=suffixes[type];
  if(draft.endsWith('"'))return draft+suffix;
  const dot=draft.lastIndexOf('.');
  const separator=Math.max(draft.lastIndexOf('/'),draft.lastIndexOf('\\'));
  return (dot>separator?draft.slice(0,dot):draft)+suffix;
}
