import {buildGUI} from './GUI.js';
export const definition = {
  "Size": [
    200,
    56
  ],
  "controls": {
    "label1": {
      "type": "Label",
      "Location": [
        3,
        5
      ],
      "Size": [
        58,
        15
      ],
      "Text": "Tloušťka:"
    },
    "tbW": {
      "type": "NumericUpDown",
      "Location": [
        78,
        3
      ],
      "Size": [
        122,
        23
      ],
      "Minimum": 1,
      "Maximum": 1000,
      "Value": 3
    },
    "label2": {
      "type": "Label",
      "Location": [
        3,
        29
      ],
      "Size": [
        42,
        15
      ],
      "Text": "Barva:"
    },
    "color": {
      "type": "Label",
      "Location": [
        78,
        29
      ],
      "Size": [
        122,
        23
      ],
      "BackColor": "#ff0000"
    }
  }
};
export class InkClassicGUI {
    constructor() { Object.assign(this, buildGUI(definition)); }
}
