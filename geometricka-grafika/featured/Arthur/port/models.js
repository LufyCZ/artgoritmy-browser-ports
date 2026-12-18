import {arrayOf,vec,vecOf,register,runtime,BorlandRandom,copy} from './runtime.js';
export class TSlovopravidla {
 constructor(){this.paramstr=vec('string');this.vysl=vec('int');this.ID=0;this.terminal=false;}
 nastavit(ID,terminal){this.ID=ID;this.terminal=terminal;this.paramstr.clear();this.vysl.clear();}
 pridatparametr(p){this.paramstr.push_back(p);this.vysl.resize(this.paramstr.length);}
}
export class TSlovovety {constructor(ID=0,terminal=false,hodnoty=vec('int')){this.ID=ID;this.terminal=terminal;this.hodnoty=copy(hodnoty);}}
export class TSymbol {
 constructor(){this.typ=0;this.symetrie=255;this.barva=arrayOf('byte',[3]);this.hrany=arrayOf('byte',[4]);this.barvyhran=arrayOf('byte',[4,3]);this.name='';this.pixels=new Uint8Array();this.width=0;}
 nastavit(tab){this.typ=tab[0];this.symetrie=tab[4];for(let i=0;i<4;i++)this.hrany[i]=tab[i+5];for(let i=0;i<4;i++)for(let j=0;j<3;j++){this.barvyhran[i][j]=tab[i*3+j+9];this.barva[j]=tab[j+1];}}
 atributy(tab){tab[0]=this.typ;tab[4]=this.symetrie;for(let i=0;i<4;i++)tab[i+5]=this.hrany[i];for(let i=0;i<4;i++)for(let j=0;j<3;j++){tab[i*3+j+9]=this.barvyhran[i][j];tab[j+1]=this.barva[j];}}
}
export class TPrvekobrazu {
 constructor(index=0,symetrie=0,otoceni=0,akce=0,pocetakci=0,h=0,s=0,l=0){Object.assign(this,{index:index|0,symetrie:symetrie&255,otoceni:otoceni&255,akce:akce&255,pocetakci:pocetakci&255});this.barva=vecOf('byte',[h,s,l]);}
 nastavit(tab){this.index=tab[0]+(tab[1]<<8);this.symetrie=tab[2];this.otoceni=tab[3];this.akce=tab[4];this.pocetakci=tab[5];for(let i=0;i<3;i++)this.barva[i]=tab[6+i];}
 atributy(tab){tab[0]=this.index&255;tab[1]=(this.index>>8)&255;tab[2]=this.symetrie;tab[3]=this.otoceni;tab[4]=this.akce;tab[5]=this.pocetakci;for(let i=0;i<3;i++)tab[6+i]=this.barva[i];}
}
export class TObraz {
 constructor(rm,rp){this.rozmermatice=rm;this.rozmerprvku=rp;this.symetrie=this.typsymetrie=this.akcesymetrie=0;this.barvapozadi=arrayOf('byte',[3]);this.matice=Array.from({length:rm},()=>Array(rm).fill(null));this.pocet=0;}
 nastavit(t){this.rozmermatice=t[0]+(t[1]<<8);this.rozmerprvku=t[2]+(t[3]<<8);this.symetrie=t[4];this.typsymetrie=t[5];this.akcesymetrie=t[6];for(let i=0;i<3;i++)this.barvapozadi[i]=t[7+i];}
 atributy(t){t[0]=this.rozmermatice&255;t[1]=(this.rozmermatice>>8)&255;t[2]=this.rozmerprvku&255;t[3]=(this.rozmerprvku>>8)&255;t[4]=this.symetrie;t[5]=this.typsymetrie;t[6]=this.akcesymetrie;for(let i=0;i<3;i++)t[7+i]=this.barvapozadi[i];}
 smazatvse(){for(const a of this.matice)a.fill(null);this.pocet=0;} pocetprvku(){return this.pocet;}
 pridatprvek(p,x,y){this.odebratprvek(x,y);this.matice[x][y]=p;this.pocet++;}
 odebratprvek(x,y){if(this.obsazeni(x,y)!==null){this.matice[x][y]=null;this.pocet--;}}
 obsazeni(x,y){if(x<0||y<0||x>=this.rozmermatice||y>=this.rozmermatice)throw Error('Access violation');return this.matice[x][y];}
}
export class TKonstrukce {
 constructor(){this.text=vec('string');this.rozsah=vec('int');this.pravdepodobnost=vec('double');this.gramatika=vec('vector:TSlovopravidla');}
 smazatvse(){this.rozsah.clear();this.pravdepodobnost.clear();this.gramatika.clear();}
 pridatpravidlo(s){this.text.push_back(s);}
}
export class TEvokace {
 constructor(){this.jas=this.barevnost=this.kontrast=50;this.priority=vecOf('byte',[0,1,2,3]);this.vbyt=vec('byte');}
 nastavit(t){this.jas=t[0];this.barevnost=t[1];this.kontrast=t[2];for(let i=0;i<4;i++)this.priority[i]=t[i+3];}
 atributy(t){t[0]=this.jas;t[1]=this.barevnost;t[2]=this.kontrast;for(let i=0;i<4;i++)t[i+3]=this.priority[i];}
 smazatpreference(){this.vbyt.clear();} zmenavelikosti(v){this.vbyt.resize(v,50);}
 nastavitpreferenci(i,p){if(i>=this.vbyt.length)this.zmenavelikosti(i+1);this.vbyt[i]=p;}
 vratitpreferenci(i){if(i>=this.vbyt.length)this.zmenavelikosti(i+1);return this.vbyt[i];} zrusitpreferenci(i){this.vbyt.erase(i);}
}
export class TGenerovani {
 constructor(){this.kde=this.nastaveni=0;this.pocetiteraci=10000;this.rndseed=0;this.veta=vec('TSlovovety');}
 nastavit(t){this.kde=t[0];this.nastaveni=t[1];this.pocetiteraci=t[2]+(t[3]<<8)+(t[4]<<16)+(t[5]<<24);this.rndseed=(t[6]+(t[7]<<8)+(t[8]<<16)+(t[9]<<24))>>>0;}
 atributy(t){t[0]=this.kde;t[1]=this.nastaveni;for(let i=0;i<4;i++){t[2+i]=(this.pocetiteraci>>>(8*i))&255;t[6+i]=(this.rndseed>>>(8*i))&255;}}
}
export class THodnoceni {
 constructor(){
 this.textfunkce=this.funkce='';this.preklady='~!@#$%<>?';this.pocetslov=9;this.pocetprom=18;
 this.slova=vecOf('string',['ln','log2','log10','sin','cos','tan','arcsin','arccos','arctan']);
 this.promorig=vecOf('string',['N','m','R','I','I_max','I_sup',"I'",'H','H_max','H_sup','c_M','t_ref','t_min','c_ref','T','O','L','C']);
 this.promenne=vecOf('string',this.promorig.map(s=>s.toLowerCase()));this.promjedn=vecOf('string',['','','%','b','b','b','b/s','b','b','b','b/s','s','s','','','','','']);
 this.promalg=vecOf('byte',[0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,1,1]);this.promvysl=vecOf('int',[1,2,3,4,5,6,7,8,9,10,11,12,13,14,4,3,2,1]);
 this.alg=this.shodasymbolu=0;this.shodabarev=arrayOf('byte',[3]);this.pocethledani=100;this.algvysl=255;this.c_M=16;this.t_ref=8;this.vysledky=vec('double');this.pocty=vec('int');this.pouzitealg=vec('byte');this.nazvysymb=vec('string');
 }
 nastavit(t){this.alg=t[0];for(let i=0;i<3;i++)this.shodabarev[i]=t[i+1];this.shodasymbolu=t[4];this.pocethledani=t[5]+(t[6]<<8)+(t[7]<<16)+(t[8]<<24);this.algvysl=t[9];}
 atributy(t){t[0]=this.alg;for(let i=0;i<3;i++)t[i+1]=this.shodabarev[i];t[4]=this.shodasymbolu;for(let i=0;i<4;i++)t[i+5]=(this.pocethledani>>>(i*8))&255;t[9]=this.algvysl;}
}
export class TProjekt {
 constructor(){this.datumvytvoreni=this.datumzmeny=0;this.symboly=vec('TSymbol');this.obraz=new TObraz(1,1);this.konstrukce=new TKonstrukce();this.evokace=new TEvokace();this.generovani=new TGenerovani();this.hodnoceni=new THodnoceni();this.autor=this.nazev=this.popis=this.grammar='';this.names=Array(6).fill('(new)');}
}
export class TVirtualThread {
 constructor(proj,ui={}){Object.assign(this,{proj,ui:{koefztmavnuti:0.2,...ui},o:proj.obraz,k:proj.konstrukce,e:proj.evokace,g:proj.generovani,h:proj.hodnoceni,pocsym:proj.symboly.length,Terminated:false,vypishlasek:true,hlaska:-1,status:'',chyba:false,ticks:0});
 for(const n of 'hlaska prvkucastiobrazu prvkucelkem globjas pocitadlo maxiteraci velikostx velikosty x0 y0 zn i l a b c d j v1 v2 v3 bx by cx cy rnd d1 d2'.split(' '))if(!(n in this))this[n]=0;
 for(const n of 'pomvect preferpocty poctysymbolu pouzitebarvy kontrasty'.split(' '))this[n]=vec('int');this.vyslhodn=vec('double');this.mnoziny=vec('vector:byte');this.pole=arrayOf('int',[12]);this.prior=arrayOf('int',[4]);this.rgb=arrayOf('byte',[3]);this.rng=new BorlandRandom();
 }
 rand(){return this.rng.rand();} srand(n){this.rng.srand(n);} sync(f){f.call(this);} terminate(){this.Terminated=true;}
 initrandomu(){if((this.g.nastaveni&8)===0)this.g.rndseed=runtime.time();this.srand(this.g.rndseed);}
 vypisstavu(){this.ui.status?.(this.status);} smazatobraz(){this.ui.clear?.();} zobrazitprvkyobrazu(){if(this.g.nastaveni&4)this.ui.draw?.(this.pole);} uchovattextfunkce(){this.h.textfunkce=this.proj.functionText||'';}
 *Execute(akce){try{yield* this.vypocetshodnychvariantsymbolu();this.chyba=false;if(akce===1){this.initrandomu();yield* this.startgenerovani();}if(akce===2){yield* this.starthodnoceni(this.h.alg);if(!this.Terminated){this.h.algvysl=this.h.alg;this.h.vysledky=copy(this.vyslhodn);this.h.pocty=copy(this.pomvect);}}if(akce===3){this.initrandomu();yield* this.starthledani();}}catch(error){this.chyba=true;this.exception=error;}this.g.veta.clear();if(this.chyba&&this.hlaska<0)this.hlaska=33;return this.hlaska;}
}
for(const [n,c] of Object.entries({TSlovopravidla,TSlovovety,TSymbol,TPrvekobrazu,TObraz,TKonstrukce,TEvokace,TGenerovani,THodnoceni,TProjekt,TVirtualThread}))register(n,c);
