import * as vin_graph from './vin_graph.js';
import * as sm from './sympy.js';
import {int,PythonIntegerError} from './numpy.js';
import {render} from './matplotlib.js';
import {FigureWindow} from './window.js';
export function message(text,title='error') {
  const dlg=document.createElement('dialog'),bar=document.createElement('div'),content=document.createElement('div'),p=document.createElement('p'),actions=document.createElement('div'),ok=document.createElement('button');
  bar.className='titlebar';bar.textContent=title;content.className='content';p.className='message';p.textContent=text;actions.className='actions';ok.textContent='OK';ok.autofocus=true;dlg.dataset.message='true';
  const previous=[...document.querySelectorAll('dialog[data-message]')].at(-1);
  ok.addEventListener('click',()=>dlg.close());actions.append(ok);content.append(p,actions);dlg.append(bar,content);document.body.append(dlg);dlg.addEventListener('close',()=>dlg.remove());
  if(previous)previous.addEventListener('close',()=>dlg.showModal(),{once:true});else dlg.showModal();
}
export const guard=action=>{
  try{return action();}
  catch(e){
    // The original wx callback logs these failures and keeps the editor and preview in place.
    if(e instanceof PythonIntegerError||e instanceof sm.SymbolicTruthError||e instanceof sm.ArrayTruthError||e instanceof sm.PythonBooleanError||e instanceof sm.MissingOrderError||e instanceof sm.MissingNumpyFunctionError||e instanceof sm.SymbolicEvaluationError)
      console.error(e.name+': '+e.message);
    else message(e.message??String(e));
  }
};
export class Plot {
  constructor(panel) {
    this.panel=panel;this.canvas=panel.querySelector('canvas');this.figure=null;
    this.observer=new ResizeObserver(()=>guard(()=>this.resize()));this.observer.observe(panel);
  }
  resize() {this.canvas.width=this.panel.clientWidth;this.canvas.height=this.panel.clientHeight;render(this.canvas,this.figure);}
  draw(nexpr,ys,xs,col,assumptions) {
    if(!nexpr)return;
    const w=this.panel.clientWidth,h=this.panel.clientHeight;
    const figure=vin_graph.plotty(nexpr,xs,ys,w,h,1,vin_graph.cols.indexOf(col),80,false,assumptions);
    this.figure=figure;this.resize();
  }
}
export class Rvin {
  constructor(root) {
    this.root=root;this.lifo=[];this.assumptions=new sm.PlotAssumptions();this.panel_1=new Plot(document.getElementById('panel_1'));
    for(const name of ['expr','max_depth','checkbox_add','checkbox_mul','checkbox_sincos','checkbox_tan','checkbox_abs','checkbox_exp','checkbox_floor','mut_strength','min_x','max_x','min_y','max_y','pixels_x','pixels_y','plot_type','plot_cols'])this[name]=document.getElementById(name);
    for(const [id,method]of [['generate','test'],['generate_copy','undo'],['button_1','preview'],['generate_copy_1','mutate'],['button_2','plot']])document.getElementById(id).addEventListener('click',()=>guard(()=>this[method]()));
    this.plot_cols.addEventListener('input',()=>guard(()=>this.color_changed()));
    for(const input of root.querySelectorAll('input[type=range]'))input.addEventListener('input',()=>{const output=root.querySelector(`output[for=${input.id}]`);if(output)output.value=input.value;});
    this.pixels_x.addEventListener('keydown',e=>{if(e.key==='Tab'){e.preventDefault();const p=this.pixels_x.selectionStart;this.pixels_x.setRangeText('\t',p,this.pixels_x.selectionEnd,'end');}});
  }
  plot() {
    const [xs,ys]=this._get_boundaries(),expr=this._get_expr();
    if(!expr)return;
    const figure=vin_graph.plotty(expr,xs,ys,int(this.pixels_x.value),int(this.pixels_y.value),+this.plot_type.value,+this.plot_cols.value,100,true,this.assumptions);
    new FigureWindow(figure);
  }
  _get_boundaries() {return [[int(this.min_x.value),int(this.max_x.value)],[int(this.min_y.value),int(this.max_y.value)]];}
  _get_expr() {
    let expr,err_msg;
    try {expr=sm.parse_expr(this.expr.value,this.assumptions);}catch(e){if(e instanceof SyntaxError)err_msg='Syntax error in expression\n'+e.message;else throw e;}
    // Python literals and structural comparisons return a plain bool, not
    // a SymPy object. The original handler aborts on the attribute access.
    if(expr?.op==='bool'&&expr.python)throw new sm.PythonBooleanError();
    if(expr?.op==='Matrix')throw new sm.SymbolicEvaluationError(
      'MutableDenseMatrix has no attribute free_symbols.','AttributeError');
    if(expr?.op==='List')throw new sm.SymbolicEvaluationError(
      "'list' object has no attribute 'free_symbols'",'AttributeError');
    if(expr?.op==='Tuple')throw new sm.SymbolicEvaluationError(
      "'tuple' object has no attribute 'free_symbols'",'AttributeError');
    if(expr?.op==='String')throw new sm.SymbolicEvaluationError(
      "'str' object has no attribute 'free_symbols'",'AttributeError');
    if(expr&&sm.free_symbols(expr).size!==2)err_msg='Free symbols "x" and "y" must be in expression!';
    if(err_msg){message(err_msg);return;}return expr;
  }
  preview() {
    const [xs,ys]=this._get_boundaries();
    this.panel_1.draw(this._get_expr(),ys,xs,vin_graph.cols[+this.plot_cols.value],this.assumptions);
  }
  append() {
    const expr=this.expr.value;
    if(this.lifo.length&&expr===this.lifo.at(-1))return;
    this.lifo.push(expr);if(this.lifo.length>50)this.lifo.shift();
  }
  test() {
    this.append();
    const values={};for(const n of ['abs','add','mul','sincos','tan','exp','floor'])values[n]=this['checkbox_'+n].checked;
    let expr;
    try {expr=vin_graph.build_expr(+this.max_depth.value,vin_graph.functionsFrom(values));}
    catch(e){message('Error generating expression\n'+e.message);return;}
    this.change_expr(sm.str(expr));
  }
  change_expr(new_expr,append=true) {if(append)this.append();this.expr.value=new_expr;this.preview();}
  undo() {if(this.lifo.length){const expr=this.lifo.pop();if(expr===this.expr.value)this.undo();else this.change_expr(expr,false);}}
  mutate() {const expr=this._get_expr();if(!expr)return;this.change_expr(sm.str(vin_graph.lin_mutate(expr,+this.mut_strength.value/10)));}
  color_changed() {this.preview();}
}
