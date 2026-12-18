// Line-by-line translation of collage_rollage/ImageTransform.java.
import { BufferedImage, TYPE_INT_RGB, d2i, idiv, listGet } from './BufferedImage.js';
import { asin, toDegrees } from './JavaMath.js';

export class ImageTransform {
    
    constructor(){}
    
    /**
     * Urceni sirky elementu obrazu vuci jeho velikosti, prihlizi se na zmer elementu.
     * @param smer - priznak smeru
     * @param w - sirka vystupniho obrazku
     * @param h - vyska vystupniho obrazku 
     * @param casti - pocet pozadovanych casti v obraze
     * @return 
     */
    sirkaObjektu( smer, w, h, casti ){
        if (smer == 0){
            return h/casti;
        }else {
            return w/casti;
        }
    }
    
    /**
     * Manazer urcovani sirky objektu.
     * @param smer
     * @param w
     * @param h
     * @param sirka
     * @param sirka2
     * @param radek
     * @return 
     */
    ziskejSirkuCasti( smer, w, h, sirka, sirka2, radek ){
        if ( w > h ){
            if (radek){
                return this.sirkaObjektu( smer, w, h, d2i(sirka) );
            }else {
                return this.sirkaObjektu( smer, w, h, d2i(sirka2) );
            }
        } else {
            if (radek){
                return this.sirkaObjektu( smer, w, h, d2i(sirka2) );
            }else {
                return this.sirkaObjektu( smer, w, h, d2i(sirka) );
            }            
        }    
    }
    
   /**
    * Funcke rozdeli pozadovany pocet casti na scitance podle veliskoti vystupniho obrazu.
    * @param casti
    * @param chciVetsiCislo
    * @param w
    * @param h
    * @return 
    */
    ziskejScitanec(casti, chciVetsiCislo, w, h ){
        let vetsiXkrat;
        let scitanec;
        
        if ( w == h ){
            if ( casti%2 == 0 ){
                return (chciVetsiCislo)? d2i(casti/2) : casti;   // ve vysce obrazu se vzdy 2 elementy spoji v 1
            }else {                                         // proto v sirce /2 a ve vysce ne
                return (chciVetsiCislo)? d2i((casti/2+0.5)) : (casti+1);
            }
        }else{
            if ( w < h ){
                vetsiXkrat = w/h;
            }else {
                vetsiXkrat = h/w;
            }
            scitanec = d2i((casti*vetsiXkrat));
            return (chciVetsiCislo)? scitanec: (casti-scitanec)*2;  // *2 -> ve vysce se spojuji 2 elementy v 1
        }
    }
    
    /**
     * Rozdeleni poctu casti na dva co nejvetsi nasobky, ktere po vynasobeni daji pozadovany
     * pocet casti. Podle priznaku se vraci vetsi nebo mensi z hodnot.
     * @param casti
     * @param chciVetsiCislo
     * @return 
     */
    ziskejNejvetsiDelitele( casti, chciVetsiCislo ){
        let min = 1, help2;
        let sirka, sirka2;
        let max = casti, help;
        
        sirka = min; 
        sirka2 = max;
        
        min++;
        while ( min < max ){    // dokud se neprekryji -> tzn. nejsou si co nejblize
            help = casti/min;
            help2 = d2i((casti/min));
            if ( help == help2 ){
                max = help;
                sirka = min;
                sirka2 = max;
            }
            min++;
        }
        
        if (chciVetsiCislo){
            return ( sirka > sirka2 )? sirka: sirka2;
        }else {
            return ( sirka > sirka2 )? sirka2: sirka;
        }
    }
    
   /**
    * Funkce vlozi jeden radek pro rohovy styl.
    * @param imgHelp - vystupni obrazek.
    * @param w - sirka obrazu
    * @param citacSirky - citac usle sirky
    * @param i - priznak sloupce
    * @param index - index obrazu do listu 
    * @param sirka - sirka elementu v obraze
    * @param miniList - list se vstupnimi obrazky
    * @param imgCount - celkovy pocet obrazku v listu
    * @param changeLine - priznak zmeny
    * @param roh - priznak rohu
    * @param zmena - velikost zmeny, pokud se scaluje
    */
    vlozRadekProRohovy( imgHelp, w, citacSirky, i, index, sirka,
            miniList, imgCount, changeLine, jeVlevo, roh, zmena){
        let zmeny = 0, citacZmeny;
        
        citacZmeny = ( jeVlevo )? 0 : changeLine;
        
        for (let j = 0; j < w; j++ ){
            // if ( jeVlevo ){ ->dej nejakou podminku aby se to tu otocilo
            if (( changeLine <= zmeny ) || ( j < d2i(citacSirky) ) || ( (j+1) == w )){
                imgHelp.setRGB(j, i, listGet(miniList, index).getRGB(j, i) );
            }else { 
                if ( roh < 4 ){
                    zmeny++;
                }
                if ( roh == 1 ){
                    index = ((index+(imgCount-1)) % imgCount);   
                }else {
                    index = (index+1) % imgCount;
                }
                imgHelp.setRGB(j, i, listGet(miniList, index).getRGB(j, i) );
                if ( jeVlevo ){
                    citacZmeny++;
                }else {
                    citacZmeny--;
                }
                citacSirky += sirka + citacZmeny*zmena;
            }
        }
    }
    
    /**
     * Vypocita vzdalenost dvou bodu.
     * @param j - x-ova souradnice bodu
     * @param i - y-ova souradnice bodu
     * @param sX - x-ova souradnice stredu
     * @param sY - y-ova souradnice stredu
     * @return 
     */
    spoctiVzdalenostPixeluOdStredu( j, i, sX, sY ){
        let vzd = Math.sqrt((Math.imul(sX-j,sX-j) + Math.imul(sY-i,sY-i)) | 0);
        return vzd;
    }
    
    /**
     * Funkce na vypocet souradnic stredu.
     * @param w -sirka obraz
     * @param h - vyska obrazu
     * @param stred - priznak stredu (4= uprostred, 0-3= rohy obrazu)
     * @param chciX - prznak kterou souradnici chci
     * @return 
     */
    spoctiSouradniceStredu( w, h, stred, chciX ){
        if ( stred == 4 ){  // ulozime souradnice pozadovaneho stredu
            return (chciX)? (d2i((d2i((w-1)/2)))) : d2i((d2i((h-1)/2)));
        }else {
            if ( chciX ){
                return ( stred%2 == 0 )? 0 : w-1;
            }else{
                return ( stred < 2 )? 0 : h-1; 
            }
        }
    }
    
   /**
    * Funkce na vlozeni jednoho radku pro trojuhelnikovy styl.
    * @param imgHelp - vystupni obrazek.
    * @param w - sirka obrazu
    * @param i - priznak sloupce
    * @param index - index obrazu do listu 
    * @param sirka - sirka elementu v obraze
    * @param miniList - list se vstupnimi obrazky
    * @param smer - priznak smeru ukladani elementu
    * @param zmena - velikost zmeny, pokud se scaluje
    * @param radek - priznak radku
    */
    vlozRadekTrojuhelnikovy( imgHelp, w, i, index, sirka,
                    miniList, smer, zmena, radek ){
        
        let citacElementu = 0, citacZmen = 0, delitel;
        let citacSirky = 0, prirustekElem, sirkaElem;
        
        for (let j = 0; j < w; j++ ){  // x
            index = 0;
            delitel = (citacElementu%2 == 0)? 2 : 1;
            sirkaElem = sirka + citacZmen*zmena;                // sirka elementu, se kterym se prave pracuje
           
            if ( j > ((sirkaElem/delitel) + citacSirky)){
                citacElementu++;
                if (( citacElementu % 2 ) == 0 ){
                    citacSirky += sirkaElem;
                    citacZmen++;
                    sirkaElem = sirka + citacZmen*zmena;
                }
            }
            
            prirustekElem = (sirkaElem/2)/radek;                // radkovy prirustek pro dany element 
            
            if (( 1 < i*prirustekElem ) && ( d2i((i*prirustekElem)) < d2i(((sirkaElem/2)-1)) )){ // pokud uz lze zaznamenat aspon 1 pixel
                
                if (( citacElementu % 2 ) == 0 ){ // vypocet jestli jsem v trouhelniku nebo v "mezere" pro sude pulelementy
                    if ( j <= d2i((i*prirustekElem + citacSirky))) {
                        index = 1;
                    }
                }else { // vypocet jestli jsem v trouhelnike nebo v "mezere" pro liche pulelementy
                    if ( j >= (citacSirky + sirkaElem - i*prirustekElem)){
                        index = 1;
                    }
                }
            }else { // osetreni krajnich mezi 
                if ( d2i((i * prirustekElem)) >= d2i(((sirkaElem/2)-1)) ){
                    index = 1;
                }
            }
            
            if ( smer != 0 ){
                imgHelp.setRGB(j, i, listGet(miniList, index).getRGB(j, i) );
            }else {
                imgHelp.setRGB(i, j, listGet(miniList, index).getRGB(i, j) );
            }
        }
    }
    
    /**
     * Vypocet zmeny v obrazy pro scalovani.
     * @param sirka - sirka 1 elementu
     * @param delka - delka strany obrazu
     * @return 
     */
    ziskejPomernouCastZmeny( sirka, delka ){
        let zmena, casti;
        
        casti = delka / sirka;
        
        if ( casti%2 == 0 ){
            zmena = (sirka / 2 ) / (casti/2);
        }else {
            zmena = (sirka / 2 ) / ((casti-1) /2 );
        }
        return zmena;
    }
    
    /**
     * Manazer pro ziskani hodnoty zmeny obrazu.
     * @param skala - priznak skalovani
     * @param casti - pocet casti obrazu
     * @param velikost - velikost strany obrazku
     * @return 
     */
    ziskejHodnotuZmeny( skala, casti, velikost ){
        let zmena = ( skala == 0 )? 0 : this.ziskejPomernouCastZmeny( casti, velikost );    
        zmena = ( skala == 1 )? zmena*(-1) : zmena;
        return zmena;
    }
    
    /**
     * Ziskani sirky elementu pri scalovani.
     * @param casti - pocet casti v obraze
     * @param vel - velikost strany obrazu
     * @param zmena - veliskot zmeny
     * @return 
     */
    ziskejNovouSirkuCasti( casti, vel, zmena ){
        let pocetCasti = d2i((vel / casti));
        let sum = (0.5 * (pocetCasti-1) * pocetCasti);
        return ((vel - sum*zmena)/pocetCasti);
    }
    
    /**
     * Funcke zjisti, v jakem pasmu od stredu se dany pixel nachazi - vraci jeho cislo.
     * @param vzdalOdStredu - vzdalenost pixelu od stredu zobrazeni
     * @param sirka - sirka zakladnho elementu
     * @param zmena - pomerna zmena elementu
     * @return 
     */
    checkVzdalenostOdStredu( vzdalOdStredu, sirka, zmena ){
        let citac = 0;
        let citacSirky = 0;
        
        while ( true ){
            citacSirky += sirka + citac*zmena;
            if ( vzdalOdStredu < citacSirky ){
                return citac;
            }
            citac++;
        }
    }
    
    /**
     * Funkce vklada po radcich pixely do vytupniho obrazu. Styl dlazdice.
     * @param casti - pocet casti obrazku
     * @param miniList - list s obrazky
     * @param w - sirka vystupniho obrazku
     * @param h - vyska vystupniho obrazku
     * @param skala - skalovani obrazku - 0=neskalovat, 1-velke-male, 2-male-velke
     * @return bufferedImage - vysledny obrazek
     */
    cihlovityObr( casti, miniList, w, h, skala ){
        // skala 0-zadne      1-velke-male        2-male-velke
        let imgHelp = new BufferedImage( w, h, TYPE_INT_RGB);//listGet(miniList, 0);
        // 0 = vodorovne, 1 = svisle
        let imgCount = miniList.length;
        let sirka , sirka2, citac_sirkyH, citac_sirkyW, castiW, castiH, sum, zmenaH, zmenaW;
        let index, lastIndex = 0, pocetCastiH, pocetCastiW, citacZmen = 0;
                
        sirka = this.ziskejNejvetsiDelitele( casti, true );  // true = chci vetsi ze ziskanych cisel
        sirka2 = this.ziskejNejvetsiDelitele( casti, false );
               
        castiW = this.ziskejSirkuCasti( 1, w, h, d2i(sirka), d2i(sirka2), true );
        castiH = this.ziskejSirkuCasti( 0, w, h, d2i(sirka), d2i(sirka2), false );
        
        zmenaH = this.ziskejHodnotuZmeny( skala, castiH, h );
        zmenaW = this.ziskejHodnotuZmeny( skala, castiW, w );    
        
        castiW = this.ziskejNovouSirkuCasti( castiW, w, zmenaW );
        castiH = this.ziskejNovouSirkuCasti( castiH, h, zmenaH );
        
        citac_sirkyH = castiH;
        
        for (let i = 0; i < h; i++ ){
            if (( i == d2i(citac_sirkyH) ) && ( (i+1) != h )){
                lastIndex = (lastIndex+1) % imgCount;
                citacZmen++;
                citac_sirkyH += castiH + citacZmen*zmenaH;
            }
            index = lastIndex;
            
            citac_sirkyW = castiW;
      //    10 - default hodnota, jen aby se neaktivoval citac -> lze jakekoliv cislo vetsi nez nula
      //    5 = index rohu = zadny roh,    true = menit indexy zleva
            this.vlozRadekProRohovy( imgHelp, w, citac_sirkyW, i, index, castiW, miniList, imgCount, 10, true, 5, zmenaW );
        }
        
        return imgHelp;
    }
    
    /**
     * Paprskovity styl. Funkce podle zvoleneho stredu rozdeli okolni obraz na stupne podle poctu pozadovanych
     * casti, pak vklada pixely z obrazku podle prislusnosti do dane vysece.
     * @param casti - pocet casti obrazku
     * @param miniList - list s obrazky
     * @param w - sirka vystupniho obrazku
     * @param h - vyska vystupniho obrazku
     * @param stred - index stredu objektu
     * @return bufferedImage - vysledny obrazek
     */
    paprskovityObr( casti, miniList, w, h, stred){
        let imgHelp = new BufferedImage( w, h, TYPE_INT_RGB);
        let index = 0, imgCount, sX, sY, yMal, minus, l, k, plus, krat;
        let uhel, stupne, uhelBodu, uhelBoduStupne, sinUhlu, pocetUhlu;
        
        imgCount = miniList.length;
        // index stredu = 4 - pokud je stred uprostred obrazku = 360° kolem, jinak je 0-3 pro rohy = 90° kolem
        stupne = ( stred == 4 )? 360 : 90;
        uhel = stupne / casti;
        yMal = ( stred <= 1 )? -1 : 1;  // pokud je stred nahore, vychazelo by deleni zaporne -> *-1 
        minus = ( h <= w )? d2i(h/100) : d2i(w/100);    // kolik se bude odecitat od zacatku, aby tam nebyl bordel... 
                                            // 40 urceno experimentalne
        sX = this.spoctiSouradniceStredu ( w, h, stred, true );
        sY = this.spoctiSouradniceStredu ( w, h, stred, false );

        for (let i = 0; i < h; i++ ){   // y  .. k
            for (let j = 0; j < w; j++ ){  // x  .. l
                k = i;
                l = j; 
                plus = 0;
                krat = 1;
                
                if ( stred == 4 ){  // stred uprostred obrazku
                    if ( j > sX ){
                        l = w - j;
                        plus = -180;    // druhy kvadrant do 1. -> odectu ziskane stupne od poloviny celku = 180 stupnu
                        krat = -1;
                    } 
                    if ( i > sY ){ // musim bod dostat do 1.kvadrantu
                        k = h - i;
                        if ( plus != 0 ){   // treti kvadrant se presune do 1. -> prictu pak jen 180stupnu
                            plus = 180;
                            krat = 1;
                        }else {
                            plus = -360;    // musim odecist vypocteny uhel -> 4. kvadrant
                            krat = -1;
                        }
                    }
                }
                
                // alfa = (S.y - A.y) / sqrt( (S.x - A.x)*(S.x - A.x) + (S.y - A.y)*(S.y - A.y) ) <= sin (alfa)
                if ((( j < minus ) && ( i < minus ) && ( sX == 0 ) && ( sY == 0 )) ||
                    (( w-minus < j ) && ( i < minus ) && ( sX == w-1 ) && ( sY == 0 )) || 
                    (( w-minus < j ) && ( h-minus < i ) && ( sX == w-1 ) && ( sY == h-1 )) ||
                    (( j < minus ) && ( h-minus < i ) && ( sX == 0 ) && ( sY == h-1 )) || 
                    (( sX == (d2i((w-1)/2)) ) && ( sY == (d2i((h-1)/2)) ) && 
                     ( (sX-(minus)) < j ) && ( j < (sX+(minus)) ) && ((sY-(minus)) < i ) && ( i < (sY+(minus)))))
                {
                    imgHelp.setRGB(j, i, listGet(miniList, 0).getRGB(j, i) );
                }else if ((j+1) == w ) {
                    imgHelp.setRGB(j, i, listGet(miniList, index).getRGB(j, i) );
                }else {
                    uhelBodu = (sY - k)*yMal/Math.sqrt((sX - l)*(sX - l) + (sY - k)*(sY - k));
                    uhelBoduStupne = toDegrees(asin(uhelBodu));
                    if ( stred == 4 ){
                        uhelBoduStupne = (plus + uhelBoduStupne) * krat;
                    }
                    pocetUhlu =  uhelBoduStupne / uhel;
                    index = (d2i(pocetUhlu) % imgCount);       // modulo pocet obrazku -> ziskam index obrazku pro bod
                    imgHelp.setRGB(j, i, listGet(miniList, index).getRGB(j, i) );
                }
            }
        }
        return imgHelp;
    }
        
    /**
     * Prouzkovy styl. Lze zacinat obrazek x-tym pruhem z puvodniho obrazk. Lze skalovat.
     * @param casti - pocet casti obrazku
     * @param miniList - list s obrazky
     * @param smer - priznak smeru prouzku - vodorovne=0, svisle=1
     * @param w - sirka vystupniho obrazku
     * @param h - vyska vystupniho obrazku
     * @param zacatek - priznak, kterym prouzkem obrazu se ma zacinat
     * @param skala - priznak skalovani
     * @return 
     */
    pruhovanyObr( casti, miniList, smer, w, h, zacatek, skala ){
        let imgHelp = new BufferedImage( w, h, TYPE_INT_RGB);//listGet(miniList, 0);
        // 0 = vodorovne, 1 = svisle
        let imgCount = miniList.length;
        let sirka, citac_sirky, help = 0, zmena;
        let porovnani, iterace = 0, porovnani2, velikost, index = 0, k, l = 0, last = 0, last2 = 0, citacZmen = 0;
        
        velikost = ( smer == 0 )? h : w;
        sirka = this.sirkaObjektu( smer, w, h, casti );  
        
        if ( zacatek != -1 ){
            help = (zacatek == 0)? sirka*zacatek : sirka*zacatek -1;    // -1 - protoze pole je indexovane 0-n a velikost sirky se pocita
                                        // z velikosti obrazku, ktery je bran jako 1-n ... proto se musi odecist 1pixel
            if ( smer != 0 ){
                if (( imgCount * (casti-zacatek)) == casti ){
                    help = help - 1;
                }
                k = d2i(help);
                last = k;
            }else {
                l = d2i(help);
                last2 = l;
            }
        }
        
        zmena = this.ziskejHodnotuZmeny( skala, sirka, velikost );
        sirka = this.ziskejNovouSirkuCasti( sirka, velikost, zmena );
        
        citac_sirky = sirka;
        
        for (let i = 0; i < h; i++ ){ // TODO: pri radcich spatne citam a pri - od 6 - se saha za hranici pole
            if ( smer != 0 ){
                index = 0;
            }else {
                if (( zacatek != -1 ) && ( i >= d2i(citac_sirky) )){
                    if ( iterace == (imgCount-1)){      // TODO             
                        last2 = l;
                        iterace = 0;
                    }else {
                        l = last2;
                        iterace++;
                    }
                }
            }
            
            if (( zacatek != -1 ) && ( smer != 0 )){
                k = d2i(help);
                last = k;
            }else {
                k = 0;
            }
            for (let j = 0; j < w; j++ ){
                porovnani = ( smer == 0 )? i : j;    // j = k , i = l
                porovnani2 = ( smer == 0 )? i : j;
                if (( porovnani < d2i(citac_sirky) ) || ( (porovnani2+1) == velikost )) {
                    imgHelp.setRGB(j, i, listGet(miniList, index).getRGB(k, l) );
                }else {
                    index = (index+1) % imgCount;
                    if ( zacatek != -1 ){
                        if ( index == 0 ){
                            last = k;
                        }else{
                            if ( smer != 0 ){
                                k = last;
                            }
                        }
                    }

                    citacZmen++;
                    imgHelp.setRGB(j, i, listGet(miniList, index).getRGB(k, l) );
                    citac_sirky += sirka + citacZmen*zmena;
                }
                k++;
            }
            if ( smer != 0 ){
                citac_sirky = sirka;
                citacZmen = 0;
            }

            l++;
            
        }
        
        return imgHelp;
    }
   

    /**
     * Kruznicovy styl. Volba mezi 5 polohami stredu - v rozich a uprostred.
     * @param casti - pocet casti obrazku
     * @param miniList - list s obrazky
     * @param w - sirka vystupniho obrazku
     * @param h - vyska vystupniho obrazku
     * @param stred - index stredu kruznice
     * @param skala - priznak pozadovenaho skalovani
     * @return bufferedImage - vysledny obrazek
     */
    kruznicovityObr( casti, miniList, w, h, stred, skala){
        let imgHelp = new BufferedImage( w, h, TYPE_INT_RGB);
        let index, imgCount, sX, sY, xSirekOdStredu;
        let vzdalOdStredu, sirka, delkaUhlopricky, zmena;
        
        imgCount = miniList.length;
        // pocet casti se odpocitava od delsi strany, pripadna pulkola se pocitaji jako 1 objekt
        delkaUhlopricky = Math.sqrt((Math.imul(w-1,w-1) + Math.imul(h-1,h-1)) | 0);
        
        if ( stred == 4 ){  // ulozime souradnice pozadovaneho stredu
            delkaUhlopricky = delkaUhlopricky/2;
        }
        
        sX = this.spoctiSouradniceStredu ( w, h, stred, true );
        sY = this.spoctiSouradniceStredu ( w, h, stred, false );
        
        sirka = delkaUhlopricky/casti;
        
        zmena = this.ziskejHodnotuZmeny( skala, sirka, delkaUhlopricky );
        sirka = this.ziskejNovouSirkuCasti( sirka, delkaUhlopricky, zmena );
        
        for (let i = 0; i < h; i++ ){   // y
            for (let j = 0; j < w; j++ ){  // x
                vzdalOdStredu = this.spoctiVzdalenostPixeluOdStredu( j, i, sX, sY ); // ziskam vzdalenost bodu od zvoleneho stredu
                xSirekOdStredu = this.checkVzdalenostOdStredu( vzdalOdStredu, sirka, zmena );         // vypocitam pocet sirek prvku od stredu
                index = (xSirekOdStredu % imgCount);       // modulo pocet obrazku -> ziskam index obrazku pro bod
                imgHelp.setRGB(j, i, listGet(miniList, index).getRGB(j, i) );
            }
        }
        
        return imgHelp;
    }
        
    /**
     * Funkce vklada po radcich pixely do vytupniho obrazu. Styl rohove casti obrazku.
     * @param casti - pocet casti obrazku
     * @param miniList - list s obrazky
     * @param w - sirka vystupniho obrazku
     * @param h - vyska vystupniho obrazku
     * @param roh - priznak rohu, ve kterem se ma zacinat
     * @param skala - priznak typu skalovani obrazku
     * @return bufferedImage - vysledny obrazek
     */
    rohovyObr( casti, miniList, w, h, roh, skala ){
        let imgHelp = new BufferedImage( w, h, TYPE_INT_RGB);
        let index, lastIndex = 0, imgCount, changeLine, line, citacZmen = 0, skala2=0;
        let citac_sirkyH, sirka, sirka2 = 0, citacSirky, zmena, zmena2, citacZmenaSloupce;
        let prvniSloupecStejny, jduShora, jeVlevo;

        if ( skala != 0 ){
            skala2 = ( skala == 1 )? 2 : 1;
        }
        imgCount = miniList.length;
        
        // Original diagnostic: System.err.println(roh).
        
        line = ( h <= w )? h : w;
        sirka = line/casti;  // pocet casti se odpocitava od kratsi strany
        
        if ( roh % 2 == 0 ){// zjisti zda bude 1. sloupec ze stejneho obrazu
            prvniSloupecStejny = true;
            jeVlevo = true;
        }else {
            prvniSloupecStejny = false;
            jeVlevo = false;
        }

        if ( roh <= 1 ){
            jduShora = true;    // index 0 a 1 maji levy a pravy horni roh --> true
            changeLine = 0;
        }else {
            jduShora = false;
            changeLine = (casti-1); // -1 -> indexuju od nuly - pr: 10 casti = index 0-9
        }
        
        zmena = this.ziskejHodnotuZmeny( skala, sirka, line );
        zmena2 = this.ziskejHodnotuZmeny( skala2, sirka, line );
        sirka2 = this.ziskejNovouSirkuCasti( sirka, line, zmena2 );
        sirka = this.ziskejNovouSirkuCasti( sirka, line, zmena ); 
        if ( roh <= 1 ){
            sirka2 = sirka;
            zmena2 = zmena;
        }
        
        citac_sirkyH = sirka2;
        citacZmenaSloupce = 0;
        if ( roh == 3 ){
            citacZmenaSloupce = (casti-1)*sirka + zmena*0.5*(casti-2)*(casti-1);
        }
        
        for (let i = 0; i < h; i++ ){
            if (( i == d2i(citac_sirkyH) ) && ( (i+1) != h )){
                citacZmen++;
                citac_sirkyH += sirka2 + citacZmen*zmena2;
                changeLine = ( jduShora )? (changeLine+1) : (changeLine-1);
                if ( roh != 3 ){
                    citacZmenaSloupce += sirka + (changeLine-1)*zmena;
                }else {
                    citacZmenaSloupce -= sirka + (changeLine)*zmena;
                }
                if ( !prvniSloupecStejny ){
                    lastIndex = (lastIndex+1) % imgCount;
                }
            }
            index = lastIndex;
            
            citacSirky = (jeVlevo)? sirka: w-citacZmenaSloupce;      // urceni, kdy se zacne index obrazku menit
            this.vlozRadekProRohovy( imgHelp, w, citacSirky, i, index, sirka, miniList, imgCount, changeLine, jeVlevo, roh, zmena );
        }
        
        return imgHelp;
    }   
 
    /**
     * Funkce vklada po radcich pixely do vytupniho obrazu. Styl schodovite prouzky.
     * @param casti - pocet casti obrazku
     * @param miniList - list s obrazky
     * @param w - sirka vystupniho obrazku
     * @param h - vyska vystupniho obrazku
     * @param smer - urceni smeru, jak maji schodky jit - zleva-doprava=0, zprava doleva=1
     * @param skala - priznak skalovani
     * @return bufferedImage - vysledny obrazek
     */
    schodoviteObr( casti, miniList, w, h, smer, skala){
        let imgHelp = new BufferedImage( w, h, TYPE_INT_RGB);//listGet(miniList, 0);
        // 0 = vodorovne, 1 = svisle
        let imgCount = miniList.length;
        let sirka , sirka2, citac_sirkyH, citac_sirkyW, castiW, castiH, novaSirka;
        let index, lastIndex = 0, citacZmeny;
        let swapRadek = true;
        
        // rozdeli pozadovany pocet casti na dve skupiny podle proporci obrazku
        // sirka + sirka2 = casti
        sirka = this.ziskejScitanec( casti, true, w, h );
        sirka2 = this.ziskejScitanec( casti, false, w, h );
        
        // ziska sirku a vysku pro pozadovany element - schodek
        castiW = this.ziskejSirkuCasti( 1, w, h, d2i(sirka), d2i(sirka2), true );
        castiH = this.ziskejSirkuCasti( 0, w, h, d2i(sirka), d2i(sirka2), false );
        
        citacZmeny = ( smer == 0 )? 1 : 0;
        citac_sirkyH = castiH;
        novaSirka = castiW;
        
        for (let i = 0; i < h; i++ ){
            if (( i == d2i(citac_sirkyH) ) && ( (i+1) != h )){
                citacZmeny++;
                if ( citacZmeny%2 == 0 ){// zmena indexu se provadi jen jedno za 2 radky-> posun elementu o pulku jehodelky
                    // lastIndex+ingcount-1 => citani pozadu
                    if ( smer == 0 ){   // prouzky zleva doprava - zpetne toceni indexu
                        lastIndex = ((lastIndex+(imgCount-1)) % imgCount);    
                    }else{              // prouzky zprava doleva -> pricitani indexu +1
                        lastIndex = ((lastIndex+1) % imgCount);  
                    }
                }
                citac_sirkyH += castiH;
                novaSirka = (swapRadek)? castiW/2: castiW;
                swapRadek = !swapRadek;
            }
            index = lastIndex;
            citac_sirkyW = novaSirka;
            
            this.vlozRadekProRohovy( imgHelp, w, citac_sirkyW, i, index, castiW, miniList, imgCount, 10, true, 5, 0 );
        }
        
        return imgHelp; 
    }
     
    /**
     * Trojuhelnikovy styl. 
     * @param casti - pocet casti obrazku
     * @param miniList - list s obrazky
     * @param w - sirka vystupniho obrazku
     * @param h - vyska vystupniho obrazku
     * @param smer - zda maji byt elementy vodorovne nebo svisle
     * @param skala - priznak pozavodaneho skalovani
     * @return bufferedImage - vysledny obrazek
     */
    trojuhelnickyObr( casti, miniList, w, h, smer, skala ){
        let imgHelp = new BufferedImage( w, h, TYPE_INT_RGB);//listGet(miniList, 0);
        // 0 = vodorovne, 1 = svisle
        let sirka, zmena;
        let index = 0, radek, sloupec;
        
        radek = ( smer == 0 )? w : h;
        sloupec = ( smer == 0 )? h : w;
        sirka = idiv(sloupec, idiv(casti, 2));          // sirka 1 elementu        
        
        zmena = this.ziskejHodnotuZmeny( skala, sirka, sloupec );
        sirka = this.ziskejNovouSirkuCasti( sirka, sloupec, zmena );
                    
        for (let i = 0; i < radek; i++ ){
            this.vlozRadekTrojuhelnikovy( imgHelp, sloupec, i, index, sirka, miniList, smer, zmena, radek );
        }
        
        return imgHelp;
    }   
    
}
