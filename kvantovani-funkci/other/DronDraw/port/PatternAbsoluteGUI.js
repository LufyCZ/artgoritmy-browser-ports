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
        69,
        15
      ],
      "Text": "Přírůstek X:"
    },
    "tbX": {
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
      "Value": 0
    },
    "tbY": {
      "type": "NumericUpDown",
      "Location": [
        78,
        32
      ],
      "Size": [
        122,
        23
      ],
      "Minimum": -1000,
      "Maximum": 1000,
      "Value": 0
    },
    "label2": {
      "type": "Label",
      "Location": [
        3,
        34
      ],
      "Size": [
        67,
        15
      ],
      "Text": "Přírůstek Y:"
    },
    "tbIncX": {
      "type": "NumericUpDown",
      "Location": [
        78,
        71
      ],
      "Size": [
        122,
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
        60,
        15
      ],
      "Text": "Síla X [%]:"
    },
    "tbIncY": {
      "type": "NumericUpDown",
      "Location": [
        78,
        100
      ],
      "Size": [
        122,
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
        59,
        15
      ],
      "Text": "Síla Y [%]:"
    }
  }
};
export class PatternAbsoluteGUI {
    constructor() { Object.assign(this, buildGUI(definition)); }
}
