import {TilesModel} from '../model/TilesModel.js';
import {blackColor} from '../model/ColorReference.js';
import {Project} from '../project/Project.js';
import {HistoryOverflowError} from '../project/History.js';
import {NewDialog} from './NewDialog.js';
import {ResetDialog} from './ResetDialog.js';
import {showSettings} from './FilterDialogs.js';
import {chooseColor,showAboutDialog,showSaveCloseDialog,message} from './Dialogs.js';
export async function askForSave(){if(!Project.isChanged())return true;const result=await showSaveCloseDialog();return result===0?Project.save():result===1;}
export class Commands {
  constructor(main){this.main=main;}
  async actionPerformed(cmd){
    try{await this.perform(cmd);}
    catch(error){
      // Swing reports the history arraycopy failure to stderr and keeps
      // Undo available, with no error dialog to dismiss.
      if(error instanceof HistoryOverflowError){console.warn(error);return;}
      await message(error.message?.startsWith('java.')?error.message:'java.lang.RuntimeException: '+error.message,'Výjimka');
    }
  }
  async perform(cmd){const main=this.main;
    if(cmd==='prj_novy'){if(await askForSave()){const d=await NewDialog();if(d){document.title=d.name+' - jTiles';main.title.textContent=document.title;Project.setModel(new TilesModel(d.cols,d.rows,d.width,d.height,d.space,d.margin,d.corners));Project.setName(d.name);main.paintPanel.setPreferredSize(Project.model.canvasWidth,Project.model.canvasHeight);main.repaint();main.enableButtons(true);}}}
    else if(cmd==='prj_ulozit')await Project.save();
    else if(cmd==='prj_otevrit'){if(await askForSave())await Project.openChooser(main.fileInput,file=>main.openProjectFile(file));}
    else if(cmd==='prj_export')await Project.export(main.paintPanel);
    else if(cmd==='prj_konec'){if(await askForSave()){main.application.hidden=true;}}
    else if(cmd==='prj_bgcolor'){const bg=await chooseColor(Project.getModel().getBgColorReference());if(bg!==null){Project.getNewModel('Změna barvy pozadí').setBgColor(bg);main.repaint();}}
    else if(cmd==='prj_fgcolor'){const fg=await chooseColor(blackColor);if(fg!==null){Project.getNewModel('Změna barvy dlaždic').setFgColor(fg);main.repaint();}}
    else if(cmd==='reset'){const flags=await ResetDialog();if(flags!==null)Project.getNewModel('Obnovení hodnot').reset(flags);main.repaint();}
    else if(cmd==='filter_set'){const filter=main.filtersGroup.getSelectedFilter();if(await filter.showSettings(f=>showSettings(f,Project.getModel()))){filter.filter(Project.getNewModel(filter.getName()));main.repaint();}}
    else if(cmd==='prj_back'){Project.back();main.repaint();}
    else if(cmd==='prj_forward'){Project.forward();main.repaint();}
    else if(cmd==='prj_about')await showAboutDialog();
    else if(cmd==='prj_help')window.open('http://www.stud.fit.vutbr.cz/~xkysel07/vin/help/','_blank','noopener');
  }
}
