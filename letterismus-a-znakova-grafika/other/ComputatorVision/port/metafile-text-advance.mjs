// Win32 GetTextExtentPoint32W, 13-unit MS Sans Serif / Central European.
// In the near-unit anisotropic realization, Arial's hinted device
// advances change even though the same bitmap strike still paints the ink.
const nearUnit = {
  M:8,T:6,i:2,j:2,k:5,l:2,m:8,s:5,
  '±':6,'÷':6,'ć':5,'č':5,'ĺ':2,'ł':2,'ś':5,'ş':5,'Ţ':6,'Ť':6,
};

export function metafileImplicitAdvance(font,sx,sy) {
  if (font.height!==13 || font.width || font.charset!==238 ||
      font.face.toLowerCase()!=='ms sans serif' ||
      font.bold || font.italic || font.underline || font.strikeout) return null;
  const aspect=sx/sy;
  if (sy<.980 || sy>.999 || aspect<1.003 || aspect>1.016) return null;
  return (c,width)=>c==='W' && aspect>=1.009 ? 10 : nearUnit[c] ?? width;
}
