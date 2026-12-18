import {MainForm,guard} from './MainForm.mjs';
import {Storage} from './Storage.mjs';
export let app;
await guard(async()=>{
  const response=await fetch('port/manifest.json');
  if(!response.ok)throw new Error('Could not find file manifest.json.');
  const manifest=await response.json(), store=new Storage(manifest);
  await store.open();
  app=new MainForm(store);app.manifest=manifest;
  await app.Form1_Load(manifest);
})();
