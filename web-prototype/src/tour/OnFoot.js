import * as T from 'three';
import { metres, nearest } from './Geo.js';
import { dressRider } from './StreetDetails.js';
import { RIDE_IDS, repaintRide } from '../models/RideModels.js';

const names=['勁戰 125','豪邁 125','復古 150','小巧 110','瓦斯車','菜籃 50','野狼 125','跑車','街車','美式巡航'];
export function parkedNear(slots,p,scale) {
  let nearestSlot=null,best=3.35;
  for(const slot of slots) {
    if(!slot.parked)continue;
    const d=Math.hypot(p.x-slot.x,p.z-slot.z)*scale;
    if(d<best){best=d;nearestSlot=slot;}
  }
  return nearestSlot;
}

// Three vehicles belong to the current visit. Dismounting moves the same
// vehicle, never creates a second one. A road rebuild does not reset the fleet.
export function parking(roads,hit,heading,wall) {
  const scale=metres(hit),slots=[];
  const seed=Math.abs(Math.floor(hit.x*1e5)+Math.floor(hit.z*1e5))%RIDE_IDS.length;
  const dx=Math.sin(heading),dz=Math.cos(heading);
  for(const d of [1.95,7,13,21,-5,-12,0]) {
    const q={x:hit.x+dx*d/scale,z:hit.z+dz*d/scale};
    const lane=nearest(roads,q,1/scale);
    if(!lane)continue;
    if(lane.road.crossing&&Math.abs(Math.hypot(lane.x-lane.road.a.x,lane.z-lane.road.a.z)*scale-lane.road.crossing)<3.4)continue;
    let slot;
    for(const fraction of [1,0.7,0.4,0]) {
      const side=Math.max(0,lane.road.width/2-0.96)*fraction;
      const x=lane.x-dz*side/scale,z=lane.z+dx*side/scale;
      if([-1,0,1].some(i=>wall({x:x+dx*i/scale,z:z+dz*i/scale})))continue;
      if(slots.some(s=>Math.hypot(x-s.x,z-s.z)*scale<3))continue;
      const index=(seed+slots.length*3)%RIDE_IDS.length;
      slot={x,z,heading,parked:true,id:RIDE_IDS[index],name:names[index]};
      break;
    }
    if(slot)slots.push(slot);
    if(slots.length===3)break;
  }
  return slots;
}

export function walker(factory) {
  const body=factory.createRider(),upper=body.getObjectByName('riderUpper');
  body.userData.setPose({grip:[0.235,-0.125,0.07],foot:[0.113,-0.70,0.0],lean:0.02});
  body.scale.setScalar(1.1);
  dressRider(body);
  const limbs=[];
  for(const side of [-1,1]) {
    const leg=new T.Group(),arm=new T.Group();
    body.add(leg);upper.add(arm);arm.position.set(0,0.4,0);
    for(const part of [...body.children]) {
      if(part.isMesh && part.position.x*side>0.01 && ['pants','shoes','sole'].includes(part.userData.partType))leg.attach(part);
    }
    for(const part of [...upper.children]) {
      if(part.isMesh && part.position.x*side>0.12 && ['jacket','hands'].includes(part.userData.partType))arm.attach(part);
    }
    limbs.push({leg,arm,side});
  }
  let phase=0;
  return {body,reach(amount) {
    for(const {arm} of limbs)arm.rotation.x=-1.42*amount;
  },step(distance) {
    phase+=distance*4.2;
    const stride=distance?Math.sin(phase):0;
    for(const {leg,arm,side} of limbs) {
      leg.rotation.x=side*stride*0.43;
      arm.rotation.x=-side*stride*0.37;
    }
    upper.rotation.y=stride*0.09;
    body.position.y=0.78-0.044*stride*stride;
  }};
}

export class StreetFleet {
  constructor(scene,factory) {
    this.scene=scene;this.factory=factory;
    this.person=walker(factory);scene.add(this.person.body);
    this.models=[];this.slots=[];this.active=null;
  }
  reset() {
    this.slots=[];this.active=null;
    this.models.forEach(o=>o.visible=false);
  }
  arrive(roads,hit,heading,wall) {
    this.reset();
    this.slots=parking(roads,hit,heading,wall);
    this.populate(roads,hit,wall);
    const first=this.slots[0];
    if(first) {
      const s=metres(hit);
      const p={x:first.x-(Math.sin(heading)*1.95-Math.cos(heading)*1.15)/s,
        z:first.z-(Math.cos(heading)*1.95+Math.sin(heading)*1.15)/s};
      if(!wall(p))return p;
    }
    return {x:hit.x,z:hit.z};
  }
  populate(roads,p,wall) {
    const scale=metres(p);
    const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)*scale;
    // Regenerate the fixed roadside spaces as tiles come and go. Always retain
    // a visited space (even when empty) and any bike moved by the player.
    this.slots=this.slots.filter(s=>!s.origin||s.visited||distance(s,p)<240);
    const known=new Set(this.slots.map(s=>s.origin));
    for(const r of roads) {
      if(r.link)continue;
      const length=distance(r.a,r.b);
      if(length<38||r.width<6)continue;
      const dx=(r.b.x-r.a.x)*scale/length,dz=(r.b.z-r.a.z)*scale/length;
      const side=r.oneway||1;
      const heading=Math.atan2(dx*side,dz*side);
      for(let d=29;d<length-8;d+=68) {
        if(r.crossing&&Math.abs(d-r.crossing)<3.4)continue;
        const x=r.a.x+(dx*d-dz*side*(r.width/2-0.8))/scale;
        const z=r.a.z+(dz*d+dx*side*(r.width/2-0.8))/scale;
        const origin=x.toFixed(6)+'/'+z.toFixed(6);
        if(distance({x,z},p)>185||known.has(origin)||wall({x,z}))continue;
        if(this.slots.some(s=>distance(s,{x,z})<5))continue;
        const index=Math.abs(Math.floor(x*1e6)+Math.floor(z*1e6))%names.length;
        this.slots.push({x,z,origin,parked:true,heading,id:RIDE_IDS[index],name:names[index]});
        known.add(origin);
      }
    }
  }
  update(p,scale,heading) {
    this.person.body.visible=!this.active;
    this.person.body.rotation.y=heading;
    const visible=[];
    for(const slot of this.slots) {
      if(!slot.parked)continue;
      slot.range=Math.hypot(slot.x-p.x,slot.z-p.z)*scale;
      if(slot.range<62)visible.push(slot);
    }
    visible.sort((a,b)=>a.range-b.range);
    this.models.forEach(o=>o.visible=false);
    visible.slice(0,5).forEach((slot,i)=>{
      if(!this.models[i]) {
        const parked=this.factory.createPlayerScooter({lights:false});
        parked.getObjectByName('rider').visible=false;
        parked.setCargoVisual('none','cygnus');
        this.models.push(parked);this.scene.add(parked);
      }
      const model=this.models[i];
      if(model.userData.vehicleId!==slot.id)model.userData.setVehicle(slot.id);
      repaintRide(model,slot.visited?this.finish:null);
      const x=(slot.x-p.x)*scale,z=(slot.z-p.z)*scale;
      model.visible=true;
      model.position.set(x,0.03,z);
      model.rotation.set(0,slot.heading,-0.08,'YXZ');
    });
  }
}
