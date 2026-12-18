// Program.cs
import { Form1 } from './Form1.js';
import { loadGdiCoverage } from './gdi-coverage.js';
window.form1 = new Form1(await loadGdiCoverage());
