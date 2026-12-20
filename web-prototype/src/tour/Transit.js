import * as T from 'three';
import { metres } from './Geo.js';
import { avenueStart } from './Xinyi.js';
import { box, paint } from '../models/StreetArt.js';
import { trainset } from './Trainsets.js';

const $=id=>document.getElementById(id);
const scale=metres(avenueStart);
// Fictional compressed network for the offline avenue only. Entrances and
// drop-offs sit inside the walking corridor, clear of the vehicle lane.
export const stops=[['安和口',0],['光復口',161],['世貿廣場',893],['101 廣場',1110]].map(([name,d],i)=>({
  name,i,x:avenueStart.x+d/scale,z:avenueStart.z+9.85/scale
}));
export const services=[
  {name:'捷運',stations:[0,1,2,3],speed:76},
  {name:'台鐵快車',stations:[0,2,3],speed:122}
];
export function routesFrom(index) {
  return services.flatMap(service=>service.stations.includes(index)?
    service.stations.filter(i=>i!==index).map(i=>({from:stops[index],to:stops[i],service})):[]);
}
export function closestStop(p) {
  let hit=null;
  for(const station of stops) {
    const distance=Math.hypot(p.x-station.x,p.z-station.z)*scale;
    if(!hit||distance<hit.distance)hit={station,distance};
  }
  return hit;
}
export function stationOrder({from,to}) {
  const dir=Math.sign(to.x-from.x),goal={x:to.x+dir*17/scale,z:to.z};
  const length=Math.abs(goal.x-from.x)*scale;
  return {name:to.name+'旁',goal,length,station:to.i,path:[
    {a:from,b:goal,length,heading:dir*Math.PI/2,name:'信義路'}
  ]};
}
export function travelPosition(ride,elapsed) {
  const u=Math.min(1,Math.max(0,elapsed/ride.duration));
  const {from,to}=ride;
  return {x:from.x+(to.x-from.x)*u*u*(3-2*u),z:to.z};
}
function entrance(factory,stop) {
  const g=new T.Group(),trim=paint(0xf2e8d6),teal=paint(0x174458);
  for(const x of [-1.18,1.18])box(g,0.13,2.84,0.13,teal,x,1.42,0);
  box(g,2.85,0.14,1.18,trim,0,2.98,0);
  box(g,2.53,0.76,0.15,teal,0,2.54,0);
  const txt=factory.createTextTexture(stop.name,'#13364b','#fff4c1',40,stop.i===1?'捷運  M':'捷運  M   ·   台鐵  R');
  const label=new T.Mesh(new T.PlaneGeometry(2.45,0.74),new T.MeshBasicMaterial({map:txt}));
  label.position.set(0,2.54,-0.08);label.rotation.y=Math.PI;g.add(label);
  for(let i=0;i<4;i++)box(g,2.14,0.11*(i+1),0.35,paint(0x929ba2),0,0.055*(i+1),i*0.35-0.55);
  return g;
}

export class Transit {
  constructor(scene,factory) {
    this.scene=scene;this.factory=factory;
    this.entrances=stops.map(s=>entrance(factory,s));
    for(const g of this.entrances){scene.add(g);g.visible=false;}
    this.ride=null;
  }
  refresh(p,enabled) {
    for(const [i,stop] of stops.entries()) {
      const g=this.entrances[i];
      const x=(stop.x-p.x)*scale,z=(stop.z-p.z)*scale+6.42;
      g.visible=enabled&&Math.abs(x)<140&&Math.abs(z)<140;
      if(g.visible)g.position.set(x,0,z);
    }
  }
  open(station,job,go) {
    $('stationName').textContent=station.name+'站';
    const list=$('departures');list.replaceChildren();
    $('railHint').textContent=job?'隨身攜帶「'+job.item+'」 · 到站不會自動交件':'選擇目的地，可自由乘車或接一趟站前委託。';
    for(const route of routesFrom(station.i)) {
      const row=document.createElement('div');
      const text=document.createElement('span');
      const {service,to}=route;
      text.textContent=service.name+' → '+to.name+(job?.station===to.i?' ★':'');
      row.append(text);
      for(const take of (job?[false]:[true,false])) {
        const b=document.createElement('button');
        b.textContent=take?'接單搭車':'搭車';
        if(take||job?.station===to.i)b.className='accent';
        b.onclick=()=>{if(!this.ride&&$('station').open){$('station').close();go(route,take);}};
        row.append(b);
      }
      list.append(row);
    }
    $('station').showModal();
  }
  board(route) {
    if(this.ride)return;
    if(!this.bridge) {
      this.bridge=this.factory.createMrtViaductSystem();
      const original=this.bridge.userData.mrtTrain;
      this.bridge.remove(original);
      this.metro=trainset(false);this.train=trainset(true);
      this.bridge.add(this.metro);
      this.bridge.userData.mrtTrain=this.metro;
      this.train.position.y=this.metro.position.y=original.position.y;
      this.scene.add(this.bridge,this.train);
    }
    const {from,to,service}=route;
    const dir=Math.sign(to.x-from.x);
    const duration=3+Math.abs(to.x-from.x)*scale/service.speed;
    this.ride={...route,elapsed:0,dir,duration};
    this.bridge.visible=true;
    this.metro.visible=service===services[0];
    this.train.visible=!this.metro.visible;
    this.metro.rotation.y=this.train.rotation.y=dir===1?0:Math.PI;
    $('railName').textContent=service.name+'　'+from.name+' → '+to.name;
    $('railTrip').hidden=false;
    document.body.classList.add('aboard');
  }
  advance(dt) {
    const r=this.ride;
    r.elapsed=Math.min(r.duration,r.elapsed+dt);
    const p=travelPosition(r,r.elapsed);
    const moved=(p.x-r.from.x)*scale;
    // Shift by one pier spacing instead of rebuilding the guideway.
    this.bridge.position.set(-(moved%30),0,-9.85);
    this.metro.position.x=-this.bridge.position.x;
    this.train.position.z=-9.85;
    $('railProgress').value=r.elapsed/r.duration;
    $('railRemaining').textContent='到站約 '+Math.ceil(r.duration-r.elapsed)+' 秒';
    return p;
  }
  frame(camera) {
    const {dir}=this.ride;
    camera.position.set(dir*20,16.25,2.6);
    camera.lookAt(dir*4,12.6,-9.85);
  }
  alight(){
    this.train.visible=this.bridge.visible=false;
    this.ride=null;
    $('railTrip').hidden=true;
    document.body.classList.remove('aboard');
  }
}
