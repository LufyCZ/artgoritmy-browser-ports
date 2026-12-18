// FormText (FormText.h): "Text" window with a RichTextBox
import { Window } from './window.js';
import { editorHistory } from './EditorHistory.js';

const finalParagraphClipboard = 'application/x-textgesture-full-document';
const richEditUndoLimit = 100;
const punctuation = /\p{Punctuation}/u;
const wordBreak = /[\p{Punctuation}\p{White_Space}]/u;
const isWordSpace = char => char === ' ' || char === '\u00a0';
const isWord = char => char !== undefined && !wordBreak.test(char);
const isApostrophe = char => char === "'" || char === '’';

// RichEdit skips trailing word spaces. Tabs and paragraph breaks retain
// their own stops, and punctuation can divide words within one line.
function nextWordBoundary(text, start) {
  const first = text[start];
  if (first === undefined || first === '\n') return Math.min(start + 1, text.length);
  let end = start;
  if (isWord(first) || first === '—') {
    if (first === '—') end++;
    while (isWord(text[end])) end++;
  } else if (punctuation.test(first)) {
    while (text[end] && text[end] !== '—' && punctuation.test(text[end])) end++;
  } else if (!isWordSpace(first)) {
    end++;
  }
  while (isWordSpace(text[end])) end++;
  return end;
}

function previousWordBoundary(text, end) {
  let start = end;
  while (isWordSpace(text[start - 1])) start--;
  const last = text[start - 1];
  if (last === undefined) return 0;
  if (isWord(last)) {
    while (isWord(text[start - 1]) ||
           (isApostrophe(text[start - 1]) && isWord(text[start - 2]) && isWord(text[start]))) start--;
  } else if (punctuation.test(last)) {
    while (start && punctuation.test(text[start - 1])) start--;
  } else {
    start--;
  }
  return start;
}

export class FormText {
  constructor() {
    this.win = new Window('Text', 512, 213, { right: 20, bottom: 20, resizable: true });
    this.richTextBox1 = this.CreateEditor();
    this.win.body.appendChild(this.richTextBox1);
  }
  CreateEditor() {
    const t = document.createElement('textarea');
    t.className = 'rtb'; t.spellcheck = false;
    t.setAttribute('aria-label', 'Text');
    this.editorEdited = false;
    const history = editorHistory(t);
    const undoSelections = [];
    let finalParagraphSelected = false, beforeEdit, beforeParagraph;
    let typing, combining = false;
    const selection = () => ({
      start: t.selectionStart, end: t.selectionEnd, direction: t.selectionDirection,
    });
    const stopTypingCommand = () => {
      if (!t.value.length) return;
      const {start, end, direction} = selection();
      const neighbor = start ? start - 1 : start + 1;
      t.setSelectionRange(neighbor, neighbor);
      t.setSelectionRange(start, end, direction);
    };
    const paragraphSelection = () => finalParagraphSelected && t.selectionEnd === t.value.length
      ? {before:t.value,start:t.selectionStart,end:t.selectionEnd,finalParagraph:true} : undefined;
    const replaceSelection = (command, text = '') => {
      typing = undefined;
      beforeParagraph = paragraphSelection();
      document.execCommand(command, false, text);
      beforeParagraph = undefined;
    };
    const rememberSelection = selection => {
      const step = {...selection, after:t.value};
      undoSelections.push(step);
      if (undoSelections.length > richEditUndoLimit) undoSelections.shift();
      return step;
    };
    const rememberTypingSelection = () => {
      if (typing.undoSelection) {
        typing.undoSelection.after = t.value;
      } else {
        const {before, start, end, direction, finalParagraph} = typing;
        typing.undoSelection = rememberSelection({before, start, end, direction, finalParagraph});
      }
    };
    const undoEmptyEdit = () => {
      const edit = history.undoEmptyEdit();
      if (!edit) return false;
      typing = undefined;
      finalParagraphSelected = !!edit.finalParagraph;
      return true;
    };
    const combineBackspace = () => {
      const after = t.value;
      const caret = t.selectionStart;
      const {before, end, direction, extendingEmpty} = typing;
      const start = Math.min(typing.editStart, caret);
      combining = true;
      try {
        // Chromium separates typing and Backspace. Replay their combined
        // replacement as one command while keeping the older history.
        document.execCommand('undo');
        if (!extendingEmpty) document.execCommand('undo');
        if (t.value !== before) {
          document.execCommand('redo');
          if (!extendingEmpty) document.execCommand('redo');
          typing = undefined;
          return false;
        }
        if (!extendingEmpty) history.recordInput('historyUndo');
        if (before === after) {
          history.addEmptyEdit(typing);
          typing.empty = true;
        } else {
          t.setSelectionRange(start, end, direction);
          document.execCommand('insertText', false, after.slice(start, caret));
          rememberTypingSelection();
          history.recordInput('insertText');
        }
        typing.extendingEmpty = false;
        typing.editStart = start;
        typing.caret = caret;
        if (t.selectionStart !== caret || t.selectionEnd !== caret) t.setSelectionRange(caret, caret);
        return true;
      } finally {
        combining = false;
      }
    };
    t.addEventListener('keydown', event => {
      if (event.key === 'Tab' && !event.altKey && !event.metaKey) {
        event.preventDefault();
        if (event.ctrlKey && !event.shiftKey) replaceSelection('insertText', '\t');
        return;
      }
      if (event.ctrlKey && !event.altKey && !event.metaKey && event.key.toLowerCase() === 'a') {
        finalParagraphSelected = true;
      } else if (['Home', 'End', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) {
        finalParagraphSelected = false;
        typing = undefined;
      }
      if (event.ctrlKey && !event.altKey && !event.metaKey && !event.isComposing) {
        const key = event.key.toLowerCase();
        if (key === 'z' || key === 'y') typing = undefined;
        if (key === 'z' && undoEmptyEdit()) {
          event.preventDefault();
          return;
        }
        if (key === 'y' && history.redoBlocked) {
          event.preventDefault();
          return;
        }
        if (event.key === 'Enter') {
          event.preventDefault();
          replaceSelection('insertText', '\n');
          return;
        }
        const {selectionStart:start,selectionEnd:end,selectionDirection,value} = t;
        if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
          event.preventDefault();
          const left = event.key === 'ArrowLeft';
          const anchoredAtEnd = selectionDirection === 'backward';
          const caretAtStart = event.shiftKey ? anchoredAtEnd : !left;
          const caret = caretAtStart ? start : end;
          const next = left ? previousWordBoundary(value, caret) : nextWordBoundary(value, caret);
          const anchor = event.shiftKey ? (anchoredAtEnd ? end : start) : next;
          t.setSelectionRange(Math.min(anchor,next), Math.max(anchor,next), next < anchor ? 'backward' : 'forward');
          return;
        }
        if (event.key === 'Delete' && !event.shiftKey && start === end) {
          event.preventDefault();
          typing = undefined;
          const next = nextWordBoundary(value,start);
          if (start !== next) {
            // Undo restores the removed range with its caret at the start.
            t.setSelectionRange(start,next,'backward');
            document.execCommand('delete');
          }
          return;
        }
        if (event.shiftKey && key === 'z') {
          event.preventDefault();
          beforeEdit = t.value;
          document.execCommand('undo');
          beforeEdit = undefined;
          return;
        }
      }
      if (event.key === 'Delete' && !event.ctrlKey && !event.shiftKey && !event.altKey && !event.metaKey &&
          t.selectionStart === t.selectionEnd && t.selectionEnd < t.value.length) {
        // Moving the caret separates Chromium's normally coalesced forward
        // deletes. Each unmodified Delete has its own RichEdit undo step.
        const start = t.selectionStart;
        t.setSelectionRange(start + 1, start + 1);
        t.setSelectionRange(start, start);
      }
    });
    t.addEventListener('pointerdown', () => {
      finalParagraphSelected = false;
      typing = undefined;
    });
    t.addEventListener('blur', () => { typing = undefined; });
    t.addEventListener('dblclick', event => {
      if (event.ctrlKey || event.shiftKey || event.altKey || event.metaKey || t.selectionStart === t.selectionEnd) return;
      let end = t.selectionEnd;
      while (isWordSpace(t.value[end])) end++;
      t.setSelectionRange(t.selectionStart,end);
    });
    t.addEventListener('click', event => {
      if (event.detail !== 3 || event.ctrlKey || event.shiftKey || event.altKey || event.metaKey) return;
      const position = t.selectionStart;
      const start = position ? t.value.lastIndexOf('\n',position-1)+1 : 0;
      const separator = t.value.indexOf('\n',position);
      const end = separator < 0 ? t.value.length : separator+1;
      t.setSelectionRange(start,end);
      finalParagraphSelected = separator < 0 && start < end;
    });
    t.addEventListener('beforeinput', event => {
      if (combining) return;
      if (event.cancelable && event.inputType === 'historyUndo' && undoEmptyEdit()) {
        event.preventDefault();
        return;
      }
      if (event.cancelable && event.inputType === 'historyRedo' && history.redoBlocked) {
        event.preventDefault();
        return;
      }
      beforeParagraph = paragraphSelection();
      const {inputType, isComposing} = event;
      const isTyping = inputType === 'insertText' && !isComposing;
      const isBackspace = inputType === 'deleteContentBackward' && !isComposing;
      const target = selection();
      const continuation = typing && target.start === typing.caret && target.end === typing.caret;
      if (isTyping && !continuation) {
        stopTypingCommand();
        typing = {...target, before:t.value, editStart:target.start, finalParagraph:!!beforeParagraph};
      } else if (continuation && (isTyping || isBackspace)) {
        if (typing.empty && (isTyping || target.start > 0)) {
          history.removeEmptyEdit();
          typing.empty = false;
          typing.extendingEmpty = isBackspace;
        }
      } else {
        typing = undefined;
      }
      if (event.inputType === 'deleteWordBackward' || event.inputType === 'historyUndo') beforeEdit = t.value;
    });
    t.addEventListener('input', event => {
      if (combining) return;
      const combined = event.inputType === 'deleteContentBackward' && typing &&
        combineBackspace();
      if (!combined) history.recordInput(event.inputType);
      this.editorEdited = true;
      finalParagraphSelected = false;
      if (typing) {
        typing.caret = t.selectionStart;
        if (typing.undoSelection && event.inputType === 'insertText') rememberTypingSelection();
      }
      if (event.inputType === 'historyUndo') {
        // RichEdit restores the synthetic final paragraph with its selection.
        // It also selects restored words after Ctrl+Backspace.
        const edit = undoSelections.findLast(step => step.before === t.value && step.after === beforeEdit);
        if (edit) {
          finalParagraphSelected = edit.finalParagraph;
          t.setSelectionRange(edit.start, edit.end, edit.direction ?? (edit.finalParagraph ? 'forward' : 'backward'));
        }
      } else if (beforeParagraph) {
        rememberSelection(beforeParagraph);
      } else if (event.inputType === 'deleteWordBackward' && beforeEdit !== undefined) {
        const start = t.selectionStart;
        const end = start + beforeEdit.length - t.value.length;
        rememberSelection({before:beforeEdit,start,end});
      }
      beforeEdit = beforeParagraph = undefined;
    });
    for (const type of ['copy', 'cut']) t.addEventListener(type, event => {
      if (!event.clipboardData || !paragraphSelection() || t.selectionStart === t.selectionEnd) return;
      // The selected final paragraph contributes a break in the rich
      // clipboard format. Plain clipboard text omits the implicit break.
      event.clipboardData.setData('text/plain', t.value.slice(t.selectionStart));
      event.clipboardData.setData(finalParagraphClipboard, '1');
      event.preventDefault();
      if (event.type === 'cut') replaceSelection('delete');
    });
    t.addEventListener('paste', event => {
      if (!event.clipboardData) return;
      typing = undefined;
      const finalParagraph = event.clipboardData.types.includes(finalParagraphClipboard);
      const text = event.clipboardData.getData('text/plain').replace(/\r\n?/g, '\n');
      const pasted = finalParagraph ? text + '\n' : text.replace(/\n$/, '');
      if (pasted === text && !text.includes('\u00a0')) return;
      event.preventDefault();
      if (!pasted && t.selectionStart === t.selectionEnd) {
        history.addEmptyEdit(selection());
        stopTypingCommand();
        finalParagraphSelected = false;
        this.editorEdited = true;
      } else {
        replaceSelection('insertText', pasted);
      }
    });
    return t;
  }
  GetText() { return this.richTextBox1.value.replace(/\r\n/g, '\n'); }
  GetCharacterCount() { return this.GetText().length; }
  GetCharacter() {
    const text = this.GetText();
    if (text.length === 0) throw new RangeError('Index and length must refer to a location within the string.\nParameter name: length');
    const s = text.substring(0, 1);
    if (this.editorEdited) {
      // Reassigning RichTextBox.Text clears both undo stacks. Chromium
      // retains the old edit commands when only textarea.value is assigned.
      const previous = this.richTextBox1;
      const focused = document.activeElement === previous;
      this.richTextBox1 = this.CreateEditor();
      previous.replaceWith(this.richTextBox1);
      if (focused) this.richTextBox1.focus({preventScroll:true});
    }
    this.richTextBox1.value = text.substring(1);
    this.richTextBox1.setSelectionRange?.(0, 0);
    this.richTextBox1.scrollTop = 0;
    this.richTextBox1.scrollLeft = 0;
    return s;
  }
  Show() { this.win.show(); }
  Close() { this.win.close(); }
}
