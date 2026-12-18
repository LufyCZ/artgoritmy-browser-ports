import { sample,mean } from './newran.js';
import { roundInt,roundNumber,F,I } from './functions.js';
import { RandomGeneratorList } from './randomNumberGeneratorList.js';
import { RandomGeneratorRadio } from './randomNumberGeneratorRadio.js';
import { RandomGeneratorBool } from './randomNumberGeneratorBool.js';
import { RandomGeneratorInt } from './randomNumberGeneratorInt.js';
import { el,button,dialog,message } from './gui.js';
const names=['Constant','Uniform','Exponential','Cauchy','Normal','Chi-squared','Gamma','Pareto','Poisson','Binomial','Negative binomial'];
const labels=[['Constant: ','Not used: '],['Not used: ','Not used: '],['Not used: ','Not used: '],['Not used: ','Not used: '],['Not used: ','Not used: '],['Deg. of freedom: ','Non-centrality: '],['Shape: ','Not used: '],['Shape: ','Not used: '],['Mean: ','Not used: '],['N: ','P: '],['N: ','P: ']];
export function validateParameters(type,a,b){
 if(type===5){a=I(a);if(a<1)a=1;if(b<0)b=1;}
 if(type===7&&a<=0)a=.1;
 if((type===6||type===8)&&a<0)a=.1;
 if(type===9){a=I(a);if(a<1)a=1;if(b<=0)b=.1;else if(b>=1)b=.9;}
 if(type===10){if(a<=0)a=1;if(b<=0)b=1;}
 return [a,b];
}
export function numericHistogram(values,width=200,height=100){
 let min=1000000000,max=-9999999999,avg=0;
 for(const v of values){if(min>v)min=v;else if(max<v)max=v;avg+=v;}
 avg/=values.length;const count=new Array(width).fill(0);
 for(const v of values){const ratio=max!==min?(v-min)/(max-min):1,j=I((width-.0001)*ratio);if(j>=0&&j<width)count[j]++;}
 let m=0;for(const n of count)if(m<n)m=n;
 if(m!==height)for(let i=0;i<width;i++)count[i]=I(height*count[i]/m);
 return {min,max,mean:avg,count};
}
let applyMinMax=false;
export async function showRandomDialog(g){
 const limited=g instanceof RandomGeneratorRadio,bool=g instanceof RandomGeneratorBool;
 if(!g.random_type){
  if(g instanceof RandomGeneratorInt&&!limited){const tmp=roundInt((g.getIntValue()-g.modifier_add)/g.modifier_mult);if(tmp!==g.param1){g.value=g.param1=g.getIntValue();g.modifier_mult=1;g.modifier_add=0;}else g.param1=(g.value-g.modifier_add)/g.modifier_mult;}
  else if(!bool)g.param1=limited?g instanceof RandomGeneratorList?g.real_position:g.getIntValue():(g.value-g.modifier_add)/g.modifier_mult;
 }
 return new Promise(resolve=>{
 const d=dialog(bool?'Random number generator - boolean values':limited?'Random number generator - limited values':'Random number generator'),row=el('div',{class:'horizontal'}),form=el('div',{class:'vertical'}),grid=el('div',{class:'matrix',style:{gridTemplateColumns:'auto auto'}}),select=el('select',{'aria-label':'Distribution'});
 names.forEach((n,i)=>select.append(el('option',{value:i,text:n})));select.value=g.random_type;
 const a=el('input',{type:'number',step:'any',value:g.param1,'aria-label':'Parameter 1'}),b=el('input',{type:'number',step:'any',value:g.param2,'aria-label':'Parameter 2'}),add=el('input',{type:'number',step:'any',value:g.modifier_add,'aria-label':"Modification '+'"}),mult=el('input',{type:'number',step:'any',value:g.modifier_mult,'aria-label':"Modification '*'"}),la=el('label'),lb=el('label');
 grid.append(el('label',{text:'Distribution: '}),select,la,a,lb,b,el('label',{text:"Modification '+': "}),add,el('label',{text:"Modification '*': "}),mult);form.append(grid);
 const canvas=el('canvas',{width:200,height:limited||bool?160:100}),right=el('div',{class:'vertical'},canvas),stats=el('div',{class:'stats'}),apply=el('input',{type:'checkbox',checked:applyMinMax});
 if(!limited&&!bool)right.append(el('label',{},apply,'Apply min and max: '),stats);
 let state;canvas.onclick=()=>draw();
 const draw=()=>{
  let type=+select.value,[p1,p2]=validateParameters(type,F(parseFloat(a.value)||0),F(parseFloat(b.value)||0));a.value=p1;b.value=p2;let ma=F(parseFloat(add.value)||0),mm=F(parseFloat(mult.value)||0);if(mm===0)mm=1;mult.value=mm;
  state={random_type:type,param1:p1,param2:p2,modifier_add:ma,modifier_mult:mm};la.textContent=labels[type][0];lb.textContent=labels[type][1];a.disabled=[1,2,3,4].includes(type);b.disabled=![5,9,10].includes(type);
  const ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.fillStyle='black';
  try{
   const values=[];for(let i=0;i<10000;i++){let v=sample(type,p1,p2)*mm+ma;if(!limited&&!bool&&apply.checked){if(g.is_min&&v<g.min_value)v=g.min_value;if(g.is_max&&v>g.max_value)v=g.max_value;}values.push(v);}
   if(bool||limited){
    const items=bool?['false','true']:g instanceof RandomGeneratorList?g.items.filter((_,i)=>g.checks[i]):g.items,counts=new Array(items.length).fill(0);
    if(bool){const m=mean(type,p1,p2)*mm+ma;for(const v of values)counts[m<v?0:1]++;}
    else if(type===0)counts.fill(Math.trunc(10000/items.length));
    else for(const v of values)counts[Math.max(0,Math.min(items.length-1,roundInt(v))) ]++;
    const max=Math.max(...counts);
    ctx.font='12px Arial';
    if(bool){
      ctx.fillStyle='black';ctx.fillRect(0,20,I(F(F(counts[0]/max)*180)),I(160/3));ctx.fillRect(0,I(160/3)*2-20,I(F(F(counts[1]/max)*180)),I(160/3));
      ctx.fillStyle='#00ff00';ctx.fillText('false '+roundNumber(F(F(counts[0]/10000)*100),2,10)+' %',5,55);ctx.fillText('true '+roundNumber(100-F(F(counts[0]/10000)*100),2,10)+' %',5,120);
    }else if(items.length===1){ctx.fillStyle='black';ctx.fillRect(0,0,180,160);ctx.fillStyle='#00ff00';ctx.fillText(items[0]+' 100 %',5,80);}
    else {
      let whitespace=40,graphspace=120,y=0;
      items.forEach((n,i)=>{const part=I(F(F(graphspace)/F(items.length-i))),whitepart=I(F(whitespace/F(items.length-1-i))),w=I(F(F(F(counts[i])/F(max))*180));ctx.fillStyle='black';ctx.fillRect(0,y,w,part);ctx.fillStyle='#00ff00';ctx.fillText(n+' '+roundNumber(F(F(F(counts[i])/10000)*100),2,10)+' %',5,y-4+part-I(F(F(part)/F(items.length))*.7));y+=part+whitepart;whitespace-=whitepart;graphspace-=part;});
    }
   }else{
    const h=numericHistogram(values);h.count.forEach((n,x)=>ctx.fillRect(x,101-n,1,n-1));stats.textContent='Min: '+roundNumber(h.min,3,5)+'    Mean: '+roundNumber(apply.checked?h.mean:mean(type,p1,p2)*mm+ma,3,5)+'    Max: '+roundNumber(h.max,3,5);
   }
  }catch(e){message('Random number generator',e.message);}
 };
 for(const e of [select,a,b,add,mult,apply])e.onchange=()=>{applyMinMax=apply.checked;draw();};
 form.append(el('div',{class:'actions'},button('OK',()=>{Object.assign(g,state);g.configureValue();d.close();resolve(true);}),button('Cancel',()=>{d.close();resolve(false);})));row.append(form,right);d.content.append(row);d.element.addEventListener('cancel',()=>resolve(false));draw();d.show();
 });
}
