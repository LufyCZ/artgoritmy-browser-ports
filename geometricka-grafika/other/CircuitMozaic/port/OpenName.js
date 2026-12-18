export function circuitPath(draft) {
  let name=draft.trim();
  if(name.startsWith('"')&&name.endsWith('"'))name=name.slice(1,-1);
  return name;
}

// The Open picker supplies no suffix.
export const circuitOpenName=draft=>circuitPath(draft).split(/[\\/]/).at(-1);
