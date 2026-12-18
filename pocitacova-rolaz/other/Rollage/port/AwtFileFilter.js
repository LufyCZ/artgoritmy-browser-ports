import { captureMatcher } from './AwtCaptureMatcher.js';
import {
  bmpLetterOrDigit, supplementaryLetterOrDigit, bmpNonSpacingMark, supplementaryNonSpacingMark
} from './Java8WordRanges.mjs';

// XAWT expands glob characters before passing the expression to Java Pattern.
const posix = {
  Lower: 'a-z', Upper: 'A-Z', ASCII: '\\x00-\\x7f', Alpha: 'A-Za-z', Digit: '0-9',
  Alnum: 'A-Za-z0-9', Punct: '\\x21-\\x2f\\x3a-\\x40\\x5b-\\x60\\x7b-\\x7e',
  Graph: '\\x21-\\x7e', Print: '\\x20-\\x7e', Blank: ' \\t',
  Cntrl: '\\x00-\\x1f\\x7f', XDigit: '0-9A-Fa-f', Space: ' \\t\\n\\x0b\\f\\r'
};
const javaVerticalSpace = '\\n\\x0b\\f\\r\\x85\\u2028\\u2029';
const javaHorizontalSpace = '\\t \\xa0\\u1680\\u180e\\u2000-\\u200a\\u202f\\u205f\\u3000';
const endOfInput = '(?![\\s\\S])';
const endBeforeTerminator = `(?=(?:\\r\\n|(?<!\\r)\\n|[\\r\\x85\\u2028\\u2029])?${endOfInput})`;
// Java consumes CRLF together even if the remaining pattern then fails.
const lineEnding = '(?:\\r\\n|\\r(?!\\n)|[\\n\\x0b\\f\\x85\\u2028\\u2029])';
const escapeToken = /\\(?:[pP]\{[^}]*\}|x\{[\da-fA-F]+\}|x[\da-fA-F]{2}|u[\da-fA-F]{4}|0(?:[0-3][0-7]{2}|[0-7]{1,2})|[\s\S])/y;
const repetition = /([+*]|\{\d+(?:,\d*)?\})(\+)?/y;
// Java 8's default boundary recognizes letters and decimal digits even
// though its default \w is ASCII. The scan for a base before a nonspacing
// mark steps by UTF-16 units, so a surrogate pair stops that scan.
const javaWord = `[${bmpLetterOrDigit}${supplementaryLetterOrDigit}_]`;
const bmpBase = `[${bmpLetterOrDigit}]`;
const bmpMark = `[${bmpNonSpacingMark}]`;
const javaMark = `[${bmpNonSpacingMark}${supplementaryNonSpacingMark}]`;
const leftWord = `(?:(?<=${javaWord})|(?<=${bmpBase}${bmpMark}+))`;
const rightWord = `(?:(?=${javaWord})|(?<=${bmpBase}${bmpMark}*)(?=${javaMark}))`;
const wordBoundary = `(?:${leftWord}(?!${rightWord})|(?!${leftWord})${rightWord})`;
const nonWordBoundary = `(?!${wordBoundary})`;
const assertions = new Set(['^', nonWordBoundary, endOfInput, endBeforeTerminator]);
const codePointLiteral = code => `\\u{${code.toString(16)}}`;
const literal = char => codePointLiteral(char.codePointAt(0));
const regexAtom = source => assertions.has(source) ? `(?:${source})` : source;
const plainCharacter = char => char === '.' ? '[^\\n\\r\\x85\\u2028\\u2029]' :
  char === '$' ? endBeforeTerminator : char === ']' ? '\\]' : char;
function hasChoice(atom) {
  if (atom.kind === 'group') return atom.alternatives.length > 1 || atom.alternatives[0].some(hasChoice);
  return atom.kind === 'repeat' && (atom.min !== atom.max || hasChoice(atom.atom));
}

export function awtFileFilter(filter) {
  if (filter === '*') return () => true;
  const pattern = `^${filter.replaceAll('.', '\\.').replaceAll('?', '.').replaceAll('*', '.*')}$`;
  const mayUsePossessive = /[+*}]\+/.test(pattern);
  const mayUseReference = /\\[1-9]/.test(pattern);
  let at = 0;
  function readEscape(inClass, rangeEnd = false) {
    escapeToken.lastIndex = at;
    const token = escapeToken.exec(pattern)?.[0];
    if (!token) throw new SyntaxError('Incomplete filter escape');
    at += token.length;
    if (token === '\\Q') {
      const end = pattern.indexOf('\\E', at);
      const text = pattern.slice(at, end < 0 ? pattern.length : end);
      at = end < 0 ? pattern.length : end + 2;
      return Array.from(text, literal).join('');
    }
    if (token[1] === 'p' || token[1] === 'P') {
      const name = token.slice(3, -1);
      if (Object.hasOwn(posix, name)) return `[${token[1] === 'P' ? '^' : ''}${posix[name]}]`;
    }
    if (token[1] === '0') {
      if (token.length === 2) throw new SyntaxError('Illegal octal filter escape');
      return codePointLiteral(Number.parseInt(token.slice(2), 8));
    }
    if (token === '\\a') return '\\x07';
    if (token === '\\e') return '\\x1b';
    if (token === '\\c') {
      const code = pattern.codePointAt(at);
      if (code === undefined) throw new SyntaxError('Incomplete control filter escape');
      at += code > 0xffff ? 2 : 1;
      return codePointLiteral(code ^ 64);
    }
    if (token.startsWith('\\u') && token.length === 6) {
      const high = Number.parseInt(token.slice(2), 16);
      const low = high >= 0xd800 && high <= 0xdbff &&
        /^\\u([dD][c-fC-F][\da-fA-F]{2})/.exec(pattern.slice(at));
      if (low) {
        at += low[0].length;
        return codePointLiteral(0x10000 + (high - 0xd800) * 1024 + Number.parseInt(low[1], 16) - 0xdc00);
      }
    }
    if (token.startsWith('\\x{')) return '\\u' + token.slice(2);
    if (token === '\\s') return `[${posix.Space}]`;
    if (token === '\\S') return `[^${posix.Space}]`;
    if (token === '\\v') return inClass && (rangeEnd || pattern[at] === '-') ? '\\x0b' : `[${javaVerticalSpace}]`;
    if (token === '\\V') return `[^${javaVerticalSpace}]`;
    if (token === '\\h') return `[${javaHorizontalSpace}]`;
    if (token === '\\H') return `[^${javaHorizontalSpace}]`;
    if (inClass && token === '\\b') throw new SyntaxError('Illegal filter class escape');
    if (!inClass) {
      // The AWT filter starts a fresh full match for each filename.
      if (token === '\\A' || token === '\\G') return '^';
      if (token === '\\Z') return endBeforeTerminator;
      if (token === '\\z') return endOfInput;
      if (token === '\\R') return lineEnding;
      if (token === '\\b') return wordBoundary;
      if (token === '\\B') return nonWordBoundary;
    }
    // Java allows a backslash before punctuation, including regex syntax.
    if (token.length === 2 && !/[a-z0-9]/i.test(token[1])) return literal(token[1]);
    return token;
  }
  function readClass() {
    const inverted = pattern[++at] === '^';
    if (inverted) at++;
    const parts = [];
    let union = '', rangeStart = false;
    while (at < pattern.length) {
      const char = pattern[at];
      if (char === ']' && (parts.length || union)) {
        at++;
        const sets = [...parts, union].map((part, index) => `[${index === 0 && inverted ? '^' : ''}${part}]`);
        // Java 8 negates the first operand before applying intersections.
        return sets.length === 1 ? sets[0] : `[${sets.join('&&')}]`;
      }
      if (pattern.startsWith('&&', at)) {
        parts.push(union);
        union = '';
        rangeStart = false;
        at += 2;
      } else if (char === '[') {
        union += readClass();
        rangeStart = false;
      } else if (char === '\\') {
        const rangeEnd = union.endsWith('-');
        const escape = readEscape(true, rangeEnd);
        union += escape;
        rangeStart = !rangeEnd && !escape.startsWith('[');
      } else {
        const codePoint = String.fromCodePoint(pattern.codePointAt(at));
        const range = char === '-' && rangeStart && pattern[at + 1] !== ']' && pattern[at + 1] !== '[';
        rangeStart = !range && !union.endsWith('-');
        union += range ? '-' : literal(codePoint);
        at += codePoint.length;
      }
    }
    throw new SyntaxError('Unclosed filter class');
  }
  if (mayUseReference) {
    let captures = 0;
    const expression = source => ({ kind: 'expression', expression: new RegExp(source, 'vy') });
    function readAlternatives() {
      let sequence = [];
      const branches = [sequence];
      while (at < pattern.length && pattern[at] !== ')') {
        const char = pattern[at];
        repetition.lastIndex = at;
        const quantifier = repetition.exec(pattern);
        if (quantifier) {
          const atom = sequence.pop();
          if (!atom || atom.kind === 'repeat') throw new SyntaxError('Dangling filter repetition');
          const bounds = quantifier[1];
          const [lower, upper] = bounds[0] === '{' ? bounds.slice(1, -1).split(',') : [Number(bounds === '+'), ''];
          const min = Number(lower), max = upper === undefined ? min : upper === '' ? Infinity : Number(upper);
          if (min > max || min > 2147483647 || (Number.isFinite(max) && max > 2147483647)) {
            throw new SyntaxError('Invalid filter repetition bounds');
          }
          sequence.push({
            kind: 'repeat', atom, min, max, possessive: Boolean(quantifier[2]),
            groupLoop: atom.kind === 'group' && hasChoice(atom),
          });
          at += quantifier[0].length;
        } else if (char === '|') {
          sequence = [];
          branches.push(sequence);
          at++;
        } else if (char === '(') {
          const number = ++captures;
          at++;
          const alternatives = readAlternatives();
          if (pattern[at++] !== ')') throw new SyntaxError('Unclosed filter group');
          sequence.push({ kind: 'group', number, alternatives });
        } else if (char === '[') {
          sequence.push(expression(readClass()));
        } else if (char === '\\') {
          const reference = /^\\([1-9]\d*)/.exec(pattern.slice(at));
          if (reference) {
            const digits = reference[1];
            let number = Number(digits[0]), length = 1;
            while (length < digits.length) {
              const next = number * 10 + Number(digits[length]);
              // Java extends a reference only to groups already opened to its left.
              if (next > captures) break;
              number = next;
              length++;
            }
            sequence.push({ kind: 'reference', number });
            at += length + 1;
          } else {
            const quote = pattern.startsWith('\\Q', at);
            const token = readEscape(false);
            const atoms = quote ? token.match(/\\u\{[\da-f]+\}/g) ?? [] : [token];
            sequence.push(...atoms.map(expression));
          }
        } else {
          const codePoint = String.fromCodePoint(pattern.codePointAt(at));
          sequence.push(expression(plainCharacter(codePoint)));
          at += codePoint.length;
        }
      }
      return branches;
    }
    const alternatives = readAlternatives();
    if (at !== pattern.length) throw new SyntaxError('Unexpected filter group end');
    return captureMatcher(alternatives);
  }
  let source = '';
  let atom = -1, possessiveGroups = 0;
  const groupStarts = [];
  while (at < pattern.length) {
    const char = pattern[at];
    if (mayUsePossessive) {
      repetition.lastIndex = at;
      const quantifier = repetition.exec(pattern);
      if (quantifier) {
        if (atom < 0) throw new SyntaxError('Dangling filter repetition');
        const target = source.slice(atom);
        const repeated = target + quantifier[1];
        if (quantifier[2]) {
          // A successful JavaScript lookahead commits to its first match.
          // Consume exactly that text through the private backreference.
          const capture = '_rollageRepeat' + ++possessiveGroups;
          source = source.slice(0, atom) + `(?=(?<${capture}>${repeated}))\\k<${capture}>`;
        } else {
          source = source.slice(0, atom) + repeated;
        }
        at += quantifier[0].length;
        atom = -1;
        continue;
      }
    }
    if (mayUsePossessive && char === '(') {
      groupStarts.push(source.length);
      source += '(';
      atom = -1;
      at++;
      continue;
    }
    if (mayUsePossessive && char === ')') {
      atom = groupStarts.pop() ?? -1;
      source += ')';
      at++;
      continue;
    }
    const start = source.length;
    if (char === '[') {
      source += readClass();
    } else if (char === '\\') {
      if (mayUsePossessive && pattern.startsWith('\\k<', at)) throw new SyntaxError('Unknown named filter group');
      const quote = pattern.startsWith('\\Q', at);
      const token = readEscape(false);
      source += regexAtom(token);
      if (quote) {
        const last = token.match(/\\u\{[\da-f]+\}$/);
        if (last) atom = source.length - last[0].length;
        continue;
      }
    } else {
      const codePoint = String.fromCodePoint(pattern.codePointAt(at));
      source += regexAtom(plainCharacter(codePoint));
      at += codePoint.length;
    }
    atom = char === '|' ? -1 : start;
  }
  const matches = new RegExp(`^(?:${source})${endOfInput}`, 'v');
  return name => matches.test(name);
}
