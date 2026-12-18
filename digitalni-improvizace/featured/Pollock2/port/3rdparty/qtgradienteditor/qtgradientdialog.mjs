// Based on the bundled Qt gradient editor, Copyright (C) 2012 Nokia Corporation.
// Original LGPL 2.1 / GPL 3.0 notices: app/src/3rdparty/qtgradienteditor/qtgradientdialog.cpp.
import {dialog} from '../../gui/widgets.mjs';
import {QtGradientEditor} from './qtgradienteditor.mjs';
export class QtGradientDialog {
  constructor(tr=s=>s){this.tr=tr;this.editor=new QtGradientEditor(tr);}
  gradient(){return this.editor.gradient();}
  async exec(){const ok=this.tr('OK','QDialogButtonBox'),cancel=this.tr('Cancel','QDialogButtonBox'),d=dialog(this.tr('Edit Gradient','QtGradientDialog'),this.editor.element,[ok,cancel]);d.element.classList.add('gradient-dialog');return await d.promise===ok;}
}
