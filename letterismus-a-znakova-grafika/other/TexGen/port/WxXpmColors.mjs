// The 235 named colors from wxWidgets 2.8.10 src/common/xpmdecod.cpp.
// Color values are not interchangeable with CSS or newer X11 tables.
// Copyright notices are in WX-XPM-NOTICES.txt.
const entries = `
aliceblue:f0f8ff antiquewhite:faebd7 aquamarine:32bfc1 azure:f0ffff
beige:f5f5dc bisque:ffe4c4 black:000000 blanchedalmond:ffebcd
blue:0000ff blueviolet:8a2be2 brown:a52a2a burlywood:deb887
cadetblue:5f929e chartreuse:7fff00 chocolate:d2691e coral:ff7256
cornflowerblue:222298 cornsilk:fff8dc cyan:00ffff darkgoldenrod:b8860b
darkgreen:00562d darkkhaki:bdb76b darkolivegreen:55562f darkorange:ff8c00
darkorchid:8b208b darksalmon:e9967a darkseagreen:8fbc8f darkslateblue:384b66
darkslategray:2f4f4f darkturquoise:00a6a6 darkviolet:9400d3 deeppink:ff1493
deepskyblue:00bfff dimgray:545454 dodgerblue:1e90ff firebrick:8e2323
floralwhite:fffaf0 forestgreen:509f69 gainsboro:dcdcdc ghostwhite:f8f8ff
gold:daaa00 goldenrod:efdf84 gray:7e7e7e gray0:000000
gray1:030303 gray10:1a1a1a gray100:ffffff gray11:1c1c1c
gray12:1f1f1f gray13:212121 gray14:242424 gray15:262626
gray16:292929 gray17:2b2b2b gray18:2e2e2e gray19:303030
gray2:050505 gray20:333333 gray21:363636 gray22:383838
gray23:3b3b3b gray24:3d3d3d gray25:404040 gray26:424242
gray27:454545 gray28:474747 gray29:4a4a4a gray3:080808
gray30:4d4d4d gray31:4f4f4f gray32:525252 gray33:545454
gray34:575757 gray35:595959 gray36:5c5c5c gray37:5e5e5e
gray38:616161 gray39:636363 gray4:0a0a0a gray40:666666
gray41:696969 gray42:6b6b6b gray43:6e6e6e gray44:707070
gray45:737373 gray46:757575 gray47:787878 gray48:7a7a7a
gray49:7d7d7d gray5:0d0d0d gray50:7f7f7f gray51:828282
gray52:858585 gray53:878787 gray54:8a8a8a gray55:8c8c8c
gray56:8f8f8f gray57:919191 gray58:949494 gray59:969696
gray6:0f0f0f gray60:999999 gray61:9c9c9c gray62:9e9e9e
gray63:a1a1a1 gray64:a3a3a3 gray65:a6a6a6 gray66:a8a8a8
gray67:ababab gray68:adadad gray69:b0b0b0 gray7:121212
gray70:b3b3b3 gray71:b5b5b5 gray72:b8b8b8 gray73:bababa
gray74:bdbdbd gray75:bfbfbf gray76:c2c2c2 gray77:c4c4c4
gray78:c7c7c7 gray79:c9c9c9 gray8:141414 gray80:cccccc
gray81:cfcfcf gray82:d1d1d1 gray83:d4d4d4 gray84:d6d6d6
gray85:d9d9d9 gray86:dbdbdb gray87:dedede gray88:e0e0e0
gray89:e3e3e3 gray9:171717 gray90:e5e5e5 gray91:e8e8e8
gray92:ebebeb gray93:ededed gray94:f0f0f0 gray95:f2f2f2
gray96:f5f5f5 gray97:f7f7f7 gray98:fafafa gray99:fcfcfc
green:00ff00 greenyellow:adff2f honeydew:f0fff0 hotpink:ff69b4
indianred:6b3939 ivory:fffff0 khaki:b3b37e lavender:e6e6fa
lavenderblush:fff0f5 lawngreen:7cfc00 lemonchiffon:fffacd lightblue:b0e2ff
lightcoral:f08080 lightcyan:e0ffff lightgoldenrod:eedd82 lightgoldenrodyellow:fafad2
lightgray:a8a8a8 lightpink:ffb6c1 lightsalmon:ffa07a lightseagreen:20b2aa
lightskyblue:87cefa lightslateblue:8470ff lightslategray:778899 lightsteelblue:7c98d3
lightyellow:ffffe0 limegreen:00af14 linen:faf0e6 magenta:ff00ff
maroon:8f0052 mediumaquamarine:00938f mediumblue:3232cc mediumforestgreen:32814b
mediumgoldenrod:d1c166 mediumorchid:bd52bd mediumpurple:9370db mediumseagreen:347766
mediumslateblue:6a6a8d mediumspringgreen:238e23 mediumturquoise:00d2d2 mediumvioletred:d52079
midnightblue:2f2f64 mintcream:f5fffa mistyrose:ffe4e1 moccasin:ffe4b5
navajowhite:ffdead navy:232375 navyblue:232375 oldlace:fdf5e6
olivedrab:6b8e23 orange:ff8700 orangered:ff4500 orchid:ef84ef
palegoldenrod:eee8aa palegreen:73de78 paleturquoise:afeeee palevioletred:db7093
papayawhip:ffefd5 peachpuff:ffdab9 peru:cd853f pink:ffb5c5
plum:c5489b powderblue:b0e0e6 purple:a020f0 red:ff0000
rosybrown:bc8f8f royalblue:4169e1 saddlebrown:8b4513 salmon:e9967a
sandybrown:f4a460 seagreen:529584 seashell:fff5ee sienna:96522d
silver:c0c0c0 skyblue:729fff slateblue:7e88ab slategray:708090
snow:fffafa springgreen:41ac41 steelblue:5470aa tan:deb887
thistle:d8bfd8 tomato:ff6347 transparent:000001 turquoise:19ccdf
violet:9c3ece violetred:f33e96 wheat:f5deb3 white:ffffff
whitesmoke:f5f5f5 yellow:ffff00 yellowgreen:32d838
`.trim().split(/\s+/);

export const wxXpmColors = new Map(entries.map(entry => {
  const [name,rgb] = entry.split(':');
  return [name,Number.parseInt(rgb,16)];
}));
