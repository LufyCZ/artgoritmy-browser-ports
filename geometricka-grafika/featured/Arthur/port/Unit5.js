import {TSlovopravidla,TSlovovety,TSymbol,TPrvekobrazu,TObraz,TKonstrukce,TEvokace,TGenerovani,THodnoceni,TProjekt,TVirtualThread} from './models.js';
import {runtime,ref,vec,vecOf,arrayOf,copy,ptr,CppMap,setChar,eraseString,atChar,uniqueVector} from './runtime.js';
import './Unit4.js';
export {TVirtualThread};
// TVirtualThread::startgenerovani — translated in original statement order.
TVirtualThread.prototype.startgenerovani=function*(){
let axiomindex=(((this.k.gramatika.size()-1)|0)|0);
this.g.veta.clear();
for((this.j=(0>>>0));(this.j<this.k.gramatika[axiomindex].size());(this.j++)){if((++this.ticks&2047)===0)yield;{
(this.chyba=Boolean(this.k.gramatika[axiomindex][this.j].spoctiparam(null)));
if(this.chyba){
this.g.veta.clear();
return ;
}
this.g.veta.push_back(new TSlovovety(this.k.gramatika[axiomindex][this.j].ID,this.k.gramatika[axiomindex][this.j].terminal,this.k.gramatika[axiomindex][this.j].vysl));
}}
(this.pocitadlo=(0|0));
(this.maxiteraci=(this.g.pocetiteraci|0));
(this.a=(0|0));
(this.b=(0|0));
(this.velikostx=(this.o.rozmermatice|0));
(this.velikosty=(this.o.rozmermatice|0));
(this.x0=(0|0));
(this.y0=(0|0));
switch(this.o.symetrie){
case 1:
(this.velikosty=((((this.o.rozmermatice+1)|0)>>1)|0));
if((this.g.kde==1))(this.y0=((this.o.rozmermatice>>1)|0));
break;
case 2:
(this.velikostx=((((this.o.rozmermatice+1)|0)>>1)|0));
if((this.g.kde==1))(this.x0=((this.o.rozmermatice>>1)|0));
break;
case 7:
case 8:
case 3:
(this.velikostx=((((this.o.rozmermatice+1)|0)>>1)|0));
(this.velikosty=((((this.o.rozmermatice+1)|0)>>1)|0));
if((this.g.kde>=2))(this.x0=((this.o.rozmermatice>>1)|0));
if(((this.g.kde&1)!=0))(this.y0=((this.o.rozmermatice>>1)|0));
break;
case 5:
if((this.g.kde==1))(this.b=(((this.o.rozmermatice-1)|0)|0));
break;
case 6:
if((this.g.kde==3)){
(this.a=((((this.o.rozmermatice-1)|0)>>1)|0));
(this.x0=((this.o.rozmermatice>>1)|0));
}
if((this.g.kde==1)){
(this.b=((((this.o.rozmermatice-1)|0)>>1)|0));
(this.y0=((this.o.rozmermatice>>1)|0));
}
break;
default:
break;
}
(this.rnd=32767);
(yield* this.initevokacnichvektoru());
if(this.vypishlasek){
(this.status=runtime.texty[97]);
this.sync(this.vypisstavu);
}
(yield* this.generujicivypocet(this.a,this.b,1,0));
this.g.veta.clear();
this.preferpocty.clear();
this.poctysymbolu.clear();
this.pouzitebarvy.clear();
this.kontrasty.clear();
};

// TVirtualThread::generujicivypocet — translated in original statement order.
TVirtualThread.prototype.generujicivypocet=function*(x,y,smerx,smery){
while((((this.g.veta.size()!=0)&&(this.pocitadlo<this.maxiteraci))&&(!this.chyba))){if((++this.ticks&2047)===0)yield;{
(this.pocitadlo++);
if(this.Terminated)(this.pocitadlo=(this.maxiteraci|0));
(this.slovo=copy(this.g.veta.front()));
this.g.veta.pop_front();
if(this.slovo.terminal){
switch(this.slovo.ID){
case 0:
try{
(yield* this.generujicivypocet(x,y,smerx,smery));
}catch(caught){
throw caught;
}
break;
case 1:
return ;
case 2:
(smerx=(((this.slovo.hodnoty[0]-x)|0)|0));
(smery=(((this.slovo.hodnoty[1]-y)|0)|0));
(x=(this.slovo.hodnoty[0]|0));
(y=(this.slovo.hodnoty[1]|0));
if((this.g.nastaveni&(1!=0)))(yield* this.prepocitatxy(ref(()=>x,v=>x=v),ref(()=>y,v=>y=v)));else (this.chyba=Boolean((yield* this.testxy(((x+this.x0)|0),((y+this.y0)|0)))));
if(this.chyba)(this.hlaska=(26|0));
break;
case 3:
(smerx=(this.slovo.hodnoty[0]|0));
(smery=(this.slovo.hodnoty[1]|0));
(x=(((x+smerx)|0)|0));
(y=(((y+smery)|0)|0));
if((this.g.nastaveni&(1!=0)))(yield* this.prepocitatxy(ref(()=>x,v=>x=v),ref(()=>y,v=>y=v)));else (this.chyba=Boolean((yield* this.testxy(((x+this.x0)|0),((y+this.y0)|0)))));
if(this.chyba)(this.hlaska=(26|0));
break;
case 4:
(this.bx=this.slovo.hodnoty[0]);
(this.by=(-this.slovo.hodnoty[1]));
(this.cx=smerx);
(this.cy=smery);
(this.v1=Math.sqrt(((this.bx*this.bx)+(this.by*this.by))));
(this.v2=Math.sqrt(((this.cx*this.cx)+(this.cy*this.cy))));
if(((this.v1==0.0)||(this.v2==0.0))){
(this.cx=0.0);
(this.cy=0.0);
}else {
(this.bx=(this.bx/this.v1));
(this.by=(this.by/this.v1));
(this.cx=(this.cx/this.v2));
(this.cy=(this.cy/this.v2));
if((this.by==0.0)){
if((this.bx>0.0)){
(this.v3=(-this.cy));
(this.cy=this.cx);
(this.cx=this.v3);
}else {
(this.v3=this.cy);
(this.cy=(-this.cx));
(this.cx=this.v3);
}
}else {
(this.cy=(((this.cx*this.bx)/((this.bx*this.bx)+(this.by*this.by)))-(this.cy*this.by)));
(this.cx=(((-this.cx)+(this.cy*this.bx))/this.by));
}
}
(this.v3=Math.abs((this.cx*this.v1)));
if((this.v3>((2147483647-1)|0)))(this.chyba=Boolean(true));else {
if((this.cx>=0))(this.zn=(1|0));else (this.zn=((-1)|0));
if(((Math.ceil(this.v3)-this.v3)<=0.5))(this.v3=Math.ceil(this.v3));
(smerx=(Math.imul(this.zn,(this.v3|0))|0));
}
(this.v3=Math.abs((this.cy*this.v1)));
if((this.v3>((2147483647-1)|0)))(this.chyba=Boolean(true));else {
if((this.cy>=0))(this.zn=(1|0));else (this.zn=((-1)|0));
if(((Math.ceil(this.v3)-this.v3)<=0.5))(this.v3=Math.ceil(this.v3));
(smery=(Math.imul(this.zn,(this.v3|0))|0));
}
if(this.chyba)(this.hlaska=(95|0));else {
(x=(((x+smerx)|0)|0));
(y=(((y+smery)|0)|0));
if((this.g.nastaveni&(1!=0)))(yield* this.prepocitatxy(ref(()=>x,v=>x=v),ref(()=>y,v=>y=v)));else (this.chyba=Boolean((yield* this.testxy(((x+this.x0)|0),((y+this.y0)|0)))));
if(this.chyba)(this.hlaska=(26|0));
}
break;
case 5:
(yield* this.umistit((-1),((x+this.x0)|0),((y+this.y0)|0),0,0,(((((Math.abs(this.slovo.hodnoty[0])%360)|0)/359.0)*255.0)&255),(((((((((Math.abs(this.slovo.hodnoty[1])-1)|0)%100)|0)+1)|0)/100.0)*255.0)&255),(((((((((Math.abs(this.slovo.hodnoty[2])-1)|0)%100)|0)+1)|0)/100.0)*255.0)&255)));
break;
case 6:
(this.zn=((yield* this.hslokoli(((x+this.x0)|0),((y+this.y0)|0),this.pole))|0));
(this.c=((((((Math.imul((this.e.jas|0),255)/100)|0)<<1)-this.globjas)|0)|0));
if((this.c<0))(this.c=(0|0));
if((this.c>255))(this.c=(255|0));
if(((this.zn!=0)&&(this.e.priority[0]>this.e.priority[2]))){
this.pomvect.assign(256,0);
for((this.i=(0|0));(this.i<256);(this.i++)){if((++this.ticks&2047)===0)yield;(this.pomvect[this.i]=(this.i|0));}
(yield* this.kontrastbarev(2,(-1),(-1),this.pole,this.pomvect));
(this.l=(256|0));
for((this.i=(((this.pomvect.size()-1)|0)|0));(this.i>=0);(this.i--)){if((++this.ticks&2047)===0)yield;if((this.l>Math.abs(((this.pomvect[this.i]-this.c)|0))))(this.l=(Math.abs(((this.pomvect[this.i]-this.c)|0))|0));}
for((this.i=(((this.pomvect.size()-1)|0)|0));(this.i>=0);(this.i--)){if((++this.ticks&2047)===0)yield;if((this.l!=Math.abs(((this.pomvect[this.i]-this.c)|0))))this.pomvect.erase(((this.pomvect.begin()+this.i)|0));}
if((this.pomvect.size()==0)){
(this.hlaska=(129|0));
(this.chyba=Boolean(true));
break;
}
(this.c=(this.pomvect[((this.rand()%this.pomvect.size())|0)]|0));
}
this.pomvect.assign(256,0);
(this.a=(0|0));
for((this.i=(0|0));(this.i<256);(this.i++)){if((++this.ticks&2047)===0)yield;{
(this.pomvect[this.i]=(this.i|0));
if((this.pouzitebarvy[this.i]>0))(this.a++);
}}
if(((this.zn==0)||(this.e.priority[1]<this.e.priority[2]))){
if(((Math.imul(this.a,100)>>8)>=(this.e.barevnost|0))){
for((this.i=(((this.pomvect.size()-1)|0)|0));(this.i>=0);(this.i--)){if((++this.ticks&2047)===0)yield;if((this.pouzitebarvy[this.pomvect[this.i]]==0))this.pomvect.erase(((this.pomvect.begin()+this.i)|0));}
}else {
(this.l=(0|0));
for((this.i=(((this.pomvect.size()-1)|0)|0));(this.i>=0);(this.i--)){if((++this.ticks&2047)===0)yield;if((this.pouzitebarvy[this.pomvect[this.i]]==0))(this.l++);}
if((this.l>0))for((this.i=(((this.pomvect.size()-1)|0)|0));(this.i>=0);(this.i--)){if((++this.ticks&2047)===0)yield;if((this.pouzitebarvy[this.pomvect[this.i]]>0))this.pomvect.erase(((this.pomvect.begin()+this.i)|0));}
}
if((this.zn!=0))(yield* this.kontrastbarev(0,(-1),(-1),this.pole,this.pomvect));
}else {
(yield* this.kontrastbarev(0,(-1),(-1),this.pole,this.pomvect));
if(((Math.imul(this.a,100)>>8)>=(this.e.barevnost|0))){
for((this.i=(((this.pomvect.size()-1)|0)|0));(this.i>=0);(this.i--)){if((++this.ticks&2047)===0)yield;if((this.pouzitebarvy[this.pomvect[this.i]]==0))this.pomvect.erase(((this.pomvect.begin()+this.i)|0));}
}else {
(this.l=(0|0));
for((this.i=(((this.pomvect.size()-1)|0)|0));(this.i>=0);(this.i--)){if((++this.ticks&2047)===0)yield;if((this.pouzitebarvy[this.pomvect[this.i]]==0))(this.l++);}
if((this.l>0))for((this.i=(((this.pomvect.size()-1)|0)|0));(this.i>=0);(this.i--)){if((++this.ticks&2047)===0)yield;if((this.pouzitebarvy[this.pomvect[this.i]]>0))this.pomvect.erase(((this.pomvect.begin()+this.i)|0));}
}
}
if((this.pomvect.size()==0)){
(this.hlaska=(128|0));
(this.chyba=Boolean(true));
break;
}
(this.a=(this.pomvect[((this.rand()%this.pomvect.size())|0)]|0));
if((this.zn==0)){
(this.b=(((Math.imul(((((50-((this.e.kontrast|0)>>1))|0)+((this.rand()%(((this.e.kontrast|0)+1)|0))|0))|0),255)/100)|0)|0));
}else {
this.pomvect.assign(256,0);
for((this.l=(0|0));(this.l<256);(this.l++)){if((++this.ticks&2047)===0)yield;(this.pomvect[this.l]=(this.l|0));}
for((this.l=(0|0));(this.l<12);(this.l=(((this.l+3)|0)|0))){if((++this.ticks&2047)===0)yield;{
if((this.pole[this.l]!=(-1))){
this.proj.hsl2rgb(((this.pole[this.l]&255)&255),((this.pole[((this.l+1)|0)]&255)&255),((this.pole[((this.l+2)|0)]&255)&255),ref(()=>this.rgb[0],v=>this.rgb[0]=v),ref(()=>this.rgb[1],v=>this.rgb[1]=v),ref(()=>this.rgb[2],v=>this.rgb[2]=v));
for((this.i=(0|0));(this.i<3);(this.i++)){if((++this.ticks&2047)===0)yield;(this.pole[((this.l+this.i)|0)]=(((this.rgb[this.i]|0)|(this.pole[((this.l+this.i)|0)]&(~255)))|0));}
}
}}
(yield* this.kontrastbarev(1,this.a,this.c,this.pole,this.pomvect));
if((this.pomvect.size()==0)){
(this.hlaska=(130|0));
(this.chyba=Boolean(true));
break;
}
(this.b=(this.pomvect[((this.rand()%this.pomvect.size())|0)]|0));
}
(yield* this.umistit((-1),((x+this.x0)|0),((y+this.y0)|0),0,0,((this.a&255)&255),((this.b&255)&255),((this.c&255)&255)));
break;
case 7:
(yield* this.umistit(...[((this.rand()&255)&255),((this.rand()&255)&255),((this.rand()&255)&255),0,0,((y+this.y0)|0),((x+this.x0)|0),(-1)].reverse()));
break;
case 8:
if(((this.slovo.hodnoty[0]<1)||(this.slovo.hodnoty[0]>this.pocsym))){
(this.hlaska=(22|0));
(this.chyba=Boolean(true));
break;
}
if(((this.slovo.hodnoty[1]<1)||(this.slovo.hodnoty[1]>4))){
(this.hlaska=(23|0));
(this.chyba=Boolean(true));
break;
}
if(((this.slovo.hodnoty[2]<1)||(this.slovo.hodnoty[2]>4))){
(this.hlaska=(21|0));
(this.chyba=Boolean(true));
break;
}
(yield* this.umistit(((this.slovo.hodnoty[0]-1)|0),((x+this.x0)|0),((y+this.y0)|0),((this.slovo.hodnoty[1]-1)|0),((this.slovo.hodnoty[2]-1)|0),0,0,0));
break;
case 9:
(this.i=(((this.slovo.hodnoty[0]-1)|0)|0));
if(((this.i<0)||(this.i>=this.pocsym))){
(this.hlaska=(22|0));
(this.chyba=Boolean(true));
break;
}
this.pomvect.assign(1,this.i);
(yield* this.kontrastsymbolu(((x+this.x0)|0),((y+this.y0)|0),this.pomvect));
(yield* this.umistit(this.i,((x+this.x0)|0),((y+this.y0)|0),((this.kontrasty[(this.i<<3)]&3)&255),((this.kontrasty[(this.i<<3)]>>2)&255),0,0,0));
break;
case 10:
if((this.pocsym==0)){
(this.hlaska=(45|0));
(this.chyba=Boolean(true));
break;
}
(this.boo=Boolean(false));
this.pomvect.assign(this.pocsym,0);
for((this.i=(0|0));(this.i<this.pocsym);(this.i++)){if((++this.ticks&2047)===0)yield;(this.pomvect[this.i]=(this.i|0));}
for((this.i=(0|0));(this.i<4);(this.i++)){if((++this.ticks&2047)===0)yield;{
switch(this.prior[this.i]){
case 0:
(yield* this.jassymbolu(this.pomvect));
break;
case 1:
(yield* this.barevnostsymbolu(this.pomvect));
break;
case 2:
(yield* this.kontrastsymbolu(((x+this.x0)|0),((y+this.y0)|0),this.pomvect));
(this.boo=Boolean(true));
break;
case 3:
(yield* this.preferencesymbolu(this.pomvect));
break;
default:
break;
}
if((this.pomvect.size()==0)){
switch(this.prior[this.i]){
case 0:
(this.hlaska=(129|0));
break;
case 1:
(this.hlaska=(128|0));
break;
case 2:
(this.hlaska=(130|0));
break;
case 3:
(this.hlaska=(131|0));
break;
default:
break;
}
(this.chyba=Boolean(true));
break;
}
if((this.pomvect.size()==1))break;
}}
(this.i=(this.pomvect.size()|0));
if((!this.chyba)){
if((!this.boo))(yield* this.kontrastsymbolu(((x+this.x0)|0),((y+this.y0)|0),this.pomvect));
(this.i=(this.pomvect[((this.rand()%this.pomvect.size())|0)]|0));
(yield* this.umistit(this.i,((x+this.x0)|0),((y+this.y0)|0),((this.kontrasty[(this.i<<3)]&3)&255),((this.kontrasty[(this.i<<3)]>>2)&255),0,0,0));
}
break;
case 11:
if((this.pocsym==0)){
(this.hlaska=(45|0));
(this.chyba=Boolean(true));
break;
}
(yield* this.umistit(...[0,0,0,(this.rand()&1),(this.rand()&3),((y+this.y0)|0),((x+this.x0)|0),((this.rand()%this.pocsym)|0)].reverse()));
break;
default:
break;
}
}else {
(this.v3=0.0);
this.pomvect.clear();
for((this.i=(this.k.rozsah[this.slovo.ID]|0));(this.i<this.k.rozsah[((this.slovo.ID+1)|0)]);(this.i++)){if((++this.ticks&2047)===0)yield;{
(this.chyba=Boolean(this.k.gramatika[this.i][0].spoctiparam(this.slovo.hodnoty)));
if(this.chyba){
(this.hlaska=(15|0));
return ;
}
switch(this.k.gramatika[this.i][0].ID){
case 0:
(this.boo=Boolean((this.k.gramatika[this.i][0].vysl[0]==this.k.gramatika[this.i][0].vysl[1])));
break;
case 1:
(this.boo=Boolean((this.k.gramatika[this.i][0].vysl[0]>this.k.gramatika[this.i][0].vysl[1])));
break;
case 2:
(this.boo=Boolean((this.k.gramatika[this.i][0].vysl[0]<this.k.gramatika[this.i][0].vysl[1])));
break;
case 3:
(this.boo=Boolean((this.k.gramatika[this.i][0].vysl[0]!=this.k.gramatika[this.i][0].vysl[1])));
break;
case 4:
(this.boo=Boolean((this.k.gramatika[this.i][0].vysl[0]>=this.k.gramatika[this.i][0].vysl[1])));
break;
case 5:
(this.boo=Boolean((this.k.gramatika[this.i][0].vysl[0]<=this.k.gramatika[this.i][0].vysl[1])));
break;
default:
(this.boo=Boolean(false));
break;
}
if(this.boo){
this.pomvect.push_back(this.i);
(this.v3=(this.v3+this.k.pravdepodobnost[this.i]));
}
}}
if((this.v3==0.0)){
(this.hlaska=(46|0));
(this.chyba=Boolean(true));
}else {
(this.v1=0.0);
(this.v2=(Math.abs(this.rand())/this.rnd));
for((this.j=(0>>>0));(this.j<this.pomvect.size());(this.j++)){if((++this.ticks&2047)===0)yield;{
(this.zn=(this.pomvect[this.j]|0));
(this.v1=(this.v1+(this.k.pravdepodobnost[this.zn]/this.v3)));
if((this.v1>=this.v2))break;
}}
for((this.i=(((this.k.gramatika[this.zn].size()-1)|0)|0));(this.i>0);(this.i--)){if((++this.ticks&2047)===0)yield;{
(this.chyba=Boolean(this.k.gramatika[this.zn][this.i].spoctiparam(this.slovo.hodnoty)));
if(this.chyba){
(this.hlaska=(15|0));
break;
}
this.g.veta.push_front(new TSlovovety(this.k.gramatika[this.zn][this.i].ID,this.k.gramatika[this.zn][this.i].terminal,this.k.gramatika[this.zn][this.i].vysl));
}}
}
}
}}
};

// TVirtualThread::testxy — translated in original statement order.
TVirtualThread.prototype.testxy=function*(x,y){
let rozmer=(this.o.rozmermatice|0);
let boo=Boolean(((((x<0)||(x>=rozmer))||(y<0))||(y>=rozmer)));
switch(this.o.symetrie){
case 0:
break;
case 1:
(boo=Boolean((boo||(((this.g.kde==0)&&(y>=((this.y0+this.velikosty)|0)))||((this.g.kde==1)&&(y<this.y0))))));
break;
case 2:
(boo=Boolean((boo||(((this.g.kde==0)&&(x>=((this.x0+this.velikostx)|0)))||((this.g.kde==1)&&(x<this.x0))))));
break;
case 3:
case 7:
case 8:
switch(this.g.kde){
case 0:
(boo=Boolean(((boo||(x>=((this.x0+this.velikostx)|0)))||(y>=((this.y0+this.velikosty)|0)))));
break;
case 1:
(boo=Boolean(((boo||(x>=((this.x0+this.velikostx)|0)))||(y<this.y0))));
break;
case 2:
(boo=Boolean(((boo||(x<this.x0))||(y>=((this.y0+this.velikosty)|0)))));
break;
case 3:
(boo=Boolean(((boo||(x<this.x0))||(y<this.y0))));
break;
default:
break;
}
break;
case 4:
(boo=Boolean((boo||(((this.g.kde==0)&&(x>y))||((this.g.kde==1)&&(x<y))))));
break;
case 5:
(boo=Boolean((boo||(((this.g.kde==0)&&(((x+y)|0)>=rozmer))||((this.g.kde==1)&&(((x+y)|0)<((rozmer-1)|0)))))));
break;
case 6:
switch(this.g.kde){
case 0:
(boo=Boolean(((boo||(x<y))||(((x+y)|0)>=rozmer))));
break;
case 1:
(boo=Boolean(((boo||(x>y))||(((x+y)|0)<((rozmer-1)|0)))));
break;
case 2:
(boo=Boolean(((boo||(x>y))||(((x+y)|0)>=rozmer))));
break;
case 3:
(boo=Boolean(((boo||(x<y))||(((x+y)|0)<((rozmer-1)|0)))));
break;
default:
break;
}
break;
default:
break;
}
return boo;
};

// TVirtualThread::prepocitatxy — translated in original statement order.
TVirtualThread.prototype.prepocitatxy=function*(x,y){
let pom=0;
let rozmer=(this.o.rozmermatice|0);
switch(this.o.symetrie){
case 0:
case 1:
case 2:
case 3:
case 7:
case 8:
(x.value=(((((((x.value%this.velikostx)|0)+this.velikostx)|0)%this.velikostx)|0)|0));
(y.value=(((((((y.value%this.velikosty)|0)+this.velikosty)|0)%this.velikosty)|0)|0));
break;
case 4:
(x.value=(((((((((x.value+this.x0)|0)%rozmer)|0)+rozmer)|0)%rozmer)|0)|0));
(y.value=(((((((((y.value+this.y0)|0)%rozmer)|0)+rozmer)|0)%rozmer)|0)|0));
if((((this.g.kde==0)&&(x.value>y.value))||((this.g.kde==1)&&(x.value<y.value)))){
(pom=(x.value|0));
(x.value=(y.value|0));
(y.value=(pom|0));
}
(x.value=(((x.value-this.x0)|0)|0));
(y.value=(((y.value-this.y0)|0)|0));
break;
case 5:
(x.value=(((((((((x.value+this.x0)|0)%rozmer)|0)+rozmer)|0)%rozmer)|0)|0));
(y.value=(((((((((y.value+this.y0)|0)%rozmer)|0)+rozmer)|0)%rozmer)|0)|0));
if((((this.g.kde==0)&&(((x.value+y.value)|0)>=rozmer))||((this.g.kde==1)&&(((x.value+y.value)|0)<((rozmer-1)|0))))){
(pom=(x.value|0));
(x.value=(((((rozmer-1)|0)-y.value)|0)|0));
(y.value=(((((rozmer-1)|0)-pom)|0)|0));
}
(x.value=(((x.value-this.x0)|0)|0));
(y.value=(((y.value-this.y0)|0)|0));
break;
case 6:
(x.value=(((((((((x.value+this.x0)|0)%rozmer)|0)+rozmer)|0)%rozmer)|0)|0));
(y.value=(((((((((y.value+this.y0)|0)%rozmer)|0)+rozmer)|0)%rozmer)|0)|0));
switch(this.g.kde){
case 0:
if((x.value<y.value)){
(pom=(x.value|0));
(x.value=(y.value|0));
(y.value=(pom|0));
}
if((((x.value+y.value)|0)>=rozmer)){
(pom=(x.value|0));
(x.value=(((((rozmer-1)|0)-y.value)|0)|0));
(y.value=(((((rozmer-1)|0)-pom)|0)|0));
}
break;
case 1:
if((x.value>y.value)){
(pom=(x.value|0));
(x.value=(y.value|0));
(y.value=(pom|0));
}
if((((x.value+y.value)|0)<((rozmer-1)|0))){
(pom=(x.value|0));
(x.value=(((((rozmer-1)|0)-y.value)|0)|0));
(y.value=(((((rozmer-1)|0)-pom)|0)|0));
}
break;
case 2:
if((x.value>y.value)){
(pom=(x.value|0));
(x.value=(y.value|0));
(y.value=(pom|0));
}
if((((x.value+y.value)|0)>=rozmer)){
(pom=(x.value|0));
(x.value=(((((rozmer-1)|0)-y.value)|0)|0));
(y.value=(((((rozmer-1)|0)-pom)|0)|0));
}
break;
case 3:
if((x.value<y.value)){
(pom=(x.value|0));
(x.value=(y.value|0));
(y.value=(pom|0));
}
if((((x.value+y.value)|0)<((rozmer-1)|0))){
(pom=(x.value|0));
(x.value=(((((rozmer-1)|0)-y.value)|0)|0));
(y.value=(((((rozmer-1)|0)-pom)|0)|0));
}
break;
default:
break;
}
(x.value=(((x.value-this.x0)|0)|0));
(y.value=(((y.value-this.y0)|0)|0));
break;
default:
break;
}
};

// TVirtualThread::initevokacnichvektoru — translated in original statement order.
TVirtualThread.prototype.initevokacnichvektoru=function*(){
let a=0;
let b=0;
let c=0;
let d=0;
let pole=arrayOf("int",[3]);
let pomdoub=0;
let porov=0;
let p=null;
let s=null;
this.preferpocty.assign(this.pocsym,0);
this.poctysymbolu.assign(this.pocsym,0);
this.pouzitebarvy.assign(256,0);
this.kontrasty.assign((this.pocsym<<3),0);
(pomdoub=0.0);
for((a=(0|0));(a<this.pocsym);(a++)){if((++this.ticks&2047)===0)yield;(pomdoub=(pomdoub+this.e.vratitpreferenci(a)));}
(this.globjas=(0|0));
(this.prvkucelkem=(0|0));
(this.prvkucastiobrazu=(0|0));
for((b=(0|0));(b<this.o.rozmermatice);(b++)){if((++this.ticks&2047)===0)yield;{
for((a=(0|0));(a<this.o.rozmermatice);(a++)){if((++this.ticks&2047)===0)yield;{
if((!(yield* this.testxy(a,b)))){
(this.prvkucelkem++);
(p=this.o.obsazeni(a,b));
if((p!=null)){
(this.prvkucastiobrazu++);
if((p.index>=0)){
(s=this.proj.symboly[p.index]);
if((s.typ==0)){
for((d=(0|0));(d<3);(d++)){if((++this.ticks&2047)===0)yield;(pole[d]=(s.barva[d]|0));}
(yield* this.barvydleakcesymetrie(p.akce,p.pocetakci,pole));
(this.pouzitebarvy[pole[0]]++);
}else {
for((c=(0|0));(c<4);(c++)){if((++this.ticks&2047)===0)yield;{
for((d=(0|0));(d<3);(d++)){if((++this.ticks&2047)===0)yield;(pole[d]=(s.barvyhran[c][d]|0));}
(yield* this.barvydleakcesymetrie(p.akce,p.pocetakci,pole));
(this.pouzitebarvy[pole[0]]++);
}}
}
(pole[2]=((s.barva[2]|0)|0));
(yield* this.barvydleakcesymetrie(p.akce,p.pocetakci,pole));
(this.globjas=(((this.globjas+pole[2])|0)|0));
(this.poctysymbolu[p.index]++);
}else {
for((d=(0|0));(d<3);(d++)){if((++this.ticks&2047)===0)yield;(pole[d]=(p.barva[d]|0));}
(yield* this.barvydleakcesymetrie(p.akce,p.pocetakci,pole));
(this.pouzitebarvy[pole[0]]++);
(this.globjas=(((this.globjas+pole[2])|0)|0));
}
}
}
}}
}}
if((pomdoub!=0.0))for((a=(0|0));(a<this.pocsym);(a++)){if((++this.ticks&2047)===0)yield;{
(porov=((this.e.vratitpreferenci(a)/pomdoub)*this.prvkucelkem));
(this.preferpocty[a]=((porov|0)|0));
if((Math.abs((porov-this.preferpocty[a]))>=0.5))(this.preferpocty[a]++);
}}
if((this.prvkucastiobrazu==0))(this.globjas=(((Math.imul((this.e.jas|0),255)/100)|0)|0));else (this.globjas=(((this.globjas/this.prvkucastiobrazu)|0)|0));
for((a=(0|0));(a<4);(a++)){if((++this.ticks&2047)===0)yield;(this.prior[this.e.priority[a]]=(a|0));}
};

// TVirtualThread::jassymbolu — translated in original statement order.
TVirtualThread.prototype.jassymbolu=function*(vitezove){
let j=0;
let a=0;
let vzd=(256|0);
let aproxjas=((((((Math.imul((this.e.jas|0),255)/100)|0)<<1)-this.globjas)|0)|0);
if((aproxjas<0))(aproxjas=(0|0));
if((aproxjas>255))(aproxjas=(255|0));
for((a=(((vitezove.size()-1)|0)|0));(a>=0);(a--)){if((++this.ticks&2047)===0)yield;{
(j=((this.proj.symboly[vitezove[a]].barva[2]|0)|0));
if((Math.abs(((j-aproxjas)|0))<vzd))(vzd=(Math.abs(((j-aproxjas)|0))|0));
}}
for((a=(((vitezove.size()-1)|0)|0));(a>=0);(a--)){if((++this.ticks&2047)===0)yield;{
(j=((this.proj.symboly[vitezove[a]].barva[2]|0)|0));
if((Math.abs(((j-aproxjas)|0))!=vzd))vitezove.erase(((vitezove.begin()+a)|0));
}}
};

// TVirtualThread::barevnostsymbolu — translated in original statement order.
TVirtualThread.prototype.barevnostsymbolu=function*(vitezove){
let s=null;
let a=0;
let b=0;
let c=0;
let d=0;
let i=0;
let pocetbarev=(0|0);
let j=0;
let ruznebarvysymbolu=vec("bool");
for((j=(0>>>0));(j<256);(j++)){if((++this.ticks&2047)===0)yield;if((this.pouzitebarvy[j]>0))(pocetbarev++);}
if(((Math.imul(pocetbarev,100)>>8)>=(this.e.barevnost|0))){
for((b=(((vitezove.size()-1)|0)|0));(b>=0);(b--)){if((++this.ticks&2047)===0)yield;{
(s=this.proj.symboly[vitezove[b]]);
if((s.typ==0)){
if((this.pouzitebarvy[s.barva[0]]==0))vitezove.erase(((vitezove.begin()+b)|0));
}else {
for((a=(0|0));(a<4);(a++)){if((++this.ticks&2047)===0)yield;{
if((this.pouzitebarvy[s.barvyhran[a][0]]==0)){
vitezove.erase(((vitezove.begin()+b)|0));
break;
}
}}
}
}}
}else {
(b=(4|0));
while(((Math.imul(((pocetbarev+b)|0),100)>>8)>=(this.e.barevnost|0))){if((++this.ticks&2047)===0)yield;(b--);}
if((b<1))(b=(1|0));
(c=(0|0));
for((j=(0>>>0));(j<vitezove.size());(j++)){if((++this.ticks&2047)===0)yield;{
(s=this.proj.symboly[vitezove[j]]);
if((s.typ==0)){
if((this.pouzitebarvy[s.barva[0]]==0))(c++);
}else {
ruznebarvysymbolu.assign(256,true);
(d=(0|0));
for((a=(0|0));(a<4);(a++)){if((++this.ticks&2047)===0)yield;{
(i=(s.barvyhran[a][0]|0));
if(((this.pouzitebarvy[i]==0)&&ruznebarvysymbolu[i])){
(d++);
(ruznebarvysymbolu[i]=Boolean(false));
}
}}
if(((d>0)&&(d<=b)))(c++);
}
}}
for((i=(((vitezove.size()-1)|0)|0));(i>=0);(i--)){if((++this.ticks&2047)===0)yield;{
(s=this.proj.symboly[vitezove[i]]);
if((s.typ==0)){
if((c>0)){
if((this.pouzitebarvy[s.barva[0]]>0))vitezove.erase(((vitezove.begin()+i)|0));
}else {
if((this.pouzitebarvy[s.barva[0]]==0))vitezove.erase(((vitezove.begin()+i)|0));
}
}else {
ruznebarvysymbolu.assign(256,true);
(d=(0|0));
for((a=(0|0));(a<4);(a++)){if((++this.ticks&2047)===0)yield;{
(j=(s.barvyhran[a][0]>>>0));
if(((this.pouzitebarvy[j]==0)&&ruznebarvysymbolu[j])){
(d++);
(ruznebarvysymbolu[j]=Boolean(false));
}
}}
if((c>0)){
if(((d==0)||(d>b)))vitezove.erase(((vitezove.begin()+i)|0));
}else {
if((d>0))vitezove.erase(((vitezove.begin()+i)|0));
}
}
}}
}
};

// TVirtualThread::kontrastsymbolu — translated in original statement order.
TVirtualThread.prototype.kontrastsymbolu=function*(x,y,vitezove){
let pole=arrayOf("int",[12]);
let vektor=arrayOf("int",[2]);
let i=0;
let k=0;
let l=0;
let a=0;
let b=0;
let c=0;
let max=0;
let min=0;
let j=0;
let rgb=arrayOf("byte",[3]);
let s=null;
(i=((yield* this.hslokoli(x,y,pole))|0));
if((i>0)){
for((l=(0|0));(l<12);(l=(((l+3)|0)|0))){if((++this.ticks&2047)===0)yield;{
if((pole[l]!=(-1))){
this.proj.hsl2rgb(((pole[l]&255)&255),((pole[((l+1)|0)]&255)&255),((pole[((l+2)|0)]&255)&255),ref(()=>rgb[0],v=>rgb[0]=v),ref(()=>rgb[1],v=>rgb[1]=v),ref(()=>rgb[2],v=>rgb[2]=v));
for((c=(0|0));(c<3);(c++)){if((++this.ticks&2047)===0)yield;(pole[((l+c)|0)]=(((rgb[c]|0)|(pole[((l+c)|0)]&(~255)))|0));}
}
}}
(max=(0|0));
(min=(1000000|0));
for((j=(0>>>0));(j<vitezove.size());(j++)){if((++this.ticks&2047)===0)yield;{
(s=this.proj.symboly[vitezove[j]]);
for((b=(0|0));(b<2);(b++)){if((++this.ticks&2047)===0)yield;{
for((a=(0|0));(a<4);(a++)){if((++this.ticks&2047)===0)yield;{
(l=(0|0));
if((s.typ==0)){
this.proj.hsl2rgb(s.barva[0],s.barva[1],s.barva[2],ref(()=>rgb[0],v=>rgb[0]=v),ref(()=>rgb[1],v=>rgb[1]=v),ref(()=>rgb[2],v=>rgb[2]=v));
for((k=(0|0));(k<12);(k=(((k+3)|0)|0))){if((++this.ticks&2047)===0)yield;if((pole[k]!=(-1)))for((c=(0|0));(c<3);(c++)){if((++this.ticks&2047)===0)yield;(l=(((l+Math.imul(((Math.abs((((rgb[c]|0)-(pole[((k+c)|0)]&255))|0))+1)|0),((((pole[((k+c)|0)]>>8)&1)+1)|0)))|0)|0));}}
}else {
for((k=(0|0));(k<4);(k++)){if((++this.ticks&2047)===0)yield;{
(i=((((k+(((Math.imul((a&1),((1-(k&1))|0))+Math.imul((a>>1),(k&1)))|0)<<1))|0)&3)|0));
(i=((((i+b)|0)&3)|0));
if((pole[Math.imul(i,3)]!=(-1))){
this.proj.hsl2rgb(s.barvyhran[k][0],s.barvyhran[k][1],s.barvyhran[k][2],ref(()=>rgb[0],v=>rgb[0]=v),ref(()=>rgb[1],v=>rgb[1]=v),ref(()=>rgb[2],v=>rgb[2]=v));
for((c=(0|0));(c<3);(c++)){if((++this.ticks&2047)===0)yield;(l=(((l+Math.imul(((Math.abs((((rgb[c]|0)-(pole[((Math.imul(i,3)+c)|0)]&255))|0))+1)|0),((((((pole[((Math.imul(i,3)+c)|0)]>>8)&1)+s.hrany[k])|0)+1)|0)))|0)|0));}
}
}}
}
if((max<l))(max=(l|0));
if((min>l))(min=(l|0));
(this.kontrasty[(((((vitezove[j]<<3)+(b<<2))|0)+a)|0)]=(l|0));
}}
}}
}}
(c=(((max-min)|0)|0));
(max=(((min+((Math.imul(c,(this.e.kontrast|0))/100)|0))|0)|0));
for((j=(0>>>0));(j<vitezove.size());(j++)){if((++this.ticks&2047)===0)yield;{
(i=((vitezove[j]<<3)|0));
for((a=(0|0));(a<8);(a++)){if((++this.ticks&2047)===0)yield;if((Math.abs(((max-this.kontrasty[((i+a)|0)])|0))<c))(c=(Math.abs(((max-this.kontrasty[((i+a)|0)])|0))|0));}
}}
for((i=(((vitezove.size()-1)|0)|0));(i>=0);(i--)){if((++this.ticks&2047)===0)yield;{
(l=((vitezove[i]<<3)|0));
(k=((-1)|0));
for((a=(7|0));(a>=0);(a--)){if((++this.ticks&2047)===0)yield;if((c==Math.abs(((max-this.kontrasty[((l+a)|0)])|0))))(k=(a|0));}
(this.kontrasty[l]=(k|0));
if((k<0))vitezove.erase(((vitezove.begin()+i)|0));
}}
}else this.kontrasty.assign((this.pocsym<<3),0);
};

// TVirtualThread::preferencesymbolu — translated in original statement order.
TVirtualThread.prototype.preferencesymbolu=function*(vitezove){
let a=0;
let i=0;
let max=(0|0);
for((this.j=(0>>>0));(this.j<vitezove.size());(this.j++)){if((++this.ticks&2047)===0)yield;{
(a=(vitezove[this.j]|0));
if((((this.preferpocty[a]-this.poctysymbolu[a])|0)>max))(max=(((this.preferpocty[a]-this.poctysymbolu[a])|0)|0));
}}
for((i=(((vitezove.size()-1)|0)|0));(i>=0);(i--)){if((++this.ticks&2047)===0)yield;{
(a=(vitezove[i]|0));
if(((this.e.vratitpreferenci(a)==0)||(max!=((this.preferpocty[a]-this.poctysymbolu[a])|0))))vitezove.erase(((vitezove.begin()+i)|0));
}}
};

// TVirtualThread::kontrastbarev — translated in original statement order.
TVirtualThread.prototype.kontrastbarev=function*(slozka,a,c,pole,vitezove){
let max=0;
let min=0;
let d=0;
let i=0;
let j=0;
let k=0;
let l=0;
let rgb=arrayOf("byte",[3]);
let rozdily=vec("int");
rozdily.assign(256,0);
(max=(0|0));
(min=(1000000|0));
for((j=(((vitezove.size()-1)|0)|0));(j>=0);(j--)){if((++this.ticks&2047)===0)yield;{
(k=(vitezove[j]|0));
(l=(0|0));
switch(slozka){
case 0:
for((d=(0|0));(d<12);(d=(((d+3)|0)|0))){if((++this.ticks&2047)===0)yield;if((pole[d]!=(-1))){
(i=(Math.abs(((k-(pole[d]&255))|0))|0));
if((i>128))(i=(((256-i)|0)|0));
(l=(((l+Math.imul(((i+1)|0),((((pole[d]>>8)&1)+1)|0)))|0)|0));
}}
break;
case 1:
this.proj.hsl2rgb((a&255),(k&255),(c&255),ref(()=>rgb[0],v=>rgb[0]=v),ref(()=>rgb[1],v=>rgb[1]=v),ref(()=>rgb[2],v=>rgb[2]=v));
for((d=(0|0));(d<12);(d=(((d+3)|0)|0))){if((++this.ticks&2047)===0)yield;if((pole[d]!=(-1)))for((i=(0|0));(i<3);(i++)){if((++this.ticks&2047)===0)yield;(l=(((l+Math.imul(((Math.abs((((rgb[i]|0)-(pole[((d+i)|0)]&255))|0))+1)|0),((((pole[((d+i)|0)]>>8)&1)+1)|0)))|0)|0));}}
break;
case 2:
for((d=(0|0));(d<12);(d=(((d+3)|0)|0))){if((++this.ticks&2047)===0)yield;if((pole[d]!=(-1)))(l=(((l+Math.imul(((Math.abs(((k-(pole[((d+2)|0)]&255))|0))+1)|0),((((pole[((d+2)|0)]>>8)&1)+1)|0)))|0)|0));}
break;
default:
break;
}
if((min>l))(min=(l|0));
if((max<l))(max=(l|0));
(rozdily[k]=(l|0));
}}
(d=(((max-min)|0)|0));
(max=(((min+((Math.imul(d,(this.e.kontrast|0))/100)|0))|0)|0));
for((j=(((vitezove.size()-1)|0)|0));(j>=0);(j--)){if((++this.ticks&2047)===0)yield;{
(k=(vitezove[j]|0));
if((Math.abs(((max-rozdily[k])|0))<d))(d=(Math.abs(((max-rozdily[k])|0))|0));
}}
for((j=(((vitezove.size()-1)|0)|0));(j>=0);(j--)){if((++this.ticks&2047)===0)yield;{
(k=(vitezove[j]|0));
if((d!=Math.abs(((max-rozdily[k])|0))))vitezove.erase(((vitezove.begin()+j)|0));
}}
};

// TVirtualThread::umistit — translated in original statement order.
TVirtualThread.prototype.umistit=function*(index,x,y,sym,ot,h,s,l){
let i=0;
let j=0;
let p=null;
let symbol=null;
let pomjas=this.globjas;
(p=this.o.obsazeni(x,y));
if(((p!=null)&&((this.g.nastaveni&2)!=0))){
if((p.index<0)){
for((j=(0|0));(j<3);(j++)){if((++this.ticks&2047)===0)yield;(this.pole[j]=(p.barva[j]|0));}
(yield* this.barvydleakcesymetrie(p.akce,p.pocetakci,this.pole));
(this.pouzitebarvy[this.pole[0]]--);
}else {
(symbol=this.proj.symboly[p.index]);
(this.poctysymbolu[p.index]--);
if((symbol.typ==0)){
for((j=(0|0));(j<3);(j++)){if((++this.ticks&2047)===0)yield;(this.pole[j]=(symbol.barva[j]|0));}
(yield* this.barvydleakcesymetrie(p.akce,p.pocetakci,this.pole));
(this.pouzitebarvy[this.pole[0]]--);
}else {
for((i=(0|0));(i<4);(i++)){if((++this.ticks&2047)===0)yield;{
for((j=(0|0));(j<3);(j++)){if((++this.ticks&2047)===0)yield;(this.pole[j]=(symbol.barvyhran[i][j]|0));}
(yield* this.barvydleakcesymetrie(p.akce,p.pocetakci,this.pole));
(this.pouzitebarvy[this.pole[0]]--);
}}
}
(this.pole[2]=((symbol.barva[2]|0)|0));
(yield* this.barvydleakcesymetrie(p.akce,p.pocetakci,this.pole));
}
if((this.prvkucastiobrazu==1))(pomjas=((this.e.jas*255.0)/100.0));else (pomjas=(((pomjas*this.prvkucastiobrazu)-this.pole[2])/(this.prvkucastiobrazu-1.0)));
(this.prvkucastiobrazu--);
}
for((i=(0|0));(i<8);(i++)){if((++this.ticks&2047)===0)yield;(this.pole[i]=((-1)|0));}
this.proj.ulozitprvekobrazu(index,x,y,sym,ot,true,h,s,l,this.pole);
this.sync(this.zobrazitprvkyobrazu);
if((!((p!=null)&&((this.g.nastaveni&2)==0)))){
if((index<0)){
(this.pouzitebarvy[h]++);
(this.pole[2]=(l|0));
}else {
(symbol=this.proj.symboly[index]);
(this.poctysymbolu[index]++);
if((symbol.typ==0)){
(this.pouzitebarvy[symbol.barva[0]]++);
}else {
for((i=(0|0));(i<4);(i++)){if((++this.ticks&2047)===0)yield;(this.pouzitebarvy[symbol.barvyhran[i][0]]++);}
}
(this.pole[2]=((symbol.barva[2]|0)|0));
}
if((this.prvkucastiobrazu==0))(pomjas=this.pole[2]);else (pomjas=(((pomjas*this.prvkucastiobrazu)+this.pole[2])/(this.prvkucastiobrazu+1.0)));
(this.prvkucastiobrazu++);
}
(this.globjas=((pomjas|0)|0));
};

// TVirtualThread::hslokoli — translated in original statement order.
TVirtualThread.prototype.hslokoli=function*(x,y,pole){
let vektor=arrayOf("int",[2]);
let i=0;
let j=0;
let k=0;
let l=0;
let pocet=0;
let s=null;
let p=null;
(vektor[0]=(0|0));
(vektor[1]=(1|0));
(pocet=(0|0));
for((i=(0|0));(i<4);(i++)){if((++this.ticks&2047)===0)yield;{
(l=(Math.imul((((i+2)|0)&3),3)|0));
(pole[l]=((-1)|0));
if(((((((x+vektor[0])|0)>=0)&&(((x+vektor[0])|0)<this.o.rozmermatice))&&(((y+vektor[1])|0)>=0))&&(((y+vektor[1])|0)<this.o.rozmermatice))){
(p=this.o.obsazeni(((x+vektor[0])|0),((y+vektor[1])|0)));
if((p!=null)){
(pocet++);
if((p.index<0)){
for((j=(0|0));(j<3);(j++)){if((++this.ticks&2047)===0)yield;(pole[((l+j)|0)]=(p.barva[j]|0));}
}else {
(s=this.proj.symboly[p.index]);
if((s.typ==0)){
for((j=(0|0));(j<3);(j++)){if((++this.ticks&2047)===0)yield;(pole[((l+j)|0)]=((s.barva[j]|0)|0));}
}else {
(k=((((((((i+(p.otoceni>>1))|0)-Math.imul(((p.otoceni&1)|0),(p.otoceni|0)))|0)+4)|0)&3)|0));
(k=((((k+Math.imul(((Math.imul((p.symetrie&1),((1-(k&1))|0))+Math.imul((p.symetrie>>1),(k&1)))|0),2))|0)&3)|0));
for((j=(0|0));(j<3);(j++)){if((++this.ticks&2047)===0)yield;(pole[((l+j)|0)]=((((s.barvyhran[k][j]|0)+((s.hrany[k]|0)<<8))|0)|0));}
}
}
(yield* this.barvydleakcesymetrie(p.akce,p.pocetakci,ptr(pole,l)));
}
}
(k=(vektor[0]|0));
(vektor[0]=((-vektor[1])|0));
(vektor[1]=(k|0));
}}
return pocet;
};

// TVirtualThread::barvydleakcesymetrie — translated in original statement order.
TVirtualThread.prototype.barvydleakcesymetrie=function*(akce,pocet,pole){
let pom=0;
switch(akce){
default:
case 0:
break;
case 1:
if(((pocet&1)!=0)){
(pole[0]=((pole[0]^128)|0));
(pole[2]=((pole[2]^255)|0));
}
break;
case 2:
(pom=((((pole[2]&255)+(((255.0*this.ui.koefztmavnuti)*pocet)|0))|0)|0));
if((pom>255))(pom=(255|0));
(pole[2]=(((pole[2]&(~255))|pom)|0));
break;
case 3:
(pom=((((pole[2]&255)-(((255.0*this.ui.koefztmavnuti)*pocet)|0))|0)|0));
if((pom<0))(pom=(0|0));
(pole[2]=(((pole[2]&(~255))|pom)|0));
break;
}
};

// TVirtualThread::starthodnoceni — translated in original statement order.
TVirtualThread.prototype.starthodnoceni=function*(alg){
switch(alg){
case 0:
(yield* this.teorieinformace());
break;
case 1:
(yield* this.patternmeasure());
break;
default:
break;
}
};

// TVirtualThread::teorieinformace — translated in original statement order.
TVirtualThread.prototype.teorieinformace=function*(){
let p=null;
let a=0;
let b=0;
let c=0;
let d=0;
let j=0;
let k=0;
let l=0;
let m=0;
let H=0;
let H_max=0;
let H_sup=0;
let R=0;
let I=0;
let I_max=0;
let I_sup=0;
let I_flow=0;
let t_min=0;
let c_ref=0;
let N=0;
let nezapocitano=vec("bool");
this.pomvect.clear();
this.vyslhodn.clear();
(k=(this.o.rozmermatice|0));
(l=(Math.imul(k,k)|0));
nezapocitano.assign(l,true);
for((b=(0|0));(b<k);(b++)){if((++this.ticks&2047)===0)yield;{
for((a=(0|0));(a<k);(a++)){if((++this.ticks&2047)===0)yield;{
(j=(((Math.imul(b,k)+a)|0)|0));
if(this.vypishlasek){
(this.status=(((runtime.texty[98]+" ")+String(((Math.imul(j,100)/l)|0)))+" %"));
this.sync(this.vypisstavu);
}
if(nezapocitano[j]){
(c=(0|0));
(d=(0|0));
(p=this.o.obsazeni(a,b));
if((p==null))(c=(((((((this.o.barvapozadi[0]|0)+((this.o.barvapozadi[1]|0)<<8))|0)+((this.o.barvapozadi[2]|0)<<16))|0)|(255<<24))|0));else {
if((p.index<0))(c=(((((((p.barva[0]|0)+((p.barva[1]|0)<<8))|0)+((p.barva[2]|0)<<16))|0)|(255<<24))|0));else (c=(p.index|0));
(d=((((((((p.symetrie|0)+((p.otoceni|0)<<8))|0)+((p.akce|0)<<16))|0)+((p.pocetakci|0)<<24))|0)|0));
}
this.pomvect.push_back(c);
this.pomvect.push_back(d);
(N=0.0);
for((d=(b|0));(d<k);(d++)){if((++this.ticks&2047)===0)yield;{
for((c=(0|0));(c<k);(c++)){if((++this.ticks&2047)===0)yield;{
(m=(((Math.imul(d,k)+c)|0)|0));
if(this.Terminated)return ;
if(nezapocitano[m]){
if((((yield* this.shodaprvku(a,b,c,d))&1)!=0)){
(N++);
(nezapocitano[m]=Boolean(false));
}
}
}}
}}
this.vyslhodn.push_back(N);
}
}}
}}
(m=(this.vyslhodn.size()|0));
(N=l);
this.vyslhodn.insert(this.vyslhodn.begin(),0.0);
this.pomvect.insert(this.pomvect.begin(),0);
this.pomvect.insert(this.pomvect.begin(),0);
for((a=(2|0));(a<=m);(a++)){if((++this.ticks&2047)===0)yield;{
(b=(a|0));
while(((b>1)&&(this.vyslhodn[b]>this.vyslhodn[(b>>1)]))){if((++this.ticks&2047)===0)yield;{
(this.vyslhodn[0]=this.vyslhodn[b]);
(this.vyslhodn[b]=this.vyslhodn[(b>>1)]);
(this.vyslhodn[(b>>1)]=this.vyslhodn[0]);
(this.pomvect[0]=(this.pomvect[(b<<1)]|0));
(this.pomvect[(b<<1)]=(this.pomvect[((b>>1)<<1)]|0));
(this.pomvect[((b>>1)<<1)]=(this.pomvect[0]|0));
(this.pomvect[0]=(this.pomvect[(((b<<1)+1)|0)]|0));
(this.pomvect[(((b<<1)+1)|0)]=(this.pomvect[((((b>>1)<<1)+1)|0)]|0));
(this.pomvect[((((b>>1)<<1)+1)|0)]=(this.pomvect[0]|0));
(b=((b>>1)|0));
}}
}}
for((a=(m|0));(a>1);(a--)){if((++this.ticks&2047)===0)yield;{
(this.vyslhodn[0]=this.vyslhodn[a]);
(this.vyslhodn[a]=this.vyslhodn[1]);
(this.vyslhodn[1]=this.vyslhodn[0]);
(this.pomvect[0]=(this.pomvect[(a<<1)]|0));
(this.pomvect[(a<<1)]=(this.pomvect[2]|0));
(this.pomvect[2]=(this.pomvect[0]|0));
(this.pomvect[0]=(this.pomvect[(((a<<1)+1)|0)]|0));
(this.pomvect[(((a<<1)+1)|0)]=(this.pomvect[3]|0));
(this.pomvect[3]=(this.pomvect[0]|0));
(b=(1|0));
while((b<a)){if((++this.ticks&2047)===0)yield;{
(c=((b<<1)|0));
if((c>=a))break;
if(((((c+1)|0)<a)&&(this.vyslhodn[c]<this.vyslhodn[((c+1)|0)])))(c++);
if((this.vyslhodn[b]<this.vyslhodn[c])){
(this.vyslhodn[0]=this.vyslhodn[b]);
(this.vyslhodn[b]=this.vyslhodn[c]);
(this.vyslhodn[c]=this.vyslhodn[0]);
(this.pomvect[0]=(this.pomvect[(b<<1)]|0));
(this.pomvect[(b<<1)]=(this.pomvect[(c<<1)]|0));
(this.pomvect[(c<<1)]=(this.pomvect[0]|0));
(this.pomvect[0]=(this.pomvect[(((b<<1)+1)|0)]|0));
(this.pomvect[(((b<<1)+1)|0)]=(this.pomvect[(((c<<1)+1)|0)]|0));
(this.pomvect[(((c<<1)+1)|0)]=(this.pomvect[0]|0));
}
(b=(c|0));
}}
}}
this.vyslhodn.erase(this.vyslhodn.begin());
this.pomvect.erase(this.pomvect.begin());
this.pomvect.erase(this.pomvect.begin());
for((j=(0|0));(j<m);(j++)){if((++this.ticks&2047)===0)yield;this.vyslhodn.push_back((this.vyslhodn[j]/N));}
for((j=(0|0));(j<m);(j++)){if((++this.ticks&2047)===0)yield;this.vyslhodn.push_back(((-1.0)*(Math.log(this.vyslhodn[((j+m)|0)])/Math.log(2.0))));}
(H=0.0);
for((j=(0|0));(j<m);(j++)){if((++this.ticks&2047)===0)yield;(H=(H+(this.vyslhodn[((j+m)|0)]*this.vyslhodn[((j+(m<<1))|0)])));}
(a=(0|0));
for((j=(1|0));(j<=m);(j++)){if((++this.ticks&2047)===0)yield;{
(b=(((((l-a)|0)/((((m-j)|0)+1)|0))|0)|0));
this.vyslhodn.push_back(b);
(a=(((a+b)|0)|0));
}}
(H_max=0.0);
for((j=(0|0));(j<m);(j++)){if((++this.ticks&2047)===0)yield;(H_max=(H_max+((this.vyslhodn[((j+Math.imul(3,m))|0)]/N)*((-1.0)*(Math.log((this.vyslhodn[((j+Math.imul(3,m))|0)]/N))/Math.log(2.0))))));}
(H_sup=((-1.0)*(Math.log((1/N))/Math.log(2.0))));
if((H_max==0.0))(R=100.0);else (R=((1.0-(H/H_max))*100.0));
(I=(N*H));
(I_max=(N*H_max));
(I_sup=(N*H_sup));
(I_flow=(I/this.h.t_ref));
(t_min=(I/this.h.c_M));
if((t_min==0.0))(c_ref=1e16);else (c_ref=(this.h.t_ref/t_min));
if((H==0.0)){
for((j=(0|0));(j<m);(j++)){if((++this.ticks&2047)===0)yield;(this.vyslhodn[((j+Math.imul(3,m))|0)]=0.0);}
for((j=(0|0));(j<m);(j++)){if((++this.ticks&2047)===0)yield;this.vyslhodn.push_back(0.0);}
for((j=(0|0));(j<m);(j++)){if((++this.ticks&2047)===0)yield;this.vyslhodn.push_back(0.0);}
}else {
for((j=(0|0));(j<m);(j++)){if((++this.ticks&2047)===0)yield;(this.vyslhodn[((j+Math.imul(3,m))|0)]=(this.vyslhodn[((j+(m<<1))|0)]/H));}
for((j=(0|0));(j<m);(j++)){if((++this.ticks&2047)===0)yield;this.vyslhodn.push_back((this.vyslhodn[((j+m)|0)]*this.vyslhodn[((j+Math.imul(3,m))|0)]));}
for((j=(0|0));(j<m);(j++)){if((++this.ticks&2047)===0)yield;this.vyslhodn.push_back(((this.vyslhodn[((j+(m<<2))|0)]*m)-1.0));}
}
this.vyslhodn.push_back(c_ref);
this.vyslhodn.push_back(t_min);
this.vyslhodn.push_back(this.h.t_ref);
this.vyslhodn.push_back(this.h.c_M);
this.vyslhodn.push_back(H_sup);
this.vyslhodn.push_back(H_max);
this.vyslhodn.push_back(H);
this.vyslhodn.push_back(I_flow);
this.vyslhodn.push_back(I_sup);
this.vyslhodn.push_back(I_max);
this.vyslhodn.push_back(I);
this.vyslhodn.push_back(R);
this.vyslhodn.push_back(m);
this.vyslhodn.push_back(N);
this.pomvect.insert(this.pomvect.begin(),m);
this.pomvect.insert(this.pomvect.begin(),l);
};

// TVirtualThread::patternmeasure — translated in original statement order.
TVirtualThread.prototype.patternmeasure=function*(){
let byt=0;
let a=0;
let b=0;
let c=0;
let d=0;
let i=0;
let j=0;
let k=0;
let l=0;
let n=0;
let pocetbloku=(0|0);
let blok=(0|0);
let ui=0;
let T=0.0;
let O=0.0;
let Li=0.0;
let Co=0.0;
let celT=0.0;
let celO=0.0;
let nezapocteno=vec("bool");
this.pomvect.clear();
this.vyslhodn.clear();
(l=(this.o.rozmermatice|0));
if((l==1)){
(byt=((yield* this.shodaprvku(0,0,0,0))&255));
(byt=((byt|((byt&128)>>3))&255));
(byt=((byt&127)&255));
(byt=((byt>>1)&255));
while((byt!=0)){if((++this.ticks&2047)===0)yield;{
if(((byt&1)!=0))(O++);
(byt=((byt>>1)&255));
}}
this.pomvect.assign(2,1);
this.vyslhodn.push_back(T);
this.vyslhodn.push_back(O);
this.vyslhodn.push_back(Li);
this.vyslhodn.push_back(Co);
}else {
for((k=(2|0));(k<=l);(k++)){if((++this.ticks&2047)===0)yield;{
if(((((l%k)|0)==0)||(k==(l>>1)))){
if((((l%k)|0)!=0))(n=(2|0));else (n=(((l/k)|0)|0));
(pocetbloku=(((pocetbloku+Math.imul(n,n))|0)|0));
this.pomvect.push_back(k);
this.pomvect.push_back(n);
}
}}
for((ui=(0>>>0));(ui<this.pomvect.size());(ui=(((ui+2)|0)>>>0))){if((++this.ticks&2047)===0)yield;{
(k=(this.pomvect[ui]|0));
if((((l%k)|0)!=0))(n=((((l>>1)+1)|0)|0));else (n=(k|0));
for((b=(0|0));(b<l);(b=(((b+n)|0)|0))){if((++this.ticks&2047)===0)yield;{
for((a=(0|0));(a<l);(a=(((a+n)|0)|0))){if((++this.ticks&2047)===0)yield;{
if(this.Terminated)return ;
(blok++);
if(this.vypishlasek){
(this.status=(((runtime.texty[98]+" ")+String(((Math.imul(blok,100)/pocetbloku)|0)))+" %"));
this.sync(this.vypisstavu);
}
(T=(Math.imul(k,k)-1.0));
nezapocteno.assign(Math.imul(k,k),true);
for((j=(0|0));(j<k);(j++)){if((++this.ticks&2047)===0)yield;{
for((i=(0|0));(i<k);(i++)){if((++this.ticks&2047)===0)yield;{
if(nezapocteno[((Math.imul(j,k)+i)|0)]){
for((d=(j|0));(d<k);(d++)){if((++this.ticks&2047)===0)yield;{
for((c=(0|0));(c<k);(c++)){if((++this.ticks&2047)===0)yield;{
if(nezapocteno[((Math.imul(d,k)+c)|0)]){
if(((((Math.imul(j,k)+i)|0)<((Math.imul(d,k)+c)|0))&&(((yield* this.shodaprvku(((a+i)|0),((b+j)|0),((a+c)|0),((b+d)|0)))&1)!=0))){
(nezapocteno[((Math.imul(d,k)+c)|0)]=Boolean(false));
(T--);
}
}
}}
}}
}
}}
}}
(O=0.0);
nezapocteno.assign(7,true);
for((j=(0|0));(j<k);(j++)){if((++this.ticks&2047)===0)yield;{
for((i=(0|0));(i<k);(i++)){if((++this.ticks&2047)===0)yield;{
(nezapocteno[0]=Boolean((nezapocteno[0]&&(((yield* this.shodaprvku(((a+i)|0),((b+j)|0),((a+i)|0),((((((b+k)|0)-1)|0)-j)|0)))&2)!=0))));
(nezapocteno[1]=Boolean((nezapocteno[1]&&(((yield* this.shodaprvku(((a+i)|0),((b+j)|0),((((((a+k)|0)-1)|0)-i)|0),((b+j)|0)))&4)!=0))));
(nezapocteno[2]=Boolean((nezapocteno[2]&&(((yield* this.shodaprvku(((a+i)|0),((b+j)|0),((((((a+k)|0)-1)|0)-j)|0),((((((b+k)|0)-1)|0)-i)|0)))&64)!=0))));
(nezapocteno[3]=Boolean((nezapocteno[3]&&(((yield* this.shodaprvku(((a+i)|0),((b+j)|0),((a+j)|0),((b+i)|0)))&32)!=0))));
(nezapocteno[4]=Boolean((nezapocteno[4]&&(((yield* this.shodaprvku(((a+i)|0),((b+j)|0),((((((a+k)|0)-1)|0)-j)|0),((b+i)|0)))&16)!=0))));
(nezapocteno[6]=Boolean((nezapocteno[6]&&(((yield* this.shodaprvku(((a+i)|0),((b+j)|0),((a+j)|0),((((((b+k)|0)-1)|0)-i)|0)))&128)!=0))));
(nezapocteno[5]=Boolean((nezapocteno[5]&&(((yield* this.shodaprvku(((a+i)|0),((b+j)|0),((((((a+k)|0)-1)|0)-i)|0),((((((b+k)|0)-1)|0)-j)|0)))&8)!=0))));
}}
}}
(nezapocteno[4]=Boolean((nezapocteno[4]||nezapocteno[6])));
(nezapocteno[6]=Boolean(false));
nezapocteno.resize(15,false);
for((d=(0|0));(d<l);(d=(((d+n)|0)|0))){if((++this.ticks&2047)===0)yield;{
for((c=(0|0));(c<l);(c=(((c+n)|0)|0))){if((++this.ticks&2047)===0)yield;{
if(((a!=c)||(b!=d))){
for((i=(9|0));(i<15);(i++)){if((++this.ticks&2047)===0)yield;(nezapocteno[i]=Boolean(true));}
for((j=(0|0));(j<k);(j++)){if((++this.ticks&2047)===0)yield;{
for((i=(0|0));(i<k);(i++)){if((++this.ticks&2047)===0)yield;{
(nezapocteno[9]=Boolean((nezapocteno[9]&&(((yield* this.shodaprvku(((a+i)|0),((b+j)|0),((c+i)|0),((d+j)|0)))&1)!=0))));
(nezapocteno[10]=Boolean((nezapocteno[10]&&(((yield* this.shodaprvku(((a+i)|0),((((((b+k)|0)-1)|0)-j)|0),((c+i)|0),((d+j)|0)))&2)!=0))));
(nezapocteno[11]=Boolean((nezapocteno[11]&&(((yield* this.shodaprvku(((((((a+k)|0)-1)|0)-i)|0),((b+j)|0),((c+i)|0),((d+j)|0)))&4)!=0))));
(nezapocteno[12]=Boolean((nezapocteno[12]&&(((yield* this.shodaprvku(((((((a+k)|0)-1)|0)-j)|0),((b+i)|0),((c+i)|0),((d+j)|0)))&16)!=0))));
(nezapocteno[13]=Boolean((nezapocteno[13]&&(((yield* this.shodaprvku(((a+j)|0),((((((b+k)|0)-1)|0)-i)|0),((c+i)|0),((d+j)|0)))&128)!=0))));
(nezapocteno[14]=Boolean((nezapocteno[14]&&(((yield* this.shodaprvku(((((((a+k)|0)-1)|0)-i)|0),((((((b+k)|0)-1)|0)-j)|0),((c+i)|0),((d+j)|0)))&8)!=0))));
}}
}}
(nezapocteno[6]=Boolean((nezapocteno[6]||nezapocteno[9])));
(nezapocteno[7]=Boolean(((nezapocteno[7]||nezapocteno[10])||nezapocteno[11])));
(nezapocteno[8]=Boolean((((nezapocteno[8]||nezapocteno[12])||nezapocteno[13])||nezapocteno[14])));
}
}}
}}
for((c=(0|0));(c<9);(c++)){if((++this.ticks&2047)===0)yield;if(nezapocteno[c])(O++);}
(Li=(T*O));
(Co=(T*(9.0-O)));
this.vyslhodn.push_back(T);
this.vyslhodn.push_back(O);
this.vyslhodn.push_back(Li);
this.vyslhodn.push_back(Co);
}}
}}
}}
}
(n=(0|0));
for((ui=(0>>>0));(ui<this.pomvect.size());(ui=(((ui+2)|0)>>>0))){if((++this.ticks&2047)===0)yield;{
(T=0.0);
(O=0.0);
(a=(this.pomvect[((ui+1)|0)]|0));
(b=(Math.imul(a,a)|0));
for((i=(0|0));(i<b);(i++)){if((++this.ticks&2047)===0)yield;{
(T=(T+this.vyslhodn[((n+Math.imul(i,4))|0)]));
(O=(O+this.vyslhodn[((((n+Math.imul(i,4))|0)+1)|0)]));
}}
(T=(T/b));
(O=(O/b));
(Li=(T*O));
(Co=(T*(9.0-O)));
this.vyslhodn.push_back(T);
this.vyslhodn.push_back(O);
this.vyslhodn.push_back(Li);
this.vyslhodn.push_back(Co);
(celT=(celT+T));
(celO=(celO+O));
(n=(((n+Math.imul(b,4))|0)|0));
}}
(n=((this.pomvect.size()>>1)|0));
(celT=(celT/n));
(celO=(celO/n));
(Li=(celT*celO));
(Co=(celT*(9.0-celO)));
this.vyslhodn.push_back(celT);
this.vyslhodn.push_back(celO);
this.vyslhodn.push_back(Li);
this.vyslhodn.push_back(Co);
};

// TVirtualThread::vypocetshodnychvariantsymbolu — translated in original statement order.
TVirtualThread.prototype.vypocetshodnychvariantsymbolu=function*(){
let s=null;
let vartosym=vecOf("byte",[1,2,5,6,4,3]);
let pom=vec("byte");
let sym=0;
let ot=0;
let finsym=0;
let finot=0;
let i=0;
let l=0;
let a=0;
let b=0;
let c=0;
let x0=0;
let y0=0;
let zn=0;
let pocitadlo=0;
let boo=false;
pom.assign(8,0);
this.mnoziny.assign(this.pocsym,pom);
for((i=(0|0));(i<this.pocsym);(i++)){if((++this.ticks&2047)===0)yield;{
(s=this.proj.symboly[i]);
if((s.typ==1)){
(this.mnoziny[i][0]=(1&255));
for((l=(0|0));(l<6);(l++)){if((++this.ticks&2047)===0)yield;if((((1<<l)&s.symetrie)!=0))(this.mnoziny[i][vartosym[l]]=(1&255));}
(this.mnoziny[i][7]=(this.mnoziny[i][4]&255));
pom.clear();
for((l=(0|0));(l<8);(l++)){if((++this.ticks&2047)===0)yield;if((this.mnoziny[i][l]==1))pom.push_back(l);}
(boo=Boolean((pom.size()!=8)));
while(boo){if((++this.ticks&2047)===0)yield;{
(boo=Boolean(false));
(zn=(pom.size()|0));
for((a=(0|0));(a<zn);(a++)){if((++this.ticks&2047)===0)yield;{
(finsym=((pom[a]&3)|0));
(finot=((pom[a]>>2)|0));
for((b=(0|0));(b<zn);(b++)){if((++this.ticks&2047)===0)yield;{
(sym=(finsym|0));
(ot=(finot|0));
do {
this.proj.pricistsymetrii(ref(()=>sym,v=>sym=v),ref(()=>ot,v=>ot=v),(pom[b]&3));
this.proj.pricistotoceni(ref(()=>sym,v=>sym=v),ref(()=>ot,v=>ot=v),(pom[b]>>2));
if((ot>=2)){
(sym=(((3-sym)|0)|0));
(ot=(((3-ot)|0)|0));
}
(c=(((sym+(ot<<2))|0)|0));
if((this.mnoziny[i][c]!=1)){
(boo=Boolean(true));
(this.mnoziny[i][c]=(1&255));
pom.push_back(c);
}
}while(((sym!=finsym)||(ot!=finot)));
}}
}}
}}
(pocitadlo=(1|0));
for((a=(0|0));(a<8);(a++)){if((++this.ticks&2047)===0)yield;{
if((this.mnoziny[i][a]==0)){
(pocitadlo++);
(this.mnoziny[i][a]=(pocitadlo&255));
(x0=((sym=((ot=((-1)|0))|0))|0));
(y0=(0|0));
while(((sym!=0)||(ot!=0))){if((++this.ticks&2047)===0)yield;{
(x0++);
if((x0>3)){
(x0=(0|0));
(y0++);
}
(sym=((a&3)|0));
(ot=((a>>2)|0));
this.proj.pricistsymetrii(ref(()=>sym,v=>sym=v),ref(()=>ot,v=>ot=v),x0);
this.proj.pricistotoceni(ref(()=>sym,v=>sym=v),ref(()=>ot,v=>ot=v),y0);
if((ot>=2)){
(sym=(((3-sym)|0)|0));
(ot=(((3-ot)|0)|0));
}
}}
for((b=(0|0));(b<8);(b++)){if((++this.ticks&2047)===0)yield;{
if((this.mnoziny[i][b]==0)){
(sym=((b&3)|0));
(ot=((b>>2)|0));
this.proj.pricistsymetrii(ref(()=>sym,v=>sym=v),ref(()=>ot,v=>ot=v),x0);
this.proj.pricistotoceni(ref(()=>sym,v=>sym=v),ref(()=>ot,v=>ot=v),y0);
if((ot>=2)){
(sym=(((3-sym)|0)|0));
(ot=(((3-ot)|0)|0));
}
(c=(((sym+(ot<<2))|0)|0));
if((this.mnoziny[i][c]==1))(this.mnoziny[i][b]=(pocitadlo&255));
}
}}
}
}}
}
}}
};

// TVirtualThread::shodabarev — translated in original statement order.
TVirtualThread.prototype.shodabarev=function*(b1,b2,pocet){
let boo=Boolean(true);
let j=0;
let k=0;
for(let i=(0|0);(i<pocet);(i++)){if((++this.ticks&2047)===0)yield;{
(k=(((i%3)|0)|0));
(j=(Math.abs(((b1[i]-b2[i])|0))|0));
if((k==0)){
if((j>128))(j=(((256-j)|0)|0));
(j=(((j&127)<<1)|0));
}
(boo=Boolean((boo&&(j<=((Math.imul((this.h.shodabarev[k]|0),255)/100)|0)))));
}}
return boo;
};

// TVirtualThread::shodaprvku — translated in original statement order.
TVirtualThread.prototype.shodaprvku=function*(p1x,p1y,p2x,p2y){
let byt=(0&255);
let sym=0;
let ot=0;
let finsym=0;
let finot=0;
let zn=0;
let l=0;
let i=0;
let pole=arrayOf("int",[36]);
let s=null;
let t=null;
let p=null;
let q=null;
(p=this.o.obsazeni(p1x,p1y));
(pole[0]=((-1)|0));
if((p==null))for((i=(0|0));(i<3);(i++)){if((++this.ticks&2047)===0)yield;(pole[i]=((this.o.barvapozadi[i]|0)|0));}else if((p.index<0))for((i=(0|0));(i<3);(i++)){if((++this.ticks&2047)===0)yield;(pole[i]=((p.barva[i]|0)|0));}else {
(s=this.proj.symboly[p.index]);
if((s.typ==0))for((i=(0|0));(i<3);(i++)){if((++this.ticks&2047)===0)yield;(pole[i]=((s.barva[i]|0)|0));}
}
(q=this.o.obsazeni(p2x,p2y));
(pole[3]=((-1)|0));
if((q==null))for((i=(0|0));(i<3);(i++)){if((++this.ticks&2047)===0)yield;(pole[((i+3)|0)]=((this.o.barvapozadi[i]|0)|0));}else if((q.index<0))for((i=(0|0));(i<3);(i++)){if((++this.ticks&2047)===0)yield;(pole[((i+3)|0)]=((q.barva[i]|0)|0));}else {
(t=this.proj.symboly[q.index]);
if((t.typ==0))for((i=(0|0));(i<3);(i++)){if((++this.ticks&2047)===0)yield;(pole[((i+3)|0)]=((t.barva[i]|0)|0));}
}
if(((pole[0]>=0)&&(pole[3]>=0))){
if((p!=null))(yield* this.barvydleakcesymetrie(p.akce,p.pocetakci,pole));
if((q!=null))(yield* this.barvydleakcesymetrie(q.akce,q.pocetakci,ptr(pole,3)));
if((yield* this.shodabarev(pole,ptr(pole,3),3)))(byt=(255&255));
}
if(((pole[0]<0)&&(pole[3]<0))){
if((p.index==q.index)){
for((zn=(0|0));(zn<4);(zn++)){if((++this.ticks&2047)===0)yield;{
for((l=(0|0));(l<3);(l++)){if((++this.ticks&2047)===0)yield;{
(pole[((((Math.imul(zn,3)+l)|0)+6)|0)]=(s.barvyhran[zn][l]|0));
(pole[((((Math.imul(zn,3)+l)|0)+21)|0)]=(t.barvyhran[zn][l]|0));
}}
(yield* this.barvydleakcesymetrie(p.akce,p.pocetakci,ptr(ptr(pole,Math.imul(zn,3)),6)));
(yield* this.barvydleakcesymetrie(q.akce,q.pocetakci,ptr(ptr(pole,Math.imul(zn,3)),21)));
}}
(pole[18]=(0|0));
(pole[19]=(0|0));
(pole[20]=(s.barva[2]|0));
(yield* this.barvydleakcesymetrie(p.akce,p.pocetakci,ptr(pole,18)));
(pole[18]=(0|0));
(pole[19]=(0|0));
(pole[33]=(0|0));
(pole[34]=(0|0));
(pole[35]=(t.barva[2]|0));
(yield* this.barvydleakcesymetrie(q.akce,q.pocetakci,ptr(pole,33)));
(pole[33]=(0|0));
(pole[34]=(0|0));
if((this.h.shodasymbolu==0)){
for((ot=(0|0));(ot<2);(ot++)){if((++this.ticks&2047)===0)yield;{
for((sym=(0|0));(sym<4);(sym++)){if((++this.ticks&2047)===0)yield;{
(finsym=(p.symetrie|0));
(finot=(p.otoceni|0));
this.proj.pricistsymetrii(ref(()=>finsym,v=>finsym=v),ref(()=>finot,v=>finot=v),sym);
this.proj.pricistotoceni(ref(()=>finsym,v=>finsym=v),ref(()=>finot,v=>finot=v),ot);
if((finot>=2)){
(finsym=(((3-finsym)|0)|0));
(finot=(((3-finot)|0)|0));
}
if((q.otoceni<2))(l=(((q.symetrie+(q.otoceni<<2))|0)|0));else (l=(((((3-q.symetrie)|0)+(((3-q.otoceni)|0)<<2))|0)|0));
if(((this.mnoziny[p.index][((finsym+(finot<<2))|0)]==this.mnoziny[q.index][l])&&(yield* this.shodabarev(ptr(pole,6),ptr(pole,21),15))))(byt=((byt|(1<<((sym+(ot<<2))|0)))&255));
}}
}}
}else {
if((yield* this.shodabarev(ptr(pole,6),ptr(pole,21),15)))(byt=(255&255));
}
}
}
return byt;
};

// TVirtualThread::starthledani — translated in original statement order.
TVirtualThread.prototype.starthledani=function*(){
let p=null;
let ui=0;
let i=0;
let j=0;
let k=0;
let pocet=(0|0);
let pocetok=(0|0);
let opt=0;
let akthodnota=0;
let staryobraz=Boolean(false);
let nalezeno=Boolean(false);
let hodnotypromennych=vec("double");
let poleprvku=null;
(poleprvku=arrayOf("byte",[Math.imul(Math.imul(this.o.rozmermatice,this.o.rozmermatice),10)]));
hodnotypromennych.assign(this.h.pocetprom,0.0);
(this.vypishlasek=Boolean(false));
while(((pocet<this.h.pocethledani)&&(!this.Terminated))){if((++this.ticks&2047)===0)yield;{
if((!staryobraz)){
(k=(0|0));
for((j=(0|0));(j<this.o.rozmermatice);(j++)){if((++this.ticks&2047)===0)yield;{
for((i=(0|0));(i<this.o.rozmermatice);(i++)){if((++this.ticks&2047)===0)yield;{
(p=this.o.obsazeni(i,j));
if((p==null))(poleprvku[k]=(0&255));else {
(poleprvku[k]=(1&255));
p.atributy(ptr(ptr(poleprvku,k),1));
}
(k=(((k+10)|0)|0));
}}
}}
}
(staryobraz=Boolean(true));
this.o.smazatvse();
if(((this.g.nastaveni&4)!=0))this.sync(this.smazatobraz);
try{
(yield* this.startgenerovani());
}catch(caught){
(this.hlaska=((-1)|0));
(this.chyba=Boolean(true));
this.terminate();
}
(ui=(0>>>0));
while((((ui<this.h.pouzitealg.size())&&(!this.chyba))&&(!this.Terminated))){if((++this.ticks&2047)===0)yield;{
try{
(yield* this.starthodnoceni(this.h.pouzitealg[ui]));
}catch(caught){
(this.hlaska=((-1)|0));
(this.chyba=Boolean(true));
this.terminate();
}
if((!this.chyba)){
for((i=(0|0));(i<this.h.pocetprom);(i++)){if((++this.ticks&2047)===0)yield;if((this.h.promalg[i]==this.h.pouzitealg[ui])){
(hodnotypromennych[i]=this.vyslhodn[((this.vyslhodn.size()-this.h.promvysl[i])|0)]);
}}
}
(ui++);
}}
if(((!this.chyba)&&(!this.Terminated))){
if(this.h.vyhodnotitfunkci(hodnotypromennych,ref(()=>akthodnota,v=>akthodnota=v))){
if(((pocetok==0)||(akthodnota>opt))){
(opt=akthodnota);
(this.h.algvysl=(100&255));
(this.h.vysledky=copy(hodnotypromennych));
this.h.vysledky.push_back(opt);
(nalezeno=Boolean(true));
(staryobraz=Boolean(false));
}
(pocetok++);
}else {
(this.hlaska=(20|0));
(this.chyba=Boolean(true));
}
}
(pocet++);
(this.status=((((((((((((runtime.texty[19]+" ")+String(pocet))+"/")+String(this.h.pocethledani))+"   ")+runtime.texty[53])+" ")+String(pocetok))+"   ")+runtime.texty[27])+" ")+runtime.format("0.####",opt)));
this.sync(this.vypisstavu);
}}
if(nalezeno){
this.h.pocty.clear();
this.h.pocty.push_back(pocet);
this.h.pocty.push_back(pocetok);
for(const alg of this.h.pouzitealg)this.h.pocty.push_back(alg);
this.sync(this.uchovattextfunkce);
}
if(staryobraz){
this.o.smazatvse();
(k=(0|0));
for((j=(0|0));(j<this.o.rozmermatice);(j++)){if((++this.ticks&2047)===0)yield;{
for((i=(0|0));(i<this.o.rozmermatice);(i++)){if((++this.ticks&2047)===0)yield;{
if((poleprvku[k]!=0)){
(p=new TPrvekobrazu());
p.nastavit(ptr(ptr(poleprvku,k),1));
if((p.index==0xFFFF))(p.index=((-1)|0));
this.o.pridatprvek(p,i,j);
}
(k=(((k+10)|0)|0));
}}
}}
}

};

