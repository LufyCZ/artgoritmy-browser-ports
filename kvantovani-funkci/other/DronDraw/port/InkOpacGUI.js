import {buildGUI} from './GUI.js';
export const definition = {
  "Size": [
    200,
    83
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
      "Value": 5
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
      "BackColor": "#0000ff"
    },
    "tbO": {
      "type": "NumericUpDown",
      "Location": [
        78,
        55
      ],
      "Size": [
        122,
        23
      ],
      "Value": 20,
      "Minimum": 0,
      "Maximum": 100
    },
    "label3": {
      "type": "Label",
      "Location": [
        3,
        57
      ],
      "Size": [
        70,
        15
      ],
      "Text": "Viditelnost:"
    }
  }
};
export class InkOpacGUI {
    constructor() { Object.assign(this, buildGUI(definition)); }
}
