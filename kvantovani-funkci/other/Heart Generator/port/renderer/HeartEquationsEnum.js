// Port of renderer/HeartEquationsEnum.java
export class HeartEquationsEnum {
    constructor(name, paramSize, eqX, eqY) {
        this.name = name; this.paramSize = paramSize; this.eqX = eqX; this.eqY = eqY;
    }
    toString() { return this.name; }
    getName() { return this.name; }
    getEqX() { return this.eqX; }
    getEqY() { return this.eqY; }
    getParamSize() { return this.paramSize; }
    static values() { return HeartEquationsEnum._values.slice(); }
}
HeartEquationsEnum.SHAPE1 = new HeartEquationsEnum("Shape - 1", "2*PI",
    "4*pow(sin(t), 3)",
    "3*cos(t)-1.3*cos(2*t)-0.6*cos(3*t)-0.2*cos(4*t)");
HeartEquationsEnum.SHAPE2 = new HeartEquationsEnum("Shape - 2", "8*PI",
    "3.5*sin(t)-sin(3*t)+0.7*sin(29.25*t)",
    "4*cos(t)-1.5*cos(2*t)-0.6*cos(3*t)-0.2*cos(4*t)");
HeartEquationsEnum.SHAPE3 = new HeartEquationsEnum("Shape - 3", "8*PI",
    "3.5*sin(t)-sin(3*t)",
    "4*cos(t)-1.5*cos(2*t)-0.6*cos(3*t)-0.2*cos(4*t)+0.7*cos(29.25*t)");
HeartEquationsEnum.SHAPE4 = new HeartEquationsEnum("Shape - 4", "8*PI",
    "4.5*sin(t)-sin(3*t)+0.8*sin(15.25*t)",
    "4*cos(t)-1.5*cos(2*t)-0.6*cos(3*t)-0.3*cos(4*t)+0.8*cos(15.25*t)");
HeartEquationsEnum.SHAPE5 = new HeartEquationsEnum("Shape - 5", "4*PI",
    "4*sin(t)-sin(3*t)-0.2*cos(10.5*t)",
    "4*cos(t)-2*cos(2*t)-cos(3*t)+0.15*sin(8*t)");
HeartEquationsEnum.SHAPE6 = new HeartEquationsEnum("Shape - 6", "2*PI",
    "5*sin(t)-sin(3*t)",
    "5*cos(t)-1.5*cos(2*t)-cos(3*t)");
HeartEquationsEnum.SHAPE7 = new HeartEquationsEnum("Shape - 7", "32*PI",
    "2.5*sin(t)-0.8*sin(3*t)+0.5*cos((36*t)/7)",
    "2.7*cos(t)-cos(2*t)-0.5*cos(3*t)+0.5*sin((36*t)/7)");
HeartEquationsEnum.SHAPE8 = new HeartEquationsEnum("Shape - 8", "2*PI",
    "3*sin(sin(t))-sin(3*sin(t))",
    "2*cos(t)-cos(3*sin(t))");
HeartEquationsEnum.SHAPE9 = new HeartEquationsEnum("Shape - 9", "2*PI",
    "3*sin(t)-sin(3*t)+0.5*cos(t)",
    "3.3*cos(t)-1.5*cos(2*t)-cos(3*t)");
HeartEquationsEnum._values = [
    HeartEquationsEnum.SHAPE1, HeartEquationsEnum.SHAPE2, HeartEquationsEnum.SHAPE3,
    HeartEquationsEnum.SHAPE4, HeartEquationsEnum.SHAPE5, HeartEquationsEnum.SHAPE6,
    HeartEquationsEnum.SHAPE7, HeartEquationsEnum.SHAPE8, HeartEquationsEnum.SHAPE9];
