const direction = new Map([
  ['ArrowLeft',-1],['ArrowUp',-1],['ArrowRight',1],['ArrowDown',1]
]);
const available=control=>!control.disabled&&control.getClientRects().length;

export class SlotNavigation{
  constructor(application){
    this.application=application;
    this.radios=[...application.querySelectorAll('.slot input[type=radio]')];
    this.controls=[...application.querySelectorAll('#options select, #options input, #generate')];
    for(const mini of application.querySelectorAll('.slot .mini')){
      mini.tabIndex=-1;
      // The Swing thumbnail surfaces accept clicks without taking focus.
      mini.addEventListener('pointerdown',e=>{if(e.button===0)e.preventDefault();});
    }
    for(const menu of application.querySelectorAll('nav summary, nav .items button'))
      menu.tabIndex=-1;
    document.addEventListener('keydown',e=>this.key(e));
  }
  key(e){
    const app=this.application;
    if(e.defaultPrevented||e.isComposing||e.altKey||e.ctrlKey||e.metaKey||
       !app.isConnected||document.querySelector('dialog[open]'))return;
    if(!app.contains(e.target)&&e.target!==document.body)return;
    const radio=this.radios.includes(e.target);
    if(radio&&direction.has(e.key)){
      e.preventDefault();
      if(e.shiftKey)return;
      const enabled=this.radios.filter(available),index=enabled.indexOf(e.target);
      if(index===-1)return;
      const next=enabled[(index+direction.get(e.key)+enabled.length)%enabled.length];
      next.focus({preventScroll:true});
      if(next!==e.target)next.click();
      return;
    }
    if(e.key!=='Tab')return;
    // Swing enters the group at its first enabled radio, not the checked
    // radio. The arrow actions then move from the focus owner.
    const first=this.radios.find(available);
    const order=[...(first?[first]:[]),...this.controls.filter(available)];
    if(!order.length)return;
    const index=order.indexOf(radio?first:e.target), step=e.shiftKey?-1:1;
    const next=order[index===-1?(step>0?0:order.length-1):(index+step+order.length)%order.length];
    next.focus({preventScroll:true});
    e.preventDefault();
  }
}
