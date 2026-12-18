// Mechanical statement translation of Main.pas (Windows-1250).
export function install(R) {
R.g.alfabet = R.array(1,26,()=>0);
R.g.pocet_znaku = 0;
R.g.dlazdice = 0;
R.g.fc = 0;
R.g.bc = 0;
R.g.saved = 0;
R.g.posloupnost = R.array(1,10000,()=>0);
R.g.cerna = 0;
R.g.bila = 0;
R.g.matice = R.matrix(100,100,0);
R.g.font_ulozen = false;
R.g.workDir = "";
R.Form4.FormCreate = async function(Sender) {
let i = 0;
{
R.g.saved = 0;
R.g.fc = 1;
R.g.bc = 16;
R.g.dlazdice = 50;
R.g.pocet_znaku = 0;
{ const limit1 = 26; for (i = 1; i <= limit1; i++) {
R.g.alfabet[Number(i)] = 0;
R.g.posloupnost[Number(i)] = 0;
} }
R.Form4.insertionType = 1;
}
};
R.Form4.abeceda_listClick = async function(Sender) {
let i = 0;
{
R.Form4.Button1.Enabled = false;
R.Form4.list_posloupnost.ItemIndex = -(1);
R.Form4.list_posloupnost.Enabled = false;
R.Form4.uvod_list.Enabled = false;
R.Form4.uvod_list.Visible = true;
R.Form4.uvod_list.ItemIndex = -(1);
R.Form4.uvod_label.Visible = true;
R.Form4.a0_list.Enabled = false;
R.Form4.a0_list.Visible = false;
R.Form4.a0_list.ItemIndex = -(1);
R.Form4.a0_label.Visible = false;
R.Form4.SpinEdit1.Enabled = false;
R.Form4.SpinEdit1.Visible = true;
R.Form4.uvod_list.Items.Clear();
R.Form4.a0_list.Items.Clear();
switch (R.Form4.abeceda_list.ItemIndex) {
case 0: {
R.Form4.uvod_list.Items.Clear();
R.Form4.uvod_list.Items.Add("a");
R.Form4.uvod_list.Items.Add("b");
R.Form4.uvod_list.Items.Add("c");
R.Form4.uvod_list.Items.Add("d");
R.Form4.uvod_list.Items.Add("e");
R.Form4.uvod_list.Items.Add("f");
R.Form4.uvod_list.Items.Add("g");
R.Form4.uvod_list.Items.Add("h");
R.Form4.uvod_list.Items.Add("i");
R.Form4.uvod_list.Items.Add("j");
R.Form4.uvod_list.Items.Add("k");
R.Form4.uvod_list.Items.Add("l");
R.Form4.uvod_list.Items.Add("m");
R.Form4.uvod_list.Items.Add("n");
R.Form4.a0_list.Items.Clear();
R.Form4.a0_list.Items.Add("a");
R.Form4.a0_list.Items.Add("b");
R.Form4.a0_list.Items.Add("c");
R.Form4.a0_list.Items.Add("d");
R.Form4.a0_list.Items.Add("e");
R.Form4.a0_list.Items.Add("f");
R.Form4.a0_list.Items.Add("g");
R.Form4.a0_list.Items.Add("h");
R.Form4.a0_list.Items.Add("i");
R.Form4.a0_list.Items.Add("j");
R.Form4.a0_list.Items.Add("k");
R.Form4.a0_list.Items.Add("l");
R.Form4.a0_list.Items.Add("m");
R.Form4.a0_list.Items.Add("n");
R.g.pocet_znaku = 14;
{ const limit1 = 14; for (i = 1; i <= limit1; i++) { R.g.alfabet[Number(i)] = i; } }
} break;
case 1: {
R.Form4.uvod_list.Items.Clear();
R.Form4.uvod_list.Items.Add("a");
R.Form4.uvod_list.Items.Add("b");
R.Form4.uvod_list.Items.Add("c");
R.Form4.uvod_list.Items.Add("d");
R.Form4.uvod_list.Items.Add("e");
R.Form4.uvod_list.Items.Add("f");
R.Form4.uvod_list.Items.Add("g");
R.Form4.uvod_list.Items.Add("h");
R.Form4.uvod_list.Items.Add("i");
R.Form4.uvod_list.Items.Add("j");
R.Form4.uvod_list.Items.Add("k");
R.Form4.uvod_list.Items.Add("l");
R.Form4.uvod_list.Items.Add("m");
R.Form4.uvod_list.Items.Add("n");
R.Form4.uvod_list.Items.Add("o");
R.Form4.uvod_list.Items.Add("p");
R.Form4.uvod_list.Items.Add("q");
R.Form4.uvod_list.Items.Add("r");
R.Form4.uvod_list.Items.Add("s");
R.Form4.uvod_list.Items.Add("t");
R.Form4.uvod_list.Items.Add("u");
R.Form4.uvod_list.Items.Add("v");
R.Form4.uvod_list.Items.Add("w");
R.Form4.uvod_list.Items.Add("x");
R.Form4.uvod_list.Items.Add("y");
R.Form4.uvod_list.Items.Add("z");
R.Form4.a0_list.Items.Clear();
R.Form4.a0_list.Items.Add("a");
R.Form4.a0_list.Items.Add("b");
R.Form4.a0_list.Items.Add("c");
R.Form4.a0_list.Items.Add("d");
R.Form4.a0_list.Items.Add("e");
R.Form4.a0_list.Items.Add("f");
R.Form4.a0_list.Items.Add("g");
R.Form4.a0_list.Items.Add("h");
R.Form4.a0_list.Items.Add("i");
R.Form4.a0_list.Items.Add("j");
R.Form4.a0_list.Items.Add("k");
R.Form4.a0_list.Items.Add("l");
R.Form4.a0_list.Items.Add("m");
R.Form4.a0_list.Items.Add("n");
R.Form4.a0_list.Items.Add("o");
R.Form4.a0_list.Items.Add("p");
R.Form4.a0_list.Items.Add("q");
R.Form4.a0_list.Items.Add("r");
R.Form4.a0_list.Items.Add("s");
R.Form4.a0_list.Items.Add("t");
R.Form4.a0_list.Items.Add("u");
R.Form4.a0_list.Items.Add("v");
R.Form4.a0_list.Items.Add("w");
R.Form4.a0_list.Items.Add("x");
R.Form4.a0_list.Items.Add("y");
R.Form4.a0_list.Items.Add("z");
R.g.pocet_znaku = 26;
{ const limit2 = 26; for (i = 1; i <= limit2; i++) { R.g.alfabet[Number(i)] = i; } }
} break;
case 2: {
R.Form4.uvod_list.Items.Clear();
R.Form6.Visible = true;
R.Form4.Enabled = false;
} break;
}
R.Form4.test.Lines.Clear();
R.Form4.test.Lines.Add(("Počet znaků v abecedě: " + R.IntToStr(R.g.pocet_znaku)));
if ((R.g.pocet_znaku > 0)) { R.Form4.list_posloupnost.Enabled = true; }
}
};
R.generuj_posloupnost = async function(a1) {
let vypis1 = "";
let i = 0;
let j = 0;
let k = 0;
let l = 0;
let fib1 = 0n;
let fib2 = 0n;
let fibhelp = 0n;
let nalezeno = R.array(1,26,()=>false);
{
{ const limit1 = Math.imul(R.Form4.SpinEdit2.Value,R.Form4.SpinEdit3.Value); for (k = 1; k <= limit1; k++) { R.g.posloupnost[Number(k)] = 0; } }
k = 1;
i = a1;
switch (R.Form4.list_posloupnost.ItemIndex) {
case 0: {
do { R.tick();
R.g.posloupnost[Number(k)] = R.g.alfabet[Number(i)];
k++;
i = R.i32((R.checked(i,R.g.pocet_znaku,"mod") + 1));
} while (!((k === R.i32((R.g.pocet_znaku + 1)))));
} break;
case 1: {
do { R.tick();
R.g.posloupnost[Number(k)] = R.g.alfabet[Number(i)];
k++;
i = R.i32((R.checked(R.i32((R.i32((i + R.Form4.SpinEdit1.Value)) - 1)),R.g.pocet_znaku,"mod") + 1));
} while (!((R.g.alfabet[Number(i)] === R.g.posloupnost[Number(1)])));
} break;
case 2: {
{ const limit2 = 26; for (k = 1; k <= limit2; k++) { nalezeno[Number(k)] = false; } }
fib1 = BigInt(R.i32((R.Form4.a0_list.ItemIndex + 1)));
fib2 = BigInt(a1);
R.g.posloupnost[Number(1)] = R.g.alfabet[Number(fib2)];
nalezeno[Number(fib2)] = true;
k = 2;
do { R.tick();
fibhelp = fib2;
fib2 = BigInt.asIntN(64,(BigInt(fib1) + BigInt(fib2)));
fib1 = fibhelp;
if ((nalezeno[Number(BigInt.asIntN(64,(BigInt((BigInt(BigInt.asIntN(64,(BigInt(fib2) - BigInt(1)))) % BigInt(R.g.pocet_znaku))) + BigInt(1))))] === false)) {
nalezeno[Number(BigInt.asIntN(64,(BigInt((BigInt(BigInt.asIntN(64,(BigInt(fib2) - BigInt(1)))) % BigInt(R.g.pocet_znaku))) + BigInt(1))))] = true;
R.g.posloupnost[Number(k)] = R.g.alfabet[Number(BigInt.asIntN(64,(BigInt((BigInt(BigInt.asIntN(64,(BigInt(fib2) - BigInt(1)))) % BigInt(R.g.pocet_znaku))) + BigInt(1))))];
k++;
}
} while (!((R.extCompare(fib2,R.ext("10e17")) > 0)));
} break;
case 3: {
{ const limit3 = 26; for (k = 1; k <= limit3; k++) { nalezeno[Number(k)] = false; } }
k = 1;
R.g.posloupnost[Number(1)] = R.g.alfabet[Number(i)];
nalezeno[Number(a1)] = true;
l = 2;
do { R.tick();
fibhelp = BigInt(R.Form4.SpinEdit1.Value);
{ const limit4 = R.i32((k - 1)); for (j = 1; j <= limit4; j++) {
fibhelp = BigInt.asIntN(64,(BigInt(fibhelp) * BigInt(R.Form4.SpinEdit1.Value)));
} }
i = Number(BigInt.asIntN(32,BigInt.asIntN(64,(BigInt((BigInt(BigInt.asIntN(64,(BigInt(BigInt.asIntN(64,(BigInt(a1) * BigInt(fibhelp)))) - BigInt(1)))) % BigInt(R.g.pocet_znaku))) + BigInt(1)))));
k++;
if ((nalezeno[Number(i)] === false)) {
R.g.posloupnost[Number(l)] = R.g.alfabet[Number(i)];
nalezeno[Number(i)] = true;
l++;
}
} while (!(((R.extCompare(fibhelp,R.ext("10e14")) > 0) || (R.Form4.SpinEdit1.Value === 1))));
} break;
}
vypis1 = R.IntToStr(R.g.posloupnost[Number(1)]);
if ((R.Form4.test.Lines.Count !== 1)) {
R.Form4.test.Lines.Delete(R.i32((R.Form4.test.Lines.Count - 1)));
}
{ const limit5 = 10000; for (i = 2; i <= limit5; i++) { if ((R.g.posloupnost[Number(i)] !== 0)) { vypis1 = ((vypis1 + ", ") + R.IntToStr(R.g.posloupnost[Number(i)])); } } }
R.Form4.test.Lines.Add(("Základní posloupnost: " + vypis1));
}
};
R.Form4.list_posloupnostClick = async function(Sender) {
{
R.Form4.Button1.Enabled = true;
R.Form4.vkladani.Visible = true;
R.Form4.uvod_list.ItemIndex = 0;
R.Form4.a0_list.ItemIndex = 0;
switch (R.Form4.list_posloupnost.ItemIndex) {
case 0: {
R.Form4.Label1.Caption = "Velikost skoku:";
R.Form4.uvod_list.Enabled = true;
R.Form4.uvod_list.Visible = true;
R.Form4.uvod_label.Visible = true;
R.Form4.a0_list.Enabled = false;
R.Form4.a0_list.Visible = false;
R.Form4.a0_label.Visible = false;
R.Form4.Label1.Visible = true;
R.Form4.SpinEdit1.Visible = true;
R.Form4.SpinEdit1.Enabled = false;
R.Form4.SpinEdit1.Value = 1;
(await R.generuj_posloupnost(1));
} break;
case 1: {
R.Form4.Label1.Caption = "Velikost skoku:";
R.Form4.uvod_list.Enabled = true;
R.Form4.uvod_list.Visible = true;
R.Form4.uvod_label.Visible = true;
R.Form4.a0_list.Enabled = false;
R.Form4.a0_list.Visible = false;
R.Form4.a0_label.Visible = false;
R.Form4.Label1.Visible = true;
R.Form4.SpinEdit1.Visible = true;
R.Form4.SpinEdit1.Enabled = true;
R.Form4.SpinEdit1.Value = 2;
(await R.generuj_posloupnost(1));
} break;
case 2: {
R.Form4.Label1.Caption = "Velikost skoku:";
R.Form4.uvod_list.Enabled = true;
R.Form4.uvod_list.Visible = true;
R.Form4.uvod_label.Visible = true;
R.Form4.a0_list.Enabled = true;
R.Form4.a0_list.Visible = true;
R.Form4.a0_label.Visible = true;
R.Form4.Label1.Visible = false;
R.Form4.SpinEdit1.Visible = false;
R.Form4.SpinEdit1.Enabled = false;
(await R.generuj_posloupnost(1));
} break;
case 3: {
R.Form4.Label1.Caption = "Základ skoku:";
R.Form4.uvod_list.Enabled = true;
R.Form4.uvod_list.Visible = true;
R.Form4.uvod_label.Visible = true;
R.Form4.a0_list.Enabled = false;
R.Form4.a0_list.Visible = false;
R.Form4.a0_label.Visible = false;
R.Form4.Label1.Visible = true;
R.Form4.SpinEdit1.Visible = true;
R.Form4.SpinEdit1.Enabled = true;
R.Form4.SpinEdit1.Value = 2;
(await R.generuj_posloupnost(1));
} break;
}
}
};
R.Form4.uvod_listChange = async function(Sender) {
{
(await R.generuj_posloupnost(R.i32((R.Form4.uvod_list.ItemIndex + 1))));
}
};
R.Form4.SpinEdit1Change = async function(Sender) {
{
(await R.generuj_posloupnost(R.i32((R.Form4.uvod_list.ItemIndex + 1))));
}
};
R.kresli_pismeno = async function(x,y,pismeno) {
{
R.Form4.plocha.Canvas.Brush.Color = R.g.cerna;
R.Form4.plocha.Canvas.Pen.Style = R.psSolid;
if ((pismeno === 1)) {
R.Form4.plocha.Canvas.Polygon([R.Point(x,y),R.Point(R.i32((x + R.g.dlazdice)),y),R.Point(R.i32((x + R.g.dlazdice)),R.i32((y + R.g.dlazdice))),R.Point(x,R.i32((y + R.g.dlazdice)))]);
}
if ((pismeno === 2)) {
R.Form4.plocha.Canvas.Polygon([R.Point(x,y),R.Point(R.i32((x + R.g.dlazdice)),R.i32((y + R.g.dlazdice))),R.Point(x,R.i32((y + R.g.dlazdice)))]);
}
if ((pismeno === 3)) {
R.Form4.plocha.Canvas.Polygon([R.Point(R.i32((x + R.g.dlazdice)),y),R.Point(R.i32((x + R.g.dlazdice)),R.i32((y + R.g.dlazdice))),R.Point(x,R.i32((y + R.g.dlazdice)))]);
}
if ((pismeno === 4)) {
R.Form4.plocha.Canvas.Polygon([R.Point(x,y),R.Point(R.i32((x + R.g.dlazdice)),y),R.Point(R.i32((x + R.g.dlazdice)),R.i32((y + R.g.dlazdice)))]);
}
if ((pismeno === 5)) {
R.Form4.plocha.Canvas.Polygon([R.Point(x,y),R.Point(R.i32((x + R.g.dlazdice)),y),R.Point(x,R.i32((y + R.g.dlazdice)))]);
}
if ((pismeno === 6)) {
if (R.BeginPath(R.Form4.plocha.Canvas.Handle)) { try {
R.Form4.plocha.Canvas.PolyBezier([R.Point(x,y),R.Point(x,R.Round(R.realOp("+",y,R.realOp("*",R.g.dlazdice,R.ext("0.5"))))),R.Point(R.Round(R.realOp("+",x,R.realOp("*",R.g.dlazdice,R.ext("0.5")))),R.i32((y + R.g.dlazdice))),R.Point(R.i32((x + R.g.dlazdice)),R.i32((y + R.g.dlazdice)))]);
} finally {
if (R.EndPath(R.Form4.plocha.Canvas.Handle)) {
R.Form4.plocha.Canvas.Polygon([R.Point(x,y),R.Point(R.i32((x + R.g.dlazdice)),R.i32((y + R.g.dlazdice))),R.Point(x,R.i32((y + R.g.dlazdice)))]);
R.Form4.plocha.Canvas.Brush.Color = R.g.bila;
R.Form4.plocha.Canvas.Pen.Color = R.g.bila;
R.Form4.plocha.Canvas.MoveTo(x,y);
R.Form4.plocha.Canvas.LineTo(R.i32((x + R.g.dlazdice)),R.i32((y + R.g.dlazdice)));
R.Form4.plocha.Canvas.Pen.Color = R.g.cerna;
R.Form4.plocha.Canvas.Pen.Style = R.psClear;
R.SetPolyFillMode(R.Form4.plocha.Canvas.Handle,R.WINDING);
R.StrokeAndFillPath(R.Form4.plocha.Canvas.Handle);
R.Form4.plocha.Canvas.Brush.Color = R.g.cerna;
R.Form4.plocha.Canvas.Pen.Style = R.psSolid;
R.Form4.plocha.Canvas.PolyBezier([R.Point(x,y),R.Point(x,R.Round(R.realOp("+",y,R.realOp("*",R.g.dlazdice,R.ext("0.5"))))),R.Point(R.Round(R.realOp("+",x,R.realOp("*",R.g.dlazdice,R.ext("0.5")))),R.i32((y + R.g.dlazdice))),R.Point(R.i32((x + R.g.dlazdice)),R.i32((y + R.g.dlazdice)))]);
}
} }
}
if ((pismeno === 7)) {
if (R.BeginPath(R.Form4.plocha.Canvas.Handle)) { try {
R.Form4.plocha.Canvas.PolyBezier([R.Point(R.i32((x + R.g.dlazdice)),y),R.Point(R.i32((x + R.g.dlazdice)),R.Round(R.realOp("+",y,R.realOp("*",R.g.dlazdice,R.ext("0.5"))))),R.Point(R.Round(R.realOp("+",x,R.realOp("*",R.g.dlazdice,R.ext("0.5")))),R.i32((y + R.g.dlazdice))),R.Point(x,R.i32((y + R.g.dlazdice)))]);
} finally {
if (R.EndPath(R.Form4.plocha.Canvas.Handle)) {
R.Form4.plocha.Canvas.Polygon([R.Point(R.i32((x + R.g.dlazdice)),y),R.Point(R.i32((x + R.g.dlazdice)),R.i32((y + R.g.dlazdice))),R.Point(x,R.i32((y + R.g.dlazdice)))]);
R.Form4.plocha.Canvas.Brush.Color = R.g.bila;
R.Form4.plocha.Canvas.Pen.Color = R.g.bila;
R.Form4.plocha.Canvas.MoveTo(R.i32((x + R.g.dlazdice)),y);
R.Form4.plocha.Canvas.LineTo(x,R.i32((y + R.g.dlazdice)));
R.Form4.plocha.Canvas.Pen.Color = R.g.cerna;
R.Form4.plocha.Canvas.Pen.Style = R.psClear;
R.SetPolyFillMode(R.Form4.plocha.Canvas.Handle,R.WINDING);
R.StrokeAndFillPath(R.Form4.plocha.Canvas.Handle);
R.Form4.plocha.Canvas.Brush.Color = R.g.cerna;
R.Form4.plocha.Canvas.Pen.Style = R.psSolid;
R.Form4.plocha.Canvas.PolyBezier([R.Point(R.i32((x + R.g.dlazdice)),y),R.Point(R.i32((x + R.g.dlazdice)),R.Round(R.realOp("+",y,R.realOp("*",R.g.dlazdice,R.ext("0.5"))))),R.Point(R.Round(R.realOp("+",x,R.realOp("*",R.g.dlazdice,R.ext("0.5")))),R.i32((y + R.g.dlazdice))),R.Point(x,R.i32((y + R.g.dlazdice)))]);
}
} }
}
if ((pismeno === 8)) {
if (R.BeginPath(R.Form4.plocha.Canvas.Handle)) { try {
R.Form4.plocha.Canvas.PolyBezier([R.Point(x,y),R.Point(R.Round(R.realOp("+",x,R.realOp("*",R.g.dlazdice,R.ext("0.5")))),y),R.Point(R.i32((x + R.g.dlazdice)),R.Round(R.realOp("+",y,R.realOp("*",R.g.dlazdice,R.ext("0.5"))))),R.Point(R.i32((x + R.g.dlazdice)),R.i32((y + R.g.dlazdice)))]);
} finally {
if (R.EndPath(R.Form4.plocha.Canvas.Handle)) {
R.Form4.plocha.Canvas.Polygon([R.Point(x,y),R.Point(R.i32((x + R.g.dlazdice)),y),R.Point(R.i32((x + R.g.dlazdice)),R.i32((y + R.g.dlazdice)))]);
R.Form4.plocha.Canvas.Brush.Color = R.g.bila;
R.Form4.plocha.Canvas.Pen.Color = R.g.bila;
R.Form4.plocha.Canvas.MoveTo(x,y);
R.Form4.plocha.Canvas.LineTo(R.i32((x + R.g.dlazdice)),R.i32((y + R.g.dlazdice)));
R.Form4.plocha.Canvas.Pen.Color = R.g.cerna;
R.Form4.plocha.Canvas.Pen.Style = R.psClear;
R.SetPolyFillMode(R.Form4.plocha.Canvas.Handle,R.WINDING);
R.StrokeAndFillPath(R.Form4.plocha.Canvas.Handle);
R.Form4.plocha.Canvas.Brush.Color = R.g.cerna;
R.Form4.plocha.Canvas.Pen.Style = R.psSolid;
R.Form4.plocha.Canvas.PolyBezier([R.Point(x,y),R.Point(R.Round(R.realOp("+",x,R.realOp("*",R.g.dlazdice,R.ext("0.5")))),y),R.Point(R.i32((x + R.g.dlazdice)),R.Round(R.realOp("+",y,R.realOp("*",R.g.dlazdice,R.ext("0.5"))))),R.Point(R.i32((x + R.g.dlazdice)),R.i32((y + R.g.dlazdice)))]);
}
} }
}
if ((pismeno === 9)) {
if (R.BeginPath(R.Form4.plocha.Canvas.Handle)) { try {
R.Form4.plocha.Canvas.PolyBezier([R.Point(R.i32((x + R.g.dlazdice)),y),R.Point(R.Round(R.realOp("+",x,R.realOp("*",R.g.dlazdice,R.ext("0.5")))),y),R.Point(x,R.Round(R.realOp("+",y,R.realOp("*",R.g.dlazdice,R.ext("0.5"))))),R.Point(x,R.i32((y + R.g.dlazdice)))]);
} finally {
if (R.EndPath(R.Form4.plocha.Canvas.Handle)) {
R.Form4.plocha.Canvas.Polygon([R.Point(x,y),R.Point(R.i32((x + R.g.dlazdice)),y),R.Point(x,R.i32((y + R.g.dlazdice)))]);
R.Form4.plocha.Canvas.Brush.Color = R.g.bila;
R.Form4.plocha.Canvas.Pen.Color = R.g.bila;
R.Form4.plocha.Canvas.MoveTo(R.i32((x + R.g.dlazdice)),y);
R.Form4.plocha.Canvas.LineTo(x,R.i32((y + R.g.dlazdice)));
R.Form4.plocha.Canvas.Pen.Color = R.g.cerna;
R.Form4.plocha.Canvas.Pen.Style = R.psClear;
R.SetPolyFillMode(R.Form4.plocha.Canvas.Handle,R.WINDING);
R.StrokeAndFillPath(R.Form4.plocha.Canvas.Handle);
R.Form4.plocha.Canvas.Brush.Color = R.g.cerna;
R.Form4.plocha.Canvas.Pen.Style = R.psSolid;
R.Form4.plocha.Canvas.PolyBezier([R.Point(R.i32((x + R.g.dlazdice)),y),R.Point(R.Round(R.realOp("+",x,R.realOp("*",R.g.dlazdice,R.ext("0.5")))),y),R.Point(x,R.Round(R.realOp("+",y,R.realOp("*",R.g.dlazdice,R.ext("0.5"))))),R.Point(x,R.i32((y + R.g.dlazdice)))]);
}
} }
}
if ((pismeno === 10)) {
if (R.BeginPath(R.Form4.plocha.Canvas.Handle)) { try {
R.Form4.plocha.Canvas.PolyBezier([R.Point(x,y),R.Point(R.Round(R.realOp("+",x,R.realOp("*",R.g.dlazdice,R.ext("0.5")))),y),R.Point(R.i32((x + R.g.dlazdice)),R.Round(R.realOp("+",y,R.realOp("*",R.g.dlazdice,R.ext("0.5"))))),R.Point(R.i32((x + R.g.dlazdice)),R.i32((y + R.g.dlazdice)))]);
} finally {
if (R.EndPath(R.Form4.plocha.Canvas.Handle)) {
R.Form4.plocha.Canvas.Polygon([R.Point(x,y),R.Point(R.i32((x + R.g.dlazdice)),R.i32((y + R.g.dlazdice))),R.Point(x,R.i32((y + R.g.dlazdice)))]);
R.Form4.plocha.Canvas.Pen.Style = R.psClear;
R.SetPolyFillMode(R.Form4.plocha.Canvas.Handle,R.WINDING);
R.StrokeAndFillPath(R.Form4.plocha.Canvas.Handle);
R.Form4.plocha.Canvas.Pen.Style = R.psSolid;
R.Form4.plocha.Canvas.PolyBezier([R.Point(x,y),R.Point(R.Round(R.realOp("+",x,R.realOp("*",R.g.dlazdice,R.ext("0.5")))),y),R.Point(R.i32((x + R.g.dlazdice)),R.Round(R.realOp("+",y,R.realOp("*",R.g.dlazdice,R.ext("0.5"))))),R.Point(R.i32((x + R.g.dlazdice)),R.i32((y + R.g.dlazdice)))]);
}
} }
}
if ((pismeno === 11)) {
if (R.BeginPath(R.Form4.plocha.Canvas.Handle)) { try {
R.Form4.plocha.Canvas.PolyBezier([R.Point(R.i32((x + R.g.dlazdice)),y),R.Point(R.Round(R.realOp("+",x,R.realOp("*",R.g.dlazdice,R.ext("0.5")))),y),R.Point(x,R.Round(R.realOp("+",y,R.realOp("*",R.g.dlazdice,R.ext("0.5"))))),R.Point(x,R.i32((y + R.g.dlazdice)))]);
} finally {
if (R.EndPath(R.Form4.plocha.Canvas.Handle)) {
R.Form4.plocha.Canvas.Polygon([R.Point(R.i32((x + R.g.dlazdice)),y),R.Point(R.i32((x + R.g.dlazdice)),R.i32((y + R.g.dlazdice))),R.Point(x,R.i32((y + R.g.dlazdice)))]);
R.Form4.plocha.Canvas.Pen.Style = R.psClear;
R.SetPolyFillMode(R.Form4.plocha.Canvas.Handle,R.WINDING);
R.StrokeAndFillPath(R.Form4.plocha.Canvas.Handle);
R.Form4.plocha.Canvas.Pen.Style = R.psSolid;
R.Form4.plocha.Canvas.PolyBezier([R.Point(R.i32((x + R.g.dlazdice)),y),R.Point(R.Round(R.realOp("+",x,R.realOp("*",R.g.dlazdice,R.ext("0.5")))),y),R.Point(x,R.Round(R.realOp("+",y,R.realOp("*",R.g.dlazdice,R.ext("0.5"))))),R.Point(x,R.i32((y + R.g.dlazdice)))]);
}
} }
}
if ((pismeno === 12)) {
if (R.BeginPath(R.Form4.plocha.Canvas.Handle)) { try {
R.Form4.plocha.Canvas.PolyBezier([R.Point(x,y),R.Point(x,R.Round(R.realOp("+",y,R.realOp("*",R.g.dlazdice,R.ext("0.5"))))),R.Point(R.Round(R.realOp("+",x,R.realOp("*",R.g.dlazdice,R.ext("0.5")))),R.i32((y + R.g.dlazdice))),R.Point(R.i32((x + R.g.dlazdice)),R.i32((y + R.g.dlazdice)))]);
} finally {
if (R.EndPath(R.Form4.plocha.Canvas.Handle)) {
R.Form4.plocha.Canvas.Polygon([R.Point(x,y),R.Point(R.i32((x + R.g.dlazdice)),y),R.Point(R.i32((x + R.g.dlazdice)),R.i32((y + R.g.dlazdice)))]);
R.Form4.plocha.Canvas.Pen.Style = R.psClear;
R.SetPolyFillMode(R.Form4.plocha.Canvas.Handle,R.WINDING);
R.StrokeAndFillPath(R.Form4.plocha.Canvas.Handle);
R.Form4.plocha.Canvas.Pen.Style = R.psSolid;
R.Form4.plocha.Canvas.PolyBezier([R.Point(x,y),R.Point(x,R.Round(R.realOp("+",y,R.realOp("*",R.g.dlazdice,R.ext("0.5"))))),R.Point(R.Round(R.realOp("+",x,R.realOp("*",R.g.dlazdice,R.ext("0.5")))),R.i32((y + R.g.dlazdice))),R.Point(R.i32((x + R.g.dlazdice)),R.i32((y + R.g.dlazdice)))]);
}
} }
}
if ((pismeno === 13)) {
if (R.BeginPath(R.Form4.plocha.Canvas.Handle)) { try {
R.Form4.plocha.Canvas.PolyBezier([R.Point(R.i32((x + R.g.dlazdice)),y),R.Point(R.i32((x + R.g.dlazdice)),R.Round(R.realOp("+",y,R.realOp("*",R.g.dlazdice,R.ext("0.5"))))),R.Point(R.Round(R.realOp("+",x,R.realOp("*",R.g.dlazdice,R.ext("0.5")))),R.i32((y + R.g.dlazdice))),R.Point(x,R.i32((y + R.g.dlazdice)))]);
} finally {
if (R.EndPath(R.Form4.plocha.Canvas.Handle)) {
R.Form4.plocha.Canvas.Polygon([R.Point(x,y),R.Point(R.i32((x + R.g.dlazdice)),y),R.Point(x,R.i32((y + R.g.dlazdice)))]);
R.Form4.plocha.Canvas.Pen.Style = R.psClear;
R.SetPolyFillMode(R.Form4.plocha.Canvas.Handle,R.WINDING);
R.StrokeAndFillPath(R.Form4.plocha.Canvas.Handle);
R.Form4.plocha.Canvas.Pen.Style = R.psSolid;
R.Form4.plocha.Canvas.PolyBezier([R.Point(R.i32((x + R.g.dlazdice)),y),R.Point(R.i32((x + R.g.dlazdice)),R.Round(R.realOp("+",y,R.realOp("*",R.g.dlazdice,R.ext("0.5"))))),R.Point(R.Round(R.realOp("+",x,R.realOp("*",R.g.dlazdice,R.ext("0.5")))),R.i32((y + R.g.dlazdice))),R.Point(x,R.i32((y + R.g.dlazdice)))]);
}
} }
}
if ((pismeno === 14)) {
R.Form4.plocha.Canvas.Brush.Color = R.g.bila;
R.Form4.plocha.Canvas.FillRect(R.Rect(x,y,R.i32((x + R.g.dlazdice)),R.i32((y + R.g.dlazdice))));
R.Form4.plocha.Canvas.Brush.Color = R.g.cerna;
}
if ((pismeno === 15)) {
if (R.BeginPath(R.Form4.plocha.Canvas.Handle)) { try {
R.Form4.plocha.Canvas.PolyBezier([R.Point(x,y),R.Point(x,R.Round(R.realOp("+",y,R.realOp("*",R.g.dlazdice,R.ext("1.3"))))),R.Point(R.i32((x + R.g.dlazdice)),R.Round(R.realOp("+",y,R.realOp("*",R.g.dlazdice,R.ext("1.3"))))),R.Point(R.i32((x + R.g.dlazdice)),y)]);
} finally {
if (R.EndPath(R.Form4.plocha.Canvas.Handle)) {
R.Form4.plocha.Canvas.Polygon([R.Point(x,y),R.Point(R.i32((x + R.g.dlazdice)),y),R.Point(R.i32((x + R.g.dlazdice)),R.i32((y + R.g.dlazdice))),R.Point(x,R.i32((y + R.g.dlazdice)))]);
R.Form4.plocha.Canvas.Brush.Color = R.g.bila;
R.Form4.plocha.Canvas.Pen.Style = R.psClear;
R.SetPolyFillMode(R.Form4.plocha.Canvas.Handle,R.WINDING);
R.StrokeAndFillPath(R.Form4.plocha.Canvas.Handle);
R.Form4.plocha.Canvas.Brush.Color = R.g.cerna;
R.Form4.plocha.Canvas.Pen.Style = R.psSolid;
R.Form4.plocha.Canvas.PolyBezier([R.Point(x,y),R.Point(x,R.Round(R.realOp("+",y,R.realOp("*",R.g.dlazdice,R.ext("1.3"))))),R.Point(R.i32((x + R.g.dlazdice)),R.Round(R.realOp("+",y,R.realOp("*",R.g.dlazdice,R.ext("1.3"))))),R.Point(R.i32((x + R.g.dlazdice)),y)]);
R.Form4.plocha.Canvas.Pen.Color = R.g.bila;
R.Form4.plocha.Canvas.MoveTo(x,y);
R.Form4.plocha.Canvas.LineTo(R.i32((x + R.g.dlazdice)),y);
R.Form4.plocha.Canvas.Pen.Color = R.g.cerna;
}
} }
}
if ((pismeno === 16)) {
if (R.BeginPath(R.Form4.plocha.Canvas.Handle)) { try {
R.Form4.plocha.Canvas.PolyBezier([R.Point(x,R.i32((y + R.g.dlazdice))),R.Point(x,R.Round(R.realOp("-",R.i32((y + R.g.dlazdice)),R.realOp("*",R.g.dlazdice,R.ext("1.3"))))),R.Point(R.i32((x + R.g.dlazdice)),R.Round(R.realOp("-",R.i32((y + R.g.dlazdice)),R.realOp("*",R.g.dlazdice,R.ext("1.3"))))),R.Point(R.i32((x + R.g.dlazdice)),R.i32((y + R.g.dlazdice)))]);
} finally {
if (R.EndPath(R.Form4.plocha.Canvas.Handle)) {
R.Form4.plocha.Canvas.Polygon([R.Point(x,y),R.Point(R.i32((x + R.g.dlazdice)),y),R.Point(R.i32((x + R.g.dlazdice)),R.i32((y + R.g.dlazdice))),R.Point(x,R.i32((y + R.g.dlazdice)))]);
R.Form4.plocha.Canvas.Brush.Color = R.g.bila;
R.Form4.plocha.Canvas.Pen.Style = R.psClear;
R.SetPolyFillMode(R.Form4.plocha.Canvas.Handle,R.WINDING);
R.StrokeAndFillPath(R.Form4.plocha.Canvas.Handle);
R.Form4.plocha.Canvas.Brush.Color = R.g.cerna;
R.Form4.plocha.Canvas.Pen.Style = R.psSolid;
R.Form4.plocha.Canvas.PolyBezier([R.Point(x,R.i32((y + R.g.dlazdice))),R.Point(x,R.Round(R.realOp("-",R.i32((y + R.g.dlazdice)),R.realOp("*",R.g.dlazdice,R.ext("1.3"))))),R.Point(R.i32((x + R.g.dlazdice)),R.Round(R.realOp("-",R.i32((y + R.g.dlazdice)),R.realOp("*",R.g.dlazdice,R.ext("1.3"))))),R.Point(R.i32((x + R.g.dlazdice)),R.i32((y + R.g.dlazdice)))]);
R.Form4.plocha.Canvas.Pen.Color = R.g.bila;
R.Form4.plocha.Canvas.MoveTo(x,R.i32((y + R.g.dlazdice)));
R.Form4.plocha.Canvas.LineTo(R.i32((x + R.g.dlazdice)),R.i32((y + R.g.dlazdice)));
R.Form4.plocha.Canvas.Pen.Color = R.g.cerna;
}
} }
}
if ((pismeno === 17)) {
if (R.BeginPath(R.Form4.plocha.Canvas.Handle)) { try {
R.Form4.plocha.Canvas.PolyBezier([R.Point(x,y),R.Point(R.Round(R.realOp("+",x,R.realOp("*",R.g.dlazdice,R.ext("1.3")))),y),R.Point(R.Round(R.realOp("+",x,R.realOp("*",R.g.dlazdice,R.ext("1.3")))),R.i32((y + R.g.dlazdice))),R.Point(x,R.i32((y + R.g.dlazdice)))]);
} finally {
if (R.EndPath(R.Form4.plocha.Canvas.Handle)) {
R.Form4.plocha.Canvas.Polygon([R.Point(x,y),R.Point(R.i32((x + R.g.dlazdice)),y),R.Point(R.i32((x + R.g.dlazdice)),R.i32((y + R.g.dlazdice))),R.Point(R.i32((x + 1)),R.i32((y + R.g.dlazdice)))]);
R.Form4.plocha.Canvas.Brush.Color = R.g.bila;
R.Form4.plocha.Canvas.Pen.Style = R.psClear;
R.SetPolyFillMode(R.Form4.plocha.Canvas.Handle,R.WINDING);
R.StrokeAndFillPath(R.Form4.plocha.Canvas.Handle);
R.Form4.plocha.Canvas.Brush.Color = R.g.cerna;
R.Form4.plocha.Canvas.Pen.Style = R.psSolid;
R.Form4.plocha.Canvas.PolyBezier([R.Point(x,y),R.Point(R.Round(R.realOp("+",x,R.realOp("*",R.g.dlazdice,R.ext("1.3")))),y),R.Point(R.Round(R.realOp("+",x,R.realOp("*",R.g.dlazdice,R.ext("1.3")))),R.i32((y + R.g.dlazdice))),R.Point(x,R.i32((y + R.g.dlazdice)))]);
R.Form4.plocha.Canvas.Pen.Color = R.g.bila;
R.Form4.plocha.Canvas.MoveTo(x,y);
R.Form4.plocha.Canvas.LineTo(x,R.i32((y + R.g.dlazdice)));
R.Form4.plocha.Canvas.Pen.Color = R.g.cerna;
}
} }
}
if ((pismeno === 18)) {
if (R.BeginPath(R.Form4.plocha.Canvas.Handle)) { try {
R.Form4.plocha.Canvas.PolyBezier([R.Point(R.i32((x + R.g.dlazdice)),y),R.Point(R.Round(R.realOp("-",R.i32((x + R.g.dlazdice)),R.realOp("*",R.g.dlazdice,R.ext("1.3")))),y),R.Point(R.Round(R.realOp("-",R.i32((x + R.g.dlazdice)),R.realOp("*",R.g.dlazdice,R.ext("1.3")))),R.i32((y + R.g.dlazdice))),R.Point(R.i32((x + R.g.dlazdice)),R.i32((y + R.g.dlazdice)))]);
} finally {
if (R.EndPath(R.Form4.plocha.Canvas.Handle)) {
R.Form4.plocha.Canvas.Polygon([R.Point(x,y),R.Point(R.i32((x + R.g.dlazdice)),y),R.Point(R.i32((x + R.g.dlazdice)),R.i32((y + R.g.dlazdice))),R.Point(R.i32((x + 1)),R.i32((y + R.g.dlazdice)))]);
R.Form4.plocha.Canvas.Brush.Color = R.g.bila;
R.Form4.plocha.Canvas.Pen.Style = R.psClear;
R.SetPolyFillMode(R.Form4.plocha.Canvas.Handle,R.WINDING);
R.StrokeAndFillPath(R.Form4.plocha.Canvas.Handle);
R.Form4.plocha.Canvas.Brush.Color = R.g.cerna;
R.Form4.plocha.Canvas.Pen.Style = R.psSolid;
R.Form4.plocha.Canvas.PolyBezier([R.Point(R.i32((x + R.g.dlazdice)),y),R.Point(R.Round(R.realOp("-",R.i32((x + R.g.dlazdice)),R.realOp("*",R.g.dlazdice,R.ext("1.3")))),y),R.Point(R.Round(R.realOp("-",R.i32((x + R.g.dlazdice)),R.realOp("*",R.g.dlazdice,R.ext("1.3")))),R.i32((y + R.g.dlazdice))),R.Point(R.i32((x + R.g.dlazdice)),R.i32((y + R.g.dlazdice)))]);
R.Form4.plocha.Canvas.Pen.Color = R.g.bila;
R.Form4.plocha.Canvas.MoveTo(R.i32((x + R.g.dlazdice)),y);
R.Form4.plocha.Canvas.LineTo(R.i32((x + R.g.dlazdice)),R.i32((y + R.g.dlazdice)));
R.Form4.plocha.Canvas.Pen.Color = R.g.cerna;
}
} }
}
if ((pismeno === 19)) {
if (R.BeginPath(R.Form4.plocha.Canvas.Handle)) { try {
R.Form4.plocha.Canvas.PolyBezier([R.Point(x,R.i32((y + R.g.dlazdice))),R.Point(x,R.Round(R.realOp("-",R.i32((y + R.g.dlazdice)),R.realOp("*",R.g.dlazdice,R.ext("1.3"))))),R.Point(R.i32((x + R.g.dlazdice)),R.Round(R.realOp("-",R.i32((y + R.g.dlazdice)),R.realOp("*",R.g.dlazdice,R.ext("1.3"))))),R.Point(R.i32((x + R.g.dlazdice)),R.i32((y + R.g.dlazdice)))]);
} finally {
if (R.EndPath(R.Form4.plocha.Canvas.Handle)) {
R.Form4.plocha.Canvas.Brush.Color = R.g.bila;
R.Form4.plocha.Canvas.Pen.Color = R.g.bila;
R.Form4.plocha.Canvas.Polygon([R.Point(x,y),R.Point(R.i32((x + R.g.dlazdice)),y),R.Point(R.i32((x + R.g.dlazdice)),R.i32((y + R.g.dlazdice))),R.Point(x,R.i32((y + R.g.dlazdice)))]);
R.Form4.plocha.Canvas.Brush.Color = R.g.cerna;
R.Form4.plocha.Canvas.Pen.Style = R.psClear;
R.SetPolyFillMode(R.Form4.plocha.Canvas.Handle,R.WINDING);
R.StrokeAndFillPath(R.Form4.plocha.Canvas.Handle);
R.Form4.plocha.Canvas.Pen.Style = R.psSolid;
R.Form4.plocha.Canvas.PolyBezier([R.Point(x,R.i32((y + R.g.dlazdice))),R.Point(x,R.Round(R.realOp("-",R.i32((y + R.g.dlazdice)),R.realOp("*",R.g.dlazdice,R.ext("1.3"))))),R.Point(R.i32((x + R.g.dlazdice)),R.Round(R.realOp("-",R.i32((y + R.g.dlazdice)),R.realOp("*",R.g.dlazdice,R.ext("1.3"))))),R.Point(R.i32((x + R.g.dlazdice)),R.i32((y + R.g.dlazdice)))]);
R.Form4.plocha.Canvas.Pen.Color = R.g.cerna;
}
} }
}
if ((pismeno === 20)) {
if (R.BeginPath(R.Form4.plocha.Canvas.Handle)) { try {
R.Form4.plocha.Canvas.PolyBezier([R.Point(x,y),R.Point(x,R.Round(R.realOp("+",y,R.realOp("*",R.g.dlazdice,R.ext("1.3"))))),R.Point(R.i32((x + R.g.dlazdice)),R.Round(R.realOp("+",y,R.realOp("*",R.g.dlazdice,R.ext("1.3"))))),R.Point(R.i32((x + R.g.dlazdice)),y)]);
} finally {
if (R.EndPath(R.Form4.plocha.Canvas.Handle)) {
R.Form4.plocha.Canvas.Brush.Color = R.g.bila;
R.Form4.plocha.Canvas.Pen.Color = R.g.bila;
R.Form4.plocha.Canvas.Polygon([R.Point(x,y),R.Point(R.i32((x + R.g.dlazdice)),y),R.Point(R.i32((x + R.g.dlazdice)),R.i32((y + R.g.dlazdice))),R.Point(x,R.i32((y + R.g.dlazdice)))]);
R.Form4.plocha.Canvas.Brush.Color = R.g.cerna;
R.Form4.plocha.Canvas.Pen.Style = R.psClear;
R.SetPolyFillMode(R.Form4.plocha.Canvas.Handle,R.WINDING);
R.StrokeAndFillPath(R.Form4.plocha.Canvas.Handle);
R.Form4.plocha.Canvas.Pen.Style = R.psSolid;
R.Form4.plocha.Canvas.PolyBezier([R.Point(x,y),R.Point(x,R.Round(R.realOp("+",y,R.realOp("*",R.g.dlazdice,R.ext("1.3"))))),R.Point(R.i32((x + R.g.dlazdice)),R.Round(R.realOp("+",y,R.realOp("*",R.g.dlazdice,R.ext("1.3"))))),R.Point(R.i32((x + R.g.dlazdice)),y)]);
R.Form4.plocha.Canvas.Pen.Color = R.g.cerna;
}
} }
}
if ((pismeno === 21)) {
if (R.BeginPath(R.Form4.plocha.Canvas.Handle)) { try {
R.Form4.plocha.Canvas.PolyBezier([R.Point(R.i32((x + R.g.dlazdice)),y),R.Point(R.Round(R.realOp("-",R.i32((x + R.g.dlazdice)),R.realOp("*",R.g.dlazdice,R.ext("1.3")))),y),R.Point(R.Round(R.realOp("-",R.i32((x + R.g.dlazdice)),R.realOp("*",R.g.dlazdice,R.ext("1.3")))),R.i32((y + R.g.dlazdice))),R.Point(R.i32((x + R.g.dlazdice)),R.i32((y + R.g.dlazdice)))]);
} finally {
if (R.EndPath(R.Form4.plocha.Canvas.Handle)) {
R.Form4.plocha.Canvas.Brush.Color = R.g.bila;
R.Form4.plocha.Canvas.Pen.Color = R.g.bila;
R.Form4.plocha.Canvas.Polygon([R.Point(x,y),R.Point(R.i32((x + R.g.dlazdice)),y),R.Point(R.i32((x + R.g.dlazdice)),R.i32((y + R.g.dlazdice))),R.Point(R.i32((x + 1)),R.i32((y + R.g.dlazdice)))]);
R.Form4.plocha.Canvas.Brush.Color = R.g.cerna;
R.Form4.plocha.Canvas.Pen.Style = R.psClear;
R.SetPolyFillMode(R.Form4.plocha.Canvas.Handle,R.WINDING);
R.StrokeAndFillPath(R.Form4.plocha.Canvas.Handle);
R.Form4.plocha.Canvas.Pen.Style = R.psSolid;
R.Form4.plocha.Canvas.PolyBezier([R.Point(R.i32((x + R.g.dlazdice)),y),R.Point(R.Round(R.realOp("-",R.i32((x + R.g.dlazdice)),R.realOp("*",R.g.dlazdice,R.ext("1.3")))),y),R.Point(R.Round(R.realOp("-",R.i32((x + R.g.dlazdice)),R.realOp("*",R.g.dlazdice,R.ext("1.3")))),R.i32((y + R.g.dlazdice))),R.Point(R.i32((x + R.g.dlazdice)),R.i32((y + R.g.dlazdice)))]);
R.Form4.plocha.Canvas.Pen.Color = R.g.cerna;
}
} }
}
if ((pismeno === 22)) {
if (R.BeginPath(R.Form4.plocha.Canvas.Handle)) { try {
R.Form4.plocha.Canvas.PolyBezier([R.Point(x,y),R.Point(R.Round(R.realOp("+",x,R.realOp("*",R.g.dlazdice,R.ext("1.3")))),y),R.Point(R.Round(R.realOp("+",x,R.realOp("*",R.g.dlazdice,R.ext("1.3")))),R.i32((y + R.g.dlazdice))),R.Point(x,R.i32((y + R.g.dlazdice)))]);
} finally {
if (R.EndPath(R.Form4.plocha.Canvas.Handle)) {
R.Form4.plocha.Canvas.Brush.Color = R.g.bila;
R.Form4.plocha.Canvas.Pen.Color = R.g.bila;
R.Form4.plocha.Canvas.Polygon([R.Point(x,y),R.Point(R.i32((x + R.g.dlazdice)),y),R.Point(R.i32((x + R.g.dlazdice)),R.i32((y + R.g.dlazdice))),R.Point(R.i32((x + 1)),R.i32((y + R.g.dlazdice)))]);
R.Form4.plocha.Canvas.Brush.Color = R.g.cerna;
R.Form4.plocha.Canvas.Pen.Style = R.psClear;
R.SetPolyFillMode(R.Form4.plocha.Canvas.Handle,R.WINDING);
R.StrokeAndFillPath(R.Form4.plocha.Canvas.Handle);
R.Form4.plocha.Canvas.Pen.Style = R.psSolid;
R.Form4.plocha.Canvas.PolyBezier([R.Point(x,y),R.Point(R.Round(R.realOp("+",x,R.realOp("*",R.g.dlazdice,R.ext("1.3")))),y),R.Point(R.Round(R.realOp("+",x,R.realOp("*",R.g.dlazdice,R.ext("1.3")))),R.i32((y + R.g.dlazdice))),R.Point(x,R.i32((y + R.g.dlazdice)))]);
R.Form4.plocha.Canvas.Pen.Color = R.g.cerna;
}
} }
}
if ((pismeno === 23)) {
if (R.BeginPath(R.Form4.plocha.Canvas.Handle)) { try {
R.Form4.plocha.Canvas.PolyBezier([R.Point(x,y),R.Point(R.i32((x + R.g.dlazdice)),R.Round(R.realOp("+",y,R.realOp("*",R.g.dlazdice,R.ext("0.33"))))),R.Point(x,R.Round(R.realOp("-",R.i32((y + R.g.dlazdice)),R.realOp("*",R.g.dlazdice,R.ext("0.33"))))),R.Point(R.i32((x + R.g.dlazdice)),R.i32((y + R.g.dlazdice)))]);
} finally {
if (R.EndPath(R.Form4.plocha.Canvas.Handle)) {
R.Form4.plocha.Canvas.Pen.Color = R.g.bila;
R.Form4.plocha.Canvas.Polygon([R.Point(x,y),R.Point(R.i32((x + R.g.dlazdice)),R.i32((y + R.g.dlazdice))),R.Point(x,R.i32((y + R.g.dlazdice)))]);
R.Form4.plocha.Canvas.Brush.Color = R.g.cerna;
R.Form4.plocha.Canvas.Pen.Style = R.psClear;
R.SetPolyFillMode(R.Form4.plocha.Canvas.Handle,R.WINDING);
R.StrokeAndFillPath(R.Form4.plocha.Canvas.Handle);
R.Form4.plocha.Canvas.Brush.Color = R.g.cerna;
R.Form4.plocha.Canvas.Pen.Style = R.psSolid;
R.Form4.plocha.Canvas.PolyBezier([R.Point(x,y),R.Point(R.i32((x + R.g.dlazdice)),R.Round(R.realOp("+",y,R.realOp("*",R.g.dlazdice,R.ext("0.33"))))),R.Point(x,R.Round(R.realOp("-",R.i32((y + R.g.dlazdice)),R.realOp("*",R.g.dlazdice,R.ext("0.33"))))),R.Point(R.i32((x + R.g.dlazdice)),R.i32((y + R.g.dlazdice)))]);
R.Form4.plocha.Canvas.Pen.Color = R.g.cerna;
}
} }
if (R.BeginPath(R.Form4.plocha.Canvas.Handle)) { try {
R.Form4.plocha.Canvas.PolyBezier([R.Point(R.Round(R.realOp("+",x,R.realOp("/",R.g.dlazdice,2))),R.Round(R.realOp("+",y,R.realOp("/",R.g.dlazdice,2)))),R.Point(R.Round(R.realOp("+",x,R.realOp("/",R.g.dlazdice,2))),R.Round(R.realOp("-",R.i32((y + R.g.dlazdice)),R.realOp("*",R.g.dlazdice,R.ext("0.33"))))),R.Point(R.Round(R.realOp("+",x,R.realOp("/",R.g.dlazdice,2))),R.Round(R.realOp("-",R.i32((y + R.g.dlazdice)),R.realOp("*",R.g.dlazdice,R.ext("0.12"))))),R.Point(R.i32((x + R.g.dlazdice)),R.i32((y + R.g.dlazdice)))]);
} finally {
if (R.EndPath(R.Form4.plocha.Canvas.Handle)) {
R.Form4.plocha.Canvas.Brush.Color = R.g.bila;
R.Form4.plocha.Canvas.Pen.Style = R.psClear;
R.SetPolyFillMode(R.Form4.plocha.Canvas.Handle,R.WINDING);
R.StrokeAndFillPath(R.Form4.plocha.Canvas.Handle);
R.Form4.plocha.Canvas.Brush.Color = R.g.cerna;
R.Form4.plocha.Canvas.Pen.Style = R.psSolid;
R.Form4.plocha.Canvas.PolyBezier([R.Point(R.Round(R.realOp("+",x,R.realOp("/",R.g.dlazdice,2))),R.Round(R.realOp("+",y,R.realOp("/",R.g.dlazdice,2)))),R.Point(R.Round(R.realOp("+",x,R.realOp("/",R.g.dlazdice,2))),R.Round(R.realOp("-",R.i32((y + R.g.dlazdice)),R.realOp("*",R.g.dlazdice,R.ext("0.33"))))),R.Point(R.Round(R.realOp("+",x,R.realOp("/",R.g.dlazdice,2))),R.Round(R.realOp("-",R.i32((y + R.g.dlazdice)),R.realOp("*",R.g.dlazdice,R.ext("0.12"))))),R.Point(R.i32((x + R.g.dlazdice)),R.i32((y + R.g.dlazdice)))]);
}
} }
}
if ((pismeno === 24)) {
if (R.BeginPath(R.Form4.plocha.Canvas.Handle)) { try {
R.Form4.plocha.Canvas.PolyBezier([R.Point(R.i32((x + R.g.dlazdice)),y),R.Point(x,R.Round(R.realOp("+",y,R.realOp("*",R.g.dlazdice,R.ext("0.33"))))),R.Point(R.i32((x + R.g.dlazdice)),R.Round(R.realOp("-",R.i32((y + R.g.dlazdice)),R.realOp("*",R.g.dlazdice,R.ext("0.33"))))),R.Point(x,R.i32((y + R.g.dlazdice)))]);
} finally {
if (R.EndPath(R.Form4.plocha.Canvas.Handle)) {
R.Form4.plocha.Canvas.Polygon([R.Point(R.i32((x + R.g.dlazdice)),y),R.Point(x,R.i32((y + R.g.dlazdice))),R.Point(R.i32((x + R.g.dlazdice)),R.i32((y + R.g.dlazdice)))]);
R.Form4.plocha.Canvas.Brush.Color = R.g.cerna;
R.Form4.plocha.Canvas.Pen.Style = R.psClear;
R.SetPolyFillMode(R.Form4.plocha.Canvas.Handle,R.WINDING);
R.StrokeAndFillPath(R.Form4.plocha.Canvas.Handle);
R.Form4.plocha.Canvas.Brush.Color = R.g.cerna;
R.Form4.plocha.Canvas.Pen.Style = R.psSolid;
R.Form4.plocha.Canvas.PolyBezier([R.Point(R.i32((x + R.g.dlazdice)),y),R.Point(x,R.Round(R.realOp("+",y,R.realOp("*",R.g.dlazdice,R.ext("0.33"))))),R.Point(R.i32((x + R.g.dlazdice)),R.Round(R.realOp("-",R.i32((y + R.g.dlazdice)),R.realOp("*",R.g.dlazdice,R.ext("0.33"))))),R.Point(x,R.i32((y + R.g.dlazdice)))]);
}
} }
if (R.BeginPath(R.Form4.plocha.Canvas.Handle)) { try {
R.Form4.plocha.Canvas.PolyBezier([R.Point(R.Round(R.realOp("+",x,R.realOp("/",R.g.dlazdice,2))),R.Round(R.realOp("+",y,R.realOp("/",R.g.dlazdice,2)))),R.Point(R.Round(R.realOp("+",x,R.realOp("/",R.g.dlazdice,2))),R.Round(R.realOp("-",R.i32((y + R.g.dlazdice)),R.realOp("*",R.g.dlazdice,R.ext("0.33"))))),R.Point(R.Round(R.realOp("+",x,R.realOp("/",R.g.dlazdice,2))),R.Round(R.realOp("-",R.i32((y + R.g.dlazdice)),R.realOp("*",R.g.dlazdice,R.ext("0.12"))))),R.Point(x,R.i32((y + R.g.dlazdice)))]);
} finally {
if (R.EndPath(R.Form4.plocha.Canvas.Handle)) {
R.Form4.plocha.Canvas.Brush.Color = R.g.bila;
R.Form4.plocha.Canvas.Pen.Style = R.psClear;
R.SetPolyFillMode(R.Form4.plocha.Canvas.Handle,R.WINDING);
R.StrokeAndFillPath(R.Form4.plocha.Canvas.Handle);
R.Form4.plocha.Canvas.Brush.Color = R.g.cerna;
R.Form4.plocha.Canvas.Pen.Style = R.psSolid;
R.Form4.plocha.Canvas.PolyBezier([R.Point(R.Round(R.realOp("+",x,R.realOp("/",R.g.dlazdice,2))),R.Round(R.realOp("+",y,R.realOp("/",R.g.dlazdice,2)))),R.Point(R.Round(R.realOp("+",x,R.realOp("/",R.g.dlazdice,2))),R.Round(R.realOp("-",R.i32((y + R.g.dlazdice)),R.realOp("*",R.g.dlazdice,R.ext("0.33"))))),R.Point(R.Round(R.realOp("+",x,R.realOp("/",R.g.dlazdice,2))),R.Round(R.realOp("-",R.i32((y + R.g.dlazdice)),R.realOp("*",R.g.dlazdice,R.ext("0.12"))))),R.Point(R.i32((x + R.g.dlazdice)),R.i32((y + R.g.dlazdice)))]);
}
} }
}
if ((pismeno === 25)) {
if (R.BeginPath(R.Form4.plocha.Canvas.Handle)) { try {
R.Form4.plocha.Canvas.PolyBezier([R.Point(x,y),R.Point(R.i32((x + R.g.dlazdice)),R.Round(R.realOp("+",y,R.realOp("*",R.g.dlazdice,R.ext("0.33"))))),R.Point(x,R.Round(R.realOp("-",R.i32((y + R.g.dlazdice)),R.realOp("*",R.g.dlazdice,R.ext("0.33"))))),R.Point(R.i32((x + R.g.dlazdice)),R.i32((y + R.g.dlazdice)))]);
} finally {
if (R.EndPath(R.Form4.plocha.Canvas.Handle)) {
R.Form4.plocha.Canvas.Pen.Color = R.g.cerna;
R.Form4.plocha.Canvas.Polygon([R.Point(R.i32((x + R.g.dlazdice)),y),R.Point(R.i32((x + R.g.dlazdice)),R.i32((y + R.g.dlazdice))),R.Point(x,y)]);
R.Form4.plocha.Canvas.Brush.Color = R.g.bila;
R.Form4.plocha.Canvas.Pen.Style = R.psClear;
R.SetPolyFillMode(R.Form4.plocha.Canvas.Handle,R.WINDING);
R.StrokeAndFillPath(R.Form4.plocha.Canvas.Handle);
R.Form4.plocha.Canvas.Pen.Style = R.psSolid;
R.Form4.plocha.Canvas.PolyBezier([R.Point(x,y),R.Point(R.i32((x + R.g.dlazdice)),R.Round(R.realOp("+",y,R.realOp("*",R.g.dlazdice,R.ext("0.33"))))),R.Point(x,R.Round(R.realOp("-",R.i32((y + R.g.dlazdice)),R.realOp("*",R.g.dlazdice,R.ext("0.33"))))),R.Point(R.i32((x + R.g.dlazdice)),R.i32((y + R.g.dlazdice)))]);
R.Form4.plocha.Canvas.Brush.Color = R.g.cerna;
}
} }
if (R.BeginPath(R.Form4.plocha.Canvas.Handle)) { try {
R.Form4.plocha.Canvas.PolyBezier([R.Point(R.Round(R.realOp("+",x,R.realOp("/",R.g.dlazdice,2))),R.Round(R.realOp("+",y,R.realOp("/",R.g.dlazdice,2)))),R.Point(R.Round(R.realOp("+",x,R.realOp("/",R.g.dlazdice,2))),R.Round(R.realOp("-",R.i32((y + R.g.dlazdice)),R.realOp("*",R.g.dlazdice,R.ext("0.33"))))),R.Point(R.Round(R.realOp("+",x,R.realOp("/",R.g.dlazdice,2))),R.Round(R.realOp("-",R.i32((y + R.g.dlazdice)),R.realOp("*",R.g.dlazdice,R.ext("0.12"))))),R.Point(R.i32((x + R.g.dlazdice)),R.i32((y + R.g.dlazdice)))]);
} finally {
if (R.EndPath(R.Form4.plocha.Canvas.Handle)) {
R.Form4.plocha.Canvas.Brush.Color = R.g.cerna;
R.Form4.plocha.Canvas.Pen.Style = R.psClear;
R.SetPolyFillMode(R.Form4.plocha.Canvas.Handle,R.WINDING);
R.StrokeAndFillPath(R.Form4.plocha.Canvas.Handle);
R.Form4.plocha.Canvas.Brush.Color = R.g.bila;
R.Form4.plocha.Canvas.Pen.Style = R.psSolid;
R.Form4.plocha.Canvas.PolyBezier([R.Point(R.Round(R.realOp("+",x,R.realOp("/",R.g.dlazdice,2))),R.Round(R.realOp("+",y,R.realOp("/",R.g.dlazdice,2)))),R.Point(R.Round(R.realOp("+",x,R.realOp("/",R.g.dlazdice,2))),R.Round(R.realOp("-",R.i32((y + R.g.dlazdice)),R.realOp("*",R.g.dlazdice,R.ext("0.33"))))),R.Point(R.Round(R.realOp("+",x,R.realOp("/",R.g.dlazdice,2))),R.Round(R.realOp("-",R.i32((y + R.g.dlazdice)),R.realOp("*",R.g.dlazdice,R.ext("0.12"))))),R.Point(R.i32((x + R.g.dlazdice)),R.i32((y + R.g.dlazdice)))]);
R.Form4.plocha.Canvas.Brush.Color = R.g.cerna;
}
} }
}
if ((pismeno === 26)) {
if (R.BeginPath(R.Form4.plocha.Canvas.Handle)) { try {
R.Form4.plocha.Canvas.PolyBezier([R.Point(R.i32((x + R.g.dlazdice)),y),R.Point(x,R.Round(R.realOp("+",y,R.realOp("*",R.g.dlazdice,R.ext("0.33"))))),R.Point(R.i32((x + R.g.dlazdice)),R.Round(R.realOp("-",R.i32((y + R.g.dlazdice)),R.realOp("*",R.g.dlazdice,R.ext("0.33"))))),R.Point(x,R.i32((y + R.g.dlazdice)))]);
} finally {
if (R.EndPath(R.Form4.plocha.Canvas.Handle)) {
R.Form4.plocha.Canvas.Polygon([R.Point(R.i32((x + R.g.dlazdice)),y),R.Point(x,R.i32((y + R.g.dlazdice))),R.Point(x,y)]);
R.Form4.plocha.Canvas.Brush.Color = R.g.bila;
R.Form4.plocha.Canvas.Pen.Style = R.psClear;
R.SetPolyFillMode(R.Form4.plocha.Canvas.Handle,R.WINDING);
R.StrokeAndFillPath(R.Form4.plocha.Canvas.Handle);
R.Form4.plocha.Canvas.Pen.Style = R.psSolid;
R.Form4.plocha.Canvas.PolyBezier([R.Point(R.i32((x + R.g.dlazdice)),y),R.Point(x,R.Round(R.realOp("+",y,R.realOp("*",R.g.dlazdice,R.ext("0.33"))))),R.Point(R.i32((x + R.g.dlazdice)),R.Round(R.realOp("-",R.i32((y + R.g.dlazdice)),R.realOp("*",R.g.dlazdice,R.ext("0.33"))))),R.Point(x,R.i32((y + R.g.dlazdice)))]);
}
} }
if (R.BeginPath(R.Form4.plocha.Canvas.Handle)) { try {
R.Form4.plocha.Canvas.PolyBezier([R.Point(R.Round(R.realOp("+",x,R.realOp("/",R.g.dlazdice,2))),R.Round(R.realOp("+",y,R.realOp("/",R.g.dlazdice,2)))),R.Point(R.Round(R.realOp("+",x,R.realOp("/",R.g.dlazdice,2))),R.Round(R.realOp("-",R.i32((y + R.g.dlazdice)),R.realOp("*",R.g.dlazdice,R.ext("0.33"))))),R.Point(R.Round(R.realOp("+",x,R.realOp("/",R.g.dlazdice,2))),R.Round(R.realOp("-",R.i32((y + R.g.dlazdice)),R.realOp("*",R.g.dlazdice,R.ext("0.12"))))),R.Point(x,R.i32((y + R.g.dlazdice)))]);
} finally {
if (R.EndPath(R.Form4.plocha.Canvas.Handle)) {
R.Form4.plocha.Canvas.Brush.Color = R.g.cerna;
R.Form4.plocha.Canvas.Pen.Style = R.psClear;
R.SetPolyFillMode(R.Form4.plocha.Canvas.Handle,R.WINDING);
R.StrokeAndFillPath(R.Form4.plocha.Canvas.Handle);
R.Form4.plocha.Canvas.Pen.Style = R.psSolid;
R.Form4.plocha.Canvas.Pen.Color = R.g.bila;
R.Form4.plocha.Canvas.MoveTo(R.Round(R.realOp("+",x,R.realOp("/",R.g.dlazdice,2))),R.Round(R.realOp("+",y,R.realOp("/",R.g.dlazdice,2))));
R.Form4.plocha.Canvas.LineTo(R.i32((x + R.g.dlazdice)),y);
R.Form4.plocha.Canvas.Pen.Color = R.g.cerna;
}
} }
}
}
};
R.Form4.Button1Click = async function(Sender) {
let i = 0;
let j = 0;
let k = 0;
let pocet = 0;
let x = 0;
let y = 0;
let koef_rad = 0;
let koef_slp = 0;
let help = 0;
let vis = R.matrix(100,100,false);
let stred = false;
{
R.g.cerna = R.Form4.Shape1.Brush.Color;
R.g.bila = R.Form4.Shape2.Brush.Color;
k = 0;
{ const limit1 = 10000; for (i = 1; i <= limit1; i++) { if ((R.g.posloupnost[Number(i)] !== 0)) { k++; } } }
{ const limit2 = 99; for (j = 0; j <= limit2; j++) { const limit3 = 99; for (i = 0; i <= limit3; i++) { vis[Number(i)][Number(j)] = false; } } }
x = R.Form4.SpinEdit2.Value;
y = R.Form4.SpinEdit3.Value;
R.g.dlazdice = R.Trunc(R.realOp("/",1200,x));
R.Form4.plocha.ClientHeight = Math.imul(R.g.dlazdice,y);
R.Form4.plocha.ClientWidth = Math.imul(R.g.dlazdice,x);
R.Form4.plocha.Canvas.Brush.Color = R.g.bila;
R.Form4.plocha.Canvas.Pen.Color = R.g.cerna;
R.Form4.plocha.Canvas.FillRect(R.Form4.plocha.ClientRect);
pocet = 1;
stred = false;
koef_slp = 0;
koef_rad = 0;
switch (R.Form4.insertionType) {
case 1: {
{ const limit4 = R.i32((y - 1)); for (j = 0; j <= limit4; j++) {
{ const limit5 = R.i32((x - 1)); for (i = 0; i <= limit5; i++) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
if ((pocet === k)) { pocet = 0; }
pocet++;
} }
} }
} break;
case 2: {
{ const limit6 = R.i32((x - 1)); for (i = 0; i <= limit6; i++) {
{ const limit7 = 0; for (j = R.i32((y - 1)); j >= limit7; j--) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
if ((pocet === k)) { pocet = 0; }
pocet++;
} }
} }
} break;
case 3: {
{ const limit8 = 0; for (j = R.i32((y - 1)); j >= limit8; j--) {
{ const limit9 = 0; for (i = R.i32((x - 1)); i >= limit9; i--) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
if ((pocet === k)) { pocet = 0; }
pocet++;
} }
} }
} break;
case 4: {
{ const limit10 = 0; for (i = R.i32((x - 1)); i >= limit10; i--) {
{ const limit11 = R.i32((y - 1)); for (j = 0; j <= limit11; j++) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
if ((pocet === k)) { pocet = 0; }
pocet++;
} }
} }
} break;
case 5: {
{ const limit12 = 0; for (j = R.i32((y - 1)); j >= limit12; j--) {
{ const limit13 = R.i32((x - 1)); for (i = 0; i <= limit13; i++) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
if ((pocet === k)) { pocet = 0; }
pocet++;
} }
} }
} break;
case 6: {
{ const limit14 = R.i32((x - 1)); for (i = 0; i <= limit14; i++) {
{ const limit15 = R.i32((y - 1)); for (j = 0; j <= limit15; j++) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
if ((pocet === k)) { pocet = 0; }
pocet++;
} }
} }
} break;
case 7: {
{ const limit16 = R.i32((y - 1)); for (j = 0; j <= limit16; j++) {
{ const limit17 = 0; for (i = R.i32((x - 1)); i >= limit17; i--) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
if ((pocet === k)) { pocet = 0; }
pocet++;
} }
} }
} break;
case 8: {
{ const limit18 = 0; for (i = R.i32((x - 1)); i >= limit18; i--) {
{ const limit19 = 0; for (j = R.i32((y - 1)); j >= limit19; j--) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
if ((pocet === k)) { pocet = 0; }
pocet++;
} }
} }
} break;
case 9: {
{ const limit20 = R.i32((y - 1)); for (j = 0; j <= limit20; j++) {
if ((R.checked(j,2,"mod") === 0)) {
{ const limit21 = R.i32((x - 1)); for (i = 0; i <= limit21; i++) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
if ((pocet === k)) { pocet = 0; }
pocet++;
} }
}
if ((R.checked(j,2,"mod") === 1)) {
{ const limit22 = 0; for (i = R.i32((x - 1)); i >= limit22; i--) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
if ((pocet === k)) { pocet = 0; }
pocet++;
} }
}
} }
} break;
case 10: {
{ const limit23 = R.i32((x - 1)); for (i = 0; i <= limit23; i++) {
if ((R.checked(i,2,"mod") === 0)) {
{ const limit24 = 0; for (j = R.i32((y - 1)); j >= limit24; j--) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
if ((pocet === k)) { pocet = 0; }
pocet++;
} }
}
if ((R.checked(i,2,"mod") === 1)) {
{ const limit25 = R.i32((y - 1)); for (j = 0; j <= limit25; j++) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
if ((pocet === k)) { pocet = 0; }
pocet++;
} }
}
} }
} break;
case 11: {
{ const limit26 = 0; for (j = R.i32((x - 1)); j >= limit26; j--) {
if ((R.checked(j,2,"mod") === 0)) {
{ const limit27 = R.i32((y - 1)); for (i = 0; i <= limit27; i++) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
if ((pocet === k)) { pocet = 0; }
pocet++;
} }
}
if ((R.checked(j,2,"mod") === 1)) {
{ const limit28 = 0; for (i = R.i32((y - 1)); i >= limit28; i--) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
if ((pocet === k)) { pocet = 0; }
pocet++;
} }
}
} }
} break;
case 12: {
{ const limit29 = 0; for (i = R.i32((x - 1)); i >= limit29; i--) {
if ((R.checked(i,2,"mod") === 0)) {
{ const limit30 = 0; for (j = R.i32((y - 1)); j >= limit30; j--) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
if ((pocet === k)) { pocet = 0; }
pocet++;
} }
}
if ((R.checked(i,2,"mod") === 1)) {
{ const limit31 = R.i32((y - 1)); for (j = 0; j <= limit31; j++) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
if ((pocet === k)) { pocet = 0; }
pocet++;
} }
}
} }
} break;
case 13: {
{ const limit32 = R.i32((y - 1)); for (j = 0; j <= limit32; j++) {
if ((R.checked(j,2,"mod") === 0)) {
{ const limit33 = 0; for (i = R.i32((x - 1)); i >= limit33; i--) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
if ((pocet === k)) { pocet = 0; }
pocet++;
} }
}
if ((R.checked(j,2,"mod") === 1)) {
{ const limit34 = R.i32((x - 1)); for (i = 0; i <= limit34; i++) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
if ((pocet === k)) { pocet = 0; }
pocet++;
} }
}
} }
} break;
case 14: {
{ const limit35 = R.i32((x - 1)); for (i = 0; i <= limit35; i++) {
if ((R.checked(i,2,"mod") === 0)) {
{ const limit36 = R.i32((y - 1)); for (j = 0; j <= limit36; j++) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
if ((pocet === k)) { pocet = 0; }
pocet++;
} }
}
if ((R.checked(i,2,"mod") === 1)) {
{ const limit37 = 0; for (j = R.i32((y - 1)); j >= limit37; j--) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
if ((pocet === k)) { pocet = 0; }
pocet++;
} }
}
} }
} break;
case 15: {
{ const limit38 = 0; for (j = R.i32((x - 1)); j >= limit38; j--) {
if ((R.checked(j,2,"mod") === 0)) {
{ const limit39 = 0; for (i = R.i32((y - 1)); i >= limit39; i--) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
if ((pocet === k)) { pocet = 0; }
pocet++;
} }
}
if ((R.checked(j,2,"mod") === 1)) {
{ const limit40 = R.i32((y - 1)); for (i = 0; i <= limit40; i++) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
if ((pocet === k)) { pocet = 0; }
pocet++;
} }
}
} }
} break;
case 16: {
{ const limit41 = 0; for (i = R.i32((x - 1)); i >= limit41; i--) {
if ((R.checked(i,2,"mod") === 0)) {
{ const limit42 = R.i32((y - 1)); for (j = 0; j <= limit42; j++) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
if ((pocet === k)) { pocet = 0; }
pocet++;
} }
}
if ((R.checked(i,2,"mod") === 1)) {
{ const limit43 = 0; for (j = R.i32((y - 1)); j >= limit43; j--) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
if ((pocet === k)) { pocet = 0; }
pocet++;
} }
}
} }
} break;
case 17: {
do { R.tick();
i = koef_slp;
{ const limit44 = koef_rad; for (j = R.i32((R.i32((y - 1)) - koef_rad)); j >= limit44; j--) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
j = koef_rad;
{ const limit45 = R.i32((R.i32((x - 1)) - koef_slp)); for (i = koef_slp; i <= limit45; i++) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
i = R.i32((R.i32((x - 1)) - koef_slp));
{ const limit46 = R.i32((R.i32((y - 1)) - koef_rad)); for (j = koef_rad; j <= limit46; j++) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
j = R.i32((R.i32((y - 1)) - koef_rad));
{ const limit47 = koef_slp; for (i = R.i32((R.i32((x - 1)) - koef_slp)); i >= limit47; i--) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
koef_slp++;
koef_rad++;
if ((((vis[Number(R.i32((R.Round(R.realOp("/",R.i32((x + 1)),2)) - 1)))][Number(R.i32((R.Round(R.realOp("/",R.i32((y + 1)),2)) - 1)))] && vis[Number(R.i32((R.Round(R.realOp("/",R.i32((x + 1)),2)) - 1)))][Number(R.i32((R.Trunc(R.realOp("/",R.i32((y + 1)),2)) - 1)))]) && vis[Number(R.i32((R.Trunc(R.realOp("/",R.i32((x + 1)),2)) - 1)))][Number(R.i32((R.Round(R.realOp("/",R.i32((y + 1)),2)) - 1)))]) && vis[Number(R.i32((R.Trunc(R.realOp("/",R.i32((x + 1)),2)) - 1)))][Number(R.i32((R.Trunc(R.realOp("/",R.i32((y + 1)),2)) - 1)))])) { stred = true; }
} while (!((stred === true)));
} break;
case 18: {
do { R.tick();
j = R.i32((R.i32((y - 1)) - koef_rad));
{ const limit48 = koef_slp; for (i = R.i32((R.i32((x - 1)) - koef_slp)); i >= limit48; i--) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
i = koef_slp;
{ const limit49 = koef_rad; for (j = R.i32((R.i32((y - 1)) - koef_rad)); j >= limit49; j--) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
j = koef_rad;
{ const limit50 = R.i32((R.i32((x - 1)) - koef_slp)); for (i = koef_slp; i <= limit50; i++) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
i = R.i32((R.i32((x - 1)) - koef_slp));
{ const limit51 = R.i32((R.i32((y - 1)) - koef_rad)); for (j = koef_rad; j <= limit51; j++) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
koef_slp++;
koef_rad++;
if ((((vis[Number(R.i32((R.Round(R.realOp("/",R.i32((x + 1)),2)) - 1)))][Number(R.i32((R.Round(R.realOp("/",R.i32((y + 1)),2)) - 1)))] && vis[Number(R.i32((R.Round(R.realOp("/",R.i32((x + 1)),2)) - 1)))][Number(R.i32((R.Trunc(R.realOp("/",R.i32((y + 1)),2)) - 1)))]) && vis[Number(R.i32((R.Trunc(R.realOp("/",R.i32((x + 1)),2)) - 1)))][Number(R.i32((R.Round(R.realOp("/",R.i32((y + 1)),2)) - 1)))]) && vis[Number(R.i32((R.Trunc(R.realOp("/",R.i32((x + 1)),2)) - 1)))][Number(R.i32((R.Trunc(R.realOp("/",R.i32((y + 1)),2)) - 1)))])) { stred = true; }
} while (!((stred === true)));
} break;
case 19: {
do { R.tick();
i = R.i32((R.i32((x - 1)) - koef_slp));
{ const limit52 = R.i32((R.i32((y - 1)) - koef_rad)); for (j = koef_rad; j <= limit52; j++) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
j = R.i32((R.i32((y - 1)) - koef_rad));
{ const limit53 = koef_slp; for (i = R.i32((R.i32((x - 1)) - koef_slp)); i >= limit53; i--) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
i = koef_slp;
{ const limit54 = koef_rad; for (j = R.i32((R.i32((y - 1)) - koef_rad)); j >= limit54; j--) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
j = koef_rad;
{ const limit55 = R.i32((R.i32((x - 1)) - koef_slp)); for (i = koef_slp; i <= limit55; i++) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
koef_slp++;
koef_rad++;
if ((((vis[Number(R.i32((R.Round(R.realOp("/",R.i32((x + 1)),2)) - 1)))][Number(R.i32((R.Round(R.realOp("/",R.i32((y + 1)),2)) - 1)))] && vis[Number(R.i32((R.Round(R.realOp("/",R.i32((x + 1)),2)) - 1)))][Number(R.i32((R.Trunc(R.realOp("/",R.i32((y + 1)),2)) - 1)))]) && vis[Number(R.i32((R.Trunc(R.realOp("/",R.i32((x + 1)),2)) - 1)))][Number(R.i32((R.Round(R.realOp("/",R.i32((y + 1)),2)) - 1)))]) && vis[Number(R.i32((R.Trunc(R.realOp("/",R.i32((x + 1)),2)) - 1)))][Number(R.i32((R.Trunc(R.realOp("/",R.i32((y + 1)),2)) - 1)))])) { stred = true; }
} while (!((stred === true)));
} break;
case 20: {
do { R.tick();
j = koef_rad;
{ const limit56 = R.i32((R.i32((x - 1)) - koef_slp)); for (i = koef_slp; i <= limit56; i++) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
i = R.i32((R.i32((x - 1)) - koef_slp));
{ const limit57 = R.i32((R.i32((y - 1)) - koef_rad)); for (j = koef_rad; j <= limit57; j++) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
j = R.i32((R.i32((y - 1)) - koef_rad));
{ const limit58 = koef_slp; for (i = R.i32((R.i32((x - 1)) - koef_slp)); i >= limit58; i--) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
i = koef_slp;
{ const limit59 = koef_rad; for (j = R.i32((R.i32((y - 1)) - koef_rad)); j >= limit59; j--) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
koef_slp++;
koef_rad++;
if ((((vis[Number(R.i32((R.Round(R.realOp("/",R.i32((x + 1)),2)) - 1)))][Number(R.i32((R.Round(R.realOp("/",R.i32((y + 1)),2)) - 1)))] && vis[Number(R.i32((R.Round(R.realOp("/",R.i32((x + 1)),2)) - 1)))][Number(R.i32((R.Trunc(R.realOp("/",R.i32((y + 1)),2)) - 1)))]) && vis[Number(R.i32((R.Trunc(R.realOp("/",R.i32((x + 1)),2)) - 1)))][Number(R.i32((R.Round(R.realOp("/",R.i32((y + 1)),2)) - 1)))]) && vis[Number(R.i32((R.Trunc(R.realOp("/",R.i32((x + 1)),2)) - 1)))][Number(R.i32((R.Trunc(R.realOp("/",R.i32((y + 1)),2)) - 1)))])) { stred = true; }
} while (!((stred === true)));
} break;
case 21: {
do { R.tick();
i = R.i32((R.i32((x - 1)) - koef_slp));
{ const limit60 = koef_rad; for (j = R.i32((R.i32((y - 1)) - koef_rad)); j >= limit60; j--) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
j = koef_rad;
{ const limit61 = koef_slp; for (i = R.i32((R.i32((x - 1)) - koef_slp)); i >= limit61; i--) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
i = koef_slp;
{ const limit62 = R.i32((R.i32((y - 1)) - koef_rad)); for (j = koef_rad; j <= limit62; j++) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
j = R.i32((R.i32((y - 1)) - koef_rad));
{ const limit63 = R.i32((R.i32((x - 1)) - koef_slp)); for (i = koef_slp; i <= limit63; i++) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
koef_slp++;
koef_rad++;
if ((((vis[Number(R.i32((R.Round(R.realOp("/",R.i32((x + 1)),2)) - 1)))][Number(R.i32((R.Round(R.realOp("/",R.i32((y + 1)),2)) - 1)))] && vis[Number(R.i32((R.Round(R.realOp("/",R.i32((x + 1)),2)) - 1)))][Number(R.i32((R.Trunc(R.realOp("/",R.i32((y + 1)),2)) - 1)))]) && vis[Number(R.i32((R.Trunc(R.realOp("/",R.i32((x + 1)),2)) - 1)))][Number(R.i32((R.Round(R.realOp("/",R.i32((y + 1)),2)) - 1)))]) && vis[Number(R.i32((R.Trunc(R.realOp("/",R.i32((x + 1)),2)) - 1)))][Number(R.i32((R.Trunc(R.realOp("/",R.i32((y + 1)),2)) - 1)))])) { stred = true; }
} while (!((stred === true)));
} break;
case 22: {
do { R.tick();
j = R.i32((R.i32((y - 1)) - koef_rad));
{ const limit64 = R.i32((R.i32((x - 1)) - koef_slp)); for (i = koef_slp; i <= limit64; i++) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
i = R.i32((R.i32((x - 1)) - koef_slp));
{ const limit65 = koef_rad; for (j = R.i32((R.i32((y - 1)) - koef_rad)); j >= limit65; j--) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
j = koef_rad;
{ const limit66 = koef_slp; for (i = R.i32((R.i32((x - 1)) - koef_slp)); i >= limit66; i--) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
i = koef_slp;
{ const limit67 = R.i32((R.i32((y - 1)) - koef_rad)); for (j = koef_rad; j <= limit67; j++) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
koef_slp++;
koef_rad++;
if ((((vis[Number(R.i32((R.Round(R.realOp("/",R.i32((x + 1)),2)) - 1)))][Number(R.i32((R.Round(R.realOp("/",R.i32((y + 1)),2)) - 1)))] && vis[Number(R.i32((R.Round(R.realOp("/",R.i32((x + 1)),2)) - 1)))][Number(R.i32((R.Trunc(R.realOp("/",R.i32((y + 1)),2)) - 1)))]) && vis[Number(R.i32((R.Trunc(R.realOp("/",R.i32((x + 1)),2)) - 1)))][Number(R.i32((R.Round(R.realOp("/",R.i32((y + 1)),2)) - 1)))]) && vis[Number(R.i32((R.Trunc(R.realOp("/",R.i32((x + 1)),2)) - 1)))][Number(R.i32((R.Trunc(R.realOp("/",R.i32((y + 1)),2)) - 1)))])) { stred = true; }
} while (!((stred === true)));
} break;
case 23: {
do { R.tick();
i = koef_slp;
{ const limit68 = R.i32((R.i32((y - 1)) - koef_rad)); for (j = koef_rad; j <= limit68; j++) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
j = R.i32((R.i32((y - 1)) - koef_rad));
{ const limit69 = R.i32((R.i32((x - 1)) - koef_slp)); for (i = koef_slp; i <= limit69; i++) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
i = R.i32((R.i32((x - 1)) - koef_slp));
{ const limit70 = koef_rad; for (j = R.i32((R.i32((y - 1)) - koef_rad)); j >= limit70; j--) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
j = koef_rad;
{ const limit71 = koef_slp; for (i = R.i32((R.i32((x - 1)) - koef_slp)); i >= limit71; i--) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
koef_slp++;
koef_rad++;
if ((((vis[Number(R.i32((R.Round(R.realOp("/",R.i32((x + 1)),2)) - 1)))][Number(R.i32((R.Round(R.realOp("/",R.i32((y + 1)),2)) - 1)))] && vis[Number(R.i32((R.Round(R.realOp("/",R.i32((x + 1)),2)) - 1)))][Number(R.i32((R.Trunc(R.realOp("/",R.i32((y + 1)),2)) - 1)))]) && vis[Number(R.i32((R.Trunc(R.realOp("/",R.i32((x + 1)),2)) - 1)))][Number(R.i32((R.Round(R.realOp("/",R.i32((y + 1)),2)) - 1)))]) && vis[Number(R.i32((R.Trunc(R.realOp("/",R.i32((x + 1)),2)) - 1)))][Number(R.i32((R.Trunc(R.realOp("/",R.i32((y + 1)),2)) - 1)))])) { stred = true; }
} while (!((stred === true)));
} break;
case 24: {
do { R.tick();
j = koef_rad;
{ const limit72 = koef_slp; for (i = R.i32((R.i32((x - 1)) - koef_slp)); i >= limit72; i--) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
i = koef_slp;
{ const limit73 = R.i32((R.i32((y - 1)) - koef_rad)); for (j = koef_rad; j <= limit73; j++) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
j = R.i32((R.i32((y - 1)) - koef_rad));
{ const limit74 = R.i32((R.i32((x - 1)) - koef_slp)); for (i = koef_slp; i <= limit74; i++) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
i = R.i32((R.i32((x - 1)) - koef_slp));
{ const limit75 = koef_rad; for (j = R.i32((R.i32((y - 1)) - koef_rad)); j >= limit75; j--) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
koef_slp++;
koef_rad++;
if ((((vis[Number(R.i32((R.Round(R.realOp("/",R.i32((x + 1)),2)) - 1)))][Number(R.i32((R.Round(R.realOp("/",R.i32((y + 1)),2)) - 1)))] && vis[Number(R.i32((R.Round(R.realOp("/",R.i32((x + 1)),2)) - 1)))][Number(R.i32((R.Trunc(R.realOp("/",R.i32((y + 1)),2)) - 1)))]) && vis[Number(R.i32((R.Trunc(R.realOp("/",R.i32((x + 1)),2)) - 1)))][Number(R.i32((R.Round(R.realOp("/",R.i32((y + 1)),2)) - 1)))]) && vis[Number(R.i32((R.Trunc(R.realOp("/",R.i32((x + 1)),2)) - 1)))][Number(R.i32((R.Trunc(R.realOp("/",R.i32((y + 1)),2)) - 1)))])) { stred = true; }
} while (!((stred === true)));
} break;
case 25: {
do { R.tick();
i = koef_slp;
{ const limit76 = koef_rad; for (j = R.i32((y - 1)); j >= limit76; j--) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
j = koef_rad;
{ const limit77 = R.i32((R.i32((x - 1)) - koef_slp)); for (i = koef_slp; i <= limit77; i++) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
i = R.i32((R.i32((x - 1)) - koef_slp));
{ const limit78 = R.i32((y - 1)); for (j = koef_rad; j <= limit78; j++) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
koef_rad++;
koef_slp++;
i = R.i32((R.i32((x - 1)) - koef_slp));
{ const limit79 = koef_rad; for (j = R.i32((y - 1)); j >= limit79; j--) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
j = koef_rad;
{ const limit80 = koef_slp; for (i = R.i32((R.i32((x - 1)) - koef_slp)); i >= limit80; i--) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
i = koef_slp;
{ const limit81 = R.i32((y - 1)); for (j = koef_rad; j <= limit81; j++) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
koef_rad++;
koef_slp++;
if ((((vis[Number(R.i32((R.Round(R.realOp("/",R.i32((x + 1)),2)) - 1)))][Number(R.i32((R.Round(R.realOp("/",R.i32((y + 1)),2)) - 1)))] && vis[Number(R.i32((R.Round(R.realOp("/",R.i32((x + 1)),2)) - 1)))][Number(R.i32((R.Trunc(R.realOp("/",R.i32((y + 1)),2)) - 1)))]) && vis[Number(R.i32((R.Trunc(R.realOp("/",R.i32((x + 1)),2)) - 1)))][Number(R.i32((R.Round(R.realOp("/",R.i32((y + 1)),2)) - 1)))]) && vis[Number(R.i32((R.Trunc(R.realOp("/",R.i32((x + 1)),2)) - 1)))][Number(R.i32((R.Trunc(R.realOp("/",R.i32((y + 1)),2)) - 1)))])) { stred = true; }
} while (!((stred === true)));
} break;
case 26: {
do { R.tick();
j = R.i32((R.i32((y - 1)) - koef_rad));
{ const limit82 = koef_slp; for (i = R.i32((x - 1)); i >= limit82; i--) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
i = koef_slp;
{ const limit83 = koef_rad; for (j = R.i32((R.i32((y - 1)) - koef_rad)); j >= limit83; j--) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
j = koef_rad;
{ const limit84 = R.i32((x - 1)); for (i = koef_slp; i <= limit84; i++) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
koef_rad++;
koef_slp++;
j = koef_rad;
{ const limit85 = koef_slp; for (i = R.i32((x - 1)); i >= limit85; i--) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
i = koef_slp;
{ const limit86 = R.i32((R.i32((y - 1)) - koef_rad)); for (j = koef_rad; j <= limit86; j++) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
j = R.i32((R.i32((y - 1)) - koef_rad));
{ const limit87 = R.i32((x - 1)); for (i = koef_slp; i <= limit87; i++) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
koef_rad++;
koef_slp++;
if ((((vis[Number(R.i32((R.Round(R.realOp("/",R.i32((x + 1)),2)) - 1)))][Number(R.i32((R.Round(R.realOp("/",R.i32((y + 1)),2)) - 1)))] && vis[Number(R.i32((R.Round(R.realOp("/",R.i32((x + 1)),2)) - 1)))][Number(R.i32((R.Trunc(R.realOp("/",R.i32((y + 1)),2)) - 1)))]) && vis[Number(R.i32((R.Trunc(R.realOp("/",R.i32((x + 1)),2)) - 1)))][Number(R.i32((R.Round(R.realOp("/",R.i32((y + 1)),2)) - 1)))]) && vis[Number(R.i32((R.Trunc(R.realOp("/",R.i32((x + 1)),2)) - 1)))][Number(R.i32((R.Trunc(R.realOp("/",R.i32((y + 1)),2)) - 1)))])) { stred = true; }
} while (!((stred === true)));
} break;
case 27: {
do { R.tick();
i = R.i32((R.i32((x - 1)) - koef_slp));
{ const limit88 = R.i32((R.i32((y - 1)) - koef_rad)); for (j = 0; j <= limit88; j++) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
j = R.i32((R.i32((y - 1)) - koef_rad));
{ const limit89 = koef_slp; for (i = R.i32((R.i32((x - 1)) - koef_slp)); i >= limit89; i--) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
i = koef_slp;
{ const limit90 = 0; for (j = R.i32((R.i32((y - 1)) - koef_rad)); j >= limit90; j--) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
koef_rad++;
koef_slp++;
i = koef_slp;
{ const limit91 = R.i32((R.i32((y - 1)) - koef_rad)); for (j = 0; j <= limit91; j++) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
j = R.i32((R.i32((y - 1)) - koef_rad));
{ const limit92 = R.i32((R.i32((x - 1)) - koef_slp)); for (i = koef_slp; i <= limit92; i++) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
i = R.i32((R.i32((x - 1)) - koef_slp));
{ const limit93 = 0; for (j = R.i32((R.i32((y - 1)) - koef_rad)); j >= limit93; j--) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
koef_rad++;
koef_slp++;
if ((((vis[Number(R.i32((R.Round(R.realOp("/",R.i32((x + 1)),2)) - 1)))][Number(R.i32((R.Round(R.realOp("/",R.i32((y + 1)),2)) - 1)))] && vis[Number(R.i32((R.Round(R.realOp("/",R.i32((x + 1)),2)) - 1)))][Number(R.i32((R.Trunc(R.realOp("/",R.i32((y + 1)),2)) - 1)))]) && vis[Number(R.i32((R.Trunc(R.realOp("/",R.i32((x + 1)),2)) - 1)))][Number(R.i32((R.Round(R.realOp("/",R.i32((y + 1)),2)) - 1)))]) && vis[Number(R.i32((R.Trunc(R.realOp("/",R.i32((x + 1)),2)) - 1)))][Number(R.i32((R.Trunc(R.realOp("/",R.i32((y + 1)),2)) - 1)))])) { stred = true; }
} while (!((stred === true)));
} break;
case 28: {
do { R.tick();
j = koef_rad;
{ const limit94 = R.i32((R.i32((x - 1)) - koef_slp)); for (i = 0; i <= limit94; i++) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
i = R.i32((R.i32((x - 1)) - koef_slp));
{ const limit95 = R.i32((R.i32((y - 1)) - koef_rad)); for (j = koef_rad; j <= limit95; j++) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
j = R.i32((R.i32((y - 1)) - koef_rad));
{ const limit96 = 0; for (i = R.i32((R.i32((x - 1)) - koef_slp)); i >= limit96; i--) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
koef_rad++;
koef_slp++;
j = R.i32((R.i32((y - 1)) - koef_rad));
{ const limit97 = R.i32((R.i32((x - 1)) - koef_slp)); for (i = 0; i <= limit97; i++) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
i = R.i32((R.i32((x - 1)) - koef_slp));
{ const limit98 = koef_rad; for (j = R.i32((R.i32((y - 1)) - koef_rad)); j >= limit98; j--) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
j = koef_rad;
{ const limit99 = 0; for (i = R.i32((R.i32((x - 1)) - koef_slp)); i >= limit99; i--) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
koef_rad++;
koef_slp++;
if ((((vis[Number(R.i32((R.Round(R.realOp("/",R.i32((x + 1)),2)) - 1)))][Number(R.i32((R.Round(R.realOp("/",R.i32((y + 1)),2)) - 1)))] && vis[Number(R.i32((R.Round(R.realOp("/",R.i32((x + 1)),2)) - 1)))][Number(R.i32((R.Trunc(R.realOp("/",R.i32((y + 1)),2)) - 1)))]) && vis[Number(R.i32((R.Trunc(R.realOp("/",R.i32((x + 1)),2)) - 1)))][Number(R.i32((R.Round(R.realOp("/",R.i32((y + 1)),2)) - 1)))]) && vis[Number(R.i32((R.Trunc(R.realOp("/",R.i32((x + 1)),2)) - 1)))][Number(R.i32((R.Trunc(R.realOp("/",R.i32((y + 1)),2)) - 1)))])) { stred = true; }
} while (!((stred === true)));
} break;
case 29: {
do { R.tick();
i = R.i32((R.i32((x - 1)) - koef_slp));
{ const limit100 = koef_rad; for (j = R.i32((y - 1)); j >= limit100; j--) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
j = koef_rad;
{ const limit101 = koef_slp; for (i = R.i32((R.i32((x - 1)) - koef_slp)); i >= limit101; i--) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
i = koef_slp;
{ const limit102 = R.i32((y - 1)); for (j = koef_rad; j <= limit102; j++) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
koef_rad++;
koef_slp++;
i = koef_slp;
{ const limit103 = koef_rad; for (j = R.i32((y - 1)); j >= limit103; j--) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
j = koef_rad;
{ const limit104 = R.i32((R.i32((x - 1)) - koef_slp)); for (i = koef_slp; i <= limit104; i++) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
i = R.i32((R.i32((x - 1)) - koef_slp));
{ const limit105 = R.i32((y - 1)); for (j = koef_rad; j <= limit105; j++) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
koef_rad++;
koef_slp++;
if ((((vis[Number(R.i32((R.Round(R.realOp("/",R.i32((x + 1)),2)) - 1)))][Number(R.i32((R.Round(R.realOp("/",R.i32((y + 1)),2)) - 1)))] && vis[Number(R.i32((R.Round(R.realOp("/",R.i32((x + 1)),2)) - 1)))][Number(R.i32((R.Trunc(R.realOp("/",R.i32((y + 1)),2)) - 1)))]) && vis[Number(R.i32((R.Trunc(R.realOp("/",R.i32((x + 1)),2)) - 1)))][Number(R.i32((R.Round(R.realOp("/",R.i32((y + 1)),2)) - 1)))]) && vis[Number(R.i32((R.Trunc(R.realOp("/",R.i32((x + 1)),2)) - 1)))][Number(R.i32((R.Trunc(R.realOp("/",R.i32((y + 1)),2)) - 1)))])) { stred = true; }
} while (!((stred === true)));
} break;
case 30: {
do { R.tick();
j = R.i32((R.i32((y - 1)) - koef_rad));
{ const limit106 = R.i32((R.i32((x - 1)) - koef_slp)); for (i = 0; i <= limit106; i++) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
i = R.i32((R.i32((x - 1)) - koef_slp));
{ const limit107 = koef_rad; for (j = R.i32((R.i32((y - 1)) - koef_rad)); j >= limit107; j--) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
j = koef_rad;
{ const limit108 = 0; for (i = R.i32((R.i32((x - 1)) - koef_slp)); i >= limit108; i--) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
koef_rad++;
koef_slp++;
j = koef_rad;
{ const limit109 = R.i32((R.i32((x - 1)) - koef_slp)); for (i = 0; i <= limit109; i++) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
i = R.i32((R.i32((x - 1)) - koef_slp));
{ const limit110 = R.i32((R.i32((y - 1)) - koef_rad)); for (j = koef_rad; j <= limit110; j++) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
j = R.i32((R.i32((y - 1)) - koef_rad));
{ const limit111 = 0; for (i = R.i32((R.i32((x - 1)) - koef_slp)); i >= limit111; i--) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
koef_rad++;
koef_slp++;
if ((((vis[Number(R.i32((R.Round(R.realOp("/",R.i32((x + 1)),2)) - 1)))][Number(R.i32((R.Round(R.realOp("/",R.i32((y + 1)),2)) - 1)))] && vis[Number(R.i32((R.Round(R.realOp("/",R.i32((x + 1)),2)) - 1)))][Number(R.i32((R.Trunc(R.realOp("/",R.i32((y + 1)),2)) - 1)))]) && vis[Number(R.i32((R.Trunc(R.realOp("/",R.i32((x + 1)),2)) - 1)))][Number(R.i32((R.Round(R.realOp("/",R.i32((y + 1)),2)) - 1)))]) && vis[Number(R.i32((R.Trunc(R.realOp("/",R.i32((x + 1)),2)) - 1)))][Number(R.i32((R.Trunc(R.realOp("/",R.i32((y + 1)),2)) - 1)))])) { stred = true; }
} while (!((stred === true)));
} break;
case 31: {
do { R.tick();
i = koef_slp;
{ const limit112 = R.i32((R.i32((y - 1)) - koef_rad)); for (j = 0; j <= limit112; j++) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
j = R.i32((R.i32((y - 1)) - koef_rad));
{ const limit113 = R.i32((R.i32((x - 1)) - koef_slp)); for (i = koef_slp; i <= limit113; i++) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
i = R.i32((R.i32((x - 1)) - koef_slp));
{ const limit114 = 0; for (j = R.i32((R.i32((y - 1)) - koef_rad)); j >= limit114; j--) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
koef_rad++;
koef_slp++;
i = R.i32((R.i32((x - 1)) - koef_slp));
{ const limit115 = R.i32((R.i32((y - 1)) - koef_rad)); for (j = 0; j <= limit115; j++) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
j = R.i32((R.i32((y - 1)) - koef_rad));
{ const limit116 = koef_slp; for (i = R.i32((R.i32((x - 1)) - koef_slp)); i >= limit116; i--) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
i = koef_slp;
{ const limit117 = 0; for (j = R.i32((R.i32((y - 1)) - koef_rad)); j >= limit117; j--) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
koef_rad++;
koef_slp++;
if ((((vis[Number(R.i32((R.Round(R.realOp("/",R.i32((x + 1)),2)) - 1)))][Number(R.i32((R.Round(R.realOp("/",R.i32((y + 1)),2)) - 1)))] && vis[Number(R.i32((R.Round(R.realOp("/",R.i32((x + 1)),2)) - 1)))][Number(R.i32((R.Trunc(R.realOp("/",R.i32((y + 1)),2)) - 1)))]) && vis[Number(R.i32((R.Trunc(R.realOp("/",R.i32((x + 1)),2)) - 1)))][Number(R.i32((R.Round(R.realOp("/",R.i32((y + 1)),2)) - 1)))]) && vis[Number(R.i32((R.Trunc(R.realOp("/",R.i32((x + 1)),2)) - 1)))][Number(R.i32((R.Trunc(R.realOp("/",R.i32((y + 1)),2)) - 1)))])) { stred = true; }
} while (!((stred === true)));
} break;
case 32: {
do { R.tick();
j = koef_rad;
{ const limit118 = koef_slp; for (i = R.i32((x - 1)); i >= limit118; i--) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
i = koef_slp;
{ const limit119 = R.i32((R.i32((y - 1)) - koef_rad)); for (j = koef_rad; j <= limit119; j++) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
j = R.i32((R.i32((y - 1)) - koef_rad));
{ const limit120 = R.i32((x - 1)); for (i = koef_slp; i <= limit120; i++) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
koef_rad++;
koef_slp++;
j = R.i32((R.i32((y - 1)) - koef_rad));
{ const limit121 = koef_slp; for (i = R.i32((x - 1)); i >= limit121; i--) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
i = koef_slp;
{ const limit122 = koef_rad; for (j = R.i32((R.i32((y - 1)) - koef_rad)); j >= limit122; j--) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
j = koef_rad;
{ const limit123 = R.i32((x - 1)); for (i = koef_slp; i <= limit123; i++) {
if ((vis[Number(i)][Number(j)] === false)) {
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
vis[Number(i)][Number(j)] = true;
if ((pocet === k)) { pocet = 0; }
pocet++;
}
} }
koef_rad++;
koef_slp++;
if ((((vis[Number(R.i32((R.Round(R.realOp("/",R.i32((x + 1)),2)) - 1)))][Number(R.i32((R.Round(R.realOp("/",R.i32((y + 1)),2)) - 1)))] && vis[Number(R.i32((R.Round(R.realOp("/",R.i32((x + 1)),2)) - 1)))][Number(R.i32((R.Trunc(R.realOp("/",R.i32((y + 1)),2)) - 1)))]) && vis[Number(R.i32((R.Trunc(R.realOp("/",R.i32((x + 1)),2)) - 1)))][Number(R.i32((R.Round(R.realOp("/",R.i32((y + 1)),2)) - 1)))]) && vis[Number(R.i32((R.Trunc(R.realOp("/",R.i32((x + 1)),2)) - 1)))][Number(R.i32((R.Trunc(R.realOp("/",R.i32((y + 1)),2)) - 1)))])) { stred = true; }
} while (!((stred === true)));
} break;
case 33: {
i = 0;
j = R.i32((y - 1));
do { R.tick();
do { R.tick();
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
if ((pocet === k)) { pocet = 0; }
pocet++;
i--;
j--;
} while (!((i === -(1))));
i++;
if ((j !== -(1))) {
do { R.tick();
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
if ((pocet === k)) { pocet = 0; }
pocet++;
i++;
j++;
} while (!((j === y)));
j--;
}
} while (!((((i === x) && (R.checked(x,2,"mod") === 0)) || (j === -(1)))));
if ((R.checked(x,2,"mod") === 0)) {
i = R.i32((x - 1));
j = R.i32((y - 2));
do { R.tick();
do { R.tick();
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
if ((pocet === k)) { pocet = 0; }
pocet++;
i--;
j--;
} while (!((j === -(1))));
i = R.i32((i + 2));
j++;
if (((j !== 0) || (i !== x))) {
do { R.tick();
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
if ((pocet === k)) { pocet = 0; }
pocet++;
i++;
j++;
} while (!((i === x)));
i--;
j = R.i32((j - 2));
}
} while (!(((i === x) && (j === 0))));
} else {
i = 1;
j = 0;
do { R.tick();
do { R.tick();
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
if ((pocet === k)) { pocet = 0; }
pocet++;
i++;
j++;
} while (!((i === x)));
j = R.i32((j - 2));
i--;
do { R.tick();
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
if ((pocet === k)) { pocet = 0; }
pocet++;
i--;
j--;
} while (!((j === -(1))));
j++;
i = R.i32((i + 2));
} while (!(((i === x) && (j === 0))));
}
} break;
case 34: {
i = R.i32((x - 1));
j = R.i32((y - 1));
do { R.tick();
do { R.tick();
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
if ((pocet === k)) { pocet = 0; }
pocet++;
i--;
j++;
} while (!((j === y)));
j--;
if ((i !== -(1))) {
do { R.tick();
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
if ((pocet === k)) { pocet = 0; }
pocet++;
i++;
j--;
} while (!((i === x)));
i--;
}
} while (!((((j === -(1)) && (R.checked(x,2,"mod") === 0)) || (i === -(1)))));
if ((R.checked(x,2,"mod") === 0)) {
i = R.i32((x - 2));
j = 0;
do { R.tick();
do { R.tick();
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
if ((pocet === k)) { pocet = 0; }
pocet++;
i--;
j++;
} while (!((i === -(1))));
j = R.i32((j - 2));
i++;
if (((i !== 0) || (j !== -(1)))) {
do { R.tick();
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
if ((pocet === k)) { pocet = 0; }
pocet++;
i++;
j--;
} while (!((j === -(1))));
j++;
i = R.i32((i - 2));
}
} while (!(((i === 0) && (j === -(1)))));
} else {
i = 0;
j = R.i32((y - 2));
do { R.tick();
do { R.tick();
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
if ((pocet === k)) { pocet = 0; }
pocet++;
i++;
j--;
} while (!((j === -(1))));
i = R.i32((i - 2));
j++;
do { R.tick();
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
if ((pocet === k)) { pocet = 0; }
pocet++;
i--;
j++;
} while (!((i === -(1))));
i++;
j = R.i32((j - 2));
} while (!(((i === 0) && (j === -(1)))));
}
} break;
case 35: {
i = R.i32((x - 1));
j = 0;
do { R.tick();
do { R.tick();
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
if ((pocet === k)) { pocet = 0; }
pocet++;
i++;
j++;
} while (!((i === x)));
i--;
if ((j !== y)) {
do { R.tick();
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
if ((pocet === k)) { pocet = 0; }
pocet++;
i--;
j--;
} while (!((j === -(1))));
j++;
}
} while (!((((i === -(1)) && (R.checked(x,2,"mod") === 0)) || (j === y))));
if ((R.checked(x,2,"mod") === 0)) {
i = 0;
j = 1;
do { R.tick();
do { R.tick();
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
if ((pocet === k)) { pocet = 0; }
pocet++;
i++;
j++;
} while (!((j === y)));
i = R.i32((i - 2));
j--;
if (((i !== -(1)) || (j !== R.i32((y - 1))))) {
do { R.tick();
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
if ((pocet === k)) { pocet = 0; }
pocet++;
i--;
j--;
} while (!((i === -(1))));
i++;
j = R.i32((j + 2));
}
} while (!(((i === -(1)) && (j === R.i32((y - 1))))));
} else {
i = R.i32((x - 2));
j = R.i32((y - 1));
do { R.tick();
do { R.tick();
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
if ((pocet === k)) { pocet = 0; }
pocet++;
i--;
j--;
} while (!((i === -(1))));
j = R.i32((j + 2));
i++;
do { R.tick();
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
if ((pocet === k)) { pocet = 0; }
pocet++;
i++;
j++;
} while (!((j === y)));
j--;
i = R.i32((i - 2));
} while (!(((i === -(1)) && (j === R.i32((y - 1))))));
}
} break;
case 36: {
i = 0;
j = 0;
do { R.tick();
do { R.tick();
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
if ((pocet === k)) { pocet = 0; }
pocet++;
i++;
j--;
} while (!((j === -(1))));
j++;
if ((i !== x)) {
do { R.tick();
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
if ((pocet === k)) { pocet = 0; }
pocet++;
i--;
j++;
} while (!((i === -(1))));
i++;
}
} while (!((((j === y) && (R.checked(x,2,"mod") === 0)) || (i === x))));
if ((R.checked(x,2,"mod") === 0)) {
i = 1;
j = R.i32((y - 1));
do { R.tick();
do { R.tick();
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
if ((pocet === k)) { pocet = 0; }
pocet++;
i++;
j--;
} while (!((i === x)));
j = R.i32((j + 2));
i--;
if (((i !== R.i32((x - 1))) || (j !== y))) {
do { R.tick();
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
if ((pocet === k)) { pocet = 0; }
pocet++;
i--;
j++;
} while (!((j === y)));
j--;
i = R.i32((i + 2));
}
} while (!(((i === R.i32((x - 1))) && (j === y))));
} else {
i = R.i32((x - 1));
j = 1;
do { R.tick();
do { R.tick();
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
if ((pocet === k)) { pocet = 0; }
pocet++;
i--;
j++;
} while (!((j === y)));
i = R.i32((i + 2));
j--;
do { R.tick();
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
if ((pocet === k)) { pocet = 0; }
pocet++;
i++;
j--;
} while (!((i === x)));
i--;
j = R.i32((j + 2));
} while (!(((i === R.i32((x - 1))) && (j === y))));
}
} break;
case 37: {
i = R.i32((x - 1));
j = R.i32((y - 1));
do { R.tick();
do { R.tick();
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
if ((pocet === k)) { pocet = 0; }
pocet++;
i++;
j--;
} while (!((i === x)));
i--;
if ((j !== -(1))) {
do { R.tick();
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
if ((pocet === k)) { pocet = 0; }
pocet++;
i--;
j++;
} while (!((j === y)));
j--;
}
} while (!((((i === -(1)) && (R.checked(x,2,"mod") === 0)) || (j === -(1)))));
if ((R.checked(x,2,"mod") === 0)) {
i = 0;
j = R.i32((y - 2));
do { R.tick();
do { R.tick();
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
if ((pocet === k)) { pocet = 0; }
pocet++;
i++;
j--;
} while (!((j === -(1))));
i = R.i32((i - 2));
j++;
if (((j !== 0) || (i !== -(1)))) {
do { R.tick();
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
if ((pocet === k)) { pocet = 0; }
pocet++;
i--;
j++;
} while (!((i === -(1))));
i++;
j = R.i32((j - 2));
}
} while (!(((j === 0) && (i === -(1)))));
} else {
i = R.i32((x - 2));
j = 0;
do { R.tick();
do { R.tick();
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
if ((pocet === k)) { pocet = 0; }
pocet++;
i--;
j++;
} while (!((i === -(1))));
j = R.i32((j - 2));
i++;
do { R.tick();
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
if ((pocet === k)) { pocet = 0; }
pocet++;
i++;
j--;
} while (!((j === -(1))));
j++;
i = R.i32((i - 2));
} while (!(((i === -(1)) && (j === 0))));
}
} break;
case 38: {
i = R.i32((x - 1));
j = 0;
do { R.tick();
do { R.tick();
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
if ((pocet === k)) { pocet = 0; }
pocet++;
i--;
j--;
} while (!((j === -(1))));
j++;
if ((i !== -(1))) {
do { R.tick();
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
if ((pocet === k)) { pocet = 0; }
pocet++;
i++;
j++;
} while (!((i === x)));
i--;
}
} while (!((((j === y) && (R.checked(x,2,"mod") === 0)) || (i === -(1)))));
if ((R.checked(x,2,"mod") === 0)) {
i = R.i32((x - 2));
j = R.i32((y - 1));
do { R.tick();
do { R.tick();
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
if ((pocet === k)) { pocet = 0; }
pocet++;
i--;
j--;
} while (!((i === -(1))));
j = R.i32((j + 2));
i++;
if (((i !== 0) || (j !== y))) {
do { R.tick();
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
if ((pocet === k)) { pocet = 0; }
pocet++;
i++;
j++;
} while (!((j === y)));
j--;
i = R.i32((i - 2));
}
} while (!(((i === 0) && (j === y))));
} else {
i = 0;
j = 1;
do { R.tick();
do { R.tick();
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
if ((pocet === k)) { pocet = 0; }
pocet++;
i++;
j++;
} while (!((j === y)));
i = R.i32((i - 2));
j--;
do { R.tick();
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
if ((pocet === k)) { pocet = 0; }
pocet++;
i--;
j--;
} while (!((i === -(1))));
i++;
j = R.i32((j + 2));
} while (!(((i === 0) && (j === y))));
}
} break;
case 39: {
i = 0;
j = 0;
do { R.tick();
do { R.tick();
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
if ((pocet === k)) { pocet = 0; }
pocet++;
i--;
j++;
} while (!((i === -(1))));
i++;
if ((j !== y)) {
do { R.tick();
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
if ((pocet === k)) { pocet = 0; }
pocet++;
i++;
j--;
} while (!((j === -(1))));
j++;
}
} while (!((((i === x) && (R.checked(x,2,"mod") === 0)) || (j === y))));
if ((R.checked(x,2,"mod") === 0)) {
i = R.i32((x - 1));
j = 1;
do { R.tick();
do { R.tick();
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
if ((pocet === k)) { pocet = 0; }
pocet++;
i--;
j++;
} while (!((j === y)));
i = R.i32((i + 2));
j--;
if (((i !== x) || (j !== R.i32((y - 1))))) {
do { R.tick();
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
if ((pocet === k)) { pocet = 0; }
pocet++;
i++;
j--;
} while (!((i === x)));
i--;
j = R.i32((j + 2));
}
} while (!(((i === x) && (j === R.i32((y - 1))))));
} else {
i = 1;
j = R.i32((y - 1));
do { R.tick();
do { R.tick();
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
if ((pocet === k)) { pocet = 0; }
pocet++;
i++;
j--;
} while (!((i === x)));
j = R.i32((j + 2));
i--;
do { R.tick();
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
if ((pocet === k)) { pocet = 0; }
pocet++;
i--;
j++;
} while (!((j === y)));
j--;
i = R.i32((i + 2));
} while (!(((i === x) && (j === R.i32((y - 1))))));
}
} break;
case 40: {
i = 0;
j = R.i32((y - 1));
do { R.tick();
do { R.tick();
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
if ((pocet === k)) { pocet = 0; }
pocet++;
i++;
j++;
} while (!((j === y)));
j--;
if ((i !== x)) {
do { R.tick();
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
if ((pocet === k)) { pocet = 0; }
pocet++;
i--;
j--;
} while (!((i === -(1))));
i++;
}
} while (!((((j === -(1)) && (R.checked(x,2,"mod") === 0)) || (i === x))));
if ((R.checked(x,2,"mod") === 0)) {
i = 1;
j = 0;
do { R.tick();
do { R.tick();
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
if ((pocet === k)) { pocet = 0; }
pocet++;
i++;
j++;
} while (!((i === x)));
j = R.i32((j - 2));
i--;
if (((i !== R.i32((x - 1))) || (j !== -(1)))) {
do { R.tick();
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
if ((pocet === k)) { pocet = 0; }
pocet++;
i--;
j--;
} while (!((j === -(1))));
j++;
i = R.i32((i + 2));
}
} while (!(((i === R.i32((x - 1))) && (j === -(1)))));
} else {
i = R.i32((x - 1));
j = R.i32((y - 2));
do { R.tick();
do { R.tick();
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
if ((pocet === k)) { pocet = 0; }
pocet++;
i--;
j--;
} while (!((j === -(1))));
i = R.i32((i + 2));
j++;
do { R.tick();
R.g.matice[Number(i)][Number(j)] = R.g.posloupnost[Number(pocet)];
if ((pocet === k)) { pocet = 0; }
pocet++;
i++;
j++;
} while (!((i === x)));
i--;
j = R.i32((j - 2));
} while (!(((i === R.i32((x - 1))) && (j === -(1)))));
}
} break;
}
{ const limit124 = R.i32((y - 1)); for (j = 0; j <= limit124; j++) {
{ const limit125 = R.i32((x - 1)); for (i = 0; i <= limit125; i++) {
(await R.kresli_pismeno(Math.imul(R.g.dlazdice,i),Math.imul(R.g.dlazdice,j),R.g.matice[Number(i)][Number(j)]));
} }
} }
(await R.Form4.plocha.Picture.SaveToFile((R.g.workDir + "files\\zaloha.bmp")));
R.Form4.nahled.Picture.LoadFromFile((R.g.workDir + "files\\zaloha.bmp"));
R.Form4.fileSavePic.Enabled = true;
}
};
R.Form4.Shape1MouseDown = async function(Sender,Button,Shift,X,Y) {
{
if ((Button === R.mbLeft)) {
if ((R.g.fc === 16)) { R.g.fc = 0; }
R.g.fc++;
}
if ((Button === R.mbRight)) {
if ((R.g.fc === 1)) { R.g.fc = 17; }
R.g.fc--;
}
if ((R.g.fc === 1)) { R.Form4.Shape1.Brush.Color = 0x000000; }
if ((R.g.fc === 2)) { R.Form4.Shape1.Brush.Color = R.clMaroon; }
if ((R.g.fc === 3)) { R.Form4.Shape1.Brush.Color = R.clGreen; }
if ((R.g.fc === 4)) { R.Form4.Shape1.Brush.Color = R.clOlive; }
if ((R.g.fc === 5)) { R.Form4.Shape1.Brush.Color = R.clMaroon; }
if ((R.g.fc === 6)) { R.Form4.Shape1.Brush.Color = R.clNavy; }
if ((R.g.fc === 7)) { R.Form4.Shape1.Brush.Color = R.clPurple; }
if ((R.g.fc === 8)) { R.Form4.Shape1.Brush.Color = R.clTeal; }
if ((R.g.fc === 9)) { R.Form4.Shape1.Brush.Color = R.clGray; }
if ((R.g.fc === 10)) { R.Form4.Shape1.Brush.Color = R.clSilver; }
if ((R.g.fc === 11)) { R.Form4.Shape1.Brush.Color = R.clRed; }
if ((R.g.fc === 12)) { R.Form4.Shape1.Brush.Color = R.clLime; }
if ((R.g.fc === 13)) { R.Form4.Shape1.Brush.Color = R.clYellow; }
if ((R.g.fc === 14)) { R.Form4.Shape1.Brush.Color = R.clBlue; }
if ((R.g.fc === 15)) { R.Form4.Shape1.Brush.Color = R.clFuchsia; }
if ((R.g.fc === 16)) { R.Form4.Shape1.Brush.Color = 0xfffffe; }
}
};
R.Form4.Shape2MouseDown = async function(Sender,Button,Shift,X,Y) {
{
if ((Button === R.mbLeft)) {
if ((R.g.bc === 16)) { R.g.bc = 0; }
R.g.bc++;
}
if ((Button === R.mbRight)) {
if ((R.g.bc === 1)) { R.g.bc = 17; }
R.g.bc--;
}
if ((R.g.bc === 1)) { R.Form4.Shape2.Brush.Color = 0x000000; }
if ((R.g.bc === 2)) { R.Form4.Shape2.Brush.Color = R.clMaroon; }
if ((R.g.bc === 3)) { R.Form4.Shape2.Brush.Color = R.clGreen; }
if ((R.g.bc === 4)) { R.Form4.Shape2.Brush.Color = R.clOlive; }
if ((R.g.bc === 5)) { R.Form4.Shape2.Brush.Color = R.clMaroon; }
if ((R.g.bc === 6)) { R.Form4.Shape2.Brush.Color = R.clNavy; }
if ((R.g.bc === 7)) { R.Form4.Shape2.Brush.Color = R.clPurple; }
if ((R.g.bc === 8)) { R.Form4.Shape2.Brush.Color = R.clTeal; }
if ((R.g.bc === 9)) { R.Form4.Shape2.Brush.Color = R.clGray; }
if ((R.g.bc === 10)) { R.Form4.Shape2.Brush.Color = R.clSilver; }
if ((R.g.bc === 11)) { R.Form4.Shape2.Brush.Color = R.clRed; }
if ((R.g.bc === 12)) { R.Form4.Shape2.Brush.Color = R.clLime; }
if ((R.g.bc === 13)) { R.Form4.Shape2.Brush.Color = R.clYellow; }
if ((R.g.bc === 14)) { R.Form4.Shape2.Brush.Color = R.clBlue; }
if ((R.g.bc === 15)) { R.Form4.Shape2.Brush.Color = R.clFuchsia; }
if ((R.g.bc === 16)) { R.Form4.Shape2.Brush.Color = 0xfffffe; }
}
};
R.Form4.SpinEdit2Change = async function(Sender) {
{
R.Form4.SpinEdit3.Value = R.Form4.SpinEdit2.Value;
}
};
R.Form4.helpGuideClick = async function(Sender) {
{
R.Form3.Visible = true;
R.Form3.krok = 0;
R.Form4.abeceda_list.ItemIndex = -(1);
(await R.Form4.abeceda_listClick(R.Form4.abeceda_list));
R.Form4.list_posloupnost.Enabled = false;
}
};
R.Form4.fileSaveProjClick = async function(Sender) {
let i = 0;
{
R.Form4.SaveDialog1.DefaultExt = "cmp";
R.Form4.SaveDialog1.Filter = "Font files (*.cmp)|*.CMP";
R.Form4.Memo.Clear();
R.Form4.Memo.Lines.Add(R.IntToStr(R.Form4.abeceda_list.ItemIndex));
R.Form4.Memo.Lines.Add(R.IntToStr(R.Form4.list_posloupnost.ItemIndex));
R.Form4.Memo.Lines.Add(R.IntToStr(R.Form4.a0_list.ItemIndex));
R.Form4.Memo.Lines.Add(R.IntToStr(R.Form4.SpinEdit1.Value));
R.Form4.Memo.Lines.Add(R.IntToStr(R.Form4.uvod_list.ItemIndex));
R.Form4.Memo.Lines.Add(R.IntToStr(R.Form4.SpinEdit2.Value));
R.Form4.Memo.Lines.Add(R.IntToStr(R.Form4.Shape1.Brush.Color));
R.Form4.Memo.Lines.Add(R.IntToStr(R.Form4.Shape2.Brush.Color));
R.Form4.Memo.Lines.Add(R.IntToStr(R.Form4.insertionType));
R.Form4.Memo.Lines.Add(R.IntToStr(R.g.pocet_znaku));
{ const limit1 = R.i32((R.g.pocet_znaku - 1)); for (i = 0; i <= limit1; i++) { R.Form4.Memo.Lines.Add(R.Form4.uvod_list.Items[Number(i)]); } }
{ const limit2 = R.i32((R.g.pocet_znaku - 1)); for (i = 0; i <= limit2; i++) { R.Form4.Memo.Lines.Add(R.Form4.a0_list.Items[Number(i)]); } }
if ((R.Form4.abeceda_list.ItemIndex === 2)) {
{ const limit3 = R.g.pocet_znaku; for (i = 1; i <= limit3; i++) { R.Form4.Memo.Lines.Add(R.IntToStr(R.Form6.abc[Number(i)])); } }
}
if ((await R.Form4.SaveDialog1.Execute())) {
(await R.Form4.Memo.Lines.SaveToFile(R.Form4.SaveDialog1.FileName));
}
}
};
R.Form4.fileSavePicClick = async function(Sender) {
let jmeno = "";
let ulozit = false;
{
R.Form4.SavePictureDialog1.DefaultExt = "bmp";
R.Form4.SavePictureDialog1.Filter = "Bitmaps (*.bmp)|*.BMP";
if ((await R.Form4.SavePictureDialog1.Execute())) {
(await R.Form4.plocha.Picture.SaveToFile(R.Form4.SavePictureDialog1.FileName));
}
}
};
R.Form4.fileExitClick = async function(Sender) {
{
R.Form4.Close();
}
};
R.Form4.helpAboutClick = async function(Sender) {
{
R.Form1.Visible = true;
R.Form1.SetFocus();
R.Form4.Enabled = false;
}
};
R.Form4.insertionPicClick = async function(Sender) {
{
R.Form5.Visible = true;
R.Form4.Enabled = false;
}
};
R.Form4.fileOpenClick = async function(Sender) {
let F = {};
let S = "";
let cislo_ukazky = "";
let i = 0;
let a0 = 0;
let se1 = 0;
let ul = 0;
{
R.Form4.OpenDialog1.DefaultExt = "cmp";
R.Form4.OpenDialog1.Filter = "Font files (*.cmp)|*.CMP";
R.Form4.Memo.Clear();
if ((await R.Form4.OpenDialog1.Execute())) {
F = R.AssignFile(R.Form4.OpenDialog1.FileName);
R.Reset(F);
S = R.Readln(F);
R.Form4.abeceda_list.ItemIndex = R.StrToInt(S);
if ((R.Form4.abeceda_list.ItemIndex !== -(1))) { R.Form4.list_posloupnost.Enabled = true; }
S = R.Readln(F);
R.Form4.list_posloupnost.ItemIndex = R.StrToInt(S);
if ((R.Form4.list_posloupnost.ItemIndex !== -(1))) { R.Form4.Button1.Enabled = true; }
S = R.Readln(F);
a0 = R.StrToInt(S);
S = R.Readln(F);
se1 = R.StrToInt(S);
S = R.Readln(F);
ul = R.StrToInt(S);
S = R.Readln(F);
R.Form4.SpinEdit2.Value = R.StrToInt(S);
R.Form4.SpinEdit3.Value = R.Form4.SpinEdit2.Value;
S = R.Readln(F);
R.Form4.Shape1.Brush.Color = R.StrToInt(S);
S = R.Readln(F);
R.Form4.Shape2.Brush.Color = R.StrToInt(S);
S = R.Readln(F);
R.Form4.insertionType = R.StrToInt(S);
S = R.Readln(F);
R.g.pocet_znaku = R.StrToInt(S);
R.Form4.uvod_list.Items.Clear();
R.Form4.a0_list.Items.Clear();
{ const limit1 = R.i32((R.g.pocet_znaku - 1)); for (i = 0; i <= limit1; i++) {
S = R.Readln(F);
R.Form4.uvod_list.Items.Add(S);
} }
{ const limit2 = R.i32((R.g.pocet_znaku - 1)); for (i = 0; i <= limit2; i++) {
S = R.Readln(F);
R.Form4.a0_list.Items.Add(S);
} }
if ((R.Form4.abeceda_list.ItemIndex === 2)) {
R.Form6.ComboBox1.ItemIndex = R.i32((R.g.pocet_znaku - 1));
(await R.Form6.ComboBox1Change(R.Form6.ComboBox1));
{ const limit3 = R.g.pocet_znaku; for (i = 1; i <= limit3; i++) {
S = R.Readln(F);
R.g.alfabet[Number(i)] = R.StrToInt(S);
if ((R.g.alfabet[Number(i)] < 10)) { cislo_ukazky = ("0" + S); } else { cislo_ukazky = S; }
switch (i) {
case 1: {
R.Form6.Image1.Picture.LoadFromFile((((R.g.workDir + "pic/") + cislo_ukazky) + ".jpg"));
R.Form6.abc[Number(i)] = R.StrToInt(cislo_ukazky);
} break;
case 2: {
R.Form6.Image2.Picture.LoadFromFile((((R.g.workDir + "pic/") + cislo_ukazky) + ".jpg"));
R.Form6.abc[Number(i)] = R.StrToInt(cislo_ukazky);
} break;
case 3: {
R.Form6.Image3.Picture.LoadFromFile((((R.g.workDir + "pic/") + cislo_ukazky) + ".jpg"));
R.Form6.abc[Number(i)] = R.StrToInt(cislo_ukazky);
} break;
case 4: {
R.Form6.Image4.Picture.LoadFromFile((((R.g.workDir + "pic/") + cislo_ukazky) + ".jpg"));
R.Form6.abc[Number(i)] = R.StrToInt(cislo_ukazky);
} break;
case 5: {
R.Form6.Image5.Picture.LoadFromFile((((R.g.workDir + "pic/") + cislo_ukazky) + ".jpg"));
R.Form6.abc[Number(i)] = R.StrToInt(cislo_ukazky);
} break;
case 6: {
R.Form6.Image6.Picture.LoadFromFile((((R.g.workDir + "pic/") + cislo_ukazky) + ".jpg"));
R.Form6.abc[Number(i)] = R.StrToInt(cislo_ukazky);
} break;
case 7: {
R.Form6.Image7.Picture.LoadFromFile((((R.g.workDir + "pic/") + cislo_ukazky) + ".jpg"));
R.Form6.abc[Number(i)] = R.StrToInt(cislo_ukazky);
} break;
case 8: {
R.Form6.Image8.Picture.LoadFromFile((((R.g.workDir + "pic/") + cislo_ukazky) + ".jpg"));
R.Form6.abc[Number(i)] = R.StrToInt(cislo_ukazky);
} break;
case 9: {
R.Form6.Image9.Picture.LoadFromFile((((R.g.workDir + "pic/") + cislo_ukazky) + ".jpg"));
R.Form6.abc[Number(i)] = R.StrToInt(cislo_ukazky);
} break;
case 10: {
R.Form6.Image10.Picture.LoadFromFile((((R.g.workDir + "pic/") + cislo_ukazky) + ".jpg"));
R.Form6.abc[Number(i)] = R.StrToInt(cislo_ukazky);
} break;
case 11: {
R.Form6.Image11.Picture.LoadFromFile((((R.g.workDir + "pic/") + cislo_ukazky) + ".jpg"));
R.Form6.abc[Number(i)] = R.StrToInt(cislo_ukazky);
} break;
case 12: {
R.Form6.Image12.Picture.LoadFromFile((((R.g.workDir + "pic/") + cislo_ukazky) + ".jpg"));
R.Form6.abc[Number(i)] = R.StrToInt(cislo_ukazky);
} break;
case 13: {
R.Form6.Image13.Picture.LoadFromFile((((R.g.workDir + "pic/") + cislo_ukazky) + ".jpg"));
R.Form6.abc[Number(i)] = R.StrToInt(cislo_ukazky);
} break;
case 14: {
R.Form6.Image14.Picture.LoadFromFile((((R.g.workDir + "pic/") + cislo_ukazky) + ".jpg"));
R.Form6.abc[Number(i)] = R.StrToInt(cislo_ukazky);
} break;
case 15: {
R.Form6.Image15.Picture.LoadFromFile((((R.g.workDir + "pic/") + cislo_ukazky) + ".jpg"));
R.Form6.abc[Number(i)] = R.StrToInt(cislo_ukazky);
} break;
case 16: {
R.Form6.Image16.Picture.LoadFromFile((((R.g.workDir + "pic/") + cislo_ukazky) + ".jpg"));
R.Form6.abc[Number(i)] = R.StrToInt(cislo_ukazky);
} break;
case 17: {
R.Form6.Image17.Picture.LoadFromFile((((R.g.workDir + "pic/") + cislo_ukazky) + ".jpg"));
R.Form6.abc[Number(i)] = R.StrToInt(cislo_ukazky);
} break;
case 18: {
R.Form6.Image18.Picture.LoadFromFile((((R.g.workDir + "pic/") + cislo_ukazky) + ".jpg"));
R.Form6.abc[Number(i)] = R.StrToInt(cislo_ukazky);
} break;
case 19: {
R.Form6.Image19.Picture.LoadFromFile((((R.g.workDir + "pic/") + cislo_ukazky) + ".jpg"));
R.Form6.abc[Number(i)] = R.StrToInt(cislo_ukazky);
} break;
case 20: {
R.Form6.Image20.Picture.LoadFromFile((((R.g.workDir + "pic/") + cislo_ukazky) + ".jpg"));
R.Form6.abc[Number(i)] = R.StrToInt(cislo_ukazky);
} break;
case 21: {
R.Form6.Image21.Picture.LoadFromFile((((R.g.workDir + "pic/") + cislo_ukazky) + ".jpg"));
R.Form6.abc[Number(i)] = R.StrToInt(cislo_ukazky);
} break;
case 22: {
R.Form6.Image22.Picture.LoadFromFile((((R.g.workDir + "pic/") + cislo_ukazky) + ".jpg"));
R.Form6.abc[Number(i)] = R.StrToInt(cislo_ukazky);
} break;
case 23: {
R.Form6.Image23.Picture.LoadFromFile((((R.g.workDir + "pic/") + cislo_ukazky) + ".jpg"));
R.Form6.abc[Number(i)] = R.StrToInt(cislo_ukazky);
} break;
case 24: {
R.Form6.Image24.Picture.LoadFromFile((((R.g.workDir + "pic/") + cislo_ukazky) + ".jpg"));
R.Form6.abc[Number(i)] = R.StrToInt(cislo_ukazky);
} break;
case 25: {
R.Form6.Image25.Picture.LoadFromFile((((R.g.workDir + "pic/") + cislo_ukazky) + ".jpg"));
R.Form6.abc[Number(i)] = R.StrToInt(cislo_ukazky);
} break;
case 26: {
R.Form6.Image26.Picture.LoadFromFile((((R.g.workDir + "pic/") + cislo_ukazky) + ".jpg"));
R.Form6.abc[Number(i)] = R.StrToInt(cislo_ukazky);
} break;
}
} }
} else {
{ const limit4 = R.g.pocet_znaku; for (i = 1; i <= limit4; i++) { R.g.alfabet[Number(i)] = i; } }
}
R.CloseFile(F);
R.Form4.insertionPic.Picture.LoadFromFile((((((R.g.workDir + "pic/S") + R.IntToStr(R.checked(R.i32((R.Form4.insertionType - 1)),8,"div"))) + "_") + R.IntToStr(R.i32((R.checked(R.i32((R.Form4.insertionType - 1)),8,"mod") + 1)))) + ".bmp"));
R.Form4.test.Lines.Clear();
R.Form4.test.Lines.Add(("Počet znaků v abecedě: " + R.IntToStr(R.g.pocet_znaku)));
if ((R.g.pocet_znaku > 0)) { R.Form4.list_posloupnost.Enabled = true; }
switch (R.Form4.list_posloupnost.ItemIndex) {
case 0: {
R.Form4.Label1.Caption = "Velikost skoku:";
R.Form4.uvod_list.Enabled = true;
R.Form4.uvod_list.Visible = true;
R.Form4.uvod_label.Visible = true;
R.Form4.a0_list.Enabled = false;
R.Form4.a0_list.Visible = false;
R.Form4.a0_label.Visible = false;
R.Form4.Label1.Visible = true;
R.Form4.SpinEdit1.Visible = true;
R.Form4.SpinEdit1.Enabled = false;
R.Form4.a0_list.ItemIndex = a0;
R.Form4.SpinEdit1.Value = se1;
R.Form4.uvod_list.ItemIndex = ul;
(await R.generuj_posloupnost(1));
} break;
case 1: {
R.Form4.Label1.Caption = "Velikost skoku:";
R.Form4.uvod_list.Enabled = true;
R.Form4.uvod_list.Visible = true;
R.Form4.uvod_label.Visible = true;
R.Form4.a0_list.Enabled = false;
R.Form4.a0_list.Visible = false;
R.Form4.a0_label.Visible = false;
R.Form4.Label1.Visible = true;
R.Form4.SpinEdit1.Visible = true;
R.Form4.SpinEdit1.Enabled = true;
R.Form4.a0_list.ItemIndex = a0;
R.Form4.SpinEdit1.Value = se1;
R.Form4.uvod_list.ItemIndex = ul;
(await R.generuj_posloupnost(1));
} break;
case 2: {
R.Form4.Label1.Caption = "Velikost skoku:";
R.Form4.uvod_list.Enabled = true;
R.Form4.uvod_list.Visible = true;
R.Form4.uvod_label.Visible = true;
R.Form4.a0_list.Enabled = true;
R.Form4.a0_list.Visible = true;
R.Form4.a0_label.Visible = true;
R.Form4.Label1.Visible = false;
R.Form4.SpinEdit1.Visible = false;
R.Form4.SpinEdit1.Enabled = false;
R.Form4.a0_list.ItemIndex = a0;
R.Form4.SpinEdit1.Value = se1;
R.Form4.uvod_list.ItemIndex = ul;
(await R.generuj_posloupnost(1));
} break;
case 3: {
R.Form4.Label1.Caption = "Základ skoku:";
R.Form4.uvod_list.Enabled = true;
R.Form4.uvod_list.Visible = true;
R.Form4.uvod_label.Visible = true;
R.Form4.a0_list.Enabled = false;
R.Form4.a0_list.Visible = false;
R.Form4.a0_label.Visible = false;
R.Form4.Label1.Visible = true;
R.Form4.SpinEdit1.Visible = true;
R.Form4.SpinEdit1.Enabled = true;
R.Form4.a0_list.ItemIndex = a0;
R.Form4.SpinEdit1.Value = se1;
R.Form4.uvod_list.ItemIndex = ul;
(await R.generuj_posloupnost(1));
} break;
}
}
}
};
}
