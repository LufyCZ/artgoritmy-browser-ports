import { ScribblerView } from './ScribblerView.js';
export class ScribblerApp {
    startup(){this.view=new ScribblerView();}
    configureWindow(){}
    static getApplication(){return app;}
}
const app=new ScribblerApp();app.startup();
window.scribbler=app.view;
