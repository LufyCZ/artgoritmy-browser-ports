import {bindWin32Memo} from '../../../../_runtime/win32-memo.mjs';

export function bindWordText(editor) {
  return bindWin32Memo(editor, {controlTab:true}).read;
}
