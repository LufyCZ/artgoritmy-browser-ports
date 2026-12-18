import {localeProfiles, profiles} from './java8-spinner-locales.mjs';

// java.lang.Character.digit(char, 10) in Java 8. DecimalFormat works on
// UTF-16 code units and accepts these digits even in an English locale.
const digitZeros = [
  0x30,0x660,0x6f0,0x7c0,0x966,0x9e6,0xa66,0xae6,0xb66,0xbe6,0xc66,0xce6,
  0xd66,0xe50,0xed0,0xf20,0x1040,0x1090,0x17e0,0x1810,0x1946,0x19d0,0x1a80,
  0x1a90,0x1b50,0x1bb0,0x1c40,0x1c50,0xa620,0xa8d0,0xa900,0xa9d0,0xaa50,0xabf0,0xff10,
];

export function java8Digit(code) {
  for (const zero of digitZeros) if (code >= zero && code < zero+10) return code-zero;
  return -1;
}

function localeProfile(tag) {
  const locale = new Intl.Locale(tag);
  if (locale.baseName === 'th-TH' && locale.numberingSystem === 'thai') return profiles[localeProfiles['th-TH-u-nu-thai-x-lvariant-TH']];
  // Java 8's JRE table predates script subtags in most bundles.
  for (const candidate of [locale.baseName, locale.region && `${locale.language}-${locale.region}`, locale.language, 'und']) {
    if (Object.hasOwn(localeProfiles,candidate)) return profiles[localeProfiles[candidate]];
  }
}

export class SpinnerNumberFormat {
  constructor(locale = 'en-US',pattern) {
    this.profile = localeProfile(locale);
    if (pattern === '#.##') {
      // JavaFX's explicit pattern disables grouping and places the minus
      // before the number even when the locale's default pattern differs.
      const [decimal,group,zero,minus,exponent,,,,,,infinity,nan] = this.profile;
      this.profile = [decimal,group,zero,minus,exponent,'','',minus,'',0,infinity,nan,0,2];
    }
    const [minimumFractionDigits,maximumFractionDigits] = this.profile.slice(12);
    this.floatDigits = new Intl.NumberFormat('en-US',{
      useGrouping:false,minimumFractionDigits,maximumFractionDigits,roundingMode:'halfEven',
    });
  }

  format(value,type='INT') {
    const [decimal,group,zero,,,positivePrefix,positiveSuffix,negativePrefix,negativeSuffix,
      groupSize,infinity,nan] = this.profile;
    if (Number.isNaN(value)) return nan;
    const negative = value < 0 || (type === 'FLOAT' && Object.is(value,-0));
    const prefix = negative ? negativePrefix : positivePrefix, suffix = negative ? negativeSuffix : positiveSuffix;
    if (!Number.isFinite(value)) return prefix+infinity+suffix;
    const magnitude = Math.abs(value);
    let [text,fraction] = (type === 'FLOAT' ? this.floatDigits.format(magnitude) : String(magnitude)).split('.');
    if (groupSize) {
      const groups = [];
      while (text.length > groupSize) {
        groups.unshift(text.slice(-groupSize));
        text = text.slice(0,-groupSize);
      }
      text = [text,...groups].join(group);
    }
    if (fraction) text += decimal+fraction;
    if (zero !== '0') text = text.replace(/[0-9]/g, c => String.fromCharCode(zero.charCodeAt(0)+Number(c)));
    return prefix+text+suffix;
  }

  parse(text,type='INT') {
    const [decimal,group,,minus,exponent,positivePrefix,positiveSuffix,negativePrefix,negativeSuffix,
      groupSize,infinity,nan] = this.profile;
    // DecimalFormat recognizes a NaN before affixes. NumberFormatter's
    // intValue stores zero. Infinity still uses the locale's affixes.
    const integerType = type === 'INT';
    if (text.startsWith(nan)) return integerType ? 0 : NaN;
    const prefixNegative = negativePrefix.length > positivePrefix.length && text.startsWith(negativePrefix);
    if (!prefixNegative && !text.startsWith(positivePrefix)) return null;
    let index = (prefixNegative ? negativePrefix : positivePrefix).length;
    const isNegative = end => prefixNegative || (negativePrefix === positivePrefix &&
      negativeSuffix.length > positiveSuffix.length && text.startsWith(negativeSuffix,end));
    if (text.startsWith(infinity,index)) {
      const end=index+infinity.length, negative=isNegative(end);
      if (!text.startsWith(negative ? negativeSuffix : positiveSuffix,end)) return null;
      if (!integerType) return negative ? -Infinity : Infinity;
      return negative ? -2147483648 : 2147483647;
    }
    let digits = '', fractional = 0, afterDecimal = false, lastGroup = -1;
    while (index < text.length) {
      const n = java8Digit(text.charCodeAt(index));
      if (n >= 0) {
        digits += n;
        if (afterDecimal) fractional++;
        lastGroup = -1;
      } else if (text[index] === decimal && !afterDecimal) {
        afterDecimal = true;
      } else if (groupSize && text[index] === group && !afterDecimal) {
        lastGroup = index;
      } else break;
      index++;
    }
    if (!digits) return null;
    let shift = -fractional;
    if (text.startsWith(exponent,index)) {
      let end = index+exponent.length, scale = 0;
      const signed = text.startsWith(minus,end);
      if (signed) end += minus.length;
      const start = end;
      const limit = text.length+32;
      for (let n; (n = java8Digit(text.charCodeAt(end))) >= 0; end++) scale = Math.min(limit,10*scale+n);
      if (end > start) {
        shift += signed ? -scale : scale;
        index = end;
      }
    }
    if (lastGroup >= 0) index = lastGroup;
    const negative = isNegative(index);
    if (!text.startsWith(negative ? negativeSuffix : positiveSuffix,index)) return null;
    digits = digits.replace(/^0+/,'');
    if (!digits) return !integerType && negative ? -0 : 0;
    if (!integerType) {
      const value = Number((negative ? '-' : '')+digits+'e'+shift);
      return type === 'FLOAT' ? Math.fround(value) : value;
    }

    // DecimalFormat returns Long for an exact in-range integer. The Swing
    // NumberFormatter then narrows with Long.intValue, not a double cast.
    let integer = digits.replace(/0+$/,'');
    const zeros = digits.length-integer.length+shift;
    if (zeros >= 0 && integer.length+zeros <= 19) {
      const magnitude = BigInt(integer+'0'.repeat(zeros));
      if (magnitude <= (negative ? 9223372036854775808n : 9223372036854775807n))
        return Number(BigInt.asIntN(32,negative ? -magnitude : magnitude));
    }
    const value = Number((negative ? '-' : '')+digits+'e'+shift);
    return Math.max(-2147483648,Math.min(2147483647,Math.trunc(value))) || 0;
  }
}
