import { AppProp } from '../../properties/AppProp.js';

export class HeartProperties extends AppProp {
    setBasicHeartProperties(prop) {
        this.basicHeartProperties?.removeListener(this); prop.addListener(this); this.basicHeartProperties = prop;
    }
    setHeartOutlineProperties(prop) {
        this.heartOutlineProperties?.removeListener(this); prop.addListener(this); this.heartOutlineProperties = prop;
    }
    setHeartShapeProperties(prop) {
        this.heartShapeProperties?.removeListener(this); prop.addListener(this); this.heartShapeProperties = prop;
    }
    setHeartEffects(prop) {
        this.heartEffects?.removeListener(this); prop.addListener(this); this.heartEffects = prop;
    }
    getBasicProperties() { return this.basicHeartProperties; }
    getOutlineProperties() { return this.heartOutlineProperties; }
    getShapeProperties() { return this.heartShapeProperties; }
    getEffects() { return this.heartEffects; }
}
