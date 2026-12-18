// Mechanical statement translation of InsertingTypes.pas (Windows-1250).
export function install(R) {
R.Form5.okBtnClick = async function(Sender) {
let insType = "";
let insDir = "";
{

}
};
R.Form5.cancelBtnClick = async function(Sender) {
{
R.Form4.Enabled = true;
R.Form4.Visible = true;
R.Form5.Visible = false;
R.Form4.SetFocus();
}
};
R.Form5.Image1Click = async function(Sender) {
let insType = 0;
let insDir = 0;
let workDir = "";
{
if ((Sender === R.Form5.Image1)) {
insType = 0;
insDir = 1;
R.Form4.insertionType = 1;
}
if ((Sender === R.Form5.Image2)) {
insType = 0;
insDir = 2;
R.Form4.insertionType = 2;
}
if ((Sender === R.Form5.Image3)) {
insType = 0;
insDir = 2;
R.Form4.insertionType = 3;
}
if ((Sender === R.Form5.Image4)) {
insType = 0;
insDir = 4;
R.Form4.insertionType = 4;
}
if ((Sender === R.Form5.Image5)) {
insType = 0;
insDir = 5;
R.Form4.insertionType = 5;
}
if ((Sender === R.Form5.Image6)) {
insType = 0;
insDir = 6;
R.Form4.insertionType = 6;
}
if ((Sender === R.Form5.Image7)) {
insType = 0;
insDir = 7;
R.Form4.insertionType = 7;
}
if ((Sender === R.Form5.Image8)) {
insType = 0;
insDir = 8;
R.Form4.insertionType = 8;
}
if ((Sender === R.Form5.Image9)) {
insType = 1;
insDir = 1;
R.Form4.insertionType = 9;
}
if ((Sender === R.Form5.Image10)) {
insType = 1;
insDir = 2;
R.Form4.insertionType = 10;
}
if ((Sender === R.Form5.Image11)) {
insType = 1;
insDir = 3;
R.Form4.insertionType = 11;
}
if ((Sender === R.Form5.Image12)) {
insType = 1;
insDir = 4;
R.Form4.insertionType = 12;
}
if ((Sender === R.Form5.Image13)) {
insType = 1;
insDir = 5;
R.Form4.insertionType = 13;
}
if ((Sender === R.Form5.Image14)) {
insType = 1;
insDir = 6;
R.Form4.insertionType = 14;
}
if ((Sender === R.Form5.Image15)) {
insType = 1;
insDir = 7;
R.Form4.insertionType = 15;
}
if ((Sender === R.Form5.Image16)) {
insType = 1;
insDir = 8;
R.Form4.insertionType = 16;
}
if ((Sender === R.Form5.Image17)) {
insType = 2;
insDir = 1;
R.Form4.insertionType = 17;
}
if ((Sender === R.Form5.Image18)) {
insType = 2;
insDir = 2;
R.Form4.insertionType = 18;
}
if ((Sender === R.Form5.Image19)) {
insType = 2;
insDir = 3;
R.Form4.insertionType = 19;
}
if ((Sender === R.Form5.Image20)) {
insType = 2;
insDir = 4;
R.Form4.insertionType = 20;
}
if ((Sender === R.Form5.Image21)) {
insType = 2;
insDir = 5;
R.Form4.insertionType = 21;
}
if ((Sender === R.Form5.Image22)) {
insType = 2;
insDir = 6;
R.Form4.insertionType = 22;
}
if ((Sender === R.Form5.Image23)) {
insType = 2;
insDir = 7;
R.Form4.insertionType = 23;
}
if ((Sender === R.Form5.Image24)) {
insType = 2;
insDir = 8;
R.Form4.insertionType = 24;
}
if ((Sender === R.Form5.Image25)) {
insType = 3;
insDir = 1;
R.Form4.insertionType = 25;
}
if ((Sender === R.Form5.Image26)) {
insType = 3;
insDir = 2;
R.Form4.insertionType = 26;
}
if ((Sender === R.Form5.Image27)) {
insType = 3;
insDir = 3;
R.Form4.insertionType = 27;
}
if ((Sender === R.Form5.Image28)) {
insType = 3;
insDir = 4;
R.Form4.insertionType = 28;
}
if ((Sender === R.Form5.Image29)) {
insType = 3;
insDir = 5;
R.Form4.insertionType = 29;
}
if ((Sender === R.Form5.Image30)) {
insType = 3;
insDir = 6;
R.Form4.insertionType = 30;
}
if ((Sender === R.Form5.Image31)) {
insType = 3;
insDir = 7;
R.Form4.insertionType = 31;
}
if ((Sender === R.Form5.Image32)) {
insType = 3;
insDir = 8;
R.Form4.insertionType = 32;
}
if ((Sender === R.Form5.Image33)) {
insType = 4;
insDir = 1;
R.Form4.insertionType = 33;
}
if ((Sender === R.Form5.Image34)) {
insType = 4;
insDir = 2;
R.Form4.insertionType = 34;
}
if ((Sender === R.Form5.Image35)) {
insType = 4;
insDir = 3;
R.Form4.insertionType = 35;
}
if ((Sender === R.Form5.Image36)) {
insType = 4;
insDir = 4;
R.Form4.insertionType = 36;
}
if ((Sender === R.Form5.Image37)) {
insType = 4;
insDir = 5;
R.Form4.insertionType = 37;
}
if ((Sender === R.Form5.Image38)) {
insType = 4;
insDir = 6;
R.Form4.insertionType = 38;
}
if ((Sender === R.Form5.Image39)) {
insType = 4;
insDir = 7;
R.Form4.insertionType = 39;
}
if ((Sender === R.Form5.Image40)) {
insType = 4;
insDir = 8;
R.Form4.insertionType = 40;
}
workDir = R.ExtractFilePath(R.Application.ExeName);
R.Form4.insertionPic.Picture.LoadFromFile((((((workDir + "pic/S") + R.IntToStr(insType)) + "_") + R.IntToStr(insDir)) + ".bmp"));
R.Form4.Enabled = true;
R.Form4.Visible = true;
R.Form5.Visible = false;
R.Form4.SetFocus();
}
};
R.Form5.FormClose = async function(Sender,Action) {
{
R.Form4.Enabled = true;
R.Form4.SetFocus();
}
};
}
