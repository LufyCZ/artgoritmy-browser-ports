// Metal lays out the earliest stage run next to the content and leaves
// the outermost run at the tabs' preferred widths.
export function tabRuns(widths, available) {
 const rows = [];
 let row;
 for (const [index,width] of widths.entries()) {
  if (!row || row.width + width > available) {
   row = { tabs: [], width: 0 };
   rows.push(row);
  }
  row.tabs.push({ index,width });
  row.width += width;
 }
 if (rows.length === 0) return rows;

 const last = rows.length - 1;
 const widest = Math.max(...widths);
 // Balance the runs from the outside inward. Every pass reserves more
 // spare space before pulling a tab out of an earlier run.
 let balance = 1.25;
 while (last > 0 && available - rows[last].width > Math.floor(widest * balance)) {
  for (let i = last; i > 0; i--) {
   const earlier = rows[i - 1], later = rows[i];
   if (earlier.tabs.length < 2 || available - later.width <= Math.floor(widest * balance)) continue;
   const tab = earlier.tabs.pop();
   later.tabs.unshift(tab);
   earlier.width -= tab.width;
   later.width += tab.width;
  }
  balance += 0.25;
 }

 return rows.map(({tabs,width},run) => {
  const pad = run < last;
  const factor = Math.fround((available - width) / width);
  let x = 0;
  for (const [index,tab] of tabs.entries()) {
   tab.x = x;
   if (pad) tab.width = index === tabs.length - 1 ? available - x :
     tab.width + Math.round(Math.fround(tab.width * factor));
   x += tab.width;
  }
  return tabs;
 });
}
