import { decodeImage } from '../images.js';
import { message } from '../gui.js';
export async function loadimage(t,file){
 const im=await decodeImage(file);
 for(const warning of im.warnings??[])await message('Error',warning);
 t.image_width=im.width;t.image_height=im.height;t.image_size=im.width*im.height;t.image_data=im.data;t.fileName=file.name;
}
