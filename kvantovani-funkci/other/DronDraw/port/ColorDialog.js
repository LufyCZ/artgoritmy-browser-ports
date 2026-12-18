import {modal} from './Dialogs.js';
import {chooseWin32Color} from '../../../../_runtime/win32-color-dialog.mjs';

// Each original click constructs a fresh Windows ColorDialog.
export const ColorDialog = () => chooseWin32Color(modal);
