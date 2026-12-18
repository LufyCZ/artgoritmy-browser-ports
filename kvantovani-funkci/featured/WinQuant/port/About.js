import {makeForm,message} from './Forms.js';
export class TAboutBox {
  constructor(){this.MysteriousSecretVariable=0;this.SecretFound=false;this.form=makeForm('About',{ProgramIconClick:()=>this.ProgramIconClick(),ProductNameClick:()=>this.ProductNameClick(),ModalResult:()=>this.form.shell.close()},true);}
  ProgramIconClick(){
    if(this.SecretFound)return message('You have already found the secret window. There are no other secret windows. Stop this useless clicking and get back to work. Now!! :-)');
    if(this.MysteriousSecretVariable>9){this.SecretFound=true;return message('CONGRATULATIONS!! You have found the Secret Window. You are so clever! The God of All Computers is pleased. :-) Well ... that\'s all. Have a nice day.');}
    if(this.MysteriousSecretVariable%2===0)this.MysteriousSecretVariable++;else this.MysteriousSecretVariable=0;
  }
  ProductNameClick(){if(!this.SecretFound){if(this.MysteriousSecretVariable%2===1)this.MysteriousSecretVariable++;else this.MysteriousSecretVariable=0;}}
  Execute(){this.form.shell.showModal();}
}
