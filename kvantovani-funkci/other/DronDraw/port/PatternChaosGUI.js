import {buildGUI} from './GUI.js';
export const definition = {
  "Size": [
    200,
    117
  ],
  "controls": {
    "label1": {
      "type": "Label",
      "Location": [
        3,
        5
      ],
      "Size": [
        42,
        15
      ],
      "Text": "Min X:"
    },
    "tbMinX": {
      "type": "NumericUpDown",
      "Location": [
        78,
        3
      ],
      "Size": [
        122,
        23
      ],
      "Minimum": -10000,
      "Maximum": 10000,
      "Value": 0
    },
    "tbMinY": {
      "type": "NumericUpDown",
      "Location": [
        78,
        32
      ],
      "Size": [
        122,
        23
      ],
      "Minimum": -10000,
      "Maximum": 10000,
      "Value": 0
    },
    "label2": {
      "type": "Label",
      "Location": [
        3,
        34
      ],
      "Size": [
        40,
        15
      ],
      "Text": "Min Y:"
    },
    "tbMaxX": {
      "type": "NumericUpDown",
      "Location": [
        78,
        61
      ],
      "Size": [
        122,
        23
      ],
      "Minimum": -10000,
      "Maximum": 10000,
      "Value": 400
    },
    "label3": {
      "type": "Label",
      "Location": [
        2,
        63
      ],
      "Size": [
        44,
        15
      ],
      "Text": "Max X:"
    },
    "tbMaxY": {
      "type": "NumericUpDown",
      "Location": [
        78,
        90
      ],
      "Size": [
        122,
        23
      ],
      "Minimum": -10000,
      "Maximum": 10000,
      "Value": 400
    },
    "label4": {
      "type": "Label",
      "Location": [
        3,
        92
      ],
      "Size": [
        42,
        15
      ],
      "Text": "Max Y:"
    }
  }
};
export class PatternChaosGUI {
    constructor() { Object.assign(this, buildGUI(definition)); }
}
