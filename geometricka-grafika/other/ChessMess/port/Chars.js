// Mechanical statement translation of Chars.pas (Windows-1250).
export function install(R) {
R.Form7.Image1Click = async function(Sender) {
let cislo_ukazky = "";
let workDir = "";
{
if ((Sender === R.Form7.Image1)) { cislo_ukazky = "01"; }
if ((Sender === R.Form7.Image2)) { cislo_ukazky = "02"; }
if ((Sender === R.Form7.Image3)) { cislo_ukazky = "03"; }
if ((Sender === R.Form7.Image4)) { cislo_ukazky = "04"; }
if ((Sender === R.Form7.Image5)) { cislo_ukazky = "05"; }
if ((Sender === R.Form7.Image6)) { cislo_ukazky = "06"; }
if ((Sender === R.Form7.Image7)) { cislo_ukazky = "07"; }
if ((Sender === R.Form7.Image8)) { cislo_ukazky = "08"; }
if ((Sender === R.Form7.Image9)) { cislo_ukazky = "09"; }
if ((Sender === R.Form7.Image10)) { cislo_ukazky = "10"; }
if ((Sender === R.Form7.Image11)) { cislo_ukazky = "11"; }
if ((Sender === R.Form7.Image12)) { cislo_ukazky = "12"; }
if ((Sender === R.Form7.Image13)) { cislo_ukazky = "13"; }
if ((Sender === R.Form7.Image14)) { cislo_ukazky = "14"; }
if ((Sender === R.Form7.Image15)) { cislo_ukazky = "15"; }
if ((Sender === R.Form7.Image16)) { cislo_ukazky = "16"; }
if ((Sender === R.Form7.Image17)) { cislo_ukazky = "17"; }
if ((Sender === R.Form7.Image18)) { cislo_ukazky = "18"; }
if ((Sender === R.Form7.Image19)) { cislo_ukazky = "19"; }
if ((Sender === R.Form7.Image20)) { cislo_ukazky = "20"; }
if ((Sender === R.Form7.Image21)) { cislo_ukazky = "21"; }
if ((Sender === R.Form7.Image22)) { cislo_ukazky = "22"; }
if ((Sender === R.Form7.Image23)) { cislo_ukazky = "23"; }
if ((Sender === R.Form7.Image24)) { cislo_ukazky = "24"; }
if ((Sender === R.Form7.Image25)) { cislo_ukazky = "25"; }
if ((Sender === R.Form7.Image26)) { cislo_ukazky = "26"; }
R.Form6.Visible = true;
R.Form6.Enabled = true;
R.Form7.Visible = false;
R.Form6.SetFocus();
workDir = R.ExtractFilePath(R.Application.ExeName);
R.Form6.cislo_ukazky = cislo_ukazky;
switch (R.Form7.position) {
case 1: {
R.Form6.Image1.Picture.LoadFromFile((((workDir + "pic/") + cislo_ukazky) + ".jpg"));
R.Form6.abc[Number(R.Form7.position)] = R.StrToInt(cislo_ukazky);
} break;
case 2: {
R.Form6.Image2.Picture.LoadFromFile((((workDir + "pic/") + cislo_ukazky) + ".jpg"));
R.Form6.abc[Number(R.Form7.position)] = R.StrToInt(cislo_ukazky);
} break;
case 3: {
R.Form6.Image3.Picture.LoadFromFile((((workDir + "pic/") + cislo_ukazky) + ".jpg"));
R.Form6.abc[Number(R.Form7.position)] = R.StrToInt(cislo_ukazky);
} break;
case 4: {
R.Form6.Image4.Picture.LoadFromFile((((workDir + "pic/") + cislo_ukazky) + ".jpg"));
R.Form6.abc[Number(R.Form7.position)] = R.StrToInt(cislo_ukazky);
} break;
case 5: {
R.Form6.Image5.Picture.LoadFromFile((((workDir + "pic/") + cislo_ukazky) + ".jpg"));
R.Form6.abc[Number(R.Form7.position)] = R.StrToInt(cislo_ukazky);
} break;
case 6: {
R.Form6.Image6.Picture.LoadFromFile((((workDir + "pic/") + cislo_ukazky) + ".jpg"));
R.Form6.abc[Number(R.Form7.position)] = R.StrToInt(cislo_ukazky);
} break;
case 7: {
R.Form6.Image7.Picture.LoadFromFile((((workDir + "pic/") + cislo_ukazky) + ".jpg"));
R.Form6.abc[Number(R.Form7.position)] = R.StrToInt(cislo_ukazky);
} break;
case 8: {
R.Form6.Image8.Picture.LoadFromFile((((workDir + "pic/") + cislo_ukazky) + ".jpg"));
R.Form6.abc[Number(R.Form7.position)] = R.StrToInt(cislo_ukazky);
} break;
case 9: {
R.Form6.Image9.Picture.LoadFromFile((((workDir + "pic/") + cislo_ukazky) + ".jpg"));
R.Form6.abc[Number(R.Form7.position)] = R.StrToInt(cislo_ukazky);
} break;
case 10: {
R.Form6.Image10.Picture.LoadFromFile((((workDir + "pic/") + cislo_ukazky) + ".jpg"));
R.Form6.abc[Number(R.Form7.position)] = R.StrToInt(cislo_ukazky);
} break;
case 11: {
R.Form6.Image11.Picture.LoadFromFile((((workDir + "pic/") + cislo_ukazky) + ".jpg"));
R.Form6.abc[Number(R.Form7.position)] = R.StrToInt(cislo_ukazky);
} break;
case 12: {
R.Form6.Image12.Picture.LoadFromFile((((workDir + "pic/") + cislo_ukazky) + ".jpg"));
R.Form6.abc[Number(R.Form7.position)] = R.StrToInt(cislo_ukazky);
} break;
case 13: {
R.Form6.Image13.Picture.LoadFromFile((((workDir + "pic/") + cislo_ukazky) + ".jpg"));
R.Form6.abc[Number(R.Form7.position)] = R.StrToInt(cislo_ukazky);
} break;
case 14: {
R.Form6.Image14.Picture.LoadFromFile((((workDir + "pic/") + cislo_ukazky) + ".jpg"));
R.Form6.abc[Number(R.Form7.position)] = R.StrToInt(cislo_ukazky);
} break;
case 15: {
R.Form6.Image15.Picture.LoadFromFile((((workDir + "pic/") + cislo_ukazky) + ".jpg"));
R.Form6.abc[Number(R.Form7.position)] = R.StrToInt(cislo_ukazky);
} break;
case 16: {
R.Form6.Image16.Picture.LoadFromFile((((workDir + "pic/") + cislo_ukazky) + ".jpg"));
R.Form6.abc[Number(R.Form7.position)] = R.StrToInt(cislo_ukazky);
} break;
case 17: {
R.Form6.Image17.Picture.LoadFromFile((((workDir + "pic/") + cislo_ukazky) + ".jpg"));
R.Form6.abc[Number(R.Form7.position)] = R.StrToInt(cislo_ukazky);
} break;
case 18: {
R.Form6.Image18.Picture.LoadFromFile((((workDir + "pic/") + cislo_ukazky) + ".jpg"));
R.Form6.abc[Number(R.Form7.position)] = R.StrToInt(cislo_ukazky);
} break;
case 19: {
R.Form6.Image19.Picture.LoadFromFile((((workDir + "pic/") + cislo_ukazky) + ".jpg"));
R.Form6.abc[Number(R.Form7.position)] = R.StrToInt(cislo_ukazky);
} break;
case 20: {
R.Form6.Image20.Picture.LoadFromFile((((workDir + "pic/") + cislo_ukazky) + ".jpg"));
R.Form6.abc[Number(R.Form7.position)] = R.StrToInt(cislo_ukazky);
} break;
case 21: {
R.Form6.Image21.Picture.LoadFromFile((((workDir + "pic/") + cislo_ukazky) + ".jpg"));
R.Form6.abc[Number(R.Form7.position)] = R.StrToInt(cislo_ukazky);
} break;
case 22: {
R.Form6.Image22.Picture.LoadFromFile((((workDir + "pic/") + cislo_ukazky) + ".jpg"));
R.Form6.abc[Number(R.Form7.position)] = R.StrToInt(cislo_ukazky);
} break;
case 23: {
R.Form6.Image23.Picture.LoadFromFile((((workDir + "pic/") + cislo_ukazky) + ".jpg"));
R.Form6.abc[Number(R.Form7.position)] = R.StrToInt(cislo_ukazky);
} break;
case 24: {
R.Form6.Image24.Picture.LoadFromFile((((workDir + "pic/") + cislo_ukazky) + ".jpg"));
R.Form6.abc[Number(R.Form7.position)] = R.StrToInt(cislo_ukazky);
} break;
case 25: {
R.Form6.Image25.Picture.LoadFromFile((((workDir + "pic/") + cislo_ukazky) + ".jpg"));
R.Form6.abc[Number(R.Form7.position)] = R.StrToInt(cislo_ukazky);
} break;
case 26: {
R.Form6.Image26.Picture.LoadFromFile((((workDir + "pic/") + cislo_ukazky) + ".jpg"));
R.Form6.abc[Number(R.Form7.position)] = R.StrToInt(cislo_ukazky);
} break;
}
}
};
R.Form7.FormClose = async function(Sender,Action) {
{
R.Form6.Enabled = true;
R.Form6.SetFocus();
}
};
}
