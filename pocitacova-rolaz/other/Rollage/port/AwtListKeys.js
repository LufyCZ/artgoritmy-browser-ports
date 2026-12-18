export function listPosition(list, rowHeight, count) {
  const padding = parseFloat(getComputedStyle(list).paddingBottom) || 0;
  const pageRows = Math.max(1, Math.floor((list.clientHeight - padding) / rowHeight));
  const lastTop = Math.max(0, count - pageRows);
  return { pageRows, lastTop, top: Math.min(lastTop, Math.round(list.scrollTop / rowHeight)) };
}

export function awtListKeyPosition({ key, ctrlKey }, selected, last, { pageRows, lastTop, top }) {
  let next = selected, nextTop = top;
  if (key === 'ArrowUp' || key === 'ArrowDown') {
    if (key === 'ArrowUp' && selected > 0) next--;
    if (key === 'ArrowDown' && selected < last) next++;
    if (next === selected) return null;
    nextTop = Math.max(next - pageRows + 1, Math.min(top, next));
  } else if (key === 'PageUp' || key === 'PageDown') {
    const step = key === 'PageUp' ? -pageRows : pageRows;
    nextTop = Math.min(lastTop, Math.max(0, top + step));
    // XAWT advances the selection by a full page when the scrollbar moves,
    // including the last step where the scrollbar can move only partway.
    if (nextTop === top) return null;
    next = Math.min(last, Math.max(0, selected + step));
  } else if (ctrlKey && (key === 'Home' || key === 'End')) {
    next = key === 'Home' ? 0 : last;
    nextTop = key === 'Home' ? 0 : lastTop;
  } else return null;
  return { next, nextTop };
}
