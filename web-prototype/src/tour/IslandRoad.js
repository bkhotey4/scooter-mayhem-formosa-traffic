import {metres} from './Geo.js';
import {regions,districtMap} from './Regions.js';
import {avenueStart,avenue} from './Xinyi.js';

// Deliberately compressed, not a road atlas. All district main streets run
// along local X so we can hand off position and steering inside the tunnel.
export const loop=[0,5,6,8,7,9,3,10,11,12,13,14,1,2,15,18,17,16,4];
export const islands=[19,20,21];
export const rail=[0,5,6,8,9,3,10,12,14,1,2];
export const names=regions.map(r=>r.name);
export const mode=(a,b)=>islands.includes(a)||islands.includes(b)?'渡輪':rail.includes(a)&&rail.includes(b)?'高鐵':'火車';
export function adjacent(id,dir){
  const i=loop.indexOf(id);
  return i<0?null:loop[(i+dir+loop.length)%loop.length];
}
export const segment=(a,b)=>adjacent(a,1)===b?a:adjacent(b,1)===a?b:null;

export function restoreRoad(raw){
  return loop.map((_,i)=>raw?.[i]===true);
}
export function credit(wallet,a,b){
  const id=segment(a,b);
  if(id===null||wallet.links[id])return 0;
  wallet.links[id]=true;
  const pay=120+(wallet.links.every(Boolean)?1500:0);
  wallet.cash+=pay;wallet.save();
  return pay;
}

const cache=new Map();
export function district(id){
  if(cache.has(id))return cache.get(id);
  const region=id===0?null:regions[id];
  const origin=region?.origin||avenueStart,scale=metres(origin);
  const at=(x,z=0)=>({x:origin.x+x/scale,z:origin.z+z/scale});
  const x=p=>(p.x-origin.x)*scale,z=p=>(p.z-origin.z)*scale;
  const data=region?districtMap(region):avenue();
  const main=data.roads.filter(r=>Math.abs(z(r.a))<.01&&Math.abs(z(r.b))<.01);
  const ends=[Math.min(...main.map(r=>x(r.a))),Math.max(...main.map(r=>x(r.b)))];
  const gates=[];
  if(loop.includes(id))for(const dir of [-1,1]){
    const end=ends[dir===1?1:0];
    const target=adjacent(id,dir);
    const a=at(end),b=at(end+dir*192);
    data.roads.push({a:dir===1?a:b,b:dir===1?b:a,width:24,name:'環島公路',link:true});
    gates.push({dir,target,end,edge:end+dir*96});
  }
  const info={id,region,data,origin,x,z,scale,at,gates,ends};
  cache.set(id,info);return info;
}

export function crossing(from,p){
  if(!from||Math.abs(from.z(p))>17.1)return null;
  for(const g of from.gates){
    const past=(from.x(p)-g.edge)*g.dir;
    if(past<0)continue;
    const to=district(g.target),entry=to.gates.find(e=>e.dir===-g.dir);
    // Keep the full lateral offset. A small buffer keeps exactly-on-boundary
    // positions from bouncing back after a stationary frame.
    return {to,dir:g.dir,point:to.at(entry.edge+g.dir*Math.max(.04,past),from.z(p))};
  }
  return null;
}

// Deliver the same parcel at the next local collection point. No resetting
// clocks, contact penalties or base payouts, even on repeated transfers.
export function redirect(job,city,p,dir){
  if(!job)return;
  const x=city.x(p);
  const stop=dir>0?(x< -80?0:250):1110;
  const a=city.at(x),goal=city.at(stop,dir*5.5);
  const length=Math.abs(x-stop),name=names[city.id]+'轉運站';
  Object.assign(job,{name,goal,hold:0,station:null,
    path:[{a,b:city.at(stop),name,heading:dir*Math.PI/2,length}]});
}
