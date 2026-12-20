import * as T from 'three';
import { box, paint, part, rod, createLantern } from '../models/StreetArt.js';
import { flattenRigid } from '../models/Flatten.js';
import { metres, nearest } from './Geo.js';

const gold=paint(0xffbb3e,0.35,0.38), rubber=paint(0x172833,0.76);
const piping=new T.MeshStandardMaterial({color:0xfff1b0,emissive:0xe9b540,emissiveIntensity:0.34});
const scarlet=paint(0xbf2619), jade=paint(0x006556);

// Keep the same courier gear when getting on and off a scooter.
export function dressRider(mesh) {
  const head=mesh.getObjectByName('riderHead'), upper=mesh.getObjectByName('riderUpper');
  // Keep the tinted visor outside the elongated helmet shell as the rider turns.
  const visor=head.children.find(o=>o.userData.partType==='visor');
  if(visor) {
    visor.scale.set(1.04,1.06,1.13);
    visor.material=paint(0x193444,0.24,0.2);
  }
  const helmet=new T.Group(), jacket=new T.Group();
  head.add(helmet);upper.add(jacket);
  // Reflective bands follow the helmet dome, with snap studs at the visor pivots.
  for(const s of [-1,1]) {
    const band=part(helmet,new T.SphereGeometry(0.154,10,18,Math.PI*1.5+s*0.20-0.05,0.10,0.05,1.83),
      piping,0,0.14,0.02);
    band.scale.set(1,1.04,1.1);
    part(helmet,new T.CylinderGeometry(0.023,0.023,0.012,12),gold,s*0.153,0.127,0.03).rotation.z=Math.PI/2;
    rod(jacket,[s*0.112,0.42,-0.053],[s*0.121,0.36,-0.247],0.016,rubber);
    box(jacket,0.037,0.15,0.023,rubber,s*0.105,0.28,-0.278,0.005);
    box(jacket,0.044,0.028,0.026,gold,s*0.105,0.224,-0.283,0.004);
    box(jacket,0.132,0.025,0.014,piping,s*0.06,0.282,-0.296).rotation.z=s*0.41;
  }
  box(jacket,0.233,0.084,0.035,jade,0,0.168,-0.283,0.012);
  box(jacket,0.218,0.009,0.007,rubber,0,0.193,-0.304);
  for(const side of [-1,1]) {
    const sleeve=box(jacket,.082,.033,.088,piping,side*.173,.385,-.008,.013);
    sleeve.rotation.z=-side*.32;
    rod(jacket,[side*.125,.135,-.28],[side*.125,.373,-.28],.007,rubber);
    box(helmet,.037,.018,.018,rubber,side*.054,.214,-.112,.005).rotation.z=side*.29;
  }
  box(helmet,.126,.023,.017,rubber,0,.123,-.149,.007);
  box(helmet,.081,.01,.01,piping,0,.123,-.16);
  flattenRigid(helmet);flattenRigid(jacket);
}

export function dressCourier(mesh,factory) {
  dressRider(mesh);
  const flap=mesh.getObjectByName('scooterMudguard');
  flap.material=rubber;
  const plate=document.createElement('canvas');
  plate.width=384;plate.height=200;
  const ctx=plate.getContext('2d');
  ctx.fillStyle='#f9f3da';ctx.fillRect(0,0,384,200);
  ctx.strokeStyle='#394245';ctx.lineWidth=7;ctx.strokeRect(7,7,370,186);
  ctx.fillStyle='#192733';ctx.textAlign='center';ctx.font='900 76px monospace';
  ctx.fillText('TW-0520',192,129);
  for(const x of [42,342]) {
    ctx.beginPath();ctx.arc(x,28,9,0,2*Math.PI);ctx.fill();
  }
  const tex=new T.CanvasTexture(plate);tex.colorSpace=T.SRGBColorSpace;
  const decal=part(mesh,new T.PlaneGeometry(0.23,0.13),new T.MeshBasicMaterial({map:tex}));
  let lastVehicle;
  box(flap,0.18,0.022,0.01,piping,0,-0.125,-0.012);


  const cargo=mesh.getObjectByName('deliveryBox'), lid=new T.Group();
  cargo.add(lid);
  // The base box texture has a permanent drink logo on all six faces.
  cargo.getObjectByName('scooterBoxMesh').material=paint(0x067457,0.53);
  box(lid,0.502,0.062,0.50,jade,0,0.183,0,0.024);
  box(lid,0.5,0.017,0.495,rubber,0,0.146,0,0.007);
  box(lid,0.492,0.018,0.49,piping,0,-0.144,0,0.007);
  for(const s of [-1,1]) {
    box(lid,0.03,0.356,0.026,rubber,s*0.185,-0.023,-0.237,0.008);
    box(lid,0.048,0.041,0.023,gold,s*0.185,0.06,-0.253,0.006);
    box(lid,0.028,0.018,0.006,rubber,s*0.185,0.06,-0.267);
    box(lid,0.017,0.038,0.32,piping,s*0.24,0,0);
  }
  // A high stop lamp remains visible when the cargo case obscures the tail.
  const stopLamp=new T.MeshBasicMaterial({color:0xd42921});
  const amber=[0,1].map(()=>new T.MeshBasicMaterial({color:0x9c4216}));
  box(lid,.434,.047,.033,rubber,0,.182,-.252,.009);
  box(lid,.261,.021,.012,stopLamp,0,.182,-.274,.006);
  for(let i=0;i<2;i++){
    const x=(i*2-1)*.167;
    box(lid,.066,.024,.014,amber[i],x,.182,-.274,.007);
    for(let j=0;j<4;j++)box(lid,.007,.043,.006,piping,x*.88+(i*2-1)*j*.017,-.11,-.248).rotation.z=.4;
  }
  flattenRigid(lid);
  const labels=['島嶼快遞','粉圓冰','老花眼鏡','豆花的牽繩'].map((name,i)=>
    factory.createTextTexture(name,i?'#932f26':'#163937','#fff3c6',35,i?'街坊委託':'平安騎車'));
  const badge=new T.MeshBasicMaterial({map:labels[0]});
  part(cargo,new T.PlaneGeometry(0.327,0.194),badge,0,0,-0.244).rotation.y=Math.PI;
  // A dangling temple charm swings from the rack, not from the world axes.
  const charm=new T.Group();
  charm.position.set(0.185,0.04,-0.276);cargo.add(charm);
  rod(charm,[0,0,0],[0,-0.064,0],0.004,gold);
  box(charm,0.064,0.086,0.018,scarlet,0,-0.105,0,0.007);
  box(charm,0.031,0.031,0.004,gold,0,-0.10,-0.010).rotation.z=Math.PI/4;
  for(const s of [-1,0,1])rod(charm,[0,-0.146,0],[s*0.011,-0.191,0],0.004,scarlet);
  flattenRigid(charm);
  let swing=0;
  return (rider,job,dt,time)=>{
    // Match each ride kit's plate bracket, which sits above its mudguard.
    const vehicle=mesh.userData.vehicleId;
    if(lastVehicle!==vehicle) {
      lastVehicle=vehicle;
      const sport=vehicle==='bike_sport'||vehicle==='bike_naked';
      const [y,z,tilt]=sport?[0.58,-1.02,-0.25]:
        vehicle==='wolf125'?[0.50,flap.position.z-0.04,-0.2]:
        vehicle==='bike_cruiser'?[0.42,flap.position.z-0.02,-0.15]:
        [0.47,flap.position.z-0.03,-0.2];
      decal.position.set(0,y,z-0.015);
      decal.rotation.set(tilt,Math.PI,0);
    }
    stopLamp.color.setHex(rider.brakeLamp?.material.emissiveIntensity>1?0xff5241:0x982523);
    amber.forEach((lamp,i)=>{
      const steering=(i?1:-1)*rider.smoothedSteer;
      lamp.color.setHex(steering<-.33&&time% .72<.38?0xffbc27:0x8f451c);
    });
    badge.map=labels[job?job.type+1:0];
    swing=T.MathUtils.damp(swing,-rider.rollAngle*0.9,7,dt);
    charm.rotation.z=swing+Math.sin(time*7)*Math.min(0.11,Math.abs(rider.speed)*0.007);
    charm.rotation.x=T.MathUtils.damp(charm.rotation.x,0.12+Math.min(0.36,Math.max(0,rider.longAccel*0.024)),8,dt);
  };
}

// Find room for the whole cart on the pavement, clear of nearby junctions.
export function cartSpot(roads,point,wall) {
  const scale=metres(point);
  let best=null,score=Infinity;
  for(const r of roads) {
    const dx=(r.b.x-r.a.x)*scale,dz=(r.b.z-r.a.z)*scale,len=Math.hypot(dx,dz);
    if(len<10 || r.width<5)continue;
    const ux=dx/len,uz=dz/len;
    const along=((point.x-r.a.x)*ux+(point.z-r.a.z)*uz)*scale;
    for(const step of [0,6,-6,13,-13,21,-21])for(const side of [1,-1]) {
      const s=Math.max(4,Math.min(len-4,along+step));
      const spot=(i,j)=>({x:r.a.x+(ux*(s+i)-side*uz*(r.width/2+2+j))/scale,
        z:r.a.z+(uz*(s+i)+side*ux*(r.width/2+2+j))/scale});
      const p=spot(0,0), distance=Math.hypot(point.x-p.x,point.z-p.z)*scale;
      if(distance>=score||distance>32||wall(p))continue;
      if([-1.35,0,1.35].some(i=>[-0.77,0.77].some(j=>wall(spot(i,j)))))continue;
      const cross=nearest(roads,p,18/scale);
      if(cross&&cross.distance*scale<cross.road.width/2+1.35)continue;
      score=distance;best={...p,heading:Math.atan2(uz*side,-ux*side)};
    }
  }
  return best;
}

export class NightCart {
  constructor(scene,factory) {
    this.group=new T.Group();this.factory=factory;this.carts=[];
    const bar=new T.Group();
    for(const side of [-1,1]) {
      rod(bar,[side*0.98,1.77,0.18],[side*0.98,2.53,0.18],0.025,rubber);
      rod(bar,[side*0.98,2.53,0.18],[side*1.23,2.53,0.18],0.022,gold);
      const lantern=createLantern();lantern.scale.setScalar(0.54);
      lantern.position.set(side*1.23,2.33,0.18);bar.add(lantern);
    }
    flattenRigid(bar);this.group.add(bar);
    scene.add(this.group);this.group.visible=false;
  }
  place(roads,p,wall,index) {
    this.spot=cartSpot(roads,p,wall);
    this.group.visible=false;
    if(!this.spot)return;
    const kind=index%4;
    if(!this.carts[kind]) {
      const cart=this.factory.createNightMarketStall(kind);
      flattenRigid(cart,[],{wholeBody:true});this.group.add(cart);this.carts[kind]=cart;
    }
    this.carts.forEach((cart,i)=>{cart.visible=i===kind;});
    this.group.rotation.y=this.spot.heading;
  }
  update(p,scale) {
    if(!this.spot)return;
    const x=(this.spot.x-p.x)*scale,z=(this.spot.z-p.z)*scale;
    this.group.position.set(x,0,z);
    this.group.visible=x*x+z*z<125*125;
  }
}
