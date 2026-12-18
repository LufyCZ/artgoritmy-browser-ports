// Swing wildcards are ASCII case-insensitive. Match one filename without
// using an unbounded regexp.
const one = char => !/[\n\r\u0085\u2028\u2029]/.test(char);
const otherCase = char => {
  if (/[A-Z]/.test(char)) return char.toLowerCase();
  if (/[a-z]/.test(char)) return char.toUpperCase();
  return char;
};
const escapedWildcard = char => char !== undefined && '*?[]'.includes(char);

export function isFileGlob(name, windows) {
  return (windows ? /[?*]/ : /[?*\[]/).test(name);
}

export function compileFileGlob(pattern, windows = false) {
  if (windows && pattern.endsWith('*.*')) pattern = pattern.slice(0, -2);
  const chars = Array.from(pattern), tokens = [];
  for (let i=0; i<chars.length; i++) {
    let char = chars[i];
    if (char === '*') {
      if (tokens.at(-1) !== '*') tokens.push('*');
    } else if (char === '?') tokens.push(one);
    else if (!windows && char === '[') {
      const negate = chars[i+1] === '!' || chars[i+1] === '^';
      i += negate ? 2 : 1;
      let members = '';
      if (chars[i] === ']') { members = '\\]'; i++; }
      for (; i<chars.length && chars[i]!==']'; i++) {
        const member = chars[i];
        if (member === '\\' && escapedWildcard(chars[i+1])) {
          const literal = chars[++i];
          members += literal === '[' || literal === ']' ? '\\' + literal : literal;
        } else members += member === '\\' || member === '[' || member === '^' ? '\\' + member : member;
      }
      if (i===chars.length || !members) return null;
      let group;
      try { group = new RegExp(`^[${members}]$`, 'u'); }
      catch { return null; }
      tokens.push(value => (group.test(value) || group.test(otherCase(value))) !== negate);
    } else {
      if (!windows && char === '\\' && (escapedWildcard(chars[i+1]) || (i===0 && chars[1]==='~'))) char = chars[++i];
      const folded = otherCase(char);
      tokens.push(value => value === char || value === folded);
    }
  }
  return name => {
    const text = Array.from(name);
    let i=0, token=0, star=-1, retry=0;
    while (i<text.length) {
      if (tokens[token] === '*') {
        star = token++;
        retry = i;
      } else if (tokens[token]?.(text[i])) {
        token++;
        i++;
      } else if (star>=0 && retry<text.length && one(text[retry])) {
        token = star+1;
        i = ++retry;
      } else return false;
    }
    if (tokens[token] === '*') token++;
    return token === tokens.length;
  };
}
