// Port of properties/AppProp.java (+ IAppProp)
export class AppProp {
    constructor() {
        this.invalidationListeners = [];
        this.modCount = 0;
    }
    addListener(listener) {
        // listener: function(observable) or object with invalidated(observable)
        this.invalidationListeners.push(listener);
        this.modCount++;
    }
    removeListener(listener) {
        const i = this.invalidationListeners.indexOf(listener);
        if (i >= 0) { this.invalidationListeners.splice(i, 1); this.modCount++; }
    }
    invalidated(observable) {
        const expectedModCount = this.modCount;
        for (const listener of this.invalidationListeners) {
            if (typeof listener === 'function') listener(observable);
            else listener.invalidated(observable);
            if (expectedModCount !== this.modCount) throw new Error('java.util.ConcurrentModificationException');
        }
    }
}
