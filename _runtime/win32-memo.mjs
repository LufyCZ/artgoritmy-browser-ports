// A textarea collapses every line ending to LF. Keep the original breaks for
// Win32 EDIT clients that count, copy or save the underlying code units.
const clipboardBreaks = /\r\n|[\r\n]/g;
const breakCount = text => (text.match(/\n/g) ?? []).length;
const windowsBreaks = text => Array(breakCount(text)).fill('\r\n');

function sourceRange({text, breaks}, start, end) {
  let at = breakCount(text.slice(0,start));
  return text.slice(start,end).replace(/\n/g, () => breaks[at++]);
}

function viewRange({text, breaks}, start, end) {
  const selected = text.slice(start,end);
  const first = breakCount(text.slice(0,start));
  return {text:selected,breaks:breaks.slice(first,first+breakCount(selected))};
}

function replaceRange(before, start, end, inserted) {
  const prefix = breakCount(before.text.slice(0,start));
  const suffix = breakCount(before.text.slice(end));
  return {
    text:before.text.slice(0,start) + inserted.text + before.text.slice(end),
    breaks:[
      ...before.breaks.slice(0,prefix),
      ...inserted.breaks,
      ...before.breaks.slice(before.breaks.length-suffix),
    ],
  };
}

function changedRange(before, after, previous, caret) {
  if (previous?.inserting) {
    const {start,oldEnd} = previous;
    const newEnd = after.length - (before.length-oldEnd);
    // An insertion can replace a selection with identical visible text,
    // including Enter replacing a pasted bare line break.
    if (newEnd >= start && before.slice(0,start) === after.slice(0,start) &&
        before.slice(oldEnd) === after.slice(newEnd)) return {start,oldEnd,newEnd};
  }
  const limit = Math.min(before.length,after.length,previous?.start ?? Infinity,caret);
  let start = 0, oldEnd = before.length, newEnd = after.length;
  while (start < limit && before[start] === after[start]) start++;
  while (oldEnd > start && newEnd > start && before[oldEnd-1] === after[newEnd-1]) {
    oldEnd--;
    newEnd--;
  }
  return {start,oldEnd,newEnd};
}

export function bindWin32Memo(editor, {onChange, controlTab=false}={}) {
  let state = {text:editor.value,breaks:windowsBreaks(editor.value)};
  let undoEdit, previous, pending;

  function rememberEdit(start, oldEnd, length, removed) {
    if (undoEdit && length && start === oldEnd) {
      if (start === undoEdit.start + undoEdit.length) {
        undoEdit.length += length;
        return;
      }
      if (start === undoEdit.start) {
        // The EDIT control preserves the previously removed text when
        // a new insertion begins at the same undo position.
        undoEdit.length = length;
        return;
      }
    }
    if (undoEdit && !length && !undoEdit.length) {
      if (start === undoEdit.start) {
        undoEdit.removed.text += removed.text;
        undoEdit.removed.breaks.push(...removed.breaks);
        return;
      }
      if (oldEnd === undoEdit.start) {
        undoEdit.start = start;
        undoEdit.removed = {
          text:removed.text + undoEdit.removed.text,
          breaks:[...removed.breaks,...undoEdit.removed.breaks],
        };
        return;
      }
    }
    undoEdit = {start,length,removed};
  }

  function update() {
    const text = editor.value;
    let range = pending;
    if (!range || state.text.slice(0,range.start) + range.inserted + state.text.slice(range.oldEnd) !== text) {
      range = changedRange(state.text,text,previous,editor.selectionStart);
    }
    const {start,oldEnd,newEnd} = range;
    if (start === oldEnd && start === newEnd) return;
    const added = text.slice(start,newEnd);
    const inserted = {text:added,breaks:range.breaks ?? windowsBreaks(added)};
    const removed = viewRange(state,start,oldEnd);
    state = replaceRange(state,start,oldEnd,inserted);
    rememberEdit(start,oldEnd,added.length,removed);
    onChange?.(sourceRange(state,0,state.text.length));
  }

  function undo() {
    if (!undoEdit) return;
    const {start,length,removed} = undoEdit;
    const end = start + length;
    const replaced = viewRange(state,start,end);
    state = replaceRange(state,start,end,removed);
    editor.value = state.text;
    editor.setSelectionRange(start,start+removed.text.length);
    undoEdit = {start,length:removed.text.length,removed:replaced};
    onChange?.(sourceRange(state,0,state.text.length));
  }

  function command(name, source) {
    const start = editor.selectionStart, oldEnd = editor.selectionEnd;
    const inserted = source.replace(clipboardBreaks,'\n');
    pending = {start,oldEnd,newEnd:start+inserted.length,inserted,breaks:source.match(clipboardBreaks) ?? []};
    document.execCommand(name,false,inserted);
    // Replacing a selection with the same visible text may still change
    // a line ending without emitting an input event.
    if (pending) update();
    pending = previous = undefined;
  }

  editor.addEventListener('beforeinput',event => {
    if (event.cancelable && (event.inputType === 'historyUndo' || event.inputType === 'historyRedo')) {
      event.preventDefault();
      if (event.inputType === 'historyUndo') undo();
      return;
    }
    previous = {
      start:editor.selectionStart,
      oldEnd:editor.selectionEnd,
      inserting:event.inputType.startsWith('insert'),
    };
  });
  editor.addEventListener('input',() => {
    update();
    pending = previous = undefined;
  });
  editor.addEventListener('paste',event => {
    const text = event.clipboardData?.getData('text/plain');
    if (!text) return;
    event.preventDefault();
    command('insertText',text);
  });
  for (const type of ['copy','cut']) editor.addEventListener(type,event => {
    if (!event.clipboardData || editor.selectionStart === editor.selectionEnd) return;
    event.preventDefault();
    event.clipboardData.setData('text/plain',sourceRange(state,editor.selectionStart,editor.selectionEnd));
    if (type === 'cut') command('delete','');
  });
  editor.addEventListener('keydown',event => {
    if (!event.ctrlKey || event.altKey || event.metaKey || event.isComposing) return;
    const key = event.key.toLowerCase();
    if (key === 'z' || key === 'y') {
      event.preventDefault();
      if (key === 'z') undo();
    } else if (controlTab && key === 'tab' && !event.shiftKey) {
      event.preventDefault();
      command('insertText','\t');
    }
  });

  function read() {
    if (state.text !== editor.value) update();
    return sourceRange(state,0,editor.value.length);
  }

  function reset(source) {
    state = {text:source.replace(clipboardBreaks,'\n'),breaks:source.match(clipboardBreaks) ?? []};
    editor.value = state.text;
    undoEdit = previous = pending = undefined;
  }

  return {read,reset,undo,canUndo:()=>Boolean(undoEdit),insertText:text=>command('insertText',text)};
}
