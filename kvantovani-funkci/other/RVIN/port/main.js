import {Rvin,guard,message} from './gui.js';
window.addEventListener('error',event=>{message(event.error?.message??event.message);});
window.addEventListener('unhandledrejection',event=>{message(event.reason?.message??String(event.reason));});
guard(()=>{window.Rvin=new Rvin(document.getElementById('Rvin'));});
