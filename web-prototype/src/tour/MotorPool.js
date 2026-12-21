import {RIDE_IDS} from '../models/RideModels.js';
import {contracts} from './Pursuit.js';

// The player can always borrow an ordinary street bike. A purchase adds
// permanent, free recall at a parking space and an optional default ride.
const specs=[
  ['勁戰 125',190,'市區通勤',1.08,1.04],
  ['豪邁 125',0,'經典代步',1,1],
  ['復古 150',320,'輕快起步',1.15,1.01],
  ['小巧 110',170,'窄巷靈活',1,1.22],
  ['瓦斯車',160,'重載穩定',1.12,.96],
  ['菜籃 50',120,'市場穿梭',.98,1.25],
  ['野狼 125',420,'街道檔車',1.18,1.06],
  ['跑車',950,'直線加速',1.36,.98],
  ['街車',720,'綜合操控',1.22,1.14],
  ['美式巡航',null,'追風限定',1.28,1.1]
];
export const catalog=RIDE_IDS.map((id,i)=>{
  const [name,price,style,launch,turn]=specs[i];
  return {id,name,price,style,launch,turn};
});
export const model=id=>catalog.find(b=>b.id===id);
export function restorePool(raw){
  const times=[];
  for(const j of contracts){
    const v=raw?.times?.[times.length];
    if(!Number.isFinite(v)||v<j.goal/40+3||v>j.limit)break;
    times.push(v);
  }
  const owned={};
  for(const b of catalog)owned[b.id]=b.price===null?times.length===contracts.length:b.price===0||raw?.owned?.[b.id]===true;
  return {times,owned,favorite:model(raw?.favorite)&&owned[raw.favorite]?raw.favorite:null};
}
export function equip(wallet,slot,id){
  const b=model(id),log=wallet.pool;
  if(!slot||!b)return false;
  const price=log.owned[id]?0:b.price;
  if(price===null||price>wallet.cash)return false;
  wallet.cash-=price;
  log.owned[id]=true;log.favorite=id;
  Object.assign(slot,{id,name:b.name,visited:true,personal:true});
  wallet.save();
  return true;
}
export function defaultRide(pool,slot){
  const b=model(pool.favorite);
  if(b&&slot&&pool.owned[b.id])Object.assign(slot,{id:b.id,name:b.name,visited:true,personal:true});
}
export function applyHandling(rider,slot){
  const b=slot?.personal&&model(slot.id);
  if(b){rider.acceleration*=b.launch;rider.steerAgility*=b.turn;}
}
