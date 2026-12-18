import {buildGUI} from './GUI.js';
export const definition = {
  "Size": [
    200,
    85
  ],
  "controls": {
    "label1": {
      "type": "Label",
      "Location": [
        3,
        5
      ],
      "Size": [
        69,
        15
      ],
      "Text": "Vzdálenost:"
    },
    "tbW": {
      "type": "NumericUpDown",
      "Location": [
        93,
        3
      ],
      "Size": [
        107,
        23
      ],
      "Minimum": 1,
      "Maximum": 1000,
      "Value": 1
    },
    "label2": {
      "type": "Label",
      "Location": [
        3,
        58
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
        93,
        58
      ],
      "Size": [
        107,
        23
      ],
      "BackColor": "#000000"
    },
    "tbI": {
      "type": "NumericUpDown",
      "Location": [
        93,
        32
      ],
      "Size": [
        107,
        23
      ],
      "Minimum": 1,
      "Maximum": 1000,
      "Value": 105
    },
    "label3": {
      "type": "Label",
      "Location": [
        3,
        34
      ],
      "Size": [
        76,
        15
      ],
      "Text": "Přibližování:"
    }
  }
};
export class Ink3DGUI {
    constructor() { Object.assign(this, buildGUI(definition)); }
}
