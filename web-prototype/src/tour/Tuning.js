export const upgrades=[
  {label:'傳動',stat:'起步加速',price:[100,220],gain:15},
  {label:'煞車',stat:'煞車力道',price:[80,180],gain:14},
  {label:'轉向',stat:'低速靈活度',price:[90,190],gain:12},
  {label:'引擎',stat:'巡航極速',price:[180,360],gain:0}
];
export const paints=[
  ['原車色',null],['廟埕紅',0xf13927],['芒果黃',0xffb316],
  ['海灣藍',0x169de0],['翡翠綠',0x13b886],['珍珠白',0xfff5dc],['芋頭紫',0x9880ed],
  ['極光青',0x2bfff1]
];
export const crewPaint=paints.length-1;
const grade=n=>Number.isInteger(n)&&n>=0&&n<=2?n:0;
const validPaint=i=>Number.isInteger(i)&&i>=0&&i<paints.length;
export function restoreTuning(raw){
  const owned=upgrades.map((_,i)=>grade(raw?.owned?.[i]));
  const levels=owned.map((n,i)=>Math.min(n,grade(raw?.levels?.[i])));
  const colors=paints.map((_,i)=>i===0||raw?.colors?.[i]===true);
  const color=validPaint(raw?.color)&&colors[raw.color]?raw.color:0;
  return {owned,levels,colors,color};
}
export function estimate(tuning,choice){
  if(!choice||!validPaint(choice.color)||!Array.isArray(choice.levels)||choice.levels.length!==upgrades.length)return null;
  if(choice.color===crewPaint&&!tuning.colors[crewPaint])return null;
  let price=tuning.colors[choice.color]?0:80;
  let changed=tuning.color!==choice.color;
  for(const [i,part] of upgrades.entries()){
    const n=choice.levels[i];
    if(n!==grade(n))return null;
    if(tuning.levels[i]!==n)changed=true;
    for(let k=tuning.owned[i];k<n;k++)price+=part.price[k];
  }
  return changed?price:null;
}
export function install(wallet,choice){
  const t=wallet.tuning,price=estimate(t,choice);
  if(price===null||price>wallet.cash)return false;
  wallet.cash-=price;
  t.levels=choice.levels.slice();
  t.owned=t.owned.map((n,i)=>Math.max(n,t.levels[i]));
  t.colors[choice.color]=true;t.color=choice.color;
  wallet.save();
  return true;
}
// The tour uses the controller's comfort mode. Above 20 m/s, half of each
// extra m/s goes to its normal cap. Sprint has a separate fixed race model.
export function tune(rider,levels){
  const factor=i=>1+upgrades[i].gain*levels[i]/100;
  rider.acceleration=18*factor(0);
  rider.brakeForce=28*factor(1);
  rider.steerAgility=factor(2);
  rider.maxSpeed=20+6*levels[3];
}
export function valueText(i,level){
  return i===3?Math.round((16+level*3)*3.6)+' km/h':(100+level*upgrades[i].gain)+'%';
}
