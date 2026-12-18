// A portable extended accumulator for the 32-bit CLR trigonometric path.
// Two binary64 components carry the extra significand bits through WebAssembly.
#![no_std]
#[panic_handler]
fn abort(_: &core::panic::PanicInfo) -> ! {
    core::arch::wasm32::unreachable()
}

#[derive(Clone, Copy)]
struct DoubleDouble {
    hi: f64,
    lo: f64,
}
impl DoubleDouble {
    const fn new(hi: f64, lo: f64) -> Self {
        Self { hi, lo }
    }
    const fn from(x: f64) -> Self {
        Self::new(x, 0.0)
    }
    #[inline]
    fn norm(a: f64, b: f64) -> Self {
        let s = a + b;
        Self::new(s, b - (s - a))
    }
    #[inline]
    fn add(self, r: Self) -> Self {
        let s = self.hi + r.hi;
        let v = s - self.hi;
        let t = (self.hi - (s - v)) + (r.hi - v) + (self.lo + r.lo);
        Self::norm(s, t)
    }
    #[inline]
    fn neg(self) -> Self {
        Self::new(-self.hi, -self.lo)
    }
    #[inline]
    fn sub(self, r: Self) -> Self {
        self.add(r.neg())
    }
    #[inline]
    fn mul(self, r: Self) -> Self {
        let p = self.hi * r.hi;
        let a = 134217729.0 * self.hi;
        let ah = a - (a - self.hi);
        let al = self.hi - ah;
        let b = 134217729.0 * r.hi;
        let bh = b - (b - r.hi);
        let bl = r.hi - bh;
        let tail = ((ah * bh - p) + ah * bl + al * bh) + al * bl;
        Self::norm(p, tail + self.hi * r.lo + self.lo * r.hi)
    }
    #[inline]
    fn div(self, r: Self) -> Self {
        let q = self.hi / r.hi;
        let error = self.sub(r.mul(Self::from(q)));
        Self::norm(q, error.hi / r.hi)
    }
    #[inline]
    fn extended(self) -> Self {
        if self.hi == 0.0 || !self.hi.is_finite() {
            return self;
        }
        let magnitude = self.hi.abs();
        let base = (magnitude.to_bits() >> 52) as i32;
        // A rounded high component at the bottom of a binade can still have
        // a residual on the denser side of the power of two.
        let below = magnitude.to_bits() & ((1u64 << 52) - 1) == 0
            && self.hi.is_sign_positive() != self.lo.is_sign_positive()
            && self.lo != 0.0;
        let exponent = base - 63 - i32::from(below);
        if exponent <= 0 {
            return self;
        }
        let quantum = f64::from_bits((exponent as u64) << 52);
        Self::norm(self.hi, nearest(self.lo / quantum) * quantum)
    }
}

const PI_HALF: DoubleDouble = DoubleDouble::new(1.5707963267948966, 6.123233995736766e-17);
// The x87 instruction range reduction uses the truncated 66-bit pi/2.
const X87_PI_HALF: DoubleDouble = DoubleDouble::new(1.5707963267948966, 6.123031769111886e-17);
const INV_FACT: [DoubleDouble; 20] = [
    DoubleDouble::new(1.0, 0.0),
    DoubleDouble::new(1.0, 0.0),
    DoubleDouble::new(0.5, 0.0),
    DoubleDouble::new(0.16666666666666666, 9.25185853854297e-18),
    DoubleDouble::new(0.041666666666666664, 2.3129646346357427e-18),
    DoubleDouble::new(0.008333333333333333, 1.1564823173178714e-19),
    DoubleDouble::new(0.001388888888888889, -5.300543954373577e-20),
    DoubleDouble::new(0.0001984126984126984, 1.7209558293420705e-22),
    DoubleDouble::new(2.48015873015873e-05, 2.1511947866775882e-23),
    DoubleDouble::new(2.7557319223985893e-06, -1.858393274046472e-22),
    DoubleDouble::new(2.755731922398589e-07, 2.3767714622250297e-23),
    DoubleDouble::new(2.505210838544172e-08, -1.448814070935912e-24),
    DoubleDouble::new(2.08767569878681e-09, -1.20734505911326e-25),
    DoubleDouble::new(1.6059043836821613e-10, 1.2585294588752098e-26),
    DoubleDouble::new(1.1470745597729725e-11, 2.0655512752830745e-28),
    DoubleDouble::new(7.647163731819816e-13, 7.03872877733453e-30),
    DoubleDouble::new(4.779477332387385e-14, 4.399205485834081e-31),
    DoubleDouble::new(2.8114572543455206e-15, 1.6508842730861433e-31),
    DoubleDouble::new(1.5619206968586225e-16, 1.1910679660273754e-32),
    DoubleDouble::new(8.22063524662433e-18, 2.2141894119604265e-34),
];

fn fixed_angle(value: f64) -> u128 {
    let bits = value.abs().to_bits();
    let exponent = (bits >> 52) as i32;
    if exponent == 0 {
        return 0;
    }
    let shift = exponent - 1023 - 52 + 65;
    let mantissa = ((bits & ((1u64 << 52) - 1)) | (1u64 << 52)) as u128;
    if shift >= 0 {
        mantissa << shift
    } else {
        mantissa.checked_shr((-shift) as u32).unwrap_or(0)
    }
}

fn reduce_large_angle(x: DoubleDouble) -> (i64, DoubleDouble) {
    // Both the operand and x87's truncated pi/2 fit in unsigned Q65 below 2^63.
    // Integer division preserves the remainder when the quotient is large.
    const HALF_PI: u128 = 0x3243f6a8885a308d3;
    let high = fixed_angle(x.hi);
    let low = fixed_angle(x.lo);
    let negative = x.hi.is_sign_negative();
    let magnitude = if x.lo.is_sign_negative() == negative { high + low } else { high - low };
    let quotient = magnitude / HALF_PI;
    let remainder = magnitude % HALF_PI;
    let crossed = remainder > HALF_PI / 2;
    let quadrant = (quotient + u128::from(crossed)) as i64;
    let remainder = if crossed { HALF_PI - remainder } else { remainder };
    let phase = DoubleDouble::norm(
        (remainder >> 32) as f64 * 1.1641532182693481e-10, // 2^-33
        (remainder as u32) as f64 * 2.710505431213761e-20, // 2^-65
    );
    (if negative { -quadrant } else { quadrant },
     if crossed != negative { phase.neg() } else { phase })
}

fn trig(x: DoubleDouble, cosine: bool, pi: DoubleDouble) -> DoubleDouble {
    let (n, phase) = if x.hi.abs() > 35184372088832.0 {
        reduce_large_angle(x)
    } else {
        let n = nearest(x.hi * 0.6366197723675814);
        (n as i64, x.sub(pi.mul(DoubleDouble::from(n))))
    };
    let sector = n + if cosine { 1 } else { 0 };
    let z = phase.mul(phase).neg();
    let value = if sector & 1 == 0 {
        // Terms from x**9 onward contribute less than one extended ulp
        // of binary64 evaluation error on the reduced interval.
        let mut tail = INV_FACT[19].hi;
        for i in [17, 15, 13, 11, 9] {
            tail = tail * z.hi + INV_FACT[i].hi;
        }
        let mut poly = DoubleDouble::from(tail);
        for i in [7, 5, 3, 1] {
            poly = poly.mul(z).add(INV_FACT[i]);
        }
        poly.mul(phase)
    } else {
        let mut tail = INV_FACT[18].hi;
        for i in [16, 14, 12, 10] {
            tail = tail * z.hi + INV_FACT[i].hi;
        }
        let mut poly = DoubleDouble::from(tail);
        for i in [8, 6, 4, 2, 0] {
            poly = poly.mul(z).add(INV_FACT[i]);
        }
        poly
    };
    if sector & 2 == 0 {
        value
    } else {
        value.neg()
    }
}

#[inline]
fn sin80(x: DoubleDouble, cosine: bool) -> DoubleDouble {
    trig(x, cosine, X87_PI_HALF).extended()
}

// Refine the binary64 angle with one Newton step at the supplied point.
fn atan80(y: f64, x: f64, theta: f64) -> DoubleDouble {
    if !x.is_finite() || !y.is_finite() || theta == 0.0 {
        return DoubleDouble::from(theta);
    }
    let a = DoubleDouble::from(theta);
    let yin = DoubleDouble::from(y);
    let xin = DoubleDouble::from(x);
    let s = trig(a, false, PI_HALF);
    let c = trig(a, true, PI_HALF);
    let offset = yin.mul(c).sub(xin.mul(s)).div(xin.mul(c).add(yin.mul(s)));
    a.add(offset).extended()
}

// The JavaScript caller reads both components synchronously after a trig call.
static mut LOW_PART: f64 = 0.0;

fn write_result(value: DoubleDouble) -> f64 {
    unsafe {
        LOW_PART = value.lo;
    }
    value.hi
}
#[no_mangle]
pub extern "C" fn low_part() -> f64 {
    unsafe { LOW_PART }
}
#[no_mangle]
pub extern "C" fn sine(hi: f64, lo: f64) -> f64 {
    write_result(sin80(DoubleDouble::new(hi, lo), false))
}
#[no_mangle]
pub extern "C" fn cosine(hi: f64, lo: f64) -> f64 {
    write_result(sin80(DoubleDouble::new(hi, lo), true))
}
#[no_mangle]
pub extern "C" fn tangent(value: f64) -> f64 {
    let angle = DoubleDouble::from(value);
    let sine = trig(angle, false, X87_PI_HALF);
    let cosine = trig(angle, true, X87_PI_HALF);
    write_result(sine.div(cosine).extended())
}
#[no_mangle]
pub extern "C" fn arctangent(y: f64, x: f64, estimate: f64) -> f64 {
    write_result(atan80(y, x, estimate))
}
#[no_mangle]
pub extern "C" fn angle_over_pi(y: f64, x: f64, estimate: f64) -> f64 {
    atan80(y, x, estimate)
        .div(DoubleDouble::from(core::f64::consts::PI))
        .hi
}
#[no_mangle]
pub extern "C" fn square_root(value: f64, estimate: f64) -> f64 {
    let root = DoubleDouble::from(estimate);
    let residual = DoubleDouble::from(value).sub(root.mul(root));
    DoubleDouble::norm(estimate, residual.hi / (2.0 * estimate))
        .extended()
        .hi
}
#[no_mangle]
pub extern "C" fn arithmetic(left: f64, hi: f64, lo: f64, operation: u32) -> f64 {
    let a = DoubleDouble::from(left);
    let b = DoubleDouble::new(hi, lo);
    match operation {
        0 => a.add(b),
        1 => a.sub(b),
        2 => a.mul(b),
        3 => a.div(b),
        _ => unreachable!(),
    }
    .hi
}

#[inline]
fn nearest(value: f64) -> f64 {
    let sign = value.to_bits() & (1u64 << 63);
    let absolute = value.abs();
    let rounded = if absolute < 4503599627370496.0 {
        (absolute + 4503599627370496.0) - 4503599627370496.0
    } else {
        absolute
    };
    f64::from_bits(rounded.to_bits() | sign)
}
