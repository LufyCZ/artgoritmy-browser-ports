export default {
  "Size": [
    273,
    285
  ],
  "controls": {
    "label1": {
      "type": "Label",
      "Location": [
        20,
        20
      ],
      "Size": [
        77,
        13
      ],
      "Text": "Šířka výkresu:",
      "Parent": "groupBox1"
    },
    "label2": {
      "type": "Label",
      "Location": [
        20,
        46
      ],
      "Size": [
        79,
        13
      ],
      "Text": "Výška výkresu:",
      "Parent": "groupBox1"
    },
    "label3": {
      "type": "Label",
      "Location": [
        20,
        72
      ],
      "Size": [
        74,
        13
      ],
      "Text": "Barva pozadí:",
      "Parent": "groupBox1"
    },
    "label4": {
      "type": "Label",
      "Location": [
        17,
        20
      ],
      "Size": [
        68,
        13
      ],
      "Text": "Počet kroků:",
      "Parent": "groupBox2"
    },
    "label5": {
      "type": "Label",
      "Location": [
        17,
        46
      ],
      "Size": [
        92,
        13
      ],
      "Text": "Rychlost kreslení:",
      "Parent": "groupBox2"
    },
    "tbWidth": {
      "type": "NumericUpDown",
      "Location": [
        123,
        18
      ],
      "Size": [
        100,
        20
      ],
      "Minimum": 50,
      "Maximum": 10000,
      "Value": 400,
      "Parent": "groupBox1"
    },
    "tbHeight": {
      "type": "NumericUpDown",
      "Location": [
        123,
        44
      ],
      "Size": [
        100,
        20
      ],
      "Minimum": 50,
      "Maximum": 10000,
      "Value": 400,
      "Parent": "groupBox1"
    },
    "tbColor": {
      "type": "Label",
      "Location": [
        123,
        71
      ],
      "Size": [
        100,
        20
      ],
      "BackColor": "#ffffff",
      "Parent": "groupBox1"
    },
    "groupBox1": {
      "type": "GroupBox",
      "Location": [
        12,
        12
      ],
      "Size": [
        246,
        100
      ],
      "Text": "Výkres"
    },
    "groupBox2": {
      "type": "GroupBox",
      "Location": [
        12,
        173
      ],
      "Size": [
        246,
        74
      ],
      "Text": "Kreslení"
    },
    "tbSteps": {
      "type": "NumericUpDown",
      "Location": [
        120,
        18
      ],
      "Size": [
        100,
        20
      ],
      "Minimum": 5,
      "Maximum": 10000,
      "Value": 100,
      "Parent": "groupBox2"
    },
    "tbSpeed": {
      "type": "NumericUpDown",
      "Location": [
        120,
        44
      ],
      "Size": [
        100,
        20
      ],
      "Minimum": 1,
      "Maximum": 10000,
      "Value": 1,
      "Parent": "groupBox2"
    },
    "button1": {
      "type": "Button",
      "Location": [
        183,
        253
      ],
      "Size": [
        75,
        23
      ],
      "Text": "OK"
    },
    "button2": {
      "type": "Button",
      "Location": [
        102,
        253
      ],
      "Size": [
        75,
        23
      ],
      "Text": "Storno"
    },
    "groupBox3": {
      "type": "GroupBox",
      "Location": [
        12,
        118
      ],
      "Size": [
        246,
        49
      ],
      "Text": "Aplikace"
    },
    "label7": {
      "type": "Label",
      "Location": [
        17,
        20
      ],
      "Size": [
        95,
        13
      ],
      "Text": "Znázornění dronů:",
      "Parent": "groupBox3"
    },
    "tbDrons": {
      "type": "ComboBox",
      "Location": [
        123,
        17
      ],
      "Size": [
        100,
        21
      ],
      "Items": [
        "Červená a zelená",
        "Modrá a žlutá"
      ],
      "Parent": "groupBox3"
    }
  },
  "Text": "Nastavení"
};
