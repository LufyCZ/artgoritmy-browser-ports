// Complex values are two numeric components, not JS-coercible scalars.
export const complex = (real, imag) => ({real, imag});
export const isComplex = value => value !== null && typeof value === 'object' && 'imag' in value;
export const asComplex = value => isComplex(value) ? value : complex(Number(value), 0);
export const isComplexType = dtype => dtype === 'complex64' || dtype === 'complex128';
export const componentType = dtype => dtype === 'complex64' ? 'float32' : dtype === 'complex128' ? 'float64' : dtype;
export const realPart = value => isComplex(value) ? value.real : value;
export const imagPart = value => isComplex(value) ? value.imag : 0;
export const nonzero = value => isComplex(value) ? value.real !== 0 || value.imag !== 0 : value !== 0 && value !== 0n;
export const complexNaN = value => Number.isNaN(value.real) || Number.isNaN(value.imag);
export const magnitude = value => Math.hypot(value.real, value.imag);

export function complexOperation(op, dtype, left, right, pythonScalar = false) {
    const f = dtype === 'complex64' ? Math.fround : x => x;
    const {real:a, imag:b} = asComplex(left);
    const {real:c, imag:d} = right === undefined ? complex(0,0) : asComplex(right);
    const unordered = () => [a,b,c,d].some(Number.isNaN);
    const z = (r,i) => complex(f(r), f(i));
    const mul = (a,b,c,d) => z(f(a*c)-f(b*d), f(a*d)+f(b*c));
    const divide = (a,b,c,d) => {
        if (c === 0 && d === 0) {
            if (pythonScalar) throw new Error('complex division by zero');
            return z(a/0,b/0);
        }
        // Smith division scales by the larger component of the divisor.
        if (Math.abs(c) >= Math.abs(d)) {
            const ratio=f(d/c), inverse=f(1/f(c+f(d*ratio)));
            return z(f(a+f(b*ratio))*inverse,f(b-f(a*ratio))*inverse);
        }
        const ratio=f(c/d), inverse=f(1/f(d+f(c*ratio)));
        return z(f(f(a*ratio)+b)*inverse,f(f(b*ratio)-a)*inverse);
    };
    switch (op) {
        case 'pos': return z(a,b);
        case 'neg': return z(-a,-b);
        case 'conj': return z(a,-b);
        case 'abs': return f(Math.hypot(a,b));
        case '+': return z(a+c,b+d);
        case '-': return z(a-c,b-d);
        case '*': return mul(a,b,c,d);
        case '/': return divide(a,b,c,d);
        case '**': {
            if (c === 0 && d === 0) return z(1,0);
            if (a === 0 && b === 0) {
                if (d === 0 && c > 0) return z(0,0);
                if (pythonScalar) throw new Error('0.0 to a negative or complex power');
                return z(NaN,NaN);
            }
            if (d === 0 && Number.isInteger(c) && Math.abs(c) <= 100) {
                if (c === 1) return z(a,b);
                let base=z(a,b), result=null, power=Math.abs(c);
                while (power) {
                    if (power%2) result=result?mul(result.real,result.imag,base.real,base.imag):base;
                    power=Math.floor(power/2);
                    if (power) base=mul(base.real,base.imag,base.real,base.imag);
                }
                return c < 0 ? divide(1,0,result.real,result.imag) : result;
            }
            const radius=Math.log(Math.hypot(a,b)), angle=Math.atan2(b,a);
            const scale=Math.exp(c*radius-d*angle), phase=d*radius+c*angle;
            return z(scale*Math.cos(phase),scale*Math.sin(phase));
        }
        case 'sin': return z(Math.sin(a)*Math.cosh(b),Math.cos(a)*Math.sinh(b));
        case 'cos': return z(Math.cos(a)*Math.cosh(b),-Math.sin(a)*Math.sinh(b));
        case 'tan': {
            if (Math.abs(b)>175) {
                const tail=Math.exp(-2*Math.abs(b));
                return z(2*Math.sin(2*a)*tail,Math.sign(b));
            }
            const cosine=Math.cos(a), sinh=Math.sinh(b), divisor=cosine*cosine+sinh*sinh;
            return z(Math.sin(a)*cosine/divisor,sinh*Math.cosh(b)/divisor);
        }
        case 'sqrt': {
            if (a === 0 && b === 0) return z(0,b);
            const sign=b<0 || Object.is(b,-0) ? -1 : 1;
            if (Math.abs(b)===Infinity) return z(Infinity,b);
            if (a===Infinity) return z(Infinity,Number.isNaN(b)?NaN:sign*0);
            if (a===-Infinity) return z(Number.isNaN(b)?NaN:0,sign*Infinity);
            const scale=Math.max(Math.abs(a),Math.abs(b));
            const t=scale>1e300 ? Math.sqrt(scale)*Math.sqrt((Math.hypot(a/scale,b/scale)+Math.abs(a/scale))/2) :
                Math.sqrt((Math.hypot(a,b)+Math.abs(a))/2);
            return a >= 0 ? z(t,b/(2*t)) : z(Math.abs(b)/(2*t),sign*t);
        }
        case '==': return Number(a===c && b===d);
        case '!=': return Number(a!==c || b!==d);
        case '<': return Number(!unordered() && (a<c || a===c && b<d));
        case '>': return Number(!unordered() && (a>c || a===c && b>d));
        case '<=': return Number(!unordered() && (a<c || a===c && b<=d));
        case '>=': return Number(!unordered() && (a>c || a===c && b>=d));
        default: throw new Error('ufunc not supported for complex values');
    }
}

// NumPy's enhanced sort order groups finite values before complex NaNs.
export function compareComplexOrder(a,b) {
    const order = value => (Number.isNaN(value.real)?2:0) | (Number.isNaN(value.imag)?1:0);
    const group = order(a)-order(b);
    if (group) return Math.sign(group);
    if (a.real<b.real) return -1;
    if (a.real>b.real) return 1;
    if (a.imag<b.imag) return -1;
    if (a.imag>b.imag) return 1;
    return 0;
}
