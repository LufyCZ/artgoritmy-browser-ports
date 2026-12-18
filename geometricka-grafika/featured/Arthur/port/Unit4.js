import {TSlovopravidla,TSlovovety,TSymbol,TPrvekobrazu,TObraz,TKonstrukce,TEvokace,TGenerovani,THodnoceni,TProjekt,TVirtualThread} from './models.js';
import {runtime,ref,vec,vecOf,arrayOf,copy,ptr,CppMap,setChar,eraseString,atChar,uniqueVector} from './runtime.js';
export * from './models.js';
// TSlovopravidla::spoctiparam — translated in original statement order.
TSlovopravidla.prototype.spoctiparam=function(vstup){
let zasops=vec("int");
let zascis=vec("int");
let par="";
let i=0;
let x=0;
let y=0;
let akce=0;
let prior=0;
for((i=(0>>>0));(i<this.paramstr.size());(i++)){
(par=(("("+this.paramstr[i])+")"));
zasops.clear();
zasops.reserve(par.length);
zascis.clear();
zascis.reserve(par.length);
while((par.length>0)){
if(((atChar(par,0)>=48)&&(atChar(par,0)<=57))){
(y=(0|0));
while(((atChar(par,0)>=48)&&(atChar(par,0)<=57))){
(y=(((Math.imul(y,10)+((atChar(par,0)-48)|0))|0)|0));
(par=eraseString(par,0,1));
}
zascis.push_back(y);
}
if(((atChar(par,0)>=97)&&(atChar(par,0)<=122))){
zascis.push_back(vstup[((atChar(par,0)-97)|0)]);
(par=eraseString(par,0,1));
}
if((atChar(par,0)==40)){
zasops.push_back(0);
(par=eraseString(par,0,1));
if((atChar(par,0)==45))zascis.push_back(0);
}
(prior=((akce=((-1)|0))|0));
switch(atChar(par,0)){
case 41:
(prior=(0|0));
(akce=(0|0));
break;
case 43:
(prior=(0|0));
(akce=(1|0));
break;
case 45:
(prior=(0|0));
(akce=(2|0));
break;
case 42:
(prior=(2|0));
(akce=(3|0));
break;
case 47:
(prior=(2|0));
(akce=(4|0));
break;
case 37:
(prior=(2|0));
(akce=(5|0));
break;
default:
break;
}
if((akce>=0)){
(y=(zascis.back()|0));
zascis.pop_back();
while((zasops.back()>prior)){
(x=(zascis.back()|0));
switch(zasops.back()){
case 1:
(y=(((x+y)|0)|0));
break;
case 2:
(y=(((x-y)|0)|0));
break;
case 3:
(y=(Math.imul(x,y)|0));
break;
case 4:
if((y!=0))(y=(((x/y)|0)|0));else return true;
break;
case 5:
if((y!=0))(y=(((x%y)|0)|0));else return true;
break;
default:
break;
}
zascis.pop_back();
zasops.pop_back();
}
zascis.push_back(y);
if((akce==0))zasops.pop_back();else zasops.push_back(akce);
(par=eraseString(par,0,1));
}
}
(this.vysl[i]=(zascis[0]|0));
}
return false;
};

// TKonstrukce::znakvretezci — translated in original statement order.
TKonstrukce.prototype.znakvretezci=function(znak,retez){
return (retez.indexOf(String.fromCharCode(znak),0)!=-1);
};

// TKonstrukce::preznacitpromenne — translated in original statement order.
TKonstrukce.prototype.preznacitpromenne=function(net,prav){
let k=0;
let l=0;
let s=prav;
for((l=(0>>>0));(l<prav.length);(l++))if(((atChar(prav,l)>=97)&&(atChar(prav,l)<=122))){
(k=(net.indexOf(String.fromCharCode(atChar(prav,l)),0)>>>0));
(s=setChar(s,l,((((97+(k&255))|0)&255)&255)));
}
return s;
};

// TKonstrukce::syntaktickaanalyza — translated in original statement order.
TKonstrukce.prototype.syntaktickaanalyza=function(x,y){
let axiom=false;
let desetiny=false;
let vstup="";
let zas="";
let nazev="";
let promenne="";
let str="";
let pomstr="";
let cisla="0123456789";
let pismena="abcdefghijklmnopqrstuvwxyz";
let i=0;
let j=0;
let termzavorky=0;
let pocet=0;
let hlaska=0;
let index=0;
let ui1=0;
let c=0;
let d=0;
let p=0;
let ch=0;
let poctyneterm=new CppMap(),poctyparam=new CppMap();
let it1=0;
let it2=0;
let pisprav=new TSlovopravidla();
try{
this.smazatvse();
(pocet=(0|0));
for(let smyc=(0|0);(smyc<2);(smyc++)){
(zas="Y");
(hlaska=((-1)|0));
(promenne="");
(termzavorky=(0|0));
(index=(0>>>0));
if((index<this.text.size()))(vstup=(this.text[index]+"#"));else (vstup="");
while((zas.length>0)){
(ch=(atChar(zas,0)&255));
(zas=eraseString(zas,0,1));
switch(ch){
case 82:
(hlaska=(71|0));
(axiom=Boolean(false));
(str="");
(promenne="");
if((vstup.length==0))break;
if(this.znakvretezci(atChar(vstup,0),(("+"+cisla)+pismena))){
(zas=("!S\"M(MJ`)M?_=>MX"+zas));
break;
}
throw Error("");
case 33:
(hlaska=(94|0));
(c=1);
if(this.znakvretezci(atChar(vstup,0),("+"+cisla))){
(zas=("KCD~M:M"+zas));
break;
}
if(this.znakvretezci(atChar(vstup,0),pismena)){
(zas=("~"+zas));
break;
}
throw Error("");
case 63:
(hlaska=(84|0));
(str="");
if((atChar(vstup,0)==58)){
(zas=(":M§"+zas));
break;
}
if((atChar(vstup,0)==61)){
pisprav.nastavit(0,true);
pisprav.pridatparametr("0");
pisprav.pridatparametr("0");
break;
}
throw Error("");
case 77:
(hlaska=(48|0));
if((vstup.length==0))break;
if(this.znakvretezci(atChar(vstup,0),((":().,+-*/%=><[];"+cisla)+pismena)))break;
if((atChar(vstup,0)==32)){
(zas=(" M"+zas));
break;
}
if((atChar(vstup,0)==35)){
(zas=("#M"+zas));
break;
}
throw Error("");
case 75:
(hlaska=(86|0));
(c=0);
(desetiny=Boolean(false));
if((atChar(vstup,0)==43)){
(zas=("+M"+zas));
break;
}
if(this.znakvretezci(atChar(vstup,0),cisla))break;
throw Error("");
case 67:
(hlaska=(64|0));
if(this.znakvretezci(atChar(vstup,0),cisla)){
(str=(str+vstup.substr(0,1)));
if(desetiny){
if((d>=0.0000000001)){
(c=(c+(((atChar(vstup,0)-48)|0)*d)));
(d=(d*0.1));
}
}else (c=((c*10)+((atChar(vstup,0)-48)|0)));
if((c<=2147483647)){
(zas=((vstup.substr(0,1)+"I")+zas));
break;
}
(hlaska=(103|0));
}
throw Error("");
case 73:
(hlaska=(68|0));
if(this.znakvretezci(atChar(vstup,0),":)# .,+-*/%=><"))break;
if(this.znakvretezci(atChar(vstup,0),cisla)){
(zas=("C"+zas));
break;
}
throw Error("");
case 68:
(hlaska=(83|0));
if(this.znakvretezci(atChar(vstup,0),":# "))break;
(d=0.1);
(desetiny=Boolean(true));
if((atChar(vstup,0)==46)){
(zas=(".C"+zas));
break;
}
throw Error("");
case 83:
(hlaska=(66|0));
if(this.znakvretezci(atChar(vstup,0),pismena)){
(zas=("PL"+zas));
break;
}
throw Error("");
case 76:
(hlaska=(76|0));
if(this.znakvretezci(atChar(vstup,0),"(# "))break;
if(this.znakvretezci(atChar(vstup,0),pismena)){
(zas=("S"+zas));
break;
}
throw Error("");
case 80:
(hlaska=(66|0));
if(this.znakvretezci(atChar(vstup,0),pismena)){
(str=(str+vstup.substr(0,1)));
(zas=(vstup.substr(0,1)+zas));
break;
}
throw Error("");
case 74:
(hlaska=(65|0));
if((smyc==1)){
(it1=(poctyneterm.find(nazev)|0));
(i=((j=(0|0))|0));
for((it2=(poctyneterm.begin()|0));(it2!=it1);(it2++)){
(i=(((i+poctyneterm.valueAt(it2))|0)|0));
(j++);
}
(this.rozsah[j]=(i|0));
for((ui1=(0>>>0));(ui1<poctyneterm.valueAt(it1));(ui1++))if((this.pravdepodobnost[((i+ui1)|0)]==(-1)))break;
(i=(((i+ui1)|0)|0));
(this.pravdepodobnost[i]=p);
}
if((atChar(vstup,0)==41))break;
if(this.znakvretezci(atChar(vstup,0),pismena)){
(zas=("F"+zas));
break;
}
throw Error("");
case 70:
(hlaska=(66|0));
(str="");
if(this.znakvretezci(atChar(vstup,0),pismena)){
(zas=("PMG"+zas));
break;
}
throw Error("");
case 71:
(hlaska=(78|0));
if(this.znakvretezci(atChar(str,0),promenne)){
(hlaska=(127|0));
throw Error("");
}
(promenne=(promenne+String.fromCharCode(atChar(str,0))));
if((atChar(vstup,0)==41))break;
if((atChar(vstup,0)==44)){
(zas=(",MF"+zas));
break;
}
throw Error("");
case 167:
(hlaska=(93|0));
(str="");
if(this.znakvretezci(atChar(vstup,0),(("("+cisla)+pismena))){
(zas=("VO^MV^"+zas));
break;
}
if((atChar(vstup,0)==42)){
pisprav.nastavit(0,true);
pisprav.pridatparametr("0");
pisprav.pridatparametr("0");
(zas=("*M"+zas));
break;
}
throw Error("");
case 86:
(hlaska=(88|0));
if(this.znakvretezci(atChar(vstup,0),(("("+cisla)+pismena))){
(zas=("NB"+zas));
break;
}
throw Error("");
case 66:
(hlaska=(73|0));
if(this.znakvretezci(atChar(vstup,0),"),=><"))break;
if((atChar(vstup,0)==43)){
(str=(str+String.fromCharCode(43)));
(zas=("+MNB"+zas));
break;
}
if((atChar(vstup,0)==45)){
(str=(str+String.fromCharCode(45)));
(zas=("-MNB"+zas));
break;
}
throw Error("");
case 78:
(hlaska=(88|0));
if(this.znakvretezci(atChar(vstup,0),(("("+cisla)+pismena))){
(zas=("EH"+zas));
break;
}
throw Error("");
case 72:
(hlaska=(73|0));
if(this.znakvretezci(atChar(vstup,0),"),+-=><"))break;
if((atChar(vstup,0)==42)){
(str=(str+String.fromCharCode(42)));
(zas=("*MEH"+zas));
break;
}
if((atChar(vstup,0)==47)){
(str=(str+String.fromCharCode(47)));
(zas=("/MEH"+zas));
break;
}
if((atChar(vstup,0)==37)){
(str=(str+String.fromCharCode(37)));
(zas=("%MEH"+zas));
break;
}
throw Error("");
case 69:
(hlaska=(88|0));
(c=0);
(desetiny=Boolean(false));
if((atChar(vstup,0)==40)){
(str=(str+String.fromCharCode(40)));
(zas=("(MU"+zas));
break;
}
if(this.znakvretezci(atChar(vstup,0),cisla)){
(zas=("CM"+zas));
break;
}
if(this.znakvretezci(atChar(vstup,0),pismena)){
if(axiom){
(hlaska=(10|0));
}else {
if(this.znakvretezci(atChar(vstup,0),promenne)){
(zas=("PM"+zas));
break;
}
(hlaska=(50|0));
}
}
throw Error("");
case 85:
(hlaska=(90|0));
if(this.znakvretezci(atChar(vstup,0),(("("+cisla)+pismena))){
(zas=("V$M"+zas));
break;
}
if((atChar(vstup,0)==45)){
(str=(str+String.fromCharCode(45)));
(zas=("-MV$M"+zas));
break;
}
throw Error("");
case 79:
(hlaska=(77|0));
if((atChar(vstup,0)==61)){
pisprav.nastavit(0,true);
(zas=("="+zas));
break;
}
if((atChar(vstup,0)==62)){
(zas=(">\\"+zas));
break;
}
if((atChar(vstup,0)==60)){
(zas=("<|"+zas));
break;
}
throw Error("");
case 92:
(hlaska=(91|0));
if(this.znakvretezci(atChar(vstup,0),(("(# "+cisla)+pismena))){
pisprav.nastavit(1,true);
break;
}
if((atChar(vstup,0)==61)){
pisprav.nastavit(4,true);
(zas=("="+zas));
break;
}
throw Error("");
case 124:
(hlaska=(92|0));
if(this.znakvretezci(atChar(vstup,0),(("(# "+cisla)+pismena))){
pisprav.nastavit(2,true);
break;
}
if((atChar(vstup,0)==62)){
pisprav.nastavit(3,true);
(zas=(">"+zas));
break;
}
if((atChar(vstup,0)==61)){
pisprav.nastavit(5,true);
(zas=("="+zas));
break;
}
throw Error("");
case 89:
(hlaska=(70|0));
(str="");
if((vstup.length==0)){
(zas=("MA"+zas));
break;
}
if(this.znakvretezci(atChar(vstup,0),("# .[]"+pismena))){
(zas=("MA"+zas));
break;
}
throw Error("");
case 65:
(hlaska=(70|0));
(axiom=Boolean(true));
(i=(pocet|0));
if((vstup.length==0))break;
if(this.znakvretezci(atChar(vstup,0),".[]")){
(zas=("T_MX"+zas));
break;
}
if(this.znakvretezci(atChar(vstup,0),pismena)){
(zas=("S\"M(MZ@)_MX"+zas));
break;
}
throw Error("");
case 88:
(hlaska=(72|0));
(str="");
if((atChar(vstup,0)==59)){
(zas=(";MR"+zas));
break;
}
if(this.znakvretezci(atChar(vstup,0),".[]")){
(zas=("T_MX"+zas));
break;
}
if(this.znakvretezci(atChar(vstup,0),pismena)){
(zas=("S\"M(MZ@)_MX"+zas));
break;
}
throw Error("");
case 84:
(hlaska=(82|0));
if((atChar(vstup,0)==46)){
(zas=(".&"+zas));
break;
}
if((atChar(vstup,0)==91)){
pisprav.nastavit(0,true);
(termzavorky++);
(zas=("["+zas));
break;
}
if((atChar(vstup,0)==93)){
pisprav.nastavit(1,true);
(termzavorky--);
if((termzavorky>=0)){
(zas=("]"+zas));
break;
}
(hlaska=(14|0));
}
throw Error("");
case 38:
(hlaska=(49|0));
(j=(0|0));
while(((atChar(vstup,j)>=97)&&(atChar(vstup,j)<=122)))(j++);
(pomstr=vstup.substr(0,j));
if((pomstr==runtime.terminaly[0])){
pisprav.nastavit(2,true);
(zas=((pomstr+"M(MV^,MV^)")+zas));
break;
}
if((pomstr==runtime.terminaly[1])){
pisprav.nastavit(3,true);
(zas=((pomstr+"M(MV^,MV^)")+zas));
break;
}
if((pomstr==runtime.terminaly[2])){
pisprav.nastavit(4,true);
(zas=((pomstr+"M(MV^,MV^)")+zas));
break;
}
if((pomstr==runtime.terminaly[3])){
pisprav.nastavit(5,true);
(zas=((pomstr+"M(MV^,MV^,MV^)")+zas));
break;
}
if((pomstr==runtime.terminaly[4])){
pisprav.nastavit(6,true);
(zas=((pomstr+"M(M)")+zas));
break;
}
if((pomstr==runtime.terminaly[5])){
pisprav.nastavit(7,true);
(zas=((pomstr+"M(M)")+zas));
break;
}
if((pomstr==runtime.terminaly[6])){
pisprav.nastavit(8,true);
(zas=((pomstr+"M(MV^,MV^,MV^)")+zas));
break;
}
if((pomstr==runtime.terminaly[7])){
pisprav.nastavit(9,true);
(zas=((pomstr+"M(MV^)")+zas));
break;
}
if((pomstr==runtime.terminaly[8])){
pisprav.nastavit(10,true);
(zas=((pomstr+"M(M)")+zas));
break;
}
if((pomstr==runtime.terminaly[9])){
pisprav.nastavit(11,true);
(zas=((pomstr+"M(M)")+zas));
break;
}
throw Error("");
case 90:
(hlaska=(89|0));
if((smyc==1)){
(it1=(poctyneterm.find(nazev)|0));
(j=(0|0));
for((it2=(poctyneterm.begin()|0));(it2!=it1);(it2++))(j++);
pisprav.nastavit(j,false);
}
if(this.znakvretezci(atChar(vstup,0),(("("+cisla)+pismena))){
(zas=("W"+zas));
break;
}
if((atChar(vstup,0)==41))break;
throw Error("");
case 87:
(hlaska=(88|0));
(str="");
if(this.znakvretezci(atChar(vstup,0),(("("+cisla)+pismena))){
(zas=("V^Q"+zas));
break;
}
throw Error("");
case 81:
(hlaska=(78|0));
if((atChar(vstup,0)==41))break;
if((atChar(vstup,0)==44)){
(zas=(",MW"+zas));
break;
}
throw Error("");
case 126:
(str="");
if(((c<0)||(c>1))){
(hlaska=(96|0));
throw Error("");
}
(p=c);
break;
case 34:
(nazev=str);
if((smyc==1)){
(j=(poctyneterm[nazev]|0));
if((j==0)){
(hlaska=(44|0));
throw Error("");
}
}
break;
case 96:
if((smyc==0)){
(j=(poctyneterm[nazev]|0));
(poctyneterm[nazev]=(((j+1)|0)|0));
if((j==0)){
(poctyparam[nazev]=(promenne.length|0));
}else {
if((poctyparam[nazev]!=promenne.length)){
(hlaska=(17|0));
throw Error("");
}
}
}
break;
case 36:
(str=(str+String.fromCharCode(41)));
(zas=(")"+zas));
break;
case 95:
if((smyc==1))this.gramatika[i].push_back(pisprav);
break;
case 64:
if((smyc==1)){
if((poctyparam[nazev]!=pisprav.paramstr.size())){
(hlaska=(17|0));
throw Error("");
}
}
break;
case 94:
if((smyc==1))pisprav.pridatparametr(this.preznacitpromenne(promenne,str));
(str="");
break;
default:
if((ch==atChar(vstup,0))){
if((ch==59)){
if((termzavorky>0)){
(hlaska=(28|0));
throw Error("");
}
}
(vstup=eraseString(vstup,0,1));
if((ch==35)){
if((((index+1)|0)<this.text.size())){
(index++);
(vstup=(this.text[index]+"#"));
}else (vstup="");
}
break;
}
throw Error("");
}
}
if((smyc==0)){
(pocet=(0|0));
for((it1=(poctyneterm.begin()|0));(it1!=poctyneterm.end());(it1++))(pocet=(((pocet+poctyneterm.valueAt(it1))|0)|0));
this.rozsah.resize(((poctyneterm.size()+1)|0));
this.pravdepodobnost.assign(pocet,(-1));
this.gramatika.resize(((pocet+1)|0));
(this.rozsah[poctyneterm.size()]=(pocet|0));
}
}
(hlaska=((-1)|0));
}catch(caught){
if((vstup.length==0))(hlaska=(183|0));
(x.value=(((((this.text[index].length+1)|0)-vstup.length)|0)|0));
(y.value=(index|0));
this.smazatvse();
}
this.text.clear();
return hlaska;
};

// THodnoceni::syntaktickaanalyzafunkce — translated in original statement order.
THodnoceni.prototype.syntaktickaanalyzafunkce=function(vstup,x){
let desetiny=false;
let zas="";
let pom="";
let cisla="0123456789";
let i=0;
let j=0;
let zavorky=0;
let abshodnoty=0;
let delkavstupu=0;
let pocetcifer=0;
let hlaska=0;
let d=0;
let m=0;
let ch=0;
try{
(this.funkce="");
(zas="V");
(hlaska=((-1)|0));
(zavorky=((abshodnoty=(0|0))|0));
(delkavstupu=(vstup.length|0));
this.pouzitealg.clear();
while((zas.length>0)){
(ch=(atChar(zas,0)&255));
(zas=eraseString(zas,0,1));
switch(ch){
case 77:
(hlaska=(48|0));
if((vstup.length==0))break;
if((atChar(vstup,0)==32)){
(zas=(" M"+zas));
break;
}
(j=(0|0));
for((i=(0|0));(i<this.pocetslov);(i++))if((vstup.substr(0,this.slova[i].length)==this.slova[i])){
(j=(1|0));
break;
}
for((i=(0|0));(i<this.pocetprom);(i++))if((vstup.substr(0,this.promenne[i].length)==this.promenne[i])){
(j=(1|0));
break;
}
if((j!=0))break;
if(((cisla+"([^*/+-])").indexOf(String.fromCharCode(atChar(vstup,0)),0)!=-1))break;
throw Error("");
case 67:
(hlaska=(64|0));
if((cisla.indexOf(String.fromCharCode(atChar(vstup,0)),0)!=-1)){
(zas=((vstup.substr(0,1)+"I")+zas));
break;
}
throw Error("");
case 73:
(hlaska=(67|0));
if((vstup.length==0))break;
if((cisla.indexOf(String.fromCharCode(atChar(vstup,0)),0)!=-1)){
(zas=("C"+zas));
break;
}
(pom=" ^*/+-]).");
if((pom.indexOf(String.fromCharCode(atChar(vstup,0)),0)!=-1))break;
throw Error("");
case 68:
(hlaska=(64|0));
(d=0.0);
(desetiny=Boolean(false));
(pocetcifer=(0|0));
if((cisla.indexOf(String.fromCharCode(atChar(vstup,0)),0)!=-1)){
(zas=("CJ"+zas));
break;
}
throw Error("");
case 74:
(hlaska=(75|0));
if((vstup.length==0))break;
if((atChar(vstup,0)==46)){
(zas=(".C"+zas));
break;
}
(pom=" ^*/+-])");
if((pom.indexOf(String.fromCharCode(atChar(vstup,0)),0)!=-1))break;
throw Error("");
case 80:
(hlaska=(85|0));
(j=((-1)|0));
for((i=(0|0));(i<this.pocetprom);(i++))if((vstup.substr(0,this.promenne[i].length)==this.promenne[i])){
if(((j==(-1))||(this.promenne[j].length<this.promenne[i].length)))(j=(i|0));
}
if((j!=(-1))){
(this.funkce=(this.funkce+String.fromCharCode((((97+j)|0)&255))));
this.pouzitealg.push_back(this.promalg[j]);
(vstup=eraseString(vstup,0,this.promenne[j].length));
break;
}
throw Error("");
case 86:
(hlaska=(87|0));
(j=(0|0));
for((i=(0|0));(i<this.pocetslov);(i++))if((vstup.substr(0,this.slova[i].length)==this.slova[i])){
(j=(1|0));
break;
}
for((i=(0|0));(i<this.pocetprom);(i++))if((vstup.substr(0,this.promenne[i].length)==this.promenne[i])){
(j=(1|0));
break;
}
if((j!=0)){
(zas=("NB"+zas));
break;
}
if(((cisla+"([").indexOf(String.fromCharCode(atChar(vstup,0)),0)!=-1)){
(zas=("NB"+zas));
break;
}
throw Error("");
case 66:
(hlaska=(80|0));
if((vstup.length==0))break;
(pom="])");
if((pom.indexOf(String.fromCharCode(atChar(vstup,0)),0)!=-1))break;
if((atChar(vstup,0)==43)){
(zas=("+MNB"+zas));
break;
}
if((atChar(vstup,0)==45)){
(zas=("-MNB"+zas));
break;
}
throw Error("");
case 78:
(hlaska=(87|0));
(j=(0|0));
for((i=(0|0));(i<this.pocetslov);(i++))if((vstup.substr(0,this.slova[i].length)==this.slova[i])){
(j=(1|0));
break;
}
for((i=(0|0));(i<this.pocetprom);(i++))if((vstup.substr(0,this.promenne[i].length)==this.promenne[i])){
(j=(1|0));
break;
}
if((j!=0)){
(zas=("QH"+zas));
break;
}
if(((cisla+"([").indexOf(String.fromCharCode(atChar(vstup,0)),0)!=-1)){
(zas=("QH"+zas));
break;
}
throw Error("");
case 72:
(hlaska=(79|0));
if((vstup.length==0))break;
(pom="+-])");
if((pom.indexOf(String.fromCharCode(atChar(vstup,0)),0)!=-1))break;
if((atChar(vstup,0)==42)){
(zas=("*MQH"+zas));
break;
}
if((atChar(vstup,0)==47)){
(zas=("/MQH"+zas));
break;
}
throw Error("");
case 81:
(hlaska=(87|0));
(j=(0|0));
for((i=(0|0));(i<this.pocetslov);(i++))if((vstup.substr(0,this.slova[i].length)==this.slova[i])){
(j=(1|0));
break;
}
for((i=(0|0));(i<this.pocetprom);(i++))if((vstup.substr(0,this.promenne[i].length)==this.promenne[i])){
(j=(1|0));
break;
}
if((j!=0)){
(zas=("EX"+zas));
break;
}
if(((cisla+"([").indexOf(String.fromCharCode(atChar(vstup,0)),0)!=-1)){
(zas=("EX"+zas));
break;
}
throw Error("");
case 88:
(hlaska=(74|0));
if((vstup.length==0))break;
(pom="*/+-])");
if((pom.indexOf(String.fromCharCode(atChar(vstup,0)),0)!=-1))break;
if((atChar(vstup,0)==94)){
(zas=("^MEX"+zas));
break;
}
throw Error("");
case 69:
(hlaska=(87|0));
(j=(0|0));
for((i=(0|0));(i<this.pocetslov);(i++))if((vstup.substr(0,this.slova[i].length)==this.slova[i])){
(j=(1|0));
break;
}
if((j!=0)){
(zas=("Y(MU"+zas));
break;
}
for((i=(0|0));(i<this.pocetprom);(i++))if((vstup.substr(0,this.promenne[i].length)==this.promenne[i])){
(j=(1|0));
break;
}
if((j!=0)){
(zas=("PM"+zas));
break;
}
if((cisla.indexOf(String.fromCharCode(atChar(vstup,0)),0)!=-1)){
(zas=("DM"+zas));
break;
}
if((atChar(vstup,0)==40)){
(zas=("Y(MU"+zas));
break;
}
if((atChar(vstup,0)==91)){
(zas=("[MW"+zas));
break;
}
throw Error("");
case 85:
(hlaska=(81|0));
(j=(0|0));
for((i=(0|0));(i<this.pocetslov);(i++))if((vstup.substr(0,this.slova[i].length)==this.slova[i])){
(j=(1|0));
break;
}
for((i=(0|0));(i<this.pocetprom);(i++))if((vstup.substr(0,this.promenne[i].length)==this.promenne[i])){
(j=(1|0));
break;
}
if((j!=0)){
(zas=("V)M"+zas));
break;
}
if(((cisla+"([").indexOf(String.fromCharCode(atChar(vstup,0)),0)!=-1)){
(zas=("V)M"+zas));
break;
}
if((atChar(vstup,0)==45)){
(zas=("-MV)M"+zas));
break;
}
throw Error("");
case 87:
(hlaska=(81|0));
(j=(0|0));
for((i=(0|0));(i<this.pocetslov);(i++))if((vstup.substr(0,this.slova[i].length)==this.slova[i])){
(j=(1|0));
break;
}
for((i=(0|0));(i<this.pocetprom);(i++))if((vstup.substr(0,this.promenne[i].length)==this.promenne[i])){
(j=(1|0));
break;
}
if((j!=0)){
(zas=("V]M"+zas));
break;
}
if(((cisla+"([").indexOf(String.fromCharCode(atChar(vstup,0)),0)!=-1)){
(zas=("V]M"+zas));
break;
}
if((atChar(vstup,0)==45)){
(zas=("-MV]M"+zas));
break;
}
throw Error("");
case 89:
(hlaska=(69|0));
if((atChar(vstup,0)==40))break;
(j=((-1)|0));
for((i=(0|0));(i<this.pocetslov);(i++))if((vstup.substr(0,this.slova[i].length)==this.slova[i])){
(j=(i|0));
break;
}
if((j>=0)){
(this.funkce=(this.funkce+this.preklady.substr(j,1)));
(vstup=eraseString(vstup,0,this.slova[j].length));
(zas=("M"+zas));
break;
}
throw Error("");
default:
if((ch!=atChar(vstup,0)))throw Error("");
if((ch==46)){
(desetiny=Boolean(true));
(m=0.1);
}
if((cisla.indexOf(String.fromCharCode(ch),0)!=-1)){
(i=(hlaska|0));
(hlaska=(103|0));
(pocetcifer++);
if((pocetcifer>15))throw Error("");
if(desetiny){
(d=(d+(m*((ch-48)|0))));
(m=(m*0.1));
}else {
(d=((d*10.0)+((ch-48)|0)));
}
(hlaska=(i|0));
}
if((ch==40))(zavorky++);
if((ch==41))(zavorky--);
if((ch==91))(abshodnoty++);
if((ch==93))(abshodnoty--);
if((zavorky<0)){
(hlaska=(30|0));
throw Error("");
}
if((abshodnoty<0)){
(hlaska=(32|0));
throw Error("");
}
if((ch!=32))(this.funkce=(this.funkce+String.fromCharCode(ch)));
(vstup=eraseString(vstup,0,1));
break;
}
}
if((zavorky>0)){
(hlaska=(29|0));
throw Error("");
}
if((abshodnoty>0)){
(hlaska=(31|0));
throw Error("");
}
(hlaska=((-1)|0));
this.pouzitealg.sort((a,b)=>a-b);
(i=(((uniqueVector(this.pouzitealg)-this.pouzitealg.begin())|0)|0));
this.pouzitealg.resize(i);
}catch(caught){
if((vstup.length==0))(hlaska=(183|0));
(x.value=(((delkavstupu-vstup.length)|0)|0));
}
return hlaska;
};

// THodnoceni::vyhodnotitfunkci — translated in original statement order.
THodnoceni.prototype.vyhodnotitfunkci=function(vstup,vysledek){
let d=0;
let m=0;
let zasops=vec("int");
let zascis=vec("double");
let fce="";
let akce=0;
let prior=0;
try{
(fce=(("("+this.funkce)+")"));
zasops.clear();
zasops.reserve(fce.length);
zascis.clear();
zascis.reserve(fce.length);
while((fce.length>0)){
if(((atChar(fce,0)>=48)&&(atChar(fce,0)<=57))){
(d=0.0);
while(((atChar(fce,0)>=48)&&(atChar(fce,0)<=57))){
(d=((d*10.0)+((atChar(fce,0)-48)|0)));
(fce=eraseString(fce,0,1));
}
if((atChar(fce,0)==46)){
(fce=eraseString(fce,0,1));
(m=0.1);
while(((atChar(fce,0)>=48)&&(atChar(fce,0)<=57))){
(d=(d+(m*((atChar(fce,0)-48)|0))));
(m=(m*0.1));
(fce=eraseString(fce,0,1));
}
}
zascis.push_back(d);
}
if(((atChar(fce,0)>=97)&&(atChar(fce,0)<=122))){
zascis.push_back(vstup[((atChar(fce,0)-97)|0)]);
(fce=eraseString(fce,0,1));
}
if(((atChar(fce,0)==40)||(atChar(fce,0)==91))){
zasops.push_back(0);
(fce=eraseString(fce,0,1));
if((atChar(fce,0)==45))zascis.push_back(0.0);
}
if((this.preklady.indexOf(String.fromCharCode(atChar(fce,0)),0)!=-1)){
zasops.push_back(((this.preklady.indexOf(String.fromCharCode(atChar(fce,0)),0)+6)|0));
(fce=eraseString(fce,0,1));
}
(prior=((akce=((-1)|0))|0));
switch(atChar(fce,0)){
case 41:
(prior=(0|0));
(akce=(0|0));
break;
case 93:
(prior=(0|0));
(akce=(0|0));
break;
case 43:
(prior=(0|0));
(akce=(1|0));
break;
case 45:
(prior=(0|0));
(akce=(2|0));
break;
case 42:
(prior=(2|0));
(akce=(3|0));
break;
case 47:
(prior=(2|0));
(akce=(4|0));
break;
case 94:
(prior=(4|0));
(akce=(5|0));
break;
default:
break;
}
if((akce>=0)){
(m=zascis.back());
zascis.pop_back();
while((zasops.back()>prior)){
(d=zascis.back());
switch(zasops.back()){
case 1:
(m=(d+m));
break;
case 2:
(m=(d-m));
break;
case 3:
(m=(d*m));
break;
case 4:
if((m!=0.0))(m=(d/m));else throw Error("");
case 5:
if(((d==0.0)&&(m>0.0))){
(m=0.0);
break;
}
if((d>0.0)){
(d=(m*Math.log(d)));
if((d>37.0))throw Error("");
(m=Math.exp(d));
break;
}
if(((d<0.0)&&(Math.floor(Math.abs(m))==Math.abs(m)))){
(d=(m*Math.log(Math.abs(d))));
if((d>37.0))throw Error("");
if((Math.floor(Math.abs((m/2)))==Math.abs((m/2))))(m=Math.exp(d));else (m=(-Math.exp(d)));
break;
}
throw Error("");
default:
break;
}
if((Math.abs(m)<1e-16))(m=0.0);
if((Math.abs(m)>1e16))throw Error("");
zascis.pop_back();
zasops.pop_back();
}
if((akce==0)){
zasops.pop_back();
if((atChar(fce,0)==41)){
if((zasops.size()>0)){
switch(zasops.back()){
case 6:
if((m>0.0)){
(m=Math.log(m));
zasops.pop_back();
break;
}
throw Error("");
case 7:
if((m>0.0)){
(m=(Math.log(m)/Math.log(2)));
zasops.pop_back();
break;
}
throw Error("");
case 8:
if((m>0.0)){
(m=Math.log10(m));
zasops.pop_back();
break;
}
throw Error("");
case 9:
(m=Math.cos((m-(Math.PI/2))));
zasops.pop_back();
break;
case 10:
(m=Math.cos(m));
zasops.pop_back();
break;
case 11:
(m=Math.tan(m));
zasops.pop_back();
break;
case 12:
if((Math.abs(m)<=1)){
(m=Math.asin(m));
zasops.pop_back();
break;
}
throw Error("");
case 13:
if((Math.abs(m)<=1)){
(m=Math.acos(m));
zasops.pop_back();
break;
}
throw Error("");
case 14:
(m=Math.atan(m));
zasops.pop_back();
break;
default:
break;
}
}
}
if((atChar(fce,0)==93))(m=Math.abs(m));
}else zasops.push_back(akce);
if((Math.abs(m)<1e-16))(m=0.0);
if((Math.abs(m)>1e16))throw Error("");
zascis.push_back(m);
(fce=eraseString(fce,0,1));
}
}
(vysledek.value=zascis[0]);
}catch(caught){
return false;
}
return true;
};

// TProjekt::pricistsymetrii — translated in original statement order.
TProjekt.prototype.pricistsymetrii=function(s,o,sym){
if((((o.value==1)||(o.value==2))&&((sym==1)||(sym==2))))(o.value=(((3-o.value)|0)|0));
(s.value=((s.value^sym)|0));
};

// TProjekt::pricistotoceni — translated in original statement order.
TProjekt.prototype.pricistotoceni=function(s,o,ot){
let pom=(o.value|0);
if((o.value>1))(o.value=(((3-ot)|0)|0));else (o.value=(ot|0));
if(((pom==1)||(pom==2)))(o.value=(((((Math.imul(o.value,2)+1)|0)%5)|0)|0));
};

// TProjekt::umistitprvekvsymetrii — translated in original statement order.
TProjekt.prototype.umistitprvekvsymetrii=function(index,x,y,sym,ot,preklop,pocetakci,h,s,l,pole){
let typ=(this.obraz.typsymetrie|0);
if((pocetakci>0)){
if((typ==0)){
if((preklop<4))this.pricistsymetrii(ref(()=>sym,v=>sym=v),ref(()=>ot,v=>ot=v),preklop);else {
if((preklop!=6))this.pricistsymetrii(ref(()=>sym,v=>sym=v),ref(()=>ot,v=>ot=v),1);
this.pricistotoceni(ref(()=>sym,v=>sym=v),ref(()=>ot,v=>ot=v),((preklop-3)|0));
}
}
if(((typ>1)&&(typ<5))){
for(let i=(0|0);(i<pocetakci);(i++))this.pricistotoceni(ref(()=>sym,v=>sym=v),ref(()=>ot,v=>ot=v),((typ-1)|0));
}
}
if(((this.generovani.nastaveni&2)!=0))this.obraz.odebratprvek(x,y);
if((this.obraz.obsazeni(x,y)==null)){
this.obraz.pridatprvek(new TPrvekobrazu(index,sym,ot,this.obraz.akcesymetrie,pocetakci,h,s,l),x,y);
if((pole!=null)){
if((preklop>3))(preklop=(((preklop-3)|0)|0));
(preklop=((preklop<<1)|0));
(pole[preklop]=(x|0));
(pole[((preklop+1)|0)]=(y|0));
}
}
};

// TProjekt::ulozitprvekobrazu — translated in original statement order.
TProjekt.prototype.ulozitprvekobrazu=function(index,x,y,sym,ot,boo,h,s,l,pole){
let i=0;
let roz=(this.obraz.rozmermatice|0);
let preklop=(this.obraz.symetrie|0);
this.umistitprvekvsymetrii(index,x,y,sym,ot,0,0,h,s,l,pole);
if(boo){
switch(preklop){
case 3:
this.umistitprvekvsymetrii(index,((((roz-1)|0)-x)|0),((((roz-1)|0)-y)|0),sym,ot,3,2,h,s,l,pole);
case 1:
this.umistitprvekvsymetrii(index,x,((((roz-1)|0)-y)|0),sym,ot,1,1,h,s,l,pole);
if((preklop==1))break;
case 2:
this.umistitprvekvsymetrii(index,((((roz-1)|0)-x)|0),y,sym,ot,2,1,h,s,l,pole);
break;
case 6:
this.umistitprvekvsymetrii(index,((((roz-1)|0)-x)|0),((((roz-1)|0)-y)|0),sym,ot,6,2,h,s,l,pole);
case 4:
this.umistitprvekvsymetrii(index,y,x,sym,ot,4,1,h,s,l,pole);
if((preklop==4))break;
case 5:
this.umistitprvekvsymetrii(index,((((roz-1)|0)-y)|0),((((roz-1)|0)-x)|0),sym,ot,5,1,h,s,l,pole);
break;
case 7:
(i=((((((((x<<1)/roz)|0)+(((y<<1)/roz)|0))|0)%2)|0)|0));
this.umistitprvekvsymetrii(index,((((roz-1)|0)-y)|0),x,sym,ot,((2-i)|0),1,h,s,l,pole);
this.umistitprvekvsymetrii(index,((((roz-1)|0)-x)|0),((((roz-1)|0)-y)|0),sym,ot,3,2,h,s,l,pole);
this.umistitprvekvsymetrii(index,y,((((roz-1)|0)-x)|0),sym,ot,((1+i)|0),3,h,s,l,pole);
break;
case 8:
(i=((((((((x<<1)/roz)|0)+(((y<<1)/roz)|0))|0)%2)|0)|0));
this.umistitprvekvsymetrii(index,y,((((roz-1)|0)-x)|0),sym,ot,((1+i)|0),1,h,s,l,pole);
this.umistitprvekvsymetrii(index,((((roz-1)|0)-x)|0),((((roz-1)|0)-y)|0),sym,ot,3,2,h,s,l,pole);
this.umistitprvekvsymetrii(index,((((roz-1)|0)-y)|0),x,sym,ot,((2-i)|0),3,h,s,l,pole);
break;
default:
break;
}
}
};

// TProjekt::rgb2hsl — translated in original statement order.
TProjekt.prototype.rgb2hsl=function(r,g,b,h,s,l){
let delta=0;
let min=0;
let max=0;
let hue=0;
let light=0;
let sat=0;
let red=(r/255.0);
let green=(g/255.0);
let blue=(b/255.0);
(max=(min=red));
if((min>green))(min=green);
if((min>blue))(min=blue);
if((max<green))(max=green);
if((max<blue))(max=blue);
(delta=(max-min));
(light=((max+min)/2.0));
if((max==min))(sat=(hue=0.0));else {
if((light<0.5))(sat=(delta/(max+min)));else (sat=(delta/((2.0-max)-min)));
if((red==max))(hue=((green-blue)/delta));else if((green==max))(hue=(2.0+((blue-red)/delta)));else (hue=(4.0+((red-green)/delta)));
(hue=(hue/6.0));
if((hue<0.0))(hue=(hue+1.0));
}
(h.value=(((hue*255.0)&255)&255));
if((((hue*255.0)-h.value)>=0.5))(h.value++);
(s.value=(((sat*255.0)&255)&255));
if((((sat*255.0)-s.value)>=0.5))(s.value++);
(l.value=(((light*255.0)&255)&255));
if((((light*255.0)-l.value)>=0.5))(l.value++);
};

// TProjekt::hue2rgb — translated in original statement order.
TProjekt.prototype.hue2rgb=function(m1,m2,h){
let b=0;
if((h<0.0))(h=(h+1.0));
if((h>1.0))(h=(h-1.0));
if(((6.0*h)<1.0)){
(h=(m1+(((m2-m1)*h)*6.0)));
(b=(((h*255.0)&255)&255));
if((((h*255.0)-b)>=0.5))(b++);
return b;
}
if(((2.0*h)<1.0)){
(b=(((m2*255.0)&255)&255));
if((((m2*255.0)-b)>=0.5))(b++);
return b;
}
if(((3.0*h)<2.0)){
(h=(m1+(((m2-m1)*((2.0/3.0)-h))*6.0)));
(b=(((h*255.0)&255)&255));
if((((h*255.0)-b)>=0.5))(b++);
return b;
}
(b=(((m1*255.0)&255)&255));
if((((m1*255.0)-b)>=0.5))(b++);
return b;
};

// TProjekt::hsl2rgb — translated in original statement order.
TProjekt.prototype.hsl2rgb=function(h,s,l,r,g,b){
let m1=0;
let m2=0;
let hue=(h/255.0);
let sat=(s/255.0);
let light=(l/255.0);
if((s==0))(r.value=((g.value=((b.value=(l&255))&255))&255));else {
if((light<=0.5))(m2=(light*(1.0+sat)));else (m2=((light+sat)-(light*sat)));
(m1=((2.0*light)-m2));
(r.value=(this.hue2rgb(m1,m2,(hue+(1.0/3.0)))&255));
(g.value=(this.hue2rgb(m1,m2,hue)&255));
(b.value=(this.hue2rgb(m1,m2,(hue-(1.0/3.0)))&255));
}
};

