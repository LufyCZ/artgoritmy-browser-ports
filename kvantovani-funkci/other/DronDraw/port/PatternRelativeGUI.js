import {buildGUI} from './GUI.js';
export const definition = {
  "Size": [
    200,
    126
  ],
  "controls": {
    "label1": {
      "type": "Label",
      "Location": [
        3,
        5
      ],
      "Size": [
        44,
        15
      ],
      "Text": "Pohyb:"
    },
    "tbDist": {
      "type": "NumericUpDown",
      "Location": [
        78,
        3
      ],
      "Size": [
        122,
        23
      ],
      "Minimum": -1000,
      "Maximum": 1000,
      "Value": 1
    },
    "tbAng": {
      "type": "NumericUpDown",
      "Location": [
        78,
        32
      ],
      "Size": [
        122,
        23
      ],
      "Maximum": 359,
      "Minimum": 0,
      "Value": 0
    },
    "label2": {
      "type": "Label",
      "Location": [
        3,
        34
      ],
      "Size": [
        35,
        15
      ],
      "Text": "Úhel:"
    },
    "tbDistPow": {
      "type": "NumericUpDown",
      "Location": [
        116,
        71
      ],
      "Size": [
        84,
        23
      ],
      "Minimum": 5,
      "Maximum": 2000,
      "Value": 100
    },
    "label3": {
      "type": "Label",
      "Location": [
        3,
        73
      ],
      "Size": [
        94,
        15
      ],
      "Text": "Síla pohybu [%]:"
    },
    "tbAngPow": {
      "type": "NumericUpDown",
      "Location": [
        116,
        100
      ],
      "Size": [
        84,
        23
      ],
      "Minimum": 5,
      "Maximum": 2000,
      "Value": 100
    },
    "label4": {
      "type": "Label",
      "Location": [
        3,
        102
      ],
      "Size": [
        78,
        15
      ],
      "Text": "Síla úhlu [%]:"
    }
  }
};
export class PatternRelativeGUI {
    constructor() { Object.assign(this, buildGUI(definition)); }
}
