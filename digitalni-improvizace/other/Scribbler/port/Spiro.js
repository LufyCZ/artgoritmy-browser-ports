export class Spiro {
    static m = 0; static n = 0; static a = 0; static phi = 0; static dt = 0; static t = 0;
    static init(m, n, a, phi, dt) { Object.assign(Spiro, {m,n,a,phi,dt,t:0}); }
    static getX() {
        const {m,n,a,phi,t} = Spiro, x0 = Math.cos(phi), y0 = Math.sin(phi);
        return x0 * (m * Math.cos(t) + a * Math.cos(n * t)) - y0 * (m * Math.sin(t) - a * Math.sin(n * t));
    }
    static getY() {
        const {m,n,a,phi,t} = Spiro, x0 = Math.cos(phi), y0 = Math.sin(phi);
        return y0 * (m * Math.cos(t) + a * Math.cos(n * t)) - x0 * (m * Math.sin(t) - a * Math.sin(n * t));
    }
    static step() { return Spiro.t += Spiro.dt; }
    static restart() { Spiro.t = 0; }
}
