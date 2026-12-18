// Form2.cs / Form2.Designer.cs: About's embedded bitmap and label are in index.html.
export class About {
  constructor(dialog) {
    this.dialog = dialog;
    dialog.onclick = event => { if (event.target.tagName != 'SPAN') this.About_Click(); };
    dialog.oncancel = event => event.preventDefault();
  }
  About_Click() { this.dialog.close(); }
  ShowDialog() { this.dialog.showModal(); }
}
