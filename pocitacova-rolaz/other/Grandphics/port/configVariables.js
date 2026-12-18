export const defaultConfig={same_directories:false,hide_unusable_controls:false,resize_type:0,resize_max_width:800,resize_max_height:600,save_opened_images:false,save_what:0,save_name:true,save_order:true,save_transf:true,save_ask:false,save_replace:0,open_project:0};
export function loadConfig(){return {...defaultConfig,...JSON.parse(localStorage.getItem('Grandphics.config')||'{}')};}
