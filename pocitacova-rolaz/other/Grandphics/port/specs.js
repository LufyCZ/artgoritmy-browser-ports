// Control order, labels, groups and constructor parameters transcribed from FOX constructors.
export const specs = {
  "contrast": {
    "class": "Contrast",
    "name": "Contrast",
    "short_name": "Contrast",
    "controls": {
      "sameValue": {
        "kind": "Bool",
        "args": []
      },
      "r": {
        "kind": "Real",
        "args": [
          0.5
        ],
        "setMinValue": "0"
      },
      "g": {
        "kind": "Real",
        "args": [
          0.5
        ],
        "setMinValue": "0"
      },
      "b": {
        "kind": "Real",
        "args": [
          0.5
        ],
        "setMinValue": "0"
      }
    },
    "nodes": [
      {
        "pos": 90,
        "name": "fxMainFrame",
        "type": "VerticalFrame",
        "args": [
          "this",
          "LAYOUT_SIDE_TOP|LAYOUT_FILL_X|LAYOUT_FILL_Y"
        ]
      },
      {
        "pos": 471,
        "name": "fxControlFrame",
        "type": "HorizontalFrame",
        "args": [
          "fxMainFrame",
          "LAYOUT_SIDE_TOP|LAYOUT_FILL_X",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0"
        ]
      },
      {
        "pos": 593,
        "name": "fxInsideFrame",
        "type": "VerticalFrame",
        "args": [
          "fxControlFrame",
          "LAYOUT_FILL_X|LAYOUT_FILL_Y",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0"
        ]
      },
      {
        "pos": 715,
        "name": "fxCheckFrame",
        "type": "HorizontalFrame",
        "args": [
          "fxInsideFrame",
          "LAYOUT_TOP|LAYOUT_FILL_X"
        ]
      },
      {
        "pos": 795,
        "name": "node795",
        "type": "Label",
        "args": [
          "fxCheckFrame",
          "\"Same values:\"",
          "NULL",
          "L_LABEL|L_LEFT"
        ]
      },
      {
        "pos": 901,
        "name": "sameValueControl",
        "type": "RNG",
        "args": [
          "fxCheckFrame",
          "this",
          "ID_SAME",
          "ID_SAME_CONFIG",
          "\"\""
        ],
        "control": "sameValue",
        "numbered": false
      },
      {
        "pos": 1006,
        "name": "fxMatrixFrame",
        "type": "HorizontalFrame",
        "args": [
          "fxInsideFrame",
          "LAYOUT_BOTTOM|LAYOUT_FILL_X"
        ]
      },
      {
        "pos": 1101,
        "name": "matrix",
        "type": "Matrix",
        "args": [
          "fxMatrixFrame",
          "2",
          "MATRIX_BY_ROWS|L_TOP"
        ]
      },
      {
        "pos": 1165,
        "name": "node1165",
        "type": "Label",
        "args": [
          "matrix",
          "\"Color:\"",
          "NULL",
          "L_LABEL|L_RIGHT"
        ]
      },
      {
        "pos": 1221,
        "name": "node1221",
        "type": "Label",
        "args": [
          "matrix",
          "\"Contrast:\"",
          "NULL",
          "L_LABEL|L_RIGHT"
        ]
      },
      {
        "pos": 1280,
        "name": "node1280",
        "type": "Label",
        "args": [
          "matrix",
          "\"R\"",
          "NULL",
          "L_LABEL|L_CENTER"
        ]
      },
      {
        "pos": 1406,
        "name": "rControl",
        "type": "RNG",
        "args": [
          "matrix",
          "this",
          "5",
          "ID_COLOR_R_CONFIG",
          "\"\""
        ],
        "control": "r",
        "numbered": false
      },
      {
        "pos": 1459,
        "name": "node1459",
        "type": "Label",
        "args": [
          "matrix",
          "\"G\"",
          "NULL",
          "L_LABEL|L_CENTER"
        ]
      },
      {
        "pos": 1585,
        "name": "gControl",
        "type": "RNG",
        "args": [
          "matrix",
          "this",
          "5",
          "ID_COLOR_G_CONFIG",
          "\"\""
        ],
        "control": "g",
        "numbered": false
      },
      {
        "pos": 1638,
        "name": "node1638",
        "type": "Label",
        "args": [
          "matrix",
          "\"B\"",
          "NULL",
          "L_LABEL|L_CENTER"
        ]
      },
      {
        "pos": 1764,
        "name": "bControl",
        "type": "RNG",
        "args": [
          "matrix",
          "this",
          "5",
          "ID_COLOR_B_CONFIG",
          "\"\""
        ],
        "control": "b",
        "numbered": false
      },
      {
        "pos": 1935,
        "name": "fxHistogramFrame",
        "type": "HorizontalFrame",
        "args": [
          "fxMainFrame",
          "LAYOUT_SIDE_BOTTOM|LAYOUT_FILL_X",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0"
        ]
      }
    ],
    "keys": {
      "r": "red",
      "sameValue": "same_values",
      "g": "green",
      "b": "blue"
    }
  },
  "threshold": {
    "class": "Threshold",
    "name": "Threshold",
    "short_name": "Threshold",
    "controls": {
      "rg_lr": {
        "kind": "Spin",
        "args": [
          0.0,
          1.0,
          0.0,
          127.0
        ]
      },
      "rg_r": {
        "kind": "Spin",
        "args": [
          128.0,
          1.0,
          1.0,
          255.0
        ]
      },
      "rg_hr": {
        "kind": "Spin",
        "args": [
          255.0,
          1.0,
          128.0,
          255.0
        ]
      },
      "rg_lg": {
        "kind": "Spin",
        "args": [
          0.0,
          1.0,
          0.0,
          127.0
        ]
      },
      "rg_g": {
        "kind": "Spin",
        "args": [
          128.0,
          1.0,
          1.0,
          255.0
        ]
      },
      "rg_hg": {
        "kind": "Spin",
        "args": [
          255.0,
          1.0,
          128.0,
          255.0
        ]
      },
      "rg_lb": {
        "kind": "Spin",
        "args": [
          0.0,
          1.0,
          0.0,
          127.0
        ]
      },
      "rg_b": {
        "kind": "Spin",
        "args": [
          128.0,
          1.0,
          1.0,
          255.0
        ]
      },
      "rg_hb": {
        "kind": "Spin",
        "args": [
          255.0,
          1.0,
          128.0,
          255.0
        ]
      }
    },
    "nodes": [
      {
        "pos": 88,
        "name": "fxMainFrame",
        "type": "VerticalFrame",
        "args": [
          "this",
          "LAYOUT_SIDE_TOP|LAYOUT_FILL_X|LAYOUT_FILL_Y"
        ]
      },
      {
        "pos": 469,
        "name": "fxControlFrame",
        "type": "HorizontalFrame",
        "args": [
          "fxMainFrame",
          "LAYOUT_SIDE_TOP|LAYOUT_FILL_X",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0"
        ]
      },
      {
        "pos": 591,
        "name": "fxInsideFrame",
        "type": "VerticalFrame",
        "args": [
          "fxControlFrame",
          "LAYOUT_FILL_X|LAYOUT_FILL_Y",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0"
        ]
      },
      {
        "pos": 715,
        "name": "fxCheckFrame",
        "type": "HorizontalFrame",
        "args": [
          "fxInsideFrame",
          "LAYOUT_TOP|LAYOUT_FILL_X"
        ]
      },
      {
        "pos": 795,
        "name": "node795",
        "type": "Label",
        "args": [
          "fxCheckFrame",
          "\"Same values:\"",
          "NULL",
          "L_LABEL|L_LEFT"
        ]
      },
      {
        "pos": 861,
        "name": "fxSameValues",
        "type": "CheckButton",
        "args": [
          "fxCheckFrame",
          "\"\"",
          "this",
          "ID_SAME",
          "L_CHECK|L_LEFT"
        ]
      },
      {
        "pos": 965,
        "name": "fxMatrixFrame",
        "type": "HorizontalFrame",
        "args": [
          "fxInsideFrame",
          "LAYOUT_BOTTOM|LAYOUT_FILL_X"
        ]
      },
      {
        "pos": 1049,
        "name": "matrix",
        "type": "Matrix",
        "args": [
          "fxMatrixFrame",
          "4",
          "MATRIX_BY_COLUMNS|L_TOP"
        ]
      },
      {
        "pos": 1117,
        "name": "node1117",
        "type": "Label",
        "args": [
          "matrix",
          "\"Color\"",
          "NULL",
          "L_LABEL|L_CENTER"
        ]
      },
      {
        "pos": 1172,
        "name": "node1172",
        "type": "Label",
        "args": [
          "matrix",
          "\"L\"",
          "NULL",
          "L_LABEL|L_CENTER"
        ]
      },
      {
        "pos": 1223,
        "name": "node1223",
        "type": "Label",
        "args": [
          "matrix",
          "\"T\"",
          "NULL",
          "L_LABEL|L_CENTER"
        ]
      },
      {
        "pos": 1274,
        "name": "node1274",
        "type": "Label",
        "args": [
          "matrix",
          "\"H\"",
          "NULL",
          "L_LABEL|L_CENTER"
        ]
      },
      {
        "pos": 1326,
        "name": "node1326",
        "type": "Label",
        "args": [
          "matrix",
          "\"Red:\"",
          "NULL",
          "L_LABEL|L_LEFT"
        ]
      },
      {
        "pos": 1451,
        "name": "rg_lrControl",
        "type": "RNG",
        "args": [
          "matrix",
          "this",
          "5",
          "ID_RAN_L_R_CONFIG",
          "ID_RAN_L_R",
          "\"\""
        ],
        "control": "rg_lr",
        "numbered": false
      },
      {
        "pos": 1593,
        "name": "rg_rControl",
        "type": "RNG",
        "args": [
          "matrix",
          "this",
          "5",
          "ID_RAN_R_CONFIG",
          "ID_RAN_R",
          "\"\""
        ],
        "control": "rg_r",
        "numbered": false
      },
      {
        "pos": 1734,
        "name": "rg_hrControl",
        "type": "RNG",
        "args": [
          "matrix",
          "this",
          "5",
          "ID_RAN_H_R_CONFIG",
          "ID_RAN_H_R",
          "\"\""
        ],
        "control": "rg_hr",
        "numbered": false
      },
      {
        "pos": 1804,
        "name": "node1804",
        "type": "Label",
        "args": [
          "matrix",
          "\"Green:\"",
          "NULL",
          "L_LABEL|L_LEFT"
        ]
      },
      {
        "pos": 1931,
        "name": "rg_lgControl",
        "type": "RNG",
        "args": [
          "matrix",
          "this",
          "5",
          "ID_RAN_L_G_CONFIG",
          "ID_RAN_L_G",
          "\"\""
        ],
        "control": "rg_lg",
        "numbered": false
      },
      {
        "pos": 2073,
        "name": "rg_gControl",
        "type": "RNG",
        "args": [
          "matrix",
          "this",
          "5",
          "ID_RAN_G_CONFIG",
          "ID_RAN_G",
          "\"\""
        ],
        "control": "rg_g",
        "numbered": false
      },
      {
        "pos": 2214,
        "name": "rg_hgControl",
        "type": "RNG",
        "args": [
          "matrix",
          "this",
          "5",
          "ID_RAN_H_G_CONFIG",
          "ID_RAN_H_G",
          "\"\""
        ],
        "control": "rg_hg",
        "numbered": false
      },
      {
        "pos": 2284,
        "name": "node2284",
        "type": "Label",
        "args": [
          "matrix",
          "\"Blue:\"",
          "NULL",
          "L_LABEL|L_LEFT"
        ]
      },
      {
        "pos": 2410,
        "name": "rg_lbControl",
        "type": "RNG",
        "args": [
          "matrix",
          "this",
          "5",
          "ID_RAN_L_B_CONFIG",
          "ID_RAN_L_B",
          "\"\""
        ],
        "control": "rg_lb",
        "numbered": false
      },
      {
        "pos": 2552,
        "name": "rg_bControl",
        "type": "RNG",
        "args": [
          "matrix",
          "this",
          "5",
          "ID_RAN_B_CONFIG",
          "ID_RAN_B",
          "\"\""
        ],
        "control": "rg_b",
        "numbered": false
      },
      {
        "pos": 2693,
        "name": "rg_hbControl",
        "type": "RNG",
        "args": [
          "matrix",
          "this",
          "5",
          "ID_RAN_H_B_CONFIG",
          "ID_RAN_H_B",
          "\"\""
        ],
        "control": "rg_hb",
        "numbered": false
      },
      {
        "pos": 2880,
        "name": "fxHistogramFrame",
        "type": "HorizontalFrame",
        "args": [
          "fxMainFrame",
          "LAYOUT_SIDE_BOTTOM|LAYOUT_FILL_X",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0"
        ]
      }
    ],
    "keys": {
      "rg_lr": "low_red",
      "rg_r": "red",
      "rg_hr": "high_red",
      "rg_lg": "low_green",
      "rg_g": "green",
      "rg_hg": "high_green",
      "rg_lb": "low_blue",
      "rg_b": "blue",
      "rg_hb": "high_blue"
    }
  },
  "swapSides": {
    "class": "SwapSides",
    "name": "Swap Sides",
    "short_name": "Swap",
    "controls": {
      "x_axis": {
        "kind": "Bool",
        "args": [],
        "setValue": "true"
      },
      "y_axis": {
        "kind": "Bool",
        "args": [],
        "setValue": "true"
      }
    },
    "nodes": [
      {
        "pos": 88,
        "name": "fxMainFrame",
        "type": "VerticalFrame",
        "args": [
          "this",
          "LAYOUT_SIDE_TOP|LAYOUT_FILL_X|LAYOUT_FILL_Y"
        ]
      },
      {
        "pos": 469,
        "name": "fxControlFrame",
        "type": "HorizontalFrame",
        "args": [
          "fxMainFrame",
          "LAYOUT_SIDE_TOP|LAYOUT_FILL_X",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0"
        ]
      },
      {
        "pos": 593,
        "name": "fxMatrixFrame",
        "type": "HorizontalFrame",
        "args": [
          "fxControlFrame",
          "LAYOUT_BOTTOM|LAYOUT_FILL_X"
        ]
      },
      {
        "pos": 688,
        "name": "matrix",
        "type": "Matrix",
        "args": [
          "fxMatrixFrame",
          "2",
          "MATRIX_BY_COLUMNS|L_TOP"
        ]
      },
      {
        "pos": 755,
        "name": "node755",
        "type": "Label",
        "args": [
          "matrix",
          "\"Swap image horizontally:\"",
          "NULL",
          "L_LABEL|L_RIGHT"
        ]
      },
      {
        "pos": 865,
        "name": "x_axisControl",
        "type": "RNG",
        "args": [
          "matrix",
          "this",
          "ID_AXIS_X",
          "\"\""
        ],
        "control": "x_axis",
        "numbered": false
      },
      {
        "pos": 937,
        "name": "node937",
        "type": "Label",
        "args": [
          "matrix",
          "\"Swap image vertically:\"",
          "NULL",
          "L_LABEL|L_RIGHT"
        ]
      },
      {
        "pos": 1045,
        "name": "y_axisControl",
        "type": "RNG",
        "args": [
          "matrix",
          "this",
          "ID_AXIS_Y",
          "\"\""
        ],
        "control": "y_axis",
        "numbered": false
      },
      {
        "pos": 1235,
        "name": "fxHistogramFrame",
        "type": "HorizontalFrame",
        "args": [
          "fxMainFrame",
          "LAYOUT_SIDE_BOTTOM|LAYOUT_FILL_X",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0"
        ]
      }
    ],
    "keys": {
      "x_axis": "x_axis",
      "y_axis": "y_axis"
    }
  },
  "binaryThreshold": {
    "class": "BinaryThreshold",
    "name": "Binary Threshold",
    "short_name": "Bin. threshold",
    "controls": {
      "rg_lr": {
        "kind": "Spin",
        "args": [
          0.0,
          1.0,
          0.0,
          127.0
        ]
      },
      "rg_r": {
        "kind": "Spin",
        "args": [
          128.0,
          1.0,
          0.0,
          255.0
        ]
      },
      "rg_hr": {
        "kind": "Spin",
        "args": [
          255.0,
          1.0,
          128.0,
          255.0
        ]
      },
      "rg_lg": {
        "kind": "Spin",
        "args": [
          0.0,
          1.0,
          0.0,
          127.0
        ]
      },
      "rg_g": {
        "kind": "Spin",
        "args": [
          128.0,
          1.0,
          0.0,
          255.0
        ]
      },
      "rg_hg": {
        "kind": "Spin",
        "args": [
          255.0,
          1.0,
          128.0,
          255.0
        ]
      },
      "rg_lb": {
        "kind": "Spin",
        "args": [
          0.0,
          1.0,
          0.0,
          127.0
        ]
      },
      "rg_b": {
        "kind": "Spin",
        "args": [
          128.0,
          1.0,
          0.0,
          255.0
        ]
      },
      "rg_hb": {
        "kind": "Spin",
        "args": [
          255.0,
          1.0,
          128.0,
          255.0
        ]
      }
    },
    "nodes": [
      {
        "pos": 89,
        "name": "fxMainFrame",
        "type": "VerticalFrame",
        "args": [
          "this",
          "LAYOUT_SIDE_TOP|LAYOUT_FILL_X|LAYOUT_FILL_Y"
        ]
      },
      {
        "pos": 470,
        "name": "fxControlFrame",
        "type": "HorizontalFrame",
        "args": [
          "fxMainFrame",
          "LAYOUT_SIDE_TOP|LAYOUT_FILL_X",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0"
        ]
      },
      {
        "pos": 592,
        "name": "fxInsideFrame",
        "type": "VerticalFrame",
        "args": [
          "fxControlFrame",
          "LAYOUT_FILL_X|LAYOUT_FILL_Y",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0"
        ]
      },
      {
        "pos": 715,
        "name": "fxCheckFrame",
        "type": "HorizontalFrame",
        "args": [
          "fxInsideFrame",
          "LAYOUT_FILL_X|L_LEFT",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0"
        ]
      },
      {
        "pos": 811,
        "name": "node811",
        "type": "Label",
        "args": [
          "fxCheckFrame",
          "\"Same values:\"",
          "NULL",
          "L_LABEL|L_LEFT"
        ]
      },
      {
        "pos": 877,
        "name": "fxSameValues",
        "type": "CheckButton",
        "args": [
          "fxCheckFrame",
          "\"\"",
          "this",
          "ID_SAME",
          "L_CHECK|L_LEFT"
        ]
      },
      {
        "pos": 981,
        "name": "fxMatrixFrame",
        "type": "HorizontalFrame",
        "args": [
          "fxInsideFrame",
          "LAYOUT_BOTTOM|LAYOUT_FILL_X"
        ]
      },
      {
        "pos": 1065,
        "name": "matrix",
        "type": "Matrix",
        "args": [
          "fxMatrixFrame",
          "4",
          "MATRIX_BY_COLUMNS|L_TOP"
        ]
      },
      {
        "pos": 1133,
        "name": "node1133",
        "type": "Label",
        "args": [
          "matrix",
          "\"Color\"",
          "NULL",
          "L_LABEL|L_CENTER"
        ]
      },
      {
        "pos": 1188,
        "name": "node1188",
        "type": "Label",
        "args": [
          "matrix",
          "\"L\"",
          "NULL",
          "L_LABEL|L_CENTER"
        ]
      },
      {
        "pos": 1239,
        "name": "node1239",
        "type": "Label",
        "args": [
          "matrix",
          "\"T\"",
          "NULL",
          "L_LABEL|L_CENTER"
        ]
      },
      {
        "pos": 1290,
        "name": "node1290",
        "type": "Label",
        "args": [
          "matrix",
          "\"H\"",
          "NULL",
          "L_LABEL|L_CENTER"
        ]
      },
      {
        "pos": 1342,
        "name": "node1342",
        "type": "Label",
        "args": [
          "matrix",
          "\"Red:\"",
          "NULL",
          "L_LABEL|L_LEFT"
        ]
      },
      {
        "pos": 1467,
        "name": "rg_lrControl",
        "type": "RNG",
        "args": [
          "matrix",
          "this",
          "5",
          "ID_RAN_L_R_CONFIG",
          "ID_RAN_L_R",
          "\"\""
        ],
        "control": "rg_lr",
        "numbered": false
      },
      {
        "pos": 1609,
        "name": "rg_rControl",
        "type": "RNG",
        "args": [
          "matrix",
          "this",
          "5",
          "ID_RAN_R_CONFIG",
          "ID_RAN_R",
          "\"\""
        ],
        "control": "rg_r",
        "numbered": false
      },
      {
        "pos": 1750,
        "name": "rg_hrControl",
        "type": "RNG",
        "args": [
          "matrix",
          "this",
          "5",
          "ID_RAN_H_R_CONFIG",
          "ID_RAN_H_R",
          "\"\""
        ],
        "control": "rg_hr",
        "numbered": false
      },
      {
        "pos": 1820,
        "name": "node1820",
        "type": "Label",
        "args": [
          "matrix",
          "\"Green:\"",
          "NULL",
          "L_LABEL|L_LEFT"
        ]
      },
      {
        "pos": 1947,
        "name": "rg_lgControl",
        "type": "RNG",
        "args": [
          "matrix",
          "this",
          "5",
          "ID_RAN_L_G_CONFIG",
          "ID_RAN_L_G",
          "\"\""
        ],
        "control": "rg_lg",
        "numbered": false
      },
      {
        "pos": 2089,
        "name": "rg_gControl",
        "type": "RNG",
        "args": [
          "matrix",
          "this",
          "5",
          "ID_RAN_G_CONFIG",
          "ID_RAN_G",
          "\"\""
        ],
        "control": "rg_g",
        "numbered": false
      },
      {
        "pos": 2230,
        "name": "rg_hgControl",
        "type": "RNG",
        "args": [
          "matrix",
          "this",
          "5",
          "ID_RAN_H_G_CONFIG",
          "ID_RAN_H_G",
          "\"\""
        ],
        "control": "rg_hg",
        "numbered": false
      },
      {
        "pos": 2300,
        "name": "node2300",
        "type": "Label",
        "args": [
          "matrix",
          "\"Blue:\"",
          "NULL",
          "L_LABEL|L_LEFT"
        ]
      },
      {
        "pos": 2426,
        "name": "rg_lbControl",
        "type": "RNG",
        "args": [
          "matrix",
          "this",
          "5",
          "ID_RAN_L_B_CONFIG",
          "ID_RAN_L_B",
          "\"\""
        ],
        "control": "rg_lb",
        "numbered": false
      },
      {
        "pos": 2568,
        "name": "rg_bControl",
        "type": "RNG",
        "args": [
          "matrix",
          "this",
          "5",
          "ID_RAN_B_CONFIG",
          "ID_RAN_B",
          "\"\""
        ],
        "control": "rg_b",
        "numbered": false
      },
      {
        "pos": 2709,
        "name": "rg_hbControl",
        "type": "RNG",
        "args": [
          "matrix",
          "this",
          "5",
          "ID_RAN_H_B_CONFIG",
          "ID_RAN_H_B",
          "\"\""
        ],
        "control": "rg_hb",
        "numbered": false
      },
      {
        "pos": 2896,
        "name": "fxHistogramFrame",
        "type": "HorizontalFrame",
        "args": [
          "fxMainFrame",
          "LAYOUT_SIDE_BOTTOM|LAYOUT_FILL_X",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0"
        ]
      }
    ],
    "keys": {
      "rg_lr": "low_red",
      "rg_r": "red",
      "rg_hr": "high_red",
      "rg_lg": "low_green",
      "rg_g": "green",
      "rg_hg": "high_green",
      "rg_lb": "low_blue",
      "rg_b": "blue",
      "rg_hb": "high_blue"
    }
  },
  "resize": {
    "class": "Resize",
    "name": "Resize",
    "short_name": "Resize",
    "controls": {
      "newWidth": {
        "kind": "Int",
        "args": [
          1.0
        ],
        "setMinValue": "1"
      },
      "newHeight": {
        "kind": "Int",
        "args": [
          1.0
        ],
        "setMinValue": "1"
      }
    },
    "nodes": [
      {
        "pos": 88,
        "name": "fxMainFrame",
        "type": "VerticalFrame",
        "args": [
          "this",
          "LAYOUT_SIDE_TOP|LAYOUT_FILL_X|LAYOUT_FILL_Y"
        ]
      },
      {
        "pos": 469,
        "name": "fxControlFrame",
        "type": "HorizontalFrame",
        "args": [
          "fxMainFrame",
          "LAYOUT_SIDE_TOP|LAYOUT_FILL_X",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0"
        ]
      },
      {
        "pos": 586,
        "name": "fxGBResizeH",
        "type": "GroupBox",
        "args": [
          "fxControlFrame",
          "\"New size\"",
          "L_GROUP|L_LEFT"
        ]
      },
      {
        "pos": 680,
        "name": "fxFrameResizeH",
        "type": "HorizontalFrame",
        "args": [
          "fxGBResizeH",
          "LAYOUT_SIDE_TOP|LAYOUT_FILL_X"
        ]
      },
      {
        "pos": 775,
        "name": "fxMatrixLR",
        "type": "Matrix",
        "args": [
          "fxFrameResizeH",
          "2",
          "MATRIX_BY_COLUMNS|L_LEFT"
        ]
      },
      {
        "pos": 914,
        "name": "node914",
        "type": "Label",
        "args": [
          "fxMatrixLR",
          "\"Width:\"",
          "NULL",
          "L_LABEL|L_CENTER"
        ]
      },
      {
        "pos": 974,
        "name": "newWidthControl",
        "type": "RNG",
        "args": [
          "fxMatrixLR",
          "this",
          "5",
          "ID_NEW_WIDTH",
          "\"\""
        ],
        "control": "newWidth",
        "numbered": false
      },
      {
        "pos": 1033,
        "name": "node1033",
        "type": "Label",
        "args": [
          "fxMatrixLR",
          "\"Height:\"",
          "NULL",
          "L_LABEL|L_CENTER"
        ]
      },
      {
        "pos": 1162,
        "name": "newHeightControl",
        "type": "RNG",
        "args": [
          "fxMatrixLR",
          "this",
          "5",
          "ID_NEW_HEIGHT",
          "\"\""
        ],
        "control": "newHeight",
        "numbered": false
      },
      {
        "pos": 1341,
        "name": "fxHistogramFrame",
        "type": "HorizontalFrame",
        "args": [
          "fxMainFrame",
          "LAYOUT_SIDE_BOTTOM|LAYOUT_FILL_X",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0"
        ]
      }
    ],
    "keys": {
      "newWidth": "new_width",
      "newHeight": "new_height"
    }
  },
  "inversion": {
    "class": "Inversion",
    "name": "Inversion",
    "short_name": "Inversion",
    "controls": {
      "negate_r": {
        "kind": "Bool",
        "args": [],
        "setValue": "true"
      },
      "negate_g": {
        "kind": "Bool",
        "args": [],
        "setValue": "true"
      },
      "negate_b": {
        "kind": "Bool",
        "args": [],
        "setValue": "true"
      }
    },
    "nodes": [
      {
        "pos": 88,
        "name": "fxMainFrame",
        "type": "VerticalFrame",
        "args": [
          "this",
          "LAYOUT_SIDE_TOP|LAYOUT_FILL_X|LAYOUT_FILL_Y"
        ]
      },
      {
        "pos": 469,
        "name": "fxControlFrame",
        "type": "HorizontalFrame",
        "args": [
          "fxMainFrame",
          "LAYOUT_SIDE_TOP|LAYOUT_FILL_X",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0"
        ]
      },
      {
        "pos": 593,
        "name": "fxMatrixFrame",
        "type": "HorizontalFrame",
        "args": [
          "fxControlFrame",
          "LAYOUT_BOTTOM|LAYOUT_FILL_X"
        ]
      },
      {
        "pos": 678,
        "name": "matrix",
        "type": "Matrix",
        "args": [
          "fxMatrixFrame",
          "2",
          "MATRIX_BY_COLUMNS|L_TOP"
        ]
      },
      {
        "pos": 745,
        "name": "node745",
        "type": "Label",
        "args": [
          "matrix",
          "\"negate R:\"",
          "NULL",
          "L_LABEL|L_RIGHT"
        ]
      },
      {
        "pos": 842,
        "name": "negate_rControl",
        "type": "RNG",
        "args": [
          "matrix",
          "this",
          "ID_NEGATE_R_CONFIG",
          "\"\""
        ],
        "control": "negate_r",
        "numbered": false
      },
      {
        "pos": 927,
        "name": "node927",
        "type": "Label",
        "args": [
          "matrix",
          "\"negate G:\"",
          "NULL",
          "L_LABEL|L_RIGHT"
        ]
      },
      {
        "pos": 1024,
        "name": "negate_gControl",
        "type": "RNG",
        "args": [
          "matrix",
          "this",
          "ID_NEGATE_G_CONFIG",
          "\"\""
        ],
        "control": "negate_g",
        "numbered": false
      },
      {
        "pos": 1109,
        "name": "node1109",
        "type": "Label",
        "args": [
          "matrix",
          "\"negate B:\"",
          "NULL",
          "L_LABEL|L_RIGHT"
        ]
      },
      {
        "pos": 1206,
        "name": "negate_bControl",
        "type": "RNG",
        "args": [
          "matrix",
          "this",
          "ID_NEGATE_B_CONFIG",
          "\"\""
        ],
        "control": "negate_b",
        "numbered": false
      },
      {
        "pos": 1409,
        "name": "fxHistogramFrame",
        "type": "HorizontalFrame",
        "args": [
          "fxMainFrame",
          "LAYOUT_SIDE_BOTTOM|LAYOUT_FILL_X",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0"
        ]
      }
    ],
    "keys": {
      "negate_r": "negate_r",
      "negate_g": "negate_g",
      "negate_b": "negate_b"
    }
  },
  "crop": {
    "class": "Crop",
    "name": "Crop",
    "short_name": "Crop",
    "controls": {
      "top": {
        "kind": "Spin",
        "args": [
          0.0,
          1.0,
          0.0,
          0.0
        ]
      },
      "left": {
        "kind": "Spin",
        "args": [
          0.0,
          1.0,
          0.0,
          0.0
        ]
      },
      "bottom": {
        "kind": "Spin",
        "args": [
          0.0,
          1.0,
          0.0,
          0.0
        ]
      },
      "right": {
        "kind": "Spin",
        "args": [
          0.0,
          1.0,
          0.0,
          0.0
        ]
      }
    },
    "nodes": [
      {
        "pos": 88,
        "name": "fxMainFrame",
        "type": "VerticalFrame",
        "args": [
          "this",
          "LAYOUT_SIDE_TOP|LAYOUT_FILL_X|LAYOUT_FILL_Y"
        ]
      },
      {
        "pos": 469,
        "name": "fxControlFrame",
        "type": "HorizontalFrame",
        "args": [
          "fxMainFrame",
          "LAYOUT_SIDE_TOP|LAYOUT_FILL_X",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0"
        ]
      },
      {
        "pos": 586,
        "name": "fxGBCropH",
        "type": "GroupBox",
        "args": [
          "fxControlFrame",
          "\"Top-left corner\"",
          "L_GROUP|L_LEFT"
        ]
      },
      {
        "pos": 685,
        "name": "fxFrameCropH",
        "type": "HorizontalFrame",
        "args": [
          "fxGBCropH",
          "LAYOUT_SIDE_TOP|LAYOUT_FILL_X"
        ]
      },
      {
        "pos": 776,
        "name": "fxMatrixLR",
        "type": "Matrix",
        "args": [
          "fxFrameCropH",
          "2",
          "MATRIX_BY_COLUMNS|L_LEFT"
        ]
      },
      {
        "pos": 891,
        "name": "node891",
        "type": "Label",
        "args": [
          "fxMatrixLR",
          "\"Top:\"",
          "NULL",
          "L_LABEL|L_CENTER"
        ]
      },
      {
        "pos": 949,
        "name": "topControl",
        "type": "RNG",
        "args": [
          "fxMatrixLR",
          "this",
          "5",
          "ID_CROP_LEFT",
          "\"\""
        ],
        "control": "top",
        "numbered": false
      },
      {
        "pos": 1003,
        "name": "node1003",
        "type": "Label",
        "args": [
          "fxMatrixLR",
          "\"Left:\"",
          "NULL",
          "L_LABEL|L_CENTER"
        ]
      },
      {
        "pos": 1107,
        "name": "leftControl",
        "type": "RNG",
        "args": [
          "fxMatrixLR",
          "this",
          "5",
          "ID_CROP_RIGHT",
          "\"\""
        ],
        "control": "left",
        "numbered": false
      },
      {
        "pos": 1176,
        "name": "fxGBCropV",
        "type": "GroupBox",
        "args": [
          "fxControlFrame",
          "\"Bottom-right corner\"",
          "L_GROUP|L_LEFT"
        ]
      },
      {
        "pos": 1279,
        "name": "fxFrameCropV",
        "type": "HorizontalFrame",
        "args": [
          "fxGBCropV",
          "LAYOUT_SIDE_TOP|LAYOUT_FILL_X"
        ]
      },
      {
        "pos": 1370,
        "name": "fxMatrixTB",
        "type": "Matrix",
        "args": [
          "fxFrameCropV",
          "2",
          "MATRIX_BY_COLUMNS|L_LEFT"
        ]
      },
      {
        "pos": 1441,
        "name": "node1441",
        "type": "Label",
        "args": [
          "fxMatrixTB",
          "\"Bottom:\"",
          "NULL",
          "L_LABEL|L_LEFT"
        ]
      },
      {
        "pos": 1547,
        "name": "bottomControl",
        "type": "RNG",
        "args": [
          "fxMatrixTB",
          "this",
          "5",
          "ID_CROP_TOP",
          "\"\""
        ],
        "control": "bottom",
        "numbered": false
      },
      {
        "pos": 1603,
        "name": "node1603",
        "type": "Label",
        "args": [
          "fxMatrixTB",
          "\"Right:\"",
          "NULL",
          "L_LABEL|L_LEFT"
        ]
      },
      {
        "pos": 1707,
        "name": "rightControl",
        "type": "RNG",
        "args": [
          "fxMatrixTB",
          "this",
          "5",
          "ID_CROP_BOTTOM",
          "\"\""
        ],
        "control": "right",
        "numbered": false
      },
      {
        "pos": 1883,
        "name": "fxHistogramFrame",
        "type": "HorizontalFrame",
        "args": [
          "fxMainFrame",
          "LAYOUT_SIDE_BOTTOM|LAYOUT_FILL_X",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0"
        ]
      }
    ],
    "keys": {
      "bottom": "bottom",
      "right": "right",
      "top": "top",
      "left": "left"
    }
  },
  "random": {
    "class": "RandomTransformation",
    "name": "Random",
    "short_name": "Random",
    "controls": {
      "resultSizeWidth": {
        "kind": "Spin",
        "args": [
          1.0,
          10.0,
          1.0,
          10000000.0
        ]
      },
      "resultSizeHeight": {
        "kind": "Spin",
        "args": [
          1.0,
          10.0,
          1.0,
          10000000.0
        ]
      },
      "iterations": {
        "kind": "Spin",
        "args": [
          100.0,
          100.0,
          1.0,
          10000000.0
        ]
      },
      "sourcePixelPlacing": {
        "kind": "List",
        "args": [
          [
            "paste",
            "average",
            "min",
            "max",
            "alpha",
            "agg. min",
            "agg. max",
            "agg. alpha"
          ]
        ]
      },
      "shiftX": {
        "kind": "Spin",
        "args": [
          0.0,
          10.0,
          -10000000.0,
          10000000.0
        ]
      },
      "shiftY": {
        "kind": "Spin",
        "args": [
          0.0,
          10.0,
          -10000000.0,
          10000000.0
        ]
      },
      "shiftType": {
        "kind": "List",
        "args": [
          [
            "center",
            "top left",
            "top right",
            "bottom left",
            "bottom right"
          ]
        ]
      },
      "sizeX": {
        "kind": "Spin",
        "args": [
          1.0,
          10.0,
          1.0,
          10000000.0
        ]
      },
      "sizeY": {
        "kind": "Spin",
        "args": [
          1.0,
          10.0,
          1.0,
          10000000.0
        ]
      },
      "rotation": {
        "kind": "Real",
        "args": [
          0.0
        ]
      },
      "sourceMaskApply": {
        "kind": "List",
        "args": [
          [
            "before",
            "after"
          ]
        ]
      },
      "sourceMask": {
        "kind": "List",
        "args": [
          "sources"
        ]
      },
      "suitSourceMaskX": {
        "kind": "List",
        "args": [
          [
            "fit to image",
            "repeat"
          ]
        ]
      },
      "suitSourceMaskY": {
        "kind": "List",
        "args": [
          [
            "fit to image",
            "repeat"
          ]
        ]
      },
      "sourceMaskColor": {
        "kind": "List",
        "args": [
          [
            "black",
            "white"
          ]
        ]
      },
      "resultMask": {
        "kind": "List",
        "args": [
          "sources"
        ]
      },
      "suitResultMaskX": {
        "kind": "List",
        "args": [
          [
            "fit to image",
            "repeat"
          ]
        ]
      },
      "suitResultMaskY": {
        "kind": "List",
        "args": [
          [
            "fit to image",
            "repeat"
          ]
        ]
      },
      "resultMaskColor": {
        "kind": "List",
        "args": [
          [
            "black",
            "white"
          ]
        ]
      },
      "resultPixelPlacing": {
        "kind": "List",
        "args": [
          [
            "linear",
            "inversion",
            "average",
            "min",
            "max"
          ]
        ]
      },
      "aggMinR": {
        "kind": "Real",
        "args": [
          0.3
        ],
        "setMinValue": "0"
      },
      "aggMinG": {
        "kind": "Real",
        "args": [
          0.59
        ],
        "setMinValue": "0"
      },
      "aggMinB": {
        "kind": "Real",
        "args": [
          0.11
        ],
        "setMinValue": "0"
      },
      "aggMaxR": {
        "kind": "Real",
        "args": [
          0.3
        ],
        "setMinValue": "0"
      },
      "aggMaxG": {
        "kind": "Real",
        "args": [
          0.59
        ],
        "setMinValue": "0"
      },
      "aggMaxB": {
        "kind": "Real",
        "args": [
          0.11
        ],
        "setMinValue": "0"
      },
      "aggAlphaR": {
        "kind": "Real",
        "args": [
          0.3
        ],
        "setMinValue": "0"
      },
      "aggAlphaG": {
        "kind": "Real",
        "args": [
          0.59
        ],
        "setMinValue": "0"
      },
      "aggAlphaB": {
        "kind": "Real",
        "args": [
          0.11
        ],
        "setMinValue": "0"
      }
    },
    "nodes": [
      {
        "pos": 251,
        "name": "fxMainFrame",
        "type": "VerticalFrame",
        "args": [
          "this",
          "LAYOUT_SIDE_TOP|LAYOUT_FILL_X|LAYOUT_FILL_Y"
        ]
      },
      {
        "pos": 632,
        "name": "fxControlFrame",
        "type": "HorizontalFrame",
        "args": [
          "fxMainFrame",
          "LAYOUT_SIDE_TOP|LAYOUT_FILL_X|PACK_UNIFORM_WIDTH",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0"
        ]
      },
      {
        "pos": 773,
        "name": "fxVerticalFrame",
        "type": "VerticalFrame",
        "args": [
          "fxControlFrame",
          "LAYOUT_SIDE_TOP|LAYOUT_FILL_X",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0"
        ]
      },
      {
        "pos": 900,
        "name": "fxTabFrame",
        "type": "HorizontalFrame",
        "args": [
          "fxVerticalFrame",
          "LAYOUT_SIDE_TOP|LAYOUT_FILL_X",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0"
        ]
      },
      {
        "pos": 1005,
        "name": "tabs",
        "type": "TabBook",
        "args": [
          "fxTabFrame",
          "this",
          "ID_PANEL",
          "LAYOUT_FILL_X|LAYOUT_FILL_Y|LAYOUT_RIGHT"
        ]
      },
      {
        "pos": 1096,
        "name": "tabResult",
        "type": "TabItem",
        "args": [
          "tabs",
          "\"Result image\"",
          "NULL"
        ]
      },
      {
        "pos": 1169,
        "name": "fxResultFrame",
        "type": "HorizontalFrame",
        "args": [
          "tabs",
          "LAYOUT_SIDE_TOP|LAYOUT_FILL_X|FRAME_RAISED",
          "0",
          "0",
          "0",
          "0",
          "5",
          "5",
          "5",
          "5",
          "5",
          "5"
        ]
      },
      {
        "pos": 1291,
        "name": "fxSizeGroup",
        "type": "GroupBox",
        "args": [
          "fxResultFrame",
          "\"Image Size\"",
          "L_GROUP"
        ]
      },
      {
        "pos": 1370,
        "name": "fxResultSizeMatrix",
        "type": "Matrix",
        "args": [
          "fxSizeGroup",
          "1",
          "MATRIX_BY_COLUMNS"
        ]
      },
      {
        "pos": 1505,
        "name": "resultSizeWidthControl",
        "type": "RNG",
        "args": [
          "fxResultSizeMatrix",
          "this",
          "5",
          "ID_RESULT_IMAGE_WIDTH_CONFIG",
          "\"Width:\""
        ],
        "control": "resultSizeWidth",
        "numbered": false
      },
      {
        "pos": 1666,
        "name": "resultSizeHeightControl",
        "type": "RNG",
        "args": [
          "fxResultSizeMatrix",
          "this",
          "5",
          "ID_RESULT_IMAGE_HEIGHT_CONFIG",
          "\"Height:\""
        ],
        "control": "resultSizeHeight",
        "numbered": false
      },
      {
        "pos": 1778,
        "name": "fxIterGroup",
        "type": "GroupBox",
        "args": [
          "fxResultFrame",
          "\"Iterations\"",
          "L_GROUP"
        ]
      },
      {
        "pos": 1857,
        "name": "fxIterMatrix",
        "type": "Matrix",
        "args": [
          "fxIterGroup",
          "1",
          "MATRIX_BY_COLUMNS"
        ]
      },
      {
        "pos": 1984,
        "name": "iterationsControl",
        "type": "RNG",
        "args": [
          "fxIterMatrix",
          "this",
          "5",
          "ID_ITERATIONS_CONFIG",
          "\"Count:\""
        ],
        "control": "iterations",
        "numbered": false
      },
      {
        "pos": 2074,
        "name": "fxBackgroundGroup",
        "type": "GroupBox",
        "args": [
          "fxResultFrame",
          "\"Colors\"",
          "L_GROUP"
        ]
      },
      {
        "pos": 2155,
        "name": "fxBackMatrix",
        "type": "Matrix",
        "args": [
          "fxBackgroundGroup",
          "2",
          "MATRIX_BY_COLUMNS"
        ]
      },
      {
        "pos": 2226,
        "name": "node2226",
        "type": "Label",
        "args": [
          "fxBackMatrix",
          "\"Background:\"",
          "NULL",
          "L_LABEL|L_RIGHT"
        ]
      },
      {
        "pos": 2292,
        "name": "fxCWBackground",
        "type": "ColorWell",
        "args": [
          "fxBackMatrix",
          "FXRGB(255,255,255)",
          "this",
          "ID_BG_COLOR",
          "FRAME_SUNKEN|FRAME_THICK|ICON_AFTER_TEXT|LAYOUT_FIX_WIDTH|LAYOUT_FIX_HEIGHT|L_LEFT",
          "0",
          "0",
          "60",
          "30"
        ]
      },
      {
        "pos": 2475,
        "name": "node2475",
        "type": "Label",
        "args": [
          "fxBackMatrix",
          "\"Pixel placing:\"",
          "NULL",
          "L_LABEL|L_RIGHT"
        ]
      },
      {
        "pos": 2740,
        "name": "sourcePixelPlacingControl",
        "type": "RNG",
        "args": [
          "fxBackMatrix",
          "this",
          "70",
          "ID_SOURCE_PIXEL_PLACING_CHANGE",
          "ID_SOURCE_PIXEL_PLACING_CONFIG",
          "\"\""
        ],
        "control": "sourcePixelPlacing",
        "numbered": false
      },
      {
        "pos": 2864,
        "name": "tabTransform",
        "type": "TabItem",
        "args": [
          "tabs",
          "\"Transformations\"",
          "NULL"
        ]
      },
      {
        "pos": 2945,
        "name": "fxTransfFrame",
        "type": "HorizontalFrame",
        "args": [
          "tabs",
          "LAYOUT_SIDE_TOP|LAYOUT_FILL_X|FRAME_RAISED",
          "0",
          "0",
          "0",
          "0",
          "5",
          "5",
          "5",
          "5",
          "5",
          "5"
        ]
      },
      {
        "pos": 3067,
        "name": "fxShiftGroup",
        "type": "GroupBox",
        "args": [
          "fxTransfFrame",
          "\"Shift\"",
          "L_GROUP"
        ]
      },
      {
        "pos": 3142,
        "name": "fxShiftMatrix",
        "type": "Matrix",
        "args": [
          "fxShiftGroup",
          "2",
          "MATRIX_BY_COLUMNS"
        ]
      },
      {
        "pos": 3209,
        "name": "node3209",
        "type": "Label",
        "args": [
          "fxShiftMatrix",
          "\"X:\"",
          "NULL",
          "L_LABEL|L_RIGHT"
        ]
      },
      {
        "pos": 3330,
        "name": "shiftXControl",
        "type": "RNG",
        "args": [
          "fxShiftMatrix",
          "this",
          "5",
          "ID_SHIFT_X_CONFIG",
          "\"\""
        ],
        "control": "shiftX",
        "numbered": false
      },
      {
        "pos": 3395,
        "name": "node3395",
        "type": "Label",
        "args": [
          "fxShiftMatrix",
          "\"Y:\"",
          "NULL",
          "L_LABEL|L_RIGHT"
        ]
      },
      {
        "pos": 3516,
        "name": "shiftYControl",
        "type": "RNG",
        "args": [
          "fxShiftMatrix",
          "this",
          "5",
          "ID_SHIFT_Y_CONFIG",
          "\"\""
        ],
        "control": "shiftY",
        "numbered": false
      },
      {
        "pos": 3581,
        "name": "node3581",
        "type": "Label",
        "args": [
          "fxShiftMatrix",
          "\"From:\"",
          "NULL",
          "L_LABEL|L_RIGHT"
        ]
      },
      {
        "pos": 3829,
        "name": "shiftTypeControl",
        "type": "RNG",
        "args": [
          "fxShiftMatrix",
          "this",
          "50",
          "ID_SHIFT_TYPE_CHANGE",
          "ID_SHIFT_TYPE_CONFIG",
          "\"\""
        ],
        "control": "shiftType",
        "numbered": false
      },
      {
        "pos": 3936,
        "name": "fxScaleGroup",
        "type": "GroupBox",
        "args": [
          "fxTransfFrame",
          "\"Size\"",
          "L_GROUP"
        ]
      },
      {
        "pos": 4010,
        "name": "fxSizeMatrix",
        "type": "Matrix",
        "args": [
          "fxScaleGroup",
          "1",
          "MATRIX_BY_COLUMNS"
        ]
      },
      {
        "pos": 4130,
        "name": "sizeXControl",
        "type": "RNG",
        "args": [
          "fxSizeMatrix",
          "this",
          "5",
          "ID_SIZE_X_CONFIG",
          "\"X:\""
        ],
        "control": "sizeX",
        "numbered": false
      },
      {
        "pos": 4248,
        "name": "sizeYControl",
        "type": "RNG",
        "args": [
          "fxSizeMatrix",
          "this",
          "5",
          "ID_SIZE_Y_CONFIG",
          "\"Y:\""
        ],
        "control": "sizeY",
        "numbered": false
      },
      {
        "pos": 4325,
        "name": "fxRotateGroup",
        "type": "GroupBox",
        "args": [
          "fxTransfFrame",
          "\"Rotation\"",
          "L_GROUP"
        ]
      },
      {
        "pos": 4430,
        "name": "rotationControl",
        "type": "RNG",
        "args": [
          "fxRotateGroup",
          "this",
          "5",
          "ID_ROTATION_CONFIG",
          "\"Clockwise:\""
        ],
        "control": "rotation",
        "numbered": false
      },
      {
        "pos": 4515,
        "name": "tabSourceMask",
        "type": "TabItem",
        "args": [
          "tabs",
          "\"Source mask\"",
          "NULL"
        ]
      },
      {
        "pos": 4593,
        "name": "fxSourceMaskFrame",
        "type": "HorizontalFrame",
        "args": [
          "tabs",
          "LAYOUT_SIDE_TOP|LAYOUT_FILL_X|FRAME_RAISED",
          "0",
          "0",
          "0",
          "0",
          "5",
          "5",
          "5",
          "5",
          "5",
          "5"
        ]
      },
      {
        "pos": 4719,
        "name": "fxSourceMaskGroup",
        "type": "GroupBox",
        "args": [
          "fxSourceMaskFrame",
          "\"General options\"",
          "L_GROUP"
        ]
      },
      {
        "pos": 4813,
        "name": "fxSourceMaskMatrix",
        "type": "Matrix",
        "args": [
          "fxSourceMaskGroup",
          "2",
          "MATRIX_BY_COLUMNS"
        ]
      },
      {
        "pos": 4890,
        "name": "node4890",
        "type": "Label",
        "args": [
          "fxSourceMaskMatrix",
          "\"Use mask:\"",
          "NULL",
          "L_LABEL|L_RIGHT"
        ]
      },
      {
        "pos": 4979,
        "name": "fxCBSourceMaskFrame",
        "type": "HorizontalFrame",
        "args": [
          "fxSourceMaskMatrix",
          "L_LEFT"
        ]
      },
      {
        "pos": 5053,
        "name": "fxCBSourceMask",
        "type": "CheckButton",
        "args": [
          "fxCBSourceMaskFrame",
          "\"\"",
          "this",
          "ID_IS_SOURCE_MASK",
          "L_CHECK|L_LEFT"
        ]
      },
      {
        "pos": 5157,
        "name": "node5157",
        "type": "Label",
        "args": [
          "fxSourceMaskMatrix",
          "\"Apply:\"",
          "NULL",
          "L_LABEL|L_RIGHT"
        ]
      },
      {
        "pos": 5351,
        "name": "sourceMaskApplyControl",
        "type": "RNG",
        "args": [
          "fxSourceMaskMatrix",
          "this",
          "38",
          "ID_SOURCE_APPLY_CHANGE",
          "ID_SOURCE_APPLY_CONFIG",
          "\"\""
        ],
        "control": "sourceMaskApply",
        "numbered": false
      },
      {
        "pos": 5598,
        "name": "node5598",
        "type": "Label",
        "args": [
          "fxSourceMaskMatrix",
          "\"Source:\"",
          "NULL",
          "L_LABEL|L_RIGHT"
        ]
      },
      {
        "pos": 5737,
        "name": "sourceMaskControl",
        "type": "RNG",
        "args": [
          "fxSourceMaskMatrix",
          "this",
          "50",
          "ID_SOURCE_MASK_CHANGE",
          "ID_SOURCE_MASK_CONFIG",
          "\"\""
        ],
        "control": "sourceMask",
        "numbered": true
      },
      {
        "pos": 5884,
        "name": "fxGBSourceMaskFit",
        "type": "GroupBox",
        "args": [
          "fxSourceMaskFrame",
          "\"Suit mask\"",
          "L_GROUP"
        ]
      },
      {
        "pos": 5972,
        "name": "fxSuitSourceMaskMatrix",
        "type": "Matrix",
        "args": [
          "fxGBSourceMaskFit",
          "2",
          "MATRIX_BY_COLUMNS"
        ]
      },
      {
        "pos": 6053,
        "name": "node6053",
        "type": "Label",
        "args": [
          "fxSuitSourceMaskMatrix",
          "\"X:\"",
          "voidIcon",
          "L_LABEL|L_RIGHT"
        ]
      },
      {
        "pos": 6242,
        "name": "suitSourceMaskXControl",
        "type": "RNG",
        "args": [
          "fxSuitSourceMaskMatrix",
          "this",
          "38",
          "ID_SUIT_SOURCE_MASK_X_CHANGE",
          "ID_SUIT_SOURCE_MASK_X_CONFIG",
          "\"\""
        ],
        "control": "suitSourceMaskX",
        "numbered": false
      },
      {
        "pos": 6367,
        "name": "node6367",
        "type": "Label",
        "args": [
          "fxSuitSourceMaskMatrix",
          "\"Y:\"",
          "voidIcon",
          "L_LABEL|L_RIGHT"
        ]
      },
      {
        "pos": 6500,
        "name": "suitSourceMaskYControl",
        "type": "RNG",
        "args": [
          "fxSuitSourceMaskMatrix",
          "this",
          "38",
          "ID_SUIT_SOURCE_MASK_Y_CHANGE",
          "ID_SUIT_SOURCE_MASK_Y_CONFIG",
          "\"\""
        ],
        "control": "suitSourceMaskY",
        "numbered": false
      },
      {
        "pos": 6638,
        "name": "fxGBSourceMaskColor",
        "type": "GroupBox",
        "args": [
          "fxSourceMaskFrame",
          "\"Mask color\"",
          "L_TOP|L_GROUP"
        ]
      },
      {
        "pos": 6839,
        "name": "sourceMaskColorControl",
        "type": "RNG",
        "args": [
          "fxGBSourceMaskColor",
          "this",
          "38",
          "ID_SOURCE_MASK_COLOR_CHANGE",
          "ID_SOURCE_MASK_COLOR_CONFIG",
          "\"\""
        ],
        "control": "sourceMaskColor",
        "numbered": false
      },
      {
        "pos": 6966,
        "name": "tabResultMask",
        "type": "TabItem",
        "args": [
          "tabs",
          "\"Result mask\"",
          "NULL"
        ]
      },
      {
        "pos": 7044,
        "name": "fxResultMaskFrame",
        "type": "HorizontalFrame",
        "args": [
          "tabs",
          "LAYOUT_SIDE_TOP|LAYOUT_FILL_X|FRAME_RAISED",
          "0",
          "0",
          "0",
          "0",
          "5",
          "5",
          "5",
          "5",
          "5",
          "5"
        ]
      },
      {
        "pos": 7170,
        "name": "fxResultMaskGroup",
        "type": "GroupBox",
        "args": [
          "fxResultMaskFrame",
          "\"General options\"",
          "L_GROUP|L_TOP"
        ]
      },
      {
        "pos": 7270,
        "name": "fxResultMaskMatrix",
        "type": "Matrix",
        "args": [
          "fxResultMaskGroup",
          "2",
          "MATRIX_BY_COLUMNS"
        ]
      },
      {
        "pos": 7347,
        "name": "node7347",
        "type": "Label",
        "args": [
          "fxResultMaskMatrix",
          "\"Use mask:\"",
          "NULL",
          "L_LABEL|L_RIGHT"
        ]
      },
      {
        "pos": 7436,
        "name": "fxCBResultMaskFrame",
        "type": "HorizontalFrame",
        "args": [
          "fxResultMaskMatrix",
          "L_LEFT"
        ]
      },
      {
        "pos": 7510,
        "name": "fxCBResultMask",
        "type": "CheckButton",
        "args": [
          "fxCBResultMaskFrame",
          "\"\"",
          "this",
          "ID_IS_RESULT_MASK",
          "L_CHECK|L_LEFT"
        ]
      },
      {
        "pos": 7613,
        "name": "node7613",
        "type": "Label",
        "args": [
          "fxResultMaskMatrix",
          "\"Source:\"",
          "NULL",
          "L_LABEL|L_RIGHT"
        ]
      },
      {
        "pos": 7752,
        "name": "resultMaskControl",
        "type": "RNG",
        "args": [
          "fxResultMaskMatrix",
          "this",
          "50",
          "ID_RESULT_MASK_CHANGE",
          "ID_RESULT_MASK_CONFIG",
          "\"\""
        ],
        "control": "resultMask",
        "numbered": true
      },
      {
        "pos": 7899,
        "name": "fxGBResultMaskFit",
        "type": "GroupBox",
        "args": [
          "fxResultMaskFrame",
          "\"Suit mask\"",
          "L_GROUP"
        ]
      },
      {
        "pos": 7987,
        "name": "fxSuitResultMaskMatrix",
        "type": "Matrix",
        "args": [
          "fxGBResultMaskFit",
          "2",
          "MATRIX_BY_COLUMNS"
        ]
      },
      {
        "pos": 8068,
        "name": "node8068",
        "type": "Label",
        "args": [
          "fxSuitResultMaskMatrix",
          "\"X:\"",
          "NULL",
          "L_LABEL|L_RIGHT"
        ]
      },
      {
        "pos": 8197,
        "name": "suitResultMaskXControl",
        "type": "RNG",
        "args": [
          "fxSuitResultMaskMatrix",
          "this",
          "38",
          "ID_SUIT_RESULT_MASK_X_CHANGE",
          "ID_SUIT_RESULT_MASK_X_CONFIG",
          "\"\""
        ],
        "control": "suitResultMaskX",
        "numbered": false
      },
      {
        "pos": 8322,
        "name": "node8322",
        "type": "Label",
        "args": [
          "fxSuitResultMaskMatrix",
          "\"Y:\"",
          "NULL",
          "L_LABEL|L_RIGHT"
        ]
      },
      {
        "pos": 8451,
        "name": "suitResultMaskYControl",
        "type": "RNG",
        "args": [
          "fxSuitResultMaskMatrix",
          "this",
          "38",
          "ID_SUIT_RESULT_MASK_Y_CHANGE",
          "ID_SUIT_RESULT_MASK_Y_CONFIG",
          "\"\""
        ],
        "control": "suitResultMaskY",
        "numbered": false
      },
      {
        "pos": 8594,
        "name": "fxResultMaskPlacing",
        "type": "VerticalFrame",
        "args": [
          "fxResultMaskFrame",
          "L_TOP",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0"
        ]
      },
      {
        "pos": 8697,
        "name": "fxGBResultMaskColor",
        "type": "GroupBox",
        "args": [
          "fxResultMaskPlacing",
          "\"Mask color\"",
          "L_GROUP|L_TOP"
        ]
      },
      {
        "pos": 8849,
        "name": "resultMaskColorControl",
        "type": "RNG",
        "args": [
          "fxGBResultMaskColor",
          "this",
          "38",
          "ID_RESULT_MASK_COLOR_CHANGE",
          "ID_RESULT_MASK_COLOR_CONFIG",
          "\"\""
        ],
        "control": "resultMaskColor",
        "numbered": false
      },
      {
        "pos": 8982,
        "name": "fxGBResultPixelPlacing",
        "type": "GroupBox",
        "args": [
          "fxResultMaskPlacing",
          "\"Pixel placing\"",
          "L_GROUP|L_TOP"
        ]
      },
      {
        "pos": 9240,
        "name": "resultPixelPlacingControl",
        "type": "RNG",
        "args": [
          "fxGBResultPixelPlacing",
          "this",
          "60",
          "ID_RESULT_PIXEL_PLACING_CHANGE",
          "ID_RESULT_PIXEL_PLACING_CONFIG",
          "\"\""
        ],
        "control": "resultPixelPlacing",
        "numbered": false
      },
      {
        "pos": 9373,
        "name": "tabOther",
        "type": "TabItem",
        "args": [
          "tabs",
          "\"Other\"",
          "NULL"
        ]
      },
      {
        "pos": 9440,
        "name": "fxOtherFrame",
        "type": "HorizontalFrame",
        "args": [
          "tabs",
          "LAYOUT_SIDE_TOP|LAYOUT_FILL_X|FRAME_RAISED",
          "0",
          "0",
          "0",
          "0",
          "5",
          "5",
          "5",
          "5",
          "5",
          "5"
        ]
      },
      {
        "pos": 9561,
        "name": "fxGBOtherAgg",
        "type": "GroupBox",
        "args": [
          "fxOtherFrame",
          "\"Aggregate pixel placing parameters\"",
          "L_GROUP"
        ]
      },
      {
        "pos": 9664,
        "name": "fxOtherAggMatrix",
        "type": "Matrix",
        "args": [
          "fxGBOtherAgg",
          "4",
          "MATRIX_BY_COLUMNS"
        ]
      },
      {
        "pos": 9734,
        "name": "node9734",
        "type": "Label",
        "args": [
          "fxOtherAggMatrix",
          "\"\"",
          "NULL",
          "L_LABEL|L_RIGHT"
        ]
      },
      {
        "pos": 9793,
        "name": "node9793",
        "type": "Label",
        "args": [
          "fxOtherAggMatrix",
          "\"R\"",
          "NULL",
          "L_LABEL|L_CENTER"
        ]
      },
      {
        "pos": 9854,
        "name": "node9854",
        "type": "Label",
        "args": [
          "fxOtherAggMatrix",
          "\"G\"",
          "NULL",
          "L_LABEL|L_CENTER"
        ]
      },
      {
        "pos": 9915,
        "name": "node9915",
        "type": "Label",
        "args": [
          "fxOtherAggMatrix",
          "\"B\"",
          "NULL",
          "L_LABEL|L_CENTER"
        ]
      },
      {
        "pos": 9976,
        "name": "node9976",
        "type": "Label",
        "args": [
          "fxOtherAggMatrix",
          "\"Aggregate min:\"",
          "NULL",
          "L_LABEL|L_RIGHT"
        ]
      },
      {
        "pos": 10112,
        "name": "aggMinRControl",
        "type": "RNG",
        "args": [
          "fxOtherAggMatrix",
          "this",
          "5",
          "ID_AGG_MIN_R_CONFIG",
          "\"\""
        ],
        "control": "aggMinR",
        "numbered": false
      },
      {
        "pos": 10247,
        "name": "aggMinGControl",
        "type": "RNG",
        "args": [
          "fxOtherAggMatrix",
          "this",
          "5",
          "ID_AGG_MIN_G_CONFIG",
          "\"\""
        ],
        "control": "aggMinG",
        "numbered": false
      },
      {
        "pos": 10382,
        "name": "aggMinBControl",
        "type": "RNG",
        "args": [
          "fxOtherAggMatrix",
          "this",
          "5",
          "ID_AGG_MIN_B_CONFIG",
          "\"\""
        ],
        "control": "aggMinB",
        "numbered": false
      },
      {
        "pos": 10453,
        "name": "node10453",
        "type": "Label",
        "args": [
          "fxOtherAggMatrix",
          "\"Aggregate max:\"",
          "NULL",
          "L_LABEL|L_RIGHT"
        ]
      },
      {
        "pos": 10589,
        "name": "aggMaxRControl",
        "type": "RNG",
        "args": [
          "fxOtherAggMatrix",
          "this",
          "5",
          "ID_AGG_MAX_R_CONFIG",
          "\"\""
        ],
        "control": "aggMaxR",
        "numbered": false
      },
      {
        "pos": 10724,
        "name": "aggMaxGControl",
        "type": "RNG",
        "args": [
          "fxOtherAggMatrix",
          "this",
          "5",
          "ID_AGG_MAX_G_CONFIG",
          "\"\""
        ],
        "control": "aggMaxG",
        "numbered": false
      },
      {
        "pos": 10859,
        "name": "aggMaxBControl",
        "type": "RNG",
        "args": [
          "fxOtherAggMatrix",
          "this",
          "5",
          "ID_AGG_MAX_B_CONFIG",
          "\"\""
        ],
        "control": "aggMaxB",
        "numbered": false
      },
      {
        "pos": 10930,
        "name": "node10930",
        "type": "Label",
        "args": [
          "fxOtherAggMatrix",
          "\"Aggregate alpha:\"",
          "NULL",
          "L_LABEL|L_RIGHT"
        ]
      },
      {
        "pos": 11072,
        "name": "aggAlphaRControl",
        "type": "RNG",
        "args": [
          "fxOtherAggMatrix",
          "this",
          "5",
          "ID_AGG_ALPHA_R_CONFIG",
          "\"\""
        ],
        "control": "aggAlphaR",
        "numbered": false
      },
      {
        "pos": 11215,
        "name": "aggAlphaGControl",
        "type": "RNG",
        "args": [
          "fxOtherAggMatrix",
          "this",
          "5",
          "ID_AGG_ALPHA_G_CONFIG",
          "\"\""
        ],
        "control": "aggAlphaG",
        "numbered": false
      },
      {
        "pos": 11358,
        "name": "aggAlphaBControl",
        "type": "RNG",
        "args": [
          "fxOtherAggMatrix",
          "this",
          "5",
          "ID_AGG_ALPHA_B_CONFIG",
          "\"\""
        ],
        "control": "aggAlphaB",
        "numbered": false
      },
      {
        "pos": 11794,
        "name": "fxHistogramFrame",
        "type": "HorizontalFrame",
        "args": [
          "fxMainFrame",
          "LAYOUT_SIDE_BOTTOM|LAYOUT_FILL_X",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0"
        ]
      }
    ],
    "keys": {
      "resultSizeWidth": "result_size_width",
      "resultSizeHeight": "result_size_height",
      "iterations": "iterations",
      "sourcePixelPlacing": "pixel_placing",
      "shiftX": "shift_x",
      "shiftY": "shift_y",
      "shiftType": "shift_type",
      "aggMinR": "agg_min_r",
      "aggMinG": "agg_min_g",
      "aggMinB": "agg_min_b",
      "aggMaxR": "agg_max_r",
      "aggMaxG": "agg_max_g",
      "aggMaxB": "agg_max_b",
      "aggAlphaR": "agg_alpha_r",
      "aggAlphaG": "agg_alpha_g",
      "aggAlphaB": "agg_alpha_b",
      "sizeX": "size_x",
      "sizeY": "size_y",
      "rotation": "rotation",
      "sourceMaskApply": "source_mask_apply",
      "sourceMask": "source_mask",
      "suitSourceMaskX": "suit_source_mask_x",
      "suitSourceMaskY": "suit_source_mask_y",
      "sourceMaskColor": "source_drop_color",
      "resultMask": "result_mask",
      "suitResultMaskX": "suit_result_mask_x",
      "suitResultMaskY": "suit_result_mask_y",
      "resultPixelPlacing": "result_pixel_placing",
      "resultMaskColor": "result_drop_color"
    }
  },
  "valueComponentDecomposeHSV": {
    "class": "ValueComponentHSV",
    "name": "Value Component of HSV",
    "short_name": "Value of HSV",
    "controls": {},
    "nodes": [
      {
        "pos": 90,
        "name": "fxMainFrame",
        "type": "VerticalFrame",
        "args": [
          "this",
          "LAYOUT_SIDE_TOP|LAYOUT_FILL_X|LAYOUT_FILL_Y"
        ]
      },
      {
        "pos": 471,
        "name": "fxControlFrame",
        "type": "HorizontalFrame",
        "args": [
          "fxMainFrame",
          "LAYOUT_SIDE_TOP|LAYOUT_FILL_X",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0"
        ]
      },
      {
        "pos": 692,
        "name": "fxHistogramFrame",
        "type": "HorizontalFrame",
        "args": [
          "fxMainFrame",
          "LAYOUT_SIDE_BOTTOM|LAYOUT_FILL_X",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0"
        ]
      }
    ],
    "keys": {}
  },
  "saturation": {
    "class": "Saturation",
    "name": "Saturation",
    "short_name": "Saturation",
    "controls": {
      "r": {
        "kind": "Real",
        "args": [
          0.3
        ]
      },
      "saturation": {
        "kind": "Real",
        "args": [
          0.5
        ],
        "setMinValue": "0"
      },
      "g": {
        "kind": "Real",
        "args": [
          0.59
        ]
      },
      "b": {
        "kind": "Real",
        "args": [
          0.11
        ]
      }
    },
    "nodes": [
      {
        "pos": 90,
        "name": "fxMainFrame",
        "type": "VerticalFrame",
        "args": [
          "this",
          "LAYOUT_SIDE_TOP|LAYOUT_FILL_X|LAYOUT_FILL_Y"
        ]
      },
      {
        "pos": 471,
        "name": "fxControlFrame",
        "type": "HorizontalFrame",
        "args": [
          "fxMainFrame",
          "LAYOUT_SIDE_TOP|LAYOUT_FILL_X",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0"
        ]
      },
      {
        "pos": 593,
        "name": "fxInsideFrame",
        "type": "VerticalFrame",
        "args": [
          "fxControlFrame",
          "LAYOUT_FILL_X|LAYOUT_FILL_Y",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0"
        ]
      },
      {
        "pos": 715,
        "name": "fxMatrixFrame",
        "type": "HorizontalFrame",
        "args": [
          "fxInsideFrame",
          "LAYOUT_BOTTOM|LAYOUT_FILL_X"
        ]
      },
      {
        "pos": 809,
        "name": "matrix",
        "type": "Matrix",
        "args": [
          "fxMatrixFrame",
          "3",
          "MATRIX_BY_ROWS|L_TOP"
        ]
      },
      {
        "pos": 873,
        "name": "node873",
        "type": "Label",
        "args": [
          "matrix",
          "\"Color:\"",
          "NULL",
          "L_LABEL|L_RIGHT"
        ]
      },
      {
        "pos": 929,
        "name": "node929",
        "type": "Label",
        "args": [
          "matrix",
          "\"Value:\"",
          "NULL",
          "L_LABEL|L_RIGHT"
        ]
      },
      {
        "pos": 985,
        "name": "node985",
        "type": "Label",
        "args": [
          "matrix",
          "\"Saturation:\"",
          "NULL",
          "L_LABEL|L_RIGHT"
        ]
      },
      {
        "pos": 1045,
        "name": "node1045",
        "type": "Label",
        "args": [
          "matrix",
          "\"R\"",
          "NULL",
          "L_LABEL|L_CENTER"
        ]
      },
      {
        "pos": 1151,
        "name": "rControl",
        "type": "RNG",
        "args": [
          "matrix",
          "this",
          "5",
          "ID_COLOR_R_CONFIG",
          "\"\""
        ],
        "control": "r",
        "numbered": false
      },
      {
        "pos": 1273,
        "name": "saturationControl",
        "type": "RNG",
        "args": [
          "matrix",
          "this",
          "5",
          "ID_SATURATION_CONFIG",
          "\"\""
        ],
        "control": "saturation",
        "numbered": false
      },
      {
        "pos": 1370,
        "name": "node1370",
        "type": "Label",
        "args": [
          "matrix",
          "\"G\"",
          "NULL",
          "L_LABEL|L_CENTER"
        ]
      },
      {
        "pos": 1445,
        "name": "gControl",
        "type": "RNG",
        "args": [
          "matrix",
          "this",
          "5",
          "ID_COLOR_G_CONFIG",
          "\"\""
        ],
        "control": "g",
        "numbered": false
      },
      {
        "pos": 1498,
        "name": "node1498",
        "type": "Label",
        "args": [
          "matrix",
          "\"\"",
          "NULL",
          "L_LABEL|L_CENTER"
        ]
      },
      {
        "pos": 1580,
        "name": "node1580",
        "type": "Label",
        "args": [
          "matrix",
          "\"B\"",
          "NULL",
          "L_LABEL|L_CENTER"
        ]
      },
      {
        "pos": 1655,
        "name": "bControl",
        "type": "RNG",
        "args": [
          "matrix",
          "this",
          "5",
          "ID_COLOR_B_CONFIG",
          "\"\""
        ],
        "control": "b",
        "numbered": false
      },
      {
        "pos": 1708,
        "name": "node1708",
        "type": "Label",
        "args": [
          "matrix",
          "\"\"",
          "NULL",
          "L_LABEL|L_CENTER"
        ]
      },
      {
        "pos": 1876,
        "name": "fxHistogramFrame",
        "type": "HorizontalFrame",
        "args": [
          "fxMainFrame",
          "LAYOUT_SIDE_BOTTOM|LAYOUT_FILL_X",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0"
        ]
      }
    ],
    "keys": {
      "r": "red",
      "g": "green",
      "b": "blue",
      "saturation": "saturation"
    }
  },
  "openImage": {
    "class": "OpenImage",
    "name": "Open Image",
    "short_name": "Open",
    "controls": {},
    "nodes": [
      {
        "pos": 92,
        "name": "fxMainFrame",
        "type": "VerticalFrame",
        "args": [
          "this",
          "LAYOUT_SIDE_TOP|LAYOUT_FILL_X|LAYOUT_FILL_Y"
        ]
      },
      {
        "pos": 442,
        "name": "fxControlFrame",
        "type": "HorizontalFrame",
        "args": [
          "fxMainFrame",
          "LAYOUT_SIDE_TOP|LAYOUT_FILL_X",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0"
        ]
      },
      {
        "pos": 557,
        "name": "fxMatrix",
        "type": "Matrix",
        "args": [
          "fxControlFrame",
          "2",
          "MATRIX_BY_COLUMNS"
        ]
      },
      {
        "pos": 621,
        "name": "node621",
        "type": "Label",
        "args": [
          "fxMatrix",
          "\"Image:\""
        ]
      },
      {
        "pos": 655,
        "name": "fxLabel",
        "type": "Label",
        "args": [
          "fxMatrix",
          "\"\""
        ]
      },
      {
        "pos": 693,
        "name": "node693",
        "type": "Label",
        "args": [
          "fxMatrix",
          "\"Size:\""
        ]
      },
      {
        "pos": 726,
        "name": "fxSizeLabel",
        "type": "Label",
        "args": [
          "fxMatrix",
          "\"\""
        ]
      },
      {
        "pos": 886,
        "name": "fxHistogramFrame",
        "type": "HorizontalFrame",
        "args": [
          "fxMainFrame",
          "LAYOUT_SIDE_BOTTOM|LAYOUT_FILL_X",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0"
        ]
      }
    ],
    "keys": {}
  },
  "desaturate": {
    "class": "Desaturate",
    "name": "Desaturation",
    "short_name": "Desaturation",
    "controls": {},
    "nodes": [
      {
        "pos": 90,
        "name": "fxMainFrame",
        "type": "VerticalFrame",
        "args": [
          "this",
          "LAYOUT_SIDE_TOP|LAYOUT_FILL_X|LAYOUT_FILL_Y"
        ]
      },
      {
        "pos": 471,
        "name": "fxControlFrame",
        "type": "HorizontalFrame",
        "args": [
          "fxMainFrame",
          "LAYOUT_SIDE_TOP|LAYOUT_FILL_X",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0"
        ]
      },
      {
        "pos": 692,
        "name": "fxHistogramFrame",
        "type": "HorizontalFrame",
        "args": [
          "fxMainFrame",
          "LAYOUT_SIDE_BOTTOM|LAYOUT_FILL_X",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0"
        ]
      }
    ],
    "keys": {}
  },
  "grayscale": {
    "class": "Greyscale",
    "name": "Grayscale",
    "short_name": "Grayscale",
    "controls": {
      "r": {
        "kind": "Real",
        "args": [
          0.3
        ],
        "setMinValue": "0"
      },
      "g": {
        "kind": "Real",
        "args": [
          0.69
        ],
        "setMinValue": "0"
      },
      "b": {
        "kind": "Real",
        "args": [
          0.11
        ],
        "setMinValue": "0"
      }
    },
    "nodes": [
      {
        "pos": 90,
        "name": "fxMainFrame",
        "type": "VerticalFrame",
        "args": [
          "this",
          "LAYOUT_SIDE_TOP|LAYOUT_FILL_X|LAYOUT_FILL_Y"
        ]
      },
      {
        "pos": 471,
        "name": "fxControlFrame",
        "type": "HorizontalFrame",
        "args": [
          "fxMainFrame",
          "LAYOUT_SIDE_TOP|LAYOUT_FILL_X",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0"
        ]
      },
      {
        "pos": 586,
        "name": "matrix",
        "type": "Matrix",
        "args": [
          "fxControlFrame",
          "1",
          "MATRIX_BY_COLUMNS|L_TOP"
        ]
      },
      {
        "pos": 729,
        "name": "rControl",
        "type": "RNG",
        "args": [
          "matrix",
          "this",
          "8",
          "ID_COLOR_R_CONFIG",
          "\"R:\""
        ],
        "control": "r",
        "numbered": false
      },
      {
        "pos": 860,
        "name": "gControl",
        "type": "RNG",
        "args": [
          "matrix",
          "this",
          "8",
          "ID_COLOR_G_CONFIG",
          "\"G:\""
        ],
        "control": "g",
        "numbered": false
      },
      {
        "pos": 991,
        "name": "bControl",
        "type": "RNG",
        "args": [
          "matrix",
          "this",
          "8",
          "ID_COLOR_B_CONFIG",
          "\"B:\""
        ],
        "control": "b",
        "numbered": false
      },
      {
        "pos": 1164,
        "name": "fxHistogramFrame",
        "type": "HorizontalFrame",
        "args": [
          "fxMainFrame",
          "LAYOUT_SIDE_BOTTOM|LAYOUT_FILL_X",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0"
        ]
      }
    ],
    "keys": {
      "r": "red",
      "g": "green",
      "b": "blue"
    }
  },
  "colorSwitch": {
    "class": "ColorSwitch",
    "name": "Color switch",
    "short_name": "Switch",
    "controls": {
      "r_to": {
        "kind": "Radio",
        "args": [
          [
            "R",
            "G",
            "B"
          ]
        ]
      },
      "g_to": {
        "kind": "Radio",
        "args": [
          [
            "R",
            "G",
            "B"
          ]
        ]
      },
      "b_to": {
        "kind": "Radio",
        "args": [
          [
            "R",
            "G",
            "B"
          ]
        ]
      }
    },
    "nodes": [
      {
        "pos": 89,
        "name": "fxMainFrame",
        "type": "VerticalFrame",
        "args": [
          "this",
          "LAYOUT_SIDE_TOP|LAYOUT_FILL_X|LAYOUT_FILL_Y"
        ]
      },
      {
        "pos": 512,
        "name": "fxControlFrame",
        "type": "HorizontalFrame",
        "args": [
          "fxMainFrame",
          "LAYOUT_SIDE_TOP|LAYOUT_FILL_X"
        ]
      },
      {
        "pos": 609,
        "name": "fxGBR",
        "type": "GroupBox",
        "args": [
          "fxControlFrame",
          "\"Replace R with\"",
          "L_GROUP|L_LEFT"
        ]
      },
      {
        "pos": 733,
        "name": "r_toControl",
        "type": "RNG",
        "args": [
          "fxGBR",
          "this",
          "ID_RANDOM_CONFIG_R",
          "\"\""
        ],
        "control": "r_to",
        "numbered": false
      },
      {
        "pos": 798,
        "name": "fxGBG",
        "type": "GroupBox",
        "args": [
          "fxControlFrame",
          "\"Replace G with\"",
          "L_GROUP|L_LEFT"
        ]
      },
      {
        "pos": 922,
        "name": "g_toControl",
        "type": "RNG",
        "args": [
          "fxGBG",
          "this",
          "ID_RANDOM_CONFIG_G",
          "\"\""
        ],
        "control": "g_to",
        "numbered": false
      },
      {
        "pos": 987,
        "name": "fxGBB",
        "type": "GroupBox",
        "args": [
          "fxControlFrame",
          "\"Replace B with\"",
          "L_GROUP|L_LEFT"
        ]
      },
      {
        "pos": 1111,
        "name": "b_toControl",
        "type": "RNG",
        "args": [
          "fxGBB",
          "this",
          "ID_RANDOM_CONFIG_B",
          "\"\""
        ],
        "control": "b_to",
        "numbered": false
      },
      {
        "pos": 1282,
        "name": "fxHistogramFrame",
        "type": "HorizontalFrame",
        "args": [
          "fxMainFrame",
          "LAYOUT_SIDE_BOTTOM|LAYOUT_FILL_X",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0"
        ]
      }
    ],
    "keys": {
      "r_to": "red",
      "g_to": "green",
      "b_to": "blue"
    }
  },
  "brightness": {
    "class": "Brightness",
    "name": "Brightness",
    "short_name": "Brightness",
    "controls": {
      "same": {
        "kind": "Bool",
        "args": []
      },
      "r": {
        "kind": "Spin",
        "args": [
          0.0,
          1.0,
          -255.0,
          255.0
        ]
      },
      "g": {
        "kind": "Spin",
        "args": [
          0.0,
          1.0,
          -255.0,
          255.0
        ]
      },
      "b": {
        "kind": "Spin",
        "args": [
          0.0,
          1.0,
          -255.0,
          255.0
        ]
      }
    },
    "nodes": [
      {
        "pos": 105,
        "name": "fxMainFrame",
        "type": "VerticalFrame",
        "args": [
          "this",
          "LAYOUT_SIDE_TOP|LAYOUT_FILL_X|LAYOUT_FILL_Y"
        ]
      },
      {
        "pos": 486,
        "name": "fxControlFrame",
        "type": "HorizontalFrame",
        "args": [
          "fxMainFrame",
          "LAYOUT_SIDE_TOP|LAYOUT_FILL_X",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0"
        ]
      },
      {
        "pos": 608,
        "name": "fxInsideFrame",
        "type": "VerticalFrame",
        "args": [
          "fxControlFrame",
          "LAYOUT_FILL_X|LAYOUT_FILL_Y",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0"
        ]
      },
      {
        "pos": 730,
        "name": "fxCheckFrame",
        "type": "HorizontalFrame",
        "args": [
          "fxInsideFrame",
          "LAYOUT_TOP|LAYOUT_FILL_X"
        ]
      },
      {
        "pos": 810,
        "name": "node810",
        "type": "Label",
        "args": [
          "fxCheckFrame",
          "\"Same values:\"",
          "NULL",
          "L_LABEL|L_LEFT"
        ]
      },
      {
        "pos": 911,
        "name": "sameControl",
        "type": "RNG",
        "args": [
          "fxCheckFrame",
          "this",
          "ID_SAME",
          "ID_SAME_CONFIG",
          "\"\""
        ],
        "control": "same",
        "numbered": false
      },
      {
        "pos": 1008,
        "name": "fxMatrixFrame",
        "type": "HorizontalFrame",
        "args": [
          "fxInsideFrame",
          "LAYOUT_BOTTOM|LAYOUT_FILL_X"
        ]
      },
      {
        "pos": 1102,
        "name": "matrix",
        "type": "Matrix",
        "args": [
          "fxMatrixFrame",
          "2",
          "MATRIX_BY_ROWS|L_TOP"
        ]
      },
      {
        "pos": 1213,
        "name": "node1213",
        "type": "Label",
        "args": [
          "matrix",
          "\"Color:\"",
          "NULL",
          "L_LABEL|L_RIGHT"
        ]
      },
      {
        "pos": 1269,
        "name": "node1269",
        "type": "Label",
        "args": [
          "matrix",
          "\"Value:\"",
          "NULL",
          "L_LABEL|L_RIGHT"
        ]
      },
      {
        "pos": 1325,
        "name": "node1325",
        "type": "Label",
        "args": [
          "matrix",
          "\"R\"",
          "NULL",
          "L_LABEL|L_CENTER"
        ]
      },
      {
        "pos": 1400,
        "name": "rControl",
        "type": "RNG",
        "args": [
          "matrix",
          "this",
          "5",
          "ID_COLOR_R_CONFIG",
          "\"\""
        ],
        "control": "r",
        "numbered": false
      },
      {
        "pos": 1500,
        "name": "node1500",
        "type": "Label",
        "args": [
          "matrix",
          "\"G\"",
          "NULL",
          "L_LABEL|L_CENTER"
        ]
      },
      {
        "pos": 1575,
        "name": "gControl",
        "type": "RNG",
        "args": [
          "matrix",
          "this",
          "5",
          "ID_COLOR_G_CONFIG",
          "\"\""
        ],
        "control": "g",
        "numbered": false
      },
      {
        "pos": 1675,
        "name": "node1675",
        "type": "Label",
        "args": [
          "matrix",
          "\"B\"",
          "NULL",
          "L_LABEL|L_CENTER"
        ]
      },
      {
        "pos": 1750,
        "name": "bControl",
        "type": "RNG",
        "args": [
          "matrix",
          "this",
          "5",
          "ID_COLOR_B_CONFIG",
          "\"\""
        ],
        "control": "b",
        "numbered": false
      },
      {
        "pos": 1921,
        "name": "fxHistogramFrame",
        "type": "HorizontalFrame",
        "args": [
          "fxMainFrame",
          "LAYOUT_SIDE_BOTTOM|LAYOUT_FILL_X",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0"
        ]
      }
    ],
    "keys": {
      "r": "red",
      "same": "same_values",
      "g": "green",
      "b": "blue"
    }
  },
  "mirror": {
    "class": "Mirror",
    "name": "Mirror",
    "short_name": "Mirror",
    "controls": {
      "left": {
        "kind": "Bool",
        "args": []
      },
      "right": {
        "kind": "Bool",
        "args": []
      },
      "top": {
        "kind": "Bool",
        "args": []
      },
      "bottom": {
        "kind": "Bool",
        "args": []
      }
    },
    "nodes": [
      {
        "pos": 88,
        "name": "fxMainFrame",
        "type": "VerticalFrame",
        "args": [
          "this",
          "LAYOUT_SIDE_TOP|LAYOUT_FILL_X|LAYOUT_FILL_Y"
        ]
      },
      {
        "pos": 469,
        "name": "fxControlFrame",
        "type": "HorizontalFrame",
        "args": [
          "fxMainFrame",
          "LAYOUT_SIDE_TOP|LAYOUT_FILL_X",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0"
        ]
      },
      {
        "pos": 586,
        "name": "fxGBMirrorH",
        "type": "GroupBox",
        "args": [
          "fxControlFrame",
          "\"Mirror horizontally\"",
          "L_GROUP|L_LEFT"
        ]
      },
      {
        "pos": 691,
        "name": "fxFrameMirrorH",
        "type": "HorizontalFrame",
        "args": [
          "fxGBMirrorH",
          "LAYOUT_SIDE_TOP|LAYOUT_FILL_X"
        ]
      },
      {
        "pos": 786,
        "name": "fxMatrixLR",
        "type": "Matrix",
        "args": [
          "fxFrameMirrorH",
          "2",
          "MATRIX_BY_ROWS|L_LEFT"
        ]
      },
      {
        "pos": 891,
        "name": "node891",
        "type": "Label",
        "args": [
          "fxMatrixLR",
          "\"left\"",
          "NULL",
          "L_LABEL|L_CENTER"
        ]
      },
      {
        "pos": 949,
        "name": "leftControl",
        "type": "RNG",
        "args": [
          "fxMatrixLR",
          "this",
          "ID_MIRROR_LEFT",
          "\"\""
        ],
        "control": "left",
        "numbered": false
      },
      {
        "pos": 1003,
        "name": "node1003",
        "type": "Label",
        "args": [
          "fxMatrixLR",
          "\"right\"",
          "NULL",
          "L_LABEL|L_CENTER"
        ]
      },
      {
        "pos": 1098,
        "name": "rightControl",
        "type": "RNG",
        "args": [
          "fxMatrixLR",
          "this",
          "ID_MIRROR_RIGHT",
          "\"\""
        ],
        "control": "right",
        "numbered": false
      },
      {
        "pos": 1167,
        "name": "fxGBMirrorV",
        "type": "GroupBox",
        "args": [
          "fxControlFrame",
          "\"Mirror vertically\"",
          "L_GROUP|L_LEFT"
        ]
      },
      {
        "pos": 1270,
        "name": "fxFrameMirrorV",
        "type": "HorizontalFrame",
        "args": [
          "fxGBMirrorV",
          "LAYOUT_SIDE_TOP|LAYOUT_FILL_X"
        ]
      },
      {
        "pos": 1365,
        "name": "fxMatrixTB",
        "type": "Matrix",
        "args": [
          "fxFrameMirrorV",
          "2",
          "MATRIX_BY_COLUMNS|L_LEFT"
        ]
      },
      {
        "pos": 1438,
        "name": "node1438",
        "type": "Label",
        "args": [
          "fxMatrixTB",
          "\"top:\"",
          "NULL",
          "L_LABEL|L_LEFT"
        ]
      },
      {
        "pos": 1528,
        "name": "topControl",
        "type": "RNG",
        "args": [
          "fxMatrixTB",
          "this",
          "ID_MIRROR_TOP",
          "\"\""
        ],
        "control": "top",
        "numbered": false
      },
      {
        "pos": 1580,
        "name": "node1580",
        "type": "Label",
        "args": [
          "fxMatrixTB",
          "\"bottom:\"",
          "NULL",
          "L_LABEL|L_LEFT"
        ]
      },
      {
        "pos": 1676,
        "name": "bottomControl",
        "type": "RNG",
        "args": [
          "fxMatrixTB",
          "this",
          "ID_MIRROR_BOTTOM",
          "\"\""
        ],
        "control": "bottom",
        "numbered": false
      },
      {
        "pos": 1852,
        "name": "fxHistogramFrame",
        "type": "HorizontalFrame",
        "args": [
          "fxMainFrame",
          "LAYOUT_SIDE_BOTTOM|LAYOUT_FILL_X",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0"
        ]
      }
    ],
    "keys": {
      "bottom": "bottom",
      "right": "right",
      "top": "top",
      "left": "left"
    }
  }
};
