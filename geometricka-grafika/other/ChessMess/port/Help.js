// Mechanical statement translation of Help.pas (Windows-1250).
export function install(R) {
R.Form3.Button2Click = async function(Sender) {
{
R.Form4.Enabled = false;
if ((Sender === R.Form3.Button2)) { R.Form3.krok++; }
if ((Sender === R.Form3.Button3)) { R.Form3.krok--; }
if ((R.Form3.krok !== 0)) { R.Form3.Button3.Visible = true; } else { R.Form3.Button3.Visible = false; }
if ((R.Form3.krok === 0)) {
R.Form3.Button2.Visible = true;
R.Form3.nadpis.Caption = "1.1. Vítá vás průvodce ChessMess (1)";
R.Form3.telo.Caption = "Tento program generuje řadu (abecedu) grafických motivů (font) seřazenou dle určitého předpisu (zvolená posloupnost). Tuto řadu následně vykresluje (způsob vkládání) do mřížky o daných rozměrech (rozměry mřížky) a daných barvách (barevnost).";
}
if ((R.Form3.krok === 1)) {
R.Form3.nadpis.Caption = "1.1. Vítá vás průvodce ChessMess (2)";
R.Form3.telo.Caption = "V několika jednoduchých krocích Vám budou vysvětleny základní pojmy a funkce tohoto programu. Vždy na konci každé podkapitoly budete vyzváni k realizaci výběru, který Vám byl v podkapitole vysvětlen. Krůček po krůčku tak nakonec vytvoříte finální výstup.";
}
if ((R.Form3.krok === 2)) {
R.Form3.nadpis.Caption = "2.1. Nastavení abecedy: Výběr fontu (1)";
R.Form3.telo.Caption = "Prvním krokem je výběr fontu, se kterým budeme dále pracovat. Využít můžete dvou již vytvořených fontů (Anacom, Nugrs) a nebo si zvolením položky \"vlastní\" vytvořit font zcela nový.";
}
if ((R.Form3.krok === 3)) {
R.Form3.nadpis.Caption = "2.1. Nastavení abecedy: Výběr fontu (2)";
R.Form3.telo.Caption = "Font Anacom obsahuje čtrnáct znaků. Font Nugrs ke znakům fontu Anacom přidává ještě dvanáct znaků nových. Pokud máte zájem tyto fonty jakkoli editovat, pak zvolte font vlastní a poté si z disku vybraný font nahrejte a můžete měnit, co je libo...";
}
if ((R.Form3.krok === 4)) {
R.Form3.nadpis.Caption = "2.1. Nastavení abecedy: Výběr fontu (3)";
R.Form3.telo.Caption = "Pokud se rozhodnete vytvořit si font vlastní, je třeba zadat počet znaků, které bude font obsahovat (od jednoho do dvaceti šesti), poté k jednotlivým písmenům přiřadit vybrané grafické reprezentace a stisknout tlačítko \"OK\".";
}
if ((R.Form3.krok === 5)) {
R.Form3.nadpis.Caption = "2.1. Nastavení abecedy: Výběr fontu (4)";
R.Form3.telo.Caption = "Vlastní fonty si samozřejmě můžete dle libosti ukládat na disk a kdykoli znovu použít či jejich vzhled doladit pozdějšími úpravami. Výstupy vlastních fontů jsou pro pokročilejší uživatele a nebudou součástí průvodce.";
R.Form3.rozcesti.Visible = false;
}
if ((R.Form3.krok === 6)) {
R.Form3.nadpis.Caption = "2.1. Nastavení abecedy: Výběr fontu (5)";
R.Form3.telo.Caption = "Vyberte font, se kterým budete dále pracovat:";
R.Form3.rozcesti.Visible = true;
if ((R.Form3.rozcesti.ItemIndex === -(1))) {
R.Form3.rozcesti.Items.Clear();
R.Form3.rozcesti.Items.Add("anacom");
R.Form3.rozcesti.Items.Add("nugrs");
R.Form3.rozcesti.ItemIndex = 0;
}
}
if ((R.Form3.krok === 7)) {
R.Form4.abeceda_list.ItemIndex = R.Form3.rozcesti.ItemIndex;
(await R.Form4.abeceda_listClick(R.Form3.rozcesti));
R.Form3.rozcesti.Visible = false;
R.Form6.Visible = false;
R.Form3.nadpis.Caption = "2.2. Nastavení abecedy: Posloupnost (1)";
R.Form3.telo.Caption = "Jednotlivá písmena lze řadit za sebe různými způsoby. ChessMess nabízí výběr mezi čtyřmi posloupnostmi: normální, aritmetická, fibonnaciho a geometrická.";
}
if ((R.Form3.krok === 8)) {
R.Form3.nadpis.Caption = "2.2. Nastavení abecedy: Posloupnost (2)";
R.Form3.telo.Caption = "Normální posloupnost nabízí běžné řazení znaků. Každý znak je tedy přímým následníkem svého předchůdce. Můžete zvolit také nový počátek. Standardně je počátek nastaven na písmeno A.";
}
if ((R.Form3.krok === 9)) {
R.Form3.nadpis.Caption = "2.2. Nastavení abecedy: Posloupnost (3)";
R.Form3.telo.Caption = "Aritmetická posloupnost řadí znaky za sebe tak, že každý další znak je n-tým následníkem svého předchůdce. Zmíněné \"n\" (velikost skoku) můžete zvolit sami (1 až 100), stejně jako nový počátek. Standardně je \"n\" rovno 1 a počátek nastaven na písmeno A.";
}
if ((R.Form3.krok === 10)) {
R.Form3.nadpis.Caption = "2.2. Nastavení abecedy: Posloupnost (4)";
R.Form3.telo.Caption = "Fibonnaciho posloupnost řadí znaky za sebe tak, že každý další znak je součtem dvou svých předchůdců. První písmeno a jeho předchůdce můžete nastavit sami. Standardně jsou oba znaky nastaveny na písmeno A.";
}
if ((R.Form3.krok === 11)) {
R.Form3.nadpis.Caption = "2.2. Nastavení abecedy: Posloupnost (5)";
R.Form3.telo.Caption = "Geometrická posloupnost řadí znaky za sebe tak, že každý další znak získáme přičtením \"i-té\" mocniny čísla \"n\" k prvnímu znaku. Číslo \"i\" odpovídá indexu hledaného znaku a číslo \"n\" je libovolné číslo z intervalu <1,100> a můžete jej nastavit sami.";
}
if ((R.Form3.krok === 12)) {
R.Form3.nadpis.Caption = "2.2. Nastavení abecedy: Posloupnost (6)";
R.Form3.telo.Caption = "Při počítání posloupností samozřejmě překročíme počet znaků a hledáme tak např. n+1 písmeno u fontu s n znaky. Pomůže nám transpoziční tabulka, ve které je vždy n+a, 2n+a, 3n+a,..., mn+a rovno a.";
R.Form3.rozcesti2.Visible = false;
}
if ((R.Form3.krok === 13)) {
R.Form3.nadpis.Caption = "2.1. Nastavení abecedy: Posloupnost (7)";
R.Form3.telo.Caption = "Vyberte posloupnost, se kterým budete dále pracovat:";
R.Form3.rozcesti2.Visible = true;
if ((R.Form3.rozcesti2.ItemIndex === -(1))) {
R.Form3.rozcesti2.Items.Add("normální");
R.Form3.rozcesti2.Items.Add("aritmetická");
R.Form3.rozcesti2.Items.Add("fibonnaciho");
R.Form3.rozcesti2.Items.Add("geometrická");
R.Form3.rozcesti2.ItemIndex = 0;
}
}
if ((R.Form3.krok === 14)) {
R.Form4.list_posloupnost.ItemIndex = R.Form3.rozcesti2.ItemIndex;
(await R.Form4.list_posloupnostClick(R.Form3.rozcesti));
R.Form3.rozcesti2.Visible = false;
R.Form3.nadpis.Caption = "2.2. Nastavení abecedy: Posloupnost (8)";
R.Form3.telo.Caption = "Nastavení nových počátečních znaků a různých velikostí skoku u posloupnosti aritmetické či hodnoty základu posloupnosti geometrické, jsou pro pokročilé uživatele a nejsou tak součástí průvodce.";
}
if ((R.Form3.krok === 15)) {
R.Form3.nadpis.Caption = "3.1. Nastavení vkládání: Rozměry mřížky";
R.Form3.telo.Caption = "Tato funkce nastavuje kolik dlaždic bude mít výstup na šířku (X) a kolik dlaždic bude mít výstup na šířku (Y). Maximální hodnoty pro X i Y jsou rovny 100.";
}
if ((R.Form3.krok === 16)) {
R.Form3.Button2.Visible = true;
R.Form3.nadpis.Caption = "3.2. Nastavení vkládání: Barevnost";
R.Form3.telo.Caption = "Tato funkce nastavuje barvu stětce(F) barvu plátna(B). Pokud na daný obdélník s barvou kliknete levým tlačítkem myši, posune se barva o jedno políčko dopředu, pokud pravým, tak o jedno políčko nazpět.";
}
if ((R.Form3.krok === 17)) {
R.Form3.nadpis.Caption = "3.3. Nastavení vkládání: Způsob vkládání";
R.Form3.telo.Caption = "Posledním krokem je výběr trasy, po které se budou jednotlivé znaky abecedy pokládat. Na výběr máte jednu ze čtyřiceti tras. Až si vyberete tu pravou, stiskňěte tlačítko \"GENERUJ!\" a jste hotovi. Hodně štěstí při hledání zajímavých výstupů.";
R.Form3.Button2.Visible = false;
}
}
};
R.Form3.Button1Click = async function(Sender) {
{
R.Form3.Visible = false;
R.Form4.Enabled = true;
R.Form4.SetFocus();
R.Form3.krok = 0;
}
};
R.Form3.FormCreate = async function(Sender) {
{
R.Form3.krok = 0;
}
};
}
