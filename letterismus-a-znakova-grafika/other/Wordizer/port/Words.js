// Port of Words.cs
export class Words {
  constructor(w) {
    this.words = w;   // JS string = UTF-16 code units, like C# string
    this.index = 0;
  }
  get NextLetter() {
    if (this.index >= this.words.length) this.index = 0;
    if (this.index >= this.words.length) throw new Error('Index was outside the bounds of the array.');
    return this.words[this.index++];
  }
}
