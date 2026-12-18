import { java8Digit, SpinnerNumberFormat } from '../../../../../_runtime/java8-spinner-format.mjs';

const formats = new Map();
function spinnerDecimal(locale = globalThis.navigator?.language ?? 'en-US') {
    if (!formats.has(locale)) formats.set(locale, new SpinnerNumberFormat(locale, '#.##'));
    return formats.get(locale);
}

function asciiDigits(text) {
    return text.replace(/[^\x00-\x7f]/g, ch => {
        const digit = java8Digit(ch.charCodeAt(0));
        return digit < 0 ? ch : String(digit);
    });
}

export function parseSpinnerNumber(text, integer = false, locale) {
    const value = text.replace(/^[\x00-\x20]+|[\x00-\x20]+$/g, '');
    if (!value) return null;
    if (integer) {
        const digits = asciiDigits(value);
        if (!/^[+-]?\d+$/.test(digits) || Number(digits) < -2147483648 || Number(digits) > 2147483647)
            throw new Error(`java.lang.NumberFormatException: For input string: "${text}"`);
        return Number(digits) || 0;
    }
    const result = spinnerDecimal(locale).parse(value, 'DOUBLE');
    if (result === null) throw new Error(`java.lang.RuntimeException: java.text.ParseException: Unparseable number: "${value}"`);
    return result;
}

export function formatSpinnerDouble(value, locale) {
    if (value === null) return '';
    const [decimal,,zero,minus,,,,,,,infinity,nan] = spinnerDecimal(locale).profile;
    if (Number.isNaN(value)) return nan;
    if (!Number.isFinite(value)) return value < 0 ? minus + infinity : infinity;
    const buffer = new ArrayBuffer(8), view = new DataView(buffer);
    view.setFloat64(0, value);
    const bits = view.getBigUint64(0), negative = (bits >> 63n) !== 0n;
    const exponent = Number(bits >> 52n & 2047n);
    const mantissa = (bits & ((1n << 52n) - 1n)) + (exponent ? 1n << 52n : 0n);
    const power = exponent ? exponent - 1075 : -1074;
    let numerator = mantissa * 100n, denominator = 1n;
    if (power >= 0) numerator <<= BigInt(power); else denominator <<= BigInt(-power);
    let rounded = numerator / denominator;
    const remainder = numerator % denominator;
    if (remainder * 2n > denominator || remainder * 2n === denominator && rounded % 2n) rounded++;
    const whole = rounded / 100n, fraction = (rounded % 100n).toString().padStart(2, '0').replace(/0+$/, '');
    let digits = whole.toString() + (fraction ? decimal + fraction : '');
    if (zero !== '0') digits = digits.replace(/[0-9]/g, digit => String.fromCharCode(zero.charCodeAt(0) + Number(digit)));
    return (negative ? minus : '') + digits;
}

export function decimalStep(value, amount) {
    if (!Number.isFinite(value)) throw new Error('java.lang.NumberFormatException: Infinite or NaN');
    const parts = number => {
        const [mantissa, exponent = '0'] = String(number).split('e');
        const [whole, fraction = ''] = mantissa.split('.');
        return { digits: BigInt(whole + fraction), power: Number(exponent) - fraction.length };
    };
    const a = parts(value), b = parts(amount), power = Math.min(a.power, b.power);
    const sum = a.digits * 10n ** BigInt(a.power - power) + b.digits * 10n ** BigInt(b.power - power);
    return Number(`${sum}e${power}`);
}
