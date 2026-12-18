const histories = new WeakMap();

export function editorHistory(editor) {
  if (histories.has(editor)) return histories.get(editor);

  // RichEdit gives an empty edit an Undo step. Chromium only records
  // changes to the field, so keep the empty edits alongside its history.
  let revisions;
  let current = 0;
  // When set, only real Undo steps taken after the empty edit can be redone.
  let redoLimit;
  const revision = () => ({text: editor.value, emptyEdits: []});
  const discardSpentRevisions = () => {
    if (revisions && !revisions.some(entry => entry.emptyEdits.length)) {
      revisions = undefined;
      current = 0;
    }
  };
  const history = {
    get canUndo() {
      return !!revisions?.[current].emptyEdits.length || document.queryCommandEnabled('undo');
    },
    get canRedo() {
      return !this.redoBlocked && document.queryCommandEnabled('redo');
    },
    get redoBlocked() {
      return redoLimit === 0;
    },
    addEmptyEdit({start, end, direction, finalParagraph}) {
      if (!revisions) revisions = [revision()];
      revisions.length = current + 1;
      revisions[current].emptyEdits.push({start, end, direction, finalParagraph});
      redoLimit = 0;
    },
    removeEmptyEdit() {
      const selection = revisions?.[current].emptyEdits.pop();
      discardSpentRevisions();
      return selection;
    },
    undoEmptyEdit() {
      const selection = this.removeEmptyEdit();
      if (!selection) return undefined;
      editor.setSelectionRange(selection.start, selection.end, selection.direction);
      return selection;
    },
    recordInput(type) {
      if (type === 'historyUndo') {
        if (redoLimit !== undefined) redoLimit++;
        if (!revisions) return;
        const previous = revisions.findLastIndex((entry, index) => index < current && entry.text === editor.value);
        if (previous < 0) {
          revisions.unshift(revision());
          current = 0;
        } else {
          current = previous;
        }
      } else if (type === 'historyRedo') {
        if (redoLimit > 0) redoLimit--;
        if (!revisions) return;
        const next = revisions.findIndex((entry, index) => index > current && entry.text === editor.value);
        if (next >= 0) current = next;
      } else {
        // A real Chromium edit also discards its pending Redo steps.
        redoLimit = undefined;
        if (!revisions) return;
        current++;
        revisions.splice(current, revisions.length, revision());
      }
    },
  };
  histories.set(editor,history);
  return history;
}
