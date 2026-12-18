// Port of utils/RandomStuffUtil.java
export class RandomStuffUtil {
    static doubleInRange(random, min, max) {
        return min + (random.nextDouble() * (max - min));
    }
}
