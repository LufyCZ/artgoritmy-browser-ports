import { DotNetError, parseDouble } from '../Numeric.js';
import { ConstantExpression, XVariableExpression, YVariableExpression } from './MathExpression.js';
import { expressionTypes } from './Operations.js';

const functions = ['abs', 'sin', 'cos', 'log', 'ln', 'exp', 'acos', 'asin', 'atan', 'tan', 'sign', 'atan2', 'fract', 'min', 'max', 'sqrt'];
const token = (Kind, Value) => ({ Kind, Value });
function getRange(source, start, count) {
  if (start < 0 || count < 0) throw new DotNetError('ArgumentOutOfRangeException', 'Non-negative number required.\nParameter name: count');
  if (start + count > source.length) throw new DotNetError('ArgumentException', 'Offset and length were out of bounds for the array or count is greater than the number of elements from index to the end of the source collection.');
  return source.slice(start, start + count);
}

export class Parser {
  static Parse(source) {
    const tokens = this.Tokenize(source);
    if (tokens.length === 0) throw new DotNetError();
    return this.Analyze(tokens);
  }

  static Analyze(source) {
    const tokens = source.slice(), subExpressions = [], operators = [];
    while (tokens.length > 0) {
      const subExpression = this.FindSubExpression(tokens.slice());
      subExpressions.push(subExpression);
      tokens.splice(0, subExpression.length);
      if (tokens.length > 0) {
        if (tokens[0].Kind === 'Operator') operators.push(tokens.shift());
        else operators.push(token('Operator', '*'));
      }
    }
    if (operators.length === subExpressions.length) throw new DotNetError();
    if (subExpressions.length === 1) return this.ProcessSubExpression(subExpressions[0]);
    let index = operators.findIndex(o => o.Value === '+' || o.Value === '-');
    if (index === -1) index = operators.findIndex(o => o.Value === '*' || o.Value === '/');
    if (index === -1) index = operators.findIndex(o => o.Value === '^');
    const left = subExpressions[0].slice();
    for (let i = 1; i <= index; i++) left.push(operators[i - 1], ...subExpressions[i]);
    const right = subExpressions[index + 1].slice();
    for (let i = index + 1; i < operators.length; i++) right.push(operators[i], ...subExpressions[i + 1]);
    const Type = expressionTypes[operators[index].Value];
    if (!Type) throw new DotNetError('ArgumentException', 'Value does not fall within the expected range.');
    return new Type(this.Analyze(left), this.Analyze(right));
  }

  static ProcessSubExpression(source) {
    switch (source[0].Kind) {
      case 'LeftBracket': {
        const range = getRange(source, 1, source.length - 2);
        if (!range.length) throw new DotNetError();
        return this.Analyze(range);
      }
      case 'Operator':
        if (source[0].Value !== '-') throw new DotNetError();
        source.unshift(token('Number', '0'));
        return this.Analyze(source);
      case 'Function': {
        const range = getRange(source, 2, source.length - 3);
        if (!range.length) throw new DotNetError();
        const name = source[0].Value, Type = expressionTypes[name];
        if (['atan2', 'min', 'max'].includes(name)) {
          let i = 0, depth = 0;
          for (; i < range.length; i++) {
            if (range[i].Kind === 'LeftBracket') depth++;
            else if (range[i].Kind === 'RightBracket') depth--;
            else if (range[i].Kind === 'Comma' && depth === 0) break;
          }
          if (i === range.length - 1) throw new DotNetError();
          return new Type(this.Analyze(getRange(range, 0, i)), this.Analyze(getRange(range, i + 1, range.length - i - 1)));
        }
        return new Type(this.Analyze(range));
      }
      case 'Variable': return source[0].Value === 'x' ? new XVariableExpression() : new YVariableExpression();
      case 'Number': return new ConstantExpression(parseDouble(source[0].Value));
      case 'Constant': return new ConstantExpression(source[0].Value === 'pi' ? Math.PI : Math.E);
      default: throw new DotNetError();
    }
  }

  static FindSubExpression(source) {
    const result = [];
    let depth = 0;
    for (let i = 0; i < source.length; i++) {
      switch (source[i].Kind) {
        case 'Number': case 'Variable': case 'Constant':
          result.push(source[i]);
          if (depth === 0) return result;
          break;
        case 'LeftBracket': depth++; result.push(source[i]); break;
        case 'RightBracket':
          depth--; result.push(source[i]);
          if (depth === 0) return result;
          break;
        case 'Function':
          result.push(source[i++]);
          if (i === source.length || source[i].Kind !== 'LeftBracket') throw new DotNetError();
          result.push(source[i]); depth++; break;
        case 'Comma':
          if (depth === 0 && i !== 0) return result;
          result.push(source[i]); break;
        case 'Operator': result.push(source[i]); break;
      }
    }
    throw new DotNetError();
  }

  static Tokenize(source) {
    let position = 0;
    const tokens = [];
    while (position < source.length) {
      const c = source[position];
      if (c === ' ') { position++; continue; }
      const kind = { '(': 'LeftBracket', ')': 'RightBracket', ',': 'Comma', '*': 'Operator', '+': 'Operator', '-': 'Operator', '/': 'Operator', '^': 'Operator' }[c];
      if (kind) { tokens.push(token(kind, c)); position++; continue; }
      if (/\p{N}/u.test(c)) {
        let number = source[position++];
        while (position < source.length && (/\p{Nd}/u.test(source[position]) || source[position] === '.')) number += source[position++];
        tokens.push(token('Number', number)); continue;
      }
      let text = source[position++];
      while (position < source.length && /[\p{L}\p{Nd}]/u.test(source[position])) text += source[position++];
      text = text.toLowerCase();
      if (text === 'x' || text === 'y') tokens.push(token('Variable', text));
      else if (text === 'pi' || text === 'e') tokens.push(token('Constant', text));
      else if (functions.includes(text)) tokens.push(token('Function', text));
      else throw new DotNetError();
    }
    return tokens;
  }
}
